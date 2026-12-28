import copy
import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import phase1_bse_close_review as b

ROOT = Path(__file__).resolve().parents[3]


class BSEReviewTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.data = b.build(ROOT)
        cls.rows = cls.data['rows']

    def test_distinct_exchange_close_not_settlement(self):
        expected = {'AU_SFB': ('842.75', '842.70'), 'HDFC_Bank': ('731.80', '731.55'),
                    'ICICI_Bank': ('1205.20', '1205.90'), 'SBI': ('979.80', '979.40')}
        self.assertEqual({r['issuer']: (r['bse_cls_price_inr'], r['bse_settlement_price_inr']) for r in self.rows}, expected)
        self.assertTrue(all(not r['candidate_eligible'] and r['exchange_row_text_matches_local'] for r in self.rows))

    def test_duplicate_and_identity_mismatch_rejected(self):
        row = self.rows[0]['bse_source_row']
        with self.assertRaises(ValueError):
            b.unique_identity([row, row], b.TARGETS['AU_SFB'])
        bad = copy.deepcopy(row); bad['TckrSymb'] = 'SBIN'
        with self.assertRaises(ValueError):
            b.unique_identity([bad], b.TARGETS['AU_SFB'])

    def test_invalid_prices_and_activity_rejected(self):
        for key, value in [('ClsPric', '0'), ('ClsPric', 'NaN'), ('TtlTradgVol', '0'), ('TradDt', '2026-03-31'), ('Src', 'NSE')]:
            bad = copy.deepcopy(self.rows[0]['bse_source_row']); bad[key] = value
            with self.subTest(key=key, value=value), self.assertRaises(ValueError):
                b.validate(bad)

    def test_matching_text_does_not_imply_admission(self):
        for row in self.rows:
            self.assertIn('STUDY_AS_OF_NOT_PINNED', row['open_requirements'])
            self.assertIn('SOURCE_FILE_BYTE_IDENTITY_TO_BSE_NOT_PROVEN', row['open_requirements'])
            self.assertFalse(row['candidate_eligible'])


class BSEExplorerIntegrationTests(unittest.TestCase):
    def test_explorer_has_exactly_four_linked_bse_references(self):
        import json
        data = json.loads((ROOT / 'handoff/banking-v3-blueprint/phase1-row-assessment/assessment.json').read_text())
        rows = [r for r in data['rows'] if r['bse_reference_not_admitted'] is not None]
        self.assertEqual(len(rows), 4)
        self.assertTrue(all(r['field'] == 'marketClose' and r['quarter'] == 'Q4FY26' and not r['candidate_eligible'] for r in rows))


if __name__ == '__main__':
    unittest.main()
