"""Synthetic boundary checks; no financial conversion or readiness promotion."""
import json
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch
import ihcl_personal_boundary as boundary


class BoundaryTests(unittest.TestCase):
    def test_claims_and_metrics_are_retained_without_conversion(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            path = root / boundary.CARD
            path.parent.mkdir(parents=True)
            artifacts = [{'artifact_id': '1', 'relative_path': 'a.csv', 'status': 'retrieved_later',
                          'capture_date': '2026-12-25', 'declared_date': '2026-12-24'}]
            path.write_text(json.dumps({'artifacts': artifacts, 'caveats': ['caveat']}))
            metrics = {'OCCUPANCY': '75%', 'REVPAR': '1234'}
            shared = {'statement_row': metrics, 'unsupported_non_bvps_metrics': metrics,
                      'bvps_candidate': None, 'status': 'WITHHELD'}
            join = {'status': 'WITHHELD', 'adapter_report': {'shared_wrapper_report': shared},
                    'identity_claim_comparisons': {'isin': {'result': 'UNVERIFIED'}}}
            with patch.object(boundary, 'run_join', return_value=join):
                result = boundary.build_report(root)
            self.assertEqual(result['identity_and_document_join'], join)
            self.assertEqual(result['personal_card_artifacts_as_supplied'], artifacts)
            self.assertEqual(result['identity_and_document_join']['adapter_report']['shared_wrapper_report']['statement_row'], metrics)
            self.assertIsNone(shared['bvps_candidate'])
            self.assertNotIn('compiler_input', result)
            self.assertEqual(result['status'], 'WITHHELD')


if __name__ == '__main__':
    unittest.main()
