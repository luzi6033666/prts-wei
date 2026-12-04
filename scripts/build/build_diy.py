#!/usr/bin/env python3
"""Build data/seasons/regulation-s1/diy.json — 自选干员（DIY / “自选六星”）规则、槽位与候选名单。

Inputs (all pinned, in repo):
  raw/gamedata/autochess_current.json   activity_table 子集（Kengxxiao 6f63c14e…）
  raw/gamedata/diy_subset.json          character_table 中全部 6★ 干员的阵营字段子集（本脚本 --refresh 时从 /tmp/agd 重新固化）
  raw/prts_operator_pages.json          PRTS「分类:干员」页面名单（用于确认候选已在国服实装）
  raw/overview.wiki / raw/guicheng.wiki PRTS 原文（规则条文）
  raw/community/transcripts/6467449_1.md 森空岛图片转录（D 级交叉参考：自选干员所属盟约）
  raw/community/transcripts/6456357_0.md 森空岛图片转录（D 级交叉参考：自选六星阵营一图流，昵称经 aliases.json 对应）

Rules are only stated when an unpacked field or a PRTS sentence supports them; everything else is marked unknown.
"""
import json, os, re, sys

import versions  # scripts/build/versions.py (this script runs from scripts/build)

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
SEASON_ID = 'regulation-s1'
SEASON_KEY = None  # newest version block, read in main() (V3_1 until 2026-12-02, then V3_1_1)
RAW = os.path.join(ROOT, 'raw')
GD = os.path.join(RAW, 'gamedata', 'autochess_current.json')
SUBSET = os.path.join(RAW, 'gamedata', 'diy_subset.json')
PRTS_OPS = os.path.join(RAW, 'prts_operator_pages.json')
COMMUNITY_T = os.path.join(RAW, 'community', 'transcripts', '6467449_1.md')
COMMUNITY_T2 = os.path.join(RAW, 'community', 'transcripts', '6456357_0.md')
OUT = os.path.join(ROOT, 'data', 'seasons', SEASON_ID, 'diy.json')
# --refresh re-pins the subset from the full tables of the commit raw/gamedata/autochess_current.json is pinned to
COMMIT = json.load(open(GD, encoding='utf-8'))['_meta']['commit']
_AGD = os.environ.get('AGD_CACHE', '/tmp/agd')
CT_CACHE = os.path.join(_AGD, COMMIT[:10] + '_character_table.json')
RT_CACHE = os.path.join(_AGD, COMMIT[:10] + '_range_table.json')
PROFS = ['PIONEER', 'WARRIOR', 'TANK', 'SNIPER', 'CASTER', 'MEDIC', 'SUPPORT', 'SPECIAL']
VERIFIED = '2026-11-13'
KEEP = ['name', 'appellation', 'displayNumber', 'rarity', 'profession', 'subProfessionId', 'position',
        'nationId', 'groupId', 'teamId', 'mainPower', 'subPower', 'isNotObtainable', 'itemObtainApproach']


def src(sid, ref=None):
    return {'sourceId': sid, 'ref': ref} if ref else {'sourceId': sid}


def refresh_subset():
    ct = json.load(open(CT_CACHE, encoding='utf-8'))
    chars = {k: {f: v.get(f) for f in KEEP} for k, v in ct.items()
             if v.get('rarity') == 'TIER_6' and v.get('profession') in PROFS}
    for k, x in chars.items():
        ph = ct[k].get('phases') or []
        x['rangeIdByPhase'] = [p.get('rangeId') for p in ph]
    rt = json.load(open(RT_CACHE, encoding='utf-8'))
    ranges = {rid: [[g['row'], g['col']] for g in rt[rid]['grids']]
              for rid in sorted({r for x in chars.values() for r in x['rangeIdByPhase'] if r and r in rt})}
    meta = {'source_repo': 'https://github.com/Kengxxiao/ArknightsGameData', 'commit': COMMIT,
            'file': 'zh_CN/gamedata/excel/character_table.json', 'accessed': __import__('datetime').date.today().isoformat(),
            'note': 'character_table 中 rarity=TIER_6 且职业为八大职业的全部条目（含不可获得的系统干员），只保留阵营/职业字段；用于自选干员候选与盟约推导'}
    meta['rangeTable'] = 'zh_CN/gamedata/excel/range_table.json（同一提交），只保留上述干员各精英阶段用到的范围'
    json.dump({'_meta': meta, 'chars': chars, 'ranges': ranges}, open(SUBSET, 'w', encoding='utf-8'), ensure_ascii=False, indent=1)


# names in the images that are player nicknames. Most come from data/curated/regulation-s1/aliases.json (diy.* entries);
# the rest are base names whose only 6★ form is the listed alter (the image is titled “自选六星”, so only 6★ can be meant).
COMMUNITY_NAME_FIX = {'推王': '推进之王', '惊蛰': '司霆惊蛰', '诗怀雅': '琳琅诗怀雅'}
# 熊大/熊二 = 星熊/斩业星熊, but which is which is not certain (see aliases.json _meta.note); the pair is compared as a whole
COMMUNITY_PAIR = {'熊大': ('星熊', '斩业星熊'), '熊二': ('星熊', '斩业星熊')}
ALIASES = os.path.join(ROOT, 'data', 'curated', SEASON_ID, 'aliases.json')


def diy_nicknames(chars):
    """alias -> official name, from aliases.json entries that point at diy candidates."""
    out = {}
    if os.path.exists(ALIASES):
        for it in json.load(open(ALIASES, encoding='utf-8')).get('items', []):
            eid = it.get('entityId') or ''
            if eid.startswith('diy.') and eid[4:] in chars:
                for a in it['aliases']:
                    out[a] = chars[eid[4:]]['name']
    return out


def _put(out, bond, n, fix):
    if n in COMMUNITY_PAIR:
        out.setdefault(bond, set()).update(COMMUNITY_PAIR[n])
    else:
        out.setdefault(bond, set()).add(fix.get(n, n))


def parse_community_6467449(bond_names, fix):
    """6467449_1.md: lines '盟约：名、名' with continuation lines; ends with “其余均为协防”. Returns {bondName: set(names)}."""
    out, cur = {}, None
    if not os.path.exists(COMMUNITY_T):
        return out
    for raw in open(COMMUNITY_T, encoding='utf-8').read().splitlines():
        line = raw.strip().replace('\u3000', '')
        if not line or line.startswith('#') or line.startswith('<!--') or line.startswith('森空岛'):
            continue
        if line.startswith('其余'):
            cur = None
            continue
        m = re.match(r'^([\u4e00-\u9fa5]+)：(.*)$', line)
        if m and m.group(1) in bond_names:
            cur, rest = m.group(1), m.group(2)
        elif cur:
            rest = line
        else:
            continue
        for n in re.split(r'[、，,\s]+', rest):
            if n:
                _put(out, cur, n, fix)
    return out


def parse_community_6456357(bond_names, fix):
    """6456357_0.md: '### Yan 炎国' headings followed by a markdown table of names, or “无外援”. Returns {bondName: set(names)}."""
    out, cur = {}, None
    if not os.path.exists(COMMUNITY_T2):
        return out
    for raw in open(COMMUNITY_T2, encoding='utf-8').read().splitlines():
        line = raw.strip()
        if line.startswith('### '):
            zh = ''.join(re.findall(r'[\u4e00-\u9fa5]+', line))
            cur = zh if zh in bond_names else (zh[:-1] if zh.endswith('国') and zh[:-1] in bond_names else None)
            if cur:
                out.setdefault(cur, set())
            continue
        if not cur or not line.startswith('|'):
            continue
        for n in (c.strip() for c in line.strip('|').split('|')):
            if n and not set(n) <= set('-: '):
                _put(out, cur, n, fix)
    return out
    for raw in open(COMMUNITY_T, encoding='utf-8').read().splitlines():
        line = raw.strip().replace('\u3000', '')
        if not line or line.startswith('#') or line.startswith('<!--') or line.startswith('森空岛'):
            continue
        if line.startswith('其余'):
            cur = None
            continue
        m = re.match(r'^([\u4e00-\u9fa5]+)：(.*)$', line)
        if m and m.group(1) in bond_names:
            cur, rest = m.group(1), m.group(2)
        elif cur:
            rest = line
        else:
            continue
        for n in re.split(r'[、，,\s]+', rest):
            if n:
                out.setdefault(cur, set()).add(COMMUNITY_NAME_FIX.get(n, n))
    return out


def main():
    if '--refresh' in sys.argv or not os.path.exists(SUBSET):
        refresh_subset()
    gd = json.load(open(GD, encoding='utf-8'))
    global SEASON_KEY
    SEASON_KEY = versions.current(gd)['id']   # the version block in force (versions.py)
    sub = json.load(open(SUBSET, encoding='utf-8'))
    chars = sub['chars']
    S = gd['season'][SEASON_KEY]
    G = gd['global']
    const = S['constData']
    shop, chess = S['charShopChessDatas'], S['charChessDataDict']
    ops = json.load(open(os.path.join(ROOT, 'data', 'seasons', SEASON_ID, 'operators.json'), encoding='utf-8'))
    bonds = json.load(open(os.path.join(ROOT, 'data', 'seasons', SEASON_ID, 'bonds.json'), encoding='utf-8'))
    bond_ids = {b['id'] for b in bonds}
    bond_name = {b['id']: b['name'] for b in bonds}
    prof_name = {o['profession']: o['professionName'] for o in ops if o.get('profession') and o.get('professionName')}
    prts_pages = set(json.load(open(PRTS_OPS, encoding='utf-8'))['titles']) if os.path.exists(PRTS_OPS) else set()
    issues = []

    # ---------------------------------------------------------------- slots
    price = S.get('shopCharChessInfoData') or {}
    def price_of(tier, golden):
        for row in price.get(str(tier), []):
            if bool(row.get('isGolden')) == golden:
                return {'buy': row['purchasePrice'], 'sell': row['chessSoldPrice']}
        return None
    def state(c, tier, golden):
        st = c['status']
        return {'elite': int(str(st['evolvePhase']).replace('PHASE_', '')), 'level': st['charLevel'], 'skillLevel': st['skillLevel'],
                'moduleLevel': st['equipLevel'], 'price': price_of(tier, golden), 'equipSlots': c.get('equipSlotNum')}
    slots = []
    for cid, sh in shop.items():
        if sh['chessType'] != 'DIY':
            continue
        a, b = chess[cid], chess[sh['goldenChessId']]
        tier = sh['chessLevel']
        base, elite = state(a, tier, False), state(b, tier, True)
        elite['upgradeFrom'] = a.get('upgradeNum')
        slots.append({'chessId': cid, 'goldenChessId': sh['goldenChessId'], 'tier': tier,
                      'index': int(re.search(r'diy(\d+)', cid).group(1)),
                      'rarityRequired': S['diyChessDict'].get(cid),
                      'states': {'base': base, 'elite': elite},
                      'bondIdsInTable': a.get('bondIds') or [], 'descInTable': a.get('desc'),
                      'sources': [src('src-gd-kengxxiao', f'charShopChessDatas.{cid}'), src('src-gd-kengxxiao', f'charChessDataDict.{cid}'),
                                  src('src-gd-kengxxiao', f'diyChessDict.{cid}'), src('src-gd-kengxxiao', f'shopCharChessInfoData.{tier}')]})
    slots.sort(key=lambda x: (x['tier'], x['index']))

    # ---------------------------------------------------------------- bond derivation
    core = {k for k in S['bondInfoDict'] if G['bondInfoDict'].get(k, {}).get('isPower')}
    p2b = {}
    for k, v in G['bondInfoDict'].items():
        for p in v.get('powerIdList') or []:
            p2b.setdefault(p, []).append(k)
    fallback = const.get('fallbackBondId')

    def powers(x):
        return [dict(p, main=True) for p in [x.get('mainPower') or {}]] + [dict(p, main=False) for p in (x.get('subPower') or [])]

    def derive(x, rule):
        out = []
        for pw in powers(x):
            keys = [pw.get('teamId') or pw.get('groupId') or pw.get('nationId')] if rule == 'specific' else [pw.get(f) for f in ('nationId', 'groupId', 'teamId')]
            for key in keys:
                for b in p2b.get(key, []):
                    if b in core and b not in out:
                        out.append(b)
        return out

    # calibration on the fixed list (designer-assigned bonds) — informative only
    calib = {'specific': [], 'union': []}
    fixed_ct = 0
    ct_full = None
    for cid, sh in shop.items():
        if sh['chessType'] == 'DIY' or not sh.get('charId') or not cid.endswith('_a'):
            continue
        fixed_ct += 1
    # (fixed operators are not all 6★, so calibration uses operators.json bondIds + diy_subset only where available)
    fixed_ids = {sh['charId'] for sh in shop.values() if sh.get('charId')}
    for o in ops:
        x = chars.get(o['charId'])
        if not x:
            continue
        have = sorted(b[len('bond.'):] for b in o['bondIds'] if b[len('bond.'):] in core)
        for rule in calib:
            got = sorted(derive(x, rule))
            if got != have:
                calib[rule].append({'name': o['name'], 'table': have, 'derived': got})
    n6_fixed = sum(1 for o in ops if o['charId'] in chars)

    # ---------------------------------------------------------------- candidates
    system = list(const.get('systemCustomChar') or [])
    cand_ids = [k for k, v in chars.items() if not v.get('isNotObtainable') and k not in fixed_ids] + [k for k in system if k not in fixed_ids]
    bn_all = {k: v['name'] for k, v in G['bondInfoDict'].items()}
    fix = {**diy_nicknames(chars), **COMMUNITY_NAME_FIX}
    cand_names = {chars[k]['name'] for k in cand_ids if k in chars}
    posts = [p for p in (
        {'postId': 'skland:6467449', 'image': 'skimg:6467449_1', 'short': '6467449', 'title': '自选干员所属盟约',
         'lists': parse_community_6467449(set(bn_all.values()), fix)},
        {'postId': 'skland:6456357', 'image': 'skimg:6456357_0', 'short': '6456357', 'title': '自选六星阵营一图流',
         'lists': parse_community_6456357(set(bn_all.values()), fix)},
    ) if p['lists']]
    for p in posts:
        for n in sorted({n for v in p['lists'].values() for n in v} - cand_names):
            issues.append(f"community image {p['image']}: name {n} is not a DIY candidate")
    triggers = {}
    for e in G.get('skillTriggerDataList') or []:
        if e.get('charId'):
            triggers.setdefault(e['charId'], []).append({'skillIndex': e['skillIndex'], 'types': e['skillTriggerTypes']})

    candidates = []
    comm_check = {'match': 0, 'split': [], 'mismatch': [], 'notListed': 0}
    for k in cand_ids:
        x = chars.get(k)
        if not x:
            issues.append(f'systemCustomChar {k} missing from diy_subset')
            continue
        spec = derive(x, 'specific')
        union = derive(x, 'union')
        bids = ['bond.' + b for b in spec] or (['bond.' + fallback] if fallback else [])
        for b in bids:
            if b not in bond_ids:
                issues.append(f'{k}: bond {b} not in bonds.json')
        derived_names = {bn_all[b] for b in spec}
        # per image: listed bonds; an unlisted name means 协防 in both images (“其余均为协防” / complete faction list)
        verdicts = []
        for p in posts:
            listed = {bn for bn, names in p['lists'].items() if x['name'] in names}
            verdicts.append({'postId': p['postId'], 'image': p['image'], 'short': p['short'], 'listed': sorted(listed),
                             'agree': listed == derived_names})
        def says(v):
            return '列' + '/'.join(v['listed']) if v['listed'] else '未列'
        if not verdicts or all(v['agree'] for v in verdicts):
            cstate = 'match' if any(v['listed'] for v in verdicts) else 'not-listed'
            if cstate == 'match':
                comm_check['match'] += 1
            else:
                comm_check['notListed'] += 1
        elif any(v['agree'] for v in verdicts):
            cstate = 'split'
        else:
            cstate = 'mismatch'
        cnote = None
        if cstate in ('split', 'mismatch'):
            detail = '，'.join(v['short'] + ' ' + says(v) for v in sorted(verdicts, key=lambda v: not v['listed']))
            cnote = ('社区两图有分歧' if cstate == 'split' else '社区两图均与推导不同') + '（' + detail + '）'
            comm_check[cstate].append({'name': x['name'], 'derived': sorted(derived_names), 'note': cnote, 'detail': detail,
                                       'posts': [{'postId': v['postId'], 'listed': v['listed']} for v in verdicts]})
        is_sys = k in system
        on_prts = x['name'] in prts_pages
        rec = {
            'id': 'diy.' + k, 'seasonId': SEASON_ID, 'charId': k, 'name': x['name'], 'appellation': x.get('appellation'),
            'rarity': int(str(x['rarity']).replace('TIER_', '')), 'profession': x['profession'],
            'professionName': prof_name.get(x['profession']), 'subProfessionId': x.get('subProfessionId'), 'position': x.get('position'),
            'nationId': x.get('nationId'), 'groupId': x.get('groupId'), 'teamId': x.get('teamId'),
            # 自选干员固定为精英 2（两种状态都是 PHASE_2），攻击范围取 character_table phases[2].rangeId
            'rangeId': (x.get('rangeIdByPhase') or [None, None, None])[2] if len(x.get('rangeIdByPhase') or []) > 2 else None,
            'powers': [{'nationId': p.get('nationId'), 'groupId': p.get('groupId'), 'teamId': p.get('teamId'), 'main': p['main']} for p in powers(x)],
            'bondIds': bids,
            'bondVia': 'faction' if spec else 'fallback',
            'altBondIds': ['bond.' + b for b in union] if sorted(union) != sorted(spec) else None,
            'isSystem': is_sys,
            'skillTriggers': triggers.get(k) or None,
            'checks': {'prtsPage': on_prts, 'community': cstate, **({'communityNote': cnote} if cnote else {})},
            'sources': [src('src-gd-kengxxiao', f'character_table.{k}'),
                        src('src-gd-kengxxiao', 'constData.systemCustomChar' if is_sys else 'diyChessDict'),
                        src('src-prts-overview'),
                        *([src('src-community-corpus', v['postId']) for v in verdicts if v['listed']] if cstate != 'not-listed' else [])],
            # eligibility: B (unpacked rarity + PRTS rule C agree); bond assignment is an inferred rule → C, raised by nothing
            'confidence': 'C',
            'crossVerified': on_prts or is_sys,
            'verifiedAt': VERIFIED,
        }
        candidates.append(rec)
    candidates.sort(key=lambda c: (c['isSystem'], c['bondVia'] != 'faction', PROFS.index(c['profession']) if c['profession'] in PROFS else 99, c['name']))
    for c in candidates:
        if not c['checks']['prtsPage'] and not c['isSystem']:
            issues.append(f"{c['name']}: no PRTS operator page (may be unreleased on CN)")

    by_bond = {}
    for c in candidates:
        for b in c['bondIds']:
            by_bond[b] = by_bond.get(b, 0) + 1

    rules = [
        {'id': 'slots', 'title': '槽位', 'status': 'confirmed', 'confidence': 'B', 'crossVerified': True,
         'text': f"第Ⅴ阶 {sum(1 for s in slots if s['tier'] == 5)} 个、第Ⅵ阶 {sum(1 for s in slots if s['tier'] == 6)} 个自选槽位，共 {len(slots)} 个。",
         'sources': [src('src-gd-kengxxiao', 'charShopChessDatas (chessType=DIY)'), src('src-prts-overview')]},
        {'id': 'per-run-limit', 'title': '每局可带人数', 'status': 'confirmed', 'confidence': 'B', 'crossVerified': True,
         'text': '每局开始时从每阶各选 0~2 名已配置的自选干员，最多 4 名，没选的这局不会出现。在选完开局策略之后选。',
         'sources': [src('src-gd-kengxxiao', 'constData.diyCharLimitForLevels'), src('src-prts-overview'), src('src-prts-main')]},
        {'id': 'eligibility', 'title': '谁可以被自选', 'status': 'confirmed', 'confidence': 'B', 'crossVerified': True,
         'text': '玩家自己持有的 6★ 干员，不是固定名单，看持有情况。两阶的槽位都只收 6★（游戏数据里 12 个槽位都限定 6★），PRTS 原文“玩家可以选择自身持有的6★干员加入自选编队”。',
         'sources': [src('src-gd-kengxxiao', 'diyChessDict'), src('src-prts-overview')]},
        {'id': 'exclude-fixed', 'title': '已在固定名单中的干员不可自选', 'status': 'confirmed', 'confidence': 'C', 'crossVerified': False,
         'text': f"已经在本赛季固定名单里的干员不能自选（固定名单里有 {n6_fixed} 名 6★，已从候选中去掉）。",
         'sources': [src('src-prts-overview')]},
        {'id': 'system-chars', 'title': '罗德岛特派高级资深干员', 'status': 'confirmed', 'confidence': 'B', 'crossVerified': True,
         'text': f"系统提供的 {len(system)} 名“罗德岛特派高级资深干员”也能自选，不用持有。技能的携带规则和系统补位时一样（PRTS 原文，细节见 PRTS）。",
         'sources': [src('src-gd-kengxxiao', 'constData.systemCustomChar'), src('src-prts-overview')]},
        {'id': 'states', 'title': '养成状态', 'status': 'confirmed', 'confidence': 'B', 'crossVerified': True,
         'text': '初始：精英2 Lv.1，技能 4 级，无模组；精锐（三合一）：精英2 Lv.60，技能 7 级，模组 Stg.1（Ⅴ阶）/ Stg.3（Ⅵ阶）。与同阶固定干员相同。装备栏 2。',
         'sources': [src('src-gd-kengxxiao', 'charChessDataDict.chess_char_*_diy*'), src('src-prts-main')]},
        {'id': 'owned-bonus', 'title': '自持有加成', 'status': 'inferred', 'confidence': 'C', 'crossVerified': False,
         'text': 'PRTS 写明“自身已持有的干员”会按实际养成状态获得额外属性加成（精英1 Lv.1：攻/防 +5%；精英2 Lv.1：攻 +10%、防 +5%、生命 +5%；精英2 Lv.60：三项各 +10%），潜能按自身持有状态。自选干员必然为自持有（系统干员除外），推断同样适用；未见单独说明。',
         'sources': [src('src-prts-main'), src('src-prts-overview')]},
        {'id': 'price', 'title': '价格', 'status': 'inferred', 'confidence': 'B', 'crossVerified': False,
         'text': '游戏数据里没有自选干员单独的价格，商店按阶定价，Ⅴ/Ⅵ阶都是买 4、卖 1，推断自选槽位一样。',
         'sources': [src('src-gd-kengxxiao', 'shopCharChessInfoData')]},
        {'id': 'trait', 'title': '特质', 'status': 'confirmed', 'confidence': 'B', 'crossVerified': True,
         'text': '自选干员没有卫戍协议特质：游戏数据里自选棋子的特质描述是占位值 "error"（精锐态为空），PRTS 原文“甄选加入的干员不会拥有任何特质”。',
         'sources': [src('src-gd-kengxxiao', 'charChessDataDict.chess_char_*_diy*_a.desc'), src('src-prts-overview')]},
        {'id': 'bonds', 'title': '盟约归属', 'status': 'inferred', 'confidence': 'C', 'crossVerified': True,
         'text': ('只分配核心盟约（阵营），不分配附加盟约。对不上任何核心盟约时分配【协防干员】（PRTS 原文'
                  + ('，游戏数据里的兜底盟约也是它' if fallback == 'emptyShip' else '；游戏数据里的兜底盟约是 ' + str(fallback)) + '）。'
                  '阵营怎么对上盟约是这里推导的：干员的主阵营和每个副阵营各取最具体的一级（小队 > 组织 > 国家/地区），'
                  '去本赛季启用的核心盟约的阵营列表里找，可能对上多个盟约。例：炎 = yan/sui/lungmen/lee/lgd；'
                  '陈（lungmen/lgd）→ 炎；能天使（lungmen/penguin）→ 对不上 → 协防干员。'),
         'sources': [src('src-gd-kengxxiao', 'character_table.mainPower/subPower'), src('src-gd-kengxxiao', 'bondInfoDict.powerIdList'),
                     src('src-prts-overview'), src('src-community-corpus', 'skland:6467449'), src('src-community-corpus', 'skland:6456357')]},
        {'id': 'bonds-evidence', 'title': '盟约推导的依据与存疑点', 'status': 'inferred', 'confidence': 'C', 'crossVerified': True,
         'text': ('森空岛两张图片（转录，玩家经验）列出自选干员所属盟约：' + '、'.join(f"{p['short']}《{p['title']}》" for p in posts)
                  + f"。和这里的规则逐人比对：两图都一致 {comm_check['match']} 人，两图有分歧 {len(comm_check['split'])} 人，两图都不一致 {len(comm_check['mismatch'])} 人"
                  + ('（' + '；'.join(f"{m['name']}：{m['detail']}，这里推导为 {'/'.join(m['derived']) or '协防干员'}" for m in comm_check['split'] + comm_check['mismatch']) + '）' if comm_check['split'] or comm_check['mismatch'] else '')
                  + '。6456357 多用昵称（火陈、水陈、大姨等），昵称是对照 6467449 的正式名对应的，因此两图并非完全独立；熊大/熊二分别指星熊还是斩业星熊不确定，按两人整体比对（两人都列于炎）'
                  + '；6467449 末尾称“其余均为协防”，6456357 对阿戈尔/卡西米尔/伊比利亚写“无外援”，两图未列出的干员按协防干员比对。若改用“阵营各级字段都参与匹配”的写法，企鹅物流（penguin）与塔拉（tara）成员会被算作炎/维多利亚，与帖子不符，因此未采用；这些干员在名单中标为“存疑”并给出另一种写法的结果。'
                  + f"固定名单中的 6★ 干员盟约由设计者指定，用本规则复算有 {len(calib['specific'])} 人不一致，仅作参考。"),
         'sources': [src('src-community-corpus', 'skland:6467449'), src('src-community-corpus', 'skland:6456357'), src('src-gd-kengxxiao', 'charChessDataDict.bondIds')]},
        {'id': 'banned-bond', 'title': '盟约被禁用时', 'status': 'confirmed', 'confidence': 'C', 'crossVerified': True,
         'text': '若自选干员所属核心盟约在本局被禁用（缺席），则无法选择该干员。拥有两个核心盟约的干员在其中一个被禁用时能否选择：未知。',
         'sources': [src('src-prts-overview'), src('src-prts-main')]},
        {'id': 'skill', 'title': '技能与模组', 'status': 'unknown', 'confidence': 'D', 'crossVerified': False,
         'text': '玩家自己的干员在自选编队里带哪个技能、模组怎么选：游戏数据里对应的表是空的（由服务器下发），PRTS 也没写。训练关卡的预设都是 2 技能、潜能 6、带模组，但只说明训练关卡。未知。',
         'sources': [src('src-gd-kengxxiao', 'diyChessInfoDict / trainingData.trainingDiyChessDict')]},
    ]

    out = {
        '_meta': {'generatedBy': 'scripts/build/build_diy.py', 'gamedataCommit': COMMIT, 'issues': issues,
                  'note': '候选名单 = character_table 全部可获得的 6★ − 本赛季固定名单 + 系统特派干员；玩家实际能选哪些取决于其持有情况。'},
        'seasonId': SEASON_ID,
        'rules': rules,
        'slots': slots,
        'bondRule': {
            'method': 'most-specific-power',
            'fallbackBondId': 'bond.' + fallback if fallback else None,
            'calibration': {'fixedSixStars': n6_fixed, 'mismatchSpecific': calib['specific'], 'mismatchUnion': calib['union']},
            'community': {'posts': [{'postId': p['postId'], 'image': p['image'], 'title': p['title']} for p in posts],
                          'match': comm_check['match'], 'split': comm_check['split'], 'mismatch': comm_check['mismatch'], 'notListed': comm_check['notListed']},
        },
        'candidates': candidates,
        # range grids [row, col] for candidate rangeIds (same layout as season.json ranges)
        'ranges': {rid: sub['ranges'][rid] for rid in sorted({c['rangeId'] for c in candidates if c['rangeId']}) if rid in sub.get('ranges', {})},
        'counts': {'slots': len(slots), 'candidates': len(candidates), 'system': sum(1 for c in candidates if c['isSystem']),
                   'faction': sum(1 for c in candidates if c['bondVia'] == 'faction'), 'disputed': sum(1 for c in candidates if c['altBondIds']),
                   'byBond': by_bond},
    }
    os.makedirs(os.path.dirname(OUT), exist_ok=True)
    json.dump(out, open(OUT, 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
    print(f"diy: {len(slots)} slots, {len(candidates)} candidates ({out['counts']['faction']} faction, {out['counts']['disputed']} disputed), community match {comm_check['match']}, split {len(comm_check['split'])}, mismatch {len(comm_check['mismatch'])}, issues {len(issues)}")


if __name__ == '__main__':
    main()