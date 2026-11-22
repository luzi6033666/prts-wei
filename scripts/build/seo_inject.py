"""After `next build` (npm postbuild): give every exported page a canonical link, Open Graph tags and
JSON-LD breadcrumbs, and write llms.txt.

The root layout cannot know a page's own path in a static export, so this works on out/. Every value
comes from the built pages themselves (their <title> and description); nothing is written for crawlers
that a reader cannot see. A page that sets its own canonical link keeps it and gets the rest; a page that
already carries the Open Graph block is left alone, so a second run changes nothing.

    python3 scripts/build/seo_inject.py out
"""
import html
import json
import re
import sys
from pathlib import Path

SITE_URL = "https://prts.luzi66.de"
SITE_NAME = "卫戍协议研究所"
SKIP = {"_next", "_not-found", "brand", "img", "404"}
TITLE_RE = re.compile(r"<title>(.*?)</title>", re.S)
DESC_RE = re.compile(r'<meta name="description" content="([^"]*)"')
CANONICAL_RE = re.compile(r'<link rel="canonical" href="([^"]*)"')
MARKER = 'property="og:site_name"'


def pages(out: Path):
    for page in sorted(out.rglob("index.html")):
        rel = page.relative_to(out)
        if not rel.parts[:-1] or rel.parts[0] not in SKIP:
            yield rel


def url_of(rel: Path) -> str:
    return SITE_URL + "/" + "".join(part + "/" for part in rel.parts[:-1])


def meta_of(text: str):
    title = TITLE_RE.search(text)
    desc = DESC_RE.search(text)
    return (html.unescape(title.group(1)).strip() if title else "",
            html.unescape(desc.group(1)).strip() if desc else "")


def short(title: str) -> str:
    suffix = " · " + SITE_NAME
    return title[: -len(suffix)] if title.endswith(suffix) else title


def crumb(title: str) -> str:
    """Breadcrumb name: the page's own name, without the section and season that the trail already shows."""
    return short(title).split(" · ")[0]


def json_ld(graph) -> str:
    text = json.dumps({"@context": "https://schema.org", "@graph": graph}, ensure_ascii=False, separators=(",", ":"))
    return text.replace("<", "\\u003c")


def head_block(rel: Path, title: str, desc: str, titles: dict, canonical: str = "") -> str:
    url = canonical or url_of(rel)
    website = {"@type": "WebSite", "@id": SITE_URL + "/#website", "name": SITE_NAME, "url": SITE_URL + "/", "inLanguage": "zh-CN"}
    graph = [website]
    if rel.parts[:-1]:
        page = {"@type": "WebPage", "@id": url + "#page", "name": short(title), "url": url, "inLanguage": "zh-CN", "isPartOf": {"@id": website["@id"]}}
        if desc:
            page["description"] = desc
        graph.append(page)
        crumbs = [(SITE_NAME, SITE_URL + "/")]
        for depth in range(1, len(rel.parts)):
            parent = Path(*rel.parts[:depth], "index.html")
            if parent in titles:
                crumbs.append((crumb(titles[parent]), url if parent == rel else url_of(parent)))
        graph.append({"@type": "BreadcrumbList", "itemListElement": [
            {"@type": "ListItem", "position": i, "name": name, "item": item} for i, (name, item) in enumerate(crumbs, 1)]})
    attr = lambda value: html.escape(value, quote=True)
    tags = [
        f'<meta property="og:site_name" content="{SITE_NAME}"/>',
        '<meta property="og:locale" content="zh_CN"/>',
        '<meta property="og:type" content="website"/>',
        f'<meta property="og:title" content="{attr(title)}"/>',
        f'<meta property="og:url" content="{url}"/>',
        '<meta name="twitter:card" content="summary"/>',
    ]
    if desc:
        tags.insert(4, f'<meta property="og:description" content="{attr(desc)}"/>')
    if not canonical:
        tags.insert(0, f'<link rel="canonical" href="{url}"/>')
    tags.append(f'<script type="application/ld+json">{json_ld(graph)}</script>')
    return "".join(tags)


def llms_text(titles: dict, descs: dict) -> str:
    root = Path("index.html")
    site_desc = descs.get(root, "")
    # Pages without a description of their own inherit the site's: list only descriptions that say something new.
    own = lambda rel: f"：{descs[rel]}" if descs.get(rel) and descs[rel] != site_desc else ""
    children = lambda top: sorted(rel for rel in titles if len(rel.parts) == 3 and rel.parts[0] == top.parts[0])
    # Current material first: a section whose pages are marked （历史） goes after the rest.
    historic = lambda top: any("（历史）" in titles[rel] for rel in children(top))
    tops = sorted((rel for rel in titles if len(rel.parts) == 2), key=lambda rel: (historic(rel), rel))
    lines = [f"# {SITE_NAME}", "", f"> {site_desc}", "", "## 栏目"]
    for top in tops:
        lines.append(f"- [{short(titles[top])}]({url_of(top)}){own(top)}")
        lines += [f"  - [{short(titles[child])}]({url_of(child)}){own(child)}" for child in children(top)]
    lines += ["", "## 说明", "- 语言：简体中文", f"- 站点地图：{SITE_URL}/sitemap.xml", ""]
    return "\n".join(lines)


def main(out: Path) -> int:
    texts, titles, descs = {}, {}, {}
    for rel in pages(out):
        text = (out / rel).read_text(encoding="utf-8")
        if "noindex" in text.partition("</head>")[0]:
            continue  # pages that ask not to be indexed get no canonical and stay out of llms.txt
        texts[rel] = text
        titles[rel], descs[rel] = meta_of(text)
    changed = 0
    for rel, text in texts.items():
        head, sep, rest = text.partition("</head>")
        if not sep or MARKER in head:
            continue
        own = CANONICAL_RE.search(head)
        block = head_block(rel, titles[rel], descs[rel], titles, html.unescape(own.group(1)) if own else "")
        (out / rel).write_text(head + block + sep + rest, encoding="utf-8")
        changed += 1
    (out / "llms.txt").write_text(llms_text(titles, descs), encoding="utf-8")
    print(f"seo: {changed} of {len(texts)} pages tagged, llms.txt written")
    return 0


if __name__ == "__main__":
    sys.exit(main(Path(sys.argv[1] if len(sys.argv) > 1 else "out")))
