"""scripts/research/parse_prts.py on the 机变阶段 section"""
import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'research'))
import parse_prts  # noqa: E402

PAGE = """==机变阶段==
!colspan=2 | 机变阶段·敌人轮选
|-
| rowspan=2 | {{敌人头像|源石虫|px=80}}
| '''源石虫·特训'''
|-
| style=padding:15px | 为自身下场作战添加1只源石虫，但不获得资金
!colspan=2 | 机变阶段·联合增益/减益
|-
| 锐利
| 无视敌人30%的防御力
|}
<!--
==当前游戏版本中未使用的悬赏决策==
|-
| rowspan=2 | {{敌人头像|鸭爵|px=80}}
| '''鸭爵·悬赏'''
|-
| style=padding:15px | 为自身下场作战添加1只鸭爵
-->
== 装备数据库 ==
"""


class TestJibian(unittest.TestCase):
    def test_rows_in_a_comment_are_not_read(self):
        got = [(x['name'], x['effect']) for x in parse_prts.parse(PAGE)['jibian']]
        self.assertEqual(got, [('源石虫·特训', '为自身下场作战添加1只源石虫，但不获得资金'), ('锐利', '无视敌人30%的防御力')])


if __name__ == '__main__':
    unittest.main()
