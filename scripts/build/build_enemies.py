#!/usr/bin/env python3
"""Build bosses.json / enemies.json / maps.json for the current season from pinned raw sources.

raw/gamedata/autochess_current.json   season.bossInfoDict / specialEnemyInfoDict / enemyInfoDict / stageDatasDict /
                                      battleDataDict, global.bossInfoDict / enemyTypeDatas / randomEnemyAttributeDict
raw/gamedata/enemy_subset.json        enemy_handbook_table + enemy_database subset (scripts/build/fetch_enemy_map_raw.py)
raw/gamedata/levels/*.json            field levels (mapData), composites, boss level enemy refs
raw/guicheng_record.wiki              PRTS 敌方资料 (领袖 HP tables incl. 隐秘核心, 战术特训敌人 groups)
raw/guicheng_battlefield.wiki         PRTS 战场一览 (#01..#12: modes, devices, terrain)
data/seasons/<season>/{modes,events}.json   (written by build_data.py, which runs first)

Coordinates in maps.json: r = row counted from the TOP of the screen (= index into mapData.map), c = column from the
left. Level files store positions bottom-up: position.row = height - 1 - r (checked against every route's start/end tile).
Usage: python3 scripts/build/build_enemies.py
"""
import json, os, re, glob, sys
from collections import OrderedDict

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
RAW = os.path.join(ROOT, 'raw')
SEASON_ID = 'regulation-s1'
OUT = os.path.join(ROOT, 'data', 'seasons', SEASON_ID)


def jload(*p):
    with open(os.path.join(*p), encoding='utf-8') as f:
        return json.load(f)


def jdump(obj, p):
    with open(p, 'w', encoding='utf-8') as f:
        json.dump(obj, f, ensure_ascii=False, indent=1)
        f.write('\n')


AC = jload(RAW, 'gamedata', 'autochess_current.json')
# the version block in force (V3_1 until 2026-12-02, then V3_1_1; versions.py); older blocks stay in the file unchanged
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import versions  # noqa: E402
VER = versions.current(AC)['id']
S = AC['season'][VER]
from prts_state import PRTS_VERSION
# the version block before the latest update: where PRTS still shows its HP, PRTS has not caught up (not a mismatch)
SO = AC['season'].get(PRTS_VERSION) if PRTS_VERSION and PRTS_VERSION != VER else None
G = AC['global']
SUB = jload(RAW, 'gamedata', 'enemy_subset.json')
HB, DB, OVR, UNITS = SUB['handbook'], SUB['database'], SUB['autochessOverrides'], SUB['units']
VERIFIED_AT = SUB['_meta']['accessed'][:10]
MODES = jload(OUT, 'modes.json')
MODE_NAME = {m['id']: m['name'] for m in MODES}
EVENTS = jload(OUT, 'events.json')['events']
STRATS = jload(OUT, 'strategies.json')
REC = open(os.path.join(RAW, 'guicheng_record.wiki'), encoding='utf-8').read()
BF = open(os.path.join(RAW, 'guicheng_battlefield.wiki'), encoding='utf-8').read()
GD = 'src-gd-kengxxiao'


def strip(s):
    if s is None:
        return None
    s = s.replace('\\n', '\n')
    s = re.sub(r'<@[^>]*>|</>|<\$[^>]*>', '', s)
    return s.strip()


def mode_id(k):
    return 'mode.' + k


# ---------------------------------------------------------------------------------------------- PRTS
def prts_bosses():
    """-> {name: {modeId: (base, hiddenCore|None)}} from both 领袖属性 tables."""
    sec = REC[REC.index('=== 领袖 ==='):REC.index('=== 战术特训敌人 ===')]
    lines = sec.split('\n')
    by_label = {m['name']: m['id'] for m in MODES}
    num = lambda s: int(s.replace(',', ''))

    def cell(line):
        # since the 2026-12-02 update PRTS shows the old value struck through before the new one: drop it
        line = re.sub(r'\{\{color\|[^|{}]*\|<s>[^<]*</s>\}\}', '', line)
        line = re.sub(r'<s>[^<]*</s>', '', line)
        b = re.match(r'\|\s*([\d,]+)', line)
        red = re.search(r"'''([\d,]+)'''", line)
        return (num(b.group(1)) if b else None, num(red.group(1)) if red else None)

    out = {}
    t1_cols = ['标准模拟', '险境模拟', '绝境模拟', '终极模拟']
    i = 0
    names2 = []
    while i < len(lines):
        ln = lines[i]
        m = re.match(r'^\| \{\{敌人头像\|(.+?)\|px=60\}\}<br>', ln)
        if m:
            name = m.group(1)
            for j, lab in enumerate(t1_cols):
                out.setdefault(name, {})[by_label[lab]] = cell(lines[i + 1 + j])
            i += 5
            continue
        m = re.match(r'^!(?:[^|{]*\|)?\s*\{\{敌人头像\|(.+?)\|px=40\}\}', ln)  # header cells may carry a style= part
        if m:
            names2.append(m.group(1))
        m = re.match(r'^\| (极速模拟|规程等级\d+)\s*$', ln)
        if m:
            mid = by_label[m.group(1)]
            for j, name in enumerate(names2):
                out.setdefault(name, {})[mid] = cell(lines[i + 1 + j])
            i += 1 + len(names2)
            continue
        i += 1
    return out


def prts_special_groups():
    sec = REC[REC.index('=== 战术特训敌人 ==='):REC.index('==干员数据库==')]
    out = {}
    for m in re.finditer(r"<br>(\S+?)\n\|(.*?)\n\|-", sec, re.S):
        out[m.group(1)] = re.findall(r'\{\{敌人头像\|([^|}]+)', m.group(2))
    return out


def prts_battlefields():
    out = {}
    parts = re.split(r'^==#(\d+)==\s*$', BF, flags=re.M)
    for k in range(1, len(parts), 2):
        num, body = parts[k], parts[k + 1]
        body = re.split(r'^==[^=#]', body, flags=re.M)[0]
        txt = lambda s: re.sub(r"\{\{color\|[^|]+\|'''(.*?)'''\}\}", r'\1', s)
        mode_lines = [txt(l[2:].strip()) for l in body.split('\n') if l.startswith('* ') and '地图' in l and ('出现' in l or '固定地图' in l)]
        devices = []
        for l in body.split('\n'):
            if l.startswith('* 地图装置：'):
                devices += re.findall(r'\[\[([^\]|]+)', l)
        devices += [m for m in re.findall(r'\|装置名称=([^\n|]+)', body) if m not in devices]
        terrain = [{'name': re.sub(r'\[\[|\]\]', '', m.group(1)), 'text': m.group(2).strip()} for m in re.finditer(r"'''(.+?)'''<br>([^\n]+)", body)]
        notes = [m for m in re.findall(r'\|备注=(.+)', body)]
        # since 2026-11-20 PRTS names special ground inside the device notes instead (“位于<沼泽地段>的单位…”)
        for n in notes:
            for t in re.findall(r'<([^<>\s]{2,8}(?:地段|地带|区域))>', n):
                if t not in [x['name'] for x in terrain]:
                    terrain.append({'name': t, 'text': re.sub(r'<br\s*/?>', ' ', n).strip()})
        fields = len(re.findall(r'^场地\d+=', body, flags=re.M))
        out['#' + num] = {'modeText': mode_lines, 'devices': devices, 'terrain': terrain, 'deviceNotes': [re.sub(r'\{\{color\|[^|]+\|(.*?)\}\}', r'\1', n) for n in notes], 'fieldTabs': fields}
    return out


def prts_mode_set(lines):
    """Parse 【入门协议】、【规程等级1】~【规程等级4】 style lists into mode ids."""
    by_label = {m['name']: m['id'] for m in MODES}
    ids = set()
    for l in lines:
        s = re.sub(r"'''|\{\{[^}]*\}\}", '', l)
        for a, b in re.findall(r'【规程等级(\d+)】~【规程等级(\d+)】', s):
            ids.update('mode.mode_single_%d' % n for n in range(int(a), int(b) + 1))
        s = re.sub(r'【规程等级\d+】~【规程等级\d+】', '', s)
        for lab in re.findall(r'【([^】]+)】', s):
            if lab in by_label:
                ids.add(by_label[lab])
    return ids


# ---------------------------------------------------------------------------------------------- helpers
IMMUNE = {'stunImmune': '晕眩', 'silenceImmune': '沉默', 'sleepImmune': '睡眠', 'frozenImmune': '冻结', 'levitateImmune': '浮空',
          'disarmedCombatImmune': '缴械', 'fearedImmune': '恐惧', 'palsyImmune': '麻痹', 'attractImmune': '牵引', 'teleportImmune': '传送',
          'groundBoundImmune': '束缚'}
STAT_KEYS = ['maxHp', 'atk', 'def', 'magicResistance', 'moveSpeed', 'attackSpeed', 'baseAttackTime', 'massLevel', 'blockCnt', 'hpRecoveryPerSec', 'epDamageResistance', 'epResistance']


def stat_block(enemy_id, level=0):
    rows = DB.get(enemy_id) or []
    row = next((r for r in rows if r['level'] == level), None)
    if not row:
        return None
    ed = row['enemyData'] or {}
    a = ed.get('attributes') or {}
    return {
        'level': level,
        'attrs': {k: a[k] for k in STAT_KEYS if k in a},
        'immune': [IMMUNE[k] for k in IMMUNE if a.get(k) is True],
        'applyWay': ed.get('applyWay'), 'motion': ed.get('motion'), 'rangeRadius': ed.get('rangeRadius'),
        'lifePointReduce': ed.get('lifePointReduce'), 'enemyTags': ed.get('enemyTags'),
    }


def handbook(enemy_id):
    h = HB.get(enemy_id)
    if not h:
        return None
    return {
        'name': h['name'].strip(), 'enemyIndex': h['enemyIndex'], 'enemyLevel': h['enemyLevel'],
        'description': strip(h['description']),
        'abilities': [{'text': strip(x['text']), 'title': x.get('textFormat') == 'TITLE'} for x in (h.get('abilityList') or [])],
        'damageType': h.get('damageType') or [],
        'hideInHandbook': h.get('hideInHandbook'),
    }


def provenance(refs, cross, conf=None):
    return {'sources': refs, 'crossVerified': cross, 'confidence': conf or ('B' if cross else 'C'), 'verifiedAt': VERIFIED_AT}


# ---------------------------------------------------------------------------------------------- bosses
def build_bosses():
    prts = prts_bosses()
    gboss = G['bossInfoDict']
    appear = {}
    for m, rounds in S['battleDataDict'].items():
        for rnd, lst in rounds.items():
            for x in lst:
                if x['bossId']:
                    appear.setdefault(x['bossId'], []).append({'modeId': mode_id(m), 'round': int(rnd), 'levelId': x['levelId'].split('/')[-1].lower(), 'isSpPrepare': x['isSpPrepare'], 'candidates': len(lst)})
    boss_levels = jload(RAW, 'gamedata', 'levels', '_boss_levels.json')['levels']
    rows = sorted(S['bossInfoDict'].values(), key=lambda b: b['sortId'])
    hb_name = {b['bossId']: (HB.get(gboss[b['bossId']]['enemyId']) or HB[gboss[b['bossId']]['handbookEnemyId']])['name'] for b in rows}
    base_of = {}
    for b in rows:
        if b['isHidingBoss']:
            cands = [x['bossId'] for x in rows if not x['isHidingBoss'] and hb_name[x['bossId']] == hb_name[b['bossId']]]
            base_of[b['bossId']] = cands[0] if len(cands) == 1 else None
    hidden_of = {v: k for k, v in base_of.items() if v}
    out = []
    for b in rows:
        bid = b['bossId']
        g = gboss[bid]
        h = handbook(g['enemyId']) or handbook(g['handbookEnemyId'])
        hp = OrderedDict((mode_id(k), v) for k, v in b['bloodDataDict'].items())
        # cross-check with PRTS: base value for normal leaders, red 隐秘核心 value for hidden ones
        p = prts.get(h['name'], {})
        compared, matched, mism, stale = 0, 0, [], 0
        old_hp = {mode_id(k): v for k, v in ((SO['bossInfoDict'].get(bid) or {}).get('bloodDataDict') or {}).items()} if SO else None
        for mid, v in hp.items():
            if mid not in p:
                continue
            pv_ = p[mid][1] if b['isHidingBoss'] else p[mid][0]
            if old_hp is not None and old_hp.get(mid) != v and pv_ == old_hp.get(mid):  # PRTS still shows the old value
                stale += 1
                continue
            pv = p[mid][1] if b['isHidingBoss'] else p[mid][0]
            if pv is None:
                continue
            compared += 1
            if pv == v:
                matched += 1
            else:
                mism.append({'modeId': mid, 'unpacked': v, 'prts': pv})
        ap = sorted(appear.get(bid, []), key=lambda x: (x['modeId'], x['round']))
        used = {x['modeId'] for x in ap}
        overrides = []
        for x in ap:
            for ref in boss_levels.get(x['levelId'], []):
                if ref['id'] == g['enemyId'] and ref.get('overwritten') and ref['overwritten'].get('attributes'):
                    o = {'levelId': x['levelId'], 'attrs': ref['overwritten']['attributes']}
                    if o not in overrides:
                        overrides.append(o)
        cross = compared > 0 and matched == compared
        refs = [{'sourceId': GD, 'ref': 'activity_table act3autochess.' + VER + '.bossInfoDict.' + bid},
                {'sourceId': GD, 'ref': 'activity_table autoChessData.bossInfoDict.' + bid},
                {'sourceId': GD, 'ref': 'enemy_handbook_table.enemyData.' + g['enemyId']},
                {'sourceId': GD, 'ref': 'battleDataDict / levels/activities/act3autochess/' + (ap[0]['levelId'] if ap else '—')}]
        if compared:
            refs.append({'sourceId': 'src-prts-record', 'ref': '敌方资料·领袖（' + ('隐秘核心红色数值' if b['isHidingBoss'] else '常规数值') + '）'})
        out.append({
            'id': 'boss.' + bid, 'seasonId': SEASON_ID, 'bossId': bid, 'sortId': b['sortId'], 'name': h['name'],
            'enemyId': g['enemyId'], 'handbookEnemyId': g['handbookEnemyId'], 'enemyIndex': h['enemyIndex'],
            'weight': b['weight'], 'isHidingBoss': b['isHidingBoss'],
            'hiddenCoreOf': ('boss.' + base_of[bid]) if base_of.get(bid) else None,
            'hiddenCoreId': ('boss.' + hidden_of[bid]) if bid in hidden_of else None,
            'description': h['description'], 'abilities': h['abilities'], 'damageType': h['damageType'],
            'hp': hp,
            'hpUnusedModeIds': [m for m in hp if m not in used],
            'appearances': ap,
            'hpCheck': {'compared': compared, 'matched': matched, 'mismatches': mism, **({'prtsStale': stale} if stale else {})},
            'stats': ({**stat_block(g['enemyId']), 'levelOverrides': overrides} if stat_block(g['enemyId']) else None),
            **provenance(refs, cross),
        })
    return out


# ---------------------------------------------------------------------------------------------- enemies
def build_enemies():
    types = G['enemyTypeDatas']
    groups = prts_special_groups()
    prts_group_of_type = {t: v['name'].split('·')[-1] for t, v in types.items()}
    rnd = G['randomEnemyAttributeDict']
    reward = S['enemyRewardTypeDict']
    ents = OrderedDict()

    def ent(eid):
        if eid not in ents:
            ents[eid] = {'special': [], 'bounty': [], 'strategies': []}
        return ents[eid]

    attached_to = {}
    for k, v in S['specialEnemyInfoDict'].items():
        for e in v['attachedNormalEnemyKeys'] or []:
            attached_to.setdefault((e, v['type']), []).append({'enemyId': k, 'as': 'normal'})
        for e in v['attachedEliteEnemyKeys'] or []:
            attached_to.setdefault((e, v['type']), []).append({'enemyId': k, 'as': 'elite'})
    for t, lst in S['enemyInfoDict'].items():
        for eid in lst:
            sp = S['specialEnemyInfoDict'].get(eid)
            rec = {'type': t, 'typeName': types[t]['name'], 'role': 'main' if sp and sp['type'] == t else 'attached'}
            if sp and sp['type'] == t:
                rec.update({'randomWeight': sp['randomWeight'], 'isInFirstHalf': sp['isInFirstHalf'],
                            'attachedNormal': sp['attachedNormalEnemyKeys'] or [], 'attachedElite': sp['attachedEliteEnemyKeys'] or []})
            rec['attachedTo'] = attached_to.get((eid, t), [])
            if rec not in ent(eid)['special']:
                ent(eid)['special'].append(rec)
    for k, sp in S['specialEnemyInfoDict'].items():  # main keys not listed in enemyInfoDict (should not happen)
        if k not in ents or not any(r['type'] == sp['type'] for r in ents[k]['special']):
            ent(k)['special'].append({'type': sp['type'], 'typeName': types[sp['type']]['name'], 'role': 'main', 'randomWeight': sp['randomWeight'],
                                      'isInFirstHalf': sp['isInFirstHalf'], 'attachedNormal': sp['attachedNormalEnemyKeys'] or [], 'attachedElite': sp['attachedEliteEnemyKeys'] or [], 'attachedTo': [], 'note': '不在 enemyInfoDict 中'})
    for ev in EVENTS:
        eff = ev.get('effectId')
        if not eff:
            continue
        for variant, key in ((None, eff), ('e', eff + '_e')):
            buf = S['effectBuffInfoDataDict'].get(key)
            if not buf:
                continue
            for b in buf:
                bb = {x['key']: (x['valueStr'] if x['valueStr'] is not None else x['value']) for x in b['blackboard']}
                eid = bb.get('enemy_id')
                if isinstance(eid, str) and eid.startswith('enemy_'):
                    ent(eid)['bounty'].append({'eventId': ev['id'], 'effectId': key, 'variant': variant, 'coin': bb.get('coin'), 'buffKey': b['key']})
    # enemies a strategy brings in (“神秘顾客”: enemylist, from round 5). It sends a “_2” version; the handbook has the plain one
    for s in STRATS:
        for rows in (s.get('params') or {}).values():
            for p in rows if isinstance(rows, list) else []:
                for k in (p.get('enemylist') or '').split(',') if isinstance(p, dict) else []:
                    eid = k if handbook(k) else re.sub(r'_\d+$', '', k)
                    if k:
                        ent(eid)['strategies'].append({'strategyId': s['id'], 'round': int(p['round']) if p.get('round') else None, 'variant': eid != k})
    strat_text = {s['id']: s['effect'] for s in STRATS}
    out = []
    for eid, e in ents.items():
        h = handbook(eid)
        if not h:
            raise SystemExit('missing handbook ' + eid)
        listed = [prts_group_of_type[r['type']] for r in e['special'] if h['name'] in groups.get(prts_group_of_type[r['type']], [])]
        cross_special = bool(e['special']) and len(listed) == len(e['special'])
        ev_text = {x['id']: x['effect'] for x in EVENTS}
        base_links = [b for b in e['bounty'] if b['variant'] is None]
        # 悬赏 event text names the enemy it adds (events.json is itself cross-verified with PRTS); '_e' variants are not named
        cross_bounty = bool(base_links) and all(h['name'] in (ev_text[b['eventId']] or '') for b in base_links)
        cross_strat = all(h['name'] in (strat_text[x['strategyId']] or '') for x in e['strategies'])   # strategies.json is cross-verified with PRTS
        cross = (cross_special or not e['special']) and (cross_bounty or not e['bounty']) and cross_strat
        ra = rnd.get(eid)
        st = stat_block(eid)
        ov = OVR.get(eid)
        refs = [{'sourceId': GD, 'ref': 'enemy_handbook_table.enemyData.' + eid}]
        if e['special']:
            refs.append({'sourceId': GD, 'ref': 'act3autochess.' + VER + '.enemyInfoDict / specialEnemyInfoDict'})
        if e['bounty']:
            refs.append({'sourceId': GD, 'ref': 'effectBuffInfoDataDict.' + ','.join(sorted({b['effectId'] for b in e['bounty']}))})
        if listed:
            refs.append({'sourceId': 'src-prts-record', 'ref': '敌方资料·战术特训敌人（' + '、'.join(listed) + '）'})
        for x in e['strategies']:
            refs.append({'sourceId': GD, 'ref': 'bandDataListDict.' + x['strategyId'][len('strat.'):]})
        if e['bounty'] and cross_bounty:
            refs.append({'sourceId': 'src-prts-record', 'ref': '机变阶段·敌人轮选'})
        out.append({
            'id': 'enemy.' + eid, 'seasonId': SEASON_ID, 'enemyId': eid, 'name': h['name'], 'enemyIndex': h['enemyIndex'], 'enemyLevel': h['enemyLevel'],
            'description': h['description'], 'abilities': h['abilities'], 'damageType': h['damageType'],
            'categories': [c for c, ok in (('special', e['special']), ('bounty', e['bounty']), ('strategy', e['strategies'])) if ok],
            'special': e['special'], 'bounty': e['bounty'], 'strategies': e['strategies'],
            'rewardType': reward.get(eid),
            'randomAttr': ({k: ra[k] for k in ('level', 'isFlyEnemy', 'enemyBattleEffectivenessFactor', 'extraEnemyKeyList', 'extraEnemyIdentifier')} if ra else None),
            'stats': ({**st, 'autochessOverride': (ov['overwritten'] or {}).get('attributes') if ov else None} if st else None),
            'prtsListedIn': listed,
            **provenance(refs, cross),
        })
    out.sort(key=lambda x: (0 if 'special' in x['categories'] else 1, min([list(types).index(r['type']) for r in x['special']] or [99]), x['enemyId']))
    return out


def type_groups():
    return [{'type': t, 'name': v['name'], 'description': v['description'], 'sortId': v['sortId'], 'involveRandom': v['involveRandom'],
             'random': S['specialEnemyRandomTypeDict'].get(t)} for t, v in G['enemyTypeDatas'].items()]


# ---------------------------------------------------------------------------------------------- maps
KIND = {'tile_achand': 'bench', 'tile_acbag': 'equip', 'tile_start': 'spawn', 'tile_end': 'goal', 'tile_telin': 'tele_in', 'tile_telout': 'tele_out',
        'tile_forbidden': 'blocked', 'tile_acempty': 'void', 'tile_floor': 'floor', 'tile_road': 'road', 'tile_fence_bound': 'fence', 'tile_wall': 'wall'}
SPECIAL_TERRAIN = {'tile_infection', 'tile_mire', 'tile_speedup', 'tile_duel_grassland'}
DEPLOY = {'ALL': 'any', 'MELEE': 'melee', 'RANGED': 'ranged', 'NONE': 'none'}
CHARS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789'


def field(path, idx, terrain_name):
    L = jload(path)
    md = L['mapData']
    H, W = len(md['map']), len(md['map'][0])
    sig_ch, palette = {}, []
    grid = []
    for row in md['map']:
        s = ''
        for ti in row:
            t = md['tiles'][ti]
            sig = json.dumps([t['tileKey'], t['buildableType'], t['heightType'], t['passableMask'], t['blackboard']], sort_keys=True)
            if sig not in sig_ch:
                ch = CHARS[len(palette)]
                sig_ch[sig] = ch
                kind = 'terrain' if t['tileKey'] in SPECIAL_TERRAIN else KIND.get(t['tileKey'], 'other')
                palette.append({'ch': ch, 'tileKey': t['tileKey'], 'kind': kind, 'deploy': DEPLOY.get(t['buildableType'], 'none'),
                                'buildableType': t['buildableType'], 'heightType': t['heightType'], 'passableMask': t['passableMask'],
                                'blackboard': {x['key']: x['value'] if x['valueStr'] is None else x['valueStr'] for x in (t['blackboard'] or [])} or None,
                                'terrainName': terrain_name if t['tileKey'] in SPECIAL_TERRAIN else None})
            s += sig_ch[sig]
        grid.append(s)
    pal = {p['ch']: p for p in palette}
    cells = lambda kind: [[r, c] for r in range(H) for c in range(W) if pal[grid[r][c]]['kind'] == kind]

    def segments(kind):
        segs = []
        for r in range(H):
            c = 0
            while c < W:
                if pal[grid[r][c]]['kind'] == kind:
                    c0 = c
                    while c < W and pal[grid[r][c]]['kind'] == kind:
                        c += 1
                    segs.append({'r': r, 'c0': c0, 'c1': c - 1, 'size': c - c0})
                else:
                    c += 1
        return segs
    disp = lambda p: {'r': H - 1 - p['row'], 'c': p['col']}
    routes = [{'motionMode': x['motionMode'], 'start': disp(x['startPosition']), 'end': disp(x['endPosition']),
               'checkpoints': [disp(cp['position']) for cp in (x.get('checkpoints') or []) if cp.get('position')]} for x in L['routes']]
    for rt in routes:  # orientation self-check
        st, en = pal[grid[rt['start']['r']][rt['start']['c']]]['kind'], pal[grid[rt['end']['r']][rt['end']['c']]]['kind']
        assert st in ('spawn', 'tele_out') and en == 'goal', (path, rt, st, en)
    units = [{'key': t['key'], 'name': (UNITS.get(t['key']) or {}).get('name'), **disp(t['position']), 'direction': t['direction'], 'hidden': t['hidden']}
             for t in L['tokenInsts']]
    deploy_counts = {}
    for r in range(H):
        for c in range(W):
            p = pal[grid[r][c]]
            if p['kind'] not in ('bench', 'equip') and p['deploy'] != 'none':
                k = p['deploy'] + ':' + p['heightType']
                deploy_counts[k] = deploy_counts.get(k, 0) + 1
    name = os.path.basename(path)[:-5]
    return {
        'index': idx, 'levelId': name, 'width': W, 'height': H, 'palette': palette, 'grid': grid,
        'spawns': cells('spawn'), 'goals': cells('goal'), 'teleIn': cells('tele_in'), 'teleOut': cells('tele_out'),
        'benchSegments': segments('bench'), 'equipSegments': segments('equip'),
        'deployCounts': deploy_counts, 'units': units, 'routes': routes,
        'options': {k: L['options'].get(k) for k in ('characterLimit', 'maxLifePoint', 'initialCost', 'maxCost')},
        'playerSideMasks': sorted({t['playerSideMask'] for t in L['mapData']['tiles']}),
    }


def build_maps():
    prts = prts_battlefields()
    comps = jload(RAW, 'gamedata', 'levels', '_composites.json')['levels']
    stages = S['stageDatasDict']
    by_mode_weight = {}
    for st in stages.values():
        for m in st['mode']:
            by_mode_weight[m] = by_mode_weight.get(m, 0) + st['weight']
    out = []
    for sid in sorted(stages):
        st = stages[sid]
        num = re.search(r'm(\d+)$', sid).group(1)
        code = '#' + num
        p = prts.get(code)
        files = sorted(glob.glob(os.path.join(RAW, 'gamedata', 'levels', 'level_' + sid + '_sub_*.json')))
        keys = set()
        for f in files:
            keys |= {t['tileKey'] for t in jload(f)['mapData']['tiles']}
        sp = sorted(keys & SPECIAL_TERRAIN)
        tname = p['terrain'][0]['name'] if p and len(p['terrain']) == 1 and len(sp) == 1 else None
        fields = [field(f, i + 1, tname) for i, f in enumerate(files)]
        comp = comps['level_' + sid]
        C = comp['rows']
        placements = []
        for fd, f in zip(fields, files):
            g = [[jload(f)['mapData']['tiles'][i]['tileKey'] for i in row] for row in jload(f)['mapData']['map']]
            h, w = len(g), len(g[0])
            for y in range(len(C) - h + 1):
                for x in range(len(C[0]) - w + 1):
                    if all(C[y + a][x + b] == g[a][b] for a in range(h) for b in range(w)):
                        placements.append({'field': fd['index'], 'r': y, 'c': x})
        modes = [mode_id(m) for m in st['mode']]
        prts_modes = prts_mode_set(p['modeText']) if p else set()
        cross = bool(p) and prts_modes == set(modes) and p['fieldTabs'] == len(fields)
        refs = [{'sourceId': GD, 'ref': 'act3autochess.' + VER + '.stageDatasDict.' + sid},
                {'sourceId': GD, 'ref': 'levels/activities/act3autochess/level_' + sid + '/*_sub_*.json'}]
        if p:
            refs.append({'sourceId': 'src-prts-battlefield', 'ref': code})
        out.append({
            'id': 'map.' + sid, 'seasonId': SEASON_ID, 'stageId': sid, 'code': code, 'name': '战场' + num,
            'modeIds': modes, 'weight': st['weight'],
            'weightShare': {m: round(st['weight'] / by_mode_weight[m[5:]], 4) for m in modes},
            'prts': ({'modeText': p['modeText'], 'devices': p['devices'], 'deviceNotes': p['deviceNotes'], 'terrain': p['terrain'], 'fieldTabs': p['fieldTabs'],
                      'modesMatch': prts_modes == set(modes)} if p else None),
            'specialTerrain': [{'tileKey': k, 'name': tname} for k in sp],
            'fields': fields,
            'composite': {'levelId': 'level_' + sid, 'width': comp['width'], 'height': comp['height'], 'placements': placements},
            **provenance(refs, cross),
        })
    return out


def main():
    bosses = build_bosses()
    enemies = build_enemies()
    maps = build_maps()
    jdump(bosses, os.path.join(OUT, 'bosses.json'))
    jdump({'types': type_groups(), 'enemies': enemies}, os.path.join(OUT, 'enemies.json'))
    jdump(maps, os.path.join(OUT, 'maps.json'))
    bx = sum(1 for b in bosses if b['crossVerified'])
    ex = sum(1 for e in enemies if e['crossVerified'])
    mx = sum(1 for m in maps if m['crossVerified'])
    print(f'bosses {len(bosses)} (cross {bx}), enemies {len(enemies)} (cross {ex}), maps {len(maps)} (cross {mx})')


if __name__ == '__main__':
    main()