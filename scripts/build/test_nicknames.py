"""python3 -m unittest discover -s scripts/build -p 'test_*.py'"""
import json, os, re, sys, unittest

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(os.path.dirname(HERE))
sys.path.insert(0, HERE)
import nicknames  # noqa: E402

ALIASES = os.path.join(ROOT, 'data', 'curated', 'regulation-s1', 'aliases.json')
CORPUS = os.path.join(ROOT, 'raw', 'community', 'corpus', 'corpus_index.json')
DIY = os.path.join(ROOT, 'data', 'seasons', 'regulation-s1', 'diy.json')


def load(p):
    with open(p, encoding='utf-8') as f:
        return json.load(f)


class AliasEvidence(unittest.TestCase):
    @unittest.skipUnless(os.path.exists(CORPUS), '原始语料（第三方原文）不在公开仓库里，跳过')
    def test_every_corpus_alias_appears_in_its_evidence(self):
        items = load(ALIASES)['items']
        corpus = load(CORPUS)
        for it in items:
            if it.get('basis') != 'corpus':
                continue
            self.assertTrue(it.get('evidence'), it['id'])
            for pid in it['evidence']:
                self.assertIn(pid, corpus, f"{it['id']}: evidence {pid} not in corpus")
            texts = [(corpus[p].get('text') or '').lower() for p in it['evidence']]
            for a in it['aliases']:
                self.assertTrue(any(a.lower() in t for t in texts), f"{it['id']}: alias {a} not found in any evidence post")

    def test_alias_targets_unique(self):
        owner = {}
        for it in load(ALIASES)['items']:
            key = tuple(it.get('entityIds') or [it.get('entityId')])
            for a in it['aliases']:
                k = nicknames.norm(a)
                self.assertTrue(owner.get(k, key) == key, f'alias {a} maps to {owner.get(k)} and {key}')
                owner[k] = key


class Resolve(unittest.TestCase):
    def test_official_alias_diy_combo(self):
        r = nicknames.resolve
        self.assertEqual(r('霍尔海雅')['via'], 'name')
        self.assertEqual(r('雅雅')['entityId'], r('霍尔海雅')['entityId'])
        self.assertEqual(r(' FF0 ')['entityId'], r('华法琳')['entityId'])
        self.assertEqual(r('维娜维多利亚')['entityId'], r('维娜·维多利亚')['entityId'])
        if os.path.exists(DIY):
            self.assertEqual(r('赤刃明霄陈')['via'], 'diy')
            self.assertEqual(r('火陈')['entityId'], r('赤刃明霄陈')['entityId'])
            self.assertTrue(r('火陈')['entityId'].startswith('diy.'))
        combo = r('精灵奥')
        self.assertIsNone(combo['entityId'])
        self.assertEqual(len(combo['entityIds']), 3)
        self.assertTrue(all(x.startswith('bond.') for x in combo['entityIds']))
        self.assertEqual(r('不存在的名字'), {'entityId': None, 'entityIds': [], 'via': None, 'name': None})

    def test_strategy_by_initiator(self):
        r = nicknames.resolve
        self.assertTrue(r('焰尾策略')['entityId'].startswith('strat.'))
        self.assertEqual(r('追随者分队')['entityId'], r('好多委托！')['entityId'])
        self.assertEqual(r('小贾策略')['entityId'], r('私募基金')['entityId'])

    def test_find_mentions(self):
        ms = nicknames.find_mentions('前期抓雅雅和ff0，第1420回合42来了')
        surf = [m[2] for m in ms]
        self.assertEqual(surf, ['雅雅', 'ff0', '42'])


if __name__ == '__main__':
    unittest.main()