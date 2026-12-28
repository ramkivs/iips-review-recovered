import copy
import json
import unittest
from pathlib import Path
import phase1_bse_snapshot_review as snapshot

ROOT = Path(__file__).resolve().parents[3]


class SnapshotTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.result = snapshot.build(ROOT)

    def test_four_distinct_prices_and_review_date(self):
        self.assertEqual(self.result['unique_price_observations'], 4)
        self.assertEqual({r['issuer']: r['cls_price_inr'] for r in self.result['rows']},
                         {'AU_SFB': '957.15', 'HDFC_Bank': '868.60', 'ICICI_Bank': '1676.05', 'SBI': '1140.20'})
        for r in self.result['rows']:
            self.assertTrue(r['retrieved_later'])
            self.assertEqual(len(r['reused_for_quarter_review_labels']), 4)
            self.assertFalse(r['candidate_eligible'])
            self.assertTrue(r['not_a_quarter_end_or_point_in_time_price'])
            self.assertIn('FULL_EXCHANGE_FILE_BYTES_AND_HASH_NOT_CAPTURED', r['open_requirements'])

    def test_fail_closed_on_bad_row(self):
        row = self.result['rows'][0]['source_row']
        for k,v in [('TradDt','2026-12-10'), ('Src','NSE'), ('ClsPric','NaN'), ('TtlTradgVol','0')]:
            bad = copy.deepcopy(row); bad[k] = v
            with self.subTest(k=k), self.assertRaises(ValueError):
                snapshot.validate(bad)

    def test_explorer_links_sixteen_without_sixteen_prices(self):
        path = ROOT / 'handoff/banking-v3-blueprint/phase1-row-assessment/assessment.json'
        data = json.loads(path.read_text(encoding='utf-8'))
        rows = [r for r in data['rows'] if r['bse_common_snapshot_reference']]
        self.assertEqual(len(rows), 16)
        self.assertEqual(len({(r['issuer'], r['bse_common_snapshot_reference']['cls_price_inr']) for r in rows}), 4)
        self.assertTrue(all(r['field'] == 'marketClose' and not r['candidate_eligible'] for r in rows))


if __name__ == '__main__':
    unittest.main()
