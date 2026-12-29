import unittest
import json
from unittest.mock import patch
import phase1_hdfc_q4_artifacts as module
from pathlib import Path
from phase1_hdfc_q4_artifacts import build

ROOT = Path(__file__).resolve().parents[3]

class HdfcQ4ArtifactsTests(unittest.TestCase):
    def test_separate_artifacts_and_unadmitted_status(self):
        data = build(ROOT)
        n, p = data['artifacts']
        self.assertEqual((n['physical_pages'], n['disposition'], n['document_role']), (1, 'notice_only', 'pointer_letter'))
        self.assertEqual((p['physical_pages'], p['disposition'], p['admission_status']), (38, 'presentation_resolved', 'unadmitted_pending_chronology_review'))
        self.assertNotEqual(n['sha256'], p['sha256'])
        self.assertFalse(n['candidate_eligible'] or p['candidate_eligible'])
        self.assertFalse(data['announcement_slot']['verified'])
        self.assertEqual(n['signature_validation'], 'not_verified')
        self.assertEqual(data['market_preconditions'], {'corporate_actions_coverage':'not_evidenced', 'calendar_open_record':'not_evidenced'})

    def test_fails_closed_if_coverage_or_admission_promoted(self):
        original = json.loads((ROOT / module.MANIFEST).read_text())
        original['market_preconditions']['corporate_actions_coverage'] = 'evidenced'
        with patch.object(module.json, 'loads', return_value=original), self.assertRaises(ValueError):
            build(ROOT)
        original['market_preconditions']['corporate_actions_coverage'] = 'not_evidenced'
        original['artifacts'][1]['candidate_eligible'] = True
        with patch.object(module.json, 'loads', return_value=original), self.assertRaises(ValueError):
            build(ROOT)

    def test_bvps_comparison_and_unavailable_draft(self):
        data = build(ROOT)['bvps_review']
        self.assertEqual([x['value'] for x in data['q4_reported']], [366,381,5629,15.39,192.2,203.5])
        self.assertFalse(data['q2fy27_draft']['actual_draft_file_available'])
        self.assertEqual(data['display_differences_only']['q2_draft_minus_q4_standalone_inr_per_share'], 395-366)
        self.assertEqual(data['display_differences_only']['q2_draft_minus_q4_consolidated_inr_per_share'], 395-381)
        self.assertEqual(data['reconciliation'], 'basis_and_denominator_reconciliation_needed_before_phase2')

if __name__=='__main__': unittest.main()
