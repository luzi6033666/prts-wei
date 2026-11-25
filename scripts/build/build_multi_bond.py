#!/usr/bin/env python3
"""多盟约流派（grade D）: community archetype names that combine several bonds, from the 攻略动态 claims.

Input
  data/curated/<season>/updates.json            claims (each with a verbatim quote) grouped by their `archetype` name
  raw/community/multi_bond/agy_archetypes.json  agy's reading of every archetype name (bonds / strategy / conversions + evidence),
                                                produced read-only from raw/community/multi_bond/archetypes.txt
Checks (agy's answer is only a proposal; everything kept is re-checked here)
  bond      kept only if the archetype name contains it (full name or the player's one-character abbreviation) or the full
            bond name appears in one of that archetype's claims (statement or quote)
  strategy  kept only if its name, its initiator, a curated alias, or a known nickname (大变 / 大丑) appears in the name or claims
  convert   a conversion mention is kept only if its quote is found in one of the claims (whitespace/punctuation-insensitive)
Selection: >= 2 checked bonds, and either >= 2 of them named in the archetype name, or a conversion strategy
(变形同构 / 暴躁铁皮) — single-bond archetypes with side bonds are already covered by the reviewed playbooks.
Entries with the same bond set and strategy are merged (other names kept as aliases); an entry without strategy joins the
only entry with the same bond set that has one. When agy named no strategy, one named in the archetype name itself is used.
Output: data/curated/<season>/multi-bond.json; missing post sources are registered in sources-extra.json.
usage: build_multi_bond.py [season]
"""
import collections
import json
import os
import re
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
SID = sys.argv[1] if len(sys.argv) > 1 else 'regulation-s1'
S = os.path.join(ROOT, 'data', 'seasons', SID)
CUR = os.path.join(ROOT, 'data', 'curated', SID)
AGY = os.path.join(ROOT, 'raw', 'community', 'multi_bond', 'agy_archetypes.json')

ABBR = {'精': '精准', '灵': '灵巧', '奥': '奥术', '远': '远见', '聚': '聚合', '坚': '坚守', '迅': '迅捷', '卡': '卡西米尔', '莱': '莱塔尼亚',
        '萨': '萨尔贡', '叙': '叙拉古', '谢': '谢拉格', '伊': '伊比利亚', '乌': '乌萨斯', '维': '维多利亚', '炎': '炎', '阿': '阿戈尔', '鱼': '阿戈尔'}
NICK = {'大变': 'strat.band_damaztic', '大丑': 'strat.band_mech'}   # 大变 = 变形者集群（变形同构）; 大丑 = 森蚺分队给的“暴躁铁皮”
CONVERSION_STRATS = {'strat.band_damaztic', 'strat.band_mech'}
PLATFORM_SRC = {'bili': 'src-bili-', 'biliasr': 'src-bili-', 'skland': 'src-skland-', 'skimg': 'src-skland-', 'skimg2': 'src-skland-'}


def jl(p):
    with open(p, encoding='utf-8') as f:
        return json.load(f)


def norm(s):
    return re.sub(r'[\s，。、；：！？,.;:!?“”"\'（）()【】\[\]～~·…—\-]+', '', s or '')


def post_source_id(pid):
    kind, rest = pid.split(':', 1)
    base = rest.rsplit('_', 1)[0] if kind in ('biliasr', 'skimg', 'skimg2') else rest
    return PLATFORM_SRC[kind] + base if kind in PLATFORM_SRC else None


def carried_claims(prev_items, live_ids):
    """Claims of the previous multi-bond.json whose post has left updates.json, keyed by every name of their item.

    updates.json keeps only the newest MAX_PUBLISHED posts (refresh.py), so an archetype whose posts are all older
    would come back with no claims and no sources. Those claims were checked verbatim when published and their posts
    stay in the corpus index, so they are carried over instead of the archetype losing its evidence.
    """
    out = collections.defaultdict(list)
    for it in prev_items:
        old = [c for c in it.get('claims') or [] if c['postId'] not in live_ids]
        for n in [it['name'], *(it.get('aliases') or [])]:
            out[n.strip()] += [c for c in old if c not in out[n.strip()]]
    return out


def main():
    bonds = jl(os.path.join(S, 'bonds.json'))
    bond_id = {b['name']: b['id'] for b in bonds}
    core = {b['id'] for b in bonds if b.get('kind') == 'core'}
    strats = jl(os.path.join(S, 'strategies.json'))
    sname = {s['name']: s['id'] for s in strats}
    names_of = {s['id']: {s['name'], *([s['initiator']] if s.get('initiator') else [])} for s in strats}
    for it in jl(os.path.join(CUR, 'aliases.json'))['items']:
        if str(it.get('entityId', '')).startswith('strat.'):
            names_of.setdefault(it['entityId'], set()).update(it.get('aliases') or [])
    for k, v in NICK.items():
        names_of[v].add(k)
    ops = {o['name']: o['id'] for o in jl(os.path.join(S, 'operators.json'))}

    posts = jl(os.path.join(CUR, 'updates.json'))['posts']
    claims = collections.defaultdict(list)
    for p in posts:
        for c in p['claims']:
            if c.get('archetype'):
                claims[c['archetype'].strip()].append({'postId': p['postId'], 'url': p.get('url'), 'title': p.get('title'), 'author': p.get('author'),
                                                       'date': p.get('date'), 'platform': p.get('platform'), 'type': c['type'],
                                                       'statement': c['statement'], 'quote': c['quotes'][0]['quote']})
    prev_p = os.path.join(CUR, 'multi-bond.json')
    carried = carried_claims(jl(prev_p)['items'] if os.path.exists(prev_p) else [], {p['postId'] for p in posts})
    agy = jl(AGY)
    groups, dropped = {}, collections.Counter()
    for a in agy['archetypes']:
        name = a['name'].strip()
        cs = claims.get(name, [])
        cs = cs + [c for c in carried.get(name, []) if c not in cs]
        if not cs:   # an archetype is only listed with quoted evidence
            dropped['noClaims'] += 1
            continue
        texts = [c['statement'] + ' ' + c['quote'] for c in cs]
        in_name = lambda b: b in name or any(ch in name for ch, full in ABBR.items() if full == b)  # noqa: E731
        kept = []
        for b in a.get('bonds') or []:
            if b in bond_id and (in_name(b) or any(b in t for t in texts)):
                kept.append(b)
            else:
                dropped['bond'] += 1
        sid = sname.get(a.get('strategy') or '')
        if sid and not any(n and (n in name or any(n in t for t in texts)) for n in names_of.get(sid, ())):
            dropped['strategy'] += 1
            sid = None
        if not sid:  # agy gave none: take a strategy only when the archetype NAME itself names it (name / initiator / nickname, >= 2 chars)
            hits = [x for x, ns in names_of.items() if any(n and len(n) >= 2 and n in name for n in ns)]
            sid = hits[0] if len(hits) == 1 else None
        named = sum(1 for b in kept if in_name(b))
        if len(kept) < 2 or not (named >= 2 or sid in CONVERSION_STRATS):
            continue
        convs = []
        for c in a.get('conversions') or []:
            q = norm(c.get('quote'))
            hit = next((x for x in cs if q and (q in norm(x['quote']) or q in norm(x['statement']))), None)
            if hit and c.get('bond') in bond_id:
                convs.append({'op': c.get('op'), 'opId': ops.get(c.get('op')), 'bondId': bond_id[c['bond']], 'quote': c['quote'], 'postId': hit['postId']})
            else:
                dropped['conversion'] += 1
        order = sorted(kept, key=lambda b: (bond_id[b] not in core, name.find(b) if b in name else 99))
        key = (tuple(sorted(bond_id[b] for b in kept)), sid)
        g = groups.setdefault(key, {'names': [], 'bondIds': [bond_id[b] for b in order], 'strategyId': sid, 'claims': [], 'conversions': [], 'evidence': []})
        g['names'].append((len(cs), name))
        g['claims'] += [c for c in cs if c not in g['claims']]
        g['conversions'] += convs
        g['evidence'].append(name + '：' + a.get('evidence', ''))

    # an entry without strategy joins the entry with the same bond set when exactly one such entry has a strategy
    for key in [k for k in groups if k[1] is None]:
        same = [k for k in groups if k[0] == key[0] and k[1] is not None]
        if len(same) == 1:
            g, h = groups.pop(key), groups[same[0]]
            h['names'] += g['names']
            h['claims'] += [c for c in g['claims'] if c not in h['claims']]
            h['conversions'] += g['conversions']
            h['evidence'] += g['evidence']

    extra_p = os.path.join(CUR, 'sources-extra.json')
    extra = jl(extra_p)
    have = {x['id'] for x in extra}
    post_by_id = {p['postId']: p for p in posts}
    added = 0
    items = []
    for (bids, sid), g in sorted(groups.items(), key=lambda kv: -len(kv[1]['claims'])):
        names = [n for _, n in sorted(g['names'], reverse=True)]
        srcs = []
        for c in g['claims']:
            src = post_source_id(c['postId'])
            if not src:
                continue
            if src not in have:
                p = post_by_id.get(c['postId']) or c   # a carried claim has the post fields itself
                extra.append({'id': src, 'name': f"{p.get('platform') or ''} · {p.get('title') or '无标题'} · {p.get('author') or '佚名'}",
                              'url': (p.get('url') or '').split('?')[0] or None, 'type': 'player_video' if src.startswith('src-bili-') else 'player_post',
                              'version': p.get('date'), 'grade': 'D', 'accessedAt': p.get('addedAt'), 'note': '攻略动态定期检索收录（agy 抽取，引文逐字核对）'})
                have.add(src)
                added += 1
            if src not in [s['sourceId'] for s in srcs]:
                srcs.append({'sourceId': src, 'ref': c['postId']})
        slug = '_'.join(b.split('.', 1)[1].replace('Ship', '') for b in sorted(bids)) + ('.' + sid.split('.', 1)[1] if sid else '')
        items.append({'id': 'multi.' + slug, 'name': names[0], 'aliases': names[1:], 'bondIds': g['bondIds'], 'strategyId': sid,
                      'conversions': g['conversions'], 'claims': sorted(g['claims'], key=lambda c: (c['date'] or '', c['postId']), reverse=True),
                      'evidence': g['evidence'], 'confidence': 'D', 'sources': srcs})
    out = {'_meta': {'grade': 'D', 'from': 'updates.json claims + raw/community/multi_bond/agy_archetypes.json (' + agy['_meta']['model'] + ', ' + agy['_meta']['at'] + ')',
                     'note': '玩家社区里由多个盟约组成的流派。盟约组合与策略由 agy 从流派名和结论原文读出，再逐项核对（盟约须出现在流派名或结论里，策略须以名称/发起人/昵称出现）；'
                             '自动整理，未经人工复查。结论与引文同攻略动态。',
                     'dropped': dict(dropped)}, 'items': items}
    with open(os.path.join(CUR, 'multi-bond.json'), 'w', encoding='utf-8') as f:
        json.dump(out, f, ensure_ascii=False, indent=1)
    if added:
        with open(extra_p, 'w', encoding='utf-8') as f:
            json.dump(extra, f, ensure_ascii=False, indent=1)
    print(f'{len(items)} multi-bond archetypes; sources added {added}; dropped {dict(dropped)}')
    for it in items:
        print(' ', it['id'], it['name'], it['aliases'], len(it['claims']), 'claims', len(it['conversions']), 'conv')


if __name__ == '__main__':
    main()
