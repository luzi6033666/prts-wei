"""gamedata_watch.py: a reviewed difference stays reviewed when upstream moves on without touching it."""
import os
import sys
import unittest

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'research'))
import gamedata_watch as gw  # noqa: E402

OLD = {'char_618_acrbot': {'talents': [{'description': '阻挡数+1，攻击距离+1'}], 'name': '暴躁铁皮'}}
NEW = {'char_618_acrbot': {'talents': [{'description': '阻挡数+1，攻击距离+1，同时攻击阻挡的所有敌人'}], 'name': '暴躁铁皮'}}
NEWER = {'char_618_acrbot': {'talents': [{'description': '阻挡数+2'}], 'name': '暴躁铁皮'}}


def diffs(a, b):
    return gw.diff(a, b, 'character_table', [])


class TestReviews(unittest.TestCase):
    def setUp(self):
        self.reviewed = [{'pathPrefix': 'character_table/char_618_acrbot/talents', 'upstream': '7e560050b0', 'note': '只改战斗表现，无需同步'}]

    def test_first_match_by_commit_records_signature(self):
        d = diffs(OLD, NEW)
        self.assertEqual(len(d), 1)
        self.assertFalse(gw.apply_reviews(d, self.reviewed, '7e560050b03c'))
        self.assertEqual(d[0]['reviewed'], '只改战斗表现，无需同步')
        self.assertEqual(self.reviewed[0]['signatures'], [d[0]['sig']])

    def test_unrelated_upstream_commit_keeps_review(self):
        gw.apply_reviews(diffs(OLD, NEW), self.reviewed, '7e560050b03c')
        later = diffs(OLD, NEW)                       # same difference, newer upstream commit
        self.assertFalse(gw.apply_reviews(later, self.reviewed, 'aaaaaaaaaaaa'))
        self.assertEqual(later[0]['reviewed'], '只改战斗表现，无需同步')

    def test_same_field_changed_again_needs_review(self):
        gw.apply_reviews(diffs(OLD, NEW), self.reviewed, '7e560050b03c')
        changed = diffs(OLD, NEWER)
        self.assertTrue(gw.apply_reviews(changed, self.reviewed, 'bbbbbbbbbbbb'))
        self.assertIsNone(changed[0]['reviewed'])

    def test_signature_uses_full_values(self):
        long_a, long_b = 'x' * 200 + 'a', 'x' * 200 + 'b'
        a = gw.diff({'k': long_a}, {'k': long_b}, 'p', [])[0]
        b = gw.diff({'k': long_a}, {'k': 'x' * 200 + 'c'}, 'p', [])[0]
        self.assertEqual(a['new'], b['new'])          # stored text is cut to 160 chars
        self.assertNotEqual(a['sig'], b['sig'])


class TestCompare(unittest.TestCase):
    def tables(self, act):
        files = {gw.FILES[0]: act, gw.FILES[1]: {'char_1': {'name': 'x'}}, gw.FILES[2]: {}}
        return lambda commit, rel: files[rel]

    def test_dropped_season_block_is_reported(self):
        old = {'activity': {'AUTOCHESS': {'act3autochess': {'data': {'charShopChessDatas': {'a': {'charId': 'char_1'}}}}}}}
        new = {'activity': {'AUTOCHESS': {}}}
        files_old, files_new = self.tables(old), self.tables(new)
        d, n = gw.compare('old', 'new', loader=lambda commit, rel: (files_old if commit == 'old' else files_new)(commit, rel))
        self.assertEqual([(x['path'], x['kind']) for x in d], [('activity.AUTOCHESS.act3autochess', 'removed')])
        self.assertEqual(n, 1)
        self.assertTrue(gw.apply_reviews(d, [], 'newsha'))

    def test_same_block_has_no_difference(self):
        act = {'activity': {'AUTOCHESS': {'act3autochess': {'data': {'charShopChessDatas': {'a': {'charId': 'char_1'}}}}}}}
        d, _ = gw.compare('old', 'new', loader=self.tables(act))
        self.assertEqual(d, [])


if __name__ == '__main__':
    unittest.main()
