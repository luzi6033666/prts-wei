"""Find substrings of ASR transcripts that sound like a game name but are written differently.
usage: whisper-venv python asr_name_scan.py <repo>   (needs pypinyin)
Fuzzy pinyin: toneless, zh/ch/sh -> z/c/s, -ng -> -n (common whisper confusions). Names of length >= 3 only,
plus a short list of 2-char terms. Prints candidates with counts and up to 2 example lines."""
import collections
import glob
import json
import os
import re
import sys

from pypinyin import lazy_pinyin

repo = sys.argv[1]
names = {}
for f in ('operators', 'bonds', 'strategies', 'equipment'):
    for it in json.load(open(os.path.join(repo, 'data/seasons/regulation-s1', f + '.json'), encoding='utf-8')):
        n = it.get('name') or ''
        if re.fullmatch(r'[一-鿿]+', n):
            names[n] = f
TERMS = ['叠层', '层数', '干员', '盟约', '吞噬', '调度中心', '整备区', '晋升', '阿戈尔', '调和', '助力', '灵巧', '精准', '奥术',
         '高台', '阻挡', '领袖轮', '联防', '休整期', '卫戍协议', '规程', '代理人']
for t in TERMS:
    names.setdefault(t, 'term')


def fz(s):
    out = []
    for p in lazy_pinyin(s):
        p = re.sub(r'^(z|c|s)h', r'\1', p)
        p = re.sub(r'ng$', 'n', p)
        out.append(p)
    return tuple(out)


by_key = collections.defaultdict(list)
for n in names:
    if len(n) >= 3 or names[n] == 'term':
        by_key[fz(n)].append(n)
lens = sorted({len(k) for k in by_key})

hits = collections.defaultdict(lambda: {'n': 0, 'ex': []})
for p in sorted(glob.glob(os.path.join(repo, 'raw/community/video_asr/BV*.txt'))):
    bv = os.path.basename(p)[:-4]
    for line in open(p, encoding='utf-8'):
        if line.startswith('#'):
            continue
        txt = line.rstrip('\n')
        for run in re.findall(r'[一-鿿]+', txt):
            py = lazy_pinyin(run)
            for L in lens:
                for i in range(0, len(run) - L + 1):
                    sub = run[i:i + L]
                    key = tuple(re.sub(r'ng$', 'n', re.sub(r'^(z|c|s)h', r'\1', x)) for x in py[i:i + L])
                    for n in by_key.get(key, []):
                        if sub != n:
                            h = hits[(sub, n)]
                            h['n'] += 1
                            if len(h['ex']) < 2:
                                h['ex'].append(f'{bv} {txt[:90]}')
right_count = collections.Counter()
for p in glob.glob(os.path.join(repo, 'raw/community/video_asr/BV*.txt')):
    t = open(p, encoding='utf-8').read()
    for n in {n for (_, n) in hits}:
        right_count[n] += t.count(n)
for (sub, n), h in sorted(hits.items(), key=lambda kv: -kv[1]['n']):
    print(f"{h['n']:3d}  {sub} -> {n} [{names[n]}] (correct form seen {right_count[n]}x)")
    for e in h['ex']:
        print('       ', e)
