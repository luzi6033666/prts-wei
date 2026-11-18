#!/usr/bin/env python3
"""Grounded extraction with agy: agy only READS local corpus files (no web search) and must cite
(post_id, verbatim quote) for every claim. Every claim is verified locally: the post id must exist and the
quote (whitespace-insensitive) must be a substring of that post's text. Unverified claims are discarded.

usage: agy_extract.py build-corpus          -> raw/community/corpus/batch_*.txt + corpus_index.json
       agy_extract.py run [--model M] [N..] -> raw/community/agy_extract/batch_N.out (calls agy)
       agy_extract.py verify                -> raw/community/agy_extract/verified.json (+ stats)
"""
import json, os, re, subprocess, sys, glob, hashlib

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
COM = os.path.join(ROOT, 'raw', 'community')
CORP = os.path.join(COM, 'corpus')
OUTD = os.path.join(COM, 'agy_extract')
BATCH_CHARS = 24000


def jl(p):
    with open(p, encoding='utf-8') as f:
        return json.load(f)


def norm(s):
    return re.sub(r'[\s，。、；：！？,.;:!?“”"\'（）()【】\[\]～~·…—\-]+', '', s or '')


def docs():
    out = []
    p = os.path.join(COM, 'bili_videos.json')
    c = jl(os.path.join(COM, 'bili_comments.json')) if os.path.exists(os.path.join(COM, 'bili_comments.json')) else {}
    vids = {v['bvid']: v for v in jl(p)['videos']} if os.path.exists(p) else {}
    if vids:
        for v in vids.values():
            txt = '\n'.join(x for x in [v['title'], v.get('desc') or v.get('desc_search') or '', (c.get(v['bvid']) or {}).get('pinned') or ''] if x and x != '-')
            if len(txt) > 40:
                out.append({'id': 'bili:' + v['bvid'], 'url': v['url'], 'title': v['title'], 'author': v['author'], 'date': v['date'], 'text': txt,
                            'weight': int(v.get('play') or 0)})
    p = os.path.join(COM, 'skland_posts.json')
    if os.path.exists(p):
        for e in jl(p)['posts']:
            txt = '\n'.join(x for x in [e.get('title') or '', e.get('text') or ''] if x)
            if len(txt) > 40:
                st = e.get('stats') or {}
                out.append({'id': 'skland:' + e['id'], 'url': e['url'], 'title': e.get('title'), 'author': e.get('author'), 'date': e['date'], 'text': txt,
                            'weight': int(st.get('liked') or 0) * 50 + int(st.get('collected') or 0) * 150})
    tdir = os.path.join(COM, 'transcripts')
    posts = {e['id']: e for e in jl(p)['posts']} if os.path.exists(p) else {}
    if os.path.isdir(tdir):
        for fn in sorted(os.listdir(tdir)):
            if not fn.endswith('.md'): continue
            txt = open(os.path.join(tdir, fn), encoding='utf-8').read()
            body = re.sub(r'^<!--.*?-->\n', '', txt, flags=re.S).strip()
            if body.startswith('NO_GUIDE_TEXT') or len(body) < 60: continue
            pid = fn[:-3].rsplit('_', 1)[0]
            e = posts.get(pid)
            if not e: continue
            st = e.get('stats') or {}
            out.append({'id': 'skimg:' + fn[:-3], 'url': e['url'], 'title': (e.get('title') or '') + '（图片 AI 转录）', 'author': e.get('author'), 'date': e['date'],
                        'text': body, 'weight': int(st.get('liked') or 0) * 50 + int(st.get('collected') or 0) * 150})
    # 一图流解析（scripts/research/img_parse.py）：头像由程序与游戏立绘比对认出，文字逐行与 OCR 核对；旧的 skimg: 转录保留
    # （已进语料索引的引文要能继续核对），同一张图的新解析用 skimg2: 作为另一份文档
    idir = os.path.join(COM, 'image_parse')
    if os.path.isdir(idir):
        for fn in sorted(os.listdir(idir)):
            if not fn.endswith('.md'): continue
            txt = open(os.path.join(idir, fn), encoding='utf-8').read()
            body = re.sub(r'^(<!--.*?-->\n)+', '', txt, flags=re.S).strip()
            if body.startswith('NO_GUIDE_TEXT') or len(body) < 60: continue
            e = posts.get(fn[:-3].rsplit('_', 1)[0])
            if not e: continue
            st = e.get('stats') or {}
            out.append({'id': 'skimg2:' + fn[:-3], 'url': e['url'], 'title': (e.get('title') or '') + '（图片 AI 转录）', 'author': e.get('author'), 'date': e['date'],
                        'text': body, 'weight': int(st.get('liked') or 0) * 50 + int(st.get('collected') or 0) * 150})
    # 视频语音 AI 转写（scripts/research/bili_asr.py）：按 segment 边界切成 ≤5000 字的段，每段一个文档，链接带起始秒
    adir = os.path.join(COM, 'video_asr')
    if os.path.isdir(adir):
        from bili_asr import chunks
        for fn in sorted(os.listdir(adir)):
            if not (fn.startswith('BV') and fn.endswith('.json')): continue
            a = jl(os.path.join(adir, fn))
            parts = chunks(a.get('segments') or [])
            v = vids.get(a['bvid']) or {}
            for k, (start, txt) in enumerate(parts):
                t = int(start)
                seg = f'，第 {k + 1}/{len(parts)} 段' if len(parts) > 1 else ''
                out.append({'id': f"biliasr:{a['bvid']}_{k}", 'url': a['url'] + (f'?t={t}' if t else ''), 'title': (a.get('title') or '') + f'（视频语音 AI 转写{seg}）',
                            'author': a.get('author'), 'date': a.get('date'), 'text': txt, 'weight': int(v.get('play') or 0)})
    return out


def build_corpus():
    os.makedirs(CORP, exist_ok=True)
    for f in glob.glob(os.path.join(CORP, 'batch_*.txt')):
        os.remove(f)
    ds = sorted(docs(), key=lambda d: -d['weight'])
    batches, cur, size = [], [], 0
    for d in ds:
        block = f"<<<POST id={d['id']} date={d['date']} author={d['author']}>>>\n{d['text'][:6000]}\n<<<END {d['id']}>>>\n"
        if size + len(block) > BATCH_CHARS and cur:
            batches.append(cur); cur, size = [], 0
        cur.append(block); size += len(block)
    if cur: batches.append(cur)
    for i, b in enumerate(batches):
        open(os.path.join(CORP, f'batch_{i:02d}.txt'), 'w', encoding='utf-8').write(''.join(b))
    json.dump({d['id']: {k: d[k] for k in ('url', 'title', 'author', 'date', 'text')} for d in ds}, open(os.path.join(CORP, 'corpus_index.json'), 'w', encoding='utf-8'), ensure_ascii=False)
    print(len(ds), 'docs ->', len(batches), 'batches')


PROMPT = open(os.path.join(os.path.dirname(__file__), 'agy_extract_prompt.txt'), encoding='utf-8').read() if os.path.exists(os.path.join(os.path.dirname(__file__), 'agy_extract_prompt.txt')) else ''


def run(model, which):
    os.makedirs(OUTD, exist_ok=True)
    files = sorted(glob.glob(os.path.join(CORP, 'batch_*.txt')))
    for f in files:
        n = os.path.basename(f)[6:8]
        if which and n not in which: continue
        h = hashlib.sha1(open(f, 'rb').read()).hexdigest()[:10]
        out = os.path.join(OUTD, f'batch_{h}.out')
        if os.path.exists(out) and '"claims"' in open(out, encoding='utf-8').read(): continue
        prompt = PROMPT.replace('{FILE}', os.path.basename(f))
        r = subprocess.run(['agy', '-p', prompt, '--model', model, '--output-format', 'text', '--dangerously-skip-permissions'],
                           cwd=CORP, capture_output=True, text=True, timeout=1800)
        open(out, 'w', encoding='utf-8').write(r.stdout)
        open(out + '.err', 'w', encoding='utf-8').write(r.stderr)
        print(n, 'bytes', len(r.stdout), 'err', r.stderr.strip()[-160:])


def extract_json(text):
    i = text.find('{')
    while i >= 0:
        for j in range(len(text), i, -1):
            if text[j - 1] != '}': continue
            try:
                d = json.loads(text[i:j])
                if isinstance(d, dict) and 'claims' in d: return d
            except json.JSONDecodeError:
                continue
        i = text.find('{', i + 1)
    return None


def verify():
    idx = jl(os.path.join(CORP, 'corpus_index.json'))
    ntext = {k: norm(v['text']) for k, v in idx.items()}
    ok, bad, stats = [], [], {'files': 0, 'claims': 0, 'verified': 0}
    for f in sorted(glob.glob(os.path.join(OUTD, 'batch_*.out'))):
        d = extract_json(open(f, encoding='utf-8').read())
        if not d: continue
        stats['files'] += 1
        for c in d.get('claims', []):
            stats['claims'] += 1
            ev = [e for e in c.get('evidence', []) if e.get('post_id') in idx and len(norm(e.get('quote'))) >= 6 and norm(e.get('quote')) in ntext[e['post_id']]]
            if ev:
                c['evidence'] = ev; ok.append(c); stats['verified'] += 1
            else:
                bad.append({**c, '_batch': os.path.basename(f)})
    json.dump({'stats': stats, 'claims': ok, 'rejected': bad}, open(os.path.join(OUTD, 'verified.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
    print(stats)


if __name__ == '__main__':
    cmd = sys.argv[1]
    if cmd == 'build-corpus': build_corpus()
    elif cmd == 'run':
        args = sys.argv[2:]; model = 'gemini-3.8-flash-medium'
        if '--model' in args: i = args.index('--model'); model = args[i + 1]; args = args[:i] + args[i + 2:]
        run(model, set(args))
    elif cmd == 'verify': verify()