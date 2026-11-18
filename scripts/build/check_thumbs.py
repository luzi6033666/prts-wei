"""Count links to operator / strategy / equipment / enemy pages in the static build (out/) that carry no <img> thumbnail.
usage: python3 scripts/build/check_thumbs.py [out_dir]   (after npm run build; expected 0, except 18 enemy links: boss HP numbers and '→ 常规形态' navigation)   -> per kind: bare/total and the pages with the most bare links"""
import collections
import glob
import re
import sys

OUT = sys.argv[1] if len(sys.argv) > 1 else 'out'
for kind in ('operators', 'strategies', 'equipment', 'enemies'):
    A = re.compile(r'<a[^>]*href="/regulation-s1/%s/[^"/#]+/?"[^>]*>(.*?)</a>' % kind, re.S)
    tot, bare, ex = collections.Counter(), collections.Counter(), {}
    for f in glob.glob(OUT + '/regulation-s1/**/index.html', recursive=True) + glob.glob(OUT + '/*/index.html'):
        page = f[len(OUT):-len('index.html')]
        key = '/'.join(page.split('/')[2:3]) or page
        for m in A.finditer(open(f, encoding='utf-8').read()):
            tot[key] += 1
            if '<img' not in m.group(1):
                bare[key] += 1
                ex.setdefault(key, page)
    print(f'{kind}: bare {sum(bare.values())} / {sum(tot.values())}', {k: (v, ex[k]) for k, v in bare.most_common(8)})
