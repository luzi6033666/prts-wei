"""The review gate (review_state.py): a game change that code or research names must wait for a person; a change of
numbers nobody names goes through. Built on the real season data with a doctored baseline."""
import copy
import os
import sys
import unittest
from unittest import mock

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import review_state as rs  # noqa: E402

S = 'regulation-s1'


class Gate(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.base = rs.load_baseline(S)
        if not cls.base:
            raise unittest.SkipTest('no review baseline for ' + S)
        cls.cur = rs.projection(S)

    def changed(self, kind, eid, field, value):
        """changes() as if the reviewed state had `field` = value for one entity"""
        b = copy.deepcopy(self.base)
        e = b['entities'][kind][eid]
        e['v'] = {**e['v'], field: value}
        e['h'] = rs.digest(e['v'])
        with mock.patch.object(rs, 'load_baseline', return_value=b):
            chs = rs.changes(S)
            return rs.classify(chs, rs.mentions(chs, S))

    def test_reviewed_state_projects_the_same_way(self):
        # every entity of the season has a reviewed record (an entity added without review would fail the gate)
        for kind, ents in self.cur.items():
            self.assertTrue(set(ents) <= set(self.base['entities'].get(kind, {})) or kind == 'season', kind)

    def test_numbers_nobody_names_are_data_only(self):
        chs0 = [{'kind': 'enemies', 'id': eid, 'name': e['v'].get('name') or eid} for eid, e in self.cur['enemies'].items()]
        quiet = [c for c, m in zip(chs0, [rs.mentions([c], S)[c['id']] for c in chs0[:40]]) if not m]
        if not quiet:
            self.skipTest('every sampled enemy is named somewhere')
        c = quiet[0]
        chs = self.changed('enemies', c['id'], 'stats', {'hp': -1})
        mine = [x for x in chs if x['id'] == c['id']]
        self.assertEqual(len(mine), 1)
        self.assertEqual((mine[0]['fields'], mine[0]['class']), (['stats'], 'data'))

    def test_a_bond_named_in_the_mechanics_research_needs_a_person(self):
        bid = next(i for i, e in self.cur['bonds'].items() if e['v'].get('name') == '谢拉格')
        chs = self.changed('bonds', bid, 'activation', [99])
        mine = next(x for x in chs if x['id'] == bid)
        self.assertEqual(mine['class'], 'review')
        self.assertTrue(any('mechanics.json#mech.bond.kjerag' in m for m in mine['mentions']), mine['mentions'][:5])

    def test_season_rules_always_need_a_person(self):
        sid = 'season.' + S
        b = copy.deepcopy(self.base)
        b['entities']['season'][sid]['v'] = {**b['entities']['season'][sid]['v'], 'tierPricing': None}
        b['entities']['season'][sid]['h'] = 'x'
        with mock.patch.object(rs, 'load_baseline', return_value=b):
            chs = rs.classify(rs.changes(S), {})
        self.assertEqual([c['class'] for c in chs if c['kind'] == 'season'], ['review'])


if __name__ == '__main__':
    unittest.main()
