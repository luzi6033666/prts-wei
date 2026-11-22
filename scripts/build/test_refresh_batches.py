"""refresh.py: a batch that agy did not answer must stay selectable on the next run."""
import os
import sys
import tempfile
import unittest

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'research'))
import refresh  # noqa: E402

TEXT_A = '三本森蚺精灵奥，第六回合升四本再抓阿戈尔，阵容先凑精准再补灵巧。' * 3
TEXT_B = '远见电表倒转，前五回合存钱不升本，第八回合一口气升到五本。' * 3


def doc(pid, text):
    return {'id': pid, 'url': 'https://example.invalid/' + pid, 'title': pid, 'author': 'a', 'date': '2026-11-22', 'text': text}


class TestExtractBatches(unittest.TestCase):
    def test_failed_batch_is_not_indexed_or_seen(self):
        docs = {'skland:1': doc('skland:1', TEXT_A), 'skland:2': doc('skland:2', TEXT_B)}
        batches = [[('skland:1', 'x')], [('skland:2', 'y')]]

        def runner(batch_dir, name, model):
            if name == 'batch_01.txt':
                return None, None            # every model failed (503 / quota)
            return {'claims': [{'type': 'timeline', 'statement': '六回合升四本',
                                'evidence': [{'post_id': 'skland:1', 'quote': '第六回合升四本再抓阿戈尔'}]}]}, 'm'

        idx, seen = {}, set()
        with tempfile.TemporaryDirectory() as tmp:
            claims, rejected, used, failed = refresh.extract_batches(batches, docs, idx, seen, tmp, 'm', runner=runner)
        self.assertEqual(failed, 1)
        self.assertEqual(len(claims), 1)
        self.assertEqual(claims[0]['quotes'][0]['quote'], '第六回合升四本再抓阿戈尔')
        self.assertEqual(set(idx), {'skland:1'})
        self.assertEqual(seen, {'skland:1'})
        # the failed document is selectable again
        self.assertNotIn('skland:2', idx)
        self.assertNotIn('skland:2', seen)

    def test_existing_index_entry_is_not_replaced(self):
        docs = {'skland:1': doc('skland:1', TEXT_A)}
        idx = {'skland:1': {'url': 'u', 'title': 'old', 'author': 'a', 'date': 'd', 'text': TEXT_A}}
        with tempfile.TemporaryDirectory() as tmp:
            refresh.extract_batches([[('skland:1', 'x')]], docs, idx, set(), tmp, 'm', runner=lambda *a: ({'claims': []}, 'm'))
        self.assertEqual(idx['skland:1']['title'], 'old')


if __name__ == '__main__':
    unittest.main()
