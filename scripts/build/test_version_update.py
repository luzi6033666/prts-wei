"""The version update workflow decides from the data, never from a date written into a script (2026-12-02 showed
what a missed update costs: guides, engine rules and page facts kept describing the old game)."""
import os
import sys
import unittest

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import version_update as vu  # noqa: E402

PINNED = 'a4a8be6de10f69f96490c0d3e7282759b8b0941c'
NEW = 'b' * 40
V1 = {'id': 'V3_1', 'from': '2026-11-08T16:00:00+08:00', 'until': '2026-12-02T06:59:59+08:00', 'label': '开放'}
V2 = {'id': 'V3_1_1', 'from': '2026-12-02T07:00:00+08:00', 'until': None, 'label': '12.02 调整'}
V3 = {'id': 'V3_1_2', 'from': '2026-12-23T05:00:00+08:00', 'until': None}


def check(needs=True, sha=NEW, diffs=()):
    return {'needsResync': needs, 'latest': {'sha': sha, 'message': '[CN UPDATE] Client:2.8.21 Data:26-12-22-10-00-00-abc'},
            'differences': list(diffs)}


class Due(unittest.TestCase):
    def test_nothing_due_when_pinned_and_shown_are_current(self):
        self.assertIsNone(vu.due(check(needs=False), PINNED, 'V3_1_1', 'V3_1_1'))
        self.assertIsNone(vu.due(check(sha=PINNED), PINNED, 'V3_1_1', 'V3_1_1'))   # needsResync but nothing newer

    def test_new_commit_in_the_same_block_is_a_plain_refresh(self):
        d = vu.due(check(), PINNED, 'V3_1_1', 'V3_1_1', 'V3_1_1')
        self.assertEqual((d['sha'], d['to'], d['archive'], d['reason']), (NEW, 'V3_1_1', False, 'upstream'))

    def test_new_commit_with_a_started_block_archives_first(self):
        d = vu.due(check(), PINNED, 'V3_1_1', 'V3_1_1', 'V3_1_2')
        self.assertEqual((d['to'], d['archive']), ('V3_1_2', True))
        self.assertEqual(vu.target_key(d), 'bbbbbbbbbb:V3_1_2')

    def test_a_block_published_ahead_is_due_once_it_starts(self):
        d = vu.due(check(needs=False), PINNED, 'V3_1_1', 'V3_1_2')
        self.assertEqual((d['sha'], d['to'], d['archive'], d['reason']), (None, 'V3_1_2', True, 'block-started'))
        self.assertEqual(vu.target_key(d), 'pinned:V3_1_2')

    def test_season_block_moved_upstream_needs_a_person(self):
        d = vu.due(check(diffs=[{'path': 'activity.AUTOCHESS.act3autochess', 'kind': 'removed'}]), PINNED, 'V3_1_1', 'V3_1_1')
        self.assertEqual(d['reason'], 'season-moved')


class Archive(unittest.TestCase):
    season = {'sequence': 'Ⅰ', 'name': '卫戍协议·规程'}

    def test_named_after_the_old_block_and_labelled_by_the_new_one(self):
        a = vu.archive_args('regulation-s1', self.season, V2, V3)
        self.assertEqual(a['dst'], 'regulation-s1-1202')
        self.assertEqual(a['label'], '序列Ⅰ（12.23 调整前）')
        self.assertEqual(a['from'], V2['from'])
        self.assertEqual(a['until'], '2026-12-23T04:59:00+08:00')   # the old block had no end yet
        self.assertEqual(a['source'], 'src-gd-kengxxiao-1202')
        self.assertIn('V3_1_1', a['note'])

    def test_the_old_blocks_own_end_wins(self):
        self.assertEqual(vu.archive_args('regulation-s1', self.season, V1, V2)['until'], V1['until'])
        self.assertEqual(vu.archive_args('regulation-s1', self.season, V1, V2)['dst'], 'regulation-s1-1108')


class Sources(unittest.TestCase):
    src = [{'id': 'src-x'}, {'id': 'src-gd-kengxxiao', 'name': 'Kengxxiao', 'url': f'https://github.com/Kengxxiao/ArknightsGameData/tree/{PINNED}',
                             'version': 'old', 'accessedAt': '2026-12-04'}, {'id': 'src-y'}]

    def test_repin(self):
        out = vu.repin_sources(self.src, NEW, check()['latest']['message'], '2026-12-23')
        g = out[1]
        self.assertTrue(g['url'].endswith(NEW))
        self.assertEqual(g['version'], 'bbbbbbbbbbbb · Client 2.8.21 · Data 26-12-22-10-00-00')
        self.assertEqual(g['accessedAt'], '2026-12-23')
        self.assertEqual(vu.pinned_commit(out), NEW)
        self.assertEqual(vu.pinned_commit(self.src), PINNED)   # the input is left alone

    def test_archive_copy_keeps_the_old_commit(self):
        a = vu.archive_args('regulation-s1', {'sequence': 'Ⅰ'}, V2, V3)
        out = vu.add_archive_source(self.src, a)
        self.assertEqual([s['id'] for s in out], ['src-x', 'src-gd-kengxxiao', 'src-gd-kengxxiao-1202', 'src-y'])
        self.assertTrue(out[2]['url'].endswith(PINNED))
        self.assertEqual(vu.add_archive_source(out, a), out)   # once

    def test_archive_copies_the_prts_pages_at_their_revision(self):
        a = vu.archive_args('regulation-s1', {'sequence': 'Ⅰ'}, V2, V3)
        src = [*self.src, {'id': 'src-prts-record', 'name': 'PRTS · 盟约记录', 'url': 'https://prts.wiki/w/x', 'version': 'rev 457473 · 2026-12-06'}]
        out = vu.add_archive_source(src, a)
        self.assertEqual([s['id'] for s in out][-2:], ['src-prts-record', 'src-prts-record-1202'])
        self.assertEqual(out[-1]['url'], 'https://prts.wiki/index.php?oldid=457473')
        self.assertEqual(out[-1]['name'], 'PRTS · 盟约记录（序列Ⅰ 12.23 调整前）')
        self.assertEqual(a['sources']['src-prts-battlefield'], 'src-prts-battlefield-1202')


class Notices(unittest.TestCase):
    def test_texts(self):
        p = vu.notice_pending(V3)
        self.assertEqual(p['tag'], '数据待更新')
        self.assertIn('12 月 23 日', p['text'])
        d = vu.notice_done('regulation-s1', V3, True)
        self.assertEqual((d['tag'], d['link']['href']), ('12.23 调整', '/regulation-s1/changes/'))
        self.assertIn('存档', d['text'])
        self.assertNotIn('存档', vu.notice_done('regulation-s1', V3, False)['text'])


class ArchiveLine(unittest.TestCase):
    """a second in-season update archives the season again; the new archive still cites operators that left in the
    first one, so lookups go through every archive of the season (found by `version_update.py rehearse --archive`)"""

    def test_archives_of_an_archive_are_its_siblings(self):
        import json
        import tempfile
        import nicknames
        with tempfile.TemporaryDirectory() as root:
            for sid, of in (('s', None), ('s-1108', 's'), ('s-1202', 's'), ('other', None)):
                os.makedirs(os.path.join(root, 'data', 'seasons', sid))
                with open(os.path.join(root, 'data', 'seasons', sid, 'season.json'), 'w') as f:
                    json.dump({'id': sid, **({'archive': {'of': of}} if of else {})}, f)
            self.assertEqual(nicknames.archived_versions('s', root), ['s-1108', 's-1202'])
            self.assertEqual(nicknames.archived_versions('s-1202', root), ['s-1108'])
            self.assertEqual(nicknames.archived_versions('other', root), [])


if __name__ == '__main__':
    unittest.main()
