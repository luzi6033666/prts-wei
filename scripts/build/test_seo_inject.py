import json
import re
import sys
import tempfile
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import seo_inject  # noqa: E402

SITE = "卫戍协议研究所"


def page(title, desc=""):
    meta = f'<meta name="description" content="{desc}"/>' if desc else ""
    return f"<!DOCTYPE html><html><head><title>{title}</title>{meta}</head><body>x</body></html>"


class SeoInjectTest(unittest.TestCase):
    def setUp(self):
        self.out = Path(tempfile.mkdtemp())
        files = {
            "index.html": page(SITE, "数据图鉴与攻略"),
            "regulation-s1/index.html": page(f"规程 · {SITE}", "赛季总览"),
            "regulation-s1/operators/index.html": page(f"干员 · {SITE}", "数据图鉴与攻略"),
            "alliance-1/index.html": page(f"盟约 · {SITE}"),
            "alliance-1/bonds/index.html": page(f"盟约图鉴 · 盟约（历史） · {SITE}"),
            "alliance-1/bonds/ship/index.html": page(f"【调和】攻略 · 盟约（历史） · {SITE}").replace(
                "<title>", '<link rel="canonical" href="https://prts.luzi66.de/alliance-1/bonds/ship/"/><title>'),
            "regulation-s1/operators/amiya/index.html": page(f"阿米娅 &amp; &lt;b&gt; · {SITE}", "职业：术师"),
            "404/index.html": page("404"),
            "guides/draft/index.html": page(f"草稿 · {SITE}").replace("<title>", '<meta name="robots" content="noindex"/><title>'),
            "_next/static/x/index.html": page("x"),
        }
        for rel, text in files.items():
            path = self.out / rel
            path.parent.mkdir(parents=True, exist_ok=True)
            path.write_text(text, encoding="utf-8")
        seo_inject.main(self.out)

    def head(self, rel):
        return (self.out / rel).read_text(encoding="utf-8").split("</head>")[0]

    def graph(self, rel):
        block = re.search(r'<script type="application/ld\+json">(.*?)</script>', self.head(rel)).group(1)
        return {node["@type"]: node for node in json.loads(block)["@graph"]}

    def test_every_page_gets_its_own_canonical_url(self):
        self.assertIn('<link rel="canonical" href="https://prts.luzi66.de/"/>', self.head("index.html"))
        self.assertIn('<link rel="canonical" href="https://prts.luzi66.de/regulation-s1/operators/amiya/"/>',
                      self.head("regulation-s1/operators/amiya/index.html"))

    def test_breadcrumbs_use_the_parent_pages_own_titles(self):
        crumbs = self.graph("regulation-s1/operators/amiya/index.html")["BreadcrumbList"]["itemListElement"]
        self.assertEqual([c["name"] for c in crumbs], [SITE, "规程", "干员", "阿米娅 & <b>"])
        self.assertEqual(crumbs[2]["item"], "https://prts.luzi66.de/regulation-s1/operators/")

    def test_crumbs_drop_the_season_the_trail_already_shows(self):
        crumbs = self.graph("alliance-1/bonds/ship/index.html")["BreadcrumbList"]["itemListElement"]
        self.assertEqual([c["name"] for c in crumbs], [SITE, "盟约", "盟约图鉴", "【调和】攻略"])
        self.assertEqual(self.graph("alliance-1/bonds/ship/index.html")["WebPage"]["name"], "【调和】攻略 · 盟约（历史）")

    def test_a_page_with_its_own_canonical_keeps_it_and_gets_the_rest(self):
        head = self.head("alliance-1/bonds/ship/index.html")
        self.assertEqual(head.count('rel="canonical"'), 1)
        self.assertIn('<meta property="og:url" content="https://prts.luzi66.de/alliance-1/bonds/ship/"/>', head)
        self.assertIn('og:title', head)
        before = (self.out / "alliance-1/bonds/ship/index.html").read_text(encoding="utf-8")
        seo_inject.main(self.out)
        self.assertEqual(before, (self.out / "alliance-1/bonds/ship/index.html").read_text(encoding="utf-8"))

    def test_titles_are_escaped_in_tags_and_cannot_close_the_script(self):
        head = self.head("regulation-s1/operators/amiya/index.html")
        self.assertIn('content="阿米娅 &amp; &lt;b&gt; · 卫戍协议研究所"', head)
        block = re.search(r'<script type="application/ld\+json">(.*?)</script>', head).group(1)
        self.assertNotIn("<", block)

    def test_description_only_when_the_page_has_one(self):
        self.assertIn('og:description" content="职业：术师"', self.head("regulation-s1/operators/amiya/index.html"))
        self.assertNotIn("og:description", self.head("alliance-1/index.html"))

    def test_internal_pages_are_left_alone_and_a_second_run_changes_nothing(self):
        self.assertNotIn("canonical", self.head("404/index.html"))
        self.assertNotIn("canonical", self.head("_next/static/x/index.html"))
        self.assertNotIn("canonical", self.head("guides/draft/index.html"))
        before = (self.out / "regulation-s1/index.html").read_text(encoding="utf-8")
        seo_inject.main(self.out)
        self.assertEqual(before, (self.out / "regulation-s1/index.html").read_text(encoding="utf-8"))

    def test_llms_txt_lists_sections_from_the_built_pages(self):
        text = (self.out / "llms.txt").read_text(encoding="utf-8")
        self.assertTrue(text.startswith("# 卫戍协议研究所\n\n> 数据图鉴与攻略\n"))
        self.assertIn("- [规程](https://prts.luzi66.de/regulation-s1/)：赛季总览", text)
        self.assertIn("  - [干员](https://prts.luzi66.de/regulation-s1/operators/)", text)
        self.assertNotIn("阿米娅", text)
        # a description inherited from the site is not repeated; historic seasons come last
        self.assertIn("  - [干员](https://prts.luzi66.de/regulation-s1/operators/)\n", text)
        self.assertLess(text.index("regulation-s1/"), text.index("alliance-1/"))


if __name__ == "__main__":
    unittest.main()
