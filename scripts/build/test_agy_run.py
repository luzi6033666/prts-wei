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
elif model == 'signedout':
    sys.stderr.write("Error: authentication required. Run 'agy' to log in, then retry.\nerror: authentication failed or timed out\n")
    sys.exit(1)
elif model == 'env':
    import os
    print(json.dumps({'status': 'SUCCESS', 'response': os.environ.get('AGY_CLI_FORCE_FILE_TOKEN_STORAGE', 'unset')}))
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


def q(cw=None, c5=None, gw=None, g5=None):
    out = {}
    if cw is not None:
        out['claude'] = {'weekly': cw, '5h': c5}
    if gw is not None:
        out['gemini'] = {'weekly': gw, '5h': g5}
    return out


OPUS, HY = agy_run.OPUS, agy_run.HYDROGEN


class TestChoose(unittest.TestCase):
    def setUp(self):
        agy_run._spent.clear()
        agy_run._cache.clear()

    tearDown = setUp

    def models(self, policy, quota):
        return agy_run.choose(policy, quota)[0]

    def test_pool(self):
        self.assertEqual([agy_run.pool(m) for m in ['claude-opus-5-5-medium', 'gpt-x', 'gemini-4-hydrogen-high', 'ok']],
                         ['claude', 'claude', 'gemini', 'ok'])

    def test_quality_prefers_opus_while_claude_has_room(self):
        self.assertEqual(self.models('quality', q(96, 91, 100, 100)), OPUS + HY)
        self.assertEqual(self.models('quality', q(40, 25, 100, 100)), OPUS + HY)

    def test_quality_moves_to_hydrogen_when_claude_runs_low(self):
        self.assertEqual(self.models('quality', q(39, 90, 100, 100)), HY + OPUS)     # weekly under the floor
        self.assertEqual(self.models('quality', q(90, 10, 100, 100)), HY + OPUS)     # 5-hour window under the floor
        self.assertEqual(self.models('quality', q(90, 0, 100, 100)), HY)             # 0% is not even a last resort

    def test_quality_keeps_trying_when_everything_is_low(self):
        self.assertEqual(self.models('quality', q(20, 20, 3, 3)), OPUS + HY)
        self.assertEqual(self.models('quality', q(0, 0, 0, 0)), [])

    def test_bulk_prefers_gemini_and_spares_claude(self):
        self.assertEqual(self.models('bulk', q(100, 100, 80, 80)), HY + OPUS)
        self.assertEqual(self.models('bulk', q(90, 60, 20, 80)), OPUS)               # Gemini low -> Opus while Claude >= 70/50
        self.assertEqual(self.models('bulk', q(60, 90, 20, 80)), [])                 # both low -> the night is skipped
        self.assertEqual(self.models('bulk', q(100, 100, 30, 29)), OPUS)

    def test_unknown_quota_counts_as_enough(self):
        self.assertEqual(self.models('quality', {}), OPUS + HY)
        self.assertEqual(self.models('bulk', {}), HY + OPUS)
        self.assertEqual(self.models('bulk', q(gw=10, g5=10)), OPUS)                 # Claude missing from /quota
        self.assertIn('额度未知', agy_run.choose('bulk', {})[1])

    def test_spent_pool_is_skipped(self):
        agy_run._spent['claude'] = agy_run.time.time()
        models, why = agy_run.choose('quality', q(96, 91, 100, 100))
        self.assertEqual(models, HY)
        self.assertIn('刚报额度用完', why)
        agy_run._spent['claude'] -= agy_run.SPENT_TTL + 1                            # expired
        self.assertEqual(self.models('quality', q(96, 91, 100, 100)), OPUS + HY)

    def test_reason_line(self):
        why = agy_run.choose('quality', q(39, 90, 100, 100))[1]
        self.assertIn('claude 每周 39% / 5 小时 90%', why)
        self.assertTrue(why.endswith('→ ' + ', '.join(HY + OPUS)))
        self.assertIn('没有额度够的模型', agy_run.choose('bulk', q(10, 10, 10, 10))[1])

    def test_quota_is_cached(self):
        calls = []
        orig = agy_run.quota
        agy_run.quota = lambda: calls.append(1) or q(96, 91, 100, 100)
        try:
            agy_run.choose('quality')
            agy_run.choose('bulk')
            self.assertEqual(len(calls), 1)
            agy_run._mark_spent('claude-opus-5-5-medium')                            # a quota error forces a fresh reading
            self.assertEqual(agy_run.choose('quality')[0], HY)
            self.assertEqual(len(calls), 2)
        finally:
            agy_run.quota = orig


class TestRun(unittest.TestCase):
    def setUp(self):
        agy_run._spent.clear()
        agy_run._cache.clear()
        self.dir = tempfile.mkdtemp()
        fake = Path(self.dir) / 'agy'
        fake.write_text(FAKE)
        fake.chmod(fake.stat().st_mode | stat.S_IEXEC)
        self.orig = agy_run.AGY
        agy_run.AGY = str(fake)
        self.logs = []

    def tearDown(self):
        agy_run.AGY = self.orig
        agy_run._spent.clear()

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

    def test_quota_marks_the_pool_spent(self):
        self.assertEqual(self.run_(['quota', 'ok']), ('hello', 'ok'))
        self.assertIn('quota', agy_run.spent_pools())
        with self.assertRaises(agy_run.QuotaExhausted) as cm:      # not started again in the same process
            self.run_(['quota'])
        self.assertIn('already spent', str(cm.exception))

    def test_capacity_or_quota_is_capacity_error(self):
        with self.assertRaises(agy_run.CapacityError):
            self.run_(['cap', 'quota'])

    def test_signed_out_raises_at_once(self):
        with self.assertRaises(agy_run.AuthError):
            self.run_(['signedout', 'ok'])           # no point in trying the next model: the login is shared

    def test_login_is_read_from_the_file(self):
        self.assertEqual(self.run_(['env'])[0], '1')  # cron has no SSH_* variables; without this agy looks for a keyring

    def test_partial_answer_is_not_success(self):
        with self.assertRaises(RuntimeError) as cm:
            self.run_(['partial'])
        self.assertNotIsInstance(cm.exception, agy_run.CapacityError)
        self.assertIn('print_timeout', str(cm.exception))


if __name__ == '__main__':
    unittest.main()
