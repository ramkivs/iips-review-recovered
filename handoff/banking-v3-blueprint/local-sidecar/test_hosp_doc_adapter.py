"""Synthetic-only HOSP adapter tests; all fixture bytes stay in temporary directories."""
import copy
import hashlib
import json
from pathlib import Path
import subprocess
import sys
import tempfile
import unittest

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
import hosp_doc_adapter as adapter


class HospDocAdapterTests(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory(); self.addCleanup(self.tmp.cleanup)
        self.repo = Path(self.tmp.name); self.bundle = self.repo / 'intake'; (self.bundle / 'documents').mkdir(parents=True)
        self.pdf = b'%PDF-1.4\nfictional-test-only\n%%EOF\n'
        (self.bundle / 'documents' / 'fiction.pdf').write_bytes(self.pdf)
        self.item = {'intakeId': 'test-document', 'kind': 'ANNUAL_REPORT', 'fiscalYear': 'FY2026',
                     'periodStart': '2025-04-01', 'periodEnd': '2026-03-31', 'publisher': 'fictional issuer',
                     'archivePath': 'intake/documents/fiction.pdf', 'declaredSha256': hashlib.sha256(self.pdf).hexdigest(),
                     'declaredBytes': len(self.pdf), 'publishedAt': '2026-04-20', 'retrievedAt': '2026-04-30',
                     'provenance': 'ISSUER_PRIMARY', 'locator': 'test page'}
        self.manifest = {'schema': 'HOSP-DOC-INTAKE-V1', 'manifestId': 'fictional-manifest',
                         'issuer': {'cin': 'TEST-CIN', 'legalName': 'fictional issuer'}, 'documents': [self.item]}
        self.path = self.bundle / 'intake-manifest.json'; self.save()

    def save(self): self.path.write_text(json.dumps(self.manifest), encoding='utf-8')

    def audit(self, selected='test-document'):
        self.save(); return adapter.audit_manifest(self.path, self.repo, selected)

    def test_document_array_normalized_and_bytes_rehashed(self):
        before = (self.bundle / 'documents' / 'fiction.pdf').read_bytes()
        out = self.audit(); entry = out['documents'][0]
        self.assertTrue(entry['bytes_match']); self.assertEqual(entry['computed_sha256'], hashlib.sha256(before).hexdigest())
        self.assertEqual(entry['archive_path'], self.item['archivePath'])
        self.assertEqual(entry['source_entry'], self.item)
        shared = out['shared_wrapper_report']
        self.assertTrue(shared['source_manifest']['documents'][0]['verified'])
        self.assertEqual(out['envelope']['source_manifest']['document_ids'], ['test-document'])
        self.assertEqual(out['envelope']['period']['fiscal_year'], '2026')
        self.assertEqual(out['envelope']['period']['period_end'], '2026-03-31')
        self.assertEqual(out['envelope_storage'], 'EPHEMERAL_REMOVED_AFTER_RUN')
        self.assertEqual((self.bundle / 'documents' / 'fiction.pdf').read_bytes(), before)

    def test_good_pdf_still_withheld_for_missing_evidence(self):
        out = self.audit(); codes = set(out['exceptions'])
        self.assertEqual(out['status'], 'WITHHELD')
        self.assertTrue({'IDENTITY_LISTING_MAP_UNAVAILABLE', 'CORPORATE_ACTIONS_COVERAGE_UNVERIFIED',
                         'PERIODS_UNAVAILABLE', 'PERIOD_MISSING_OR_INVALID', 'MARKET_DATA_UNAVAILABLE',
                         'MARKET_DATE_MISSING_OR_INVALID', 'AS_OF_MISSING_OR_INVALID',
                         'CALENDAR_UNAVAILABLE', 'BVPS_DATASET_UNAVAILABLE'} <= codes)
        self.assertIsNone(out['shared_wrapper_report']['identity_candidate'])
        self.assertIsNone(out['shared_wrapper_report']['statement_row'])

    def test_multiple_entries_each_verified_and_selection_is_explicit(self):
        second = copy.deepcopy(self.item); second['intakeId'] = 'second-document'
        self.manifest['documents'].append(second)
        out = self.audit('second-document')
        self.assertEqual(len(out['documents']), 2)
        self.assertTrue(all(x['bytes_match'] for x in out['documents']))
        self.assertEqual(out['selected_document_id'], 'second-document')
        self.assertEqual(len(out['shared_wrapper_report']['source_manifest']['documents']), 2)
        self.assertIn('DOCUMENT_SELECTION_MISSING_OR_AMBIGUOUS', self.audit('nonexistent')['exceptions'])

    def test_tampered_hash_or_size_is_withheld(self):
        self.item['declaredSha256'] = '0' * 64
        out = self.audit()
        self.assertIn('SOURCE_BYTES_HASH_OR_FORMAT_MISMATCH', out['exceptions'])
        self.assertFalse(out['documents'][0]['bytes_match'])
        self.assertNotEqual(out['documents'][0]['computed_sha256'], self.item['declaredSha256'])
        self.item['declaredSha256'] = hashlib.sha256(self.pdf).hexdigest(); self.item['declaredBytes'] += 1
        self.assertIn('SOURCE_BYTES_HASH_OR_FORMAT_MISMATCH', self.audit()['exceptions'])

    def test_missing_source_and_bad_hash_claim(self):
        (self.bundle / 'documents' / 'fiction.pdf').unlink()
        out = self.audit()
        self.assertIn('SOURCE_BYTES_MISSING_FOR_REHASH', out['exceptions']); self.assertIsNone(out['documents'][0]['computed_sha256'])
        self.item['declaredSha256'] = None
        self.assertIn('SOURCE_HASH_OR_SIZE_INVALID', self.audit()['exceptions'])

    def test_non_pdf_and_escape_path_are_rejected(self):
        (self.bundle / 'documents' / 'fiction.pdf').write_bytes(b'fictional non-pdf')
        self.assertIn('SOURCE_BYTES_HASH_OR_FORMAT_MISMATCH', self.audit()['exceptions'])
        self.item['archivePath'] = '../outside.pdf'
        self.assertIn('SOURCE_DOCUMENT_REFERENCE_INVALID', self.audit()['exceptions'])

    def test_symlink_outside_bundle_rejected(self):
        outside = self.repo / 'outside.pdf'; outside.write_bytes(self.pdf)
        target = self.bundle / 'documents' / 'fiction.pdf'; target.unlink(); target.symlink_to(outside)
        self.assertIn('SOURCE_DOCUMENT_REFERENCE_INVALID', self.audit()['exceptions'])

    def test_missing_period_or_bad_dates_withhold(self):
        del self.item['periodEnd']; out = self.audit()
        self.assertIn('DOCUMENT_DATE_OR_PERIOD_INVALID', out['exceptions'])
        self.assertIn('PERIODS_UNAVAILABLE', out['exceptions'])
        self.item['periodEnd'] = '2026-03-31'; self.item['publishedAt'] = '2026-05-01'
        self.assertIn('DOCUMENT_CHRONOLOGY_INVALID', self.audit()['exceptions'])

    def test_fiscal_mismatch_and_duplicate_id_withhold(self):
        self.item['fiscalYear'] = 'FY2025'; self.manifest['documents'].append(copy.deepcopy(self.item))
        out = self.audit()
        self.assertTrue({'DOCUMENT_FISCAL_YEAR_MISMATCH', 'SOURCE_DOCUMENT_ID_DUPLICATE'} <= set(out['exceptions']))
        self.assertEqual(out['status'], 'WITHHELD')

    def test_bad_schema_and_empty_documents_fail_closed(self):
        self.manifest['schema'] = 'UNKNOWN'; self.save()
        with self.assertRaises(ValueError): adapter.audit_manifest(self.path, self.repo, 'test-document')
        self.manifest['schema'] = 'HOSP-DOC-INTAKE-V1'; self.manifest['documents'] = []
        out = self.audit(); self.assertIn('SOURCE_DOCUMENTS_MISSING', out['exceptions'])
        self.assertEqual(out['status'], 'WITHHELD')

    def test_cli_outputs_json_and_does_not_write_bundle(self):
        self.save(); before = sorted(str(x.relative_to(self.repo)) for x in self.repo.rglob('*'))
        p = subprocess.run([sys.executable, str(HERE / 'hosp_doc_adapter.py'), '--manifest', str(self.path),
                            '--repo-root', str(self.repo), '--document-id', 'test-document'], capture_output=True, text=True)
        self.assertEqual(p.returncode, 0, p.stdout + p.stderr)
        self.assertEqual(json.loads(p.stdout)['status'], 'WITHHELD')
        self.assertEqual(sorted(str(x.relative_to(self.repo)) for x in self.repo.rglob('*')), before)


if __name__ == '__main__': unittest.main()
