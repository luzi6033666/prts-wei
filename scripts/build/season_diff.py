#!/usr/bin/env python3
"""What changed between two versions of a season, e.g. an archive and the current data after a balance update.

    python3 scripts/build/season_diff.py regulation-s1-1108 regulation-s1            # summary on stdout
    python3 scripts/build/season_diff.py regulation-s1-1108 regulation-s1 --out data/derived/regulation-s1/changes.json
    python3 scripts/build/season_diff.py --auto    # current season vs its newest archive -> data/derived/<current>/changes.json
                                                   # (part of npm run build:data; nothing is written without an archive)

Only game data is compared (data/seasons/<id>), field by field; nothing is interpreted. Each entry keeps the value
before and after, so a page can show the old and new text side by side.
"""
import argparse, json, os, re, sys

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
SEASONS = os.path.join(ROOT, 'data', 'seasons')

# file -> (how to get the list, fields compared)
KINDS = {
    'bonds': (lambda d: d, ['name', 'kind', 'activation', 'effect', 'memberIds']),
    'operators': (lambda d: d, ['name', 'tier', 'rarity', 'bondIds', 'trait', 'states', 'isSpecial']),
    # params left out: internal ids there are renumbered between versions (e.g. a gifted unit's chess id)
    'strategies': (lambda d: d, ['name', 'initiator', 'bandType', 'initialHp', 'effect', 'skill', 'inactiveModeIds', 'unlock']),
    'equipment': (lambda d: d, ['name', 'tier', 'price', 'hideInShop', 'effect', 'params', 'giveBondId', 'themeBondId', 'fuse']),
    'modes': (lambda d: d, ['name', 'difficulty', 'unlockText', 'activeBondIds', 'shopLevels']),
    'bosses': (lambda d: d, ['name', 'weight', 'abilities', 'damageType', 'hp', 'hpUnusedModeIds', 'stats']),
    # categories left out: our own label, it follows which PRTS sections and strategies name the enemy
    'enemies': (lambda d: d.get('enemies', []), ['name', 'damageType', 'special', 'stats']),
    'maps': (lambda d: d, ['name', 'modeIds', 'weight', 'weightShare']),
}
# parts of a field that come from PRTS (player-edited wording, formulas) rather than the game: PRTS edits between two
# fetches are not changes of the game, so they are left out of the comparison (the values shown keep them)
GAME_ONLY = {
    'bonds': {'effect': ('textGame', 'blackboard', 'params')},
    'equipment': {'effect': ('base', 'advanced')},
}
# diy.json: candidates who can be picked for the self-chosen slots (the fixed roster changes them too)
DIY_FIELDS = ['name', 'bondIds', 'altBondIds', 'isSystem']


def load(sid, f):
    p = os.path.join(SEASONS, sid, f + '.json')
    if not os.path.exists(p):
        return None
    with open(p, encoding='utf-8') as fh:
        return json.load(fh)


def strip_season(x, sid):
    """seasonId differs between an archive and the current data by design; it is not a change."""
    if isinstance(x, dict):
        return {k: strip_season(v, sid) for k, v in x.items() if k != 'seasonId'}
    if isinstance(x, list):
        return [strip_season(v, sid) for v in x]
    return x


def norm(x):
    """whitespace inside game text changes between data versions without any change in meaning"""
    if isinstance(x, str):
        return re.sub(r'\s+', '', x)
    if isinstance(x, dict):
        return {k: norm(v) for k, v in x.items()}
    if isinstance(x, list):
        return [norm(v) for v in x]
    return x


def compare(old, new, fields, key='id', game_only=None):
    o = {x[key]: x for x in old}
    n = {x[key]: x for x in new}
    out = {'added': [], 'removed': [], 'changed': []}
    for k in n.keys() - o.keys():
        out['added'].append({'id': k, 'name': n[k].get('name')})
    for k in o.keys() - n.keys():
        out['removed'].append({'id': k, 'name': o[k].get('name')})
    for k in o.keys() & n.keys():
        diff = {}
        for f in fields:
            a, b = o[k].get(f), n[k].get(f)
            keep = (game_only or {}).get(f)
            pa, pb = ({x: a.get(x) for x in keep} if keep and isinstance(a, dict) else a), ({x: b.get(x) for x in keep} if keep and isinstance(b, dict) else b)
            if norm(pa) != norm(pb):
                diff[f] = {'before': a, 'after': b}
        if diff:
            out['changed'].append({'id': k, 'name': n[k].get('name'), 'fields': diff})
    for v in out.values():
        v.sort(key=lambda x: x['id'])
    return out


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('old', nargs='?'); ap.add_argument('new', nargs='?'); ap.add_argument('--out'); ap.add_argument('--auto', action='store_true')
    a = ap.parse_args()
    if a.auto:
        with open(os.path.join(ROOT, 'data', 'index.json'), encoding='utf-8') as fh:
            cur = json.load(fh)['current']
        arch = []
        for sid in os.listdir(SEASONS):
            s = load(sid, 'season')
            if s and (s.get('archive') or {}).get('of') == cur:
                arch.append((s['archive'].get('until') or '', sid, s['archive']))
        out = os.path.join(ROOT, 'data', 'derived', cur, 'changes.json')
        if not arch:
            if os.path.exists(out):
                os.remove(out)
            print('no archive of', cur, '- no change list'); return
        _, a.old, meta = max(arch)
        a.new, a.out = cur, out
    else:
        meta = None
        if not (a.old and a.new):
            sys.exit(__doc__)
    res = {'old': a.old, 'new': a.new, **({'archive': meta} if meta else {}), 'kinds': {}}
    for kind, (get, fields) in KINDS.items():
        o, n = load(a.old, kind), load(a.new, kind)
        if o is None or n is None:
            continue
        res['kinds'][kind] = compare(strip_season(get(o), a.old), strip_season(get(n), a.new), fields, game_only=GAME_ONLY.get(kind))
    od, nd = load(a.old, 'diy'), load(a.new, 'diy')
    if od and nd:
        res['kinds']['diy'] = compare(od.get('candidates', []), nd.get('candidates', []), DIY_FIELDS)
    for kind, r in res['kinds'].items():
        if any(r.values()):
            print(f"{kind:11} +{len(r['added'])} -{len(r['removed'])} ~{len(r['changed'])}")
            for x in r['added'][:8]: print('   +', x['name'])
            for x in r['removed'][:8]: print('   -', x['name'])
            for x in r['changed'][:12]: print('   ~', x['name'], '/'.join(x['fields']))
    if not any(any(r.values()) for r in res['kinds'].values()):
        print('no differences')
    if a.out:
        with open(a.out, 'w', encoding='utf-8') as fh:
            json.dump(res, fh, ensure_ascii=False, separators=(',', ':'))
        print('wrote', a.out)


if __name__ == '__main__':
    main()
