"""B 站视频语音转写（faster-whisper large-v3-turbo，int8，CPU）。输出 raw/community/video_asr/<BV>.json + .txt。

用 scripts/research/asr.sh 调用（whisper 虚拟环境、低优先级、加锁、写 ~/.local/state/protocol-lab/asr.log）：
  asr.sh BV1xxx [BV2 ...] [--force]             转写指定视频
  asr.sh --auto [--budget-min 240] [--limit N]  按队列转写（bili_videos.json 里像攻略的视频，播放量从高到低）
  asr.sh --list [--limit N]                     只看队列
  asr.sh --reapply-glossary                     改了 asr_glossary.json 的 replace 后，套用到已有转写
每日 01:30 的 cron 跑 --auto；转写稿由 agy_extract.docs() 作为 biliasr:<BV>_<k> 文档进入每日更新。
补词表：whisper-venv 的 python 跑 scripts/research/asr_name_scan.py <仓库>（按近似拼音找“像游戏名词但写错”的字串），
人工判断后写进 asr_glossary.json 的 replace，再 --reapply-glossary。

顶层只导入标准库（每日更新流程和单元测试用系统 python3 import 本文件）；faster_whisper / numpy / opencc 在函数内延迟导入。
"""

from __future__ import annotations

import argparse
import hashlib
import json
import logging
import os
import re
import shutil
import subprocess
import sys
import tempfile
import time
from datetime import datetime, timezone, timedelta
from pathlib import Path
from typing import Generator, Iterator

# ---------------------------------------------------------------------------
# 常量
# ---------------------------------------------------------------------------
REPO_ROOT = Path(__file__).resolve().parents[2]
DEFAULT_OUT = REPO_ROOT / "raw" / "community" / "video_asr"
BILI_VIDEOS = REPO_ROOT / "raw" / "community" / "bili_videos.json"
GLOSSARY_PATH = Path(__file__).with_name("asr_glossary.json")
STATE_DIR = Path.home() / ".local" / "state" / "protocol-lab"
STATE_FILE = STATE_DIR / "asr_state.json"

HINT = re.compile(
    r"攻略|阵容|流派|运营|思路|教学|心得|叠层|升本|[一二三四五六1-6]本|分队|盟约|站位|ban|抓|机制|讲解|解析|上分|教程|吞噬|阿戈尔",
    re.IGNORECASE,
)

YTDLP = "/usr/bin/yt-dlp"
FFMPEG = "/usr/bin/ffmpeg"

BEIJING = timezone(timedelta(hours=8))

# ---------------------------------------------------------------------------
# 纯函数（供测试和每日更新流程 import）
# ---------------------------------------------------------------------------


def parse_duration(s: str | int | None) -> int:
    """把 "6:12" / "1:02:03" / 纯秒数 解析成秒；空串或 "-" 返回 0。"""
    if isinstance(s, int):
        return s
    if not s or s.strip() == "-":
        return 0
    parts = s.strip().split(":")
    try:
        if len(parts) == 1:
            return int(parts[0])
        if len(parts) == 2:
            return int(parts[0]) * 60 + int(parts[1])
        if len(parts) == 3:
            return int(parts[0]) * 3600 + int(parts[1]) * 60 + int(parts[2])
    except (ValueError, IndexError):
        return 0
    return 0


# whisper 在纯音乐、无人声段落常编出来的固定句子（来自训练数据里的字幕组署名、频道口播）。只收录不会出现在正常解说里的写法。
HALLU = re.compile(r"明镜与点点|点点栏目|字幕\s*by|字幕志愿者|字幕由.{0,12}提供|中文字幕.{0,6}社区|请不吝点赞.{0,8}订阅.{0,8}转发.{0,8}打赏")


def clean_segments(segments: list[dict]) -> tuple[list[dict], int]:
    """去掉首尾空白和空 segment，删掉 HALLU 命中的 segment。返回 (新 segments, 删掉的幻觉句个数)。"""
    out, dropped = [], 0
    for seg in segments:
        t = seg["t"].strip()
        if not t:
            continue
        if HALLU.search(t):
            dropped += 1
            continue
        out.append({**seg, "t": t})
    return out, dropped


def estimate_sec(dur: int) -> float:
    """开始一个视频前的耗时估计（实测 turbo 4 线程约 5.5 倍速，按 4 倍速估，留余量）。"""
    return dur / 4 + 30


def should_start(elapsed: float, dur: int, budget_sec: float) -> bool:
    return elapsed + estimate_sec(dur) <= budget_sec


def drop_repeat_segments(segments: list[dict]) -> tuple[list[dict], int]:
    """连续 ≥3 个 segment 文本（去空白后）完全相同时只保留第一个。
    返回 (新 segments, 删掉个数)。
    """
    if not segments:
        return segments, 0
    out: list[dict] = []
    dropped = 0
    i = 0
    while i < len(segments):
        text = re.sub(r"\s+", "", segments[i]["t"])
        # 向前看连续相同的个数
        j = i + 1
        while j < len(segments) and re.sub(r"\s+", "", segments[j]["t"]) == text:
            j += 1
        run = j - i
        if run >= 3:
            out.append(segments[i])
            dropped += run - 1
            i = j
        else:
            out.extend(segments[i:j])
            i = j
    return out, dropped


def collapse_inline_repeats(segments: list[dict]) -> tuple[list[dict], int]:
    """单个 segment 内同一子串（长度 ≥2）紧挨着连续重复 ≥4 次时压缩成 1 次。
    返回 (新 segments, 压缩次数)。
    """
    count = 0

    def compress(text: str) -> tuple[str, int]:
        c = 0
        # 从最长到最短子串匹配（贪心，从左扫描）
        changed = True
        while changed:
            changed = False
            # 尝试所有可能的子串长度（1 以上但要求 >=2）
            for length in range(len(text) // 4, 1, -1):
                # 在当前文本中查找连续 >=4 次的 pattern
                pattern = re.compile(r"(.{" + str(length) + r"})\1{3,}")
                new_text, n = pattern.subn(r"\1", text)
                if n > 0:
                    text = new_text
                    c += n
                    changed = True
                    break
        return text, c

    new_segs = []
    for seg in segments:
        new_t, n = compress(seg["t"])
        count += n
        new_segs.append({**seg, "t": new_t})
    return new_segs, count


def apply_glossary(segments: list[dict], replace: dict[str, str]) -> tuple[list[dict], dict[str, int]]:
    """按 replace 做精确子串替换，长键优先。返回 (新 segments, {键: 替换次数})。"""
    fixes: dict[str, int] = {}
    # 长键优先
    keys = sorted(replace.keys(), key=len, reverse=True)
    new_segs = []
    for seg in segments:
        t = seg["t"]
        for k in keys:
            v = replace[k]
            n = t.count(k)
            if n:
                t = t.replace(k, v)
                fixes[k] = fixes.get(k, 0) + n
        new_segs.append({**seg, "t": t})
    return new_segs, fixes


def fmt_timestamp(sec: float) -> str:
    """把秒数格式化为 mm:ss 或 h:mm:ss。"""
    s = int(sec)
    h = s // 3600
    m = (s % 3600) // 60
    s = s % 60
    if h:
        return f"{h}:{m:02d}:{s:02d}"
    return f"{m:02d}:{s:02d}"


def chunks(segments: list[dict], max_chars: int = 5000) -> list[tuple[float, str]]:
    """按 segment 边界把转写切成不超过 max_chars 字的块。

    - 单个 segment 自身超长就单独成块，不截断。
    - 块内 segment 直接拼接；前一个 segment 不以中文或英文标点结尾时，补"，"。
    - 返回 [(start_sec, text), ...]。
    """
    PUNCT = set("。！？，、；：“”‘’（）《》【】…—,.!?;:'\"()[]")
    result: list[tuple[float, str]] = []
    if not segments:
        return result

    chunk_start: float | None = None
    chunk_text = ""
    prev_t = ""

    for seg in segments:
        t = seg["t"]
        # 拼接时如果前一段不以标点结尾，补"，"
        if prev_t and prev_t[-1] not in PUNCT:
            join = "，"
        else:
            join = ""

        candidate = chunk_text + join + t if chunk_text else t
        if chunk_start is None:
            chunk_start = seg["s"]

        if len(candidate) > max_chars and chunk_text:
            # 先提交当前块
            result.append((chunk_start, chunk_text))
            chunk_start = seg["s"]
            chunk_text = t
            prev_t = t
        else:
            chunk_text = candidate
            prev_t = t

    if chunk_text:
        result.append((chunk_start if chunk_start is not None else 0.0, chunk_text))

    return result


# ---------------------------------------------------------------------------
# 状态管理
# ---------------------------------------------------------------------------


def load_state() -> dict:
    STATE_DIR.mkdir(parents=True, exist_ok=True)
    if STATE_FILE.exists():
        try:
            return json.loads(STATE_FILE.read_text(encoding="utf-8"))
        except Exception:
            pass
    return {"failed": {}}


def save_state(state: dict) -> None:
    STATE_DIR.mkdir(parents=True, exist_ok=True)
    tmp = STATE_FILE.with_suffix(".tmp")
    tmp.write_text(json.dumps(state, ensure_ascii=False, indent=1), encoding="utf-8")
    os.replace(tmp, STATE_FILE)


# B 站限流 / 反爬（下载时返回 567、412、429、403）：不是视频本身的问题，单独计数，不计入 MAX_FAILS。
RATE_LIMIT = re.compile(r"HTTP Error (567|412|429|403)\b|Too Many Requests")
MAX_FAILS = 3            # 其它失败（无音轨、解码失败……）满 3 次不再排队
MAX_RATE_LIMITED = 10    # 限流失败另设上限，防止无限重试
COOLDOWN_SEC = 60        # 被限流后，下一个视频前先停一会儿（2026-11-22 前为 120）
BREAKER = 3              # 连续这么多个视频被限流：本次运行停止下载，留到下一晚


def is_rate_limited(err: str) -> bool:
    return bool(RATE_LIMIT.search(err or ""))


def queue_blocked(entry: dict) -> bool:
    return entry.get("n", 0) >= MAX_FAILS or entry.get("rateLimited", 0) >= MAX_RATE_LIMITED


def mark_failed(state: dict, bvid: str, err: str) -> None:
    if "failed" not in state:
        state["failed"] = {}
    entry = state["failed"].get(bvid, {"n": 0})
    key = "rateLimited" if is_rate_limited(err) else "n"
    entry["n"] = entry.get("n", 0)
    entry[key] = entry.get(key, 0) + 1
    entry["last"] = datetime.now(BEIJING).strftime("%Y-%m-%dT%H:%M")
    entry["err"] = str(err)[:300]
    state["failed"][bvid] = entry


def mark_success(state: dict, bvid: str) -> None:
    state.get("failed", {}).pop(bvid, None)


# ---------------------------------------------------------------------------
# 队列构建
# ---------------------------------------------------------------------------


def build_queue(out_dir: Path, state: dict) -> list[dict]:
    """读 bili_videos.json，按条件筛选；限流失败次数少的在前，其次 play 降序、bvid 升序。
    限流次数排第一位：否则播放量最高的几个视频每晚都排在最前，连续限流就触发熔断，后面的视频永远轮不到。"""
    if not BILI_VIDEOS.exists():
        return []
    data = json.loads(BILI_VIDEOS.read_text(encoding="utf-8"))
    videos = data.get("videos", [])
    failed = state.get("failed", {})

    result = []
    for v in videos:
        bvid = v.get("bvid", "")
        title = v.get("title", "")
        dur = parse_duration(v.get("duration", ""))
        # 标题匹配
        if not HINT.search(title):
            continue
        # 时长 60s ~ 2400s
        if not (60 <= dur <= 2400):
            continue
        # 已有输出
        if (out_dir / f"{bvid}.json").exists():
            continue
        # 失败次数（限流单独计数，见 queue_blocked）
        if queue_blocked(failed.get(bvid, {})):
            continue
        result.append(v)

    result.sort(key=lambda v: (failed.get(v.get("bvid", ""), {}).get("rateLimited", 0), -int(v.get("play") or 0), v.get("bvid", "")))
    return result


# ---------------------------------------------------------------------------
# 下载 & 解码
# ---------------------------------------------------------------------------


def download_audio(url: str, tmp_dir: str) -> Path:
    """用 yt-dlp 下载音频，失败重试 3 次（间隔 20/60/180s），重试时在最高/最低码率之间交替。
    B 站限流（HTTP 567/412…）时只换码率再试一次就放弃：实测 2026-11-22 一晚 19 次限流，长重试加冷却每次 5–7 分钟，
    耗掉近一半时间预算；限流失败不计入放弃上限，下一晚会再排队。
    按 1 MiB 分段下载（--http-chunk-size）：2026-12-02 起 B 站 CDN 对本机（东京 IP）不带 Range 的整段请求一律回 567，
    带 Range 的分段请求正常返回 206，于是连续 15 晚一个都没下成。
    """
    formats = ["ba/bestaudio/worst", "wa/worstaudio/worst"]
    delays = [20, 60, 180]
    last_err = None
    for attempt in range(4):
        cmd = [
            YTDLP,
            "-f", formats[attempt % 2],
            "--no-playlist", "--retries", "3", "--fragment-retries", "3",
            "--http-chunk-size", "1M",
            "--referer", "https://www.bilibili.com/",
            "-o", f"{tmp_dir}/%(id)s.%(ext)s",
            url,
        ]
        try:
            result = subprocess.run(
                cmd, capture_output=True, text=True, timeout=900
            )
            if result.returncode == 0:
                # 找到下载的文件（重试后目录里可能残留 .part / .ytdl）
                files = [f for f in Path(tmp_dir).iterdir() if f.suffix not in (".part", ".ytdl", ".tmp")]
                if files:
                    return files[0]
                raise RuntimeError("yt-dlp succeeded but no file found")
            last_err = result.stderr.strip() or result.stdout.strip()
        except subprocess.TimeoutExpired as e:
            last_err = str(e)
        if attempt >= 1 and is_rate_limited(last_err or ""):
            break
        if attempt < 3:
            time.sleep(delays[attempt])
    raise RuntimeError(f"yt-dlp failed after {attempt + 1} attempts: {last_err}")


def decode_audio(audio_file: Path):
    """用 ffmpeg 解码成 16k 单声道 float32 numpy 数组。"""
    import numpy as np  # noqa: PLC0415

    cmd = [
        FFMPEG, "-nostdin", "-loglevel", "error",
        "-i", str(audio_file),
        "-ac", "1", "-ar", "16000", "-f", "s16le", "-",
    ]
    result = subprocess.run(cmd, capture_output=True, timeout=600)
    if result.returncode != 0:
        raise RuntimeError(f"ffmpeg failed: {result.stderr.decode(errors='replace')[:300]}")
    raw = result.stdout
    audio = np.frombuffer(raw, dtype=np.int16).astype(np.float32) / 32768.0
    return audio


# ---------------------------------------------------------------------------
# 模型单例
# ---------------------------------------------------------------------------

_model_cache: dict[tuple, object] = {}


def get_model(model_name: str, threads: int):
    """每次运行只加载一次模型。"""
    from faster_whisper import WhisperModel  # noqa: PLC0415

    key = (model_name, threads)
    if key not in _model_cache:
        _model_cache[key] = WhisperModel(
            model_name, device="cpu", compute_type="int8", cpu_threads=threads
        )
    return _model_cache[key]


# ---------------------------------------------------------------------------
# 词表加载
# ---------------------------------------------------------------------------


def load_glossary() -> dict:
    g = json.loads(GLOSSARY_PATH.read_text(encoding="utf-8")) if GLOSSARY_PATH.exists() else {"prompt": "", "replace": {}}
    check_glossary(g.get("replace", {}))
    return g


def check_glossary(replace: dict[str, str]) -> None:
    """替换必须可重复套用而结果不变：任何一条对的写法里都不能含有某个错的写法（否则会连锁替换，--reapply-glossary 会越换越长）。"""
    values = list(replace.values())
    bad = [k for k in replace if not k or any(k in v for v in values)]
    if bad:
        raise ValueError(f"asr_glossary.json replace 里这些键出现在某条替换结果中，或为空：{bad}")


def write_outputs(result: dict, out_dir: Path) -> None:
    """写 <bvid>.json（先写 .tmp 再替换）和人读的 <bvid>.txt。"""
    bvid = result["bvid"]
    out_json = out_dir / f"{bvid}.json"
    tmp_json = out_json.with_suffix(".tmp")
    tmp_json.write_text(json.dumps(result, ensure_ascii=False, indent=1), encoding="utf-8")
    os.replace(tmp_json, out_json)
    day = (result.get("asr", {}).get("at") or datetime.now(BEIJING).strftime("%Y-%m-%d"))[:10]
    lines = [
        f"# {bvid} 视频语音 AI 转写（faster-whisper {result['asr']['model']}，可能有同音错字）",
        f"# 来源 https://www.bilibili.com/video/{bvid} ；生成 {day}；仅作研究核对用，不对外发布全文",
    ]
    lines += [f"{fmt_timestamp(seg['s'])}\t{seg['t']}" for seg in result["segments"]]
    (out_dir / f"{bvid}.txt").write_text("\n".join(lines) + "\n", encoding="utf-8")


def reapply_glossary(out_dir: Path, glossary: dict) -> tuple[int, int]:
    """词表更新后，把当前 replace 套用到已有转写上（不重新识别）。返回 (改动的视频数, 替换次数)。"""
    sha = sha1_prefix(GLOSSARY_PATH.read_text(encoding="utf-8") if GLOSSARY_PATH.exists() else "")
    files_changed = total = 0
    for p in sorted(out_dir.glob("BV*.json")):
        r = json.loads(p.read_text(encoding="utf-8"))
        segs, fixes = apply_glossary(r["segments"], glossary.get("replace", {}))
        n = sum(fixes.values())
        if r.get("asr", {}).get("glossarySha1") == sha and not n:
            continue
        acc = r.setdefault("post", {}).setdefault("fixes", {})
        for k, v in fixes.items():
            acc[k] = acc.get(k, 0) + v
        r["segments"] = segs
        r["asr"]["glossarySha1"] = sha
        write_outputs(r, out_dir)
        files_changed += 1
        total += n
    return files_changed, total


def sha1_prefix(s: str, n: int = 10) -> str:
    return hashlib.sha1(s.encode()).hexdigest()[:n]


# ---------------------------------------------------------------------------
# 核心转写流程
# ---------------------------------------------------------------------------


def transcribe_video(
    bvid: str,
    url: str,
    meta: dict,
    out_dir: Path,
    model_name: str,
    threads: int,
    glossary: dict,
    force: bool = False,
) -> dict:
    """转写一个视频，写 .json 和 .txt，返回结果摘要。

    抛出异常表示失败。
    """
    import opencc  # noqa: PLC0415

    out_dir.mkdir(parents=True, exist_ok=True)
    out_json = out_dir / f"{bvid}.json"

    if out_json.exists() and not force:
        return {"skipped": True}

    t_start = time.time()
    tmp_dir = tempfile.mkdtemp(prefix="bili_asr_")
    try:
        # 1. 下载
        audio_file = download_audio(url, tmp_dir)
        dl_sec = time.time() - t_start

        # 2. 解码
        audio = decode_audio(audio_file)

        # 3. 转写（计时从这里开始：elapsedSec 只算识别，下载另记 downloadSec）
        model = get_model(model_name, threads)
        t_start = time.time()
        prompt = glossary.get("prompt", "")
        raw_segs, _ = model.transcribe(
            audio,
            language="zh",
            beam_size=5,
            vad_filter=True,
            initial_prompt=prompt,
        )
        raw_segs = list(raw_segs)
        elapsed = time.time() - t_start

        # 4. 后处理
        cc = opencc.OpenCC("t2s")
        segments = [
            {"s": round(s.start, 1), "e": round(s.end, 1), "t": cc.convert(s.text)}
            for s in raw_segs
        ]

        # 4b. 去空白、去固定幻觉句、去重复幻觉
        segments, hallu = clean_segments(segments)
        segments, dropped = drop_repeat_segments(segments)
        segments, collapsed = collapse_inline_repeats(segments)

        # 4c. 术语纠错
        replace = glossary.get("replace", {})
        segments, fixes = apply_glossary(segments, replace)

        # 5. 写 JSON
        import faster_whisper  # noqa: PLC0415

        dur_sec = round(len(audio) / 16000)   # 以实际音频为准（分 P 视频只有第 1P）
        glossary_sha1 = sha1_prefix(GLOSSARY_PATH.read_text(encoding="utf-8") if GLOSSARY_PATH.exists() else "")
        at = datetime.now(BEIJING).strftime("%Y-%m-%dT%H:%M")

        result = {
            "bvid": bvid,
            "url": f"https://www.bilibili.com/video/{bvid}",
            "title": meta.get("title"),
            "author": meta.get("author"),
            "date": meta.get("date"),
            "durationSec": dur_sec,
            "part": 1,
            "asr": {
                "engine": f"faster-whisper {faster_whisper.__version__}",
                "model": model_name,
                "computeType": "int8",
                "beamSize": 5,
                "vad": True,
                "threads": threads,
                "promptSha1": sha1_prefix(prompt),
                "glossarySha1": glossary_sha1,
                "elapsedSec": round(elapsed, 1),
                "downloadSec": round(dl_sec, 1),
                "at": at,
            },
            "post": {
                "droppedHallucinations": hallu,
                "droppedRepeatSegments": dropped,
                "collapsedRepeats": collapsed,
                "fixes": {k: v for k, v in fixes.items() if v > 0},
            },
            "segments": segments,
        }

        write_outputs(result, out_dir)

        return {
            "skipped": False,
            "elapsed": elapsed,
            "dl": dl_sec,
            "dur_sec": dur_sec,
            "n_segs": len(segments),
            "n_chars": sum(len(s["t"]) for s in segments),
            "n_fixes": sum(fixes.values()),
        }
    finally:
        shutil.rmtree(tmp_dir, ignore_errors=True)


# ---------------------------------------------------------------------------
# CLI
# ---------------------------------------------------------------------------


def fetch_meta_from_ytdlp(bvid: str) -> dict:
    """用 yt-dlp --dump-json 获取元数据，失败返回空 dict。"""
    url = f"https://www.bilibili.com/video/{bvid}"
    try:
        result = subprocess.run(
            [YTDLP, "--dump-json", "--no-playlist",
             "--referer", "https://www.bilibili.com/", url],
            capture_output=True, text=True, timeout=60,
        )
        if result.returncode == 0:
            info = json.loads(result.stdout)
            date_raw = info.get("upload_date", "")
            date = f"{date_raw[:4]}-{date_raw[4:6]}-{date_raw[6:]}" if len(date_raw) == 8 else None
            return {
                "title": info.get("title"),
                "author": info.get("uploader"),
                "date": date,
                "duration": str(int(info.get("duration", 0) or 0)),
            }
    except Exception:
        pass
    return {}


def run_bvids(
    bvids: list[str],
    out_dir: Path,
    model_name: str,
    threads: int,
    force: bool,
    glossary: dict,
    bili_index: dict[str, dict],
    state: dict,
) -> tuple[int, int, int]:
    done = failed = skipped = 0
    t0 = time.time()
    for bvid in bvids:
        url = f"https://www.bilibili.com/video/{bvid}"
        if bvid in bili_index:
            meta = bili_index[bvid]
        else:
            meta = fetch_meta_from_ytdlp(bvid)
        meta.setdefault("title", None)
        meta.setdefault("author", None)
        meta.setdefault("date", None)

        try:
            r = transcribe_video(
                bvid, url, meta, out_dir, model_name, threads, glossary, force
            )
            if r.get("skipped"):
                skipped += 1
                ts = datetime.now(BEIJING).strftime("%Y-%m-%d %H:%M")
                logging.info(f"{ts} {bvid} skipped (already done)")
            else:
                mark_success(state, bvid)
                save_state(state)
                done += 1
                ts = datetime.now(BEIJING).strftime("%Y-%m-%d %H:%M")
                dur = r["dur_sec"]
                el = r["elapsed"]
                speed = round(dur / el, 2) if el > 0 else 0
                logging.info(
                    f"{ts} {bvid} dur={dur}s dl={r['dl']:.0f}s asr={el:.1f}s x{speed} "
                    f"segs={r['n_segs']} chars={r['n_chars']} fixes={r['n_fixes']}"
                )
        except Exception as e:
            failed += 1
            mark_failed(state, bvid, str(e))
            save_state(state)
            ts = datetime.now(BEIJING).strftime("%Y-%m-%d %H:%M")
            logging.info(f"{ts} {bvid} FAIL {str(e)[:200]}")

    total_elapsed = round(time.time() - t0)
    print(f"ASR done={done} failed={failed} skipped={skipped} elapsed={total_elapsed}")
    return done, failed, skipped


def run_auto(
    out_dir: Path,
    model_name: str,
    threads: int,
    budget_min: int,
    limit: int | None,
    glossary: dict,
    bili_index: dict[str, dict],
    state: dict,
) -> tuple[int, int, int]:
    queue = build_queue(out_dir, state)
    if limit is not None:
        queue = queue[:limit]

    budget_sec = budget_min * 60
    t0 = time.time()
    done = failed = skipped = 0
    streak = 0   # consecutive rate-limited videos

    for v in queue:
        bvid = v.get("bvid", "")
        url = f"https://www.bilibili.com/video/{bvid}"
        dur = parse_duration(v.get("duration", ""))
        if not should_start(time.time() - t0, dur, budget_sec):
            logging.info(f"Budget reached, stopping before {bvid}")
            break

        if done or failed:
            time.sleep(5)   # 连续请求太快会被 B 站临时限流（HTTP 567）
        meta = {k: v.get(k) for k in ("title", "author", "date", "duration")}
        try:
            r = transcribe_video(
                bvid, url, meta, out_dir, model_name, threads, glossary, False
            )
            if r.get("skipped"):
                skipped += 1
            else:
                mark_success(state, bvid)
                save_state(state)
                done += 1
                streak = 0
                ts = datetime.now(BEIJING).strftime("%Y-%m-%d %H:%M")
                el = r["elapsed"]
                speed = round(r["dur_sec"] / el, 2) if el > 0 else 0
                logging.info(
                    f"{ts} {bvid} dur={r['dur_sec']}s dl={r['dl']:.0f}s asr={el:.1f}s x{speed} "
                    f"segs={r['n_segs']} chars={r['n_chars']} fixes={r['n_fixes']}"
                )
        except Exception as e:
            failed += 1
            mark_failed(state, bvid, str(e))
            save_state(state)
            ts = datetime.now(BEIJING).strftime("%Y-%m-%d %H:%M")
            limited = is_rate_limited(str(e))
            logging.info(f"{ts} {bvid} FAIL{' (rate limited)' if limited else ''} {str(e)[:200]}")
            if limited:
                streak += 1
                if streak >= BREAKER:
                    logging.info(f"{ts} {streak} videos in a row rate limited by bilibili: stopping downloads for this run")
                    break
                time.sleep(COOLDOWN_SEC)
            else:
                streak = 0

    total_elapsed = round(time.time() - t0)
    print(f"ASR done={done} failed={failed} skipped={skipped} elapsed={total_elapsed}")
    return done, failed, skipped


def cmd_list(queue: list[dict], limit: int | None) -> None:
    if limit is not None:
        queue = queue[:limit]
    print(f"{'BV ID':<15} {'播放量':>8} {'时长':>8}  标题")
    print("-" * 70)
    for v in queue:
        bvid = v.get("bvid", "")
        play = v.get("play", 0)
        dur = v.get("duration", "-") or "-"
        title = v.get("title", "")[:40]
        print(f"{bvid:<15} {play:>8} {dur:>8}  {title}")


def main() -> None:
    logging.basicConfig(level=logging.INFO, format="%(message)s", stream=sys.stdout)

    parser = argparse.ArgumentParser(description="B 站视频语音转写")
    parser.add_argument("bvids", nargs="*", help="BV 号列表")
    parser.add_argument("--force", action="store_true", help="已有结果也重做")
    parser.add_argument("--auto", action="store_true", help="按队列自动转写")
    parser.add_argument("--list", action="store_true", help="只打印队列")
    parser.add_argument("--reapply-glossary", action="store_true", help="把当前词表的 replace 套用到已有转写（不重新识别）")
    parser.add_argument("--budget-min", type=int, default=240, help="时间预算（分钟）")
    parser.add_argument("--limit", type=int, default=None, help="最多处理 N 个")
    parser.add_argument("--out", type=Path, default=DEFAULT_OUT, help="输出目录")
    parser.add_argument("--threads", type=int, default=4, help="CPU 线程数")
    parser.add_argument("--model", default="large-v3-turbo", help="Whisper 模型")
    args = parser.parse_args()

    out_dir: Path = args.out
    glossary = load_glossary()

    # 读 bili_videos.json 建立索引
    bili_index: dict[str, dict] = {}
    if BILI_VIDEOS.exists():
        try:
            data = json.loads(BILI_VIDEOS.read_text(encoding="utf-8"))
            for v in data.get("videos", []):
                bvid = v.get("bvid", "")
                if bvid:
                    bili_index[bvid] = v
        except Exception:
            pass

    state = load_state()

    if args.list:
        queue = build_queue(out_dir, state)
        cmd_list(queue, args.limit)
        return

    if args.reapply_glossary:
        files, n = reapply_glossary(out_dir, glossary)
        print(f"ASR reapply files={files} replacements={n}")
        return

    if args.auto:
        d, f, s = run_auto(
            out_dir, args.model, args.threads,
            args.budget_min, args.limit,
            glossary, bili_index, state,
        )
        sys.exit(0 if (d > 0 or (d == 0 and f == 0)) else 1)

    if args.bvids:
        d, f, s = run_bvids(
            args.bvids, out_dir, args.model, args.threads,
            args.force, glossary, bili_index, state,
        )
        sys.exit(0 if (d > 0 or s > 0 or (d == 0 and f == 0)) else 1)

    parser.print_help()


if __name__ == "__main__":
    main()
