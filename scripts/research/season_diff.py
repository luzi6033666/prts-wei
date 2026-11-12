#!/usr/bin/env python3
"""Diff current season (act3autochess V3_1) against previous (act2autochess final snapshot) using unpacked gamedata."""
import json, re, collections
def strip(s): return re.sub(r'<@[^>]*>|</>|<\$[^>]*>', '', s or '').replace('\\n','\n').strip()
cur = json.load(open('raw/gamedata/autochess_current.json'))['season']['V3_1']
prv_all = json.load(open('raw/gamedata/autochess_mengyue_act2autochess.json'))
def find(d, key):
    if isinstance(d, dict):
        if key in d: return d
        for v in d.values():
            r = find(v, key)
            if r is not None: return r
    return None
prv = find(prv_all, 'bondInfoDict')
cmc = json.load(open('raw/gamedata/char_map.json'))['V3_1']
cmp_ = json.load(open('raw/gamedata/char_map_mengyue.json'))
cmp_ = cmp_.get('act2autochess', cmp_)
out = {}
# bonds
cb = {b['bondId']: b for b in cur['bondInfoDict'].values()}
pb = {b['bondId']: b for b in prv['bondInfoDict'].values()}
out['bonds_added'] = [cb[k]['name'] for k in cb if k not in pb]
out['bonds_removed'] = [pb[k]['name'] for k in pb if k not in cb]
chg = []
for k in cb:
    if k not in pb: continue
    a, b = cb[k], pb[k]
    d = {}
    if strip(a['desc']) != strip(b['desc']): d['desc'] = [strip(b['desc']), strip(a['desc'])]
    if a['effectId'] != b['effectId']: d['effectId'] = [b['effectId'], a['effectId']]
    if a['activeCount'] != b['activeCount']: d['activeCount'] = [b['activeCount'], a['activeCount']]
    ea = cur['effectBuffInfoDataDict'].get(a['effectId']); eb = prv['effectBuffInfoDataDict'].get(b['effectId'])
    if json.dumps(ea, sort_keys=True) != json.dumps(eb, sort_keys=True): d['blackboard_changed'] = True
    if d: chg.append({'bond': a['name'], **d})
out['bonds_changed'] = chg
# operators by charId+tmpl
def opkey(c): return (c['charId'], c.get('tmplId'))
co = {opkey(c): c for c in cmc['chars'] if c['charId']}
po = {opkey(c): c for c in cmp_['chars'] if c['charId']}
out['ops_added'] = sorted(co[k]['name'] for k in co if k not in po)
out['ops_removed'] = sorted(po[k]['name'] for k in po if k not in co)
oc = []
for k in co:
    if k not in po: continue
    a, b = co[k], po[k]
    d = {}
    if a['chessLevel'] != b['chessLevel']: d['tier'] = [b['chessLevel'], a['chessLevel']]
    if sorted(a['bondNames']) != sorted(b['bondNames']): d['bonds'] = [b['bondNames'], a['bondNames']]
    da = strip(cur['charChessDataDict'][a['chessId']]['desc']); pc = prv['charChessDataDict'][b['chessId']]; db = strip(pc.get('desc') or ' / '.join(prv['garrisonDataDict'][g]['garrisonDesc'] for g in (pc.get('garrisonIds') or []) if g in prv['garrisonDataDict']))
    if da != db: d['trait'] = [db, da]
    if d: oc.append({'op': a['name'], **d})
out['ops_changed'] = oc
out['ops_kept_unchanged'] = len([k for k in co if k in po]) - len(oc)
# strategies
def bands(V):
    return {b['bandId']: (V['effectInfoDataDict'][b['effectId']]['effectName'], strip(b['bandDesc']), b['totalHp']) for b in V['bandDataListDict'].values()}
cs, ps = bands(cur), bands(prv)
out['strat_added'] = [cs[k][0] for k in cs if k not in ps]
out['strat_removed'] = [ps[k][0] for k in ps if k not in cs]
out['strat_changed'] = [{'band': k, 'name': cs[k][0], 'old': ps[k][1:], 'new': cs[k][1:]} for k in cs if k in ps and cs[k] != ps[k]]
# equipment
ce = {e['trapId']: e for e in cmc['equips']}; pe = {e['trapId']: e for e in cmp_['equips']}
out['equip_added'] = [ce[k]['name'] for k in ce if k not in pe]
out['equip_removed'] = [pe[k]['name'] for k in pe if k not in ce]
out['equip_changed'] = [{'name': ce[k]['name'], 'old': [pe[k]['itemLevel'], pe[k]['purchasePrice']], 'new': [ce[k]['itemLevel'], ce[k]['purchasePrice']]} for k in ce if k in pe and (ce[k]['itemLevel'], ce[k]['purchasePrice']) != (pe[k]['itemLevel'], pe[k]['purchasePrice'])]
json.dump(out, open('raw/crossval/diff_mengyue2_to_guicheng.json', 'w'), ensure_ascii=False, indent=1)
for k, v in out.items(): print(k, v if isinstance(v, int) else len(v))