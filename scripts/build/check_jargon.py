#!/usr/bin/env python3
"""List unpacked field names / file names that leak into visible page text (DESIGN.md §5: they belong in the title
tooltip or the folded 开发者数据 / 数据位置 blocks). Exit 1 when any is found outside the allowed pages.

usage: python3 scripts/build/check_jargon.py out [--all]
"""
import html
import re
import sys
from collections import defaultdict
from pathlib import Path

# pages whose subject IS the data plumbing
ALLOWED = ('sources/', 'data-status/', 'methodology/', 'derived-data/', 'ban-data/', 'calc-data/', 'search-index/')
DROP = [
    re.compile(r'<script\b.*?</script>', re.S), re.compile(r'<style\b.*?</style>', re.S),
    re.compile(r'<details\b[^>]*>\s*<summary\b[^>]*>(?:(?!</summary>).)*?(?:开发者数据|数据位置|证据、影响与来源|更正记录)(?:(?!</details>).)*</details>', re.S),
    re.compile(r'<(code|pre)\b.*?</\1>', re.S),
    re.compile(r'<[^>]+\bclass="[^"]*\bdev\b[^"]*"[^>]*>.*?</[a-z]+>', re.S),
]
TOKEN = re.compile(r'(?<![A-Za-z0-9_./-])(?:[a-z][a-z0-9]+(?:[A-Z][a-z0-9]+)+|[a-z][a-z0-9]*(?:_[a-z0-9]+){1,}|[a-z]+(?:\.[a-zA-Z_]+){2,})(?![A-Za-z0-9_])')
SKIP = {'e_a', 'prts_wiki', 'nuit_etoilee', 'me_42'}   # the last two are author names


def visible_text(doc: str) -> str:
    for rx in DROP:
        doc = rx.sub(' ', doc)
    doc = re.sub(r'<[^>]+>', ' ', doc)
    return html.unescape(doc)


def main():
    root = Path(sys.argv[1] if len(sys.argv) > 1 else 'out')
    hits = defaultdict(set)
    for p in root.rglob('index.html'):
        rel = str(p.relative_to(root).parent) + '/'
        if '--all' not in sys.argv and rel.startswith(ALLOWED):
            continue
        for t in set(TOKEN.findall(visible_text(p.read_text(encoding='utf-8')))):
            if t not in SKIP:
                hits[t].add(rel)
    for t, pages in sorted(hits.items(), key=lambda kv: -len(kv[1])):
        print(f'{len(pages):4d}  {t:40s} {sorted(pages)[:3]}')
    print('jargon tokens:', len(hits))
    sys.exit(1 if hits else 0)


if __name__ == '__main__':
    main()
