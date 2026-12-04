#!/usr/bin/env python3
"""Pin the enemy / map subset of the unpacked client data into raw/ (run once per data version).

Source: Kengxxiao/ArknightsGameData at the commit pinned in raw/gamedata/autochess_current.json.
Reads cached copies from $AGD_CACHE (default /tmp/agd) and downloads anything missing.

Writes
  raw/gamedata/enemy_subset.json          handbook + enemy_database entries for every enemy the season uses,
                                          autochess enemy overrides, trap names
  raw/gamedata/levels/<level>.json        the 30 field levels (level_act3autochess_mXX_sub_YY): options, mapData,
                                          routes, predefined tokens (waves/enemies dropped: empty in these files)
  raw/gamedata/levels/_composites.json    the 10 composite levels (level_act3autochess_mXX): tileKey grid only
  raw/gamedata/levels/_boss_levels.json   enemyDbRefs of the boss round levels (h07_*, h08_*)
Trimming is lossless for what build_enemies.py reads: only attributes with m_defined=true are kept.
Usage: python3 scripts/build/fetch_enemy_map_raw.py
"""
import json, os, re, sys, urllib.request, datetime

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
RAW = os.path.join(ROOT, 'raw', 'gamedata')
CACHE = os.environ.get('AGD_CACHE', '/tmp/agd')
AC = json.load(open(os.path.join(RAW, 'autochess_current.json'), encoding='utf-8'))
COMMIT = AC['_meta']['commit']
BASE = 'https://raw.githubusercontent.com/Kengxxiao/ArknightsGameData/' + COMMIT + '/zh_CN/gamedata/'
# the version block in force (V3_1 until 2026-12-02, then V3_1_1; scripts/build/versions.py); older blocks stay in the file
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import versions  # noqa: E402
VER = versions.current(AC)['id']
SEASON = AC['season'][VER]
GLOBAL = AC['global']
LEVEL_DIR = 'levels/activities/act3autochess/'


def get(rel, cache_name):
    p = os.path.join(CACHE, cache_name)
    if not os.path.exists(p) or os.path.getsize(p) == 0:
        os.makedirs(os.path.dirname(p), exist_ok=True)
        print('download', rel, file=sys.stderr)
        req = urllib.request.Request(BASE + rel, headers={'User-Agent': 'Mozilla/5.0'})
        with urllib.request.urlopen(req, timeout=300) as r, open(p, 'wb') as f:
            f.write(r.read())
    return json.load(open(p, encoding='utf-8'))


def defined(od):
    """overwrittenData / enemyData -> only the fields the file actually defines."""
    if not od:
        return None
    out = {}
    for k, v in od.items():
        if k == 'attributes':
            a = {ak: av['m_value'] for ak, av in (v or {}).items() if av.get('m_defined')}
            if a:
                out[k] = a
        elif isinstance(v, dict) and 'm_defined' in v:
            if v['m_defined']:
                out[k] = v['m_value']
        elif v is not None:
            out[k] = v
    return out


def meta(rel, note):
    return {'source_repo': 'https://github.com/Kengxxiao/ArknightsGameData', 'commit': COMMIT, 'file': 'zh_CN/gamedata/' + rel,
            'raw_url': BASE + rel, 'accessed': datetime.date.today().isoformat(), 'note': note}


def jdump(obj, p):
    os.makedirs(os.path.dirname(p), exist_ok=True)
    with open(p, 'w', encoding='utf-8') as f:
        json.dump(obj, f, ensure_ascii=False, indent=1)


def main():
    # ---- levels -----------------------------------------------------------------------------------
    stages = sorted(SEASON['stageDatasDict'])  # act3autochess_m01 ...
    lvl_out = os.path.join(RAW, 'levels')
    composites = {}
    for st in stages:
        name = 'level_' + st
        comp = get(LEVEL_DIR + name + '.json', 'levels/' + name + '.json')
        md = comp['mapData']
        composites[name] = {'height': len(md['map']), 'width': len(md['map'][0]),
                            'rows': [[md['tiles'][i]['tileKey'] for i in row] for row in md['map']]}
        for i in range(1, 10):
            sub = name + '_sub_%02d' % i
            try:
                L = get(LEVEL_DIR + name + '/' + sub + '.json', 'levels/' + sub + '.json')
            except Exception as e:  # 404 = no more sub levels
                if '404' in str(e):
                    break
                raise
            pre = L.get('predefines') or {}
            jdump({'_meta': meta(LEVEL_DIR + name + '/' + sub + '.json', 'trimmed: options, mapData, routes, predefines.tokenInsts (key/position/direction/hidden/alias)'),
                   'options': L['options'], 'mapData': {'map': L['mapData']['map'], 'tiles': L['mapData']['tiles']},
                   'routes': L['routes'],
                   'tokenInsts': [{'key': t['inst']['characterKey'], 'alias': t.get('alias'), 'position': t['position'], 'direction': t.get('direction'), 'hidden': t.get('hidden')}
                                  for t in (pre.get('tokenInsts') or [])],
                   'characterInsts': [{'key': t['inst']['characterKey'], 'position': t['position'], 'hidden': t.get('hidden')} for t in (pre.get('characterInsts') or [])]},
                  os.path.join(lvl_out, sub + '.json'))
    jdump({'_meta': meta(LEVEL_DIR + 'level_act3autochess_mXX.json', 'tileKey grid of each composite level (map[0] = first row of mapData.map)'), 'levels': composites},
          os.path.join(lvl_out, '_composites.json'))

    boss_levels = sorted({x['levelId'].split('/')[-1].lower() for m in SEASON['battleDataDict'].values() for lst in m.values() for x in lst if x['bossId'] and 'act3autochess' in x['levelId'].lower()})
    bl = {}
    for name in boss_levels:
        L = get(LEVEL_DIR + name + '.json', 'levels/' + name + '.json')
        bl[name] = [{'id': r['id'], 'level': r['level'], 'useDb': r.get('useDb'), 'overwritten': defined(r.get('overwrittenData'))} for r in L['enemyDbRefs']]
    jdump({'_meta': meta(LEVEL_DIR + 'level_act3autochess_h0X_*.json', 'enemyDbRefs of boss round levels; overwritten = fields with m_defined=true'), 'levels': bl},
          os.path.join(lvl_out, '_boss_levels.json'))

    # ---- enemies ----------------------------------------------------------------------------------
    ids = set()
    for b in GLOBAL['bossInfoDict'].values():
        ids.update([b['enemyId'], b['handbookEnemyId']])
    for k, v in SEASON['specialEnemyInfoDict'].items():
        ids.add(k); ids.update(v['attachedNormalEnemyKeys'] or []); ids.update(v['attachedEliteEnemyKeys'] or [])
    for v in SEASON['enemyInfoDict'].values():
        ids.update(v)
    ids.update(x['showEnemyId'] for x in SEASON['specialEnemyRandomTypeDict'].values() if x.get('showEnemyId'))
    for k, v in SEASON['effectBuffInfoDataDict'].items():
        if k.startswith('enemyeffect_'):
            ids.update(re.findall(r'enemy_\d+\w*', json.dumps(v)))
    ed = get(LEVEL_DIR + 'level_autochess_enemy_data.json', 'levels/level_autochess_enemy_data.json')
    overrides = {r['id']: {'level': r['level'], 'overwritten': defined(r.get('overwrittenData'))} for r in ed['enemyDbRefs']}
    ids.update(overrides)

    hb = get('excel/enemy_handbook_table.json', '6f63c14e27_enemy_handbook_table.json' if COMMIT.startswith('6f63c14e27') else COMMIT[:10] + '_enemy_handbook_table.json')
    db = get('levels/enemydata/enemy_database.json', COMMIT[:10] + '_enemy_database.json')
    dbm = {e['Key']: e['Value'] for e in db['enemies']}
    hbo = {i: hb['enemyData'][i] for i in sorted(ids) if i in hb['enemyData']}
    dbo = {i: [{'level': v['level'], 'enemyData': defined(v['enemyData'])} for v in dbm[i]] for i in sorted(ids) if i in dbm}
    ct = get('excel/character_table.json', COMMIT[:10] + '_character_table.json')
    traps = {}
    for f in os.listdir(lvl_out):
        if f.startswith('level_'):
            for t in json.load(open(os.path.join(lvl_out, f), encoding='utf-8'))['tokenInsts'] + json.load(open(os.path.join(lvl_out, f), encoding='utf-8'))['characterInsts']:
                c = ct.get(t['key'])
                traps[t['key']] = {'name': c['name'] if c else None, 'description': (c or {}).get('description')}
    jdump({'_meta': {**meta('excel/enemy_handbook_table.json + levels/enemydata/enemy_database.json', 'subset: every enemy referenced by the season (bosses, special enemies + attached, enemyInfoDict, bounty effects, autochess overrides)'),
                     'files': ['excel/enemy_handbook_table.json', 'levels/enemydata/enemy_database.json', LEVEL_DIR + 'level_autochess_enemy_data.json', 'excel/character_table.json (trap/char names only)'],
                     'missingHandbook': sorted(ids - set(hbo)), 'missingDatabase': sorted(ids - set(dbo))},
           'handbook': hbo, 'database': dbo, 'autochessOverrides': overrides, 'units': dict(sorted(traps.items()))},
          os.path.join(RAW, 'enemy_subset.json'))
    print('enemies', len(ids), 'handbook', len(hbo), 'db', len(dbo), 'composites', len(composites), 'boss levels', len(bl))


if __name__ == '__main__':
    main()
