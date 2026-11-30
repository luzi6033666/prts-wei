"""Invariants of data/curated/<season>/guides.json (built by scripts/research/agy_guides.py verify)."""
import json, os, re, sys, unittest

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
sys.path.insert(0, os.path.join(ROOT, 'scripts', 'build'))
sys.path.insert(0, os.path.join(ROOT, 'scripts', 'research'))
import nicknames  # noqa: E402
# Import the SAME constants/regex the generator uses (agy_guides.py has no import-time side effects),
# so the invariant test cannot silently drift from what verify() emits (review-phase9-visual S1).
from agy_guides import ISO_NOTE, ISO_SHORT, ISO_LONG_RE, cap_full_notes  # noqa: E402

GP = os.path.join(ROOT, 'data', 'curated', 'regulation-s1', 'guides.json')
CP = os.path.join(ROOT, 'raw', 'community', 'guides', 'checks.json')


def jl(p):
    with open(p, encoding='utf-8') as f:
        return json.load(f)


@unittest.skipUnless(os.path.exists(GP), 'guides.json not built')
class GuidesTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.items = jl(GP)['items']
        ops = jl(os.path.join(ROOT, 'data', 'seasons', 'regulation-s1', 'operators.json'))
        cls.bonds = {o['id']: set(o['bondIds']) for o in ops}

    def test_completeness_rule(self):
        for g in self.items:
            full = (len(g['sources']) >= 2 and g['timeline']
                    and any(any(o.get('entityId') for o in l['operators']) for l in g['lineups']))
            self.assertEqual(g['completeness'], 'full' if full else 'partial', g['id'])

    def test_single_item_conversion_is_annotated(self):
        # only 变形同构体 can give a bond (unpacked canGiveBond); a text saying "小鼓转莱塔尼亚" must carry the note
        pat = re.compile(r'(莱塔尼亚小鼓|小鼓|精准狙击镜|狙击镜)[^；。;]{0,16}?转(职|成|为|莱塔)')
        for g in self.items:
            for sec in ('core_idea', 'lineups', 'timeline', 'key_operators', 'equipment', 'placement', 'variants', 'cautions'):
                for x in g.get(sec) or []:
                    for k, v in x.items():
                        if isinstance(v, str) and pat.search(v):
                            self.assertIn('同构', v, (g['id'], sec, k))

    def test_item_name_normalized_in_prose(self):
        # body prose must use the official 变形同构体; verbatim quotes may keep the community's garbled spelling
        q = re.compile(r'「[^」]*」|“[^”]*”|"[^"]*"')
        for g in self.items:
            for sec in ('core_idea', 'lineups', 'timeline', 'key_operators', 'equipment', 'placement', 'variants', 'cautions'):
                for x in g.get(sec) or []:
                    for k, v in x.items():
                        if isinstance(v, str) and k not in ('name', 'cites', 'postId', 'quote'):
                            outside = q.sub('', v)
                            self.assertNotIn('异构体', outside, (g['id'], sec, k))
                            self.assertNotIn('异形体', outside, (g['id'], sec, k))
            for f in ('summary', 'applicable'):
                v = g.get(f)
                if isinstance(v, str):
                    self.assertNotIn('异形体', q.sub('', v), (g['id'], f))

    @unittest.skipUnless(os.path.exists(os.path.join(ROOT, 'raw', 'community', 'corpus', 'corpus_index.json')), '原始语料（第三方原文）不在公开仓库里，跳过')
    def test_triage_notes_have_no_fake_verbatim_quotes(self):
        # Review F2: 〔人数复核〕/〔盟约人数复核〕 prose must not wrap paraphrases in 「」 as if they were
        # verbatim source quotes. Any 「…」 there must appear word-for-word in one of that lineup's cited posts.
        # Coverage boundary (review F2-a, intentionally NOT widened to avoid false positives):
        #  - only the text AFTER a 〔…人数复核〕 marker in lineups[].note is checked; prose before the marker,
        #    and triage notes in other sections (timeline/key_operators/...), are not checked here;
        #  - the baseline is the cited posts' FULL text (not cites[].quote), so a phrase that appears
        #    anywhere in a cited post passes. Single-character fragments pass trivially.
        # cite[] quotes themselves are validated verbatim by agy_guides.py verify (ok_cites / load_overrides).
        idx = jl(os.path.join(ROOT, 'raw', 'community', 'corpus', 'corpus_index.json'))
        q = re.compile(r'「([^」]+)」')
        checked = 0
        for g in self.items:
            for l in g['lineups']:
                n = l.get('note') or ''
                for seg in re.split(r'〔(?:人数复核|盟约人数复核)[^〕]*〕', n)[1:]:
                    seg = seg.split('（机制注')[0].split('（单件不提供盟约')[0]  # drop mechanism note tail
                    posts = [c['postId'] for c in l['cites']]
                    for frag in q.findall(seg):
                        checked += 1
                        self.assertTrue(any(frag in (idx.get(p, {}).get('text') or '') for p in posts),
                                        (g['id'], l['stage'], 'not verbatim in cites: ' + frag))
        # S1 self-check: a regex/marker change could make the loop above check zero fragments and
        # pass vacuously. Fail loudly instead.
        self.assertGreater(checked, 0, 'triage-note guard ran vacuously (no 「」 fragments checked)')

    def test_long_note_pattern_survives_inner_brackets(self):
        s = '前文（机制注：单件主题装备不提供盟约，须与「变形同构体」同时携带（转萨尔贡用「萨尔贡浓茶」）才算——解包数据，B）后文'
        m = ISO_LONG_RE.findall(s)
        self.assertEqual(len(m), 1)
        self.assertTrue(m[0].endswith('——解包数据，B）') and '萨尔贡浓茶' in m[0])
        self.assertEqual(ISO_LONG_RE.findall(ISO_NOTE), [ISO_NOTE])
        self.assertEqual(len(ISO_LONG_RE.findall(ISO_NOTE + '中间' + ISO_NOTE)), 2)

    def test_mechanism_note_once_per_guide(self):
        # Pattern-based (imported ISO_LONG_RE), NOT an exact-string count: rewritten long notes
        # added via overrides must be counted too (review-phase9-data finding 1). guide.021 had
        # 2 long notes but the old exact-string test only saw 1 → false PASS.
        total = 0
        for g in self.items:
            strings = [v for sec in ('core_idea', 'lineups', 'timeline', 'key_operators', 'equipment', 'placement', 'variants', 'cautions')
                       for x in g.get(sec) or [] for k, v in x.items() if isinstance(v, str)]
            strings.append(g.get('summary') or '')
            strings.append(g.get('applicable') or '')
            n = sum(len(ISO_LONG_RE.findall(v)) for v in strings)
            total += n
            self.assertLessEqual(n, 1, (g['id'], 'full mechanism note repeated'))
        # S1 self-check: if the emitted wording ever drifts, findall would match nothing and the
        # assertion above becomes vacuously true. Fail loudly instead.
        self.assertGreater(total, 0, 'ISO_LONG_RE matched nothing — long-note wording may have drifted')

    def test_cap_full_notes_preserves_rewritten_facts_and_dedupes(self):
        # Constructed regression (review-phase9-data finding 1 + general-purpose-1 caveat): a
        # rewritten long note carries unique 「装备→盟约」 facts; a pure canonical note must become
        # the short cross-reference, and NO matched note may be rebuilt/dropped.
        rewrite = ('（机制注：单件主题装备不提供盟约，须与「变形同构体」同时携带才视为对应盟约成员；'
                   '转萨尔贡用「萨尔贡浓茶」、转精准用「精准狙击镜」——解包数据，B）')
        src = '甲' + rewrite + '乙' + ISO_NOTE + '丙'
        out = cap_full_notes([src])[0]
        self.assertIn('转萨尔贡用「萨尔贡浓茶」', out, 'unique facts were dropped')
        self.assertIn('转精准用「精准狙击镜」', out, 'unique facts were dropped')
        self.assertEqual(len(ISO_LONG_RE.findall(out)), 1, 'more than one full note remains')
        self.assertIn(ISO_SHORT, out, 'pure canonical duplicate was not shortened')
        # order-independent: pure note first must not delete the rich note's facts
        out2 = cap_full_notes(['甲' + ISO_NOTE + '乙' + rewrite + '丙'])[0]
        self.assertIn('转精准用「精准狙击镜」', out2, 'rich-note facts lost when pure note came first')
        self.assertEqual(len(ISO_LONG_RE.findall(out2)), 1)
        # single note is left untouched
        self.assertEqual(cap_full_notes(['甲' + ISO_NOTE + '乙'])[0], '甲' + ISO_NOTE + '乙')

    def test_no_self_substitute(self):
        for g in self.items:
            for k in g['key_operators']:
                e = k['op'].get('entityId')
                self.assertFalse(e and any(s.get('entityId') == e for s in k['substitutes']), (g['id'], k['name']))

    def test_strategy_names_are_not_operators(self):
        for g in self.items:
            for l in g['lineups']:
                for o in l['operators']:
                    self.assertNotEqual(o.get('kind'), 'strategy', (g['id'], o['name']))
                    if (o.get('entityId') or '').startswith('strat.'):
                        self.assertEqual(o.get('kind'), 'strategy-unit')

    def test_official_names(self):
        for g in self.items:
            for l in g['lineups']:
                for o in l['operators']:
                    if (o.get('id') or '').startswith('op.'):
                        self.assertEqual(o['name'], nicknames._get().label[o['id']], (g['id'], o))

    def test_no_generation_residue(self):
        blob = json.dumps([{k: v for k, v in g.items() if k != 'corrections'} for g in self.items], ensure_ascii=False)
        self.assertNotRegex(blob, r'又称[:：]\s*无')

    def test_review_regressions(self):
        by = {g['id']: g for g in self.items}
        g011 = by['guide.011']
        self.assertFalse(any('石乐炮决流' in v['name'] for v in g011['variants']))
        self.assertFalse(any('栏位1' in p['text'] for p in g011['placement']))
        final = [l for l in g011['lineups'] if l['stage'].startswith('成型')][0]
        self.assertIn('op.char_4207_branch', {o['entityId'] for o in final['operators']})  # 折桠
        heyak = [k for k in by['guide.001']['key_operators'] if k['op'].get('id') == 'op.char_4027_heyak'][0]
        self.assertNotIn('具备莱塔尼亚', heyak['role'])
        self.assertNotIn('源石污染源', json.dumps(by['guide.001']['timeline'], ensure_ascii=False))

    def test_checks_clean(self):
        if not os.path.exists(CP):
            self.skipTest('checks.json missing')
        c = jl(CP)
        self.assertEqual(c['stale'], [])
        self.assertEqual(c['invalidGameRefs'], [])


if __name__ == '__main__':
    unittest.main()