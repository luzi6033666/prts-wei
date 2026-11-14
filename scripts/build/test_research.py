"""Research layer (grade D) guards: quotes stay verbatim, curated copies stay in sync, names are never guessed."""
import json
import unittest
from pathlib import Path

import build_research as br

ROOT = Path(__file__).resolve().parents[2]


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


if __name__ == '__main__':
    unittest.main()
