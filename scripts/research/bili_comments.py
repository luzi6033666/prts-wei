#!/usr/bin/env python3
"""Fetch pinned + top comments for selected Bilibili videos (public API, no login). raw/community/bili_comments.json"""
import json, os, sys, time, urllib.request, http.cookiejar
OUT = os.path.join(os.path.dirname(__file__), '..', '..', 'raw', 'community', 'bili_comments.json')
BVS = sys.argv[1:]
UA = 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36'
cj = http.cookiejar.CookieJar(); op = urllib.request.build_opener(urllib.request.HTTPCookieProcessor(cj))
op.addheaders = [('User-Agent', UA), ('Referer', 'https://www.bilibili.com/')]
op.open('https://www.bilibili.com/', timeout=20).read()
def get(u):
    with op.open(u, timeout=20) as r: return json.loads(r.read().decode())
res = {}
for bv in BVS:
    try:
        v = get('https://api.bilibili.com/x/web-interface/view?bvid=' + bv)['data']
        aid, mid = v['aid'], v['owner']['mid']
        d = get(f'https://api.bilibili.com/x/v2/reply/main?type=1&oid={aid}&mode=3&next=0')['data'] or {}
        top = (d.get('top') or {}).get('upper')
        reps = d.get('replies') or []
        res[bv] = {'title': v['title'], 'owner': v['owner']['name'],
                   'pinned': top['content']['message'] if top else None,
                   'uploaderReplies': [r['content']['message'] for r in reps if r['mid'] == mid][:5],
                   'topReplies': [{'like': r['like'], 'text': r['content']['message'][:400]} for r in reps[:8]]}
    except Exception as e:
        res[bv] = {'error': str(e)}
    time.sleep(1.0)
json.dump(res, open(OUT, 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
print(len(res))
