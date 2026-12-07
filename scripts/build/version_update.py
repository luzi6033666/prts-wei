#!/usr/bin/env python3
"""Version update workflow: bring a game update onto the site without leaving a stale rule, research note or page fact.

    python3 scripts/build/version_update.py status          # what the game data says vs. what the site shows
    python3 scripts/build/version_update.py run [--force]   # cron: prepare an update when one is due (idempotent)
    python3 scripts/build/version_update.py resume          # after the review in the update checkout: test, land, deploy
    python3 scripts/build/version_update.py abandon         # drop a prepared update (the checkout is reset)
    python3 scripts/build/version_update.py rehearse [--archive]   # steps 1-4 on the pinned data, nothing published

An update is due when
  - gamedata_watch.py found upstream differences nobody has reviewed (raw/gamedata/upstream_check.json needsResync), or
  - a version block the pinned game data already lists has started, but data/seasons/<season>/season.json still
    shows the older one (upstream sometimes publishes a block before it starts).

`run` prepares it in a checkout of its own (/root/prts-wei-ver; the main checkout stays with the daily refresh):
  1. when the block in force changes, the published season is archived first as <season>-<MMDD of its block>
     (archive_season.py), with the unpacked-data source re-pointed to a copy pinned to the old commit;
  2. a new upstream commit is pinned (refresh_gamedata.py) and data/sources.json src-gd-kengxxiao re-pinned;
  3. npm run build:data, build:multi (engine lineups for the new data) and validate:data;
  4. the review report is written to reports/version-review/, then review_state.py accept --auto takes the changes of
     numbers that no code or research names;
  5. gate clean: build:multi again if anything moved, ui_worktree.sh check and land (commit, push, deploy), notice “已更新”.
     Gate not clean: the checkout waits for a person (state waiting-review, one alert), and when the block changed the
     live site gets the notice “数据待更新”. Nothing unreviewed can be published: npm prebuild runs the same gate.

After a review (fix what the report points at, update asOf in mechanics / guide-checks, review_state.py accept … --note),
`resume` rebases the checkout onto the main checkout, rebuilds the data, checks, lands and deploys. See
docs/version-workflow.md. State: ~/.local/state/protocol-lab/version_update.json; log: version_update.log there.
"""
import contextlib
import datetime
import fcntl
import json
import os
import re
import shutil
import subprocess
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
sys.path.insert(0, os.path.join(ROOT, 'scripts', 'build'))
import versions  # noqa: E402

MAIN = os.environ.get('PRTS_MAIN', '/root/prts-wei')
WT = os.environ.get('PRTS_VER_WORKTREE', '/root/prts-wei-ver')
STATE_DIR = os.path.expanduser(os.environ.get('PRTS_STATE_DIR', '~/.local/state/protocol-lab'))
STATE = os.path.join(STATE_DIR, 'version_update.json')
LOCK = os.path.join(STATE_DIR, 'refresh.lock')     # the daily refresh's lock: never move the main checkout under it
CN = datetime.timezone(datetime.timedelta(hours=8))
NODE = '/root/.local/node22/bin'
PORT = '8767'                                        # e2e server of this checkout (the UI worktree uses 8766)
GD_SOURCE = 'src-gd-kengxxiao'
# sources pinned to what the build read: an archive keeps a copy of each, so the frozen season still cites the
# commit / wiki revision it was built from (the PRTS entries are re-pinned by scripts/research/fetch_prts.py)
ARCHIVED_SOURCES = (GD_SOURCE, 'src-prts-record', 'src-prts-battlefield')
MAX_ATTEMPTS = 3
ALERT_KEY = 'version-update'


# ---------------------------------------------------------------- pure helpers (tested in test_version_update.py)

def jl(p, default=None):
    if not os.path.exists(p):
        return default
    with open(p, encoding='utf-8') as f:
        return json.load(f)


def jd(obj, p):
    with open(p + '.tmp', 'w', encoding='utf-8') as f:
        json.dump(obj, f, ensure_ascii=False, indent=1)
        f.write('\n')
    os.replace(p + '.tmp', p)


def pinned_commit(sources):
    for s in sources:
        if s['id'] == GD_SOURCE:
            return re.search(r'/tree/([0-9a-f]{40})', s['url']).group(1)
    raise SystemExit(f'{GD_SOURCE} not found in data/sources.json')


def due(check, pinned, shown, in_force, upstream_in_force=None):
    """What has to happen, or None. check: upstream_check.json; pinned: the commit the site is built from; shown: the
    block season.json shows; in_force: the block in force by the pinned data (by time); upstream_in_force: the same for
    the new upstream commit (None when there is none). Returns {sha, message, from, to, archive, reason}."""
    latest = (check or {}).get('latest') or {}
    sha = latest.get('sha') if check and check.get('needsResync') and latest.get('sha', '')[:10] != pinned[:10] else None
    if any(d.get('path') == 'activity.AUTOCHESS.act3autochess' and d.get('kind') in ('removed', 'added')
           for d in (check or {}).get('differences') or []):
        return {'sha': sha, 'message': latest.get('message'), 'from': shown, 'to': None, 'archive': False,
                'reason': 'season-moved'}
    to = (upstream_in_force if sha else in_force) or in_force
    if not sha and to == shown:
        return None
    return {'sha': sha, 'message': latest.get('message') if sha else None, 'from': shown, 'to': to,
            'archive': to != shown, 'reason': 'upstream' if sha else 'block-started'}


def target_key(d):
    return f"{(d.get('sha') or 'pinned')[:10]}:{d.get('to')}"


def archive_args(season_id, season, old_block, new_block):
    """archive_season.py arguments for freezing old_block before new_block takes over (blocks as in season.json /
    versions.blocks(): id, from, until). The archive is named after the day its block started (regulation-s1-1108)."""
    new_label = versions.label({'from': new_block['from']}, False)
    mmdd = old_block['from'][5:7] + old_block['from'][8:10]
    until = old_block.get('until') or (datetime.datetime.fromisoformat(new_block['from']) - datetime.timedelta(minutes=1)).isoformat()
    seq = season.get('sequence') or ''
    m, d = int(new_block['from'][5:7]), int(new_block['from'][8:10])
    return {
        'dst': f'{season_id}-{mmdd}',
        'label': f'序列{seq}（{new_label}前）' if seq else f'{season.get("name", season_id)}（{new_label}前）',
        'from': old_block['from'], 'until': until,
        'note': f'{old_block["from"][:10]} 到 {m} 月 {d} 日更新调整之前的数据（游戏数据版本块 {old_block["id"]}）',
        'source': f'{GD_SOURCE}-{mmdd}', 'sourceName': f'Kengxxiao/ArknightsGameData（序列{seq} {new_label}前）',
        'sources': {x: f'{x}-{mmdd}' for x in ARCHIVED_SOURCES}, 'sourceSuffix': f'（序列{seq} {new_label}前）',
        'newLabel': new_label,
    }


def repin_sources(sources, sha, message, today):
    """data/sources.json with src-gd-kengxxiao pinned to sha (version line from the upstream commit message)"""
    c = re.search(r'Client:([\d.]+)', message or '')
    d = re.search(r'Data:(\d{2}-\d{2}-\d{2}-\d{2}-\d{2}-\d{2})', message or '')
    version = sha[:12] + (f' · Client {c.group(1)}' if c else '') + (f' · Data {d.group(1)}' if d else '')
    return [{**s, 'url': f'https://github.com/Kengxxiao/ArknightsGameData/tree/{sha}', 'version': version, 'accessedAt': today}
            if s['id'] == GD_SOURCE else s for s in sources]


def add_archive_source(sources, archive):
    """a copy of each pinned source (ARCHIVED_SOURCES) under the archive's id, right after it, so the archived season
    keeps citing the commit / wiki revision it was built from (archive_season.py --source re-points it)"""
    ids = archive.get('sources') or {GD_SOURCE: archive['source']}
    have = {s['id'] for s in sources}
    out = []
    for s in sources:
        out.append(s)
        new = ids.get(s['id'])
        if not new or new in have:
            continue
        if s['id'] == GD_SOURCE:
            out.append({**s, 'id': new, 'name': archive['sourceName']})
        else:
            rev = re.match(r'rev (\d+)', s.get('version') or '')
            out.append({**s, 'id': new, 'name': s['name'] + archive.get('sourceSuffix', ''),
                        **({'url': f'https://prts.wiki/index.php?oldid={rev.group(1)}'} if rev and 'prts.wiki' in (s.get('url') or '') else {})})
    return out


def notice_pending(new_block):
    m, d = int(new_block['from'][5:7]), int(new_block['from'][8:10])
    return {'tag': '数据待更新', 'text': f'游戏在 {m} 月 {d} 日更新调整了。站上的图鉴、计算器和攻略还是调整前的版本，改动正在逐条核对，核对完再换成新数据。'}


def notice_done(season_id, new_block, archived):
    m, d = int(new_block['from'][5:7]), int(new_block['from'][8:10])
    label = versions.label({'from': new_block['from']}, False)
    return {'tag': label, 'text': f'{m} 月 {d} 日的更新调整已经更新进来。' + ('调整前的数据另有存档。' if archived else ''),
            'link': {'href': f'/{season_id}/changes/', 'label': '改了什么'}}


# ---------------------------------------------------------------- side effects

def now():
    return datetime.datetime.now(CN).isoformat(timespec='minutes')


def log(*a):
    print(f'[{datetime.datetime.now(CN):%F %T}]', *a, flush=True)


def env():
    e = {**os.environ, 'PATH': f'{NODE}:/root/.local/bin:' + os.environ.get('PATH', '/usr/bin:/bin')}
    e.pop('UI_WORKTREE', None)
    return e


def sh(cmd, cwd=WT, step=None, **kw):
    """run a command; on failure raise StepFailed with the step name and the output's tail"""
    log('$', cmd if isinstance(cmd, str) else ' '.join(cmd))
    r = subprocess.run(cmd, cwd=cwd, shell=isinstance(cmd, str), env=kw.pop('env', env()), capture_output=True, text=True, **kw)
    if r.returncode != 0:
        tail = (r.stdout + r.stderr).strip().splitlines()[-25:]
        raise StepFailed(step or (cmd if isinstance(cmd, str) else ' '.join(cmd[:3])), '\n'.join(tail), r.returncode)
    return r.stdout


class StepFailed(Exception):
    def __init__(self, step, tail, code=1):
        super().__init__(step)
        self.step, self.tail, self.code = step, tail, code


def alert(kind, key, message):
    """scripts/ops/alert.py with the deploy secrets in the environment (never read here)"""
    script = os.path.join(MAIN, 'scripts', 'ops', 'alert.py')
    if not os.path.exists(script):
        script = os.path.join(ROOT, 'scripts', 'ops', 'alert.py')
    q = lambda s: "'" + s.replace("'", "'\\''") + "'"
    cmd = f"set -a; [ -f ~/.config/protocol-lab/secrets.env ] && . ~/.config/protocol-lab/secrets.env; set +a; python3 {q(script)} {kind} {q(key)}" + (f' {q(message)}' if message else '')
    subprocess.run(['bash', '-c', cmd], env=env())


@contextlib.contextmanager
def refresh_lock():
    os.makedirs(STATE_DIR, exist_ok=True)
    f = open(LOCK, 'w')
    try:
        fcntl.flock(f, fcntl.LOCK_EX | fcntl.LOCK_NB)
    except BlockingIOError:
        f.close()
        log('the daily refresh (or another update) holds the lock; trying again at the next run')
        sys.exit(0)
    try:
        yield
    finally:
        fcntl.flock(f, fcntl.LOCK_UN)
        f.close()


def state():
    return jl(STATE, {}) or {}


def save_state(s):
    os.makedirs(STATE_DIR, exist_ok=True)
    jd(s, STATE)


def current_season(root):
    return jl(os.path.join(root, 'data', 'index.json'))['current']


def situation(root=MAIN):
    """everything `due` needs, read from a checkout"""
    sid = current_season(root)
    season = jl(os.path.join(root, 'data', 'seasons', sid, 'season.json'))
    sources = jl(os.path.join(root, 'data', 'sources.json'))
    gd = jl(os.path.join(root, 'raw', 'gamedata', 'autochess_current.json'))
    check = jl(os.path.join(root, 'raw', 'gamedata', 'upstream_check.json'), {})
    shown = (season.get('versions') or [{}])[-1]
    return {'season': sid, 'seasonJson': season, 'sources': sources, 'check': check, 'pinned': pinned_commit(sources),
            'shown': shown, 'inForce': versions.current(gd), 'blocks': versions.blocks(gd), 'upcoming': versions.upcoming(gd)}


def upstream_blocks(sha):
    """version blocks in upstream's activity_table at sha (downloaded once into the refresh cache)"""
    import refresh_gamedata
    a = jl(refresh_gamedata.fetch(sha, 'excel/activity_table.json'))
    return {'global': a['autoChessData']}


def worktree_ready():
    ui = os.path.join(MAIN, 'scripts', 'dev', 'ui_worktree.sh')
    e = {**env(), 'UI_WORKTREE': WT, 'UI_PORT': PORT}
    if not os.path.isdir(WT):
        sh(['bash', ui, 'setup'], cwd=MAIN, step='worktree setup', env=e)
    sh(['bash', ui, 'reset'], cwd=MAIN, step='worktree reset', env=e)


def ui(cmd, *args, step=None):
    e = {**env(), 'UI_WORKTREE': WT, 'UI_PORT': PORT, 'UI_LOCK_HELD': '1'}
    return sh(['bash', os.path.join(WT, 'scripts', 'dev', 'ui_worktree.sh'), cmd, *args], cwd=WT, step=step or cmd, env=e)


def set_notice(root, season_id, notice):
    p = os.path.join(root, 'data', 'notice.json')
    n = jl(p, {}) or {}
    if notice is None:
        n.pop(season_id, None)
    else:
        n[season_id] = notice
    jd(n, p)


def publish_main_notice(season_id, notice):
    """put a notice on the live site from the main checkout (the caller holds the refresh lock): commit, push, build,
    deploy. The build runs the review gate too, so it only goes out when the main checkout itself is clean."""
    set_notice(MAIN, season_id, notice)
    sh(['git', 'add', 'data/notice.json'], cwd=MAIN, step='notice')
    if subprocess.run(['git', 'diff', '--cached', '--quiet'], cwd=MAIN).returncode == 0:
        return
    sh(['git', 'commit', '-q', '-m', 'chore(notice): 游戏更新调整，数据待核对'], cwd=MAIN, step='notice commit')
    subprocess.run(['git', 'push', '-q', 'origin', 'main'], cwd=MAIN, env=env())
    sh('npm run -s build > /tmp/ver-notice-build.log 2>&1 && npm run -s deploy > /tmp/ver-notice-deploy.log 2>&1', cwd=MAIN, step='notice deploy')


def prepare(sit, d):
    """steps 1-4 in the update checkout; returns the unreviewed changes left after accept --auto"""
    sid = sit['season']
    worktree_ready()
    tag = target_key(d).replace(':', '-')
    newest = None
    if d['sha']:
        newest = upstream_blocks(d['sha'])
    blocks_new = versions.blocks(newest) if newest else sit['blocks']
    new_block = next(b for b in blocks_new if b['id'] == d['to'])
    archive = None
    if d['archive']:
        # the old block's end is only known once the new data lists the next block
        old_block = {**sit['shown'], 'until': next((b['until'] for b in blocks_new if b['id'] == sit['shown'].get('id')), None)}
        archive = archive_args(sid, sit['seasonJson'], old_block, new_block)
        if os.path.isdir(os.path.join(WT, 'data', 'seasons', archive['dst'])):
            log('archive exists already:', archive['dst'])
        else:
            sp = os.path.join(WT, 'data', 'sources.json')
            jd(add_archive_source(jl(sp), archive), sp)
            sh(['python3', 'scripts/build/archive_season.py', sid, archive['dst'], '--label', archive['label'],
                '--from-date', archive['from'], '--until', archive['until'], '--note', archive['note'],
                *[x for a, b in archive['sources'].items() for x in ('--source', f'{a}={b}')]], step='archive')
    if d['sha']:
        sh(['python3', 'scripts/build/refresh_gamedata.py', d['sha'], d['message'] or ''], step='refresh_gamedata')
        src = jl(os.path.join(WT, 'data', 'sources.json'))
        jd(repin_sources(src, d['sha'], d['message'], now()[:10]), os.path.join(WT, 'data', 'sources.json'))
    sh('npm run -s build:data', step='build:data')
    build_multi()
    sh('npm run -s validate:data', step='validate:data')
    rep = os.path.join('reports', 'version-review', f'{sid}-{tag}.md')
    sh(['python3', 'scripts/build/review_state.py', 'report', '--out', rep], step='review report')
    sh(['python3', 'scripts/build/review_state.py', 'accept', '--auto'], step='accept --auto')
    gate = subprocess.run(['python3', 'scripts/build/review_state.py', 'check'], cwd=WT, capture_output=True, text=True, env=env())
    left = [l.strip() for l in gate.stdout.splitlines() if l.startswith('   ')]
    return {'report': rep, 'archive': archive, 'newBlock': new_block, 'clean': gate.returncode == 0, 'left': left,
            'gate': gate.stdout.strip().splitlines()[:1]}


def build_multi():
    """engine lineups of the multi-bond archetypes for the data just built. validate:data refuses lineups solved for
    another data version, so this runs before every validate:data here. --incremental reuses a lineup only when the
    engine, the season data and the script are byte-identical (scripts/build/build-multi-bond.ts fingerprint)."""
    sh('npm run -s build:multi -- --incremental > /tmp/ver-multi.log 2>&1', step='build:multi')


def finish(sit, d, prep):
    """step 5, gate clean: full multi-bond rebuild, checks, land (commit, push, deploy)"""
    sid = sit['season']
    if d['archive']:
        set_notice(WT, sid, notice_done(sid, prep['newBlock'], bool(prep['archive'])))
    elif ((jl(os.path.join(WT, 'data', 'notice.json'), {}) or {}).get(sid) or {}).get('tag') == '数据待更新':
        set_notice(WT, sid, None)
    build_multi()
    ui('check')
    if prep.get('archive') and os.path.isdir(os.path.join(MAIN, 'out')):
        os.makedirs('/root/backups', exist_ok=True)
        head = subprocess.run(['git', 'rev-parse', '--short', 'HEAD'], cwd=MAIN, capture_output=True, text=True).stdout.strip()
        sh(['tar', 'czf', f"/root/backups/site-out-{head}-before-{prep['archive']['dst']}.tar.gz", 'out'], cwd=MAIN, step='backup out')
    what = f"游戏数据更新到 {d['sha'][:10]}" if d['sha'] else f"版本块 {d['to']} 生效"
    ui('land', f"data: {what}（版本更新流程，审核报告 {prep['report']}）")
    if prep.get('archive'):
        for repo in (MAIN, os.environ.get('PRTS_RAW', '/root/prts-wei-raw')):
            if subprocess.run(['git', 'tag', prep['archive']['dst']], cwd=repo).returncode == 0:
                subprocess.run(['git', 'push', '-q', 'origin', prep['archive']['dst']], cwd=repo, env=env())


def cmd_status():
    sit = situation()
    s = state()
    chk = sit['check']
    print(f"season        {sit['season']}  site shows {sit['shown'].get('id')} ({sit['shown'].get('label')}, from {sit['shown'].get('from')})")
    print(f"pinned data   {sit['pinned'][:10]}  block in force by time: {sit['inForce']['id']}"
          + (f"; upcoming: {', '.join(b['id'] + ' ' + b['from'] for b in sit['upcoming'])}" if sit['upcoming'] else ''))
    print(f"upstream      {(chk.get('latest') or {}).get('sha', '?')[:10]}  needsResync={chk.get('needsResync')}  "
          f"differences={len(chk.get('differences') or [])}  checked {chk.get('checkedAt')}")
    d = due(chk, sit['pinned'], sit['shown'].get('id'), sit['inForce']['id']) if sit['shown'].get('id') else None
    print('due           ' + (f"{d['reason']} → {target_key(d)}{' (archive first)' if d['archive'] else ''}" if d else 'nothing'))
    if s:
        print(f"last run      {s.get('status')} {s.get('target')} at {s.get('at')}" + (f"  report {s['report']}" if s.get('report') else ''))
        for l in s.get('left') or []:
            print('   ', l)
    gate = subprocess.run(['python3', os.path.join(MAIN, 'scripts', 'build', 'review_state.py'), 'check'], cwd=MAIN, capture_output=True, text=True)
    print('main gate     ' + (gate.stdout.strip().splitlines() or ['?'])[0])


def cmd_run(force=False):
    sit = situation()
    if not sit['shown'].get('id'):
        log('!! season.json lists no version blocks: rebuild the data (npm run build:data) before this can decide anything')
        return
    d = due(sit['check'], sit['pinned'], sit['shown'].get('id'), sit['inForce']['id'])
    if d and d['sha'] and d['reason'] == 'upstream':
        try:
            up = upstream_blocks(d['sha'])
            d = due(sit['check'], sit['pinned'], sit['shown'].get('id'), sit['inForce']['id'], versions.current(up)['id'])
        except Exception as e:  # network: try again at the next run
            log('cannot read upstream activity_table:', type(e).__name__, e)
            return
    s = state()
    if not d:
        log('nothing due: the site shows', sit['shown'].get('id'), 'and the pinned data is current')
        if s.get('status') in ('waiting-review', 'failed'):
            log('note: last prepared update', s.get('target'), 'is', s.get('status'))
        return
    key = target_key(d)
    if d['reason'] == 'season-moved':
        if s.get('target') != key:
            save_state({'target': key, 'status': 'needs-person', 'at': now(), 'reason': d['reason']})
            alert('raise', ALERT_KEY, '卫戍协议研究所：上游游戏数据里的赛季活动块变了（新赛季或活动下线），要人工处理，不会自动更新。')
        log('season block moved upstream: a person has to handle this (docs/deploy.md 数据更新流程)')
        return
    if s.get('status') == 'waiting-review' and not force:
        if s.get('target') != key:
            s['next'] = key
            save_state(s)
        log(f"update {s.get('target')} waits for review ({s.get('report')}); run resume after the review"
            + (f'; newer target {key} queued' if s.get('target') != key else ''))
        return
    if s.get('target') == key and s.get('status') == 'failed' and s.get('attempts', 0) >= MAX_ATTEMPTS and not force:
        log(f'{key} failed {s["attempts"]} times; fix it and run with --force')
        return
    attempts = (s.get('attempts', 0) if s.get('target') == key else 0) + 1
    save_state({'target': key, 'status': 'preparing', 'at': now(), 'attempts': attempts, 'due': d})
    with refresh_lock():
        try:
            prep = prepare(sit, d)
            if prep['clean']:
                finish(sit, d, prep)
                save_state({'target': key, 'status': 'landed', 'at': now(), 'report': prep['report'], 'archive': (prep['archive'] or {}).get('dst')})
                alert('clear', ALERT_KEY, f'卫戍协议研究所：游戏数据更新（{key}）已自动上线。')
                log('landed and deployed', key)
                return
            save_state({'target': key, 'status': 'waiting-review', 'at': now(), 'report': prep['report'], 'left': prep['left'],
                        'archive': (prep['archive'] or {}).get('dst'), 'due': d, 'newBlock': prep['newBlock'], 'notice': bool(d['archive'])})
            noticed = False
            if d['archive']:
                try:
                    publish_main_notice(sit['season'], notice_pending(prep['newBlock']))
                    noticed = True
                except StepFailed as e:
                    subprocess.run(['git', 'checkout', '--', 'data/notice.json'], cwd=MAIN)
                    log(f'!! could not put the pending notice on the site ({e.step}):\n{e.tail}')
            n = len(prep['left'])
            alert('raise', ALERT_KEY, f"卫戍协议研究所：游戏数据更新（{key}）有改动要人工核对{'，站上已挂“数据待更新”' if noticed else ''}。"
                  f"报告在 {WT}/{prep['report']}；核对后运行 version_update.py resume。{(prep['gate'] or [''])[0]}")
            log(f'waiting for review: {prep["report"]} ({n} listed)')
        except StepFailed as e:
            save_state({'target': key, 'status': 'failed', 'at': now(), 'attempts': attempts, 'step': e.step, 'tail': e.tail[-2000:], 'due': d})
            log(f'!! step {e.step} failed (attempt {attempts}/{MAX_ATTEMPTS})\n{e.tail}')
            if attempts >= MAX_ATTEMPTS:
                alert('raise', ALERT_KEY, f'卫戍协议研究所：版本更新流程在「{e.step}」连续失败 {attempts} 次（{key}），见 {STATE_DIR}/version_update.log。')
            sys.exit(1)


def cmd_resume():
    s = state()
    if s.get('status') not in ('waiting-review', 'failed'):
        sys.exit(f"nothing to resume (status {s.get('status')})")
    d = s['due']
    sit = situation()
    with refresh_lock():
        try:
            base = subprocess.run(['git', 'rev-parse', 'HEAD'], cwd=MAIN, capture_output=True, text=True).stdout.strip()
            # take the main checkout's newer commits (daily refresh: posts, PRTS text); generated data is rebuilt below,
            # so a conflict in it is settled for this checkout's side and then overwritten by the rebuild
            sh('git add -A src scripts tests public data raw reports docs package.json && git commit -q -m wip-version-update || true', step='wip commit')
            try:
                sh(['git', 'rebase', '-q', '-X', 'theirs', base], step='rebase onto main')
            except StepFailed:
                subprocess.run(['git', 'rebase', '--abort'], cwd=WT)
                top = subprocess.run(['git', 'log', '-1', '--format=%s'], cwd=WT, capture_output=True, text=True).stdout.strip()
                if top == 'wip-version-update':
                    subprocess.run(['git', 'reset', '-q', '--soft', 'HEAD~1'], cwd=WT)   # back to uncommitted work
                raise
            sh(['git', 'reset', '-q', '--soft', base], step='rebase onto main')
            sh('npm run -s build:data', step='build:data')
            build_multi()
            sh('npm run -s validate:data', step='validate:data')
            gate = subprocess.run(['python3', 'scripts/build/review_state.py', 'check'], cwd=WT, capture_output=True, text=True, env=env())
            if gate.returncode != 0:
                print(gate.stdout)
                sys.exit('the review gate is not clean yet: finish the review (review_state.py report / accept) and resume again')
            prep = {'report': s.get('report'), 'archive': {'dst': s['archive']} if s.get('archive') else None, 'newBlock': s.get('newBlock') or {'from': sit['shown']['from']}}
            finish(sit, d, prep)
        except StepFailed as e:
            log(f'!! step {e.step} failed\n{e.tail}')
            sys.exit(1)
    save_state({'target': s['target'], 'status': 'landed', 'at': now(), 'report': s.get('report'), 'archive': s.get('archive')})
    alert('clear', ALERT_KEY, f"卫戍协议研究所：游戏数据更新（{s['target']}）已核对上线。")
    log('landed and deployed', s['target'])


def cmd_rehearse(archive=False):
    """steps 1-4 on the data already pinned, in the update checkout, publishing nothing: proves the plumbing works.
    --archive also runs the archive step (named as if the block in force were replaced by itself)."""
    s = state()
    if s.get('status') in ('preparing', 'waiting-review'):
        sys.exit(f"the update checkout holds {s.get('target')} ({s.get('status')}); rehearse after it lands or is abandoned")
    sit = situation()
    gd = jl(os.path.join(MAIN, 'raw', 'gamedata', 'autochess_current.json'))
    shown = sit['shown'].get('id')
    d = {'sha': sit['pinned'], 'message': (gd.get('_meta') or {}).get('commit_message'), 'from': shown, 'to': shown,
         'archive': archive, 'reason': 'rehearsal'}
    try:
        prep = prepare(sit, d)
    except StepFailed as e:
        sys.exit(f'!! step {e.step} failed\n{e.tail}')
    print(json.dumps({k: prep[k] for k in ('report', 'clean', 'gate', 'left')}, ensure_ascii=False, indent=1))
    print('changed in the update checkout:')
    print(subprocess.run(['git', 'status', '--short'], cwd=WT, capture_output=True, text=True).stdout[:3000])
    print('nothing was published; version_update.py abandon resets the checkout')


def cmd_abandon():
    s = state()
    if os.path.isdir(WT):
        sh(['bash', os.path.join(MAIN, 'scripts', 'dev', 'ui_worktree.sh'), 'reset'], cwd=MAIN, env={**env(), 'UI_WORKTREE': WT})
    save_state({**s, 'status': 'abandoned', 'at': now()})
    log('abandoned', s.get('target'), '(a pending notice on the site stays until removed from data/notice.json)')


def main(argv):
    cmd = argv[0] if argv else 'status'
    if cmd == 'status':
        cmd_status()
    elif cmd == 'run':
        cmd_run(force='--force' in argv)
    elif cmd == 'resume':
        cmd_resume()
    elif cmd == 'abandon':
        cmd_abandon()
    elif cmd == 'rehearse':
        cmd_rehearse(archive='--archive' in argv)
    else:
        sys.exit(__doc__)


if __name__ == '__main__':
    main(sys.argv[1:])
