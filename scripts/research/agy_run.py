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
  3. Quota: `agy -p /quota` prints per-family weekly / 5-hour remaining percentages (no model call).

Standard library only (imported by refresh.py under system python3 and by img_parse.py in its venv).
"""
from __future__ import annotations

import json
import os
import re
import signal
import subprocess
import tempfile
import time
from pathlib import Path

AGY = os.environ.get('AGY_BIN', '/root/.local/bin/agy')
READ_ONLY = {'permissions': {'deny': ['command(*)', 'write_file(*)']}}
CAPACITY = re.compile(r'No capacity available')
QUOTA = re.compile(r'RESOURCE_EXHAUSTED|quota reached|Individual quota|weekly quota|spend-cap', re.I)
# 2026-11-25 起只用 Gemini 4 Hydrogen（用户要求）。high 在攻略抽取上产出最多，medium 只在 high 失败时顶上
HYDROGEN = ['gemini-4-hydrogen-high', 'gemini-4-hydrogen-medium']
CAPACITY_LIMIT = 4          # 503 lines in agy's log before giving up on that model (1–3 often recover within a minute)


class QuotaExhausted(RuntimeError):
    """Every model tried reported quota exhaustion."""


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


def _count(path: Path, pat: re.Pattern) -> int:
    try:
        return len(pat.findall(path.read_text(errors='ignore')))
    except OSError:
        return 0


def run(prompt: str, cwd: str | Path, models: list[str], timeout: int = 900, read_only: bool = True,
        poll: float = 5.0, log=print) -> tuple[str, str]:
    """Run one agy print-mode turn, trying `models` in order. Returns (response text, model).
    A model is abandoned on: CAPACITY_LIMIT × 503 in its log, quota errors, agy's print timeout, a non-SUCCESS status
    or an empty response. Raises QuotaExhausted if every model failed on quota, CapacityError if every model failed on
    quota or capacity, RuntimeError otherwise."""
    quota_fails, cap_fails, reasons = 0, 0, []
    for model in models:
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
            if QUOTA.search((out or '') + (err or '')):
                why = 'quota'
            else:
                why = f"status={res.get('status')} finished_reason={res.get('finished_reason')} rc={p.returncode} {(err or '').strip()[-160:]}"
        if why == 'quota':
            quota_fails += 1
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
