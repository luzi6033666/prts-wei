"""How far PRTS has caught up with the latest game update, for the builds that read raw/parsed and raw/*.wiki.

PRTS is edited by players and catches up section by section in the days after an update. For an item the update
changed (it differs between PRTS_VERSION and the newest version block of the same activity), PRTS's text is used only
if its section was edited after the newest block started and its numbers agree with the game's; otherwise the game's
own text is shown (build_data.py: bonds, equipment, events; build_enemies.py: leader HP). Items the update did not
touch keep PRTS's text as before. Re-run scripts/research/fetch_prts.py as PRTS catches up.
"""
import datetime, functools, json, os, re

PRTS_VERSION = 'V3_1'   # the version block before the latest in-season update (规程序列Ⅰ before 2026-12-02)

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
_CN = datetime.timezone(datetime.timedelta(hours=8))


def _load(*p):
    with open(os.path.join(ROOT, *p), encoding='utf-8') as f:
        return json.load(f)


@functools.lru_cache(maxsize=None)
def newest_block_start():
    """start of the newest version block in raw/gamedata/autochess_current.json (a Unix time in the game data)"""
    vi = _load('raw', 'gamedata', 'autochess_current.json')['global']['versionInfoDict']
    t = max(vi.values(), key=lambda x: x['sortId'])['startTime']
    return datetime.datetime.fromtimestamp(t, _CN) if isinstance(t, (int, float)) else datetime.datetime.strptime(t, '%Y-%m-%d %H:%M').replace(tzinfo=_CN)


@functools.lru_cache(maxsize=None)
def section_fresh(section):
    """was this PRTS section (盟约报告, 策略报告, 敌方资料, 干员数据库, 机变阶段, 装备数据库, 战场一览) edited after the
    newest version block started?"""
    p = os.path.join(ROOT, 'raw', 'prts_pages.json')
    if not os.path.exists(p):
        return False
    info = _load('raw', 'prts_pages.json').get(section)
    if not info:
        return False
    edited = datetime.datetime.strptime(info['timestamp'], '%Y-%m-%dT%H:%M:%SZ').replace(tzinfo=datetime.timezone.utc)
    return edited >= newest_block_start()


_TAG = re.compile(r'<[@$/][^>]*>|</>')
_NUM = re.compile(r'\d+(?:\.\d+)?')


def numbers_agree(game, prts):
    """every number written in the game's text also appears in PRTS's (PRTS adds formulas, it should not lose numbers)"""
    if not game or not prts:
        return False
    return set(_NUM.findall(_TAG.sub('', game))) <= set(_NUM.findall(prts))
