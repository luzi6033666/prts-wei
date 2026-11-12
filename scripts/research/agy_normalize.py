#!/usr/bin/env python3
"""Normalise archetype names with agy (classification only, no facts). Writes raw/community/archetype_aliases.json.
Constraint check: every mapping target must be either an existing canonical name or listed in 'new_canonical'."""
import json, os, re, subprocess, collections, tempfile
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
COM = os.path.join(ROOT, 'raw', 'community')
ver = json.load(open(os.path.join(COM, 'agy_extract', 'verified.json'), encoding='utf-8'))
amap_p = os.path.join(COM, 'archetype_aliases.json')
amap = json.load(open(amap_p, encoding='utf-8'))
cur = json.load(open(os.path.join(COM, 'curated_bili.json'), encoding='utf-8'))
canonical = sorted({it['name'] for it in cur['items']} | set(amap.values()))
cnt = collections.Counter(c.get('archetype') for c in ver['claims'] if c.get('archetype'))
todo = [(n, k) for n, k in cnt.most_common() if n not in amap and n not in canonical]
if not todo:
    print('nothing to normalise'); raise SystemExit
samples = {}
for c in ver['claims']:
    a = c.get('archetype')
    if a and len(samples.setdefault(a, [])) < 2: samples[a].append(c['statement'][:60])
lines = [f"- {n}（{k} 条）例：{' / '.join(samples.get(n, []))}" for n, k in todo]
prompt = f"""你在整理明日方舟「卫戍协议·规程」社区流派名。玩家术语：“X本”=调度中心等级；“分队”=策略；复奏分队=二重奏；森蚺分队/大丑/铁皮=暴躁铁皮；“精灵奥”=精准+灵巧+奥术；“大变”=变形者集群策略；“迦拉克隆”“扎针”等是玩家给打法起的外号。

已有规范流派名：
{chr(10).join('- ' + c for c in canonical)}

待归类的流派名（含条数与示例结论）：
{chr(10).join(lines)}

任务：把每个待归类名映射到一个规范流派名。如果确实不属于任何已有流派、且是一个独立打法，可以新建规范名（简短、用玩家常用叫法），但必须列在 new_canonical 里。不要使用任何工具，不要联网。
只输出 JSON：{{"mapping": {{"待归类名": "规范名", ...}}, "new_canonical": ["..."]}}"""
with tempfile.TemporaryDirectory() as td:
    r = subprocess.run(['agy', '-p', prompt, '--model', 'gemini-3.8-flash-medium', '--output-format', 'text', '--dangerously-skip-permissions'], cwd=td, capture_output=True, text=True, timeout=1200)
m = re.search(r'\{[\s\S]*\}', r.stdout)
d = json.loads(m.group(0))
allowed = set(canonical) | set(d.get('new_canonical', []))
ok = {k: v for k, v in d['mapping'].items() if k in cnt and v in allowed}
bad = {k: v for k, v in d['mapping'].items() if k not in ok}
amap.update(ok)
json.dump(amap, open(amap_p, 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
print('mapped', len(ok), 'rejected', bad, 'new canonical', d.get('new_canonical'))
