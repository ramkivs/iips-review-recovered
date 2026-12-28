import json
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[3]
BASE = ROOT / 'handoff/banking-v3-blueprint'

class IssuerShareCountTests(unittest.TestCase):
    def test_leads_are_not_admitted_or_assumed_denominators(self):
        rows = json.loads((BASE / 'PHASE-1-ISSUER-SHARE-COUNT-LEADS.json').read_text())['rows']
        self.assertEqual(len(rows), 5)
        self.assertEqual(len({(r['issuer'],r['quarter']) for r in rows}), 5)
        self.assertTrue(all(not r['candidate_eligible'] and not r['bvps_denominator_established'] and r['raw_document_bytes_sha256'] is None for r in rows))
        h = next(r for r in rows if r['issuer']=='HDFC_Bank')
        self.assertEqual(h['bonus_shares_issued_during_fy'], 7677039761)
        self.assertEqual(h['total_paid_up_equity_shares'], 15393368328)
        action = h['hdfc_bonus_action']
        self.assertEqual(action['allotment_date'], '2025-08-28')
        self.assertEqual(action['local_results_physical_pages'], [3, 10])
        self.assertIn('not the ex-date', action['limitations'])

    def test_explorer_links_only_bvps_and_preserves_withholding(self):
        data = json.loads((BASE / 'phase1-row-assessment/assessment.json').read_text())
        rows = [r for r in data['rows'] if r['issuer_share_count_lead']]
        self.assertEqual(len(rows), 5)
        self.assertTrue(all(r['field']=='bookValuePerShare' and not r['candidate_eligible'] and r['quarter_end_claim']==r['issuer_share_count_lead']['period_end'] for r in rows))
        self.assertEqual(len([r for r in rows if r['issuer']=='ICICI_Bank']), 3)

if __name__ == '__main__':
    unittest.main()
