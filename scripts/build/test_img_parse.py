"""Tests for scripts/research/img_parse.py. Pure functions run under system python3; the image-matching test needs the
image venv (cv2) and the portrait cache, and is skipped otherwise."""
import importlib.util
import json
import os
import sys
import tempfile
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'research'))
import img_parse as ip  # noqa: E402

HAS_CV = importlib.util.find_spec('cv2') is not None and importlib.util.find_spec('numpy') is not None


def line(text, x, y, w=60, h=20):
    return {'text': text, 'box': [x, y, w, h], 'score': 0.99}


class TestGeometry(unittest.TestCase):
    def test_iou(self):
        self.assertAlmostEqual(ip.iou((0, 0, 10, 10), (0, 0, 10, 10)), 1.0)
        self.assertEqual(ip.iou((0, 0, 10, 10), (20, 20, 5, 5)), 0.0)
        self.assertAlmostEqual(ip.iou((0, 0, 10, 10), (5, 0, 10, 10)), 50 / 150)

    def test_group_candidates_margin(self):
        c = [{'name': '余', 'box': (0, 0, 100, 100), 'score': 50.0},
             {'name': '烈夏', 'box': (5, 5, 100, 100), 'score': 8.0},
             {'name': '余', 'box': (2, 2, 100, 100), 'score': 12.0},     # same operator, does not count as second
             {'name': '黍', 'box': (500, 0, 100, 100), 'score': 30.0}]
        g = ip.group_candidates(c)
        self.assertEqual([x['name'] for x in g], ['余', '黍'])
        self.assertEqual(g[0]['second'], 8.0)
        self.assertEqual(g[1]['second'], 0.0)

    def test_accept(self):
        self.assertTrue(ip.accept({'score': 30, 'second': 0}))
        self.assertFalse(ip.accept({'score': 9, 'second': 0}))           # too few inliers
        self.assertFalse(ip.accept({'score': 30, 'second': 16}))         # another operator nearly as good
        self.assertTrue(ip.accept({'score': 30, 'second': 15}))


class TestTextChecks(unittest.TestCase):
    BONDS = ['炎', '奥术', '乌萨斯', '迅捷', '投资人']

    def test_bonds_in_single_char_rules(self):
        self.assertEqual(ip.bonds_in('使已激活的炎+奥术层数+2', self.BONDS), {'炎', '奥术'})
        self.assertEqual(ip.bonds_in('炎、投资人', self.BONDS), {'炎', '投资人'})
        self.assertEqual(ip.bonds_in('炎热的夏天', self.BONDS), set())       # 炎 inside an ordinary word

    def test_text_near_below_and_right(self):
        box = (100, 100, 80, 80)
        lines = [line('下方说明', 100, 200), line('右侧说明', 200, 120), line('远处', 600, 600), line('上方标题', 100, 40)]
        got = [l['text'] for l in ip.text_near(box, lines)]
        self.assertEqual(sorted(got), ['下方说明', '右侧说明'])

    def test_name_under(self):
        box = (100, 100, 80, 80)
        self.assertEqual(ip.name_under(box, [line('塔露拉', 105, 175)], {'塔露拉', '余'}), '塔露拉')
        self.assertIsNone(ip.name_under(box, [line('获得时', 105, 175)], {'塔露拉'}))

    def test_check_detection(self):
        op = {'name': '老鲤', 'bonds': ['投资人', '炎'], 'traitBonds': ['炎']}
        det = {'name': '老鲤', 'box': (100, 100, 80, 80)}
        ok = ip.check_detection(det, op, [line('炎+投资人', 100, 200)], self.BONDS, {'老鲤', '余'})
        self.assertTrue(ok['bondsOk'])
        bad = ip.check_detection(det, op, [line('乌萨斯+迅捷', 100, 200), line('余', 105, 175)], self.BONDS, {'老鲤', '余'})
        self.assertFalse(bad['bondsOk'])
        self.assertFalse(bad['nameOk'])
        none = ip.check_detection(det, op, [], self.BONDS, {'老鲤'})
        self.assertIsNone(none['bondsOk'])
        self.assertIsNone(none['nameOk'])


class TestVerify(unittest.TestCase):
    OCR = '叠层核心休整期结束每获得一名干员已激活的炎+聚合+2/+4(最高16/32)获得时盟约之币+1/+2'

    def test_coverage(self):
        bg = set(ip.cjk_bigrams(self.OCR))
        self.assertEqual(ip.line_coverage('休整期结束每获得一名干员', bg), 1.0)
        self.assertLess(ip.line_coverage('战斗中攻击速度大幅提升', bg), 0.2)
        self.assertIsNone(ip.line_coverage('—', bg))

    def test_verify_markdown_drops_and_blanks(self):
        md = ('## 叠层核心\n'
              '| 干员 | 效果 |\n| :--- | :--- |\n'
              '| 风絮 | 休整期结束每获得一名干员已激活的炎+聚合+2/+4 |\n'
              '| 未识别头像 | 战斗中攻击速度大幅提升 |\n'
              '模型自己编的一句总结性话语\n'
              '获得时盟约之币+1/+2\n')
        out, st = ip.verify_markdown(md, self.OCR, {'风絮'})
        self.assertIn('风絮', out)                     # matched operator names are allowed
        self.assertIn('〔未核对〕', out)               # the invented cell is blanked
        self.assertNotIn('攻击速度', out)
        self.assertNotIn('模型自己编', out)            # the invented line is dropped
        self.assertIn('获得时盟约之币', out)
        self.assertEqual(st['droppedLines'], 1)
        self.assertEqual(st['blankedCells'], 1)
        self.assertIn('| :--- | :--- |', out)          # table structure kept


    def test_tier_suffix_checked_against_data(self):
        md = '| 风絮 (III) | 老鲤 (IV) |\n'          # 老鲤 is tier 5 in the data -> not accepted
        out, st = ip.verify_markdown(md, self.OCR, {'风絮', '老鲤'}, tiers={'风絮': 3, '老鲤': 5})
        self.assertIn('风絮 (III)', out)
        self.assertNotIn('老鲤 (IV)', out)
        self.assertEqual(st['blankedCells'], 1)

    def test_header_long_cell_is_checked(self):
        md = '| 干员 | 模型自己编了很长的一段列名 |\n| --- | --- |\n| 风絮 | 获得时盟约之币+1/+2 |\n'
        out, st = ip.verify_markdown(md, self.OCR, {'风絮'})
        self.assertIn('| 干员 |', out)                # short header label kept
        self.assertNotIn('模型自己编', out)
        self.assertEqual(st['blankedCells'], 1)


class TestQueue(unittest.TestCase):
    def test_build_queue(self):
        tmp = Path(tempfile.mkdtemp())
        posts = {'posts': [
            {'id': '1', 'title': '炎一图流', 'images': ['u1', 'u2'], 'stats': {'liked': '10', 'collected': '10'}},
            {'id': '2', 'title': '今天的晚饭', 'images': ['u3'], 'stats': {'liked': '999'}},
            {'id': '3', 'title': '乌萨斯攻略', 'images': ['u4'], 'stats': {'liked': '100', 'collected': '0'}},
            {'id': '4', 'title': '阵容推荐', 'images': [], 'stats': {}},
        ]}
        pp = tmp / 'posts.json'
        pp.write_text(json.dumps(posts, ensure_ascii=False), encoding='utf-8')
        (tmp / '1_1.json').write_text('{}', encoding='utf-8')            # already parsed
        q = ip.build_queue(tmp, {'failed': {'3_0': {'n': 3}}}, pp)
        self.assertEqual([x['key'] for x in q], ['1_0'])
        q = ip.build_queue(tmp, {'failed': {'3_0': {'n': 2}}}, pp)
        self.assertEqual([x['key'] for x in q], ['3_0', '1_0'])         # 100 > 10 + 3*10
        (tmp / 'transcripts').mkdir()
        (tmp / 'transcripts' / '3_0.md').write_text('<!-- post=3 -->\nNO_GUIDE_TEXT\n', encoding='utf-8')
        q = ip.build_queue(tmp, {'failed': {}}, pp)
        self.assertEqual([x['key'] for x in q], ['1_0'])                 # old transcript said: no guide text

    def test_should_start(self):
        self.assertTrue(ip.should_start(0, 600))
        self.assertFalse(ip.should_start(500, 600))


@unittest.skipUnless(HAS_CV and ip.PORTRAITS.exists(), 'needs the image venv (cv2) and the portrait cache')
class TestMatching(unittest.TestCase):
    def test_finds_pasted_portrait_crops(self):
        import cv2
        import numpy as np
        ops = ip.load_operators()
        pick = [o for o in ops if (ip.PORTRAITS / f"{o['charId']}_2.png").exists()][:3]
        canvas = np.full((900, 1200, 3), 245, np.uint8)
        for i, o in enumerate(pick):
            p = ip.read_image(str(ip.PORTRAITS / f"{o['charId']}_2.png"))
            face = cv2.resize(p[20:200, 0:180], (220, 220))                   # square crop of the upper portrait, scaled
            cv2.putText(face, 'IV', (8, 210), cv2.FONT_HERSHEY_SIMPLEX, 1.2, (255, 255, 255), 3)   # tier badge
            canvas[100:320, 100 + i * 360:320 + i * 360] = face
        got = [g for g in ip.match_avatars(canvas, ops) if ip.accept(g)]
        self.assertEqual(sorted(g['name'] for g in got), sorted(o['name'] for o in pick))


if __name__ == '__main__':
    unittest.main()
