#!/usr/bin/env python3
"""Nightly 多盟约流派 update (called by refresh.sh after new 攻略动态 claims):
  1. archetype names with >= 2 claims that agy has not classified yet -> agy (read-only, agy_run) -> appended to
     raw/community/multi_bond/agy_archetypes.json. If agy is out of quota / capacity or fails, the names wait for the next run.
  2. scripts/build/build_multi_bond.py re-checks everything and rewrites data/curated/<season>/multi-bond.json.
Engine lineups are then rebuilt by `tsx scripts/build/build-multi-bond.ts --incremental` (refresh.sh does that).
usage: multi_refresh.py [--season S] [--no-agy]          last line: MULTI new_names=<n> classified=<n> agy=<status>
"""
import datetime
import os
import subprocess
import sys
import tempfile

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import agy_run  # noqa: E402
import multi_bond_agy as mb  # noqa: E402

ROOT = os.path.dirname(os.path.dirname(HERE))


def main():
    a = sys.argv[1:]
    sid = a[a.index('--season') + 1] if '--season' in a else 'regulation-s1'
    store_p = os.path.join(ROOT, 'raw', 'community', 'multi_bond', 'agy_archetypes.json')
    store = mb.load_json(store_p)
    posts = mb.load_json(os.path.join(ROOT, 'data', 'curated', sid, 'updates.json'))['posts']
    by = mb.archetype_claims(posts)
    names = mb.new_names(by, {x['name'] for x in store['archetypes']})
    status, classified = 'nothing-new', 0
    if names and '--no-agy' in a:
        status = 'skipped'
    elif names:
        S = os.path.join(ROOT, 'data', 'seasons', sid)
        work = tempfile.mkdtemp(prefix='multi_agy_')
        with open(os.path.join(work, 'archetypes.txt'), 'w', encoding='utf-8') as f:
            f.write(mb.build_input(names, by, mb.load_json(os.path.join(S, 'bonds.json')), mb.load_json(os.path.join(S, 'strategies.json'))))
        last = os.path.join(os.path.expanduser('~/.local/state/protocol-lab'), 'multi_agy_last.txt')
        os.makedirs(os.path.dirname(last), exist_ok=True)
        try:
            models, why = agy_run.choose('quality')       # Opus first while the Claude pool has room, else Hydrogen
            print(f'[multi] 额度：{why}', flush=True)
            if not models:
                raise agy_run.QuotaExhausted(why)
            entries, model = None, None
            while models and entries is None:
                text, model = agy_run.run(mb.PROMPT, work, models, timeout=1500, read_only=True)
                with open(last, 'w', encoding='utf-8') as f:
                    f.write(f'# {datetime.datetime.now().isoformat(timespec="minutes")} {model}\n{text}')
                try:
                    entries = mb.parse_reply(text, names)
                except ValueError as e:   # json.JSONDecodeError is a ValueError: a malformed reply -> next model, once each
                    print(f'[multi] {model} reply unparsable ({str(e)[:120]}); trying the next model', flush=True)
                    models = models[models.index(model) + 1:]
            if entries is None:
                raise RuntimeError('no model returned a parsable reply (last one in ' + last + ')')
            mb.merge(store, entries, {'at': datetime.date.today().isoformat(), 'model': model, 'asked': len(names)})
            mb.save_json(store_p, store)
            status, classified = 'ok:' + model, len(entries)
        except (agy_run.QuotaExhausted, agy_run.CapacityError, agy_run.AuthError) as e:
            status = 'unavailable'
            print('[multi] agy unavailable, names wait for the next run:', str(e)[:200], flush=True)
        except Exception as e:  # noqa: BLE001 — a bad reply must not stop the 攻略动态 update
            status = 'failed'
            print('[multi] agy step failed:', repr(e)[:300], flush=True)
    r = subprocess.run([sys.executable, os.path.join(ROOT, 'scripts', 'build', 'build_multi_bond.py'), sid], cwd=ROOT, capture_output=True, text=True)
    print(r.stdout.strip().splitlines()[0] if r.stdout.strip() else '', flush=True)
    if r.returncode != 0:
        print(r.stderr[-600:], file=sys.stderr)
        sys.exit(1)
    print(f'MULTI new_names={len(names)} classified={classified} agy={status}')


if __name__ == '__main__':
    main()
