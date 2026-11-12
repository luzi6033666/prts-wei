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
        kind = it['entityId'].split('.')[0]
        if kind in ('bond', 'op', 'strat'):
            for a in it.get('aliases', []):
                by_name.setdefault((kind, a), it['entityId'])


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
            'datedCurrent': any(vids.get(b, {}).get('date', '') >= SEASON_START for b in a['sources'])})
    for t in cur.get('strategyOpinions', []):
        tiers.append({'strategy': resolve('strat', t['strategy']), 'opinion': t['opinion'], 'sources': breg(t['sources'])})
    for t in cur.get('tips', []):
        tips.append({'tip': t['tip'], 'sources': breg(t['sources'])})

items = []
for i, a in enumerate(a for a in archetypes if a['sources']):
    items.append({'id': f'community.{i + 1:03d}', **{k: v for k, v in a.items() if k != 'job'}, 'jobs': [a['job']],
                  'confidence': 'D', 'status': 'current' if a['datedCurrent'] else 'unverified_date'})
os.makedirs(CUR, exist_ok=True)
out = {'_meta': {'generatedBy': 'scripts/build/build_community.py',
                 'tool': 'B站公开 API 检索（scripts/research/bili_search.py）+ 人工整理；agy 联网检索结果仅保留带具体 URL 的条目',
                 'grade': 'D', 'note': '社区攻略整理：玩家经验，未经实测；不参与引擎评分，仅作对照展示',
                 'queries': sorted(set(queries)), 'notes': notes + ([f'已丢弃 {len(dropped)} 条无法追溯的来源（搜索摘要占位/重定向链接）'] if dropped else []),
                 'excludedCount': len(excluded)},
       'items': items, 'tips': tips, 'strategyOpinions': tiers, 'excluded': excluded}
json.dump(out, open(os.path.join(CUR, 'community.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
extra_p = os.path.join(CUR, 'sources-extra.json')
extra = [s for s in (jl(extra_p) if os.path.exists(extra_p) else []) if not s['id'].startswith(('src-community-', 'src-bili-'))]
extra += list(sources.values())
json.dump(extra, open(extra_p, 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
unmapped = sorted({x['raw'] for it in items for f in ('bonds', 'operators', 'strategies') for x in it[f] if not x['id'] and x['raw']})
print(f'archetypes {len(items)}, tips {len(tips)}, strategy opinions {len(tiers)}, sources {len(sources)}, dropped urls {len(dropped)}')
print('unmapped names:', unmapped)