"""单元测试：bili_asr.py 纯函数。
用系统 python3 运行，不需要网络和模型。
  python3 -m unittest discover -s scripts/build -p 'test_bili_asr.py'
"""

import contextlib
import io
import json
import os
import sys
import tempfile
import unittest
from pathlib import Path

# 把 scripts/research 加入路径，以便 import bili_asr
REPO_ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(REPO_ROOT / "scripts" / "research"))

import bili_asr as ba


class TestParseDuration(unittest.TestCase):
    def test_mm_ss(self):
        self.assertEqual(ba.parse_duration("6:12"), 372)

    def test_hh_mm_ss(self):
        self.assertEqual(ba.parse_duration("1:02:03"), 3723)

    def test_empty(self):
        self.assertEqual(ba.parse_duration(""), 0)

    def test_dash(self):
        self.assertEqual(ba.parse_duration("-"), 0)

    def test_none(self):
        self.assertEqual(ba.parse_duration(None), 0)

    def test_zero_minutes(self):
        self.assertEqual(ba.parse_duration("0:45"), 45)


class TestParseDurationSeconds(unittest.TestCase):
    def test_plain_seconds(self):
        self.assertEqual(ba.parse_duration("343"), 343)
        self.assertEqual(ba.parse_duration(343), 343)


class TestBuildQueue(unittest.TestCase):
    """测试队列筛选与排序。"""

    def _make_env(self, videos, existing_bvids=None, failed=None):
        """创建临时目录和临时 bili_videos.json，返回 (out_dir, state)。"""
        tmp = tempfile.mkdtemp()
        out_dir = Path(tmp) / "video_asr"
        out_dir.mkdir()

        # 写 bili_videos.json
        videos_file = Path(tmp) / "bili_videos.json"
        videos_file.write_text(
            json.dumps({"videos": videos}, ensure_ascii=False), encoding="utf-8"
        )

        # Monkey-patch BILI_VIDEOS
        self._orig_bili = ba.BILI_VIDEOS
        ba.BILI_VIDEOS = videos_file

        # 创建已有输出
        for bvid in (existing_bvids or []):
            (out_dir / f"{bvid}.json").write_text("{}", encoding="utf-8")

        state = {"failed": {}}
        for bvid, n in (failed or {}).items():
            state["failed"][bvid] = {"n": n, "last": "2026-01-01T00:00", "err": "test"}

        return out_dir, state

    def tearDown(self):
        if hasattr(self, "_orig_bili"):
            ba.BILI_VIDEOS = self._orig_bili

    def test_title_not_matching_excluded(self):
        videos = [
            {"bvid": "BV001", "title": "日常视频", "duration": "5:00", "play": 100},
        ]
        out_dir, state = self._make_env(videos)
        q = ba.build_queue(out_dir, state)
        self.assertEqual(len(q), 0)

    def test_too_short_excluded(self):
        videos = [
            {"bvid": "BV002", "title": "攻略视频", "duration": "0:50", "play": 100},
        ]
        out_dir, state = self._make_env(videos)
        q = ba.build_queue(out_dir, state)
        self.assertEqual(len(q), 0)

    def test_too_long_excluded(self):
        videos = [
            {"bvid": "BV003", "title": "攻略视频", "duration": "41:00", "play": 100},
        ]
        out_dir, state = self._make_env(videos)
        q = ba.build_queue(out_dir, state)
        self.assertEqual(len(q), 0)

    def test_already_done_excluded(self):
        videos = [
            {"bvid": "BV004", "title": "攻略视频", "duration": "5:00", "play": 100},
        ]
        out_dir, state = self._make_env(videos, existing_bvids=["BV004"])
        q = ba.build_queue(out_dir, state)
        self.assertEqual(len(q), 0)

    def test_failed_3_times_excluded(self):
        videos = [
            {"bvid": "BV005", "title": "攻略视频", "duration": "5:00", "play": 100},
        ]
        out_dir, state = self._make_env(videos, failed={"BV005": 3})
        q = ba.build_queue(out_dir, state)
        self.assertEqual(len(q), 0)

    def test_failed_2_times_included(self):
        videos = [
            {"bvid": "BV006", "title": "攻略视频", "duration": "5:00", "play": 100},
        ]
        out_dir, state = self._make_env(videos, failed={"BV006": 2})
        q = ba.build_queue(out_dir, state)
        self.assertEqual(len(q), 1)

    def test_play_sort_descending(self):
        videos = [
            {"bvid": "BV010", "title": "攻略视频A", "duration": "5:00", "play": 50},
            {"bvid": "BV011", "title": "攻略视频B", "duration": "5:00", "play": 200},
            {"bvid": "BV012", "title": "攻略视频C", "duration": "5:00", "play": 100},
        ]
        out_dir, state = self._make_env(videos)
        q = ba.build_queue(out_dir, state)
        plays = [v["play"] for v in q]
        self.assertEqual(plays, sorted(plays, reverse=True))

    def test_rate_limited_go_last(self):
        videos = [
            {"bvid": "BV030", "title": "攻略", "duration": "5:00", "play": 900},
            {"bvid": "BV031", "title": "攻略", "duration": "5:00", "play": 500},
            {"bvid": "BV032", "title": "攻略", "duration": "5:00", "play": 100},
        ]
        out_dir, state = self._make_env(videos)
        state["failed"]["BV030"] = {"n": 0, "rateLimited": 2}
        state["failed"]["BV031"] = {"n": 0, "rateLimited": 1}
        q = ba.build_queue(out_dir, state)
        self.assertEqual([v["bvid"] for v in q], ["BV032", "BV031", "BV030"])

    def test_same_play_bvid_ascending(self):
        videos = [
            {"bvid": "BV020", "title": "攻略", "duration": "5:00", "play": 100},
            {"bvid": "BV019", "title": "攻略", "duration": "5:00", "play": 100},
            {"bvid": "BV021", "title": "攻略", "duration": "5:00", "play": 100},
        ]
        out_dir, state = self._make_env(videos)
        q = ba.build_queue(out_dir, state)
        bvids = [v["bvid"] for v in q]
        self.assertEqual(bvids, sorted(bvids))


class TestBudget(unittest.TestCase):
    def test_estimate_formula(self):
        self.assertAlmostEqual(ba.estimate_sec(240), 90.0)

    def test_budget_stops_when_exceeded(self):
        self.assertFalse(ba.should_start(0, 240, 60))
        self.assertFalse(ba.should_start(100, 240, 180))

    def test_budget_allows_when_within(self):
        self.assertTrue(ba.should_start(0, 240, 120))
        self.assertTrue(ba.should_start(30, 240, 120))


class TestCleanSegments(unittest.TestCase):
    def test_strip_and_drop_empty(self):
        segs = [{"s": 0, "e": 1, "t": " 大家好 "}, {"s": 1, "e": 2, "t": "  "}]
        out, n = ba.clean_segments(segs)
        self.assertEqual([s["t"] for s in out], ["大家好"])
        self.assertEqual(n, 0)

    def test_drop_known_hallucinations(self):
        segs = [{"s": 0, "e": 1, "t": "请不吝点赞 订阅 转发 打赏支持明镜与点点栏目"},
                {"s": 1, "e": 2, "t": "字幕by索兰娅"},
                {"s": 2, "e": 3, "t": "记得点赞投币收藏"}]
        out, n = ba.clean_segments(segs)
        self.assertEqual(n, 2)
        self.assertEqual([s["t"] for s in out], ["记得点赞投币收藏"])


class TestGlossaryFile(unittest.TestCase):
    def test_check_rejects_non_idempotent(self):
        with self.assertRaises(ValueError):
            ba.check_glossary({"斯卡蒂": "浊心斯卡蒂"})
        with self.assertRaises(ValueError):   # cascades: 卓星斯卡蒂 -> 浊心斯卡蒂, then 斯卡蒂 -> ...
            ba.check_glossary({"卓星斯卡蒂": "浊心斯卡蒂", "斯卡蒂": "斯卡帝"})
        ba.check_glossary({"阿哥尔": "阿戈尔"})

    def test_repo_glossary_is_safe(self):
        g = ba.load_glossary()   # raises if unsafe
        self.assertTrue(g["prompt"])
        self.assertGreater(len(g["replace"]), 50)

    def test_reapply_is_idempotent_and_counts(self):
        tmp = Path(tempfile.mkdtemp())
        g = tmp / "asr_glossary.json"
        g.write_text(json.dumps({"prompt": "", "replace": {"阿哥尔": "阿戈尔"}}, ensure_ascii=False), encoding="utf-8")
        orig = ba.GLOSSARY_PATH
        ba.GLOSSARY_PATH = g
        try:
            r = {"bvid": "BV1test", "asr": {"model": "m", "at": "2026-11-18T10:00", "glossarySha1": "old"},
                 "post": {"fixes": {}}, "segments": [{"s": 3661.0, "e": 3662.0, "t": "阿哥尔吞噬阿哥尔"}]}
            ba.write_outputs(r, tmp)
            self.assertEqual(ba.reapply_glossary(tmp, ba.load_glossary()), (1, 2))
            self.assertEqual(ba.reapply_glossary(tmp, ba.load_glossary()), (0, 0))
            back = json.loads((tmp / "BV1test.json").read_text(encoding="utf-8"))
            self.assertEqual(back["segments"][0]["t"], "阿戈尔吞噬阿戈尔")
            self.assertEqual(back["post"]["fixes"], {"阿哥尔": 2})
            txt = (tmp / "BV1test.txt").read_text(encoding="utf-8").splitlines()
            self.assertTrue(txt[0].startswith("# BV1test 视频语音 AI 转写"))
            self.assertEqual(txt[2], "1:01:01\t阿戈尔吞噬阿戈尔")
        finally:
            ba.GLOSSARY_PATH = orig


class TestDropRepeatSegments(unittest.TestCase):
    def _seg(self, t):
        return {"s": 0.0, "e": 1.0, "t": t}

    def test_3_consecutive_same_dropped_to_1(self):
        segs = [self._seg("abc")] * 3
        result, dropped = ba.drop_repeat_segments(segs)
        self.assertEqual(len(result), 1)
        self.assertEqual(dropped, 2)

    def test_2_consecutive_same_kept(self):
        segs = [self._seg("abc"), self._seg("abc")]
        result, dropped = ba.drop_repeat_segments(segs)
        self.assertEqual(len(result), 2)
        self.assertEqual(dropped, 0)

    def test_4_consecutive_same_dropped_to_1(self):
        segs = [self._seg("xyz")] * 4
        result, dropped = ba.drop_repeat_segments(segs)
        self.assertEqual(len(result), 1)
        self.assertEqual(dropped, 3)

    def test_mixed_sequences(self):
        segs = [
            self._seg("a"), self._seg("b"), self._seg("b"), self._seg("b"),
            self._seg("c"),
        ]
        result, dropped = ba.drop_repeat_segments(segs)
        self.assertEqual(len(result), 3)  # a, b, c
        self.assertEqual(dropped, 2)

    def test_empty(self):
        result, dropped = ba.drop_repeat_segments([])
        self.assertEqual(result, [])
        self.assertEqual(dropped, 0)


class TestCollapseInlineRepeats(unittest.TestCase):
    def _seg(self, t):
        return {"s": 0.0, "e": 1.0, "t": t}

    def test_4_repeats_collapsed(self):
        segs = [self._seg("abababab")]  # "ab" repeated 4 times
        result, count = ba.collapse_inline_repeats(segs)
        self.assertEqual(result[0]["t"], "ab")
        self.assertGreater(count, 0)

    def test_3_repeats_not_collapsed(self):
        segs = [self._seg("ababab")]  # "ab" repeated 3 times
        result, count = ba.collapse_inline_repeats(segs)
        # 3 repetitions should NOT be collapsed (needs >=4)
        self.assertEqual(result[0]["t"], "ababab")
        self.assertEqual(count, 0)

    def test_no_repeat(self):
        segs = [self._seg("正常的文本")]
        result, count = ba.collapse_inline_repeats(segs)
        self.assertEqual(result[0]["t"], "正常的文本")
        self.assertEqual(count, 0)


class TestApplyGlossary(unittest.TestCase):
    def _seg(self, t):
        return {"s": 0.0, "e": 1.0, "t": t}

    def test_basic_replace(self):
        segs = [self._seg("这是错误的写法")]
        replace = {"错误的写法": "正确的写法"}
        result, fixes = ba.apply_glossary(segs, replace)
        self.assertEqual(result[0]["t"], "这是正确的写法")
        self.assertEqual(fixes.get("错误的写法"), 1)

    def test_long_key_first(self):
        segs = [self._seg("ABCDE")]
        replace = {"AB": "X", "ABCDE": "Y"}
        result, fixes = ba.apply_glossary(segs, replace)
        # 长键 "ABCDE" 先替换
        self.assertEqual(result[0]["t"], "Y")
        self.assertIn("ABCDE", fixes)
        self.assertNotIn("AB", fixes)

    def test_count_multiple(self):
        segs = [self._seg("aXaXa")]
        replace = {"X": "O"}
        result, fixes = ba.apply_glossary(segs, replace)
        self.assertEqual(fixes.get("X"), 2)
        self.assertEqual(result[0]["t"], "aOaOa")

    def test_empty_replace(self):
        segs = [self._seg("原文")]
        result, fixes = ba.apply_glossary(segs, {})
        self.assertEqual(result[0]["t"], "原文")
        self.assertEqual(fixes, {})


class TestChunks(unittest.TestCase):
    def _seg(self, s, t):
        return {"s": float(s), "e": float(s) + 1.0, "t": t}

    def test_basic_chunking(self):
        segs = [self._seg(i, "a" * 100) for i in range(10)]
        result = ba.chunks(segs, max_chars=350)
        # 每块最多 350 字
        for start, text in result:
            self.assertLessEqual(len(text), 350)

    def test_start_sec_correct(self):
        segs = [self._seg(5, "hello"), self._seg(10, "world")]
        result = ba.chunks(segs, max_chars=5000)
        self.assertEqual(len(result), 1)
        self.assertAlmostEqual(result[0][0], 5.0)

    def test_oversized_single_seg(self):
        # 单个超长 segment 单独成块，不截断
        long_text = "x" * 10000
        segs = [self._seg(0, long_text)]
        result = ba.chunks(segs, max_chars=5000)
        self.assertEqual(len(result), 1)
        self.assertEqual(result[0][1], long_text)

    def test_punct_join(self):
        # 前一个 segment 不以标点结尾时，补"，"
        segs = [self._seg(0, "你好"), self._seg(1, "世界")]
        result = ba.chunks(segs, max_chars=5000)
        self.assertEqual(len(result), 1)
        self.assertIn("，", result[0][1])

    def test_punct_no_join_when_ends_with_punct(self):
        # 前一个以标点结尾时，不补"，"
        segs = [self._seg(0, "你好。"), self._seg(1, "世界")]
        result = ba.chunks(segs, max_chars=5000)
        self.assertEqual(len(result), 1)
        # "你好。世界" 不含多余的"，"
        self.assertNotIn("，", result[0][1])

    def test_multiple_chunks_start_sec(self):
        # 两个块时，第二块的起始秒应该是第二块第一个 segment 的起始秒
        segs = [self._seg(0, "a" * 300), self._seg(10, "b" * 300)]
        result = ba.chunks(segs, max_chars=350)
        self.assertEqual(len(result), 2)
        self.assertAlmostEqual(result[1][0], 10.0)

    def test_empty(self):
        result = ba.chunks([], max_chars=5000)
        self.assertEqual(result, [])


class TestFmtTimestamp(unittest.TestCase):
    def test_mm_ss(self):
        self.assertEqual(ba.fmt_timestamp(372), "06:12")

    def test_h_mm_ss(self):
        self.assertEqual(ba.fmt_timestamp(3723), "1:02:03")

    def test_zero(self):
        self.assertEqual(ba.fmt_timestamp(0), "00:00")

    def test_59_min(self):
        self.assertEqual(ba.fmt_timestamp(3599), "59:59")

    def test_exactly_1_hour(self):
        self.assertEqual(ba.fmt_timestamp(3600), "1:00:00")


if __name__ == "__main__":
    unittest.main()


class TestRateLimit(unittest.TestCase):
    MSG = "yt-dlp failed after 3 retries: ERROR: \n[download] Got error: HTTP Error 567: Unknown Status. Giving up after 3 retries"

    def test_rate_limit_counted_apart(self):
        st = {"failed": {}}
        ba.mark_failed(st, "BV1", self.MSG)
        ba.mark_failed(st, "BV1", "ffmpeg failed: Output file does not contain any stream")
        self.assertEqual((st["failed"]["BV1"]["rateLimited"], st["failed"]["BV1"]["n"]), (1, 1))

    def test_queue_blocked(self):
        self.assertFalse(ba.queue_blocked({"n": 2, "rateLimited": 9}))
        self.assertTrue(ba.queue_blocked({"n": 3}))
        self.assertTrue(ba.queue_blocked({"n": 0, "rateLimited": 10}))

    def test_breaker_stops_the_run(self):
        tmp = Path(tempfile.mkdtemp())
        (tmp / "out").mkdir()
        vids = [{"bvid": f"BV{i}", "title": "攻略", "duration": "5:00", "play": 100 - i} for i in range(6)]
        (tmp / "v.json").write_text(json.dumps({"videos": vids}, ensure_ascii=False), encoding="utf-8")
        calls = []

        def boom(bvid, *a, **k):
            calls.append(bvid)
            raise RuntimeError(self.MSG)

        saved = (ba.BILI_VIDEOS, ba.transcribe_video, ba.save_state, ba.time.sleep)
        ba.BILI_VIDEOS, ba.transcribe_video, ba.save_state, ba.time.sleep = tmp / "v.json", boom, lambda s: None, lambda s: None
        try:
            st = {"failed": {}}
            with contextlib.redirect_stdout(io.StringIO()):   # run_auto prints a summary line; keep test output clean
                done, failed, _ = ba.run_auto(tmp / "out", "m", 1, 240, None, {"prompt": "", "replace": {}}, {}, st)
        finally:
            ba.BILI_VIDEOS, ba.transcribe_video, ba.save_state, ba.time.sleep = saved
        self.assertEqual((done, failed), (0, ba.BREAKER))
        self.assertEqual(calls, ["BV0", "BV1", "BV2"])
        self.assertTrue(all(st["failed"][b]["rateLimited"] == 1 and st["failed"][b]["n"] == 0 for b in calls))


class TestDownloadFailFast(unittest.TestCase):
    def _run(self, stderr):
        calls = []

        class R:
            returncode, stdout = 1, ""

        def fake_run(cmd, **k):
            calls.append(cmd)
            r = R(); r.stderr = stderr
            return r

        saved = (ba.subprocess.run, ba.time.sleep)
        ba.subprocess.run, ba.time.sleep = fake_run, lambda s: None
        try:
            with self.assertRaises(RuntimeError) as cm:
                ba.download_audio("https://www.bilibili.com/video/BV1x", tempfile.mkdtemp())
        finally:
            ba.subprocess.run, ba.time.sleep = saved
        return len(calls), str(cm.exception)

    def test_downloads_in_ranges(self):
        calls = []

        class R:
            returncode, stdout, stderr = 1, "", "ERROR: HTTP Error 567"

        saved = (ba.subprocess.run, ba.time.sleep)
        ba.subprocess.run, ba.time.sleep = (lambda cmd, **k: calls.append(cmd) or R()), lambda s: None
        try:
            with self.assertRaises(RuntimeError):
                ba.download_audio("https://www.bilibili.com/video/BV1x", tempfile.mkdtemp())
        finally:
            ba.subprocess.run, ba.time.sleep = saved
        # B 站 CDN 对整段请求回 567，必须分段
        self.assertTrue(all(c[c.index("--http-chunk-size") + 1] == "1M" for c in calls))

    def test_rate_limit_gives_up_after_two_attempts(self):
        n, msg = self._run("ERROR: \n[download] Got error: HTTP Error 567: Unknown Status")
        self.assertEqual(n, 2)
        self.assertIn("after 2 attempts", msg)

    def test_other_errors_keep_retrying(self):
        n, _ = self._run("ERROR: Unable to extract initial state")
        self.assertEqual(n, 4)
