"""Version blocks of the current season, read from the game data instead of written into the scripts.

An in-season balance update adds a version block to the same activity (2026-12-02: V3_1 -> V3_1_1). Each block has a
start and end time in activity.AUTOCHESS.<act>.versionInfoDict; the block in force is the newest one that has started.
Everything that used to name a block by hand (build_data.py versionId, prts_state.py PRTS_VERSION, the
balanceUpdate date) is derived from here, so importing new game data is enough to move the site to the new block.

Upstream sometimes publishes a block before it starts; such a block is listed as upcoming and not used yet.
"""
import datetime, json, os, re

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
CN = datetime.timezone(datetime.timedelta(hours=8))
OPEN_END = 2_000_000_000   # end times past 2033 are the game's "until further notice" placeholder (2099)


def _load(*p):
    with open(os.path.join(ROOT, *p), encoding='utf-8') as f:
        return json.load(f)


def _iso(t):
    return datetime.datetime.fromtimestamp(t, CN).isoformat(timespec='seconds') if isinstance(t, (int, float)) else None


def blocks(gamedata=None):
    """[{id, sortId, from, until, start}] oldest first; `start` is the Unix time, from/until ISO (+08:00)."""
    gd = gamedata if gamedata is not None else _load('raw', 'gamedata', 'autochess_current.json')
    vi = gd['global']['versionInfoDict']
    out = []
    for k, v in vi.items():
        end = v.get('endTime')
        out.append({'id': v.get('versionId') or k, 'sortId': v['sortId'], 'start': v['startTime'],
                    'from': _iso(v['startTime']), 'until': _iso(end) if isinstance(end, (int, float)) and end < OPEN_END else None})
    return sorted(out, key=lambda b: b['sortId'])


def _now(now):
    return now if now is not None else datetime.datetime.now(CN).timestamp()


def current(gamedata=None, now=None):
    """the block in force: the newest one that has started (the oldest one if none has, e.g. before the season opens)"""
    bs = blocks(gamedata)
    started = [b for b in bs if b['start'] <= _now(now)]
    return (started or bs[:1])[-1]


def previous(gamedata=None, now=None):
    """the block before the one in force, or None in a season that has not been adjusted yet"""
    bs = blocks(gamedata)
    cur = current(gamedata, now)
    older = [b for b in bs if b['sortId'] < cur['sortId']]
    return older[-1] if older else None


def upcoming(gamedata=None, now=None):
    return [b for b in blocks(gamedata) if b['start'] > _now(now)]


def label(block, first):
    """“序列开放” for the first block, “MM.DD 调整” for every later one"""
    if first:
        return '开放'
    d = block['from'][5:10]
    return f'{int(d[:2])}.{d[3:]} 调整'


def season_versions(gamedata=None, now=None):
    """the blocks that have started, for season.json: [{id, from, until, label}] oldest first"""
    bs = [b for b in blocks(gamedata) if b['start'] <= _now(now)] or blocks(gamedata)[:1]
    return [{'id': b['id'], 'from': b['from'], 'until': b['until'], 'label': label(b, i == 0)} for i, b in enumerate(bs)]


def client_versions(gamedata=None):
    """(clientVersion, dataVersion) from the upstream commit message “[CN UPDATE] Client:2.8.01 Data:26-11-27-15-06-12-…”,
    or (None, None) when the pinned data does not record it"""
    gd = gamedata if gamedata is not None else _load('raw', 'gamedata', 'autochess_current.json')
    msg = (gd.get('_meta') or {}).get('commit_message') or ''
    c = re.search(r'Client:([\d.]+)', msg)
    d = re.search(r'Data:(\d{2}-\d{2}-\d{2}-\d{2}-\d{2}-\d{2})', msg)
    return (c.group(1) if c else None, d.group(1) if d else None)
