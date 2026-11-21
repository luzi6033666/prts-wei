"""agy step of the 多盟约流派 pipeline: read archetype names + their 攻略动态 claims, return bonds / strategy / conversions.

agy only proposes; scripts/build/build_multi_bond.py re-checks every bond, strategy and conversion against the archetype
name and the verbatim claims before anything is published. Standard library only (runs under system python3).
"""
from __future__ import annotations

import collections
import json
import os

PROMPT = """只读取当前目录下的 archetypes.txt（用 read_file，文件较长请分段读完）。不要联网，不要使用文件以外的知识，不要编造。

文件里是明日方舟「卫戍协议·规程」玩家社区的流派名，以及每个流派下从帖子中抽出的结论（概括 ｜ 原文引文）。
任务：对每个流派名，判断它由哪几个盟约组成、用什么策略、提到了哪些“转职”。

规则：
- bonds：只能用文件开头“盟约名”里的名字。依据可以是流派名本身（玩家缩写：精=精准，灵=灵巧，奥=奥术，远=远见，聚=聚合，坚=坚守，迅=迅捷，
  卡=卡西米尔，莱=莱塔尼亚，萨=萨尔贡，叙=叙拉古，谢=谢拉格，伊=伊比利亚，乌=乌萨斯，维=维多利亚，炎=炎，阿/鱼=阿戈尔；“精灵奥”=精准+灵巧+奥术）
  或结论原文。拿不准的盟约不要写；整体拿不准就输出空列表。
- strategy：只能用“策略”里的策略名；玩家常用发起人称呼策略（例如“变形者集群”“大变”=策略「变形同构」，“复奏”=发起人为复奏的策略，“森蚺”=发起人为森蚺的策略），
  按文件里的“策略名｜发起人”对照。原文没提到就写 null。
- conversions：结论原文明确写了“X 转 Y / 转职成 Y”的，记 {"op": 干员名或原文写法, "bond": 盟约名, "quote": 原文片段}；没有就空列表。
- isMulti：bonds 有 2 个及以上为 true。
- evidence：一句话说明 bonds/strategy 的依据（流派名缩写还是哪条帖子），要引用帖子 id。

只输出一个 JSON 对象，不要 markdown 代码块，不要其它文字。字符串里引用原文请用「」，不要用英文双引号 "（否则 JSON 会坏）：
{"archetypes":[{"name":"流派名","bonds":["盟约名"],"strategy":"策略名或null","conversions":[],"isMulti":true,"evidence":"…"}]}
文件里的每个流派名都要有一条，顺序与文件一致。"""

MIN_CLAIMS = 2      # an archetype name needs this many claims before it is classified
MAX_PER_RUN = 40    # names per agy call (the first run read 65 names in one go)


def archetype_claims(posts: list[dict]) -> dict[str, list[tuple[str, str, str]]]:
    """archetype name -> [(postId, statement, first quote)] from updates.json posts."""
    by = collections.defaultdict(list)
    for p in posts:
        for c in p['claims']:
            if c.get('archetype'):
                by[c['archetype'].strip()].append((p['postId'], c['statement'], c['quotes'][0]['quote']))
    return by


def new_names(by: dict, done: set[str], min_claims: int = MIN_CLAIMS, limit: int = MAX_PER_RUN) -> list[str]:
    """Names with enough claims that agy has not classified yet, most claims first."""
    names = [n for n, cs in by.items() if len(cs) >= min_claims and n not in done]
    return sorted(names, key=lambda n: (-len(by[n]), n))[:limit]


def build_input(names: list[str], by: dict, bonds: list[dict], strats: list[dict]) -> str:
    lines = ['# 盟约名（只能从这里选）', '、'.join(b['name'] for b in bonds), '',
             '# 策略（策略名｜发起人）', *[f"{s['name']}｜{s.get('initiator') or '未知'}" for s in strats], '',
             '# 流派名与该流派下的结论（[帖子id] 概括 ｜ 原文引文）']
    for n in names:
        lines.append(f'## {n}（{len(by[n])} 条）')
        lines += [f'- [{pid}] {st} ｜ {q}' for pid, st, q in by[n][:8]]
    return '\n'.join(lines) + '\n'


def parse_reply(text: str, names: list[str]) -> list[dict]:
    """agy's JSON → entries for the asked names only, with the expected field types (anything else is dropped)."""
    i, j = text.find('{'), text.rfind('}')
    if i < 0 or j < i:
        raise ValueError('no JSON object in agy reply')
    d = json.loads(text[i:j + 1])
    asked, out, seen = set(names), [], set()
    for a in d.get('archetypes') or []:
        n = (a.get('name') or '').strip()
        if n not in asked or n in seen:
            continue
        bonds = [b for b in a.get('bonds') or [] if isinstance(b, str)]
        strat = a.get('strategy') if isinstance(a.get('strategy'), str) and a.get('strategy') not in ('null', '') else None
        conv = [c for c in a.get('conversions') or [] if isinstance(c, dict) and all(isinstance(c.get(k), str) for k in ('op', 'bond', 'quote'))]
        out.append({'name': n, 'bonds': bonds, 'strategy': strat, 'conversions': conv, 'isMulti': len(bonds) >= 2,
                    'evidence': str(a.get('evidence') or '')})
        seen.add(n)
    return out


def merge(store: dict, entries: list[dict], run_meta: dict) -> dict:
    """Append newly classified names to raw/community/multi_bond/agy_archetypes.json (existing names are never rewritten)."""
    have = {a['name'] for a in store['archetypes']}
    added = [e for e in entries if e['name'] not in have]
    store['archetypes'] += added
    store.setdefault('_meta', {}).setdefault('runs', []).append({**run_meta, 'names': [e['name'] for e in added]})
    return store


def load_json(p: str):
    with open(p, encoding='utf-8') as f:
        return json.load(f)


def save_json(p: str, v) -> None:
    tmp = p + '.tmp'
    with open(tmp, 'w', encoding='utf-8') as f:
        json.dump(v, f, ensure_ascii=False, indent=1)
    os.replace(tmp, p)
