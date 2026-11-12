
import json, sys
sub=json.load(open('/root/prts-wei/raw/gamedata/buff_template_autochess_subset.json'))['templates']
SKIP={'$type'}
BUFF_DEF={'loadFromDB':False,'isDurableBuff':True,'isDamageMissable':False,'isSilenceable':False,'isStunnable':False,'isFreezable':False,'isLevitatable':False,'isGroundBoundable':False,'statusResistable':'AUTOMATIC','disableOverride':False,'overrideKey':None,'refreshRemainingTimeWhenStackMax':False,'clearAllStackCntWhenTimeUp':False,'maxValidStackCnt':-1,'independentCharacterSource':False,'overrideEffectKey':'','overrideOnEventPriority':False,'onEventPriority':'DEFAULT','audioSignal':None,'takeSnapshotWhenExtend':False,'remainingTimeKey':None,'triggerLifeType':'IMMEDIATELY','triggerCnt':0,'waitFirstTriggerInterval':True,'firstTriggerInterval':-1.0,'priority':-1,'priorityBBKeys':[],'stripBlackboardParamsWithBuffKey':False,'enableInitDirectionFromSource':False}
def short(t): return t.split('+')[-1].split(',')[0] if t else '?'
def isnode(x): return isinstance(x,dict) and '$type' in x
def fmtval(v):
    if isinstance(v,(dict,list)): return None
    return v
def fmtbuff(b):
    bp=[]
    for bk,bv in b.items():
        if bk=='attributes':
            am=bv.get('attributeModifiers') or []
            if am: bp.append('ATTRMODS='+json.dumps([{x:y for x,y in m.items() if x in ('attributeType','formulaItem','value','loadFromBlackboard')} for m in am],ensure_ascii=False))
            for ak in ('abnormalFlags','abnormalImmunes','abnormalCombos'):
                if bv.get(ak): bp.append(ak+'='+json.dumps(bv[ak]))
            continue
        if bk in BUFF_DEF and BUFF_DEF[bk]==bv: continue
        if bv in (None,'',[]): continue
        if bk=='blackboard': bp.append('bb='+json.dumps({x['key']:(x.get('valueStr') or x.get('value')) for x in bv},ensure_ascii=False)); continue
        bp.append(f'{bk}={bv}')
    return 'BUFF{'+', '.join(bp)+'}'
def render(node,ind,out):
    if isinstance(node,list):
        for n in node: render(n,ind,out); 
        return
    if not isnode(node):
        return
    t=short(node['$type'])
    parts=[]; subs=[]
    for k,v in node.items():
        if k=='$type': continue
        if v in (None,False,'',[],{} ): continue
        if isnode(v) or (isinstance(v,list) and v and isnode(v[0])):
            subs.append((k,v)); continue
        if k=='_targetOptions' and isinstance(v,dict):
            parts.append('targetSide='+str(v.get('targetSide'))); continue
        if k=='_buffs' and isinstance(v,list):
            for b in v: parts.append(fmtbuff(b))
            continue
        if k=='_buff' and isinstance(v,dict):
            parts.append(fmtbuff(v)); continue
        if False:
            b=v; bp=[]
            for bk,bv in b.items():
                if bk=='attributes':
                    am=bv.get('attributeModifiers') or []
                    if am: bp.append('ATTRMODS='+json.dumps(am,ensure_ascii=False))
                    for ak in ('abnormalFlags','abnormalImmunes','abnormalCombos'):
                        if bv.get(ak): bp.append(ak+'='+json.dumps(bv[ak]))
                    continue
                if bk in BUFF_DEF and BUFF_DEF[bk]==bv: continue
                if bv in (None,'',[]): continue
                if bk=='blackboard': bp.append('bb='+json.dumps({x['key']:(x.get('valueStr') or x.get('value')) for x in bv},ensure_ascii=False)); continue
                bp.append(f'{bk}={bv}')
            parts.append('BUFF{'+', '.join(bp)+'}'); continue
        if isinstance(v,(dict,list)): parts.append(f'{k}={json.dumps(v,ensure_ascii=False)}')
        else: parts.append(f'{k}={v}')
    out.append('  '*ind+t+' '+' '.join(parts))
    for k,v in subs:
        out.append('  '*(ind+1)+'<'+k+'>')
        render(v,ind+2,out)
def summarize(key):
    tpl=sub[key]; out=[f'##### {key}  (effectKey={tpl.get("effectKey")!r}, prio={tpl.get("onEventPriority")})']
    for ev,acts in (tpl.get('eventToActions') or {}).items():
        out.append(' @'+ev); render(acts,1,out)
    return '\n'.join(out)
if __name__=='__main__':
    import re
    pat=re.compile(sys.argv[1])
    for k in sorted(sub):
        if pat.search(k): print(summarize(k)); print()