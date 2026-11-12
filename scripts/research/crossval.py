#!/usr/bin/env python3
"""Cross-validate PRTS-parsed data against unpacked gamedata (Kengxxiao) for the current season.
Outputs raw/crossval/crossval_<season>.json and prints a summary.
"""
import json, re, sys, collections

def strip(s):
    if s is None: return ''
    s = s.replace('\\n', '\n')
    s = re.sub(r'<@[^>]*>|</>|<\$[^>]*>', '', s)
    s = re.sub(r'\s+', '', s)
    return s.replace('（', '(').replace('）', ')').replace('：', ':')

def norm(s):
    return strip(s).replace('\n', '')

prts = json.load(open('raw/parsed/guicheng_record.json'))
gd = json.load(open('raw/gamedata/autochess_current.json'))['season']['V3_1']
cm = json.load(open('raw/gamedata/char_map.json'))['V3_1']
gbl = json.load(open('raw/gamedata/autochess_current.json'))['global']

chess2name = {}
for c in cm['chars']:
    chess2name[c['chessId']] = c['name']; chess2name[c['goldenChessId']] = c['name']
issues = collections.defaultdict(list)
ok = collections.Counter()

# bonds
gb = {b['name']: b for b in gd['bondInfoDict'].values()}
for b in prts['bonds']:
    g = gb.get(b['name'])
    if not g: issues['bond_missing_in_gamedata'].append(b['name']); continue
    if str(g['activeCount']) != str(b['activation_count']):
        issues['bond_activecount'].append((b['name'], b['activation_count'], g['activeCount']))
    gm = {chess2name.get(c, c) for c in g['chessIdList']}
    pm = {m['name'] for m in b['members']}
    if gm != pm: issues['bond_members'].append((b['name'], sorted(pm - gm), sorted(gm - pm)))
    else: ok['bond_members'] += 1
for n in gb:
    if n not in {b['name'] for b in prts['bonds']}: issues['bond_missing_in_prts'].append(n)

# operators: compare by visible char name (dedupe Amiya forms by name)
gops = collections.defaultdict(list)
for c in cm['chars']: gops[c['name']].append(c)
for o in prts['operators']:
    gl = gops.get(o['name'])
    if not gl: issues['op_missing_in_gamedata'].append(o['name']); continue
    g = gl[0]
    if g['chessLevel'] != o['tier_from_table']:
        issues['op_tier'].append((o['name'], o['tier_from_table'], g['chessLevel']))
    if set(g['bondNames']) != set(o['bonds']):
        issues['op_bonds'].append((o['name'], o['bonds'], g['bondNames']))
    ca = gd['charChessDataDict'].get(g['chessId'], {}); cb = gd['charChessDataDict'].get(g['goldenChessId'], {})
    for lbl, pt, gc in (('base', o['trait_base'], ca), ('elite', o['trait_elite'], cb)):
        if not pt and not gc.get('desc'): continue
        if norm(pt) != norm(gc.get('desc')):
            issues['op_trait_' + lbl].append((o['name'], pt, strip(gc.get('desc'))))
        else: ok['op_trait'] += 1
for n in gops:
    if n not in {o['name'] for o in prts['operators']}: issues['op_missing_in_prts'].append(n)

# strategies
gbands = {}
for bid, b in gd['bandDataListDict'].items():
    name = gd['effectInfoDataDict'].get(b['effectId'], {}).get('effectName')
    gbands[name] = (bid, b)
for s in prts['strategies']:
    g = gbands.get(s['name'])
    if not g: issues['strat_missing_in_gamedata'].append(s['name']); continue
    bid, b = g
    if str(b['totalHp']) != str(s['hp']): issues['strat_hp'].append((s['name'], s['hp'], b['totalHp']))
    gdesc = re.sub(r'^【[^】]*】', '', norm(b['bandDesc']))
    if norm(s['effect']) != gdesc: issues['strat_effect'].append((s['name'], s['effect'], gdesc))
    else: ok['strat_effect'] += 1
    gi = gbl['bandDataDict'].get(bid, {})
    if gi.get('bandName') and gi['bandName'] != s['initiator']:
        issues['strat_initiator'].append((s['name'], s['initiator'], gi.get('bandName')))
for n in gbands:
    if n not in {s['name'] for s in prts['strategies']}: issues['strat_missing_in_prts'].append(n)

# equipment
geq = {e['name']: e for e in cm['equips']}
for e in prts['equipment']:
    g = geq.get(e['name'])
    if not g: issues['equip_missing_in_gamedata'].append(e['name']); continue
    if str(g['itemLevel']) != str(e['tier']): issues['equip_tier'].append((e['name'], e['tier'], g['itemLevel']))
    if str(g['purchasePrice']) != str(e['price']): issues['equip_price'].append((e['name'], e['price'], g['purchasePrice']))
    else: ok['equip_price'] += 1
for n in geq:
    if n not in {e['name'] for e in prts['equipment']}: issues['equip_missing_in_prts'].append(n)

import os
os.makedirs('raw/crossval', exist_ok=True)
json.dump({'ok': ok, 'issues': issues}, open('raw/crossval/crossval_guicheng.json', 'w'), ensure_ascii=False, indent=1)
print('OK', dict(ok))
for k, v in issues.items():
    print('##', k, len(v))
    for x in v[:6]: print('   ', json.dumps(x, ensure_ascii=False)[:400])
