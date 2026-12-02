#!/usr/bin/env python3
"""Re-pin every raw/gamedata file of the current season to a new Kengxxiao/ArknightsGameData commit.

    python3 scripts/build/refresh_gamedata.py <commit sha> "<commit message, e.g. [CN UPDATE] Client:2.8.01 Data:…>"

Full upstream files are downloaded once into $AGD_CACHE (default /root/.cache/agd, which survives reboots); only
the subsets the build reads are written into raw/gamedata. Afterwards: update dataVersion / clientVersion in
scripts/build/build_data.py and run npm run build:data (see docs/deploy.md). Archive the old version first.
"""
import json, os, re, subprocess, sys, urllib.request

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
RAWGD = os.path.join(ROOT, 'raw', 'gamedata')
CACHE = os.environ.get('AGD_CACHE', '/root/.cache/agd')
REPO = 'Kengxxiao/ArknightsGameData'


def fetch(commit, rel):
    """zh_CN/gamedata/<rel> at the commit, cached as <sha10>_<basename>"""
    os.makedirs(CACHE, exist_ok=True)
    p = os.path.join(CACHE, commit[:10] + '_' + os.path.basename(rel))
    if not os.path.exists(p):
        url = f'https://raw.githubusercontent.com/{REPO}/{commit}/zh_CN/gamedata/{rel}'
        req = urllib.request.Request(url, headers={'User-Agent': 'Mozilla/5.0'})
        with urllib.request.urlopen(req, timeout=300) as r, open(p + '.part', 'wb') as f:
            f.write(r.read())
        os.replace(p + '.part', p)
    return p


def load(p):
    with open(p, encoding='utf-8') as f:
        return json.load(f)


def run(*cmd):
    print('$', ' '.join(cmd), flush=True)
    subprocess.run(cmd, cwd=ROOT, check=True, env={**os.environ, 'AGD_CACHE': CACHE})


def tables_subset(commit):
    """character / skill / uniequip / range / char_patch rows the build reads: everything pinned before, plus every
    id the new activity data refers to (new operators, their skills, modules and ranges)."""
    old = load(os.path.join(RAWGD, 'tables_subset.json'))
    ct = load(fetch(commit, 'excel/character_table.json'))
    st = load(fetch(commit, 'excel/skill_table.json'))
    ue = load(fetch(commit, 'excel/uniequip_table.json'))['equipDict']
    rt = load(fetch(commit, 'excel/range_table.json'))
    pt = load(fetch(commit, 'excel/char_patch_table.json'))['patchChars']
    season = json.dumps(load(os.path.join(RAWGD, 'autochess_current.json'))['season'])
    ids = set(re.findall(r'"((?:char|trap|token)_[0-9a-z_]+)"', season))
    chars = sorted((set(old['character_table']) | ids) & set(ct))
    skills = set(old['skill_table'])
    ranges = set(old['range_table'])
    for c in chars:
        for s in ct[c].get('skills') or []:
            if s.get('skillId'):
                skills.add(s['skillId'])
        for ph in ct[c].get('phases') or []:
            if ph.get('rangeId'):
                ranges.add(ph['rangeId'])
    skills &= set(st)
    for s in skills:
        for lv in st[s].get('levels') or []:
            if lv.get('rangeId'):
                ranges.add(lv['rangeId'])
    equips = (set(old['uniequip_table']) | {k for k, v in ue.items() if v.get('charId') in chars}) & set(ue)
    patches = (set(old['char_patch_table']) | ids) & set(pt)
    gone = {t: sorted(set(old[t]) - set(src)) for t, src in
            (('character_table', ct), ('skill_table', st), ('uniequip_table', ue), ('range_table', rt), ('char_patch_table', pt))}
    out = {'_meta': {**old['_meta'], 'commit': commit},
           'character_table': {k: ct[k] for k in chars}, 'skill_table': {k: st[k] for k in sorted(skills)},
           'uniequip_table': {k: ue[k] for k in sorted(equips)}, 'range_table': {k: rt[k] for k in sorted(ranges & set(rt))},
           'char_patch_table': {k: pt[k] for k in sorted(patches)}}
    with open(os.path.join(RAWGD, 'tables_subset.json'), 'w', encoding='utf-8') as f:
        json.dump(out, f, ensure_ascii=False, separators=(',', ':'))
    print('tables_subset:', {k: (len(old[k]), len(v)) for k, v in out.items() if k != '_meta'}, 'no longer upstream:', {k: v for k, v in gone.items() if v})


def main():
    if len(sys.argv) < 3:
        sys.exit(__doc__)
    commit, message = sys.argv[1], sys.argv[2]
    os.environ.update({'AGD_COMMIT': commit, 'AGD_COMMIT_MESSAGE': message})
    run('python3', 'scripts/extract_autochess.py', '--current-only', CACHE)   # activity data, char_map.json
    tables_subset(commit)
    run('python3', 'scripts/build/fetch_enemy_map_raw.py')                    # enemies, map levels
    run('python3', 'raw/gamedata/_tools/extract_buff_subset.py', fetch(commit, 'battle/buff_template_data.json'))
    run('python3', 'raw/gamedata/_tools/make_equip_talent_subset.py', fetch(commit, 'excel/character_table.json'))
    fetch(commit, 'excel/range_table.json')
    run('python3', 'scripts/build/build_diy.py', '--refresh')                 # self-chosen operator candidates
    run('python3', 'raw/gamedata/_tools/make_char_attr_subset.py', fetch(commit, 'excel/character_table.json'),
        fetch(commit, 'excel/char_patch_table.json'))
    print('pinned to', commit[:10], '- now update dataVersion / clientVersion in build_data.py and run npm run build:data')


if __name__ == '__main__':
    main()
