"""Tests for the 多盟约流派 pipeline helpers (scripts/research/multi_bond_agy.py, scripts/build/build_multi_bond.py)."""
import json
import os
import sys
import unittest

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, '..', 'research'))
sys.path.insert(0, HERE)
import multi_bond_agy as mb  # noqa: E402
import build_multi_bond as bmb  # noqa: E402


def post(pid, *arche):
    return {'postId': pid, 'claims': [{'archetype': a, 'statement': f'{a} 概括', 'quotes': [{'quote': f'{a} 原文'}]} for a in arche]}


class TestNewNames(unittest.TestCase):
    def test_needs_two_claims_and_skips_classified(self):
        by = mb.archetype_claims([post('bili:BV1', '大变卡', '精灵奥'), post('skland:2', '大变卡', '精灵奥', '单条'), post('skland:3', '老流派', '老流派')])
        self.assertEqual(mb.new_names(by, {'老流派'}), ['大变卡', '精灵奥'])

    def test_most_claims_first_and_limit(self):
        by = mb.archetype_claims([post('a:1', 'A', 'B', 'B', 'C', 'C', 'C')])
        self.assertEqual(mb.new_names(by, set(), limit=2), ['C', 'B'])


class TestParseReply(unittest.TestCase):
    def test_keeps_only_asked_names_and_valid_fields(self):
        text = '前言 ' + json.dumps({'archetypes': [
            {'name': '大变卡', 'bonds': ['卡西米尔', '不屈', 3], 'strategy': '变形同构', 'conversions': [{'op': '瑕光', 'bond': '精准', 'quote': 'x'}, {'op': 1}], 'evidence': 'e'},
            {'name': '没问过', 'bonds': ['炎', '维多利亚'], 'strategy': None},
            {'name': '大变卡', 'bonds': []},
            {'name': '精灵奥', 'bonds': ['精准'], 'strategy': 'null'},
        ]}, ensure_ascii=False) + ' 后记'
        out = mb.parse_reply(text, ['大变卡', '精灵奥'])
        self.assertEqual([o['name'] for o in out], ['大变卡', '精灵奥'])
        self.assertEqual(out[0]['bonds'], ['卡西米尔', '不屈'])
        self.assertEqual(len(out[0]['conversions']), 1)
        self.assertTrue(out[0]['isMulti'])
        self.assertIsNone(out[1]['strategy'])
        self.assertFalse(out[1]['isMulti'])

    def test_no_json(self):
        with self.assertRaises(ValueError):
            mb.parse_reply('没有 JSON', ['x'])


class TestMerge(unittest.TestCase):
    def test_existing_names_are_never_rewritten(self):
        store = {'_meta': {}, 'archetypes': [{'name': 'A', 'bonds': ['炎']}]}
        mb.merge(store, [{'name': 'A', 'bonds': ['奥术']}, {'name': 'B', 'bonds': ['精准', '灵巧']}], {'at': '2026-11-22', 'model': 'm', 'asked': 2})
        self.assertEqual(store['archetypes'], [{'name': 'A', 'bonds': ['炎']}, {'name': 'B', 'bonds': ['精准', '灵巧']}])
        self.assertEqual(store['_meta']['runs'][-1]['names'], ['B'])


class TestSourceIds(unittest.TestCase):
    def test_post_to_registered_source(self):
        self.assertEqual(bmb.post_source_id('bili:BV1abc'), 'src-bili-BV1abc')
        self.assertEqual(bmb.post_source_id('biliasr:BV1abc_2'), 'src-bili-BV1abc')
        self.assertEqual(bmb.post_source_id('skland:6494540'), 'src-skland-6494540')
        self.assertEqual(bmb.post_source_id('skimg2:6493827_0'), 'src-skland-6493827')


class TestCarriedClaims(unittest.TestCase):
    def test_only_claims_of_posts_that_left_updates_are_carried_under_every_name(self):
        a = {'postId': 'skland:1', 'statement': '甲', 'quote': '甲原文'}
        b = {'postId': 'bili:BV2', 'statement': '乙', 'quote': '乙原文'}
        out = bmb.carried_claims([{'name': '精灵奥', 'aliases': ['精灵奥 ', '三精三灵'], 'claims': [a, b]}], {'skland:1'})
        self.assertEqual(out['精灵奥'], [b])
        self.assertEqual(out['三精三灵'], [b])
        self.assertEqual(bmb.carried_claims([], set()), {})


class TestRepoFiles(unittest.TestCase):
    @unittest.skipUnless(os.path.exists(os.path.join(HERE, '..', '..', 'raw', 'community', 'multi_bond', 'agy_archetypes.json')), '原始语料（第三方原文）不在公开仓库里，跳过')
    def test_stored_classification_and_curated_file_agree(self):
        root = os.path.join(HERE, '..', '..')
        store = mb.load_json(os.path.join(root, 'raw', 'community', 'multi_bond', 'agy_archetypes.json'))
        names = {a['name'] for a in store['archetypes']}
        cur = mb.load_json(os.path.join(root, 'data', 'curated', 'regulation-s1', 'multi-bond.json'))
        for it in cur['items']:
            self.assertIn(it['name'], names)
            self.assertGreaterEqual(len(it['bondIds']), 2)
            self.assertTrue(it['claims'] and it['sources'])


if __name__ == '__main__':
    unittest.main()
