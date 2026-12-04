#!/usr/bin/env python3
"""Review gate for game-data changes: nothing the game changed reaches the site until someone has looked at it.

    python3 scripts/build/review_state.py check              # exit 1 while any change is unreviewed (npm prebuild runs it)
    python3 scripts/build/review_state.py report [--out F]   # what changed, before / after, and where the code names it
    python3 scripts/build/review_state.py accept --auto      # accept changes of numbers only that no code names
    python3 scripts/build/review_state.py accept ID… --note "…"      # after reading the report (ID: op.char_x, bond.yanShip…)
    python3 scripts/build/review_state.py accept --all --note "…"

The site's data is rebuilt from the game data, but the code also holds game knowledge of its own: the trait parser
(traits.py), engine rules that name a bond or read a phrase of a trait (src/engine), and sentences on pages. A game
update can make any of them wrong without a single test failing (2026-12-02: 凛御银灰's trait became “自身及身前一格”, the
engine kept applying it to the unit in front only; the maps page kept saying every battlefield weighs 50).

data/reviews/<season>.json keeps, for every bond, operator, strategy, equipment, mode, leader, enemy, battlefield,
self-chosen candidate and the season's shop rules, the game-sourced fields as they were when last reviewed. `check`
compares them with data/seasons/<season>: every entity whose game-sourced fields differ is unreviewed until accepted.
PRTS wording is left out (it changes daily without the game changing; scripts/build/prts_state.py handles it), so the
daily refresh never trips the gate.

`report` lists each change with the text before and after, how traits.py parsed an operator's trait before and after,
and every line in src/ and scripts/build/ that names the entity (id, name, 【name】). Changes of numbers or membership
(HP, weights, prices, bond membership) with no such line are “data only”: the code reads them generically, and
`accept --auto` takes them. Everything else needs a person: fix what the report points at, then accept with a note.
"""
import argparse, datetime, hashlib, json, os, re, subprocess, sys

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
DATA = os.path.join(ROOT, 'data')
CN = datetime.timezone(datetime.timedelta(hours=8))

# kind -> (list in the season file, game-sourced fields; (field, keys) keeps only those keys of a dict field)
PROJ = {
    'bonds': (lambda d: d, ['name', 'kind', 'activation', ('effect', ('textGame', 'blackboard', 'params')), 'memberIds']),
    'operators': (lambda d: d, ['name', 'tier', 'rarity', 'bondIds', ('trait', ('type', 'base', 'elite')), 'states', 'isSpecial']),
    # unlock: PRTS fills it in when the game's text is a condition key; params: internal ids are renumbered between versions
    'strategies': (lambda d: d, ['name', 'initiator', 'bandType', 'initialHp', 'effect', 'skill', 'inactiveModeIds']),
    'equipment': (lambda d: d, ['name', 'tier', 'price', 'hideInShop', ('effect', ('base', 'advanced')), 'params', 'giveBondId', 'themeBondId', 'fuse']),
    'modes': (lambda d: d, ['name', 'difficulty', 'unlockText', 'activeBondIds', 'shopLevels']),
    # hp per mode comes from PRTS's table (build_enemies.py); the game's own numbers are in stats
    'bosses': (lambda d: d, ['name', 'weight', 'abilities', 'damageType', 'stats', 'hpUnusedModeIds']),
    'enemies': (lambda d: d.get('enemies', []), ['name', 'damageType', 'categories', 'special', 'stats']),
    'maps': (lambda d: d, ['name', 'modeIds', 'weight', 'weightShare']),
    'diy': (lambda d: d.get('candidates', []), ['name', 'bondIds', 'altBondIds', 'isSystem']),
}
FILE = {'diy': 'diy'}
# fields whose change is a change of wording / rules, not of a number: always for a person to read
TEXT = {'bonds': {'activation', 'effect'}, 'operators': {'trait'}, 'strategies': {'effect', 'skill'}, 'equipment': {'effect'},
        'modes': {'unlockText'}, 'bosses': {'abilities'}, 'enemies': {'special'}, 'season': {'constants', 'tierPricing', 'diySlots'}}
# an added or removed entity of these kinds brings rules of its own (a trait, an effect)
TEXT_ON_ADD = {'bonds', 'operators', 'strategies', 'equipment', 'modes', 'bosses'}
SEARCH_DIRS = ('src', os.path.join('scripts', 'build'))


def jload(p, default=None):
    if not os.path.exists(p):
        return default
    with open(p, encoding='utf-8') as f:
        return json.load(f)


def norm(x):
    """whitespace inside game text changes between data versions without any change in meaning (as season_diff.py)"""
    if isinstance(x, str):
        return re.sub(r'\s+', '', x)
    if isinstance(x, dict):
        return {k: norm(v) for k, v in x.items()}
    if isinstance(x, list):
        return [norm(v) for v in x]
    return x


def digest(v):
    return hashlib.sha1(json.dumps(norm(v), ensure_ascii=False, sort_keys=True).encode('utf-8')).hexdigest()[:16]


def current_season():
    return jload(os.path.join(DATA, 'index.json'))['current']


def projection(season):
    """{kind: {id: {'v': game-sourced fields, 'aux': parser output shown in the report (not compared)}}}"""
    out = {}
    for kind, (get, fields) in PROJ.items():
        d = jload(os.path.join(DATA, 'seasons', season, FILE.get(kind, kind) + '.json'))
        if d is None:
            continue
        ent = {}
        for x in get(d):
            v = {}
            for f in fields:
                f, keys = f if isinstance(f, tuple) else (f, None)
                val = x.get(f)
                v[f] = {k: val.get(k) for k in keys} if keys and isinstance(val, dict) else val
            e = {'v': v}
            if kind == 'operators':
                e['aux'] = {'components': (x.get('trait') or {}).get('components')}
            ent[x['id']] = e
        out[kind] = ent
    s = jload(os.path.join(DATA, 'seasons', season, 'season.json'))
    # the version block id itself is not reviewed: it changes with every block, and what it brings shows up in the rest
    out['season'] = {'season.' + season: {'v': {'constants': s.get('constants'),
                                                'tierPricing': s.get('tierPricing'), 'diySlots': s.get('diySlots')}}}
    return out


def baseline_path(season):
    return os.path.join(DATA, 'reviews', season + '.json')


def load_baseline(season):
    return jload(baseline_path(season))


def save_baseline(season, b):
    """one entity per line, so a review shows up in git as the lines of the entities it accepted"""
    p = baseline_path(season)
    os.makedirs(os.path.dirname(p), exist_ok=True)
    lines = ['{', ' "_note": ' + json.dumps(b['_note'], ensure_ascii=False) + ',']
    for k in ('season', 'versionId', 'gamedataCommit', 'reviewedAt'):
        lines.append(f' "{k}": ' + json.dumps(b.get(k), ensure_ascii=False) + ',')
    lines.append(' "entities": {')
    kinds = list(b['entities'])
    for i, kind in enumerate(kinds):
        lines.append(f'  "{kind}": {{')
        ids = sorted(b['entities'][kind])
        for j, eid in enumerate(ids):
            lines.append(f'   {json.dumps(eid, ensure_ascii=False)}: ' + json.dumps(b['entities'][kind][eid], ensure_ascii=False, sort_keys=True, separators=(',', ':')) + (',' if j < len(ids) - 1 else ''))
        lines.append('  }' + (',' if i < len(kinds) - 1 else ''))
    lines += [' }', '}']
    with open(p + '.tmp', 'w', encoding='utf-8') as f:
        f.write('\n'.join(lines) + '\n')
    os.replace(p + '.tmp', p)


NOTE = ('每个实体在上次复核时的游戏来源字段（scripts/build/review_state.py）。游戏数据一变，check 就把变了的实体列为未复核，'
        '构建失败，直到有人看过 report 并 accept。不要手改。')


def changes(season):
    """[{kind, id, name, status: changed|added|removed, fields: [..], text: bool, before, after, auxBefore, auxAfter}]"""
    base = (load_baseline(season) or {}).get('entities', {})
    cur = projection(season)
    out = []
    for kind in sorted(set(base) | set(cur)):
        b, c = base.get(kind, {}), cur.get(kind, {})
        for eid in sorted(set(b) | set(c)):
            old, new = b.get(eid), c.get(eid)
            if old and new and old['h'] == digest(new['v']):
                continue
            if old and new:
                fields = [f for f in new['v'] if digest(old['v'].get(f)) != digest(new['v'].get(f))]
                status, text = 'changed', bool(set(fields) & TEXT.get(kind, set()))
            else:
                fields, status = [], 'added' if new else 'removed'
                text = kind in TEXT_ON_ADD
            name = ((new or old)['v'].get('name')) or eid
            out.append({'kind': kind, 'id': eid, 'name': name, 'status': status, 'fields': fields, 'text': text,
                        'before': (old or {}).get('v'), 'after': (new or {}).get('v'),
                        'auxBefore': (old or {}).get('aux'), 'auxAfter': (new or {}).get('aux')})
    return out


def _search_files():
    for d in SEARCH_DIRS:
        for dp, dn, fn in os.walk(os.path.join(ROOT, d)):
            dn[:] = [x for x in dn if x not in ('__pycache__', 'node_modules')]
            for f in fn:
                if not f.endswith(('.ts', '.tsx', '.py', '.mjs')) or f.startswith('test_') or '.test.' in f or f == 'review_state.py':
                    continue
                p = os.path.join(dp, f)
                with open(p, encoding='utf-8') as fh:
                    yield os.path.relpath(p, ROOT), fh.read().split('\n')


def terms(ch):
    """what a line naming this entity would contain: its id, the id without the kind prefix, and its name (a bond as
    【名】 or quoted; one-character names only in those forms, they are too common as plain text)"""
    t = {ch['id']}
    if '.' in ch['id']:
        t.add(ch['id'].split('.', 1)[1])
    n = ch['name'] if isinstance(ch['name'], str) else ''
    if n:
        t |= {f'【{n}】', f"'{n}'", f'"{n}"', f'“{n}”', f'「{n}」'}
        if len(n) >= 2:
            t.add(n)
    return {x for x in t if len(x) >= 2}


# Research written against the game data (B): an entry that names a changed entity may now be wrong, and has to be
# re-checked and its asOf moved to the new block (12.02: five 【盟约】 entries in mechanics.json still had the old
# numbers). Player write-ups (D: guides, updates, community…) are not listed here: they carry the post date, and the
# site marks the ones written before the block in force.
CURATED_B = ('mechanics.json', 'guide-checks.json')


def _curated_items(season):
    for f in CURATED_B:
        d = jload(os.path.join(DATA, 'curated', season, f)) or {}
        for it in d.get('items') or []:
            yield f'data/curated/{season}/{f}#{it.get("id")}', it


def mentions(chs, season=None):
    """{id: ['file:line  code' | 'data/curated/…#item  …', ...]} for every change"""
    files = list(_search_files())
    curated = [(ref, it, json.dumps(it, ensure_ascii=False)) for ref, it in _curated_items(season)] if season else []
    out = {}
    for ch in chs:
        if ch['kind'] == 'season':   # its id is the season slug, which every page names; season changes are always reviewed
            continue
        ts = terms(ch)
        hits = []
        for rel, lines in files:
            for i, ln in enumerate(lines):
                if any(t in ln for t in ts):
                    hits.append(f'{rel}:{i + 1}  {ln.strip()[:140]}')
        for ref, it, s in curated:
            if any(t in s for t in ts):
                hits.append(f'{ref}（按 {it.get("asOf") or "未标"} 核对）  {(it.get("question") or "；".join(it.get("claims") or []))[:100]}')
        out[ch['id']] = hits
    return out


def classify(chs, ment):
    """'review' (a person must read it) or 'data' (numbers / membership only, no code names it)"""
    for ch in chs:
        ch['mentions'] = ment.get(ch['id'], [])
        ch['class'] = 'review' if ch['text'] or ch['mentions'] or ch['kind'] == 'season' else 'data'
    return chs


def _fmt(v):
    if isinstance(v, str):
        return v
    return json.dumps(v, ensure_ascii=False, sort_keys=True)


def _field_diff(a, b, path='', out=None, limit=12):
    """the changed leaves of two values, for numbers-heavy fields (states, stats)"""
    out = [] if out is None else out
    if len(out) >= limit:
        return out
    if isinstance(a, dict) and isinstance(b, dict):
        for k in sorted(set(a) | set(b)):
            _field_diff(a.get(k), b.get(k), f'{path}.{k}' if path else k, out, limit)
    elif isinstance(a, list) and isinstance(b, list) and len(a) == len(b) and any(isinstance(x, (dict, list)) for x in a + b):
        for i, (x, y) in enumerate(zip(a, b)):
            _field_diff(x, y, f'{path}[{i}]', out, limit)
    elif norm(a) != norm(b):
        out.append(f'{path or "(值)"}: {_fmt(a)} → {_fmt(b)}')
    return out


def report_md(season, chs):
    b = load_baseline(season) or {}
    cur = jload(os.path.join(DATA, 'seasons', season, 'season.json'))
    review = [c for c in chs if c['class'] == 'review']
    data = [c for c in chs if c['class'] == 'data']
    L = [f'# 游戏数据复核：{season}', '',
         f'- 上次复核：版本块 {b.get("versionId")}，解包 {str(b.get("gamedataCommit"))[:10]}，{b.get("reviewedAt")}',
         f'- 现在：版本块 {cur.get("versionId")}，Client {cur.get("clientVersion")} / Data {cur.get("dataVersion")}',
         f'- 需要人看：{len(review)} 项；只改数字、代码没点名（accept --auto 可收）：{len(data)} 项', '',
         '每一项：看改了什么；“代码和考据里点名的地方”逐处确认还对不对（规则、正则、页面上的说法、机制考据的数值）；特质看解析结果是否和新原文一致。考据条目核对后把 asOf 改成新版本块。',
         '改好代码后：`python3 scripts/build/review_state.py accept <id…> --note "看过什么、改了什么"`。', '']
    for title, group in (('需要人看', review), ('只改数字', data)):
        if not group:
            continue
        L += [f'## {title}（{len(group)}）', '']
        for c in group:
            L.append(f'### {c["kind"]} · {c["name"]} · `{c["id"]}` · {dict(changed="改动", added="新增", removed="移除")[c["status"]]}'
                     + (f'（{", ".join(c["fields"])}）' if c['fields'] else ''))
            if c['status'] == 'changed':
                for f in c['fields']:
                    a, z = c['before'].get(f), c['after'].get(f)
                    if isinstance(a, (str, type(None))) and isinstance(z, (str, type(None))) or f in TEXT.get(c['kind'], set()):
                        L += [f'- **{f}** 之前：', '', '  ' + _fmt(a).replace('\n', '\n  '), '', f'- **{f}** 之后：', '', '  ' + _fmt(z).replace('\n', '\n  '), '']
                    else:
                        L += [f'- **{f}**：' + '；'.join(_field_diff(a, z)), '']
            elif c['status'] == 'added':
                L += ['- 新增：' + _fmt({k: v for k, v in c['after'].items() if k in TEXT.get(c['kind'], set()) | {'name', 'bondIds', 'tier'}})[:600], '']
            if c['kind'] == 'operators' and (c['auxBefore'] or c['auxAfter']):
                kinds = lambda a: [x.get('kind') for x in ((a or {}).get('components') or {}).get('base') or []]
                L += [f'- 特质解析（traits.py）：{kinds(c["auxBefore"])} → {kinds(c["auxAfter"])}', '']
            if c['mentions']:
                L += ['- 代码和考据里点名的地方：', ''] + [f'  - `{m}`' for m in c['mentions'][:20]] + (['  - …'] if len(c['mentions']) > 20 else []) + ['']
        L.append('')
    return '\n'.join(L)


def accept(season, ids, note, auto=False, everything=False):
    chs = changes(season)
    if auto or ids:
        classify(chs, mentions(chs, season))
    pick = chs if everything else [c for c in chs if (auto and c['class'] == 'data') or c['id'] in ids]
    unknown = set(ids) - {c['id'] for c in chs}
    if unknown:
        sys.exit('not among the unreviewed changes: ' + ', '.join(sorted(unknown)))
    if not pick and load_baseline(season) is not None:
        print(f'accepted 0 of {len(chs)} changes')   # nothing to record: leave the file (and git) alone
        return pick
    b = load_baseline(season) or {'_note': NOTE, 'entities': {}}
    cur = projection(season)
    now = datetime.datetime.now(CN).isoformat(timespec='minutes')
    for c in pick:
        ent = b['entities'].setdefault(c['kind'], {})
        if c['status'] == 'removed':
            ent.pop(c['id'], None)
            continue
        e = cur[c['kind']][c['id']]
        ent[c['id']] = {'h': digest(e['v']), 'v': e['v'], **({'aux': e['aux']} if e.get('aux') else {}),
                        'reviewedAt': now[:10], 'note': note or ('只改数字，代码里没有点名（accept --auto）' if auto else '')}
    s = jload(os.path.join(DATA, 'seasons', season, 'season.json'))
    gd = jload(os.path.join(ROOT, 'raw', 'gamedata', 'autochess_current.json'))
    b.update({'_note': NOTE, 'season': season, 'versionId': s.get('versionId'), 'gamedataCommit': gd['_meta']['commit'], 'reviewedAt': now})
    save_baseline(season, b)
    print(f'accepted {len(pick)} of {len(chs)} changes')
    return pick


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('cmd', choices=['check', 'report', 'accept'])
    ap.add_argument('ids', nargs='*')
    ap.add_argument('--season'); ap.add_argument('--out'); ap.add_argument('--note', default='')
    ap.add_argument('--auto', action='store_true'); ap.add_argument('--all', action='store_true')
    a = ap.parse_args()
    season = a.season or current_season()
    if load_baseline(season) is None and a.cmd == 'check':
        sys.exit(f'!! no review baseline for {season}: run review_state.py accept --all after reviewing the current data')
    if a.cmd == 'check':
        chs = changes(season)
        if not chs:
            print(f'review: {season} game data matches the reviewed state'); return
        classify(chs, mentions(chs, season))
        n = sum(c['class'] == 'review' for c in chs)
        print(f'!! review: {len(chs)} game-data change(s) in {season} not reviewed yet ({n} need a person, '
              f'{len(chs) - n} numbers only). See python3 scripts/build/review_state.py report')
        for c in chs[:10]:
            print(f"   {c['class']:6} {c['kind']}/{c['name']} {c['status']} {','.join(c['fields'])}")
        sys.exit(1)
    if a.cmd == 'report':
        chs = classify(changes(season), {})
        classify(chs, mentions(chs, season))
        md = report_md(season, chs)
        if a.out:
            os.makedirs(os.path.dirname(os.path.abspath(a.out)), exist_ok=True)
            with open(a.out, 'w', encoding='utf-8') as f:
                f.write(md)
            print('wrote', a.out, f'({len(chs)} changes)')
        else:
            print(md)
        return
    if a.cmd == 'accept':
        if not (a.ids or a.auto or a.all):
            sys.exit('accept what? ids, --auto or --all')
        if (a.ids or a.all) and not a.note.strip():
            sys.exit('--note is required: say what was checked')
        accept(season, set(a.ids), a.note, auto=a.auto, everything=a.all)


if __name__ == '__main__':
    main()
