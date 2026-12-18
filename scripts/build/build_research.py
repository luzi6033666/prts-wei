#!/usr/bin/env python3
"""Publish the community research layer (grade D) into data/curated/<season>/.

  raw/community/research/core_bond_stacks.json -> data/curated/<season>/core-bond-stacks.json
  raw/community/research/run_guides.json       -> data/curated/<season>/run-guides.json

Nothing is rewritten: the research files are copied as they are, after every quote has been re-checked
to be a contiguous substring of raw/community/corpus/corpus_index.json[postId].text (the build aborts
otherwise). Two lookup tables are added so that pages never have to read raw/:
  sources  postId -> {url, title, author, date, platform}   (straight from corpus_index, never templated)
  opRefs   (run guides only) operator name -> entity reference, taken from the same archetype's
           guides.json lineups / key_operators (already reviewed), else an exact operators.json / diy.json
           name match, else unresolved (id = null). Names are never guessed.

Usage: python3 scripts/build/build_research.py [--check]
"""
import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
SEASON = 'regulation-s1'
RESEARCH = ROOT / 'raw' / 'community' / 'research'
CORPUS = ROOT / 'raw' / 'community' / 'corpus' / 'corpus_index.json'
CURATED = ROOT / 'data' / 'curated' / SEASON
SEASON_DIR = ROOT / 'data' / 'seasons' / SEASON
PLATFORM = {'skland': '森空岛', 'skimg': '森空岛（图片 AI 转录）', 'bili': 'B 站'}


def load(p):
    return json.loads(Path(p).read_text(encoding='utf-8'))


def iter_cites(node):
    """Yield every {postId, quote} object anywhere in the tree."""
    if isinstance(node, dict):
        if 'postId' in node and 'quote' in node:
            yield node
        for v in node.values():
            yield from iter_cites(v)
    elif isinstance(node, list):
        for v in node:
            yield from iter_cites(v)


def verify_quotes(doc, corpus, label):
    """Return the list of problems; empty means every quote is verbatim."""
    bad = []
    for c in iter_cites(doc):
        post = corpus.get(c['postId'])
        if post is None:
            bad.append(f"{label}: 语料中没有帖子 {c['postId']}")
        elif not c['quote'] or c['quote'] not in (post.get('text') or ''):
            bad.append(f"{label}: 引文不是 {c['postId']} 正文的连续子串：{c['quote'][:40]}")
    return bad


def sources_for(doc, corpus, extra_ids=()):
    ids = sorted({c['postId'] for c in iter_cites(doc)} | set(extra_ids))
    out = {}
    for pid in ids:
        post = corpus[pid]
        out[pid] = {
            'url': post.get('url'), 'title': post.get('title'), 'author': post.get('author'),
            'date': post.get('date'), 'platform': PLATFORM.get(pid.split(':', 1)[0], pid.split(':', 1)[0]),
        }
    return out


def check_core_bond_stacks(doc, bonds):
    by_id = {b['id']: b for b in bonds}
    bad = []
    for bid, v in doc.items():
        if bid == '_meta':
            continue
        b = by_id.get(bid)
        if not b or b['kind'] != 'core' or b['name'] != v.get('name'):
            bad.append(f'core-bond-stacks: {bid} 不是本赛季核心盟约或名称不符')
        for p in v.get('pairs', []):
            a = by_id.get(p['additionalBondId'])
            if not a or a['kind'] != 'additional' or a['name'] != p.get('name'):
                bad.append(f"core-bond-stacks: {bid} 的搭配 {p['additionalBondId']} 不是附加盟约或名称不符")
            if p.get('evidenceLevel') not in ('strong', 'weak'):
                bad.append(f"core-bond-stacks: {bid}×{p['additionalBondId']} evidenceLevel 非 strong/weak")
            if not p.get('quotes'):
                bad.append(f"core-bond-stacks: {bid}×{p['additionalBondId']} 没有引文")
    return bad


def op_refs(archetype, guide, op_by_name, diy_by_name):
    """name -> reference for every operator name used by this archetype's run guide."""
    known = {}
    if guide:
        for l in guide.get('lineups', []):
            for o in l.get('operators', []) + l.get('strategies', []):
                known.setdefault(o['name'], o)
        for k in guide.get('key_operators', []):
            for o in [k.get('op')] + k.get('substitutes', []):
                if o:
                    known.setdefault(o['name'], o)
    names = list((archetype.get('finalLineup') or {}).get('operators', []))
    for g in archetype.get('phaseGrabs', []):
        names += g.get('operators', [])
    out = {}
    for n in dict.fromkeys(names):
        o = known.get(n)
        if o and (o.get('id') or o.get('diy') or o.get('kind')):
            ref = {'id': o.get('id'), 'diy': bool(o.get('diy')), 'via': 'guide'}
            if o.get('kind'):
                ref['kind'] = o['kind']
                ref['entityId'] = o.get('entityId')
            out[n] = ref
        elif n in op_by_name:
            out[n] = {'id': op_by_name[n], 'diy': False, 'via': 'name'}
        elif n in diy_by_name:
            out[n] = {'id': None, 'diy': True, 'via': 'name'}
        else:
            out[n] = {'id': None, 'diy': False, 'via': 'unresolved'}
    return out


def plain_unknown(text):
    """The research notes name the field that was empty (“该流派无 placement 数据”); the page says it in plain words."""
    return re.sub(r'该流派无 [a-zA-Z_]+ 数据', '帖子里没写', text)


def build():
    corpus = load(CORPUS)
    bonds = load(SEASON_DIR / 'bonds.json')
    ops = load(SEASON_DIR / 'operators.json')
    diy_p = SEASON_DIR / 'diy.json'
    diy = load(diy_p).get('candidates', []) if diy_p.exists() else []
    guides = {g['archetypeId']: g for g in load(CURATED / 'guides.json')['items']}
    community_ids = {it['id'] for it in load(CURATED / 'community.json')['items']}

    stacks = load(RESEARCH / 'core_bond_stacks.json')
    runs = load(RESEARCH / 'run_guides.json')
    problems = verify_quotes(stacks, corpus, 'core-bond-stacks') + verify_quotes(runs, corpus, 'run-guides')
    problems += check_core_bond_stacks(stacks, bonds)
    special = list((runs.get('aegirPositioning') or {}).get('specialPosts', {}).keys())
    problems += [f'run-guides: specialPosts 帖子 {p} 不在语料中' for p in special if p not in corpus]
    for a in runs['archetypes']:
        if a['archetypeId'] not in community_ids:
            problems.append(f"run-guides: {a['archetypeId']} 不在 community.json 中")
    if problems:
        raise SystemExit('研究层校验失败：\n  ' + '\n  '.join(problems[:40]))

    op_by_name = {o['name']: o['id'] for o in ops}
    diy_by_name = {c['name']: c['id'] for c in diy}
    for a in runs['archetypes']:
        a['opRefs'] = op_refs(a, guides.get(a['archetypeId']), op_by_name, diy_by_name)
        if a.get('unknown'):
            a['unknown'] = [plain_unknown(u) for u in a['unknown']]

    stacks_out = dict(stacks)
    stacks_out['sources'] = sources_for(stacks, corpus)
    runs_out = dict(runs)
    runs_out['sources'] = sources_for(runs, corpus, special)
    return {'core-bond-stacks.json': stacks_out, 'run-guides.json': runs_out}


def dump(v):
    return json.dumps(v, ensure_ascii=False, indent=1) + '\n'


def main():
    out = build()
    check = '--check' in sys.argv
    stale = []
    for name, v in out.items():
        p = CURATED / name
        text = dump(v)
        if check:
            if not p.exists() or p.read_text(encoding='utf-8') != text:
                stale.append(name)
        else:
            p.write_text(text, encoding='utf-8')
            print('wrote', p.relative_to(ROOT), len(text) // 1024, 'KB')
    if stale:
        raise SystemExit('data/curated 与研究层不一致，请运行 python3 scripts/build/build_research.py：' + '、'.join(stale))
    n_stack = sum(len(p['quotes']) for k, v in out['core-bond-stacks.json'].items() if k not in ('_meta', 'sources') for p in v['pairs'])
    n_run = sum(1 for _ in iter_cites({k: v for k, v in out['run-guides.json'].items() if k != 'sources'}))
    unresolved = sorted({n for a in out['run-guides.json']['archetypes'] for n, r in a['opRefs'].items() if r['via'] == 'unresolved'})
    print(f'core-bond-stacks: {n_stack} 条引文逐字通过；run-guides: {n_run} 条引文逐字通过；未能对应的干员名 {len(unresolved)}：{"、".join(unresolved) or "无"}')


if __name__ == '__main__':
    main()
