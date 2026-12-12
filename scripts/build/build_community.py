#!/usr/bin/env python3
"""Build data/curated/<season>/community.json (grade D) from community research and register sources.

Inputs
  raw/community/curated_bili.json   lead-curated summaries; every claim cites a Bilibili video (real BV, date, author)
  raw/community/bili_videos.json    video metadata collected by scripts/research/bili_search.py (public API)
  raw/community/agy_*.out           agy (Antigravity CLI) web-search outputs (JSON). Sources without a concrete URL
                                    (search-summary placeholders / redirects / domain only) are DROPPED, and items
                                    left without any concrete source are not published.
"""
import glob, hashlib, json, os, re, sys

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
SEASON = next((a for a in sys.argv[1:] if not a.startswith('--')), 'regulation-s1')
SEASON_START = '2026-11-08'
SD = os.path.join(ROOT, 'data', 'seasons', SEASON)
CUR = os.path.join(ROOT, 'data', 'curated', SEASON)


def jl(p):
    with open(p, encoding='utf-8') as f:
        return json.load(f)


def extract_json(text):
    text = re.sub(r'^```(?:json)?|```$', '', text.strip(), flags=re.M).strip()
    start = text.find('{')
    while start >= 0:
        depth, in_s, esc = 0, False, False
        for i in range(start, len(text)):
            ch = text[i]
            if in_s:
                if esc:
                    esc = False
                elif ch == '\\':
                    esc = True
                elif ch == '"':
                    in_s = False
                continue
            if ch == '"':
                in_s = True
            elif ch == '{':
                depth += 1
            elif ch == '}':
                depth -= 1
                if depth == 0:
                    try:
                        d = json.loads(text[start:i + 1])
                        if isinstance(d, dict) and 'archetypes' in d:
                            return d
                    except json.JSONDecodeError:
                        pass
                    break
        start = text.find('{', start + 1)
    return None


bonds = jl(os.path.join(SD, 'bonds.json'))
ops = jl(os.path.join(SD, 'operators.json'))
strats = jl(os.path.join(SD, 'strategies.json'))
by_name = {}
for b in bonds:
    by_name[('bond', b['name'])] = b['id']
for o in ops:
    by_name[('op', o['name'])] = o['id']
    by_name.setdefault(('op', o['name'].strip('“”"')), o['id'])
for s in strats:
    by_name[('strat', s['name'])] = s['id']
    if s.get('initiator'):
        by_name.setdefault(('strat', s['initiator']), s['id'])
alias_file = os.path.join(CUR, 'aliases.json')
if os.path.exists(alias_file):
    for it in jl(alias_file).get('items', []):
        eid = it.get('entityId')
        if not eid:
            continue  # combo aliases (e.g. 精灵奥 = several bonds) have entityIds only
        kind = eid.split('.')[0]
        if kind in ('bond', 'op', 'strat'):
            for a in it.get('aliases', []):
                by_name.setdefault((kind, a), eid)


def resolve(kind, x):
    if isinstance(x, str):
        x = {'raw': x, 'normalized': None}
    for key in (x.get('normalized'), x.get('raw')):
        if not key:
            continue
        key = re.sub(r'[（(].*?[)）]', '', key).strip('【】 ')
        if (kind, key) in by_name:
            return {'raw': x.get('raw') or key, 'id': by_name[(kind, key)]}
    return {'raw': x.get('raw') or x.get('normalized'), 'id': None}


def concrete_url(u):
    """Accept only Bilibili video URLs whose BV id was independently verified via the public API."""
    if not u or '重定向' in u or 'redirect' in u.lower() or '（' in u:
        return False
    m = re.match(r'https?://(?:www\.)?bilibili\.com/video/(BV[0-9A-Za-z]{10})/?$', u)
    if not m or m.group(1) not in VERIFIED_BV:
        return False
    m = re.match(r'https?://[^/]+(/.*)?$', u)
    return bool(m and m.group(1) and len(m.group(1)) > 1)


archetypes, tips, tiers, excluded, notes, queries = [], [], [], [], [], []
sources, dropped = {}, []


def reg_generic(srcs):
    out = []
    for s in srcs or []:
        if not concrete_url(s.get('url')):
            dropped.append(s.get('url'))
            continue
        sid = 'src-community-' + hashlib.sha1(s['url'].encode()).hexdigest()[:10]
        sources[sid] = {'id': sid, 'name': f"{s.get('platform') or '社区'} · {s.get('title') or s['url']}" + (f" · {s['author']}" if s.get('author') else ''),
                        'url': s['url'], 'type': 'player', 'version': s.get('date'), 'grade': 'D', 'accessedAt': '2026-11-12',
                        'note': 'agy 检索；玩家经验，未经实测'}
        out.append({'sourceId': sid, 'ref': s.get('type')})
    return out


# agy outputs are NOT published by default: in this project's runs agy produced placeholder and fabricated
# URLs (e.g. non-existent BV ids, NGA tids from 2024). Pass --include-agy to ingest them; even then only
# Bilibili sources whose BV id is present in the independently collected bili_videos.json are accepted.
INCLUDE_AGY = '--include-agy' in sys.argv
_vids_p = os.path.join(ROOT, 'raw', 'community', 'bili_videos.json')
VERIFIED_BV = {v['bvid'] for v in jl(_vids_p)['videos']} if os.path.exists(_vids_p) else set()
agy_files = sorted(glob.glob(os.path.join(ROOT, 'raw', 'community', 'agy_*.out')))
if not INCLUDE_AGY and agy_files:
    notes.append(f'agy 检索输出 {len(agy_files)} 份未发布：其来源链接存在占位或无法核实（含不存在的 BV 号），仅作为原始记录保留在 raw/community/')
for path in (agy_files if INCLUDE_AGY else []):
    job = os.path.basename(path)[4:-4]
    data = extract_json(open(path, encoding='utf-8').read())
    if not data:
        notes.append(f'agy {job}: 输出不是有效 JSON，已跳过')
        continue
    queries += data.get('searched_queries', [])
    excluded += [{**e, 'job': job} for e in data.get('excluded', [])]
    for a in data.get('archetypes', []):
        srcs = reg_generic(a.get('sources'))
        if not srcs:
            continue
        archetypes.append({
            'name': a.get('name'), 'aliases': a.get('aliases') or [], 'job': 'agy_' + job,
            'bonds': [resolve('bond', x) for x in a.get('core_bonds') or []],
            'operators': [{**resolve('op', x), 'role': (x.get('role') if isinstance(x, dict) else None)} for x in a.get('key_operators') or []],
            'strategies': [resolve('strat', x) for x in a.get('strategies') or []],
            'equipment': a.get('equipment') or [], 'timeline': a.get('timeline') or [], 'winCondition': a.get('win_condition'),
            'modes': a.get('difficulty_modes'), 'pros': a.get('pros') or [], 'cons': a.get('cons') or [], 'bosses': a.get('counters_or_bosses'),
            'claims': a.get('claims_numeric') or [], 'agreement': a.get('source_agreement'), 'sources': srcs,
            'datedCurrent': any((s.get('date') or '') >= SEASON_START for s in a.get('sources') or [])})
    for t in data.get('general_tips', []):
        srcs = reg_generic(t.get('sources'))
        if srcs:
            tips.append({'tip': t.get('tip'), 'sources': srcs})
    for t in data.get('strategy_tier_mentions', []):
        srcs = reg_generic(t.get('sources'))
        if srcs:
            tiers.append({'strategy': resolve('strat', t.get('strategy') or {}), 'opinion': t.get('opinion'), 'sources': srcs})

cur_p = os.path.join(ROOT, 'raw', 'community', 'curated_bili.json')
vid_p = os.path.join(ROOT, 'raw', 'community', 'bili_videos.json')
if os.path.exists(cur_p) and os.path.exists(vid_p):
    vids = {v['bvid']: v for v in jl(vid_p)['videos']}
    cur = jl(cur_p)

    def breg(bvs):
        out = []
        for bv in bvs:
            v = vids.get(bv)
            if not v:
                notes.append(f'curated: {bv} 不在 bili_videos.json 中，已跳过')
                continue
            sid = 'src-bili-' + bv
            sources[sid] = {'id': sid, 'name': f"B站 · {v['title']} · {v['author']}", 'url': v['url'], 'type': 'player_video',
                            'version': v['date'], 'grade': 'D', 'accessedAt': '2026-11-12',
                            'note': f"播放 {v.get('play')}；依据标题/简介/置顶评论整理，视频画面与一图流图片未转录"}
            out.append({'sourceId': sid, 'ref': 'video'})
        return out

    for a in cur['items']:
        archetypes.append({
            'name': a['name'], 'aliases': a.get('aliases', []), 'job': 'bili_curated',
            'bonds': [resolve('bond', x) for x in a.get('bonds', [])],
            'operators': [{**resolve('op', x[0]), 'role': x[1]} for x in a.get('operators', [])],
            'strategies': [resolve('strat', x) for x in a.get('strategies', [])],
            'equipment': a.get('equipment', []), 'timeline': a.get('timeline', []), 'winCondition': a.get('winCondition'),
            'modes': None, 'pros': a.get('pros', []), 'cons': a.get('cons', []), 'bosses': None, 'claims': a.get('claims', []),
            'agreement': a.get('agreement'), 'sources': breg(a['sources']),
            'noStrategyInfer': a.get('noStrategyInfer', False),
            'datedCurrent': any(vids.get(b, {}).get('date', '') >= SEASON_START for b in a['sources'])})
    for t in cur.get('strategyOpinions', []):
        tiers.append({'strategy': resolve('strat', t['strategy']), 'opinion': t['opinion'], 'sources': breg(t['sources'])})
    for t in cur.get('tips', []):
        tips.append({'tip': t['tip'], 'sources': breg(t['sources'])})

# ---- agy grounded extraction (every claim verified: post id exists + quote is a verbatim substring) ----
ver_p = os.path.join(ROOT, 'raw', 'community', 'agy_extract', 'verified.json')
idx_p = os.path.join(ROOT, 'raw', 'community', 'corpus', 'corpus_index.json')
claims_out = []
clues = []
if os.path.exists(ver_p) and os.path.exists(idx_p):
    idx = jl(idx_p)
    ver = jl(ver_p)

    def post_src(pid):
        d = idx[pid]
        sid = 'src-' + pid.replace(':', '-')
        if pid.startswith('bili:'):
            name = f"B站 · {d['title']} · {d['author']}"
        elif pid.startswith('skimg:'):
            name = f"森空岛 · {d['title']} · {d['author']}"
        else:
            name = f"森空岛 · {d['title'] or '（无标题帖子）'} · {d['author']}"
        sources[sid] = {'id': sid, 'name': name, 'url': d['url'], 'type': 'player_video' if pid.startswith('bili:') else 'player',
                        'version': d['date'], 'grade': 'D', 'accessedAt': '2026-11-12', 'note': '玩家经验，未经实测' + ('；引文出自帖子图片的 AI 转录，可能有识别错误' if pid.startswith('skimg:') else '')}
        return sid

    def key(n):
        return re.sub(r'[\s（）()流派打法分队队阵容]', '', n or '')

    def similar(a, b):
        ka, kb = key(a), key(b)
        if not ka or not kb: return False
        if ka == kb: return True
        if (ka in kb or kb in ka) and min(len(ka), len(kb)) / max(len(ka), len(kb)) >= 0.6: return True
        sa, sb = set(ka), set(kb)
        return len(sa & sb) / len(sa | sb) >= 0.75

    op_by_id = {o['id']: o for o in ops}

    equips = jl(os.path.join(SD, 'equipment.json'))
    eq_by_name = {e['name']: e for e in equips}
    bond_by_id = {b['id']: b for b in bonds}

    def db_check(c):
        """For claims about an operator / bond / equipment that quote '+N' numbers, check them against the database text."""
        subj = c.get('subject')
        if not subj:
            return None
        ref = resolve('op', subj)
        if ref['id']:
            o = op_by_id[ref['id']]
            text, kind, eid = (o['trait'].get('base') or '') + (o['trait'].get('elite') or ''), 'op', o['id']
        elif resolve('bond', subj)['id']:
            b = bond_by_id[resolve('bond', subj)['id']]
            text, kind, eid = (b['effect'].get('text') or '') + (b['effect'].get('textGame') or ''), 'bond', b['id']
        elif subj.strip('“”「」') in eq_by_name:
            e = eq_by_name[subj.strip('“”「」')]
            text, kind, eid = (e['effect'].get('base') or '') + (e['effect'].get('advanced') or ''), 'equip', e['id']
        else:
            return None
        nums = set(re.findall(r'\+(\d+(?:\.\d+)?)', ' '.join(e['quote'] for e in c['evidence'])))
        if not nums:
            return None
        bad = sorted(n for n in nums if n not in text)  # sorted: byte-reproducible notes
        return {'entityId': eid, 'kind': kind, 'ok': not bad, 'mismatch': bad}

    # strategy subject sanity: agy sometimes names the wrong strategy. If the quote names a strategy's
    # initiator as a team (芬队/芬开局) or its unique <item> (e.g. <信标>), and that disagrees with the
    # subject, use the quoted strategy and keep the agy subject as 'subjectOriginal'.
    _items = {s_['id']: set(re.findall(r'<([^<>]{2,8})>', (s_.get('effect') or '') if isinstance(s_.get('effect'), str) else json.dumps(s_.get('effect'), ensure_ascii=False))) for s_ in strats}
    _uniq = {}
    for sid, its in _items.items():
        for it_ in its:
            _uniq.setdefault(it_, set()).add(sid)
    def quoted_strategy(text):
        hits = set()
        for s_ in strats:
            ini = (s_.get('initiator') or '').strip('“”')
            if ini and re.search(re.escape(ini) + r'(队|开局|分队|策略)', text): hits.add(s_['id'])
        for it_, sids in _uniq.items():
            if len(sids) == 1 and it_.strip('<>') in text and len(it_) >= 2 and it_ not in ('战斗中', '战斗开始时'): hits |= sids
        return hits
    for c in ver['claims']:
        if c['type'] != 'strategy_opinion' and not (c['type'] == 'timeline' and c.get('subject')):
            continue
        cur = resolve('strat', c['subject'])['id'] if c.get('subject') else None
        if c['type'] == 'timeline' and not cur:
            continue
        hits = quoted_strategy(' '.join(e['quote'] for e in c['evidence']) + ' ' + (c.get('archetype') or ''))
        if len(hits) == 1 and cur not in hits:
            new = next(s_ for s_ in strats if s_['id'] in hits)
            notes.append(f"策略主语更正：{c.get('subject')} → {new['name']}（引文点名该策略）：{c['statement'][:30]}")
            c['subjectOriginal'], c['subject'] = c.get('subject'), new['name']
    for c in ver['claims']:
        ev = [{'sourceId': post_src(e['post_id']), 'quote': e['quote']} for e in c['evidence']]
        chk = db_check(c)
        if chk and not chk['ok'] and any(e['post_id'].startswith('skimg:') for e in c['evidence']):
            notes.append(f"丢弃图片转录结论（数值与数据库不符 {chk['mismatch']}）：{c['statement'][:40]}")
            continue
        claims_out.append({'type': c['type'], 'archetype': c.get('archetype'), 'subject': c.get('subject'), 'phase': c.get('phase'),
                           'statement': c['statement'], 'evidence': ev, 'dbCheck': chk,
                           'fromImage': any(e['post_id'].startswith('skimg:') for e in c['evidence']),
                           'subjectRef': (resolve('op', c['subject']) if c.get('subject') else None)})
    # attach to archetypes (curated first), else create new archetype groups
    groups = {}
    alias_p0 = os.path.join(ROOT, 'raw', 'community', 'archetype_aliases.json')
    amap0 = jl(alias_p0) if os.path.exists(alias_p0) else {}
    for c in claims_out:
        if not c['archetype']: continue
        c['archetype'] = amap0.get(c['archetype'], c['archetype'])
        tgt = next((a for a in archetypes if similar(a['name'], c['archetype']) or any(similar(x, c['archetype']) for x in a.get('aliases', []))), None)
        if tgt is None:
            g = groups.setdefault(key(c['archetype']), {'name': c['archetype'], 'claims': []})
            g['claims'].append(c)
        else:
            tgt.setdefault('grounded', []).append(c)
    alias_p = os.path.join(ROOT, 'raw', 'community', 'archetype_aliases.json')
    amap = jl(alias_p) if os.path.exists(alias_p) else {}
    for g in list(groups.values()):
        target = amap.get(g['name'])
        if target:
            tgt = next((a for a in archetypes if a['name'] == target), None)
            if tgt is not None:
                tgt.setdefault('grounded', []).extend(g['claims']); groups.pop(key(g['name'])); continue
            g['name'] = target
    merged_groups = {}
    for g in groups.values():
        m = merged_groups.setdefault(g['name'], {'name': g['name'], 'claims': []})
        m['claims'].extend(g['claims'])
    groups = merged_groups
    clues = []
    for g in groups.values():
        srcs = sorted({e['sourceId'] for c in g['claims'] for e in c['evidence']})
        if len(srcs) < 2:
            clues.extend({**c, 'archetype': g['name']} for c in g['claims'])
            continue
        bnames = [b['name'] for b in bonds if b['name'] in g['name']]
        opref = {}
        for c in g['claims']:
            if c['type'] in ('operator_value', 'timeline') and c.get('subject'):
                rr = resolve('op', c['subject'])
                if rr['id']: opref[rr['id']] = rr
        stref = {}
        for c in g['claims']:
            if c['type'] == 'strategy_opinion' and c.get('subject'):
                rr = resolve('strat', c['subject'])
                if rr['id']: stref[rr['id']] = rr
        archetypes.append({'name': g['name'], 'aliases': [], 'job': 'agy_grounded', 'bonds': [resolve('bond', x) for x in bnames],
                           'operators': [{**v, 'role': None} for v in opref.values()], 'strategies': list(stref.values()),
                           'equipment': [], 'timeline': [], 'winCondition': None, 'modes': None, 'pros': [], 'cons': [], 'bosses': None,
                           'claims': [], 'grounded': g['claims'], 'agreement': '多来源' if len(srcs) > 1 else '单一来源',
                           'sources': [{'sourceId': x, 'ref': 'grounded'} for x in srcs], 'datedCurrent': True})
    for a in archetypes:
        a.setdefault('grounded', [])
        for c in a['grounded']:
            for e in c['evidence']:
                if e['sourceId'] not in {x['sourceId'] for x in a['sources']}:
                    a['sources'].append({'sourceId': e['sourceId'], 'ref': 'grounded'})
    # F1-a: some archetypes carry grounded claims that belong to a DIFFERENT playstyle (a branch),
    # because agy extraction + archetype_aliases re-pointed a whole source group. Tag them by evidence
    # source id (never by index) so the claims page can separate main-line from branch. Annotation only:
    # archetype membership, claim count and community ids are untouched.
    gb_p = os.path.join(ROOT, 'raw', 'community', 'grounded_branches.json')
    gb = jl(gb_p) if os.path.exists(gb_p) else {}
    for a in archetypes:
        cfg = gb.get(a['name'])
        if not cfg:
            continue
        branch_srcs = set(cfg.get('branchSourceIds') or [])
        for c in a['grounded']:
            srcs = {e['sourceId'] for e in c['evidence']}
            c['branch'] = cfg['branchLabel'] if (srcs & branch_srcs) else None
        n = sum(1 for c in a['grounded'] if c.get('branch'))
        if n:
            notes.append(f"分支结论标注：{a['name']} 的 {len(a['grounded'])} 条 grounded 中 {n} 条属分支（按证据来源 id 判定，仅标注不改归属）")
    for c in claims_out:
        if c['type'] == 'strategy_opinion' and c.get('subject'):
            tiers.append({'strategy': resolve('strat', c['subject']), 'opinion': c['statement'], 'sources': [{'sourceId': e['sourceId']} for e in c['evidence']], 'quotes': [e['quote'] for e in c['evidence']]})
    notes.append(f"agy 依据本地语料抽取 {ver['stats']['claims']} 条结论，逐条核对原文引文后保留 {ver['stats']['verified']} 条")

# strategy inferred from archetype name: initiator name (复奏/森蚺/杜遥夜/裁度…) or common nicknames
NICK = {'大丑': '暴躁铁皮', '铁皮': '暴躁铁皮', '优等生': '优等生', '大变': '变形同构', '变形者': '变形同构'}
for a in archetypes:
    have = {x['id'] for x in a['strategies'] if x['id']}
    if a.get('noStrategyInfer'):  # 流派名里的干员名恰好是某策略发起人（如「渡桥」），不要按名字硬套策略
        continue
    for s_ in strats:
        names_ = [s_.get('initiator') or '', s_['name']] + [k for k, v in NICK.items() if v == s_['name']]
        if any(n and len(n) >= 2 and n.strip('“”') in a['name'] for n in names_) and s_['id'] not in have:
            a['strategies'].append({'raw': s_['name'] + '（由流派名推断）', 'id': s_['id']}); have.add(s_['id'])

items = []
for i, a in enumerate(a for a in archetypes if a['sources']):
    items.append({'id': f'community.{i + 1:03d}', **{k: v for k, v in a.items() if k not in ('job', 'noStrategyInfer')}, 'jobs': [a['job']],
                  'confidence': 'D', 'status': 'current' if a['datedCurrent'] else 'unverified_date'})
os.makedirs(CUR, exist_ok=True)
out = {'_meta': {'generatedBy': 'scripts/build/build_community.py',
                 'tool': 'B站公开 API 检索（scripts/research/bili_search.py）+ 人工整理；agy 联网检索结果仅保留带具体 URL 的条目',
                 'grade': 'D', 'note': '社区攻略整理：玩家经验，未经实测；不参与引擎评分，仅作对照展示',
                 'queries': sorted(set(queries)), 'notes': notes + ([f'已丢弃 {len(dropped)} 条无法追溯的来源（搜索摘要占位/重定向链接）'] if dropped else []),
                 'excludedCount': len(excluded)},
       'items': items, 'tips': tips, 'strategyOpinions': tiers,
       'economy': [c for c in claims_out if c['type'] == 'economy'], 'clues': clues if 'clues' in dir() else [], 'excluded': excluded}
json.dump(out, open(os.path.join(CUR, 'community.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
# register every post cited by compiled guides (guides.json) as well
gp = os.path.join(CUR, 'guides.json')
if os.path.exists(gp) and os.path.exists(idx_p):
    _idx = jl(idx_p)
    for g in jl(gp).get('items', []):
        for c in g.get('credits', []):
            pid = c['postId']
            if pid in _idx:
                d = _idx[pid]
                sid = 'src-' + pid.replace(':', '-', 1)
                sources.setdefault(sid, {'id': sid, 'name': ('B站 · ' if pid.startswith('bili:') else '森空岛 · ') + (d['title'] or '（无标题）') + ' · ' + (d['author'] or ''),
                                         'url': d['url'], 'type': 'player_video' if pid.startswith('bili:') else 'player', 'version': d['date'], 'grade': 'D',
                                         'accessedAt': '2026-11-12', 'note': '玩家经验，未经实测' + ('；引文出自帖子图片的 AI 转录' if pid.startswith('skimg:') else '')})
extra_p = os.path.join(CUR, 'sources-extra.json')
# drop only what this script wrote last time (note 玩家经验…, rebuilt below): other builders (攻略动态, research, 干员页玩家实战)
# register src-bili-* entries here too, and nothing re-adds the hand-curated ones
extra = [s for s in (jl(extra_p) if os.path.exists(extra_p) else []) if not (s['id'].startswith(('src-community-', 'src-bili-')) and (s.get('note') or '').startswith('玩家经验'))]
extra += list(sources.values())
# one entry per id (the freshly built one wins, at its first position): re-running must not grow the file
_by_id = {s['id']: s for s in extra}
extra = list(_by_id.values())
json.dump(extra, open(extra_p, 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
unmapped = sorted({x['raw'] for it in items for f in ('bonds', 'operators', 'strategies') for x in it[f] if not x['id'] and x['raw']})
print(f'archetypes {len(items)}, tips {len(tips)}, strategy opinions {len(tiers)}, sources {len(sources)}, dropped urls {len(dropped)}')
print('unmapped names:', unmapped)