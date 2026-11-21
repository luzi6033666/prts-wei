"""refresh.py: fresh documents are read before the backlog."""
import datetime
import os
import sys
import unittest

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'research'))
import refresh  # noqa: E402


class TestOrder(unittest.TestCase):
    def test_fresh_first_then_weight(self):
        today = datetime.date(2026, 11, 21)
        docs = [
            {'id': 'biliasr:BV_old_0', 'date': '2026-11-10', 'weight': 900000},
            {'id': 'skland:new_small', 'date': '2026-11-20', 'weight': 50},
            {'id': 'skland:new_big', 'date': '2026-11-19', 'weight': 5000},
            {'id': 'skland:old', 'date': '2026-11-18', 'weight': 100000},
            {'id': 'bili:nodate', 'date': None, 'weight': 10},
        ]
        self.assertEqual([d['id'] for d in refresh.order(docs, today)],
                         ['skland:new_big', 'skland:new_small', 'biliasr:BV_old_0', 'skland:old', 'bili:nodate'])


if __name__ == '__main__':
    unittest.main()
