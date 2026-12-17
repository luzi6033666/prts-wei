"""scripts/ops/pipeline_health.py: when a nightly pipeline (ASR, image parsing) counts as stalled, and the alert it raises."""
import contextlib
import io
import os
import sys
import tempfile
import types
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[2] / 'scripts' / 'ops'))
import pipeline_health as ph


def run(date, body, exit=0, script='asr.sh'):
    lines = [f'===== {date} 01:30:01 {script} start args: --auto ====='] + body
    if exit is not None:
        lines.append(f'===== {date} 01:33:22 {script} done exit={exit} =====')
    return lines


RL = '2026-12-17 01:30 BV1b3ypzgEdM FAIL (rate limited) yt-dlp failed after 2 attempts: ERROR: HTTP Error 403: Forbidden'
BAD = lambda d: run(d, [RL, 'ASR done=0 failed=3 skipped=0 elapsed=201'], exit=1)
GOOD = lambda d, n=9: run(d, [f'ASR done={n} failed=1 skipped=0 elapsed=900'])


class TestVerdict(unittest.TestCase):
    def v(self, lines, newest=False):
        return ph.verdict(ph.parse(lines)[0], newest)

    def test_kinds(self):
        self.assertEqual(self.v(GOOD('2026-12-01')), 'ok')
        self.assertEqual(self.v(BAD('2026-12-02')), 'failed')
        self.assertEqual(self.v(run('2026-12-02', ['ASR done=0 failed=0 skipped=0 elapsed=3'])), 'neutral')   # empty queue
        quota = run('2026-12-17', ['Gemini 额度低于下限（每周 25% / 5 小时 30%），本次不跑'], script='img_parse.sh')
        self.assertEqual(self.v(quota), 'neutral')
        locked = run('2026-12-17', ['[2026-12-17 01:30:01] refresh is running, skipping asr'], exit=None)
        self.assertEqual(self.v(locked), 'neutral')
        self.assertEqual(self.v(run('2026-12-17', ['Traceback (most recent call last):'], exit=1)), 'failed')   # crashed
        self.assertEqual(self.v(run('2026-12-17', [], exit=None)), 'failed')                # killed: never finished
        self.assertEqual(self.v(run('2026-12-17', [], exit=None), newest=True), 'running')

    def test_error_continues_on_next_line(self):
        lines = run('2026-12-05', ['2026-12-05 01:31 BV1x FAIL (rate limited) yt-dlp failed after 2 attempts: ERROR:',
                                   '[download] Got error: HTTP Error 567: Unknown Status. Giving up after 3 retries',
                                   'ASR done=0 failed=1 skipped=0 elapsed=60'], exit=1)
        self.assertTrue(ph.parse(lines)[0].errors[0].endswith('ERROR: [download] Got error: HTTP Error 567: Unknown Status. Giving up after 3 retries'))
        # a log line of its own is not part of the error
        lines = run('2026-12-05', ['2026-12-05 01:31 BV1x FAIL (rate limited) yt-dlp failed after 2 attempts: ERROR:',
                                   '2026-12-05 01:33 3 videos in a row rate limited by bilibili: stopping downloads for this run'], exit=1)
        self.assertTrue(ph.parse(lines)[0].errors[0].endswith('ERROR:'))

    def test_img_summary(self):
        self.assertEqual(self.v(run('2026-12-16', ['IMG done=0 failed=4 deferred=0 skipped=0 elapsed=40'], script='img_parse.sh')), 'failed')


class TestAssess(unittest.TestCase):
    def test_streak_stops_at_last_success_and_skips_neutral(self):
        lines = GOOD('2026-12-01') + BAD('2026-12-02') + run('2026-12-03', ['ASR done=0 failed=0 skipped=0 elapsed=3']) + BAD('2026-12-04')
        bad, ok = ph.assess(ph.parse(lines))
        self.assertEqual([r.date for r in bad], ['2026-12-04', '2026-12-02'])
        self.assertEqual(ok.date, '2026-12-01')

    def test_message(self):
        lines = GOOD('2026-12-01') + sum((BAD(f'2026-12-{d:02d}') for d in range(2, 18)), [])
        bad, ok = ph.assess(ph.parse(lines))
        msg = ph.stall_message('视频转写', '/x/asr.log', bad, ok)
        self.assertIn('连续 16 晚', msg)
        self.assertIn('12-02 到 12-17', msg)
        self.assertIn('上次成功是 12-01', msg)
        self.assertIn('HTTP Error 403', msg)


class TestMain(unittest.TestCase):
    """main() against a log file, with alert.py replaced by a recorder"""

    def setUp(self):
        self.calls = []
        fake = types.ModuleType('alert')
        fake.raise_ = lambda key, msg: self.calls.append(('raise', key, msg)) or True
        fake.clear = lambda key, msg=None: self.calls.append(('clear', key, msg)) or True
        self.saved = sys.modules.get('alert')
        sys.modules['alert'] = fake

    def tearDown(self):
        if self.saved is None:
            sys.modules.pop('alert', None)
        else:
            sys.modules['alert'] = self.saved

    def main(self, lines, name='asr'):
        p = Path(tempfile.mkdtemp()) / 'x.log'
        p.write_text('\n'.join(lines) + '\n', encoding='utf-8')
        with contextlib.redirect_stdout(io.StringIO()):   # main prints “health: raised …”; keep test output clean
            ph.main(['pipeline_health.py', name, '--log', str(p)])
        return self.calls

    def test_two_bad_nights_stay_quiet(self):
        # several failed runs, but only on two nights: a bad night or a manual retry is not a stall
        self.assertEqual(self.main(GOOD('2026-12-01') + BAD('2026-12-02') + BAD('2026-12-02') + BAD('2026-12-03')), [])

    def test_three_bad_nights_raise(self):
        calls = self.main(GOOD('2026-12-01') + BAD('2026-12-02') + BAD('2026-12-03') + BAD('2026-12-04'))
        self.assertEqual([c[:2] for c in calls], [('raise', 'stall-asr')])
        self.assertIn('连续 3 晚', calls[0][2])

    def test_success_clears(self):
        calls = self.main(BAD('2026-12-02') + BAD('2026-12-03') + BAD('2026-12-04') + GOOD('2026-12-05', 25), name='img')
        self.assertEqual(calls, [('clear', 'stall-img', '卫戍协议研究所：一图流解析恢复了（12-05 成功 25 个）。')])

    def test_missing_log_is_quiet(self):
        self.assertEqual(ph.main(['pipeline_health.py', 'asr', '--log', os.path.join(tempfile.mkdtemp(), 'none.log')]), 0)
        self.assertEqual(self.calls, [])


if __name__ == '__main__':
    unittest.main()
