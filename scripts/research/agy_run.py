"""Calling agy (Antigravity CLI) from the pipelines: one place for the lessons learned on 2026-11-18.

Why Gemini "didn't do what it was told" (agy logs ~/.gemini/antigravity-cli/log, transcripts under brain/<conv>/):
  1. `UNAVAILABLE (code 503): No capacity available for model ...` — agy retries silently for minutes, so a run looks
     stuck with no output (one run: 10 × 503 in 25 min). → watch agy's own log file and give up on the model after
     CAPACITY_LIMIT such lines; if every model failed that way, raise CapacityError so batch jobs retry later.
  2. Open-ended tasks with shell access turn into long agent loops (one gemini-high run: 73 model calls in 38 min,
     wandering into /root looking for pinyin libraries). When commands are allowed it also adds its own steps (it
     cropped images itself). → read-only tasks run with a hard deny rule for commands and file writes
     (`--settings {"permissions":{"deny":["command(*)","write_file(*)"]}}`; verified: the call fails with
     "permission check failed"), and an agy-side `--print-timeout`.
  3. Quota: `agy -p /quota` prints weekly / 5-hour remaining percentages for two pools, Gemini and Claude+GPT (no
     model call). choose() orders the models by what is left (see POLICIES); run() stops trying a pool for the rest of
     the process once it answered "quota reached".
  4. Login: agy keeps its login in a file only when it thinks it runs on a remote machine (it looks for SSH_*
     variables); otherwise it asks a desktop keyring, which meow does not have. cron sets no SSH_*, so on 2026-12-18
     every nightly call said "authentication required" while the same call over SSH worked. The variable set below
     makes it always use the file. A real sign-out raises AuthError at once: all models share the login.

CLI: `agy_run.py pick [quality|bulk]` prints the models to try, one per line, best first (nothing = none has quota);
     `agy_run.py quota` prints the pools and both choices.

Standard library only (imported by refresh.py under system python3 and by img_parse.py in its venv).
"""
from __future__ import annotations

import json
import os
import re
import signal
import subprocess
import sys
import tempfile
import threading
import time
from pathlib import Path

AGY = os.environ.get('AGY_BIN', '/root/.local/bin/agy')
os.environ.setdefault('AGY_CLI_FORCE_FILE_TOKEN_STORAGE', '1')     # inherited by every agy started from here (note 4)
READ_ONLY = {'permissions': {'deny': ['command(*)', 'write_file(*)']}}
CAPACITY = re.compile(r'No capacity available')
AUTH = re.compile(r'authentication required|authentication failed or timed out')
QUOTA = re.compile(r'RESOURCE_EXHAUSTED|quota reached|Individual quota|weekly quota|spend-cap', re.I)
# Gemini 4 Hydrogen：high 在攻略抽取上产出最多，medium 只在 high 失败时顶上（两者同一个额度池）
HYDROGEN = ['gemini-4-hydrogen-high', 'gemini-4-hydrogen-medium']
# 2026-12-17 用户把 agy 默认模型换成 Claude Opus 5.5 (Medium)，并要求按额度自动换模型
OPUS = ['claude-opus-5-5-medium']
POOLS = {'claude': OPUS, 'gemini': HYDROGEN}      # `agy -p /quota` 的两个池：Claude 与 GPT 共用一个，Gemini 一个
# 每个任务一套：按 order 依次看池子，每周和 5 小时两个窗口的剩余（%）都不低于 floor 才用；last_resort 时低于 floor
# 但还没到 0 的池子排在最后兜底。实测（12-17）Claude 池很小：一次小调用约耗每周 1%、5 小时 1–4%，Gemini 几乎不动。
POLICIES = {
    # 每日更新的攻略抽取、多盟约流派分类：一天几次调用、要准 → 先用默认的 Opus，Claude 池剩得不多了换 Hydrogen；
    # 每周留 40% 给手动用 agy
    'quality': {'order': ['claude', 'gemini'], 'floor': {'claude': (40, 25), 'gemini': (5, 5)}, 'last_resort': True},
    # 一图流解析：一晚几十次调用 → 先用额度大的 Gemini（低于 25%/30% 就留给每日更新）；Gemini 不够时才用 Claude，
    # 而且只用到 Claude 还剩 70%/50% 为止，不跟每日更新和手动使用抢；都不够就当晚不跑
    'bulk': {'order': ['gemini', 'claude'], 'floor': {'gemini': (25, 30), 'claude': (70, 50)}, 'last_resort': False},
}
QUOTA_TTL = 120             # seconds a /quota reading is reused (img_parse asks before every image)
SPENT_TTL = 1800            # a pool that answered "quota reached" is skipped this long (it does not refill mid-run)
CAPACITY_LIMIT = 4          # 503 lines in agy's log before giving up on that model (1–3 often recover within a minute)


class QuotaExhausted(RuntimeError):
    """Every model tried reported quota exhaustion."""


class AuthError(RuntimeError):
    """agy is signed out: no model can work and no input is at fault. Someone has to run `agy` and log in."""


class CapacityError(RuntimeError):
    """Every model tried was out of server capacity (503): try again later, it is not the input's fault."""


def parse_quota(text: str) -> dict[str, dict[str, int]]:
    """`agy -p /quota` → {'gemini': {'weekly': 97, '5h': 91}, 'claude': {...}}. Unknown lines are ignored."""
    out: dict[str, dict[str, int]] = {}
    for line in text.splitlines():
        parts = [p.strip() for p in line.split('\t')]
        if len(parts) < 3:
            continue
        m = re.match(r'(\d+)%', parts[2])
        if not m:
            continue
        fam = 'gemini' if 'Gemini' in parts[0] else 'claude' if 'Claude' in parts[0] else parts[0]
        win = 'weekly' if 'Weekly' in parts[1] else '5h' if 'Five Hour' in parts[1] else parts[1]
        out.setdefault(fam, {})[win] = int(m.group(1))
    return out


def quota(timeout: int = 90) -> dict[str, dict[str, int]]:
    """Remaining quota in percent; {} if agy could not tell (callers must treat {} as unknown, not as zero)."""
    try:
        r = subprocess.run([AGY, '-p', '/quota', '--output-format', 'text'], capture_output=True, text=True, timeout=timeout,
                           cwd=tempfile.gettempdir())
    except (subprocess.TimeoutExpired, OSError):
        return {}
    return parse_quota(r.stdout)


_lock = threading.Lock()        # img_parse calls choose()/run() from 2 threads
_cache: dict = {}               # {'at': time, 'q': quota}
_spent: dict[str, float] = {}   # pool -> time it answered "quota reached"


def pool(model: str) -> str:
    """Quota pool of a model id ('claude' covers GPT too); unknown ids are their own pool."""
    return 'claude' if model.startswith(('claude-', 'gpt-')) else 'gemini' if model.startswith('gemini-') else model


def quota_cached() -> dict[str, dict[str, int]]:
    with _lock:
        if _cache and time.time() - _cache['at'] < QUOTA_TTL:
            return _cache['q']
    q = quota()
    with _lock:
        _cache.update(at=time.time(), q=q)
    return q


def _mark_spent(model: str) -> None:
    with _lock:
        _spent[pool(model)] = time.time()
        _cache.clear()


def spent_pools() -> set[str]:
    now = time.time()
    with _lock:
        return {p for p, t in _spent.items() if now - t < SPENT_TTL}


def choose(policy: str = 'quality', q: dict | None = None) -> tuple[list[str], str]:
    """Models to try now, best first, and a one-line reason for the log. [] = no pool may be used (bulk jobs skip).
    Unknown quota ({} or a pool missing from /quota) counts as enough: a broken /quota must not stop the nightly jobs."""
    p = POLICIES[policy]
    q = quota_cached() if q is None else q
    spent = spent_pools()
    good, low, notes = [], [], []
    for name in p['order']:
        w = q.get(name, {})
        wk, h5 = w.get('weekly'), w.get('5h')
        mw, m5 = p['floor'][name]
        if name in spent:
            notes.append(f'{name} 刚报额度用完')
            continue
        if wk is None and h5 is None:
            notes.append(f'{name} 额度未知')
            good.append(name)
            continue
        notes.append(f'{name} 每周 {wk}% / 5 小时 {h5}%')
        wk, h5 = (100 if wk is None else wk), (100 if h5 is None else h5)
        if wk >= mw and h5 >= m5:
            good.append(name)
        elif min(wk, h5) > 0:
            low.append(name)
    use = good + (low if p['last_resort'] else [])
    models = [m for name in use for m in POOLS[name]]
    return models, '；'.join(notes) + ' → ' + (', '.join(models) if models else '没有额度够的模型')


def _count(path: Path, pat: re.Pattern) -> int:
    try:
        return len(pat.findall(path.read_text(errors='ignore')))
    except OSError:
        return 0


def run(prompt: str, cwd: str | Path, models: list[str], timeout: int = 900, read_only: bool = True,
        poll: float = 5.0, log=print) -> tuple[str, str]:
    """Run one agy print-mode turn, trying `models` in order. Returns (response text, model).
    A model is abandoned on: CAPACITY_LIMIT × 503 in its log, quota errors, agy's print timeout, a non-SUCCESS status
    or an empty response. Raises AuthError at the first sign-out, QuotaExhausted if every model failed on quota, CapacityError if every model failed on
    quota or capacity, RuntimeError otherwise."""
    quota_fails, cap_fails, reasons = 0, 0, []
    for model in models:
        if pool(model) in spent_pools():     # same pool as a model that just ran out (high → medium share one)
            quota_fails += 1
            reasons.append(f'{model}: quota (pool {pool(model)} already spent)')
            continue
        fd, name = tempfile.mkstemp(prefix='agy_', suffix='.log')
        os.close(fd)   # agy writes the file itself; keeping the descriptor leaked one per attempt in long batch jobs
        logf = Path(name)
        cmd = [AGY, '-p', prompt, '--model', model, '--output-format', 'json', '--dangerously-skip-permissions',
               '--print-timeout', f'{timeout}s', '--log-file', str(logf)]
        if read_only:
            cmd += ['--settings', json.dumps(READ_ONLY)]
        p = subprocess.Popen(cmd, cwd=str(cwd), stdout=subprocess.PIPE, stderr=subprocess.PIPE, text=True, start_new_session=True)
        t0, why = time.time(), None
        while p.poll() is None:
            time.sleep(poll)
            if _count(logf, CAPACITY) >= CAPACITY_LIMIT:
                why = 'capacity (503)'
            elif _count(logf, QUOTA):
                why = 'quota'
            elif time.time() - t0 > timeout + 60:
                why = 'hard timeout'
            if why:
                try:
                    os.killpg(p.pid, signal.SIGTERM)
                except ProcessLookupError:
                    pass
                break
        try:
            out, err = p.communicate(timeout=30)
        except subprocess.TimeoutExpired:
            os.killpg(p.pid, signal.SIGKILL)
            out, err = p.communicate()
        if why is None:
            try:
                res = json.loads(out.strip().splitlines()[-1]) if out.strip() else {}
            except (json.JSONDecodeError, IndexError):
                res = {}
            text = (res.get('response') or '').strip()
            if res.get('status') == 'SUCCESS' and text and not res.get('finished_reason'):
                logf.unlink(missing_ok=True)
                return text, model
            if AUTH.search((out or '') + (err or '')):
                logf.unlink(missing_ok=True)
                raise AuthError('agy 登录失效（authentication required），要在这台机器上运行 agy 重新登录')
            if QUOTA.search((out or '') + (err or '')):
                why = 'quota'
            else:
                why = f"status={res.get('status')} finished_reason={res.get('finished_reason')} rc={p.returncode} {(err or '').strip()[-160:]}"
        if why == 'quota':
            quota_fails += 1
            _mark_spent(model)
        if why.startswith('capacity'):
            cap_fails += 1
        reasons.append(f'{model}: {why}')
        log(f'[agy] {model} gave up after {time.time() - t0:.0f}s: {why}')
        logf.unlink(missing_ok=True)
    if quota_fails == len(models):
        raise QuotaExhausted('; '.join(reasons))
    if quota_fails + cap_fails == len(models):
        raise CapacityError('; '.join(reasons))
    raise RuntimeError('agy 没有返回结果：' + '; '.join(reasons))


def main(argv: list[str]) -> int:
    if argv[:1] == ['pick']:
        models, why = choose(argv[1] if len(argv) > 1 else 'quality')
        print(why, file=sys.stderr)
        print('\n'.join(models))
        return 0 if models else 1
    if argv[:1] == ['quota']:
        q = quota()
        print(json.dumps(q, ensure_ascii=False))
        for name in POLICIES:
            print(name + ':', choose(name, q)[1])
        return 0
    print(__doc__.split('CLI: ', 1)[1].split('\n\n')[0], file=sys.stderr)
    return 2


if __name__ == '__main__':
    sys.exit(main(sys.argv[1:]))
