#!/usr/bin/env python3
"""Every internal link and image on the built site (out/) points at a file that exists.

A balance update removes entities (12.02: 矩 and 乌有 left, two enemies stopped appearing); pages that still link
them would 404. The archive's “看现行版本” link (#version-link) is checked in the browser instead (it falls back to
the list when the entity is gone), so it is skipped here. usage: check_links.py [out]
"""
import html
import os
import re
import sys
from collections import defaultdict
from urllib.parse import unquote, urlsplit

TAG = re.compile(r'<(a|img|link|source)\b[^>]*>', re.I)
ATTR = re.compile(r'\b(href|src)="([^"]*)"')


def exists(out, url):
    p = unquote(urlsplit(url).path)
    f = os.path.join(out, p.lstrip('/'))
    return os.path.isfile(f) or os.path.isfile(os.path.join(f, 'index.html')) or os.path.isfile(f.rstrip('/') + '.html')


def check(out):
    bad = defaultdict(set)
    pages = 0
    for root, _, files in os.walk(out):
        for fn in files:
            if not fn.endswith('.html'):
                continue
            pages += 1
            page = os.path.relpath(os.path.join(root, fn), out)
            for tag in TAG.finditer(open(os.path.join(root, fn), encoding='utf-8', errors='ignore').read()):
                t = tag.group(0)
                if 'id="version-link"' in t:
                    continue
                for _, url in ATTR.findall(t):
                    url = html.unescape(url)
                    if not url.startswith('/') or url.startswith('//') or url.startswith('/_next/'):
                        continue
                    if not exists(out, url):
                        bad[url].add(page)
    return pages, bad


if __name__ == '__main__':
    out = sys.argv[1] if len(sys.argv) > 1 else 'out'
    pages, bad = check(out)
    print(f'links: {pages} pages, {len(bad)} missing targets')
    for url, ps in sorted(bad.items(), key=lambda x: -len(x[1]))[:30]:
        print(f'  {url}  <- {len(ps)} pages, e.g. {sorted(ps)[0]}')
    sys.exit(1 if bad else 0)
