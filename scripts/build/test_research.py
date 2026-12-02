"""Research layer (grade D) guards: quotes stay verbatim, curated copies stay in sync, names are never guessed."""
import json
import unittest
from pathlib import Path

import build_research as br
import nicknames

ROOT = Path(__file__).resolve().parents[2]


@unittest.skipUnless(br.CORPUS.exists(), '原始语料（第三方原文）不在公开仓库里，跳过')
class ResearchLayer(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.out = br.build()
        cls.corpus = br.load(br.CORPUS)

    def test_curated_files_match_research_sources(self):
        for name, v in self.out.items():
            p = br.CURATED / name
            self.assertTrue(p.exists(), f'{name} 未生成')
            self.assertEqual(p.read_text(encoding='utf-8'), br.dump(v), f'{name} 与 raw/community/research 不一致')

    def test_every_quote_is_verbatim_and_has_a_source(self):
        checked = 0
        for name, v in self.out.items():
            for c in br.iter_cites({k: x for k, x in v.items() if k != 'sources'}):
                self.assertIn(c['quote'], self.corpus[c['postId']]['text'])
                src = v['sources'][c['postId']]
                self.assertTrue(src['url'].startswith('https://'), c['postId'])
                self.assertEqual(src['url'], self.corpus[c['postId']]['url'])
                checked += 1
        self.assertGreater(checked, 1000)

    def test_tampered_quote_is_rejected(self):
        doc = {'x': [{'postId': next(iter(self.corpus)), 'quote': '这句话不在任何帖子里——测试用'}]}
        self.assertEqual(len(br.verify_quotes(doc, self.corpus, 't')), 1)
        self.assertEqual(len(br.verify_quotes({'x': [{'postId': 'skland:0', 'quote': 'a'}]}, self.corpus, 't')), 1)

    def test_core_bond_stacks_cover_all_core_bonds_only(self):
        bonds = br.load(br.SEASON_DIR / 'bonds.json')
        core = {b['id'] for b in bonds if b['kind'] == 'core'}
        keys = {k for k in self.out['core-bond-stacks.json'] if k not in ('_meta', 'sources')}
        self.assertEqual(keys, core)
        self.assertEqual(br.check_core_bond_stacks({k: v for k, v in self.out["core-bond-stacks.json"].items() if k != "sources"}, bonds), [])

    def test_op_refs_resolve_only_to_real_entities(self):
        ops = {o['id'] for o in br.load(br.SEASON_DIR / 'operators.json')}
        # operators who left the roster in an in-season update are real entries of the archived version
        for a in nicknames.archived_versions(br.SEASON_DIR.name):
            ops |= {o['id'] for o in br.load(br.SEASON_DIR.parent / a / 'operators.json')}
        seen = 0
        for a in self.out['run-guides.json']['archetypes']:
            names = list((a.get('finalLineup') or {}).get('operators', []))
            for g in a.get('phaseGrabs', []):
                names += g['operators']
            self.assertEqual(set(names), set(a['opRefs']))
            for n, r in a['opRefs'].items():
                seen += 1
                if r['id'] is not None:
                    self.assertIn(r['id'], ops, n)
                if r['via'] == 'unresolved':
                    self.assertIsNone(r['id'])
        self.assertGreater(seen, 100)


class UpdatesFeed(unittest.TestCase):
    """攻略动态 (scripts/research/refresh.py): automatic, so the guard is strict."""

    @unittest.skipUnless(br.CORPUS.exists(), '原始语料（第三方原文）不在公开仓库里，跳过')
    def test_published_quotes_are_exact_substrings_of_their_posts(self):
        p = br.CURATED / 'updates.json'
        if not p.exists():
            self.skipTest('尚未运行过增量检索')
        import sys
        sys.path.insert(0, str(ROOT / 'scripts' / 'research'))
        import refresh
        doc = br.load(p)
        corpus = br.load(br.CORPUS)
        self.assertEqual(doc['_meta'].get('grade'), 'D')
        for post in doc['posts']:
            self.assertIn(post['postId'], corpus)
            self.assertEqual(post['url'], corpus[post['postId']]['url'])
            self.assertTrue(post['claims'])
            for c in post['claims']:
                self.assertTrue(c['statement'])
                self.assertTrue(c['quotes'])
                self.assertTrue(refresh.numbers_supported(c['statement'], c['quotes']), c['statement'])
                for q in c['quotes']:
                    self.assertIn(q['quote'], corpus[q['postId']]['text'])

    def test_locate_returns_the_original_span_or_nothing(self):
        import sys
        sys.path.insert(0, str(ROOT / 'scripts' / 'research'))
        import refresh
        text = '前期，先抓 云迹；然后（第3回合）升二本。之后看牌。'
        self.assertEqual(refresh.locate(text, '先抓云迹,然后第3回合升二本'), '先抓 云迹；然后（第3回合）升二本')
        self.assertIsNone(refresh.locate(text, '先抓云迹然后第4回合升二本'))
        self.assertIsNone(refresh.locate(text, '云迹'))  # too short to count as evidence
        idx = {'skland:1': {'text': text}}
        ok, bad = refresh.verify_claims({'claims': [
            {'type': 'timeline', 'statement': '第3回合升二本', 'evidence': [{'post_id': 'skland:1', 'quote': '然后第3回合升二本'}]},
            {'type': 'timeline', 'statement': '编造的', 'evidence': [{'post_id': 'skland:1', 'quote': '第9回合直接升六本找核心'}]},
            {'type': 'timeline', 'statement': '别的帖子', 'evidence': [{'post_id': 'skland:2', 'quote': '然后第3回合升二本'}]},
            {'type': 'nonsense', 'statement': 'x', 'evidence': [{'post_id': 'skland:1', 'quote': '然后第3回合升二本'}]},
        ]}, idx, {'skland:1'})
        self.assertEqual((len(ok), bad), (1, 3))
        q = [{'postId': 'skland:1', 'quote': '5回合花九块钱速升3本，灵巧炎需要火陈作为主输出'}]
        self.assertTrue(refresh.numbers_supported('5回合花9块钱速升三本', q))
        self.assertFalse(refresh.numbers_supported('火陈可打出50%播报', q))
        self.assertTrue(refresh.numbers_supported('灵巧炎以火陈为主输出', q))
        self.assertEqual(ok[0]['quotes'], [{'postId': 'skland:1', 'quote': '然后（第3回合）升二本'}])


if __name__ == '__main__':
    unittest.main()
