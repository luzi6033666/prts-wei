"""Tests for scripts/research/agy_run.py with a fake agy binary (no network, no quota used)."""
import json
import os
import stat
import sys
import tempfile
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'research'))
import agy_run  # noqa: E402

FAKE = r'''#!/usr/bin/env python3
import json, sys, time
a = sys.argv[1:]
arg = lambda k: a[a.index(k) + 1] if k in a else None
model, logf = arg('--model'), arg('--log-file')
if model == 'ok':
    print(json.dumps({'status': 'SUCCESS', 'response': 'hello'}))
elif model == 'settings':
    print(json.dumps({'status': 'SUCCESS', 'response': arg('--settings') or 'none'}))
elif model == 'cap':
    with open(logf, 'a') as f:
        for i in range(5):
            f.write('I run.go:317] Run: attempt %d failed (UNAVAILABLE (code 503): No capacity available for model x on the server)\n' % i)
    time.sleep(60)
elif model == 'cap1':          # a single 503 that recovers: must not be abandoned
    with open(logf, 'a') as f:
        f.write('I run.go:317] Run: attempt 1 failed (UNAVAILABLE (code 503): No capacity available for model x on the server)\n')
    time.sleep(0.5)
    print(json.dumps({'status': 'SUCCESS', 'response': 'recovered'}))
elif model == 'quota':
    sys.stderr.write('AGY_ERROR: {"short_error":"RESOURCE_EXHAUSTED (code 429): Individual quota reached."}\n')
    sys.exit(1)
elif model == 'partial':
    print(json.dumps({'status': 'SUCCESS', 'response': 'half', 'finished_reason': 'print_timeout'}))
    sys.exit(3)
'''


class TestQuotaParse(unittest.TestCase):
    def test_parse(self):
        txt = ('Gemini Models\tWeekly Limit Remaining\t97%\t2026-11-25T07:50:13Z\n'
               'Gemini Models\tFive Hour Limit Remaining\t91%\t2026-11-18T12:50:13Z\n'
               'Claude and GPT models\tWeekly Limit Remaining\t49%\t2026-11-25T06:48:52Z\n'
               'Claude and GPT models\tFive Hour Limit Remaining\t0%\t2026-11-18T11:48:52Z\n'
               'some other line\n')
        self.assertEqual(agy_run.parse_quota(txt), {'gemini': {'weekly': 97, '5h': 91}, 'claude': {'weekly': 49, '5h': 0}})
        self.assertEqual(agy_run.parse_quota(''), {})


class TestRun(unittest.TestCase):
    def setUp(self):
        self.dir = tempfile.mkdtemp()
        fake = Path(self.dir) / 'agy'
        fake.write_text(FAKE)
        fake.chmod(fake.stat().st_mode | stat.S_IEXEC)
        self.orig = agy_run.AGY
        agy_run.AGY = str(fake)
        self.logs = []

    def tearDown(self):
        agy_run.AGY = self.orig

    def run_(self, models, **kw):
        return agy_run.run('p', self.dir, models, poll=0.2, log=self.logs.append, **kw)

    def test_success(self):
        self.assertEqual(self.run_(['ok']), ('hello', 'ok'))

    def test_no_descriptor_leak(self):
        if not os.path.isdir('/proc/self/fd'):
            self.skipTest('needs /proc')
        self.run_(['ok'])
        before = len(os.listdir('/proc/self/fd'))
        for _ in range(5):
            self.run_(['ok'])
        self.assertEqual(len(os.listdir('/proc/self/fd')), before)

    def test_read_only_settings_passed(self):
        text, _ = self.run_(['settings'])
        self.assertEqual(json.loads(text), agy_run.READ_ONLY)
        text, _ = self.run_(['settings'], read_only=False)
        self.assertEqual(text, 'none')

    def test_capacity_switches_model(self):
        self.assertEqual(self.run_(['cap', 'ok']), ('hello', 'ok'))
        self.assertIn('capacity', self.logs[0])

    def test_single_503_tolerated(self):
        self.assertEqual(self.run_(['cap1']), ('recovered', 'cap1'))

    def test_all_quota(self):
        with self.assertRaises(agy_run.QuotaExhausted):
            self.run_(['quota', 'quota'])

    def test_capacity_or_quota_is_capacity_error(self):
        with self.assertRaises(agy_run.CapacityError):
            self.run_(['cap', 'quota'])

    def test_partial_answer_is_not_success(self):
        with self.assertRaises(RuntimeError) as cm:
            self.run_(['partial'])
        self.assertNotIsInstance(cm.exception, agy_run.CapacityError)
        self.assertIn('print_timeout', str(cm.exception))


if __name__ == '__main__':
    unittest.main()
