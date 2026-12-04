#!/usr/bin/env python3
"""Daily check of Kengxxiao/ArknightsGameData against the commit this site is built from.

When upstream has a newer commit, download its activity_table / character_table / buff_template_data and diff the parts
this site uses: activity.AUTOCHESS.act3autochess, the version schedule (autoChessData.versionInfoDict), the season's characters and
traps in character_table, and the autochess buff templates. The result goes to raw/gamedata/upstream_check.json (committed only when it changes) and is
shown on /data-status/. Differences listed under "reviewed" in that file (path prefix + upstream commit + note) were
looked at by a person and do not need a resync; anything else sets needsResync = true.

A review entry is matched by its upstream commit the first time; the script then stores the signatures of the
differences it covered ("signatures": path, kind and full old/new values). From then on the entry matches those exact
differences whatever upstream's latest commit is, so an unrelated upstream commit does not bring them back. If
upstream changes the same field again, the signature differs and it needs a new review.

usage: gamedata_watch.py [--no-commit] [--force]   (--force: re-evaluate the same upstream commit, e.g. after editing "reviewed")
last line: GAMEDATA latest=<sha> needsResync=<bool> diffs=<n>
"""
import datetime
import hashlib
import json
import os
import re
import subprocess
import sys
import urllib.request

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
STATE = os.path.join(ROOT, 'raw', 'gamedata', 'upstream_check.json')
CACHE = os.environ.get('AGD_CACHE', '/tmp/agd')
REPO = 'Kengxxiao/ArknightsGameData'
H = {'User-Agent': 'prts-wei-gamedata-watch'}
FILES = ['excel/activity_table.json', 'excel/character_table.json', 'battle/buff_template_data.json']


def jl(p, default=None):
    if not os.path.exists(p):
        return default
    with open(p, encoding='utf-8') as f:
        return json.load(f)


def api(path):
    return json.load(urllib.request.urlopen(urllib.request.Request('https://api.github.com/repos/' + REPO + path, headers=H), timeout=60))


def pinned_commit():
    for s in jl(os.path.join(ROOT, 'data', 'sources.json')):
        if s['id'] == 'src-gd-kengxxiao':
            return re.search(r'/tree/([0-9a-f]{40})', s['url']).group(1)
    raise SystemExit('src-gd-kengxxiao not found in data/sources.json')


def load(commit, rel):
    os.makedirs(CACHE, exist_ok=True)
    p = os.path.join(CACHE, f'{commit[:10]}_{os.path.basename(rel)}')
    if not os.path.exists(p):
        urllib.request.urlretrieve(f'https://raw.githubusercontent.com/{REPO}/{commit}/zh_CN/gamedata/{rel}', p + '.part')
        os.replace(p + '.part', p)
    return jl(p)


def signature(path, kind, old, new):
    """Identity of one difference: path, kind and the FULL old/new values (the stored old/new are cut to 160 chars)."""
    raw = json.dumps([path, kind, old, new], ensure_ascii=False, sort_keys=True)
    return hashlib.sha1(raw.encode('utf-8')).hexdigest()[:16]


def diff(a, b, path, out, limit=200):
    if len(out) >= limit:
        return out
    if isinstance(a, dict) and isinstance(b, dict):
        for k in sorted(set(a) | set(b)):
            if k not in a:
                out.append({'path': f'{path}/{k}', 'kind': 'added', 'sig': signature(f'{path}/{k}', 'added', None, b[k])})
            elif k not in b:
                out.append({'path': f'{path}/{k}', 'kind': 'removed', 'sig': signature(f'{path}/{k}', 'removed', a[k], None)})
            else:
                diff(a[k], b[k], f'{path}/{k}', out, limit)
    elif isinstance(a, list) and isinstance(b, list) and len(a) == len(b):
        for i, (x, y) in enumerate(zip(a, b)):
            diff(x, y, f'{path}[{i}]', out, limit)
    elif a != b:
        out.append({'path': path, 'kind': 'changed', 'old': json.dumps(a, ensure_ascii=False)[:160], 'new': json.dumps(b, ensure_ascii=False)[:160],
                    'sig': signature(path, 'changed', a, b)})
    return out


def apply_reviews(diffs, reviewed, sha):
    """Set x['reviewed'] (the note, or None) on every difference; return needsResync.

    An entry covers a difference under its pathPrefix when the difference's signature is one it recorded, or, for an
    entry written for the current upstream commit, on first sight; the signatures it covers are then recorded on it.
    """
    for x in diffs:
        hit = None
        for r in reviewed:
            if not x['path'].startswith(r['pathPrefix']):
                continue
            if x.get('sig') in (r.get('signatures') or []):
                hit = r
                break
            if r.get('upstream') == sha[:10]:
                hit = r
                if x.get('sig'):
                    r['signatures'] = sorted(set(r.get('signatures') or []) | {x['sig']})
                break
        x['reviewed'] = hit['note'] if hit else None
    return any(not x['reviewed'] for x in diffs)


def season_ids(act):
    ids = set()
    for v in act.values():
        if isinstance(v, dict):
            for key in ('charShopChessDatas', 'trapChessDataDict'):
                for x in (v.get(key) or {}).values():
                    if isinstance(x, dict) and x.get('charId'):
                        ids.add(x['charId'])
            ids |= season_ids(v)
    return ids


SEASON_PATH = 'activity.AUTOCHESS.act3autochess'


def season_block(act):
    """activity.AUTOCHESS.act3autochess of an activity_table, or None when that version does not have it."""
    block = ((act or {}).get('activity') or {}).get('AUTOCHESS') or {}
    return block.get('act3autochess') if isinstance(block, dict) else None


def compare(old, new, loader=None):
    loader = loader or load
    ao, an = loader(old, FILES[0]), loader(new, FILES[0])
    so, sn = season_block(ao), season_block(an)
    if so is None or sn is None:
        # upstream moved or dropped the season block (e.g. after the season): report it so the page asks for a look,
        # instead of a KeyError that kept the last successful check on the page as if it were current
        kind = 'removed' if sn is None else 'added'
        d = [{'path': SEASON_PATH, 'kind': kind, 'sig': signature(SEASON_PATH, kind, so, sn)}]
    else:
        d = diff(so, sn, SEASON_PATH, [])
    # the version schedule (start / end of each block) lives outside the season block: a balance update announced
    # ahead, or a block moved, shows up here (scripts/build/versions.py reads it)
    vi = lambda t: ((t or {}).get('autoChessData') or {}).get('versionInfoDict')
    diff(vi(ao), vi(an), 'autoChessData.versionInfoDict', d)
    ids = season_ids(so or {}) | season_ids(sn or {})
    co, cn = loader(old, FILES[1]), loader(new, FILES[1])
    for i in sorted(ids):
        diff(co.get(i), cn.get(i), 'character_table.' + i, d)
    bo, bn = loader(old, FILES[2]), loader(new, FILES[2])
    for k in sorted(k for k in set(bo) | set(bn) if 'autochess' in k.lower() or 'acarm' in k.lower()):
        diff(bo.get(k), bn.get(k), 'buff_template_data.' + k, d)
    return d, len(ids)


def main():
    now = datetime.datetime.now(datetime.timezone(datetime.timedelta(hours=8))).isoformat(timespec='minutes')
    pinned = pinned_commit()
    latest = api('/commits?per_page=1')[0]
    sha = latest['sha']
    state = jl(STATE, {'reviewed': [], 'history': []})
    if state.get('latest', {}).get('sha') == sha and state.get('pinned') == pinned and '--force' not in sys.argv:
        print(f"GAMEDATA latest={sha[:10]} needsResync={state.get('needsResync')} diffs={len(state.get('differences', []))} (already checked)")
        return
    diffs, n_ids = ([], 0) if sha == pinned else compare(pinned, sha)
    needs = apply_reviews(diffs, state.setdefault('reviewed', []), sha)
    state.update({
        'checkedAt': now, 'pinned': pinned,
        'latest': {'sha': sha, 'date': latest['commit']['committer']['date'], 'message': latest['commit']['message'].splitlines()[0]},
        'scope': f'act3autochess + {n_ids} 名本赛季干员/装备的 character_table 条目 + autochess 相关 buff 模板',
        'differences': diffs, 'needsResync': needs,
    })
    state['history'] = (state.get('history') or [])[-19:] + [{'at': now, 'latest': sha[:10], 'diffs': len(diffs), 'needsResync': state['needsResync']}]
    with open(STATE + '.tmp', 'w', encoding='utf-8') as f:
        json.dump(state, f, ensure_ascii=False, indent=1)
    os.replace(STATE + '.tmp', STATE)
    print(f"GAMEDATA latest={sha[:10]} needsResync={state['needsResync']} diffs={len(diffs)}")
    if '--no-commit' not in sys.argv:
        rel = os.path.relpath(STATE, ROOT)
        subprocess.run(['git', 'add', rel], cwd=ROOT, check=True)
        r = subprocess.run(['git', 'commit', '-q', '-m', f'chore(gamedata): 上游数据核对 {sha[:10]}（{len(diffs)} 处差异）', '--', rel], cwd=ROOT)
        # scripts/build/version_update.py (run right after this by cron) takes it from here: rebuild, review gate, land
        if r.returncode == 0 and subprocess.run(['git', 'push', '-q', 'origin', 'main'], cwd=ROOT).returncode != 0:
            print('!! git push failed; the commit stays local until a later push succeeds')


if __name__ == '__main__':
    main()
