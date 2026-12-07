#!/usr/bin/env python3
"""Freeze a season's published data as an archive version, e.g. before an in-season balance update.

    python3 scripts/build/archive_season.py regulation-s1 regulation-s1-1108 \\
        --label "序列Ⅰ（12.02 调整前）" --from-date 2026-11-08T17:45:00+08:00 --until 2026-12-02T06:00:00+08:00 \\
        --note "2026-11-08 开放到 12-02 更新调整之前的数据"

Copies, under the new id, exactly what the site showed: the built season data (data/seasons), the curated research
(data/curated), the engine results (data/derived) and the artwork manifests (data/assets). Nothing is rebuilt:
build_data.py never touches an archived season and only lists it in data/index.json from its season.json.

    python3 scripts/build/archive_season.py --sources-only regulation-s1-1108 --source src-prts-record=src-prts-record-1108

re-points source ids in an archive that exists already (a source the first run did not copy); nothing else changes.
"""
import argparse, json, os, shutil, subprocess, sys

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
DATA = os.path.join(ROOT, 'data')
SEASON_KEYS = {'seasonId', 'season'}  # keys whose value names the season


def retag(x, src, dst, sources=None):
    """Point every seasonId / season field that names the source season at the archive, and every sourceId listed in
    `sources` (old id -> archive id, e.g. the unpacked-data source pinned to the pre-update commit) at its archive id."""
    sources = sources or {}
    if isinstance(x, dict):
        return {k: (dst if k in SEASON_KEYS and v == src else sources[v] if k in ('sourceId', 'gdSource') and v in sources
                    else [sources.get(i, i) for i in v] if k == 'sources' and isinstance(v, list) and all(isinstance(i, str) for i in v)
                    else retag(v, src, dst, sources)) for k, v in x.items()}
    if isinstance(x, list):
        return [retag(v, src, dst, sources) for v in x]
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


def repoint(archive, sources):
    """re-point source ids in an existing archive's season data, curated research and engine results"""
    if not os.path.isdir(os.path.join(DATA, 'seasons', archive)):
        sys.exit(f'{archive} is not an archive here')
    known = {s['id'] for s in load(os.path.join(DATA, 'sources.json'))}
    missing = [v for v in sources.values() if v not in known]
    if missing:
        sys.exit('add these to data/sources.json first: ' + ', '.join(missing))
    n = 0
    for part in ('seasons', 'curated', 'derived'):
        for dp, _, fn in os.walk(os.path.join(DATA, part, archive)):
            for f in fn:
                if f.endswith('.json'):
                    p = os.path.join(dp, f)
                    old = load(p)
                    new = retag(old, archive, archive, sources)
                    if new != old:
                        dump(new, p, p)
                        n += 1
    print(f'{archive}: re-pointed {", ".join(f"{k} -> {v}" for k, v in sources.items())} in {n} files')


def main():
    if sys.argv[1:2] == ['--sources-only']:
        ap = argparse.ArgumentParser()
        ap.add_argument('--sources-only', dest='archive', required=True)
        ap.add_argument('--source', action='append', required=True, metavar='OLD=NEW')
        a = ap.parse_args()
        repoint(a.archive, dict(x.split('=', 1) for x in a.source))
        return
    ap = argparse.ArgumentParser()
    ap.add_argument('src'); ap.add_argument('dst')
    ap.add_argument('--label', required=True); ap.add_argument('--note', required=True)
    ap.add_argument('--from-date'); ap.add_argument('--until')
    ap.add_argument('--source', action='append', default=[], metavar='OLD=NEW',
                    help='re-point a source id, e.g. src-gd-kengxxiao=src-gd-kengxxiao-1108 (add NEW to data/sources.json)')
    a = ap.parse_args()
    sources = dict(x.split('=', 1) for x in a.source)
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
                    dump(retag(load(p), a.src, a.dst, sources), p, p)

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
