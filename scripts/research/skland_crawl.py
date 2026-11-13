#!/usr/bin/env python3
"""Crawl Skland (森空岛) posts about 卫戍协议·规程 (anonymous, signed web API).
Output: raw/community/skland_posts.json  — id, url, title, author, date, stats, plain text, image urls.
Only posts published on/after 2026-11-08 and mentioning 卫戍 / 规程 / a regulation bond or strategy keyword are kept.
"""
import json, os, re, sys, time, datetime
sys.path.insert(0, os.path.dirname(__file__))
from skland import Skland, load_secrets

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
OUT = os.path.join(ROOT, 'raw', 'community', 'skland_posts.json')
SINCE = int(datetime.datetime(2026, 11, 8, tzinfo=datetime.timezone(datetime.timedelta(hours=8))).timestamp())
KEYWORDS = ['卫戍协议', '卫戍协议 规程', '卫戍 攻略', '卫戍 阵容', '卫戍 一本', '卫戍 二本', '卫戍 三本', '复奏', '精灵奥', '森蚺 卫戍', '暴躁铁皮', '大丑',
            '电表倒转', '卫戍 萨尔贡', '卫戍 乌萨斯', '卫戍 伊比利亚', '卫戍 莱塔尼亚', '卫戍 阿戈尔', '卫戍 谢拉格', '卫戍 维多利亚', '卫戍 叙拉古',
            '卫戍 卡西米尔', '卫戍 炎', '卫戍 策略', '卫戍 分队', '卫戍 指令', '规程等级', '卫戍 绝境', '卫戍 终极模拟', '卫戍 隐秘', '卫戍 播报', '卫戍 推荐', '卫戍 心得', '卫戍 运营', '卫戍 新手', '卫戍 单人', '卫戍 联机']
RELEVANT = re.compile(r'卫戍|规程|盟约|分队|复奏|精灵奥|大丑|铁皮|电表|叠层|播报|隐秘|一本|二本|三本|四本|五本')


def text_of(slices):
    out = []
    for s in slices or []:
        k = s.get('kind')
        if k == 'text': out.append(s['text']['text'])
        elif k == 'emoji': out.append('')
        elif k == 'link': out.append((s.get('link') or {}).get('text') or '')
        elif k == 'tag': out.append('#' + ((s.get('tag') or {}).get('name') or ''))
    return ''.join(out)


def doc_text(doc):
    """item.document: rich-text article. Walk any nested structure collecting text."""
    out = []
    def walk(x):
        if isinstance(x, dict):
            if isinstance(x.get('text'), str): out.append(x['text'])
            for k, v in x.items():
                if k not in ('text',): walk(v)
        elif isinstance(x, list):
            for v in x: walk(v)
    walk(doc)
    return '\n'.join(t for t in out if t.strip())


def main():
    c = Skland(cred=load_secrets().get('SKLAND_CRED', ''))
    c.refresh()
    seen = {}
    global KEYWORDS
    extra = [a for a in sys.argv[1:] if not a.startswith('--')]
    if extra:  # incremental mode: keep existing posts, crawl only the given keywords
        KEYWORDS = extra
        if os.path.exists(OUT):
            for e in json.load(open(OUT, encoding='utf-8'))['posts']:
                seen[e['id']] = e
    for ki, kw in enumerate(KEYWORDS):
        print(f'[{ki + 1}/{len(KEYWORDS)}] {kw} posts={len(seen)}', flush=True)
        for sort in (2, 1):
            token = None
            for page in range(8):
                p = {'keyword': kw, 'gameId': 1, 'pageSize': 10, 'sortType': sort}
                if token: p['pageToken'] = token
                r = c.get('/web/v2/search/item', p)
                if r.get('code') != 0:
                    print('search fail', kw, r.get('code'), r.get('message'), file=sys.stderr); break
                d = r['data']
                stop = False
                for it in d.get('list') or []:
                    i = it['item']; ts = int(i.get('publishedAtTs') or 0)
                    if ts < SINCE:
                        if sort == 2: stop = True
                        continue
                    blob = (i.get('title') or '') + text_of(i.get('caption'))
                    if not RELEVANT.search(blob): continue
                    e = seen.setdefault(i['id'], {'id': i['id'], 'keywords': [], 'title': i.get('title'), 'viewKind': i.get('viewKind'), 'publishedAtTs': ts,
                                                  'author': (it.get('user') or {}).get('nickname'), 'stats': it.get('itemRts'),
                                                  'caption': text_of(i.get('caption')), 'images': [x['url'] for x in i.get('imageList') or []][:12],
                                                  'videos': len(i.get('videoList') or [])})
                    if kw not in e['keywords']: e['keywords'].append(kw)
                token = d.get('pageToken')
                if stop or not d.get('hasMore'): break
                time.sleep(0.8)
    # details for long posts (articles) and well-liked posts
    def score(e):
        s = e.get('stats') or {}
        return int(s.get('liked') or s.get('likedCount') or 0) + int(s.get('collected') or 0) * 3
    for di, e in enumerate([e for e in sorted(seen.values(), key=lambda e: -score(e)) if 'document' not in e][:400]):
        if di % 25 == 0: print(f'detail {di}', flush=True)
        r = c.get('/web/v2/item', {'id': e['id']})
        if r.get('code') == 0:
            it = r['data']['item']
            e['document'] = doc_text(it.get('document'))
            e['caption'] = text_of(it.get('caption')) or e['caption']
            e['images'] = [x['url'] for x in it.get('imageList') or []][:20]
            e['tags'] = [t.get('name') for t in r['data'].get('tags') or []]
            e['stats'] = r['data'].get('itemRts') or e['stats']
        time.sleep(0.6)
    for e in seen.values():
        e['url'] = f"https://www.skland.com/article?id={e['id']}"
        e['date'] = datetime.datetime.fromtimestamp(e['publishedAtTs'], datetime.timezone(datetime.timedelta(hours=8))).strftime('%Y-%m-%d')
        e['text'] = '\n'.join(x for x in [e.get('caption') or '', e.get('document') or ''] if x).strip()
    json.dump({'_meta': {'source': 'zonai.skland.com web API (anonymous, signed)', 'accessedAt': datetime.datetime.now().isoformat(timespec='seconds'),
                         'since': '2026-11-08', 'keywords': sorted(set(KEYWORDS) | set((json.load(open(OUT, encoding='utf-8'))['_meta'].get('keywords', []) if os.path.exists(OUT) else [])))},
               'posts': sorted(seen.values(), key=lambda e: -score(e))}, open(OUT, 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
    print(len(seen), 'posts')


if __name__ == '__main__':
    main()