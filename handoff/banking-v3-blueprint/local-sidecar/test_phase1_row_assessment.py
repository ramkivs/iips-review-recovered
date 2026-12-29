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

    def test_token_check_is_not_a_column_check(self):
        result = a.page_value_evidence('Gross NPA 0.35. The prior period was 1.23 and the current period was 2.45. ' * 2, '1.23')
        self.assertEqual(result['status'], 'NUMERIC_TOKEN_PRESENT_NOT_A_COLUMN_CHECK')
        self.assertEqual(result['matching_token_count'], 2)
        self.assertEqual(a.page_value_evidence('too short', '1')['status'], 'TEXT_UNAVAILABLE_OR_TOO_SHORT')
        self.assertEqual(a.page_value_evidence('x'*50, '0')['status'], 'NUMERIC_TOKEN_NOT_EXTRACTED_REVIEW_PAGE')
        self.assertEqual(a.page_value_evidence('x'*50, '~1')['status'], 'NOT_CHECKED_NON_NUMERIC')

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
        self.assertEqual(data['counts']['multibank_text_corroborated_leads'], 65)
        self.assertEqual(data['counts']['numeric_token_present'], 162)
        self.assertEqual(data['counts']['numeric_token_not_extracted'], 1)
        self.assertEqual(data['counts']['source_text_scope_established'], 16)
        self.assertEqual(data['counts']['source_text_target_basis_established'], 6)
        self.assertEqual(data['counts']['future_intake_run_claims'], 172)
        self.assertEqual(data['counts']['local_hash_match'], 172)
        self.assertEqual(data['counts']['page_in_bounds'], 172)
        self.assertEqual(data['counts']['date_claims_present'], 23)
        self.assertEqual(data['counts']['release_named_asset_same_hash_claim'], 71)
        self.assertEqual(data['counts']['release_named_asset_different_hash_claim'], 92)
        self.assertEqual(data['counts']['market_references_not_admitted'], 16)
        self.assertEqual(data['counts']['operator_receipt_row_links'], 69)
        self.assertEqual(data['counts']['operator_mismatch_comparison_row_links'], 17)
        self.assertEqual(data['counts']['windows_quarter_reference_row_links'], 16)
        self.assertEqual(data['counts']['annual_fy26_bvps_context_row_links'], 4)
        self.assertEqual(data['counts']['bvps_quarterly_review_row_links'], 16)
        self.assertEqual(data['counts']['field_methodology_review_row_links'], 160)
        rows = {(r['issuer'],r['quarter'],r['field']):r for r in data['rows']}
        self.assertEqual(rows['SBI','Q1FY27','roe']['value_claim'], '17.87')
        self.assertIn('off-book', rows['AU_SFB','Q2FY27','nim']['field_methodology_review']['issuer_specific_note'])
        self.assertIn('customer-assets', rows['ICICI_Bank','Q2FY27','gnpa']['field_methodology_review']['issuer_specific_note'])
        self.assertIn('2.98', rows['SBI','Q3FY26','nim']['field_methodology_review']['issuer_specific_note'])
        self.assertIsNone(rows['SBI','Q2FY27','roe']['value_claim'])
        for bank in ('SBI','ICICI_Bank','HDFC_Bank','AU_SFB'):
            bvps=rows[bank,'Q4FY26','bookValuePerShare']
            self.assertFalse(bvps['candidate_eligible'])
            self.assertEqual(bvps['annual_fy26_bvps_context_not_admitted']['decision'], 'WITHHELD')
        for bank in ('AU_SFB','HDFC_Bank','ICICI_Bank','SBI'):
            for quarter in ('Q3FY26','Q4FY26','Q1FY27','Q2FY27'):
                r=rows[bank,quarter,'bookValuePerShare']
                self.assertEqual(r['bvps_quarterly_source_review']['status'],'WITHHELD')
                self.assertEqual(r['bvps_quarterly_source_review']['reported_value'],r['value_claim'])
        self.assertEqual(rows['SBI','Q4FY26','bookValuePerShare']['annual_fy26_bvps_context_not_admitted']['reported_context']['reported_value'],'512.31')
        self.assertIsNone(rows['SBI','Q4FY26','bookValuePerShare']['value_claim'])
        mismatch = rows['ICICI_Bank','Q1FY27','roe']['operator_mismatch_comparison_claim']
        self.assertEqual(len(mismatch['operator_claimed_offset_one_local_pages']), 59)
        self.assertTrue(mismatch['downloaded_bytes_provided'])
        self.assertEqual(len(mismatch['direct_same_extractor_offset_one_local_pages']),59)
        self.assertEqual(rows['ICICI_Bank','Q1FY27','roe']['admission_gates']['filing_to_local_bytes'], 'NOT_ESTABLISHED')
        receipt = rows['SBI','Q1FY27','roe']['operator_nse_receipt_claim']
        self.assertTrue(receipt['remote_hash_claim_matches_verified_local'])
        self.assertTrue(receipt['clock_claim_after_review_date'])
        self.assertFalse(receipt['filing_attachment_link_verified'])
        self.assertEqual(rows['SBI','Q2FY27','roe']['value_evidence_state'], 'MISSING')
        self.assertEqual(rows['HDFC_Bank','Q2FY27','bookValuePerShare']['value_claim'], '379')
        q4 = rows['HDFC_Bank','Q4FY26','bookValuePerShare']
        self.assertEqual(q4['hdfc_q4_artifact_dispositions'][0]['disposition'], 'notice_only')
        self.assertEqual(q4['hdfc_q4_artifact_dispositions'][1]['admission_status'], 'unadmitted_pending_chronology_review')
        self.assertEqual(q4['hdfc_q4_q2_bvps_review']['q2fy27_draft']['value_claim'], 395)
        self.assertEqual(rows['HDFC_Bank','Q2FY27','marketClose']['hdfc_market_preconditions_review']['calendar_open_record'], 'not_evidenced')
        self.assertEqual(rows['HDFC_Bank','Q4FY26','marketClose']['hdfc_market_preconditions_review']['corporate_actions_coverage'], 'not_evidenced')
        self.assertIsNone(rows['AU_SFB','Q2FY27','cet1']['source_sha256_actual'])
        self.assertTrue(all(not r['candidate_eligible'] for r in data['rows']))
        self.assertTrue(all(r['admission_gates']['pinned_as_of_eod']=='NOT_ESTABLISHED' for r in data['rows']))
        for quarter in ('Q1FY27', 'Q2FY27', 'Q4FY26'):
            for field in ('gnpa', 'nnpa'):
                gates = rows['HDFC_Bank',quarter,field]['admission_gates']
                self.assertEqual(gates['scope'], 'PASS')
                self.assertEqual(gates['basis_comparability'], 'PASS')
                self.assertEqual(gates['cross_field'], 'PASS')
                self.assertEqual(gates['filing_to_local_bytes'], 'NOT_ESTABLISHED')
        for quarter, value in [('Q3FY26','255'), ('Q4FY26','267'), ('Q1FY27','279'), ('Q2FY27','290')]:
            bvps = rows['AU_SFB',quarter,'bookValuePerShare']
            self.assertEqual(bvps['value_claim'], value)
            self.assertEqual(bvps['admission_gates']['quarter_end'], 'PASS')
            self.assertEqual(bvps['admission_gates']['basis_comparability'], 'NOT_ESTABLISHED')
            self.assertEqual(bvps['admission_gates']['filing_to_local_bytes'], 'NOT_ESTABLISHED')
            self.assertFalse(bvps['candidate_eligible'])
            from pypdf import PdfReader
            text = PdfReader(root / bvps['source_path']).pages[bvps['physical_page']-1].extract_text()
            self.assertIn('BVPS / EPS', text)
            self.assertIn('₹'+value, text)
        au = rows['AU_SFB','Q2FY27','car']
        self.assertEqual(au['page_numeric_token_check']['status'], 'NUMERIC_TOKEN_NOT_EXTRACTED_REVIEW_PAGE')
        self.assertIn('INTAKE_RUN_CLAIM_AFTER_REVIEW_DATE_UNVERIFIED', au['open_requirements'])
        self.assertEqual(rows['SBI','Q2FY27','marketClose']['decision'], 'UNADMITTED_CLOSE_REFERENCE_ONLY')
        self.assertEqual(rows['SBI','Q2FY27','marketClose']['windows_quarter_date_reference_not_admitted']['source_row_claim']['ClsPric'],'960.70')
        self.assertTrue(rows['SBI','Q2FY27','marketClose']['windows_ceiling_date_reference_not_admitted']['event_after_review_date'])
        self.assertEqual(rows['SBI','Q2FY27','growth']['admission_gates']['quarter_end'], 'PASS')
        self.assertEqual(rows['ICICI_Bank','Q2FY27','roe']['admission_gates']['scope'], 'PASS')
        self.assertEqual(rows['SBI','Q2FY27','roe']['decision'], 'AMBIGUOUS_NOT_ADMITTED')
        with tempfile.TemporaryDirectory() as t:
            output = Path(t) / 'result'
            a.write_outputs(output, data)
            self.assertEqual(len(json.loads((output/'assessment.json').read_text())['rows']), 192)
            self.assertIn('Banking input evidence', (output/'index.html').read_text())
            with self.assertRaises(FileExistsError):
                a.write_outputs(output, data)


if __name__ == '__main__':
    unittest.main()
