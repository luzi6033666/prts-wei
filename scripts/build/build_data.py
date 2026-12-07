#!/usr/bin/env python3
"""Build the Protocol Lab database from pinned raw sources.

raw/gamedata (unpacked client data, Kengxxiao) + raw/parsed (PRTS) + /tmp/agd tables
  -> data/seasons/<seasonId>/*.json, data/index.json, data/sources.json

Every entity carries sources[], confidence, crossVerified, verifiedAt. Nothing is hand-typed here except
season metadata taken from the P0 research reports (docs/research/version-report.md).
Usage: python3 scripts/build/build_data.py
"""
import json, os, re, sys, datetime
sys.path.insert(0, os.path.dirname(__file__))
from traits import parse_trait
from prts_state import section_fresh, numbers_agree
import versions

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
RAW = os.path.join(ROOT, 'raw')
OUT = os.path.join(ROOT, 'data')
CACHE = os.environ.get('AGD_CACHE', '/tmp/agd')
def _accessed_date(gamedata='autochess_current.json'):
    """Verification date = when the season's pinned raw sources were fetched (raw/gamedata/<file>._meta.accessed), not the
    build date; each season keeps its own, so re-pinning the current season leaves the older seasons untouched."""
    try:
        m = json.load(open(os.path.join(RAW, 'gamedata', gamedata), encoding='utf-8'))['_meta']['accessed']
        return m[:10]
    except Exception:
        return '2026-11-12'


VERIFIED_AT = _accessed_date()

PROF = {'PIONEER': '先锋', 'WARRIOR': '近卫', 'TANK': '重装', 'SNIPER': '狙击', 'CASTER': '术师',
        'MEDIC': '医疗', 'SUPPORT': '辅助', 'SPECIAL': '特种', 'TOKEN': '召唤物', 'TRAP': '装置'}


def jload(p):
    with open(p, encoding='utf-8') as f:
        return json.load(f)


def jdump(obj, p):
    os.makedirs(os.path.dirname(p), exist_ok=True)
    with open(p, 'w', encoding='utf-8') as f:
        json.dump(obj, f, ensure_ascii=False, indent=1)


def fmt_num(v):
    """1.0 -> '1', 0.25 -> '0.25' (numbers filled into game text)"""
    return str(int(v)) if isinstance(v, (int, float)) and float(v).is_integer() else str(v)


def strip(s):
    if s is None:
        return None
    s = s.replace('\\n', '\n')
    s = re.sub(r'<@[^>]*>|</>|<\$[^>]*>', '', s)
    return s.strip()


def fmt_skill(desc, bb):
    """Substitute {key:0%} placeholders in a skill description with blackboard values."""
    vals = {x['key'].lower(): x['value'] for x in bb}
    def rep(m):
        neg, key, f = m.group(1), m.group(2).lower(), m.group(3) or ''
        if key not in vals:
            return m.group(0)
        v = vals[key] * (-1 if neg else 1)
        if f.endswith('%'):
            dec = len(f.split('.')[1]) - 1 if '.' in f else 0
            return f'{v * 100:.{dec}f}%'
        return ('%g' % v)
    return strip(re.sub(r'\{(-)?([^{}:]+)(?::([^{}]*))?\}', rep, desc or ''))


def find_container(d, key):
    if isinstance(d, dict):
        if key in d:
            return d
        for v in d.values():
            r = find_container(v, key)
            if r is not None:
                return r
    return None


def src(sid, ref=None):
    return {'sourceId': sid, 'ref': ref} if ref else {'sourceId': sid}


# ---------------------------------------------------------------- season definitions
SEASONS = [
    {
        'id': 'regulation-s1', 'name': '卫戍协议·规程', 'subtitle': 'STRONGHOLD PROTOCOL: REGULATION',
        'sequence': 'Ⅰ', 'phase': 'open', 'isCurrent': True, 'server': 'CN',
        # 'auto': the version block in force, the block before it (what PRTS may still describe), client / data
        # version and the date of the latest in-season update all come from the pinned game data (resolve_version);
        # notes on an update (official announcement, maintenance hours) live in data/version-notes.json
        'actId': 'act3autochess', 'versionId': 'auto',
        'gamedata': 'autochess_current.json', 'prts': 'guicheng_record.json',
        'gdSource': 'src-gd-kengxxiao', 'prtsSource': 'src-prts-record', 'prtsPages': True,
        'dataVersion': None, 'clientVersion': None,
        'dates': {
            'plannedOpen': {'value': '2026-11-08T16:00:00+08:00', 'confidence': 'A', 'sources': ['src-official-0787']},
            'actualOpen': {'value': '2026-11-08T17:45:00+08:00', 'confidence': 'B', 'note': '服务器延迟开启；时刻取自官网维护结束公告的列表时间，正文无具体时刻', 'sources': ['src-official-0786', 'src-official-5197']},
            'seasonEnd': {'value': '2027-11-07T03:59:00+08:00', 'confidence': 'C', 'note': '只见于 PRTS 活动信息模板，官方没公布；游戏数据里的结束时间是 2099 年，只是常驻活动的占位值', 'sources': ['src-prts-main']},
            'contentUpdate': {'value': None, 'confidence': None, 'note': '官方称开放期内将进行一次内容更新，日期未公布', 'sources': ['src-official-0787']},
            'revisionPeriod': {'value': None, 'confidence': None, 'note': '未公布', 'sources': []},
            'terminationPeriod': {'value': None, 'confidence': None, 'note': '未公布', 'sources': []},
        },
    },
    {
        'id': 'alliance-2', 'name': '卫戍协议：盟约（下半）', 'subtitle': 'STRONGHOLD PROTOCOL: ALLIANCE',
        'sequence': None, 'phase': 'ended', 'isCurrent': False, 'server': 'CN',
        'actId': 'act2autochess', 'versionId': None,
        'gamedata': 'autochess_mengyue_act2autochess.json', 'prts': 'mengyue2_record.json',
        'gdSource': 'src-gd-kengxxiao-prev', 'prtsSource': 'src-prts-mengyue2',
        'dataVersion': '26-10-22-14-02-11', 'clientVersion': '2.7.81',
        'dates': {
            'plannedOpen': {'value': '2026-03-14T16:00:00+08:00', 'confidence': 'B', 'sources': ['src-gd-kengxxiao-prev']},
            'seasonEnd': {'value': '2026-04-25T03:59:00+08:00', 'confidence': 'B', 'sources': ['src-gd-kengxxiao-prev']},
        },
        'note': '历史版本：仅供对比，数据为 2026-10-24 解包最终快照（赛季中途有棋子增补，不反映逐版本变化）',
    },
    {
        'id': 'alliance-1', 'name': '卫戍协议：盟约（上半）', 'subtitle': 'STRONGHOLD PROTOCOL: ALLIANCE',
        'sequence': None, 'phase': 'ended', 'isCurrent': False, 'server': 'CN',
        'actId': 'act1autochess', 'versionId': None,
        'gamedata': 'autochess_mengyue_act1autochess.json', 'prts': 'mengyue_record.json',
        'gdSource': 'src-gd-kengxxiao-prev', 'prtsSource': 'src-prts-mengyue',
        'dataVersion': '26-10-22-14-02-11', 'clientVersion': '2.7.81',
        'dates': {
            'plannedOpen': {'value': '2025-11-14T16:00:00+08:00', 'confidence': 'B', 'sources': ['src-gd-kengxxiao-prev']},
            'seasonEnd': {'value': '2025-12-12T03:59:00+08:00', 'confidence': 'B', 'sources': ['src-gd-kengxxiao-prev']},
        },
        'note': '历史版本：仅供对比',
    },
]

_ET = os.path.join(RAW, 'gamedata', 'equip_talent_subset.json')  # equipment talents (raw/gamedata/_tools/make_equip_talent_subset.py)
EQ_TALENTS = jload(_ET)['talents'] if os.path.exists(_ET) else {}
ISO_RE = re.compile(r'“([^”]+)”(系列装备)?→【([^】]+)】盟约')

_SUB = os.path.join(RAW, 'gamedata', 'tables_subset.json')
if os.path.exists(_SUB):  # pinned subset committed with the repo (see _meta inside)
    _t = jload(_SUB)
    ct, st, ue = _t['character_table'], _t['skill_table'], _t['uniequip_table']
    RANGES = _t.get('range_table', {})
    PATCH = _t.get('char_patch_table', {})
else:  # full tables downloaded by scripts/extract_autochess.py into AGD_CACHE
    _c = jload(os.path.join(RAW, 'gamedata', 'autochess_current.json'))['_meta']['commit'][:10]   # the pinned commit
    ct = jload(os.path.join(CACHE, _c + '_character_table.json'))
    st = jload(os.path.join(CACHE, _c + '_skill_table.json'))
    ue = jload(os.path.join(CACHE, _c + '_uniequip_table.json'))['equipDict']
    RANGES = jload(os.path.join(CACHE, _c + '_range_table.json'))
    PATCH = jload(os.path.join(CACHE, _c + '_char_patch_table.json'))['patchChars']


def char_info(char_id, tmpl_id):
    c = ct.get(char_id) or {}
    if tmpl_id and tmpl_id != char_id and tmpl_id in PATCH:  # alternate form (e.g. 阿米娅(医疗)) lives in char_patch_table
        return {**c, **PATCH[tmpl_id]}
    if tmpl_id and c.get('charTemplate', {}).get(tmpl_id):
        t = c['charTemplate'][tmpl_id]
        return {**c, 'skills': t.get('skills', c.get('skills')), 'name': t.get('name', c.get('name')),
                'profession': t.get('profession', c.get('profession'))}
    return c


def skill_info(c, idx, level):
    skills = c.get('skills') or []
    if idx is None or idx < 0 or idx >= len(skills):
        return None
    sid = skills[idx]['skillId']
    s = st.get(sid)
    if not s:
        return {'skillId': sid, 'name': None}
    lv = s['levels'][min(level, len(s['levels'])) - 1]
    sp = lv.get('spData') or {}
    return {'skillId': sid, 'index': idx, 'name': lv.get('name'), 'level': level,
            'description': fmt_skill(lv.get('description'), lv.get('blackboard') or []),
            'skillType': lv.get('skillType'), 'durationType': lv.get('durationType'), 'duration': lv.get('duration'),
            'spType': sp.get('spType'), 'spCost': sp.get('spCost'), 'initSp': sp.get('initSp'),
            'maxChargeTime': sp.get('maxChargeTime')}


PHASE_NUM = {'PHASE_0': 0, 'PHASE_1': 1, 'PHASE_2': 2}


def resolve_version(S, gd_all):
    """Fill in a season defined with versionId 'auto' from its game data (scripts/build/versions.py): the block in force,
    the block before it, every block that has started (season.json versions[], used to tell which guides predate an
    update), client / data version from the upstream commit message, and dates.balanceUpdate = the start of the block
    in force when it is not the first one. data/version-notes.json adds what the game data does not say."""
    if S.get('versionId') != 'auto':
        return S
    cur, prev = versions.current(gd_all), versions.previous(gd_all)
    client, data = versions.client_versions(gd_all)
    if not client or not data:
        raise SystemExit(f"{S['id']}: the pinned game data does not record its client / data version (_meta.commit_message)")
    notes = (jload(os.path.join(OUT, 'version-notes.json')) if os.path.exists(os.path.join(OUT, 'version-notes.json')) else {}).get(S['id'], {})
    vs = [{**v, **{k: notes[v['id']][k] for k in ('note', 'sources') if k in notes.get(v['id'], {})}} for v in versions.season_versions(gd_all)]
    dates = dict(S['dates'])
    if prev:
        n = notes.get(cur['id'], {})
        dates['balanceUpdate'] = {'value': cur['from'], 'confidence': 'A' if n.get('sources') else 'B',
                                  'note': n.get('note') or f"游戏数据里的版本块 {cur['id']} 从这时起生效",
                                  'sources': n.get('sources') or [S['gdSource']]}
    up = versions.upcoming(gd_all)
    return {**S, 'versionId': cur['id'], 'prtsVersion': prev['id'] if prev else None, 'clientVersion': client, 'dataVersion': data,
            'versions': vs, 'dates': dates, **({'upcoming': [{'id': b['id'], 'from': b['from']} for b in up]} if up else {})}


def build_season(S):
    gd_all = jload(os.path.join(RAW, 'gamedata', S['gamedata']))
    S = resolve_version(S, gd_all)
    G = gd_all.get('global')
    if isinstance(G, str):  # act1 file points to the shared global block saved with act2
        G = jload(os.path.join(RAW, 'gamedata', 'autochess_mengyue_act2autochess.json'))['global']
    V = gd_all['season'][S['versionId']] if S['versionId'] else gd_all['season']
    P = jload(os.path.join(RAW, 'parsed', S['prts']))
    sid = S['id']
    GD, PR = S['gdSource'], S['prtsSource']

    def prts(section):
        """cite the PRTS record; when it is fetched page by page (raw/prts_pages.json, S['prtsPages']), name the sub-page,
        so an entity page can show that page's own revision"""
        return src(PR, section if S.get('prtsPages') else None)
    issues = []
    # S['prtsVersion']: the PRTS parse still describes that older version block of the same file. For a bond, equipment
    # or event whose game text or numbers changed between the two blocks, PRTS's text is out of date: show the game's
    # own text and mark it (prtsStale).
    VO = gd_all['season'][S['prtsVersion']] if S.get('prtsVersion') and S['prtsVersion'] != S['versionId'] else None
    def _bb(effects, eid):
        out = {}
        for e in (effects.get(eid) or []):
            for x in e.get('blackboard', []):
                out[x['key']] = x['value'] if x.get('valueStr') is None else x['valueStr']
        return out

    gbond = G.get('bondInfoDict', {})
    eff_desc = V.get('effectDescParamDataDict', {})
    ebuf = V.get('effectBuffInfoDataDict', {})
    einfo = V.get('effectInfoDataDict', {})

    # ---------- operators (chess) ----------
    shop = V['charShopChessDatas']
    chess = V['charChessDataDict']
    gar = V.get('garrisonDataDict', {})
    tier_status = {}
    for lvl, rows in (V.get('shopCharChessInfoData') or {}).items():
        for r in rows:
            tier_status[(int(lvl), r['isGolden'])] = r
    prts_ops = {o['name']: o for o in P['operators']}
    chess_to_op = {}
    ops = {}
    for cid, sh in shop.items():
        if sh['chessType'] == 'DIY' or not sh.get('charId'):
            continue
        char_id, tmpl = sh['charId'], sh.get('tmplId')
        opid = 'op.' + (tmpl or char_id)
        a = chess.get(cid, {})
        b = chess.get(sh.get('goldenChessId') or '', {})
        chess_to_op[cid] = opid
        if sh.get('goldenChessId'):
            chess_to_op[sh['goldenChessId']] = opid
        if opid in ops:
            continue
        c = char_info(char_id, tmpl)
        name = c.get('name')

        def trait_text(x):
            if x.get('desc'):
                return strip(x['desc'])
            return strip('\n'.join(gar[g]['garrisonDesc'] for g in (x.get('garrisonIds') or []) if g in gar)) or None
        ta, tb = trait_text(a), trait_text(b)
        gtype = None
        if a.get('garrisonIds'):
            gtype = gar.get(a['garrisonIds'][0], {}).get('eventTypeDesc')
        lvl = sh['chessLevel']
        stat_a = a.get('status') or {}
        stat_b = b.get('status') or {}
        def status(x):
            return {'elite': PHASE_NUM.get(x.get('evolvePhase')), 'level': x.get('charLevel'),
                    'skillLevel': x.get('skillLevel'), 'moduleLevel': x.get('equipLevel')} if x else None
        def price(golden):
            r = tier_status.get((lvl, golden))
            if not r:
                return None
            p = {'buy': r['purchasePrice'], 'sell': r['chessSoldPrice']}
            t = (tb if golden else ta) or ''
            m = re.search(r'^购买价格为(\d+)', t)
            if m: p['buy'] = int(m.group(1)); p['note'] = '特质：' + t.strip()
            m = re.search(r'^售出价格为(\d+)', t)
            if m: p['sell'] = int(m.group(1)); p['note'] = '特质：' + t.strip()
            if '自身售出价格+' in t: p['note'] = '特质：售出价格随回合增长（' + t.strip() + '）'
            return p
        dsi = sh.get('defaultSkillIndex')
        uni = sh.get('defaultUniEquipId')
        p = prts_ops.get(name)
        bonds = ['bond.' + x for x in (a.get('bondIds') or [])]
        cross = bool(p) and p['tier_from_table'] == lvl and sorted(p['bonds']) == sorted(gbond.get(x[5:], {}).get('name') or V['bondInfoDict'].get(x[5:], {}).get('name') for x in bonds)
        if not p:
            issues.append(f'operator {name} not in PRTS')
        ops[opid] = {
            'id': opid, 'seasonId': sid, 'name': name, 'charId': char_id, 'templateId': tmpl,
            'appellation': c.get('appellation'),
            'profession': c.get('profession'), 'professionName': PROF.get(c.get('profession')),
            'subProfessionId': c.get('subProfessionId'), 'position': c.get('position'),
            'rarity': int(c['rarity'].split('_')[1]) if c.get('rarity') else None,
            'tier': lvl, 'chessType': sh['chessType'], 'isSpecial': bool(sh.get('isHidden')),
            'bondIds': bonds,
            'trait': {
                'type': gtype,
                'base': ta, 'elite': tb if tb else ta, 'eliteSameAsBase': (tb or ta) == ta,
                'components': {'base': parse_trait(ta), 'elite': parse_trait(tb or ta)},
            },
            'states': {
                'base': {**(status(stat_a) or {}), 'price': price(False), 'equipSlots': a.get('equipSlotNum')},
                'elite': {**(status(stat_b) or {}), 'price': price(True), 'equipSlots': b.get('equipSlotNum'),
                          'upgradeFrom': a.get('upgradeNum')},
            },
            'gameSkill': {
                'base': skill_info(c, dsi, stat_a.get('skillLevel') or 1) if dsi is not None else None,
                'elite': skill_info(c, dsi, stat_b.get('skillLevel') or 1) if dsi is not None else None,
                'module': ({'id': uni, 'name': ue.get(uni, {}).get('uniEquipName')} if uni else None),
                'note': '干员原本技能（默认携带技能，按该阶级养成状态的技能等级）；与卫戍协议特质、盟约效果相互独立',
            },
            'prototype': (p or {}).get('extra_params', {}).get('原型'),
            'rangeIds': {k: ((c.get('phases') or [{}] * 3)[min(v, len(c.get('phases') or [1]) - 1)] or {}).get('rangeId') if v is not None and c.get('phases') else None
                         for k, v in (('base', PHASE_NUM.get(stat_a.get('evolvePhase'))), ('elite', PHASE_NUM.get(stat_b.get('evolvePhase'))))},
            'sources': [src(GD, f"charShopChessDatas.{cid}"), src('src-gd-kengxxiao', 'character_table/skill_table'), *( [prts('干员数据库')] if p else [])],
            'crossVerified': cross, 'confidence': 'B' if cross else 'C', 'verifiedAt': VERIFIED_AT,
        }
        if p and p.get('trait_base') and strip(p['trait_base']).replace(' ', '') != (ta or '').replace(' ', '').replace('\n', ''):
            if re.sub(r'\s', '', p['trait_base']) != re.sub(r'\s', '', ta or ''):
                issues.append(f'trait text differs PRTS vs gamedata: {name}')

    # ---------- bonds ----------
    prts_bonds = {b['name']: b for b in P['bonds']}
    bonds = {}
    for bid, b in V['bondInfoDict'].items():
        gb = gbond.get(bid, {})
        p = prts_bonds.get(b['name'])
        eid = b.get('effectId')
        params = []
        bb = {}
        for e in ebuf.get(eid, []) or []:
            for x in e.get('blackboard', []):
                bb[x['key']] = x['value'] if x.get('valueStr') is None else x['valueStr']
        dp = eff_desc.get(eid) or {}
        for d in dp.get('descParamInfos', []):
            def look(k):
                if k is None: return None
                if k in bb: return bb[k]
                tail = k.split('.')[-1]
                for kk, vv in bb.items():
                    if kk.endswith(tail): return vv
                return None
            params.append({'baseKey': d['descParamBase'], 'perStackKey': d['descParamPerStack'],
                           'base': look(d['descParamBase']), 'perStack': look(d['descParamPerStack']),
                           'max': d.get('descParamMax') or None})
        text = (p or {}).get('effect')
        # numeric cross-check: PRTS formula numbers vs blackboard
        def formula_check(t):
            if not (t and params):
                return None
            nums = set(re.findall(r'\((\d+(?:\.\d+)?)\+(\d+(?:\.\d+)?)×层数\)', t))
            exp = set()
            for pr in params:
                if isinstance(pr['base'], (int, float)) and isinstance(pr['perStack'], (int, float)):
                    exp.add((pr['base'], pr['perStack']))
            ok = 0
            for a_, b_ in nums:
                a_, b_ = float(a_), float(b_)
                if any((abs(x * 100 - a_) < 1e-6 and abs(y * 100 - b_) < 1e-6) or (abs(x - a_) < 1e-6 and abs(y - b_) < 1e-6) for x, y in exp):
                    ok += 1
            return {'formulas': len(nums), 'matched': ok}
        check = formula_check(text)
        # changed by the latest update: PRTS's text only if its section was edited since and its numbers agree
        ob = (VO['bondInfoDict'].get(bid) or {}) if VO else {}
        changed = bool(VO) and (not ob or ob.get('desc') != b.get('desc') or _bb(VO['effectBuffInfoDataDict'], ob.get('effectId')) != bb)
        caught_up = section_fresh('盟约报告') and numbers_agree(b.get('desc'), text) and (not check or check['matched'] == check['formulas'])
        stale = changed and not caught_up
        if stale and text:
            text, check = None, None
            issues.append(f'bond {b["name"]}: changed in the latest update and PRTS has not caught up; game text used')
        elif check and check['matched'] < check['formulas']:
            issues.append(f'bond {b["name"]}: PRTS formula numbers not all matched blackboard ({check["matched"]}/{check["formulas"]})')
        milestones = []
        for m in re.finditer(r'<(在场(\d+)名[^>]*|每叠加(\d+)层|达到(\d+)层)>', text or strip(b.get('desc')) or ''):
            if m.group(2): milestones.append({'type': 'people', 'value': int(m.group(2)), 'label': m.group(1)})
            elif m.group(3): milestones.append({'type': 'every_layers', 'value': int(m.group(3)), 'label': m.group(1)})
            else: milestones.append({'type': 'reach_layers', 'value': int(m.group(4)), 'label': m.group(1)})
        members = sorted({chess_to_op[c] for c in (b.get('chessIdList') or []) if c in chess_to_op})
        cross = bool(p) and str(p['activation_count']) == str(b['activeCount']) and sorted(ops[m]['name'] for m in members) == sorted(x['name'] for x in p['members'])
        kind = 'core' if gb.get('bondType') == 'SEASON' or gb.get('isPower') else 'additional'
        bonds['bond.' + bid] = {
            'id': 'bond.' + bid, 'seasonId': sid, 'name': b['name'], 'kind': kind, 'iconId': b.get('iconId'),
            'powerIds': gb.get('powerIdList'),
            'activation': {'count': b['activeCount'], 'condition': b.get('activeCondition'),
                           'phaseCounts': dp.get('bondPhaseCountList') or [], 'activeType': b.get('activeType'),
                           'activeInDeck': b.get('isActiveInDeck'), 'noStack': b.get('noStack')},
            'effect': {'text': text, 'textGame': strip(b.get('desc')), 'effectId': eid, 'params': params,
                       'blackboard': bb, 'milestones': milestones, 'formulaCheck': check, **({'prtsStale': True} if stale else {})},
            'memberIds': members,
            'sources': [src(GD, f'bondInfoDict.{bid}'), *([prts('盟约报告')] if p else [])],
            'crossVerified': cross, 'confidence': 'B' if cross else 'C', 'verifiedAt': VERIFIED_AT,
        }
    bond_by_name = {b['name']: k for k, b in bonds.items()}

    # resolve trait bond names -> ids (operators now; strategies/equipment after they are built)
    def resolve(comps, owner):
            for comp in comps:
                names = comp.get('target', {}).get('bonds') if comp.get('target') else comp.get('bonds')
                if names is None:
                    continue
                ids = []
                for n in names:
                    if n in bond_by_name: ids.append(bond_by_name[n])
                    else: issues.append(f'{owner}: component references unknown bond {n}')
                if comp.get('target'): comp['target']['bondIds'] = ids
                else: comp['bondIds'] = ids
                comp.pop('bonds', None)
                if comp.get('target'): comp['target'].pop('bonds', None)
    for o in ops.values():
        resolve(o['trait']['components']['base'], o['name']); resolve(o['trait']['components']['elite'], o['name'])

    # ---------- strategies ----------
    eff_to_bond = {v.get('effectId'): 'bond.' + k for k, v in V['bondInfoDict'].items()}
    def bb_of(eid):
        out = {}
        for e in ebuf.get(eid, []) or []:
            for x in e.get('blackboard', []):
                out[x['key']] = x['value'] if x.get('valueStr') is None else x['valueStr']
        return out
    def replacements(eid):
        res = []
        for e in ebuf.get(eid, []) or []:
            if e.get('key') != 'auto_chess_effect_replace':
                continue
            for x in e.get('blackboard', []):
                frm, to = x['key'], x.get('valueStr')
                bond_id = eff_to_bond.get(frm)
                res.append({'bondId': bond_id, 'fromEffectId': frm, 'toEffectId': to,
                            'params': bb_of(to), 'paramsAvailable': bool(ebuf.get(to))})
        return res
    gband = G.get('bandDataDict', {})
    skinfo = V.get('skillInfoDataDict', {})
    prts_str = {s['name']: s for s in P['strategies']}
    strategies = {}
    modes = V.get('modeDataDict', {})
    for bid, b in V['bandDataListDict'].items():
        eff = einfo.get(b['effectId'], {})
        name = eff.get('effectName')
        desc = strip(b.get('bandDesc'))
        desc_body = re.sub(r'^【[^】]*】\s*', '', desc or '')
        sk = skinfo.get(b['effectId'])
        p = prts_str.get(name)
        rel = [('bond.' + x) for x in (b.get('relateBondList') or [])]
        mentioned = sorted({bond_by_name[n] for n in re.findall(r'【([^】]+)】', desc_body) if n in bond_by_name})
        bbs = {}
        for e in ebuf.get(b['effectId'], []) or []:
            bbs.setdefault(e['key'], []).append({x['key']: (x['value'] if x.get('valueStr') is None else x['valueStr']) for x in e.get('blackboard', [])})
        cross = bool(p) and re.sub(r'\s', '', p['effect'] or '') == re.sub(r'\s', '', desc_body) and str(p['hp']) == str(b['totalHp'])
        strategies['strat.' + bid] = {
            'id': 'strat.' + bid, 'seasonId': sid, 'name': name, 'initiator': gband.get(bid, {}).get('bandName') or (p or {}).get('initiator'),
            'bandType': b.get('bandType'), 'initialHp': b.get('totalHp'),
            'effect': desc_body,
            'skill': ({'type': sk['skillType'], 'cost': sk['skillCost'], 'availType': sk['skillAvailType'],
                       'availCount': sk['skillAvailCount'], 'targetType': sk.get('targetType'),
                       'targetFilter': sk.get('targetFilterType'), 'targetTip': strip(sk.get('targetTip'))} if sk else None),
            'params': bbs,
            'relatedBondIds': sorted(set(rel) | set(mentioned)), 'declaredBondIds': rel,
            'inactiveModeIds': ['mode.' + m for m in (b.get('inactiveModeIdList') or [])],
            'components': parse_trait(desc_body),
            'bondEffectReplacements': replacements(b['effectId']),
            'unlock': (lambda u: u if u and re.search(r'[\u4e00-\u9fff]', u) else None)(strip(gband.get(bid, {}).get('unlockDesc'))) or ((p or {}).get('unlock') or None),
            'sources': [src(GD, f'bandDataListDict.{bid}'), *([prts('策略报告')] if p else [])],
            'crossVerified': cross, 'confidence': 'B' if cross else 'C', 'verifiedAt': VERIFIED_AT,
        }

    # ---------- equipment ----------
    tshop = V.get('trapShopChessDatas', {})
    tchess = V.get('trapChessDataDict', {})
    prts_eq = {e['name']: e for e in P['equipment']}
    equipment = {}
    item_to_eq = {}
    for iid, t in tshop.items():
        eqid = 'equip.' + t['trapId']
        item_to_eq[iid] = eqid
        if t.get('goldenItemId'): item_to_eq[t['goldenItemId']] = eqid
    for iid, t in tshop.items():
        a = tchess.get(iid, {}); g = tchess.get(t.get('goldenItemId') or '', {})
        name = (ct.get(t['trapId']) or {}).get('name')
        p = prts_eq.get(name)
        ea, eg = einfo.get(a.get('effectId'), {}), einfo.get(g.get('effectId'), {})
        def fuse(x):
            if not x.get('canFuse'): return None
            return {'with': item_to_eq.get(x.get('fuseWith')), 'result': item_to_eq.get(x.get('fuseResult'))}
        cross = bool(p) and str(p['tier']) == str(t['itemLevel']) and str(p['price']) == str(a.get('purchasePrice'))
        bbs = {}
        for e in ebuf.get(a.get('effectId'), []) or []:
            for x in e.get('blackboard', []):
                bbs[x['key']] = x['value'] if x.get('valueStr') is None else x['valueStr']
        if VO:
            oa = VO['trapChessDataDict'].get(iid, {}); og = VO['trapChessDataDict'].get(t.get('goldenItemId') or '', {})
            oi = VO['effectInfoDataDict']
            stale = (oi.get(oa.get('effectId'), {}).get('effectDesc') != ea.get('effectDesc') or oi.get(og.get('effectId'), {}).get('effectDesc') != eg.get('effectDesc')
                     or _bb(VO['effectBuffInfoDataDict'], oa.get('effectId')) != bbs)
            if stale and p and not (section_fresh('装备数据库') and numbers_agree(ea.get('effectDesc'), p.get('effect'))):
                p = None
                issues.append(f'equipment {name}: changed in the latest update and PRTS has not caught up; game text used')
        # the game writes some numbers as display tags, e.g. 定期存折 “获得{showtag_value_1}资金”: fill them from the effect
        def fill(t, params=bbs):
            if not t: return t
            out_ = re.sub(r'\{showtag_([a-z_]+?)_\d+\}', lambda m: fmt_num(params[m.group(1)]) if m.group(1) in params else m.group(0), t)
            if re.search(r'\{showtag_', out_): issues.append(f'equipment {name}: unfilled display tag in {out_!r}')
            return out_
        ea = {**ea, 'effectDesc': fill(ea.get('effectDesc'))}
        eg = {**eg, 'effectDesc': fill(eg.get('effectDesc'), _bb(ebuf, g.get('effectId')) if g else bbs)}
        equipment[item_to_eq[iid]] = {
            'id': item_to_eq[iid], 'seasonId': sid, 'name': name, 'trapId': t['trapId'], 'type': t.get('itemType'),
            'tier': t['itemLevel'], 'price': a.get('purchasePrice'), 'hideInShop': t.get('hideInShop'),
            'effect': {'base': strip(ea.get('effectDesc')), 'advanced': strip(eg.get('effectDesc')), 'textPrts': (p or {}).get('effect')},
            'params': bbs,
            'giveBondId': ('bond.' + a['giveBondId']) if a.get('giveBondId') and a.get('canGiveBond') else None,
            'themeBondId': ('bond.' + a['giveBondId']) if a.get('giveBondId') and ('bond.' + a['giveBondId']) in bonds else None,
            'upgradeNum': a.get('upgradeNum'), 'fuse': fuse(a),
            'components': {'base': parse_trait(strip(ea.get('effectDesc'))), 'advanced': parse_trait(strip(eg.get('effectDesc')))},
            'description': (p or {}).get('description'),
            'sources': [src(GD, f'trapShopChessDatas.{iid}'), *([prts('装备数据库')] if p else [])],
            'crossVerified': cross, 'confidence': 'B' if cross else 'C', 'verifiedAt': VERIFIED_AT,
        }
    for s_ in strategies.values():
        resolve(s_['components'], s_['name'])
    for e_ in equipment.values():
        resolve(e_['components']['base'], e_['name']); resolve(e_['components']['advanced'], e_['name'])
    eq_by_name = {e['name']: k for k, e in equipment.items()}
    # 变形同构体: its talent maps bond-themed equipment -> extra bond for the carrier (raw/gamedata/equip_talent_subset.json)
    for e_ in equipment.values():
        e_['isomorphBondId'] = None
    for e_ in equipment.values():
        rows = []
        # the talent text comes from the current client: apply it to the current season only (ended seasons may have had other rules)
        for tal in (EQ_TALENTS.get(e_['trapId'], []) if S['isCurrent'] else []):
            for m in ISO_RE.finditer(tal['description'] or ''):
                nm, series, bname = m.groups()
                ids = sorted(k for k, x in equipment.items() if x['name'] and (nm in x['name'] if series else x['name'] == nm))
                bid = bond_by_name.get(bname)
                if not ids or not bid:
                    print(f'WARN {sid} isomorph row not resolved: {m.group(0)} -> equip {ids} bond {bid}', file=sys.stderr)
                rows.append({'equipIds': ids, 'bondId': bid, 'raw': m.group(0)})
                for i in ids:
                    if bid:
                        equipment[i]['isomorphBondId'] = bid
        if rows:
            e_['isomorph'] = {'talent': '；'.join(t['description'] for t in EQ_TALENTS[e_['trapId']]), 'rows': rows}
            e_['sources'].append(src(GD, f'character_table.{e_["trapId"]}.talents'))
    # equipment referenced by name in traits / bonds / strategies
    def eq_refs(text):
        return sorted({eq_by_name[n] for n in eq_by_name if n and text and n in text})
    for o in ops.values():
        o['equipmentRefIds'] = eq_refs((o['trait']['base'] or '') + (o['trait']['elite'] or ''))
    for b in bonds.values():
        b['equipmentRefIds'] = eq_refs((b['effect']['text'] or '') + (b['effect']['textGame'] or ''))
    for s in strategies.values():
        s['equipmentRefIds'] = eq_refs(s['effect'])
        s['operatorRefIds'] = sorted({k for k, o in ops.items() if o['name'] and len(o['name']) > 1 and o['name'] in s['effect']})
        # operators the strategy hands out, and in which rounds (解包 preparation_start_gain_chess_from_round). 12.02 turned
        # 不融信念 from an equipment gift into 耶拉 on rounds 4/7/10/13; the calculator reads this instead of a list in code.
        grants = {}
        for g in s['params'].get('preparation_start_gain_chess_from_round', []):
            if g.get('type') != 'char':
                continue
            if g.get('chess') not in chess_to_op:
                print(f"!! {s['id']}: hands out chess {g.get('chess')} that is not an operator of this season")
                continue
            grants.setdefault(chess_to_op[g['chess']], []).extend([int(g['round'])] * int(g.get('count') or 1))
        s['grantsUnits'] = [{'opId': k, 'rounds': sorted(v)} for k, v in grants.items()]

    # ---------- events (机变) ----------
    events = []
    einfo_by_name = {}
    for k, v in einfo.items():
        if v.get('effectType') in ('ENEMY_GAIN', 'BUFF_GAIN', 'ENEMY'):
            einfo_by_name.setdefault(v.get('effectName'), []).append((k, v))
    norm_ = lambda x: re.sub(r'\s', '', x or '')
    for e in P.get('jibian', []):
        cands_ = einfo_by_name.get(e['name'], [])
        g = next((c for c in cands_ if norm_(strip(c[1].get('effectDesc'))) == norm_(e['effect'])), cands_[0] if cands_ else None)
        same = bool(g) and re.sub(r'\s', '', strip(g[1].get('effectDesc')) or '') == re.sub(r'\s', '', e['effect'] or '')
        eff_ = e['effect']
        if g and not same:
            og_ = (VO['effectInfoDataDict'].get(g[0]) or {}) if VO else {}
            if VO and og_.get('effectDesc') != g[1].get('effectDesc'):  # the game changed this event since PRTS's version
                eff_ = strip(g[1].get('effectDesc'))
                issues.append(f'event {e["name"]}: changed since {S["prtsVersion"]}; game text used')
            else:
                issues.append(f'event {e["name"]}: PRTS text differs from gamedata')
        events.append({'id': f"event.{len(events) + 1:03d}", 'seasonId': sid, 'group': e['group'], 'name': e['name'],
                       'effect': eff_, 'bondIds': sorted({bond_by_name[n] for n in re.findall(r'【([^】]+)】', eff_ or '') if n in bond_by_name}),
                       'effectId': g[0] if g else None, 'goldReward': (g[1].get('enemyPrice') or None) if g else None,
                       'sources': [*([src(GD, f'effectInfoDataDict.{g[0]}')] if g else []), prts('机变阶段')],
                       'crossVerified': same, 'confidence': 'B' if same else 'C', 'verifiedAt': VERIFIED_AT})
    choice_groups = [{'id': 'choice.' + k, 'name': v['name'], 'type': v['choiceType'], 'desc': strip(v['desc'])} for k, v in (V.get('effectChoiceInfoDict') or {}).items()]

    # ---------- modes ----------
    mode_list = [{'id': 'mode.' + k, 'name': m['name'], 'code': m.get('code'), 'type': m.get('modeType'),
                  'difficulty': m.get('modeDifficulty'), 'unlockText': strip(m.get('unlockText')),
                  'activeBondIds': ['bond.' + x for x in (m.get('activeBondIdList') or []) if 'bond.' + x in bonds],
                  'shopLevels': (V.get('shopLevelDataDict') or {}).get(k),
                  **({'trophyDesc': m['trophyDesc']} if m.get('trophyDesc') else {})} for k, m in modes.items()]
    # multiplayer achievement trophies: the per-mode rate above and the tier table (global medalDataList). Only for
    # seasons whose own mode data mentions trophies; the older seasons read a global block saved at a later time.
    trophy_levels = [{'level': i + 1, 'count': x['medalCount'], 'iconId': x['medalIconId']}
                     for i, x in enumerate(G.get('medalDataList') or [])] if any(m.get('trophyDesc') for m in modes.values()) else []

    const = V.get('constData') or {}
    season = {k: v for k, v in S.items() if k not in ('gamedata', 'prts', 'gdSource', 'prtsSource', 'prtsPages')}
    season.update({
        'constants': {'maxBoard': const.get('maxBattleChessCnt'), 'maxDeck': const.get('maxDeckChessCnt'),
                      'maxDeckEquipment': const.get('maxDeckEquipmentChessCnt'), 'refreshPrice': const.get('shopRefreshPrice'),
                      'borrowCount': const.get('borrowCount'), 'diyLimitPerTier': const.get('diyCharLimitForLevels'),
                      'bondVoiceLayers': const.get('bondVoiceLayers')},
        'tierPricing': [{'tier': k[0], 'golden': k[1], 'buy': v['purchasePrice'], 'sell': v['chessSoldPrice'],
                         'elite': PHASE_NUM.get(v['evolvePhase']), 'level': v['charLevel'], 'skillLevel': v['skillLevel'],
                         'moduleLevel': v['equipLevel']} for k, v in sorted(tier_status.items())],
        'diySlots': sum(1 for s_ in shop.values() if s_['chessType'] == 'DIY'),
        **({'trophyLevels': trophy_levels} if trophy_levels else {}),
        'ranges': {rid: [[g['row'], g['col']] for g in RANGES[rid]['grids']] for rid in sorted({x for o in ops.values() for x in o['rangeIds'].values() if x and x in RANGES})},
        'sources': [S['gdSource'], S['prtsSource']],
        'counts': {'coreBonds': sum(1 for b in bonds.values() if b['kind'] == 'core'),
                   'additionalBonds': sum(1 for b in bonds.values() if b['kind'] == 'additional'),
                   'operators': len(ops), 'recruitableOperators': sum(1 for o in ops.values() if not o['isSpecial']),
                   'strategies': len(strategies), 'equipment': len(equipment), 'events': len(events), 'modes': len(mode_list)},
        'buildIssues': issues,
    })
    out = os.path.join(OUT, 'seasons', sid)
    jdump(season, os.path.join(out, 'season.json'))
    jdump(sorted(bonds.values(), key=lambda b: (b['kind'] != 'core', b['id'])), os.path.join(out, 'bonds.json'))
    jdump(sorted(ops.values(), key=lambda o: (o['tier'], o['id'])), os.path.join(out, 'operators.json'))
    jdump(list(strategies.values()), os.path.join(out, 'strategies.json'))
    jdump(sorted(equipment.values(), key=lambda e: (e['tier'], e['id'])), os.path.join(out, 'equipment.json'))
    jdump({'events': events, 'choiceGroups': choice_groups}, os.path.join(out, 'events.json'))
    jdump(mode_list, os.path.join(out, 'modes.json'))
    return season


def archived_seasons():
    """Archive versions written by scripts/build/archive_season.py: frozen, never rebuilt, listed from their season.json."""
    sd = os.path.join(OUT, 'seasons')
    out = []
    for sid in sorted(os.listdir(sd)):
        p = os.path.join(sd, sid, 'season.json')
        if os.path.exists(p) and jload(p).get('archive'):
            out.append(jload(p))
    return out


def main():
    global VERIFIED_AT
    built = []
    for S in SEASONS:
        VERIFIED_AT = _accessed_date(S['gamedata'])
        built.append(build_season(S))
    VERIFIED_AT = _accessed_date()
    archives = archived_seasons()
    listed = []
    for s in built:  # each archive right after the season it was taken from, newest first
        listed.append(s)
        listed += sorted((x for x in archives if x['archive']['of'] == s['id']), key=lambda x: x['archive'].get('until') or '', reverse=True)
    listed += [x for x in archives if x not in listed]
    entry = lambda s: {'id': s['id'], 'name': s['name'], 'sequence': s['sequence'], 'phase': s['phase'], 'isCurrent': s['isCurrent'],
                       'dataVersion': s['dataVersion'], 'counts': s['counts'], **({'label': s['archive']['label']} if s.get('archive') else {})}
    jdump({'current': next(s['id'] for s in SEASONS if s['isCurrent']), 'generatedAt': VERIFIED_AT, 'seasons': [entry(s) for s in listed]},
          os.path.join(OUT, 'index.json'))
    for s in built:
        print(s['id'], s['counts'], 'issues:', len(s['buildIssues']))
        for i in s['buildIssues'][:15]: print('   ', i)


if __name__ == '__main__':
    main()