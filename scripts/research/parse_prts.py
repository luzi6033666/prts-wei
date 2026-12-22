#!/usr/bin/env python3
"""Parse PRTS "PRTS盟约记录" wikitext into structured raw JSON (P0 inventory).
Usage: python3 scripts/research/parse_prts.py raw/guicheng_record.wiki out.json
"""
import json, re, sys

def find_templates(text, name):
    """Return list of raw inner bodies of {{name|...}} with brace matching."""
    out, i, key = [], 0, '{{' + name
    while True:
        i = text.find(key, i)
        if i < 0:
            return out
        j, depth = i, 0
        while j < len(text):
            if text.startswith('{{', j):
                depth += 1; j += 2; continue
            if text.startswith('}}', j):
                depth -= 1; j += 2
                if depth == 0:
                    break
                continue
            j += 1
        out.append((i, text[i + len(key):j - 2]))
        i = j

def split_params(body):
    parts, depth, cur, k = [], 0, '', 0
    while k < len(body):
        if body.startswith('{{', k): depth += 1; cur += '{{'; k += 2; continue
        if body.startswith('}}', k): depth -= 1; cur += '}}'; k += 2; continue
        if body.startswith('[[', k): depth += 1; cur += '[['; k += 2; continue
        if body.startswith(']]', k): depth -= 1; cur += ']]'; k += 2; continue
        c = body[k]
        if c == '|' and depth == 0:
            parts.append(cur); cur = ''
        else:
            cur += c
        k += 1
    parts.append(cur)
    params = {}
    for p in parts[1:]:
        if '=' in p:
            a, b = p.split('=', 1)
            params[a.strip()] = b.strip()
    return params

def clean(s):
    if s is None:
        return None
    prev = None
    while prev != s:
        prev = s
        s = re.sub(r'\{\{color\|[^|{}]*\|([^{}]*)\}\}', r'\1', s)
        s = re.sub(r'\{\{术语\|[^|{}]*\|([^{}]*)\}\}', r'\1', s)
        s = re.sub(r'\{\{popup\|([^|{}]*)\|[^{}]*\}\}', r'\1', s)
        s = re.sub(r'\{\{干员头像\|([^|{}]*)(\|[^{}]*)?\}\}', r'\1', s)
        s = re.sub(r'\{\{敌人头像\|([^|{}]*)(\|[^{}]*)?\}\}', r'\1', s)
    s = re.sub(r'<br\s*/?>', '\n', s)
    s = re.sub(r"'''?", '', s)
    s = re.sub(r'\[\[(?:[^|\]]*\|)?([^\]]*)\]\]', r'\1', s)
    s = re.sub(r'<!--.*?-->', '', s, flags=re.S)
    return s.strip()

TIER = {'Ⅰ': 1, 'Ⅱ': 2, 'Ⅲ': 3, 'Ⅳ': 4, 'Ⅴ': 5, 'Ⅵ': 6}

def parse(text):
    sec_core = text.find('=== 核心盟约 ===')
    sec_add = text.find('=== 附加盟约 ===')
    res = {'bonds': [], 'operators': [], 'strategies': [], 'equipment': [], 'jibian': []}
    for pos, body in find_templates(text, '卫戍协议/盟约'):
        p = split_params(body)
        members = []
        for m in re.finditer(r'\{\{干员头像\|([^|{}]+)\|[^{}]*?extext=(?:\{\{color\|[^|]*\|)?([^|{}]+)', p.get('干员', '')):
            label = m.group(2).strip()
            members.append({'name': m.group(1), 'tier': TIER.get(label), 'special_label': None if label in TIER else label})
        comment = re.search(r'<!--(bondeffect[^>]*?)-->', text[pos:pos + len(body) + 400])
        res['bonds'].append({
            'name': p.get('盟约'), 'kind': 'core' if sec_core <= pos < sec_add else 'additional',
            'activation_count': p.get('人数'), 'effect': clean(p.get('效果')), 'effect_raw': p.get('效果'),
            'members': members, 'internal_comment': comment.group(1) if comment else None})
    # operators: tier from preceding header "Ⅹ阶干员"
    headers = [(m.start(), TIER[m.group(1)]) for m in re.finditer(r'([ⅠⅡⅢⅣⅤⅥ])\}\}阶干员', text)]
    for pos, body in find_templates(text, '卫戍协议/参战干员'):
        p = split_params(body)
        tier = None
        for hp, t in headers:
            if hp < pos: tier = t
        res['operators'].append({
            'name': p.get('干员'), 'tier_from_table': tier,
            'bonds': [p[k] for k in ('盟约1', '盟约2', '盟约3') if p.get(k)],
            'trait_type': p.get('特质类型'), 'trait_base': clean(p.get('特质1')), 'trait_elite': clean(p.get('特质2')),
            'extra_params': {k: v for k, v in p.items() if k not in ('干员', '盟约1', '盟约2', '盟约3', '特质类型', '特质1', '特质2')}})
    for pos, body in find_templates(text, ':卫戍协议/策略'):
        p = split_params(body)
        res['strategies'].append({'initiator': p.get('发起人'), 'name': p.get('策略'), 'hp': p.get('血量'),
                                  'effect': clean(p.get('效果')), 'unlock': clean(p.get('解锁条件')),
                                  'note': clean(p.get('备注'))})
    for pos, body in find_templates(text, ':卫戍协议/道具'):
        p = split_params(body)
        res['equipment'].append({'type': p.get('类型'), 'tier': p.get('等阶'), 'name': p.get('名称'),
                                 'price': p.get('售价'), 'effect': clean(p.get('效果')),
                                 'description': clean(p.get('描述')), 'note': clean(p.get('备注'))})
    # jibian: bold titles followed by effect cell
    js = text.find('==机变阶段=='); je = text.find('== 装备数据库 ==')
    if js >= 0:
        seg = text[js:je if je > 0 else len(text)]
        # editors park rows in a comment (12-22: 11 悬赏 “never seen in the game”): readers do not see them, neither do we
        seg = re.sub(r'<!--.*?-->', '', seg, flags=re.S)
        sub = None
        pending = None
        for line in seg.split('\n'):
            if sub and '联合增益' in sub:
                m = re.match(r'\| (?:width=\d+% \| )?(.*)', line)
                if line.startswith('|-') or not m:
                    continue
                if pending is None:
                    pending = clean(m.group(1))
                else:
                    res['jibian'].append({'group': sub, 'name': pending, 'effect': clean(m.group(1))}); pending = None
                continue
            m = re.match(r'!colspan=2 \| (.*)', line)
            if m: sub = m.group(1).strip(); continue
            m = re.match(r"\| (?:style=[^|]*\| )?'''(.+?)'''\s*$", line)
            if m: res['jibian'].append({'group': sub, 'name': clean(m.group(1)), 'effect': None}); continue
            m = re.match(r'\| style=(?:width:58%;)?padding:15px \| (.*)', line)
            if m and res['jibian'] and res['jibian'][-1]['effect'] is None:
                res['jibian'][-1]['effect'] = clean(m.group(1))
    return res

if __name__ == '__main__':
    data = parse(open(sys.argv[1]).read())
    json.dump(data, open(sys.argv[2], 'w'), ensure_ascii=False, indent=1)
    print({k: len(v) for k, v in data.items()})