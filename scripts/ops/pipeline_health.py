#!/usr/bin/env python3
"""Flags a nightly pipeline that has stopped producing anything: video transcription (asr.sh) or image parsing
(img_parse.sh) whose runs on STALL_NIGHTS different nights in a row finished nothing and failed something.

    python3 scripts/ops/pipeline_health.py asr|img [--dry] [--log PATH]

asr.sh and img_parse.sh call it after each run. It raises the alert `stall-<name>` through scripts/ops/alert.py: one
message when a stall starts, one when a run succeeds again, nothing in between. A single bad night stays quiet.
Why: from 2026-12-02 Bilibili answered every ASR download with 567; the log called each one "rate limited" and
nothing noticed for 15 nights.

A run (the lines from one `===== … start` to the next) counts as
  ok       its summary line says done > 0
  failed   done = 0 and failed > 0, or it exited non-zero without a summary, or it never finished (and is not the newest)
  neutral  nothing to do: empty queue, Gemini quota below the floor, the daily refresh or another run held the lock
"""
from __future__ import annotations

import os
import re
import sys
from dataclasses import dataclass, field

STATE_DIR = os.path.expanduser(os.environ.get('PRTS_STATE_DIR', '~/.local/state/protocol-lab'))
STALL_NIGHTS = 3
PIPES = {'asr': ('视频转写', 'asr.log'), 'img': ('一图流解析', 'img_parse.log')}

START = re.compile(r'^===== (\d{4}-\d{2}-\d{2}) \d{2}:\d{2}:\d{2} \S+ start\b')
DONE = re.compile(r'^===== .* done exit=(\d+) =====')
SUMMARY = re.compile(r'^(?:ASR|IMG) done=(\d+) failed=(\d+)')
LOCKED = re.compile(r'refresh is running, skipping|another \S+ is running, exit')
FAIL = re.compile(r'\sFAIL\b(.*)')
STAMPED = re.compile(r'^(?:\[?\d{4}-\d{2}-\d{2}|=====|(?:ASR|IMG) done=)')


@dataclass
class Run:
    date: str
    done: int | None = None
    failed: int | None = None
    exit: int | None = None
    locked: bool = False
    errors: list[str] = field(default_factory=list)


def parse(lines):
    """the runs in a log, oldest first"""
    runs = []
    cont = False   # yt-dlp puts the cause on the line after “ERROR:”
    for line in lines:
        m = START.match(line)
        if m:
            runs.append(Run(m.group(1)))
            cont = False
            continue
        if not runs:
            continue
        r = runs[-1]
        # only raw stderr continues an error: a line of the log itself starts with a timestamp or a marker
        if cont and line.strip() and not STAMPED.match(line):
            r.errors[-1] += ' ' + line.strip()
            cont = False
            continue
        cont = False
        if (m := SUMMARY.match(line)):
            r.done, r.failed = int(m.group(1)), int(m.group(2))
        elif (m := DONE.match(line)):
            r.exit = int(m.group(1))
        elif LOCKED.search(line):
            r.locked = True
        elif (m := FAIL.search(line)):
            r.errors.append(m.group(1).strip())
            cont = r.errors[-1].endswith(':')
    return runs


def verdict(r: Run, newest: bool) -> str:
    if r.done is not None:
        return 'ok' if r.done > 0 else 'failed' if r.failed else 'neutral'
    if r.locked:
        return 'neutral'
    if r.exit is None:
        return 'running' if newest else 'failed'   # killed, rebooted, timed out
    return 'failed' if r.exit else 'neutral'       # exit 0 without a summary: quota floor, nothing queued


def assess(runs):
    """(failed runs since the last ok run, newest first; the last ok run or None)"""
    bad = []
    for i in range(len(runs) - 1, -1, -1):
        v = verdict(runs[i], i == len(runs) - 1)
        if v == 'ok':
            return bad, runs[i]
        if v == 'failed':
            bad.append(runs[i])
    return bad, None


def _md(d):
    return d[5:]


def stall_message(label, path, bad, last_ok):
    nights = sorted({r.date for r in bad})
    shown = '、'.join(_md(d) for d in nights) if len(nights) <= 4 else f'{_md(nights[0])} 到 {_md(nights[-1])}'
    err = next((e for r in bad for e in reversed(r.errors)), None)   # bad is newest first
    err = re.sub(r'\s+', ' ', err)[:160] if err else (f'退出码 {bad[0].exit}' if bad[0].exit else '没跑完')
    since = f'上次成功是 {_md(last_ok.date)}' if last_ok else '日志里没有成功过的记录'
    return f'卫戍协议研究所：{label}连续 {len(nights)} 晚一个都没成功（{shown}），{since}。最近的错误：{err}。见 {path}'


def main(argv):
    args = argv[1:]
    if not args or args[0] not in PIPES:
        print('usage: pipeline_health.py asr|img [--dry] [--log PATH]', file=sys.stderr)
        return 2
    name, dry = args[0], '--dry' in args
    label, logname = PIPES[name]
    path = args[args.index('--log') + 1] if '--log' in args else os.path.join(STATE_DIR, logname)
    try:
        with open(path, encoding='utf-8', errors='replace') as f:
            runs = parse(f.read().splitlines())
    except OSError:
        return 0
    bad, last_ok = assess(runs)
    key = 'stall-' + name
    nights = len({r.date for r in bad})
    if nights >= STALL_NIGHTS:
        msg = stall_message(label, path, bad, last_ok)
        if dry:
            print('would raise:', msg)
            return 0
        sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
        import alert
        if alert.raise_(key, msg):
            print('health: raised', key)
    elif last_ok is not None and not bad:
        msg = f'卫戍协议研究所：{label}恢复了（{_md(last_ok.date)} 成功 {last_ok.done} 个）。'
        if dry:
            print('would clear (if raised):', msg)
            return 0
        sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
        import alert
        if alert.clear(key, msg):
            print('health: cleared', key)
    elif dry:
        print(f'quiet: {nights} night(s) without success')
    return 0


if __name__ == '__main__':
    sys.exit(main(sys.argv))
