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

PRTS text is CC BY-NC-SA 4.0 (credited on /sources/). Run again whenever PRTS catches up with a game update.
"""
import json, os, subprocess, sys, urllib.parse, urllib.request

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
RAW = os.path.join(ROOT, 'raw')
API = 'https://m.prts.wiki/api.php'
BASE = '卫戍协议·规程/PRTS盟约记录'
# order of the sections in the page before the split; the section names are what prts_state.py looks up
RECORD = [('盟约报告', BASE + '/盟约报告'), ('策略报告', BASE + '/策略报告'), ('敌方资料', BASE + '/敌方资料'),
          ('干员数据库', BASE + '/干员数据库'), ('机变阶段', BASE + '/机变阶段'), ('装备数据库', BASE + '/装备数据库'),
          ('战地广播', BASE)]
BATTLEFIELD = '卫戍协议·规程/战场一览'


def page(title):
    q = urllib.parse.urlencode({'action': 'query', 'prop': 'revisions', 'titles': title, 'rvprop': 'content|ids|timestamp',
                                'rvslots': 'main', 'format': 'json'})
    req = urllib.request.Request(API + '?' + q, headers={'User-Agent': 'Mozilla/5.0'})
    with urllib.request.urlopen(req, timeout=60) as r:
        p = next(iter(json.load(r)['query']['pages'].values()))
    rev = p['revisions'][0]
    return rev['slots']['main']['*'], {'title': title, 'revid': rev['revid'], 'timestamp': rev['timestamp']}


def main():
    pages, parts = {}, []
    for name, title in RECORD:
        text, info = page(title)
        pages[name] = info
        parts.append(f'<!-- {title} · revision {info["revid"]} · {info["timestamp"]} -->\n{text.strip()}\n')
        print(f'{name:6} {info["revid"]} {info["timestamp"]} {len(text)} chars')
    with open(os.path.join(RAW, 'guicheng_record.wiki'), 'w', encoding='utf-8') as f:
        f.write('\n'.join(parts))
    text, info = page(BATTLEFIELD)
    pages['战场一览'] = info
    with open(os.path.join(RAW, 'guicheng_battlefield.wiki'), 'w', encoding='utf-8') as f:
        f.write(text)
    print(f'战场一览 {info["revid"]} {info["timestamp"]} {len(text)} chars')
    with open(os.path.join(RAW, 'prts_pages.json'), 'w', encoding='utf-8') as f:
        json.dump(pages, f, ensure_ascii=False, indent=1)
    subprocess.run([sys.executable, os.path.join(ROOT, 'scripts', 'research', 'parse_prts.py'),
                    os.path.join(RAW, 'guicheng_record.wiki'), os.path.join(RAW, 'parsed', 'guicheng_record.json')], check=True)


if __name__ == '__main__':
    main()
