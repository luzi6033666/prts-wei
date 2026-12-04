#!/usr/bin/env python3
"""Nickname / name resolver shared by build and research scripts.

    from nicknames import resolve, find_mentions          # scripts/build on sys.path
    resolve('雅雅')      -> {'entityId': 'op.char_4027_heyak', 'entityIds': ['op.char_4027_heyak'], 'via': 'alias', 'name': '霍尔海雅'}
    resolve('火陈')      -> {'entityId': 'diy.char_1050_chen3', ..., 'via': 'alias'}
    resolve('银灰')      -> {'entityId': 'diy.char_172_svrash', ..., 'via': 'diy'}       # 自选候选正式名
    resolve('精灵奥')    -> {'entityId': None, 'entityIds': ['bond.preciShip', 'bond.skillfulShip', 'bond.arcaneShip'], 'via': 'alias'}
    resolve('焰尾策略')  -> {'entityId': 'strat.…', 'via': 'name'}                       # 发起人 + 策略/分队
    resolve('暴躁铁皮')  -> {'entityId': 'op.char_618_acrbot', ..., 'alsoNamed': ['strat.band_mech']}   # 同名不同实体
    resolve('不存在')    -> {'entityId': None, 'entityIds': [], 'via': None}
    find_mentions(text)  -> [(start, end, surface, result), ...]  longest match first, non-overlapping

via: 'name' = 本赛季正式名（干员/盟约/策略/装备，含英文代号、发起人+“策略/分队”），'diy' = 自选候选正式名，
'alias' = data/curated/<season>/aliases.json。正式名优先于昵称；同名冲突时干员 > 自选 > 盟约 > 策略 > 装备。
Matching ignores whitespace, quotes and the middle dot, and is case-insensitive for latin letters.
"""
import json, os, re

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
DEFAULT_SEASON = 'regulation-s1'
_STRIP = re.compile(r'[\s“”"‘’\'「」『』【】·•・．.]')


def norm(s):
    return _STRIP.sub('', str(s or '')).lower()


def archived_versions(season, root=ROOT):
    """ids of the archive versions of this season's line (data/seasons/<id>/season.json with archive.of == season; for
    an archive, the other archives of the season it was taken from)"""
    sd = os.path.join(root, 'data', 'seasons')
    line = (_load(os.path.join(sd, season, 'season.json'), {}).get('archive') or {}).get('of') or season
    out = []
    for a in sorted(os.listdir(sd)) if os.path.isdir(sd) else []:
        s = _load(os.path.join(sd, a, 'season.json'), {})
        if a != season and (s.get('archive') or {}).get('of') == line:
            out.append(a)
    return out


def _load(path, default):
    if not os.path.exists(path):
        return default
    with open(path, encoding='utf-8') as f:
        return json.load(f)


class Resolver:
    def __init__(self, season=DEFAULT_SEASON, root=ROOT):
        sd = os.path.join(root, 'data', 'seasons', season)
        cd = os.path.join(root, 'data', 'curated', season)
        self.names = {}      # norm -> (entityId, display, via)
        self.alias = {}      # norm -> (entityIds, display)
        self.label = {}
        self.same = {}       # norm -> all entityIds sharing that official name (e.g. 暴躁铁皮: unit + strategy)
        def put(key, eid, disp, via):
            k = norm(key)
            if not k:
                return
            if eid not in self.same.setdefault(k, []):
                self.same[k].append(eid)
            if k not in self.names:
                self.names[k] = (eid, disp, via)
        ops = _load(os.path.join(sd, 'operators.json'), [])
        diy = _load(os.path.join(sd, 'diy.json'), {}).get('candidates', [])
        bonds = _load(os.path.join(sd, 'bonds.json'), [])
        strats = _load(os.path.join(sd, 'strategies.json'), [])
        equips = _load(os.path.join(sd, 'equipment.json'), [])
        for o in ops:
            self.label[o['id']] = o['name']
            put(o['name'], o['id'], o['name'], 'name')
        for c in diy:
            self.label[c['id']] = c['name']
            put(c['name'], c['id'], c['name'], 'diy')
        for b in bonds:
            self.label[b['id']] = b['name']
            put(b['name'], b['id'], b['name'], 'name')
        for s in strats:
            self.label[s['id']] = s['name']
            put(s['name'], s['id'], s['name'], 'name')
        for e in equips:
            self.label[e['id']] = e['name']
            put(e['name'], e['id'], e['name'], 'name')
        # operators who left the roster in an in-season update are still named in guides written before it: resolve
        # them to their id in the archived version (scripts/build/archive_season.py), after everything current
        for a in archived_versions(season, root):
            for o in _load(os.path.join(root, 'data', 'seasons', a, 'operators.json'), []):
                if o['id'] not in self.label:
                    self.label[o['id']] = o['name']
                    put(o['name'], o['id'], o['name'], 'name')
        # English appellations (operators / diy) after all Chinese names
        for o in ops:
            if o.get('appellation'):
                put(o['appellation'], o['id'], o['name'], 'name')
        for c in diy:
            if c.get('appellation'):
                put(c['appellation'], c['id'], c['name'], 'diy')
        # strategy initiators: '<发起人>策略' / '<发起人>分队'
        self.initiators = {}
        for s in strats:
            if s.get('initiator'):
                self.initiators[norm(s['initiator'])] = s['id']
        for it in _load(os.path.join(cd, 'aliases.json'), {'items': []}).get('items', []):
            ids = it.get('entityIds') or ([it['entityId']] if it.get('entityId') else [])
            for a in it.get('aliases', []):
                k = norm(a)
                if k and k not in self.alias:
                    self.alias[k] = (ids, a)

    def _result(self, ids, via, others=()):
        ids = list(ids)
        r = {'entityId': ids[0] if len(ids) == 1 else None, 'entityIds': ids, 'via': via,
             'name': '+'.join(self.label.get(i, i) for i in ids) if ids else None}
        if others:
            r['alsoNamed'] = list(others)
        return r

    def resolve(self, name):
        k = norm(name)
        if not k:
            return self._result([], None)
        if k in self.names:
            eid, _, via = self.names[k]
            return self._result([eid], via, [x for x in self.same.get(k, []) if x != eid])
        if k in self.alias:
            return self._result(self.alias[k][0], 'alias')
        m = re.match(r'^(.+?)(策略|分队)$', k)
        if m:
            head = m.group(1)
            hit = self.initiators.get(head)
            if not hit:
                pre = [sid for ini, sid in self.initiators.items() if ini.startswith(head)]
                hit = pre[0] if len(set(pre)) == 1 else None
            if not hit and head in self.alias and all(i.startswith('strat.') for i in self.alias[head][0]):
                return self._result(self.alias[head][0], 'alias')
            if hit:
                return self._result([hit], 'name')
        return self._result([], None)

    def find_mentions(self, text):
        """Non-overlapping longest-first matches of official names and aliases of >= 2 characters.
        Single-character names (砾、遥、W、夕、炎 …) are skipped here because they collide with ordinary text; use resolve()."""
        keys = [(k, 'n') for k in self.names] + [(k, 'a') for k in self.alias]
        keys = [x for x in keys if len(x[0]) >= 2]
        keys.sort(key=lambda x: -len(x[0]))
        low = str(text or '').lower()
        taken = [False] * len(low)
        out = []
        for k, kind in keys:
            start = 0
            while True:
                i = low.find(k, start)
                if i < 0:
                    break
                j = i + len(k)
                # latin/digit aliases must not be glued to other latin/digits (e.g. '42' inside '1420')
                glued = re.match(r'^[a-z0-9]+$', k) and ((i > 0 and re.match(r'[a-z0-9]', low[i - 1])) or (j < len(low) and re.match(r'[a-z0-9]', low[j])))
                if not glued and not any(taken[i:j]):
                    for p in range(i, j):
                        taken[p] = True
                    res = self._result([self.names[k][0]], self.names[k][2]) if kind == 'n' else self._result(self.alias[k][0], 'alias')
                    out.append((i, j, text[i:j], res))
                start = i + 1
        return sorted(out, key=lambda x: x[0])


_default = None


def _get():
    global _default
    if _default is None:
        _default = Resolver()
    return _default


def resolve(name):
    return _get().resolve(name)


def find_mentions(text):
    return _get().find_mentions(text)


if __name__ == '__main__':
    import sys
    for a in sys.argv[1:]:
        print(a, json.dumps(resolve(a), ensure_ascii=False))