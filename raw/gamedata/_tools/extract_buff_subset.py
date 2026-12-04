
import json, hashlib, re, sys, os, datetime
# usage: extract_buff_subset.py <path to zh_CN/gamedata/battle/buff_template_data.json at the pinned commit>
RAWGD=os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
BT=sys.argv[1] if len(sys.argv)>1 else '/tmp/kg/buff_template_data.json'
d=json.load(open(BT))
raw=open(BT,'rb').read()
ac=json.load(open(os.path.join(RAWGD,'autochess_current.json')))
COMMIT=ac['_meta']['commit']
sys.path.insert(0, os.path.join(os.path.dirname(os.path.dirname(RAWGD)), 'scripts', 'build'))
import versions
v=ac['season'][versions.current(ac)['id']]  # the version block in force (scripts/build/versions.py)
roots=set()
outer=set()
for eid,lst in v['effectBuffInfoDataDict'].items():
    for e in lst:
        outer.add(e['key'])
        for bb in e['blackboard']:
            if bb.get('valueStr') and isinstance(bb['valueStr'],str):
                roots.add(bb['valueStr'])
            # dotted keys like 'xxx[enemy].atk' handled below
            k=bb['key']
            if '.' in k: roots.add(k.split('.')[0])
# garrison data
for gid,g in v['garrisonDataDict'].items():
    s=json.dumps(g)
    for m in re.findall(r'"(act\dv?autochess_[^"]+)"',s): roots.add(m)
# keys referenced anywhere in V3_1 (equipment/strategy/garrison blackboards), e.g. attr_common_global_buff
for m in re.findall(r'"valueStr": "([^"]+)"', json.dumps(v)):
    if m in d: roots.add(m)
pre=[k for k in d if re.search(r'autochess',k,re.I)]
roots |= set(pre)
roots |= {k for k in outer if k in d}
found={k for k in roots if k in d}
# closure
def refs(obj,acc):
    if isinstance(obj,dict):
        for kk,vv in obj.items():
            if kk in ('templateKey','buffKey','_templateKey','_buffKey','_cardBuffKey') and isinstance(vv,str) and vv in d: acc.add(vv)
            refs(vv,acc)
    elif isinstance(obj,list):
        for x in obj: refs(x,acc)
todo=list(found); seen=set(found)
while todo:
    k=todo.pop(); acc=set(); refs(d[k],acc)
    for a in acc:
        if a not in seen: seen.add(a); todo.append(a)
sub={k:d[k] for k in sorted(seen)}
missing=sorted(k for k in roots if k not in d and ('autochess' in k or k in outer))
out={'_meta':{'source_repo':'https://github.com/Kengxxiao/ArknightsGameData','commit':COMMIT,'file':'zh_CN/gamedata/battle/buff_template_data.json','raw_url':'https://raw.githubusercontent.com/Kengxxiao/ArknightsGameData/'+COMMIT+'/zh_CN/gamedata/battle/buff_template_data.json','full_file_sha256':hashlib.sha256(raw).hexdigest(),'full_file_bytes':len(raw),'full_file_templates':len(d),'accessed':datetime.date.today().isoformat()+' UTC+8','subset_rule':'templates whose key contains "autochess", any template key referenced as a blackboard valueStr anywhere in activity_table V3_1 (bond/equipment/strategy/garrison effects), and their templateKey/buffKey closure','subset_count':len(sub),'referenced_but_absent':missing,'outer_effect_keys_not_templates':sorted(k for k in outer if k not in d)},'templates':sub}
json.dump(out,open(os.path.join(RAWGD,'buff_template_autochess_subset.json'),'w'),ensure_ascii=False,indent=1)
print(len(sub),'absent:',len(missing),missing[:80])
print('outer non-template',sorted(k for k in outer if k not in d))
print('outer template',sorted(k for k in outer if k in d))