import json
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

import phase1_row_assessment as a


class AssessmentTests(unittest.TestCase):
    def test_numeric_values_do_not_accept_approximations_or_nan(self):
        self.assertTrue(a.finite_number('17.87'))
        for value in (None, True, '~29', 'NaN', 'Infinity', ''):
            self.assertFalse(a.finite_number(value))

    def test_sanity_does_not_impose_ranges_on_returns(self):
        self.assertEqual(a.numeric_check('roa', '-5'), 'FINITE_NO_RANGE_ASSUMED')
        self.assertEqual(a.numeric_check('casa', '101'), 'OUTSIDE_ZERO_TO_100_REVIEW')
        self.assertEqual(a.numeric_check('marketClose', '0'), 'NOT_POSITIVE')
        self.assertEqual(a.numeric_check('marketClose', '1'), 'POSITIVE')

    def test_path_cannot_escape(self):
        with tempfile.TemporaryDirectory() as t:
            with self.assertRaises(ValueError):
                a.local_path(Path(t), '../other')

    def test_pair_order_is_not_a_basis_verification(self):
        rows = {'nnpa': {'review_state':'REPORTED_LEAD_WITHHELD','reported_lead':'0.4','scope_claim':'STANDALONE'},
                'gnpa': {'review_state':'REPORTED_LEAD_WITHHELD','reported_lead':'1.2','scope_claim':'STANDALONE'}}
        self.assertEqual(a.classify_pair(rows, 'nnpa', 'gnpa'), 'DISPLAY_ORDER_OK_BASIS_UNVERIFIED')
        rows['nnpa']['reported_lead'] = '2'
        self.assertEqual(a.classify_pair(rows, 'nnpa', 'gnpa'), 'DISPLAY_ORDER_REQUIRES_REVIEW')
        rows['gnpa']['scope_claim'] = 'AMBIGUOUS'
        self.assertEqual(a.classify_pair(rows, 'nnpa', 'gnpa'), 'SCOPE_NOT_ESTABLISHED')

    def test_icici_corroboration_local_locators(self):
        from pypdf import PdfReader
        root = Path(__file__).resolve().parents[3]
        corpus = json.loads((root / a.CORROBORATION).read_text())
        self.assertEqual(len(corpus['rows']), 14)
        for row in corpus['rows']:
            with self.subTest(quarter=row['quarter'], field=row['field']):
                path = root / row['local_path']
                self.assertEqual(a.hash_file(path), row['local_sha256'])
                text = PdfReader(path).pages[row['local_page']-1].extract_text().lower()
                for claim in row['local_required_text']:
                    self.assertIn(claim.lower(), text)

    def test_assessment_on_real_inputs(self):
        root = Path(__file__).resolve().parents[3]
        data = a.build(root)
        self.assertEqual(data['counts']['rows'], 192)
        self.assertEqual(data['counts']['exchange_text_corroborated_leads'], 14)
        self.assertEqual(data['counts']['future_intake_run_claims'], 172)
        self.assertEqual(data['counts']['local_hash_match'], 172)
        self.assertEqual(data['counts']['page_in_bounds'], 172)
        self.assertEqual(data['counts']['date_claims_present'], 23)
        self.assertEqual(data['counts']['release_named_asset_same_hash_claim'], 71)
        self.assertEqual(data['counts']['release_named_asset_different_hash_claim'], 92)
        self.assertEqual(data['counts']['market_references_not_admitted'], 16)
        rows = {(r['issuer'],r['quarter'],r['field']):r for r in data['rows']}
        self.assertEqual(rows['SBI','Q1FY27','roe']['value_claim'], '17.87')
        self.assertEqual(rows['SBI','Q2FY27','roe']['value_evidence_state'], 'MISSING')
        self.assertEqual(rows['HDFC_Bank','Q2FY27','bookValuePerShare']['value_claim'], '379')
        self.assertIsNone(rows['AU_SFB','Q2FY27','cet1']['source_sha256_actual'])
        self.assertTrue(all(not r['candidate_eligible'] for r in data['rows']))
        with tempfile.TemporaryDirectory() as t:
            output = Path(t) / 'result'
            a.write_outputs(output, data)
            self.assertEqual(len(json.loads((output/'assessment.json').read_text())['rows']), 192)
            self.assertIn('Banking input evidence', (output/'index.html').read_text())
            with self.assertRaises(FileExistsError):
                a.write_outputs(output, data)


if __name__ == '__main__':
    unittest.main()
