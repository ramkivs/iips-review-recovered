"""Synthetic-only shared-wrapper tests; evidence exists only in temp directories."""
import copy
import csv
import hashlib
import io
import json
import pathlib
import subprocess
import sys
import tempfile
import unittest

HERE = pathlib.Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
import shared_wrapper as wrapper


class SharedWrapperTests(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory(); self.addCleanup(self.tmp.cleanup)
        self.root = pathlib.Path(self.tmp.name)
        self.pdf = b'%PDF-1.4\nfictional-test-only\n%%EOF\n'
        self.write('source/report.pdf', self.pdf)
        self.documents = {'documents': {'test-report': {'file': 'report.pdf', 'sha256': self.hash(self.pdf), 'bytes': len(self.pdf)}}}
        self.write_json('source/source-bytes.json', self.documents)
        self.listing = {'entries': [{'issuerId': 'TEST:ISSUER', 'listingId': 'TEST:LISTING',
                                    'securityId': 'IN:ISIN:TEST-ISIN', 'exchange': 'BSE', 'symbol': 'TEST',
                                    'instrumentId': '123', 'shareClass': 'ORDINARY', 'effectiveFrom': '2025-01-01',
                                    'effectiveTo': None, 'sourceRef': 'Test listing'}]}
        self.write_json('identity/listing-map.json', self.listing)
        self.action = {'entries': [{'security_id': 'TEST-ISIN', 'event_type': 'BONUS', 'event_date': '2025-01-01'}],
                       'coverage': [{'security_id': 'TEST-ISIN', 'status': 'VERIFIED',
                                     'checked_types': ['SPLIT', 'BONUS', 'RIGHTS', 'DIVIDEND'],
                                     'check_reference': 'fictional reference',
                                     'covered_from': '2026-03-31', 'covered_through': '2026-04-30'}]}
        self.write_json('identity/corporate-actions.json', self.action)
        self.row = {'issuer_id': 'TEST:ISSUER', 'period_type': 'ANNUAL', 'fiscal_year': '2026',
                    'period_start': '2025-04-01', 'period_end': '2026-03-31', 'statement_scope': 'CONSOLIDATED',
                    'taxonomy': 'TEST', 'basis': 'AS_FILED', 'filing_ref': 'test-report', 'filed_at': '2026-04-20',
                    'source_scale': 'TEST', 'REVENUE': ''}
        self.write_csv_row()
        self.write('market.csv', b'TradDt,ISIN,TckrSymb,FinInstrmId,ClsPric,Src,Sgmt\n2026-04-30,TEST-ISIN,TEST,123,10,BSE,CM\n')
        self.write_json('calendar.json', [{'exchange': 'BSE', 'date': '2026-04-30', 'status': 'OPEN',
                                           'covered_from': '2026-04-01', 'covered_through': '2026-04-30'}])
        self.write_json('bvps.json', [{'join_key': 'test-key', 'issuer': 'TEST:ISSUER', 'security_id': 'TEST-ISIN',
                                       'share_class': 'ORDINARY', 'period_end': '2026-03-31', 'scope': 'CONSOLIDATED',
                                       'value': '5', 'currency': 'INR', 'basis': 'COMMON_BOOK_EQUITY_PER_ORDINARY_SHARE',
                                       'source_ref': 'source/report.pdf', 'locator': 'test p1', 'sha256': self.hash(self.pdf),
                                       'publication_date': '2026-04-20', 'observation_date': '2026-04-21'}])
        def desc(path):
            return {'path': path, 'sha256': self.hash((self.root / path).read_bytes()), 'locator': 'fictional locator',
                    'provider': 'fictional provider', 'capture_date': '2026-04-30'}
        self.config = {'issuer': 'TEST:ISSUER',
                       'period': {'periods_path': 'periods.csv', 'period_type': 'ANNUAL', 'fiscal_year': '2026',
                                  'period_end': '2026-03-31', 'scope': 'CONSOLIDATED', 'as_of': '2026-04-30', 'market_date': '2026-04-30'},
                       'source_manifest': {'digests_path': 'digests.json', 'source_bytes_path': 'source/source-bytes.json',
                                           'pdf_directory': 'source', 'document_ids': ['test-report']},
                       'identity': {'listing_map_path': 'identity/listing-map.json', 'listing_id': 'TEST:LISTING',
                                    'effective_window_proof': {**desc('source/report.pdf'), 'kind': 'EXCHANGE_DISCLOSURE',
                                                               'publication_date': '2026-04-20',
                                                               'covered_from': '2026-03-31', 'covered_through': '2026-04-30'}},
                       'market_data': {'corporate_actions_path': 'identity/corporate-actions.json',
                                       'feed': {**desc('market.csv'), 'feed_id': 'test-feed', 'publication_date': '2026-04-30',
                                                'exchange': 'BSE', 'segment': 'CM', 'currency': 'INR', 'basis': 'RAW_UNADJUSTED',
                                                'record_kind': 'SOURCED_MARKET_CLOSE'},
                                       'calendar': {**desc('calendar.json'), 'version': 'test-v1'}},
                       'bvps': {**desc('bvps.json'), 'version': 'test-v1', 'join_key': 'test-key'}}
        self.refresh_digests()

    @staticmethod
    def hash(blob): return hashlib.sha256(blob).hexdigest()

    def write(self, path, blob):
        p = self.root / path; p.parent.mkdir(parents=True, exist_ok=True); p.write_bytes(blob)

    def write_json(self, path, obj): self.write(path, json.dumps(obj).encode())

    def write_csv_row(self):
        out = io.StringIO(newline=''); w = csv.DictWriter(out, fieldnames=list(self.row), lineterminator='\n'); w.writeheader(); w.writerow(self.row)
        self.write('periods.csv', out.getvalue().encode())

    def refresh_digests(self):
        files = {}
        for name in ('source/source-bytes.json', 'source/report.pdf', 'identity/listing-map.json', 'identity/corporate-actions.json', 'periods.csv'):
            blob = (self.root / name).read_bytes(); files[name] = {'sha256': self.hash(blob), 'bytes': len(blob)}
        self.write_json('digests.json', {'files': files})

    def test_clean_normalization_of_valid_envelope_is_not_readiness(self):
        out = wrapper.normalize(self.config, self.root)
        self.assertEqual(out['status'], 'NORMALIZED_REQUIRES_SIDECAR_VALIDATION')
        self.assertEqual(out['exceptions'], [])
        self.assertEqual(out['identity_candidate']['security_id'], 'TEST-ISIN')
        self.assertEqual(out['identity_candidate']['listing_id'], 'TEST:LISTING')
        self.assertEqual(out['statement_row'], self.row)
        self.assertEqual(out['market_data']['feed']['validation'], 'REQUIRES_ADAPTER_AND_SOURCE_REVIEW')
        self.assertTrue(out['source_manifest']['documents'][0]['verified'])
        self.assertNotIn('compiler_input', out)

    def test_operator_effective_date_is_not_filing_proof(self):
        self.listing['entries'][0]['sourceRef'] = 'THIS DATE IS AN OPERATOR RECORD, NOT A FILING FACT'
        self.write_json('identity/listing-map.json', self.listing); self.refresh_digests()
        self.config['identity'].pop('effective_window_proof')
        out = wrapper.normalize(self.config, self.root)
        self.assertEqual(out['status'], 'WITHHELD'); self.assertIn('IDENTITY_EFFECTIVE_DATE_UNPROVEN', out['exceptions'])
        self.assertEqual(out['identity_candidate']['reported_effective_from'], '2025-01-01')

    def test_empty_actions_are_not_coverage_even_if_claimed(self):
        self.action['entries'] = []
        self.write_json('identity/corporate-actions.json', self.action); self.refresh_digests()
        out = wrapper.normalize(self.config, self.root)
        self.assertIn('CORPORATE_ACTIONS_COVERAGE_UNVERIFIED', out['exceptions'])
        self.assertNotIn('corporate_actions', out['market_data'])

    def test_source_pdf_missing_for_rehash_from_both_manifests(self):
        (self.root / 'source/report.pdf').unlink()
        out = wrapper.normalize(self.config, self.root)
        self.assertIn('SOURCE_BYTES_MISSING_FOR_REHASH', out['exceptions'])
        self.assertFalse(out['source_manifest']['documents'][0]['verified'])
        self.assertEqual(out['status'], 'WITHHELD')

    def test_pdf_only_in_digest_manifest_still_requires_bytes(self):
        manifest = json.loads((self.root / 'digests.json').read_text())
        manifest['files']['source/missing.pdf'] = {'sha256': self.hash(self.pdf), 'bytes': len(self.pdf)}
        self.write_json('digests.json', manifest)
        out = wrapper.normalize(self.config, self.root)
        self.assertIn('SOURCE_BYTES_MISSING_FOR_REHASH', out['exceptions'])
        self.assertTrue(out['source_manifest']['documents'][0]['verified'])
        self.assertFalse(next(x for x in out['source_manifest']['manifest_pdf_checks'] if x['path'] == 'source/missing.pdf')['verified'])

    def test_non_bvps_annual_statement_retained_not_coerced(self):
        self.row['REVENUE'] = '123.45'; self.row['EPS_BASIC'] = '2.25'; self.write_csv_row(); self.refresh_digests()
        self.config.pop('bvps')
        out = wrapper.normalize(self.config, self.root)
        self.assertIn('NON_BVPS_METRIC_UNSUPPORTED_BY_BVPS_COMPILER', out['exceptions'])
        self.assertEqual(out['unsupported_non_bvps_metrics'], {'REVENUE': '123.45', 'EPS_BASIC': '2.25'})
        self.assertEqual(out['statement_row'], self.row); self.assertIsNone(out['bvps_candidate'])
        self.assertIn('BVPS_DATASET_UNAVAILABLE', out['exceptions'])

    def test_hospitality_metric_strings_pass_through_without_bvps(self):
        metrics = {'OCCUPANCY': '75%', 'ADR': '1,234.50', 'REVPAR': '987.60'}
        self.row.update(metrics); self.write_csv_row(); self.refresh_digests()
        self.config.pop('bvps')
        out = wrapper.normalize(self.config, self.root)
        self.assertEqual(out['statement_row'], self.row)
        self.assertEqual(out['unsupported_non_bvps_metrics'], metrics)
        self.assertIsNone(out['bvps_candidate'])
        self.assertNotIn('compiler_input', out)
        self.assertEqual(out['status'], 'WITHHELD')

    def test_listing_equity_is_not_ordinary_and_instrument_not_invented(self):
        self.listing['entries'][0].pop('shareClass'); self.listing['entries'][0].pop('instrumentId')
        self.listing['entries'][0]['instrumentType'] = 'EQUITY'
        self.write_json('identity/listing-map.json', self.listing); self.refresh_digests()
        out = wrapper.normalize(self.config, self.root)
        self.assertIn('IDENTITY_SHARE_CLASS_UNPROVEN', out['exceptions'])
        self.assertIn('IDENTITY_INSTRUMENT_ID_MISSING', out['exceptions'])
        self.assertIsNone(out['identity_candidate']['share_class']); self.assertIsNone(out['identity_candidate']['instrument_id'])

    def test_real_action_and_missing_or_incomplete_coverage_withhold(self):
        self.action['entries'][0]['event_date'] = '2026-04-01'
        self.write_json('identity/corporate-actions.json', self.action); self.refresh_digests()
        out = wrapper.normalize(self.config, self.root)
        self.assertIn('CORPORATE_ACTION_BASIS_CONFLICT', out['exceptions'])
        self.action['coverage'][0]['checked_types'].remove('DIVIDEND')
        self.write_json('identity/corporate-actions.json', self.action); self.refresh_digests()
        self.assertIn('CORPORATE_ACTIONS_COVERAGE_UNVERIFIED', wrapper.normalize(self.config, self.root)['exceptions'])

    def test_tamper_missing_dates_and_path_escape_fail_closed(self):
        self.row['REVENUE'] = '111'; self.write_csv_row()  # Do not update the manifest.
        self.config['period']['market_date'] = None
        self.config['identity']['effective_window_proof']['path'] = '../escape.pdf'
        out = wrapper.normalize(self.config, self.root)
        self.assertIn('INTAKE_DIGEST_MISSING_OR_MISMATCH', out['exceptions'])
        self.assertIn('MARKET_DATE_MISSING_OR_INVALID', out['exceptions'])
        self.assertIn('IDENTITY_EFFECTIVE_DATE_UNPROVEN', out['exceptions'])

    def test_duplicate_close_and_closed_calendar_are_not_admitted(self):
        p = self.root / 'market.csv'
        lines = p.read_bytes().splitlines(keepends=True)
        p.write_bytes(b''.join(lines) + lines[-1])
        self.config['market_data']['feed']['sha256'] = self.hash(p.read_bytes())
        cal = [{'exchange': 'BSE', 'date': '2026-04-30', 'status': 'CLOSED',
                'covered_from': '2026-04-01', 'covered_through': '2026-04-30'}]
        self.write_json('calendar.json', cal)
        self.config['market_data']['calendar']['sha256'] = self.hash((self.root / 'calendar.json').read_bytes())
        out = wrapper.normalize(self.config, self.root)
        self.assertIn('EOD_CLOSE_MISSING_OR_NOT_UNIQUE', out['exceptions'])
        self.assertIn('CALENDAR_COVERAGE_OR_OPEN_SESSION_UNVERIFIED', out['exceptions'])
        self.assertEqual(out['status'], 'WITHHELD')

    def test_cli_emits_json_without_writing_bundle(self):
        self.write_json('envelope.json', self.config)
        proc = subprocess.run([sys.executable, str(HERE / 'shared_wrapper.py'), '--input', str(self.root / 'envelope.json'),
                               '--bundle-root', str(self.root)], capture_output=True, text=True)
        self.assertEqual(proc.returncode, 0, proc.stderr + proc.stdout)
        self.assertEqual(json.loads(proc.stdout)['status'], 'NORMALIZED_REQUIRES_SIDECAR_VALIDATION')


if __name__ == '__main__': unittest.main()
