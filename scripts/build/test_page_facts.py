"""Page text must not hard-code facts that move with the game data.

12.02 (an in-season balance update) left pages saying “143 名干员”, “权重都是 50”, “205 组”, “版本 26-11-06…” and
“等待版本更新” long after the data said otherwise (that last one is now chosen by hasUpdate() in src/lib/versions.ts). Counts, weights and version strings are computed from the data at
build time instead; this test fails when one is written into page code again.

Allowed: comments, and a dated historical statement (the line says when it was checked: “2026-11-12 核对时…”).
"""
import os
import re
import unittest

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
PATTERNS = [
    (r'\d{2,3} 名(?:干员|候选|敌人|领袖)', 'a count of operators / candidates / enemies'),
    (r'权重(?:都是|均为) ?\d', 'a draw weight'),
    (r'（\d{2,} 组）', 'a count of analysed combinations'),
    (r'\d{2}-\d{2}-\d{2}-\d{2}-\d{2}-\d{2}', 'a game data version'),
    (r'\d{2,3}/\d{2,3} 条', 'a cross-check tally'),
    (r'领袖 \d+ 个|敌人 \d+ 个|地图 \d+ 张|共 \d{2,} 张', 'an entity count'),
    (r'src-official-\d+', 'a specific announcement (take it from season.versions[].sources)'),
]


def page_lines():
    for dp, dn, fn in os.walk(os.path.join(ROOT, 'src')):
        for f in fn:
            if not f.endswith(('.ts', '.tsx')) or '.test.' in f:
                continue
            p = os.path.join(dp, f)
            with open(p, encoding='utf-8') as fh:
                for i, line in enumerate(fh, 1):
                    s = line.strip()
                    if s.startswith(('//', '*', '/*', '/**')):
                        continue
                    yield os.path.relpath(p, ROOT), i, line


class PageFacts(unittest.TestCase):
    def test_no_hard_coded_data_facts(self):
        bad = []
        for rel, i, line in page_lines():
            if '核对时' in line:
                continue
            code = re.sub(r'\$\{[^}]*\}', '', line)   # numbers inside template expressions are computed
            for rx, what in PATTERNS:
                if re.search(rx, code):
                    bad.append(f'{rel}:{i}: {what}: {line.strip()[:120]}')
        self.assertEqual(bad, [], 'hard-coded data facts in page code; compute them from the data:\n' + '\n'.join(bad))


if __name__ == '__main__':
    unittest.main()
