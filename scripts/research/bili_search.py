#!/usr/bin/env python3
"""Collect real Bilibili video metadata for 卫戍协议·规程 guides (title/author/date/url/desc/tags).
Writes raw/community/bili_videos.json. Only public web APIs; no login."""
import json, os, sys, time, urllib.parse, urllib.request, http.cookiejar, datetime

OUT = os.path.join(os.path.dirname(__file__), '..', '..', 'raw', 'community', 'bili_videos.json')
KEYWORDS = sys.argv[1:] or ['卫戍协议 规程', '卫戍协议 规程 攻略', '卫戍协议 规程 阵容', '卫戍协议 一本', '卫戍协议 二本', '卫戍协议 复奏',
            '卫戍协议 森蚺', '精灵奥', '卫戍协议 规程等级20', '卫戍协议 绝境 规程', '卫戍协议 萨尔贡', '卫戍协议 乌萨斯', '卫戍协议 伊比利亚',
            '卫戍协议 莱塔尼亚', '卫戍协议 阿戈尔 规程', '卫戍协议 谢拉格 规程', '卫戍协议 维多利亚 规程', '卫戍协议 叙拉古 规程', '卫戍协议 卡西米尔 规程',
            '卫戍协议 炎 规程', '卫戍协议 指令 推荐', '卫戍协议 策略 推荐 规程', '卫戍协议 极速模拟', '卫戍协议 电表倒转']
SINCE = datetime.datetime(2026, 11, 8, 0, 0, tzinfo=datetime.timezone(datetime.timedelta(hours=8))).timestamp()
UA = 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36'
cj = http.cookiejar.CookieJar()
op = urllib.request.build_opener(urllib.request.HTTPCookieProcessor(cj))
op.addheaders = [('User-Agent', UA), ('Referer', 'https://search.bilibili.com/')]


def get(url):
    for i in range(3):
        try:
            with op.open(url, timeout=20) as r:
                return json.loads(r.read().decode('utf-8'))
        except Exception as e:
            err = e
            time.sleep(2 + i * 2)
    raise err


op.open('https://www.bilibili.com/', timeout=20).read()
videos = {}
if sys.argv[1:] and os.path.exists(OUT):
    videos = {v['bvid']: v for v in json.load(open(OUT, encoding='utf-8'))['videos']}
for kw in KEYWORDS:
    for page in (1, 2):
        q = urllib.parse.urlencode({'search_type': 'video', 'keyword': kw, 'page': page, 'order': 'pubdate'})
        try:
            d = get('https://api.bilibili.com/x/web-interface/search/type?' + q)
        except Exception as e:
            print('search fail', kw, e, file=sys.stderr); continue
        for v in (d.get('data') or {}).get('result') or []:
            if v.get('pubdate', 0) < SINCE:
                continue
            bv = v.get('bvid')
            if not bv or bv in videos:
                if bv in videos: videos[bv]['keywords'].append(kw)
                continue
            import re
            title = re.sub(r'<[^>]+>', '', v.get('title') or '')
            if '卫戍' not in title and '规程' not in title and '卫戍' not in (v.get('tag') or '') :
                continue
            videos[bv] = {'bvid': bv, 'url': f'https://www.bilibili.com/video/{bv}', 'title': title, 'author': v.get('author'),
                          'date': datetime.datetime.fromtimestamp(v['pubdate'], datetime.timezone(datetime.timedelta(hours=8))).strftime('%Y-%m-%d'),
                          'play': v.get('play'), 'favorites': v.get('favorites'), 'duration': v.get('duration'), 'tag': v.get('tag'),
                          'desc_search': v.get('description'), 'keywords': [kw]}
        time.sleep(1.2)
# details (full description) for the most relevant
for bv, v in [x for x in sorted(videos.items(), key=lambda x: -(x[1].get('play') or 0)) if 'desc' not in x[1] and 'detail_error' not in x[1]][:120]:
    try:
        d = get('https://api.bilibili.com/x/web-interface/view?bvid=' + bv)['data']
        v['desc'] = d.get('desc'); v['dynamic'] = d.get('dynamic')
        v['stat'] = {k: d.get('stat', {}).get(k) for k in ('view', 'like', 'favorite', 'coin', 'reply')}
    except Exception as e:
        v['detail_error'] = str(e)
    time.sleep(0.8)
json.dump({'_meta': {'accessedAt': datetime.datetime.now().isoformat(timespec='seconds'), 'since': '2026-11-08', 'keywords': KEYWORDS,
                     'api': 'api.bilibili.com/x/web-interface/search/type + /view'}, 'videos': list(videos.values())},
          open(OUT, 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
print(len(videos), 'videos since 2026-11-08')