#!/usr/bin/env python3
"""Incremental community refresh (grade D): find NEW posts, let agy extract cited claims from them, keep only
claims whose quotes are verbatim, and publish them as 攻略动态 (data/curated/<season>/updates.json).

What it deliberately does NOT do: it never rewrites the reviewed playbooks (guides.json), community.json or the
research layer. Those went through manual review rounds and overrides; new material is shown separately, labelled
"自动抽取，未经人工复查", until someone folds it in.

Steps
  crawl    skland_crawl.py / bili_search.py in their incremental mode (existing posts are kept)
  select   documents not yet in corpus_index.json and not seen by an earlier refresh (agy_extract.docs(): video title/desc,
           Skland posts, AI transcripts of Skland images (old skimg: and the OCR-checked skimg2: from the nightly
           img_parse.sh), and AI speech transcripts of videos written by the nightly asr.sh)
  index    append them to raw/community/corpus/corpus_index.json (additive only: existing entries are never touched,
           so every quote already published stays checkable)
  extract  agy reads ONLY the new batch files (no web search) with the same prompt as agy_extract.py
  verify   a claim is kept only if its post exists and its quote matches the post text (whitespace/punctuation
           insensitive); the published quote is then cut from the ORIGINAL text, so it is an exact substring.
           A claim whose summary contains a number that none of its quotes mentions is dropped as well
  publish  merge into updates.json (newest first)

usage: refresh.py [--no-crawl] [--no-agy] [--max-posts N] [--model M]
exit code 0 = ok (stdout last line: REFRESH new_posts=<n> new_claims=<n>), non-zero = failed, nothing published
"""
import datetime
import json
import os
import re
import subprocess
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import agy_extract as ax  # noqa: E402  (docs(), norm(), extract_json(), PROMPT, BATCH_CHARS)
import agy_run  # noqa: E402

ROOT = ax.ROOT
SEASON = 'regulation-s1'
CUR = os.path.join(ROOT, 'data', 'curated', SEASON)
UPD = os.path.join(ax.COM, 'updates')
IDX_P = os.path.join(ax.CORP, 'corpus_index.json')
STATE_P = os.path.join(UPD, 'state.json')
OUT_P = os.path.join(CUR, 'updates.json')
SKLAND_KW = ['卫戍协议', '卫戍协议 规程', '卫戍 攻略', '卫戍 阵容', '卫戍 运营', '卫戍 心得', '卫戍 分队', '卫戍 推荐', '复奏', '森蚺 卫戍', '精灵奥', '卫戍 阿戈尔']
BILI_KW = ['卫戍协议 规程', '卫戍协议 规程 攻略', '卫戍协议 规程 阵容', '卫戍协议 复奏', '卫戍协议 森蚺', '精灵奥', '卫戍协议 规程等级20', '卫戍协议 指令 推荐']
GUIDE_HINT = re.compile(r'攻略|阵容|流派|运营|思路|教学|心得|叠层|升本|[一二三四五六1-6]本|分队|盟约|站位|ban|抓')
MIN_CHARS = 200
PLATFORM = {'skland': '森空岛', 'skimg': '森空岛（图片 AI 转录）', 'skimg2': '森空岛（图片 AI 转录）', 'bili': 'B 站', 'biliasr': 'B 站（视频语音 AI 转写）'}
TYPES = {'archetype', 'timeline', 'operator_value', 'strategy_opinion', 'bond_opinion', 'mechanic', 'ban', 'economy'}
MAX_PUBLISHED = 300


def jl(p, default=None):
    if not os.path.exists(p):
        return default
    with open(p, encoding='utf-8') as f:
        return json.load(f)


def jd(p, v, **kw):
    os.makedirs(os.path.dirname(p), exist_ok=True)
    tmp = p + '.tmp'
    with open(tmp, 'w', encoding='utf-8') as f:
        json.dump(v, f, ensure_ascii=False, **kw)
    os.replace(tmp, p)


def locate(text, quote):
    """Exact substring of `text` whose normalised form equals norm(quote); None when it is not there.

    agy_extract.norm drops whitespace and punctuation, so a model may return a quote with slightly different
    punctuation. Publishing that would not be verbatim; instead the original span is returned.
    """
    nq = ax.norm(quote)
    if len(nq) < 6:
        return None
    kept = [(i, ch) for i, ch in enumerate(text) if ax.norm(ch)]
    flat = ''.join(ch for _, ch in kept)
    k = flat.find(nq)
    if k < 0:
        return None
    return text[kept[k][0]:kept[k + len(nq) - 1][0] + 1]


_CN = str.maketrans('〇零一二两三四五六七八九', '001223456789')


def numbers_supported(statement, quotes):
    """Every number in the model's summary must occur in its quotes (Chinese numerals count as digits).

    The quote check proves the SOURCE exists; this catches the commonest way a summary drifts from it:
    a number (回合, 本, 层, %) that the quoted sentences never mention.
    """
    import re as _re
    have = set(_re.findall(r'\d+', ' '.join(q['quote'] for q in quotes).translate(_CN)))
    return all(n in have for n in _re.findall(r'\d+', statement.translate(_CN)))


def verify_claims(parsed, idx, allowed_ids):
    """Keep claims with >=1 verbatim quote from one of `allowed_ids`; quotes are replaced by the original span."""
    ok, rejected = [], 0
    for c in (parsed or {}).get('claims', []):
        if not isinstance(c, dict) or c.get('type') not in TYPES or not (c.get('statement') or '').strip():
            rejected += 1
            continue
        quotes = []
        for e in c.get('evidence') or []:
            pid = (e or {}).get('post_id')
            if pid in allowed_ids and pid in idx:
                span = locate(idx[pid]['text'], e.get('quote') or '')
                if span and {'postId': pid, 'quote': span} not in quotes:
                    quotes.append({'postId': pid, 'quote': span})
        if not quotes or not numbers_supported(c['statement'], quotes):
            rejected += 1
            continue
        ok.append({'type': c['type'], 'archetype': c.get('archetype') or None, 'subject': c.get('subject') or None,
                   'phase': c.get('phase') or None, 'statement': c['statement'].strip()[:160], 'quotes': quotes})
    return ok, rejected


def archetype_lookup():
    """community flow name / alias -> community id (exact names only; no fuzzy matching)."""
    out = {}
    com = jl(os.path.join(CUR, 'community.json'), {'items': []})
    for it in com['items']:
        out[it['name']] = it['id']
        for a in it.get('aliases') or []:
            out.setdefault(a, it['id'])
    canon = dict(out)
    for alias, name in (jl(os.path.join(ax.COM, 'archetype_aliases.json'), {}) or {}).items():
        if isinstance(name, str) and name in canon:
            out.setdefault(alias, canon[name])
    return out


def crawl():
    for script, kws in (('skland_crawl.py', SKLAND_KW), ('bili_search.py', BILI_KW)):
        r = subprocess.run([sys.executable, os.path.join(HERE, script), *kws], cwd=ROOT, capture_output=True, text=True, timeout=3600)
        print(f'[crawl] {script}: rc={r.returncode} {(r.stdout.strip().splitlines() or [""])[-1]}', flush=True)
        if r.returncode != 0:
            print(r.stderr[-400:], file=sys.stderr)


FRESH_DAYS = 2   # documents dated within this many days are read first, so 攻略动态 shows new posts the day they appear


def order(cand, today=None):
    """Fresh documents (dated within FRESH_DAYS) first, then by weight (plays / likes): with a backlog of old transcripts and
    image parses, sorting by weight alone kept new posts waiting behind high-play videos."""
    today = today or datetime.date.today()
    cutoff = (today - datetime.timedelta(days=FRESH_DAYS)).isoformat()
    return sorted(cand, key=lambda d: ((d.get('date') or '') < cutoff, -d['weight'], d['id']))


def select(idx, seen, max_posts):
    cand = [d for d in ax.docs() if d['id'] not in idx and d['id'] not in seen and len(d['text']) >= MIN_CHARS
            and GUIDE_HINT.search((d.get('title') or '') + d['text'][:400])]
    return order(cand)[:max_posts]


def run_agy(batch_dir, name, model_first=None):
    """Read-only agy turn (commands and file writes denied on agy's side, 503 / quota / print-timeout detected — see
    agy_run.py); the next model is tried when one fails or returns no JSON. Models come from agy_run.choose('quality'),
    asked again for every batch, so a long run moves from Opus to Hydrogen once the Claude pool runs low; --model M
    only puts M first."""
    prompt = ax.PROMPT.replace('{FILE}', name)
    models, why = agy_run.choose('quality')
    print(f'[agy] {name} 额度：{why}', flush=True)
    for model in ([model_first] if model_first else []) + [m for m in models if m != model_first]:
        try:
            text, _ = agy_run.run(prompt, batch_dir, [model], timeout=1500, read_only=True, log=lambda m: print(m, flush=True))
        except agy_run.AuthError:      # signed out: the other models and batches would fail the same way
            raise
        except RuntimeError as e:      # QuotaExhausted / CapacityError are RuntimeErrors too
            print(f'[agy] {name} {model}: {str(e)[:200]}', flush=True)
            continue
        with open(os.path.join(batch_dir, name + '.' + model + '.out'), 'w', encoding='utf-8') as f:
            f.write(text)
        parsed = ax.extract_json(text)
        if parsed is not None:
            return parsed, model
        print(f'[agy] {name} {model}: no JSON', flush=True)
    return None, None


def extract_batches(batches, docs_by_id, idx, seen, batch_dir, model, runner=None):
    """Run agy on each batch and verify its claims. Returns (claims, rejected, models used, failed batch count).

    Only batches agy answered go into the corpus index (additive: existing ids are never touched) and into `seen`.
    A failed batch stays out of both, so the next run selects its documents again. select() skips anything already in
    the index, so indexing every selected document up front lost all posts of a batch that failed on every model.
    """
    runner = runner or run_agy
    claims, rejected, used, failed = [], 0, set(), 0
    for i, b in enumerate(batches):
        name = f'batch_{i:02d}.txt'
        with open(os.path.join(batch_dir, name), 'w', encoding='utf-8') as f:
            f.write(''.join(x for _, x in b))
        try:
            parsed, m = runner(batch_dir, name, model)
        except agy_run.AuthError as e:
            failed += len(batches) - i      # this batch and the rest wait for the next run
            print(f'[agy] {e}，剩下的 {len(batches) - i} 批留到下次', flush=True)
            break
        if parsed is None:
            failed += 1
            continue
        used.add(m)
        for pid, _ in b:
            idx.setdefault(pid, {k: docs_by_id[pid][k] for k in ('url', 'title', 'author', 'date', 'text')})
        ok, bad = verify_claims(parsed, idx, {pid for pid, _ in b})
        claims += ok
        rejected += bad
        seen.update(pid for pid, _ in b)
        print(f'[agy] {name}: {len(ok)} verified, {bad} rejected ({m})', flush=True)
    return claims, rejected, used, failed


def main():
    a = sys.argv[1:]
    opt = lambda k, d: a[a.index(k) + 1] if k in a else d  # noqa: E731
    max_posts, model = int(opt('--max-posts', 100)), opt('--model', None)   # 40 until 2026-11-21: the backlog grew (226 unread)
    now = datetime.datetime.now(datetime.timezone(datetime.timedelta(hours=8)))
    stamp = now.strftime('%Y%m%d-%H%M')
    if '--no-crawl' not in a:
        crawl()
    idx = jl(IDX_P)
    state = jl(STATE_P, {'seen': []})
    seen = set(state['seen'])
    new = select(idx, seen, max_posts)
    print(f'[select] {len(new)} new documents (corpus {len(idx)}, seen {len(seen)})', flush=True)
    if not new or '--no-agy' in a:
        print(f'REFRESH new_posts={len(new)} new_claims=0')
        return

    batch_dir = os.path.join(UPD, stamp)
    os.makedirs(batch_dir, exist_ok=True)
    batches, cur, size = [], [], 0
    for d in new:
        block = f"<<<POST id={d['id']} date={d['date']} author={d['author']}>>>\n{d['text'][:6000]}\n<<<END {d['id']}>>>\n"
        if size + len(block) > ax.BATCH_CHARS and cur:
            batches.append(cur); cur, size = [], 0
        cur.append((d['id'], block)); size += len(block)
    if cur:
        batches.append(cur)

    claims, rejected, used, failed = extract_batches(batches, {d['id']: d for d in new}, idx, seen, batch_dir, model)
    if failed == len(batches):
        raise SystemExit('agy 没有返回任何可解析的结果，本次不发布')

    names = archetype_lookup()
    by_post = {}
    for c in claims:
        c['archetypeId'] = names.get(c['archetype']) if c['archetype'] else None
        by_post.setdefault(c['quotes'][0]['postId'], []).append(c)
    doc = jl(OUT_P, {'_meta': {}, 'posts': []})
    have = {p['postId'] for p in doc['posts']}
    added = 0
    for pid, cs in by_post.items():
        if pid in have:
            continue
        src = idx[pid]
        doc['posts'].append({'postId': pid, 'url': src['url'], 'title': src.get('title'), 'author': src.get('author'), 'date': src.get('date'),
                             'platform': PLATFORM.get(pid.split(':', 1)[0], pid.split(':', 1)[0]), 'addedAt': now.strftime('%Y-%m-%d'), 'claims': cs})
        added += 1
    doc['posts'].sort(key=lambda p: (p.get('date') or '', p['postId']), reverse=True)
    doc['posts'] = doc['posts'][:MAX_PUBLISHED]
    runs = (doc['_meta'].get('runs') or [])[-29:] + [{'at': now.isoformat(timespec='minutes'), 'newDocuments': len(new), 'postsWithClaims': added,
                                                      'claims': len(claims), 'rejectedClaims': rejected, 'failedBatches': failed, 'models': sorted(used)}]
    doc['_meta'] = {
        'grade': 'D',
        'note': '定期增量检索：agy 只读取新帖正文抽取结论，每条结论至少有 1 条引文是原帖正文的连续子串，且概括里的数字都能在引文中找到（核对不通过的丢弃）。'
                '自动抽取，未经人工复查，也没有并入成套攻略；statement 是模型的概括，可能有理解偏差，以引文与原帖为准。',
        'lastRun': now.isoformat(timespec='minutes'), 'runs': runs,
    }
    jd(IDX_P, idx)
    jd(OUT_P, doc, indent=1)
    jd(STATE_P, {'seen': sorted(seen)}, indent=0)
    print(f'REFRESH new_posts={added} new_claims={len(claims)}')


def prune():
    """Re-apply the current claim checks to the published file (after the checks were tightened)."""
    doc = jl(OUT_P)
    dropped = 0
    for p in doc['posts']:
        keep = [c for c in p['claims'] if numbers_supported(c['statement'], c['quotes'])]
        dropped += len(p['claims']) - len(keep)
        p['claims'] = keep
    doc['posts'] = [p for p in doc['posts'] if p['claims']]
    if doc['_meta'].get('runs'):
        doc['_meta']['runs'][-1]['claims'] -= dropped
        doc['_meta']['runs'][-1]['rejectedClaims'] += dropped
        doc['_meta']['runs'][-1]['postsWithClaims'] = min(doc['_meta']['runs'][-1]['postsWithClaims'], len(doc['posts']))
    jd(OUT_P, doc, indent=1)
    print('pruned', dropped, 'claims;', len(doc['posts']), 'posts left')


if __name__ == '__main__':
    prune() if sys.argv[1:2] == ['prune'] else main()
