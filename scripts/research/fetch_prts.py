#!/usr/bin/env python3
"""Fetch the PRTS 规程 pages the build reads into raw/, then parse them.

    python3 scripts/research/fetch_prts.py

  raw/guicheng_record.wiki       PRTS盟约记录. Since 2026-11-30 PRTS splits it into six sub-pages (盟约报告, 策略报告,
                                 敌方资料, 干员数据库, 机变阶段, 装备数据库) plus the page itself (战地广播, 专属贴士);
                                 they are joined back in the old order, so parse_prts.py and build_enemies.py read it as before
  raw/guicheng_battlefield.wiki  战场一览
  raw/prts_pages.json            revision id and time of every page: after a game update the build trusts a PRTS
                                 section only once it was edited after the update (scripts/build/prts_state.py)
  raw/parsed/guicheng_record.json   parse_prts.py output
  data/sources.json              src-prts-record / src-prts-battlefield re-pinned to the newest revision of their pages
                                 when one of them changed (validate-data.ts fails the build if they disagree)

PRTS text is CC BY-NC-SA 4.0 (credited on /sources/). Run again whenever PRTS catches up with a game update; the
daily scripts/research/refresh.sh does. Everything is written to a temporary folder first and only moved into raw/ when
the parse finds about as many bonds, operators, strategies, equipment and events as before, so an error page or a
half-edited page never replaces good text (exit status 2 then).
"""
import datetime, json, os, shutil, subprocess, sys, tempfile, urllib.parse, urllib.request

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
RAW = os.path.join(ROOT, 'raw')
API = 'https://m.prts.wiki/api.php'
BASE = '卫戍协议·规程/PRTS盟约记录'
# order of the sections in the page before the split; the section names are what prts_state.py looks up
RECORD = [('盟约报告', BASE + '/盟约报告'), ('策略报告', BASE + '/策略报告'), ('敌方资料', BASE + '/敌方资料'),
          ('干员数据库', BASE + '/干员数据库'), ('机变阶段', BASE + '/机变阶段'), ('装备数据库', BASE + '/装备数据库'),
          ('战地广播', BASE)]
BATTLEFIELD = '卫戍协议·规程/战场一览'
# the entries of data/sources.json that cite these pages (archived seasons cite their own copies, e.g. src-prts-record-1108)
SOURCE_PAGES = {'src-prts-record': [n for n, _ in RECORD], 'src-prts-battlefield': ['战场一览']}
_CN = datetime.timezone(datetime.timedelta(hours=8))


def cn_day(ts):
    """'2026-12-06T04:35:33Z' (UTC, as the API gives it) -> '2026-12-06' in China time, as the site writes dates"""
    return datetime.datetime.strptime(ts, '%Y-%m-%dT%H:%M:%SZ').replace(tzinfo=datetime.timezone.utc).astimezone(_CN).date().isoformat()


def repin_sources(sources, pages, pinned, today):
    """data/sources.json with each PRTS entry pointing at the newest revision of its pages, re-pinned (accessedAt = today)
    only when one of those pages changed since the pinned fetch"""
    out = []
    for s in sources:
        names = SOURCE_PAGES.get(s['id'])
        if names and all(n in pages for n in names) and any(pinned.get(n, {}).get('revid') != pages[n]['revid'] for n in names):
            newest = max((pages[n] for n in names), key=lambda x: x['revid'])
            s = {**s, 'version': f"rev {newest['revid']} · {cn_day(newest['timestamp'])}", 'accessedAt': today}
        out.append(s)
    return out


def page(title):
    q = urllib.parse.urlencode({'action': 'query', 'prop': 'revisions', 'titles': title, 'rvprop': 'content|ids|timestamp',
                                'rvslots': 'main', 'format': 'json'})
    req = urllib.request.Request(API + '?' + q, headers={'User-Agent': 'Mozilla/5.0'})
    with urllib.request.urlopen(req, timeout=60) as r:
        p = next(iter(json.load(r)['query']['pages'].values()))
    rev = p['revisions'][0]
    return rev['slots']['main']['*'], {'title': title, 'revid': rev['revid'], 'timestamp': rev['timestamp']}


def counts(p):
    try:
        with open(p, encoding='utf-8') as f:
            d = json.load(f)
        return {k: len(d.get(k) or []) for k in ('bonds', 'operators', 'strategies', 'equipment', 'jibian')}
    except (OSError, ValueError):
        return {}


def main():
    tmp = tempfile.mkdtemp(prefix='prts-')
    pages, parts = {}, []
    for name, title in RECORD:
        text, info = page(title)
        pages[name] = info
        parts.append(f'<!-- {title} · revision {info["revid"]} · {info["timestamp"]} -->\n{text.strip()}\n')
        print(f'{name:6} {info["revid"]} {info["timestamp"]} {len(text)} chars')
    with open(os.path.join(tmp, 'guicheng_record.wiki'), 'w', encoding='utf-8') as f:
        f.write('\n'.join(parts))
    text, info = page(BATTLEFIELD)
    pages['战场一览'] = info
    with open(os.path.join(tmp, 'guicheng_battlefield.wiki'), 'w', encoding='utf-8') as f:
        f.write(text)
    print(f'战场一览 {info["revid"]} {info["timestamp"]} {len(text)} chars')
    with open(os.path.join(tmp, 'prts_pages.json'), 'w', encoding='utf-8') as f:
        json.dump(pages, f, ensure_ascii=False, indent=1)
    subprocess.run([sys.executable, os.path.join(ROOT, 'scripts', 'research', 'parse_prts.py'),
                    os.path.join(tmp, 'guicheng_record.wiki'), os.path.join(tmp, 'parsed.json')], check=True, stdout=subprocess.DEVNULL)
    # sanity: a fetch that parses to clearly fewer entries than the pinned copy is not taken
    old, new = counts(os.path.join(RAW, 'parsed', 'guicheng_record.json')), counts(os.path.join(tmp, 'parsed.json'))
    try:
        with open(os.path.join(RAW, 'prts_pages.json'), encoding='utf-8') as f:
            pinned = json.load(f)
    except (OSError, ValueError):
        pinned = {}
    print('changed:', ', '.join(f'{k}（{v["timestamp"][:10]}）' for k, v in pages.items() if pinned.get(k, {}).get('revid') != v['revid']) or 'none')
    short = {k: (old[k], new.get(k, 0)) for k in old if new.get(k, 0) < 0.9 * old[k]}
    if short or len(text) < 1000:
        print('!! PRTS parse came out short, keeping the pinned copy:', short or 'battlefield page empty')
        shutil.rmtree(tmp, ignore_errors=True)
        sys.exit(2)
    for name, dest in (('guicheng_record.wiki', 'guicheng_record.wiki'), ('guicheng_battlefield.wiki', 'guicheng_battlefield.wiki'),
                       ('prts_pages.json', 'prts_pages.json'), ('parsed.json', os.path.join('parsed', 'guicheng_record.json'))):
        shutil.move(os.path.join(tmp, name), os.path.join(RAW, dest))
    shutil.rmtree(tmp, ignore_errors=True)
    sp = os.path.join(ROOT, 'data', 'sources.json')
    with open(sp, encoding='utf-8') as f:
        sources = json.load(f)
    new_sources = repin_sources(sources, pages, pinned, datetime.datetime.now(_CN).date().isoformat())
    if new_sources != sources:
        with open(sp + '.tmp', 'w', encoding='utf-8') as f:
            json.dump(new_sources, f, ensure_ascii=False, indent=1)
            f.write('\n')
        os.replace(sp + '.tmp', sp)
    print('parsed:', new)


if __name__ == '__main__':
    main()
