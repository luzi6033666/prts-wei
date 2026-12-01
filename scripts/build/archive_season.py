#!/usr/bin/env python3
"""Freeze a season's published data as an archive version, e.g. before an in-season balance update.

    python3 scripts/build/archive_season.py regulation-s1 regulation-s1-1108 \\
        --label "序列Ⅰ（12.02 调整前）" --from-date 2026-11-08T17:45:00+08:00 --until 2026-12-02T06:00:00+08:00 \\
        --note "2026-11-08 开放到 12-02 更新调整之前的数据"

Copies, under the new id, exactly what the site showed: the built season data (data/seasons), the curated research
(data/curated), the engine results (data/derived) and the artwork manifests (data/assets). Nothing is rebuilt:
build_data.py never touches an archived season and only lists it in data/index.json from its season.json.
"""
import argparse, json, os, shutil, subprocess, sys

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
DATA = os.path.join(ROOT, 'data')
SEASON_KEYS = {'seasonId', 'season'}  # keys whose value names the season


def retag(x, src, dst):
    """Point every seasonId / season field that names the source season at the archive."""
    if isinstance(x, dict):
        return {k: (dst if k in SEASON_KEYS and v == src else retag(v, src, dst)) for k, v in x.items()}
    if isinstance(x, list):
        return [retag(v, src, dst) for v in x]
    return x


def load(p):
    with open(p, encoding='utf-8') as f:
        return json.load(f)


def dump(obj, p, like):
    """Write JSON in the same layout as the file it was copied from (compact or indented)."""
    with open(like, encoding='utf-8') as f:
        head = f.read(200)
    indent = None if '\n' not in head.strip()[:120] else (1 if '\n "' in head else 2)
    with open(p, 'w', encoding='utf-8') as f:
        json.dump(obj, f, ensure_ascii=False, indent=indent, separators=None if indent else (',', ':'))
        if indent:
            f.write('\n')


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('src'); ap.add_argument('dst')
    ap.add_argument('--label', required=True); ap.add_argument('--note', required=True)
    ap.add_argument('--from-date'); ap.add_argument('--until')
    a = ap.parse_args()
    if os.path.exists(os.path.join(DATA, 'seasons', a.dst)):
        sys.exit(f'{a.dst} exists already; an archive is written once')
    commit = subprocess.run(['git', 'rev-parse', 'HEAD'], cwd=ROOT, capture_output=True, text=True).stdout.strip()

    for part in ('seasons', 'curated', 'derived'):
        s, d = os.path.join(DATA, part, a.src), os.path.join(DATA, part, a.dst)
        if not os.path.isdir(s):
            continue
        shutil.copytree(s, d)
        for dp, _, fn in os.walk(d):
            for f in fn:
                if f.endswith('.json'):
                    p = os.path.join(dp, f)
                    dump(retag(load(p), a.src, a.dst), p, p)

    sp = os.path.join(DATA, 'seasons', a.dst, 'season.json')
    season = load(sp)
    season.update({'id': a.dst, 'isCurrent': False, 'phase': 'archived',
                   'archive': {'of': a.src, 'label': a.label, 'from': a.from_date, 'until': a.until, 'note': a.note, 'commit': commit}})
    dump(season, sp, sp)

    # artwork manifests: same files, listed under the archive id too
    am = os.path.join(DATA, 'assets', a.src + '.json')
    if os.path.exists(am):
        shutil.copyfile(am, os.path.join(DATA, 'assets', a.dst + '.json'))
    for f in ('season-art.json', 'trophy-icons.json'):
        p = os.path.join(DATA, 'assets', f)
        if os.path.exists(p):
            m = load(p)
            if a.src in m:
                m[a.dst] = m[a.src]
                dump(m, p, p)
    print(f'archived {a.src} -> {a.dst} at {commit[:10]}')


if __name__ == '__main__':
    main()
