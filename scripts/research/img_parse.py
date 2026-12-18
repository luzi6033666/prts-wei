"""一图流图片解析：头像模板匹配认干员 + RapidOCR 读文字 + agy 整理成结构化文本 + 逐行与 OCR 核对。

输出 raw/community/image_parse/<post>_<n>.json（OCR 行、头像匹配、模型文本、核对结果）和 .md（核对后的文本，供每日更新读）。

用 scripts/research/img_parse.sh 调用（图片识别虚拟环境、低优先级、加锁、写 ~/.local/state/protocol-lab/img_parse.log）：
  img_parse.sh --auto [--budget-min 120] [--limit N]   按队列解析（森空岛攻略帖的图片，点赞+3×收藏从高到低）
  img_parse.sh --list [--limit N]                      只看队列
  img_parse.sh <post>_<n> [...] [--force]              解析指定图片（post 为森空岛帖子 id，n 为第几张图）
  img_parse.sh --eval DIR [--annot OUTDIR]             只做头像匹配 + OCR，打印匹配与核对统计（调阈值用，不调用模型）

顶层只导入标准库（每日更新流程和单元测试用系统 python3 import 本文件）；cv2 / numpy / rapidocr 在函数内延迟导入。
"""
from __future__ import annotations

import argparse
import hashlib
import json
import os
import re
import shutil
import subprocess
import sys
import tempfile
import threading
import time
import urllib.request
from datetime import datetime, timedelta, timezone
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import agy_run  # noqa: E402

REPO = Path(__file__).resolve().parents[2]
SEASON = 'regulation-s1'
OUT_DIR = REPO / 'raw' / 'community' / 'image_parse'
POSTS = REPO / 'raw' / 'community' / 'skland_posts.json'
STATE_DIR = Path.home() / '.local' / 'state' / 'protocol-lab'
STATE_FILE = STATE_DIR / 'img_parse_state.json'
FONT = Path.home() / '.local' / 'share' / 'fonts' / 'wqy-microhei.ttc'
BEIJING = timezone(timedelta(hours=8))
GUIDE = re.compile(r'一图流|攻略|阵容|流派|运营|教学|思路|叠层|速查|推荐|心得|分队|盟约')
MAX_IMAGES_PER_POST = 6
UNKNOWN = '未识别头像'
CV_LOCK = threading.Lock()   # cv2 FLANN / RapidOCR 对象不保证线程安全，识别部分串行

# 头像匹配：一图流里的头像是游戏内卡牌用的半身像局部（精一 / 精二立绘的脸部方形裁切，再加等阶角标和边框），
# 不是 96px 的标准头像，所以模板匹配不行。改用 SIFT 特征点：参考图 = 每名干员的半身像 portrait/<id>_1、_2
# （与 public/img/op 同一来源 yuanyan3060/ArknightsGameResource 的固定提交，下载到 PORTRAITS，不进仓库）+ 标准头像。
# 参数在 43 张评测图上调定，见 docs/reports/P28-image-parse.md。
PORTRAITS = Path.home() / '.cache' / 'prts-wei' / 'portraits'
WORK_W = 1600                # 一图流统一缩放到这个宽度再提特征（小图放大、大图缩小）
REF_UP = 2.0                 # 参考图放大倍数（半身像只有 180×360，放大后特征点更多）
LOWE = 0.75                  # 最近邻必须明显好于“别的干员”里的最近邻
MIN_INL = 10                 # RANSAC 内点下限
RATIO = 2.0                  # 采信时，内点数至少是同一位置第二名（别的干员）的这么多倍
STRONG = 20                  # 内点达到这个数视为强匹配，附近盟约对不上也不否决
MIN_SCALE, MAX_SCALE = 0.15, 3.0   # 参考图 → 一图流的缩放比例合理范围


# ---------------------------------------------------------------------------
# 纯函数（标准库）
# ---------------------------------------------------------------------------

def load_operators(repo: Path = REPO) -> list[dict]:
    """赛季干员：name / charId / tier / bonds（盟约名集合）/ traitBonds（特质原文里出现的盟约名）/ avatar 路径。"""
    d = repo / 'data' / 'seasons' / SEASON
    bonds = {b['id']: b['name'] for b in json.loads((d / 'bonds.json').read_text(encoding='utf-8'))}
    names = list(bonds.values())
    out = []
    for o in json.loads((d / 'operators.json').read_text(encoding='utf-8')):
        trait = o.get('trait') or {}
        ttext = ' '.join(x for x in (trait.get('base'), trait.get('elite')) if x)
        out.append({
            'name': o['name'], 'charId': o['charId'], 'tier': o.get('tier'),
            'bonds': sorted(bonds[b] for b in o.get('bondIds', []) if b in bonds),
            'traitBonds': sorted({n for n in names if f'【{n}】' in ttext}),
            'avatar': str(repo / 'public' / 'img' / 'op' / f"op_{o['charId']}.webp"),
        })
    return out


def bond_names(repo: Path = REPO) -> list[str]:
    return [b['name'] for b in json.loads((repo / 'data' / 'seasons' / SEASON / 'bonds.json').read_text(encoding='utf-8'))]


def iou(a, b) -> float:
    ax, ay, aw, ah = a
    bx, by, bw, bh = b
    ix = max(0.0, min(ax + aw, bx + bw) - max(ax, bx))
    iy = max(0.0, min(ay + ah, by + bh) - max(ay, by))
    inter = ix * iy
    u = aw * ah + bw * bh - inter
    return inter / u if u > 0 else 0.0


def group_candidates(cands: list[dict], thr: float = 0.3) -> list[dict]:
    """cands: {name, box, score}（同一位置可能有多个干员的模板命中）。按位置聚类，每组取最高分，
    second = 组内“不同干员”的最高分。返回 [{name, box, score, second, margin}]，按分数从高到低。"""
    groups: list[list[dict]] = []
    for c in sorted(cands, key=lambda c: -c['score']):
        for g in groups:
            if iou(g[0]['box'], c['box']) > thr:
                g.append(c)
                break
        else:
            groups.append([c])
    out = []
    for g in groups:
        best = g[0]
        second = max((c['score'] for c in g if c['name'] != best['name']), default=0.0)
        out.append({'name': best['name'], 'box': [round(float(v), 1) for v in best['box']], 'score': round(float(best['score']), 3),
                    'second': round(float(second), 3), 'margin': round(float(best['score'] - second), 3)})
    return out


def accept(det: dict, min_inl: int = MIN_INL, ratio: float = RATIO) -> bool:
    """score = RANSAC 内点数；second = 同一位置别的干员的内点数。"""
    return det['score'] >= min_inl and det['score'] >= ratio * det['second']


def text_near(box, lines: list[dict]) -> list[dict]:
    """头像正下方（1.8 个头像高以内、与头像水平重叠）或右侧紧邻（同一高度、2.5 个头像宽以内）的 OCR 行。"""
    x, y, w, h = box
    out = []
    for ln in lines:
        lx, ly, lw, lh = ln['box']
        cx, cy = lx + lw / 2, ly + lh / 2
        below = y + h * 0.6 <= cy <= y + h * 2.8 and lx < x + w * 1.4 and lx + lw > x - w * 0.4
        right = x + w * 0.8 <= lx <= x + w * 3.5 and y - h * 0.2 <= cy <= y + h * 1.2
        if below or right:
            out.append(ln)
    return out


def bonds_in(text: str, names: list[str]) -> set[str]:
    """文本里出现的盟约名。单字盟约（炎）只在两侧不是汉字或与 + / 、相邻时计，避免把普通词里的字算进去。"""
    found = set()
    for n in names:
        if len(n) >= 2:
            if n in text:
                found.add(n)
        else:
            for m in re.finditer(re.escape(n), text):
                a = text[m.start() - 1] if m.start() > 0 else ' '
                b = text[m.end()] if m.end() < len(text) else ' '
                if (not re.match(r'[一-鿿]', a) and not re.match(r'[一-鿿]', b)) or a in '+＋、/' or b in '+＋、/':
                    found.add(n)
                    break
    return found


def name_under(box, lines: list[dict], op_names: set[str]) -> str | None:
    """头像正下方紧挨着的一行若恰好是某个干员名（去空白后完全相同），返回它（用来核对匹配）。"""
    x, y, w, h = box
    for ln in lines:
        lx, ly, lw, lh = ln['box']
        cx, cy = lx + lw / 2, ly + lh / 2
        if y + h * 0.7 <= cy <= y + h * 1.6 and x - w * 0.3 <= cx <= x + w * 1.3:
            t = re.sub(r'\s', '', ln['text'])
            if t in op_names:
                return t
    return None


def check_detection(det: dict, op: dict, lines: list[dict], names: list[str], op_names: set[str]) -> dict:
    """两个自动核对：①头像下方写的名字与匹配结果是否一致；②头像附近提到的盟约是否都属于该干员（盟约或特质原文）。"""
    near = text_near(det['box'], lines)
    mentioned = bonds_in(' '.join(ln['text'] for ln in near), names)
    allowed = set(op['bonds']) | set(op['traitBonds'])
    nm = name_under(det['box'], lines, op_names)
    return {'nameUnder': nm, 'nameOk': None if nm is None else nm == det['name'],
            'bondsNear': sorted(mentioned), 'bondsOk': None if not mentioned else mentioned <= allowed}


def cjk_bigrams(s: str) -> list[str]:
    t = re.sub(r'[^一-鿿0-9A-Za-z]', '', s)
    return [t[i:i + 2] for i in range(len(t) - 1)]


def line_coverage(line: str, ocr_bigrams: set[str]) -> float | None:
    """一行的字符二元组有多少出现在 OCR 文本里。没有可比内容（纯符号、单字）返回 None。"""
    bg = cjk_bigrams(line)
    if not bg:
        return None
    return sum(b in ocr_bigrams for b in bg) / len(bg)


STRUCT = re.compile(r'^\s*(\|?\s*:?-{2,}:?\s*\|)+\s*$|^\s*-{3,}\s*$|^\s*$')


ROMAN = {'I': 1, 'II': 2, 'III': 3, 'IV': 4, 'V': 5, 'VI': 6}


def verify_markdown(md: str, ocr_text: str, extra_ok: set[str], min_cov: float = 0.6, tiers: dict[str, int] | None = None) -> tuple[str, dict]:
    """逐行核对模型输出：去掉认出的干员名、“未识别头像”后，余下字符二元组在 OCR 里的覆盖率 < min_cov 的行删掉；
    表格按单元格核对，不合格的单元格换成“〔未核对〕”。干员名后的等阶（如“赫拉格 (IV)”，来自头像角标，OCR 读不到）
    与游戏数据一致时算通过，不一致的照常核对（通不过）。表头行里 4 个字以内的列名不核对。返回 (核对后文本, 统计)。"""
    ocr_bg = set(cjk_bigrams(ocr_text))
    allowed = sorted(extra_ok | {UNKNOWN}, key=len, reverse=True)
    tiers = tiers or {}

    def strip_ok(s: str) -> str:
        for n, t in tiers.items():
            if n in extra_ok:
                s = re.sub(re.escape(n) + r'\s*[(（]\s*(VI|IV|V|I{1,3})\s*[)）]',
                           lambda m: ' ' if ROMAN.get(m.group(1)) == t else m.group(0), s)
        for a in allowed:
            s = s.replace(a, ' ')
        return s

    def cjk_len(s: str) -> int:
        return len(re.findall(r'[一-鿿]', s))

    kept, dropped, cells_bad, total = [], [], 0, 0
    lines = md.splitlines()
    for i, line in enumerate(lines):
        if STRUCT.match(line):
            kept.append(line)
            continue
        nxt = lines[i + 1] if i + 1 < len(lines) else ''
        header = line.strip().startswith('|') and bool(re.match(r'^\s*\|?\s*:?-{2,}', nxt))
        if line.strip().startswith('|'):
            cells = line.strip().strip('|').split('|')
            new = []
            for c in cells:
                rest = strip_ok(re.sub(r'<br\s*/?>', ' ', c))
                cov = line_coverage(rest, ocr_bg)
                if header and cjk_len(rest) <= 4:
                    cov = None          # 表头短列名（干员、效果、说明……）
                if cov is not None:
                    total += 1
                if cov is not None and cov < min_cov:
                    cells_bad += 1
                    new.append(' 〔未核对〕 ')
                else:
                    new.append(c)
            kept.append('|' + '|'.join(new) + '|')
            continue
        cov = line_coverage(strip_ok(re.sub(r'^[#>*\-\d.\s]+', '', line)), ocr_bg)
        if cov is not None:
            total += 1
        if cov is not None and cov < min_cov:
            dropped.append(line)
        else:
            kept.append(line)
    stats = {'units': total, 'droppedLines': len(dropped), 'blankedCells': cells_bad,
             'passRate': round(1 - (len(dropped) + cells_bad) / total, 3) if total else None, 'dropped': dropped[:20]}
    return '\n'.join(kept).strip() + '\n', stats


def build_queue(out_dir: Path, state: dict, posts_path: Path = POSTS) -> list[dict]:
    """森空岛攻略帖（标题或正文前 200 字像攻略）的图片，每帖前 MAX_IMAGES_PER_POST 张，跳过已解析和失败 ≥3 次的，
    按 点赞 + 3×收藏 从高到低。"""
    if not posts_path.exists():
        return []
    failed = state.get('failed', {})
    # 旧的整图转录（agy_transcribe.mjs）已判为没有攻略文字的图（截图、海报），不再送模型
    old = posts_path.parent / 'transcripts'
    no_guide = {p.stem for p in old.glob('*.md') if 'NO_GUIDE_TEXT' in p.read_text(encoding='utf-8')[:400]} if old.is_dir() else set()
    out = []
    for p in json.loads(posts_path.read_text(encoding='utf-8'))['posts']:
        if not p.get('images') or not GUIDE.search((p.get('title') or '') + (p.get('text') or '')[:200]):
            continue
        st = p.get('stats') or {}
        score = int(st.get('liked') or 0) + 3 * int(st.get('collected') or 0)
        for n, url in enumerate(p['images'][:MAX_IMAGES_PER_POST]):
            key = f"{p['id']}_{n}"
            if (out_dir / f'{key}.json').exists() or failed.get(key, {}).get('n', 0) >= 3 or key in no_guide:
                continue
            out.append({'key': key, 'post': p['id'], 'n': n, 'url': url, 'score': score, 'title': p.get('title') or ''})
    out.sort(key=lambda x: (-x['score'], x['post'], x['n']))
    return out


def should_start(elapsed: float, budget_sec: float, est: float = 120) -> bool:
    return elapsed + est <= budget_sec


def load_state() -> dict:
    try:
        return json.loads(STATE_FILE.read_text(encoding='utf-8'))
    except Exception:  # noqa: BLE001
        return {'failed': {}}


def save_state(state: dict) -> None:
    STATE_DIR.mkdir(parents=True, exist_ok=True)
    tmp = STATE_FILE.with_suffix('.tmp')
    tmp.write_text(json.dumps(state, ensure_ascii=False, indent=1), encoding='utf-8')
    os.replace(tmp, STATE_FILE)


def now_iso() -> str:
    return datetime.now(BEIJING).strftime('%Y-%m-%dT%H:%M')


# ---------------------------------------------------------------------------
# 图像部分（cv2 / numpy / rapidocr，延迟导入）
# ---------------------------------------------------------------------------

def read_image(path: str):
    import cv2
    import numpy as np
    data = np.fromfile(path, dtype=np.uint8)
    img = cv2.imdecode(data, cv2.IMREAD_UNCHANGED)
    if img is None:
        raise ValueError(f'无法解码图片 {path}')
    if img.ndim == 2:
        img = cv2.cvtColor(img, cv2.COLOR_GRAY2BGR)
    elif img.shape[2] == 4:
        a = img[..., 3:4].astype(np.float32) / 255
        img = (img[..., :3].astype(np.float32) * a + 255 * (1 - a)).astype(np.uint8)
    return img


def _bands(h: int, band: int, overlap: int):
    y = 0
    while True:
        yield y, min(h, y + band)
        if y + band >= h:
            break
        y += band - overlap


_REF: dict = {}


def reference_index(ops: list[dict]):
    """所有干员参考图的 SIFT 描述子（半身像 _1/_2 + 标准头像），带干员下标；结果缓存到 PORTRAITS/sift_index.npz。"""
    import cv2
    import numpy as np
    if 'idx' in _REF:
        return _REF['idx']
    files = []
    for i, op in enumerate(ops):
        for k in (1, 2):
            p = PORTRAITS / f"{op['charId']}_{k}.png"
            if p.exists():
                files.append((i, str(p)))
        if os.path.exists(op['avatar']):
            files.append((i, op['avatar']))
    sig = hashlib.sha1(json.dumps([(ops[i]['name'], os.path.basename(f), os.path.getsize(f)) for i, f in files]).encode()).hexdigest()[:12]
    cache = PORTRAITS / f'sift_index_{sig}.npz'
    if cache.exists():
        z = np.load(cache)
        _REF['idx'] = (z['desc'], z['lab'], z['pts'])
        return _REF['idx']
    sift = cv2.SIFT_create()
    D, L, P = [], [], []
    for i, f in files:
        im = read_image(f)
        im = cv2.resize(im, None, fx=REF_UP, fy=REF_UP, interpolation=cv2.INTER_CUBIC)
        g = cv2.cvtColor(im, cv2.COLOR_BGR2GRAY)
        kps, des = sift.detectAndCompute(g, None)
        if des is None:
            continue
        D.append(des)
        L.append(np.full(len(kps), i, np.int32))
        P.append(np.array([k.pt for k in kps], np.float32) / REF_UP)
    desc, lab, pts = np.vstack(D), np.concatenate(L), np.vstack(P)
    PORTRAITS.mkdir(parents=True, exist_ok=True)
    np.savez_compressed(cache, desc=desc, lab=lab, pts=pts)
    _REF['idx'] = (desc, lab, pts)
    return _REF['idx']


def _flann(desc):
    import cv2
    if 'flann' not in _REF:
        fl = cv2.FlannBasedMatcher(dict(algorithm=1, trees=5), dict(checks=64))
        fl.add([desc])
        fl.train()
        _REF['flann'] = fl
    return _REF['flann']


def match_avatars(img, ops: list[dict]) -> list[dict]:
    """SIFT + RANSAC 相似变换。返回候选组（含未达阈值的），box 为原图坐标 [x, y, w, h]（内点外接框外扩 15%）。"""
    import cv2
    import numpy as np
    desc, lab, rpts = reference_index(ops)
    fl = _flann(desc)
    H0, W0 = img.shape[:2]
    f = WORK_W / W0
    work = cv2.resize(img, (WORK_W, max(1, int(H0 * f))), interpolation=cv2.INTER_AREA if f < 1 else cv2.INTER_CUBIC)
    gray = cv2.cvtColor(work, cv2.COLOR_BGR2GRAY)
    sift = cv2.SIFT_create()
    qpts, qdes = [], []
    for y0, y1 in _bands(gray.shape[0], 2400, 400):
        kps, des = sift.detectAndCompute(gray[y0:y1], None)
        if des is None:
            continue
        for k, d in zip(kps, des):
            # 重叠带里的点只保留一份
            if y0 > 0 and k.pt[1] < 200:
                continue
            qpts.append((k.pt[0], k.pt[1] + y0))
            qdes.append(d)
    if not qdes:
        return []
    qdes = np.array(qdes, np.float32)
    qpts = np.array(qpts, np.float32)
    knn = fl.knnMatch(qdes, k=8)
    by_op: dict[int, list[tuple[int, int]]] = {}
    for qi, ms in enumerate(knn):
        if not ms:
            continue
        best = ms[0]
        bl = lab[best.trainIdx]
        other = next((m for m in ms[1:] if lab[m.trainIdx] != bl), None)
        if other is not None and best.distance >= LOWE * other.distance:
            continue
        by_op.setdefault(int(bl), []).append((qi, best.trainIdx))
    cands = []
    for oi, pairs in by_op.items():
        pairs = list(pairs)
        for _ in range(6):          # 同一干员在一张图里可能出现多次
            if len(pairs) < MIN_INL // 2:
                break
            src = np.array([rpts[t] for _, t in pairs], np.float32)
            dst = np.array([qpts[q] for q, _ in pairs], np.float32)
            M, inl = cv2.estimateAffinePartial2D(src, dst, method=cv2.RANSAC, ransacReprojThreshold=6.0, maxIters=3000, confidence=0.995)
            if M is None or inl is None:
                break
            inl = inl.ravel().astype(bool)
            n = int(inl.sum())
            s = float(np.hypot(M[0, 0], M[1, 0]))
            if n < 4:
                break
            if MIN_SCALE <= s <= MAX_SCALE:
                p = dst[inl]
                x0, y0 = p.min(0)
                x1, y1 = p.max(0)
                w, h = x1 - x0, y1 - y0
                side = max(w, h) * 1.15 + 8
                cx, cy = (x0 + x1) / 2, (y0 + y1) / 2
                box = ((cx - side / 2) / f, (cy - side / 2) / f, side / f, side / f)
                cands.append({'name': ops[oi]['name'], 'box': box, 'score': float(n)})
            pairs = [pp for pp, keep in zip(pairs, inl) if not keep]
    return group_candidates(cands)


def ocr_lines(img) -> list[dict]:
    """RapidOCR：图缩到宽 ≤1600，按 1600 高、200 重叠分块识别，去重。box 为原图坐标。"""
    import cv2
    from rapidocr_onnxruntime import RapidOCR
    global _OCR
    try:
        _OCR
    except NameError:
        _OCR = RapidOCR()
    H0, W0 = img.shape[:2]
    f = 1600 / W0 if W0 > 1600 else 1.0
    im = cv2.resize(img, (int(W0 * f), int(H0 * f)), interpolation=cv2.INTER_AREA) if f != 1.0 else img
    out: list[dict] = []
    for y0, y1 in _bands(im.shape[0], 1600, 200):
        res, _ = _OCR(im[y0:y1])
        for pts, text, score in res or []:
            xs, ys = [p[0] for p in pts], [p[1] + y0 for p in pts]
            box = [float(min(xs)) / f, float(min(ys)) / f, float(max(xs) - min(xs)) / f, float(max(ys) - min(ys)) / f]
            if any(o['text'] == text and iou(o['box'], box) > 0.3 for o in out):
                continue
            out.append({'text': str(text), 'box': [round(v, 1) for v in box], 'score': round(float(score), 3)})
    out.sort(key=lambda o: (round(o['box'][1] / 20), o['box'][0]))
    return out


def annotate(img, dets: list[dict], path: str, max_w: int = 1600) -> list[dict]:
    """画出采信的头像框和编号（A1、A2…），存为 PNG，返回编号表。"""
    import cv2
    import numpy as np
    from PIL import Image, ImageDraw, ImageFont
    H0, W0 = img.shape[:2]
    f = max_w / W0 if W0 > max_w else 1.0
    im = cv2.resize(img, (int(W0 * f), int(H0 * f)), interpolation=cv2.INTER_AREA) if f != 1.0 else img.copy()
    pil = Image.fromarray(cv2.cvtColor(im, cv2.COLOR_BGR2RGB))
    dr = ImageDraw.Draw(pil)
    fs = max(14, int(min((d['box'][2] for d in dets), default=60) * f * 0.28))
    font = ImageFont.truetype(str(FONT), fs) if FONT.exists() else ImageFont.load_default()
    table = []
    for i, d in enumerate(sorted(dets, key=lambda d: (round(d['box'][1] / max(d['box'][3], 1)), d['box'][0])), 1):
        x, y, w, h = (v * f for v in d['box'])
        tag = f'A{i}'
        dr.rectangle([x, y, x + w, y + h], outline=(255, 0, 0), width=3)
        dr.rectangle([x, y, x + fs * 1.6, y + fs * 1.15], fill=(255, 0, 0))
        dr.text((x + 2, y), tag, fill=(255, 255, 255), font=font)
        table.append({'tag': tag, **d})
    pil.save(path)
    return table


def contact_sheet(img, groups: list[dict], ops: list[dict], path: str) -> None:
    """评测用：每行 = [一图流里的头像区域 | 匹配到的干员的标准头像 | 半身像 _1 上半 | 半身像 _2 上半 | 名字、内点/第二名、是否采信]。"""
    import cv2
    import numpy as np
    from PIL import Image, ImageDraw, ImageFont
    by = {o['name']: o for o in ops}
    rows = []
    font = ImageFont.truetype(str(FONT), 22) if FONT.exists() else ImageFont.load_default()
    for g in sorted(groups, key=lambda g: (g['box'][1], g['box'][0])):
        x, y, w, h = (int(v) for v in g['box'])
        crop = img[max(0, y):y + h, max(0, x):x + w]
        if crop.size == 0:
            continue
        cells = [cv2.resize(crop, (140, 140))]
        op = by[g['name']]
        cells.append(cv2.resize(read_image(op['avatar']), (140, 140)) if os.path.exists(op['avatar']) else np.full((140, 140, 3), 200, np.uint8))
        for k in (1, 2):
            pp = PORTRAITS / f"{op['charId']}_{k}.png"
            cells.append(cv2.resize(read_image(str(pp))[:180], (140, 140)) if pp.exists() else np.full((140, 140, 3), 200, np.uint8))
        label = np.full((140, 260, 3), 255, np.uint8)
        pil = Image.fromarray(label)
        ImageDraw.Draw(pil).text((6, 10), f"{g['name']}\n内点 {g['score']:.0f} / 第二 {g['second']:.0f}\n{'采信' if g.get('accepted') else '不采信'}",
                                 fill=(0, 0, 0) if g.get('accepted') else (200, 0, 0), font=font)
        cells.append(np.array(pil))
        rows.append(np.hstack(cells))
    if rows:
        cv2.imwrite(path, np.vstack(rows))


# ---------------------------------------------------------------------------
# 模型整理
# ---------------------------------------------------------------------------

PROMPT = """只用 read_file 按顺序读取当前目录下的图片 {FILES}，不要运行任何命令或脚本，不要裁剪、放大或另存图片，不要联网，不要使用图片以外的知识。
这是一张明日方舟「卫戍协议」攻略图（一图流）{SPLIT}。程序已经认出的干员头像用红框标出，框左上角是编号。

已认出的头像（编号 = 干员名，由程序把头像与游戏立绘逐一比对得到，可信）：
{TABLE}
图中没有红框的头像都是“未识别头像”。

OCR 读到的全部文字（程序识别，可能有个别错字，只用来帮你辨认；你输出的文字必须是图中实际写的，照图抄）：
{OCR}

任务：把整张图按原有分区逐字转录成 markdown（标题、分区名、表格；一个头像配一段说明的版式，写成表格或“- 干员名：说明”的列表）。
- 头像对应的干员名只能用上面编号表里的名字；没有红框的头像写“未识别头像”；绝对不要自己认头像、猜名字。
- 图中的文字照抄，不改写、不总结、不补充；看不清的字用 □。
- 不要输出编号（A1 等），直接写干员名。
- 如果图片里没有攻略文字（只是游戏截图、战绩、海报），只输出一行：NO_GUIDE_TEXT。
只输出转录结果，不要任何解释。"""

TILE_H = 1600        # 长图按这个高度（≤1600 宽的工作图像素）切段交给模型，相邻段重叠 TILE_OVERLAP
TILE_OVERLAP = 120


# 模型额度用完 / 服务器没算力（503）：当晚停止或跳过，不把图片记为失败（见 agy_run.py 的说明）
QuotaExhausted = agy_run.QuotaExhausted
CapacityError = agy_run.CapacityError
AuthError = agy_run.AuthError
# 用哪个模型按 agy_run.POLICIES['bulk']：先 Gemini Hydrogen（每周剩 25%、5 小时剩 30% 以上），不够再用 Opus（Claude 池
# 剩 70%/50% 以上），都不够就不跑或停下，把额度留给 06:20 的每日更新


def tile_files(annot_path: Path, work: Path) -> list[str]:
    """标注图高度不超过 1.25 × TILE_H 就整张给模型，否则从上到下切段（相邻段重叠）。返回文件名列表。"""
    import cv2
    im = cv2.imread(str(annot_path))
    h = im.shape[0]
    if h <= TILE_H * 1.25:
        return [annot_path.name]
    names = []
    for i, (y0, y1) in enumerate(_bands(h, TILE_H, TILE_OVERLAP), 1):
        n = f'part_{i:02d}.png'
        cv2.imwrite(str(work / n), im[y0:y1])
        names.append(n)
    return names


def run_model(work: Path, files: list[str], table: list[dict], lines: list[dict], timeout: int = 900) -> tuple[str, str]:
    tab = '\n'.join(f"{d['tag']} = {d['name']}" for d in table) or '（没有认出任何头像）'
    ocr = '\n'.join(ln['text'] for ln in lines)[:8000] or '（没有读到文字）'
    split = '' if len(files) == 1 else f'，因为太长被从上到下切成了 {len(files)} 段（相邻两段有少量重叠，重叠处的内容只写一次）'
    prompt = (PROMPT.replace('{FILES}', '、'.join(files)).replace('{SPLIT}', split)
              .replace('{TABLE}', tab).replace('{OCR}', ocr))
    # 只读：agy 侧硬性禁止跑命令和写文件（不只靠提示词），503 连续出现就换模型，见 agy_run.py。
    # 每张图都按当时的额度重新挑模型（/quota 结果缓存 2 分钟）；一个都不够就当作额度用完，当晚停止
    models, why = agy_run.choose('bulk')
    if not models:
        raise QuotaExhausted(why)
    return agy_run.run(prompt, work, models, timeout=timeout, read_only=True,
                       log=lambda m: print(m, flush=True))


def quota_ok() -> tuple[bool, str]:
    """额度是否够跑（agy_run.choose('bulk') 有没有可用的模型）。查不到额度时按“够”处理（不因 /quota 本身出错而停掉
    整晚的任务），但写进日志。"""
    models, why = agy_run.choose('bulk')
    return bool(models), why


# ---------------------------------------------------------------------------
# 单张图片
# ---------------------------------------------------------------------------

def analyse(img, ops, names) -> tuple[list[dict], list[dict], list[dict]]:
    """返回 (OCR 行, 全部候选组, 采信的头像)。采信 = 分数与差距达标，且两项自动核对都没有给出矛盾。"""
    lines = ocr_lines(img)
    groups = match_avatars(img, ops)
    by_name = {o['name']: o for o in ops}
    op_names = set(by_name)
    accepted = []
    for g in groups:
        g['check'] = check_detection(g, by_name[g['name']], lines, names, op_names)
        # 头像下方写着别的干员名 → 不采信；附近提到的盟约对不上 → 只对弱匹配（内点 < STRONG）不采信，
        # 因为一图流里头像旁边的文字常是整行的盟约组合或邻居的说明，强匹配不因此否决（核对结果照样记录）
        g['accepted'] = (accept(g) and g['check']['nameOk'] is not False
                         and not (g['check']['bondsOk'] is False and g['score'] < STRONG))
        if g['accepted']:
            accepted.append(g)
    return lines, groups, accepted


def parse_image(key: str, url: str, meta: dict, out_dir: Path, ops, names, force=False) -> dict:
    out_json = out_dir / f'{key}.json'
    if out_json.exists() and not force:
        return {'skipped': True}
    t0 = time.time()
    work = Path(tempfile.mkdtemp(prefix='img_parse_'))
    try:
        raw = work / 'src.img'
        req = urllib.request.Request(url, headers={'User-Agent': 'Mozilla/5.0', 'Referer': 'https://www.skland.com/'})
        for attempt in range(3):
            try:
                with urllib.request.urlopen(req, timeout=60) as r:
                    raw.write_bytes(r.read())
                break
            except Exception:  # noqa: BLE001
                if attempt == 2:
                    raise
                time.sleep(10 * (attempt + 1))
        with CV_LOCK:
            img = read_image(str(raw))
            H0, W0 = img.shape[:2]
            lines, groups, accepted = analyse(img, ops, names)
            table = annotate(img, accepted, str(work / 'annot.png'))
            files = tile_files(work / 'annot.png', work)
            del img
        t_cv = time.time() - t0
        text, model = run_model(work, files, table, lines)
        no_guide = text.strip().startswith('NO_GUIDE_TEXT')
        ocr_text = ''.join(ln['text'] for ln in lines)
        if no_guide:
            checked, ver = '', {'units': 0, 'droppedLines': 0, 'blankedCells': 0, 'passRate': None, 'dropped': []}
        else:
            tiers = {o['name']: o['tier'] for o in ops if o.get('tier')}
            checked, ver = verify_markdown(text, ocr_text, {d['name'] for d in accepted}, tiers=tiers)
        rec = {
            'key': key, 'post': meta.get('post'), 'n': meta.get('n'), 'url': url, 'postUrl': meta.get('postUrl'),
            'title': meta.get('title'), 'author': meta.get('author'), 'date': meta.get('date'),
            'size': [int(W0), int(H0)], 'noGuideText': no_guide,
            'avatars': [{'tag': d['tag'], 'name': d['name'], 'box': d['box'], 'score': d['score'], 'margin': d['margin'], 'check': d['check']} for d in table],
            'rejectedAvatars': [{k: g[k] for k in ('name', 'box', 'score', 'margin', 'check')} for g in groups if not g['accepted'] and g['score'] >= 6],
            'ocr': lines, 'modelText': text, 'verify': ver,
            'run': {'model': model, 'at': now_iso(), 'parts': len(files), 'cvSec': round(t_cv, 1), 'totalSec': round(time.time() - t0, 1),
                    'params': {'MIN_INL': MIN_INL, 'RATIO': RATIO, 'LOWE': LOWE, 'WORK_W': WORK_W}},
        }
        write_outputs(rec, checked, out_dir)
        return {'skipped': False, 'avatars': len(table), 'lines': len(lines), 'pass': ver['passRate'], 'noGuide': no_guide,
                'parts': len(files), 'sec': rec['run']['totalSec'], 'cv': rec['run']['cvSec']}
    finally:
        shutil.rmtree(work, ignore_errors=True)


def write_outputs(rec: dict, checked: str, out_dir: Path) -> None:
    out_dir.mkdir(parents=True, exist_ok=True)
    p = out_dir / f"{rec['key']}.json"
    tmp = p.with_suffix('.tmp')
    tmp.write_text(json.dumps(rec, ensure_ascii=False, indent=1, default=float), encoding='utf-8')
    os.replace(tmp, p)
    names = '、'.join(dict.fromkeys(a['name'] for a in rec['avatars'])) or '无'
    head = [f"<!-- post={rec['post']} image={rec['n']} url={rec['url']} model={rec['run']['model']} -->",
            f"<!-- 头像比对认出：{names}；文字逐行与 OCR 核对，通过率 {rec['verify']['passRate']} -->"]
    body = 'NO_GUIDE_TEXT\n' if rec['noGuideText'] else checked
    (out_dir / f"{rec['key']}.md").write_text('\n'.join(head) + '\n' + body, encoding='utf-8')


# ---------------------------------------------------------------------------
# CLI
# ---------------------------------------------------------------------------

def cmd_eval(src: str, annot_dir: str | None) -> None:
    ops, names = load_operators(), bond_names()
    files = sorted(p for p in Path(src).iterdir() if p.is_file())
    tot = {'images': 0, 'accepted': 0, 'nameChecked': 0, 'nameOk': 0, 'bondChecked': 0, 'bondOk': 0, 'rejected_hi': 0}
    rows = []
    for p in files:
        t0 = time.time()
        img = read_image(str(p))
        lines, groups, accepted = analyse(img, ops, names)
        tot['images'] += 1
        tot['accepted'] += len(accepted)
        for g in groups:
            if g['score'] < 6:
                continue
            c = g['check']
            if c['nameOk'] is not None and accept(g):
                tot['nameChecked'] += 1
                tot['nameOk'] += c['nameOk']
            if c['bondsOk'] is not None and accept(g):
                tot['bondChecked'] += 1
                tot['bondOk'] += c['bondsOk']
            if not g['accepted']:
                tot['rejected_hi'] += 1
            rows.append({'file': p.name, **{k: g[k] for k in ('name', 'score', 'margin', 'accepted')}, **c})
        if annot_dir:
            os.makedirs(annot_dir, exist_ok=True)
            contact_sheet(img, [g for g in groups if g['score'] >= 6], ops, os.path.join(annot_dir, p.stem + '_pairs.png'))
        print(f"{p.name}: {img.shape[1]}x{img.shape[0]} ocr={len(lines)} cand≥6={sum(g['score'] >= 6 for g in groups)} "
              f"accepted={len(accepted)} {time.time() - t0:.1f}s :: " + ' '.join(f"{g['name']}({g['score']:.0f}/{g['second']:.0f})" for g in accepted), flush=True)
    json.dump(rows, open('/tmp/img_parse/eval_rows.json', 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
    print('EVAL', json.dumps(tot, ensure_ascii=False))


def main() -> None:
    ap = argparse.ArgumentParser(description='一图流图片解析')
    ap.add_argument('keys', nargs='*')
    ap.add_argument('--auto', action='store_true')
    ap.add_argument('--list', action='store_true')
    ap.add_argument('--force', action='store_true')
    ap.add_argument('--limit', type=int)
    ap.add_argument('--budget-min', type=int, default=120)
    ap.add_argument('--jobs', type=int, default=1, help='同时进行的模型调用数')
    ap.add_argument('--out', type=Path, default=OUT_DIR)
    ap.add_argument('--eval')
    ap.add_argument('--annot')
    a = ap.parse_args()
    if a.eval:
        cmd_eval(a.eval, a.annot)
        return
    state = load_state()
    if a.list:
        for q in build_queue(a.out, state)[: a.limit or 30]:
            print(f"{q['key']:<14} {q['score']:>6}  {q['title'][:40]}")
        return
    posts = {p['id']: p for p in json.loads(POSTS.read_text(encoding='utf-8'))['posts']}
    if a.auto:
        queue = build_queue(a.out, state)
    else:
        queue = []
        for k in a.keys:
            pid, n = k.rsplit('_', 1)
            p = posts[pid]
            queue.append({'key': k, 'post': pid, 'n': int(n), 'url': p['images'][int(n)], 'title': p.get('title') or ''})
    if a.limit:
        queue = queue[: a.limit]
    ops, names = load_operators(), bond_names()
    t0 = time.time()
    cnt = {'done': 0, 'failed': 0, 'skipped': 0, 'deferred': 0, 'capacityStreak': 0}
    stop = threading.Event()
    lock = threading.Lock()

    def work(q: dict) -> None:
        if stop.is_set():
            return
        if a.auto and not should_start(time.time() - t0, a.budget_min * 60):
            if not stop.is_set():
                print('budget reached', flush=True)
            stop.set()
            return
        p = posts.get(q['post'], {})
        meta = {'post': q['post'], 'n': q['n'], 'postUrl': p.get('url'), 'title': p.get('title'), 'author': p.get('author'), 'date': p.get('date')}
        try:
            r = parse_image(q['key'], q['url'], meta, a.out, ops, names, force=a.force)
        except QuotaExhausted:
            stop.set()
            print(f"{now_iso()} agy 额度用完，停止本次解析（{q['key']} 未计为失败）", flush=True)
            return
        except AuthError as e:
            stop.set()
            print(f"{now_iso()} {e}，停止本次解析（{q['key']} 未计为失败）", flush=True)
            return
        except CapacityError:
            with lock:
                cnt['deferred'] += 1
                cnt['capacityStreak'] += 1
                if cnt['capacityStreak'] >= 3:
                    stop.set()
            print(f"{now_iso()} {q['key']} 模型没算力（503），留到下次" + ('；连续 3 次，停止本次解析' if stop.is_set() else ''), flush=True)
            return
        except Exception as e:  # noqa: BLE001
            with lock:
                cnt['failed'] += 1
                ent = state.setdefault('failed', {}).setdefault(q['key'], {'n': 0})
                ent.update(n=ent['n'] + 1, last=now_iso(), err=str(e)[:300])
                save_state(state)
            print(f"{now_iso()} {q['key']} FAIL {str(e)[:200]}", flush=True)
            return
        with lock:
            if r.get('skipped'):
                cnt['skipped'] += 1
                return
            cnt['done'] += 1
            cnt['capacityStreak'] = 0
            state.get('failed', {}).pop(q['key'], None)
            save_state(state)
            recheck = a.auto and cnt['done'] % 10 == 0
        if recheck:
            ok, msg = quota_ok()
            print(f'{now_iso()} 额度复查：{msg}', flush=True)
            if not ok:
                stop.set()
                print('agy 额度低于下限，停止本次解析（留给每日更新）', flush=True)
        print(f"{now_iso()} {q['key']} avatars={r['avatars']} ocr={r['lines']} pass={r['pass']} noGuide={r['noGuide']} parts={r['parts']} "
              f"cv={r['cv']}s total={r['sec']}s", flush=True)

    if a.auto:
        ok, msg = quota_ok()
        print(f'{now_iso()} 额度：{msg}', flush=True)
        if not ok:
            print('agy 额度低于下限（见 agy_run.POLICIES 的 bulk），本次不跑', flush=True)
            return
    # 头像识别 / OCR 在 CV_LOCK 里串行，只有模型调用（基本是在等网络）并行
    with ThreadPoolExecutor(max_workers=max(1, a.jobs)) as ex:
        list(ex.map(work, queue))
    print(f"IMG done={cnt['done']} failed={cnt['failed']} deferred={cnt['deferred']} skipped={cnt['skipped']} elapsed={round(time.time() - t0)}")
    sys.exit(1 if cnt['failed'] and not cnt['done'] else 0)


if __name__ == '__main__':
    main()
