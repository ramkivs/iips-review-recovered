"""Synthetic read-only join tests; no production evidence is modified."""
import copy
import hashlib
import json
from pathlib import Path
import subprocess
import sys
import unittest

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
import test_hosp_doc_adapter as fixture_module
import hosp_identity_join as join


class IdentityJoinTests(unittest.TestCase):
    def setUp(self):
        # Reuse temporary synthetic fixture setup, not its test suite.
        self.fixture = fixture_module.HospDocAdapterTests('test_document_array_normalized_and_bytes_rehashed')
        self.fixture.setUp(); self.addCleanup(self.fixture.doCleanups)
        self.f = self.fixture
        issuer = self.f.manifest['issuer']
        issuer.update({'isin': 'TEST-ISIN', 'lei': 'TEST-LEI', 'sector': 'Hospitality'})
        self.record = {'workItem': 'synthetic',
                       'documentUnderTest': {'path': self.f.item['archivePath'], 'sha256': self.f.item['declaredSha256'],
                                             'bytes': self.f.item['declaredBytes'], 'pages': 7},
                       'claimedIdentity': {k: issuer[k] for k in ('legalName', 'cin', 'isin', 'lei')},
                       'governedIdentity': {'issuer': copy.deepcopy(issuer)},
                       'internalVerification': {'legalName': {'status': 'VERIFIED', 'pages': [1]},
                                                'cin': {'status': 'VERIFIED', 'value': issuer['cin'], 'pages': [2]},
                                                'isin': {'status': 'VERIFIED', 'value': issuer['isin'], 'pages': [3]},
                                                'leiShape': {'status': 'VERIFIED_STRUCTURALLY', 'value': issuer['lei']},
                                                'leiInFiling': {'status': 'ABSENT', 'pages': []}},
                       'externalVerification': {'gleifRecord': {'sha256': '1' * 64, 'archivePath': 'synthetic/gleif.json'}}}
        self.path = self.f.repo / 'identity.json'

    def run_check(self):
        self.f.save(); self.path.write_text(json.dumps(self.record), encoding='utf-8')
        return join.run_join(self.f.path, self.path, self.f.repo, 'test-document')

    def test_exact_matches_are_not_promotions(self):
        r = self.run_check()
        self.assertEqual(r['status'], 'WITHHELD')
        self.assertTrue(all(v['result'] == 'MATCH' for v in r['identity_claim_comparisons'].values()))
        self.assertEqual(r['identity_claim_comparisons']['lei']['verification_evidence'], 'UNVERIFIED')
        self.assertEqual(r['identity_claim_comparisons']['cin']['verification_evidence'], 'RECORD_CLAIM_ONLY')
        self.assertIn('CORPORATE_ACTIONS_COVERAGE_UNVERIFIED', r['exceptions'])
        self.assertIn('PERIODS_UNAVAILABLE', r['exceptions'])
        self.assertIn('MARKET_DATA_UNAVAILABLE', r['exceptions'])
        self.assertIn('IDENTITY_LISTING_MAP_UNAVAILABLE', r['exceptions'])

    def test_exact_conflict_and_internal_value_conflict(self):
        self.record['claimedIdentity']['cin'] = 'CONFLICT'
        r = self.run_check(); v = r['identity_claim_comparisons']['cin']
        self.assertEqual(v['result'], 'MISMATCH'); self.assertEqual(v['identity_claim'], 'CONFLICT')
        self.assertIn('IDENTITY_CLAIM_MISMATCH', r['exceptions'])
        self.assertIn('IDENTITY_VERIFICATION_VALUE_MISMATCH', r['exceptions'])
        self.assertEqual(r['status'], 'WITHHELD')

    def test_missing_claim_and_verification_fields(self):
        del self.record['claimedIdentity']['isin']
        del self.record['internalVerification']['cin']['pages']
        del self.record['internalVerification']['legalName']
        r = self.run_check(); c = r['identity_claim_comparisons']
        self.assertEqual(c['isin']['result'], 'UNVERIFIED')
        self.assertEqual(c['cin']['verification_evidence'], 'UNVERIFIED')
        self.assertEqual(c['legalName']['verification_evidence'], 'UNVERIFIED')
        self.assertIn('IDENTITY_CLAIM_UNVERIFIED', r['exceptions'])

    def test_governed_mismatch_reported_independently(self):
        self.record['governedIdentity']['issuer']['legalName'] = 'Other'
        r = self.run_check()
        self.assertEqual(r['identity_claim_comparisons']['legalName']['result'], 'MATCH')
        self.assertEqual(r['governed_issuer_comparisons']['legalName']['result'], 'MISMATCH')
        self.assertIn('IDENTITY_CLAIM_MISMATCH', r['exceptions'])

    def test_missing_issuer_is_not_filled_from_record(self):
        del self.f.manifest['issuer']['cin']
        r = self.run_check()
        self.assertEqual(r['identity_claim_comparisons']['cin']['result'], 'UNVERIFIED')
        self.assertIsNone(r['adapter_report']['envelope']['issuer'])

    def test_document_anchor_and_record_hash_locators_preserved(self):
        r = self.run_check(); a = r['document_anchor']
        self.assertTrue(a['actual_bytes_match_intake'])
        self.assertTrue(all(a[k]['result'] == 'MATCH' for k in ('path', 'sha256', 'bytes')))
        self.assertEqual(a['sha256']['identity_locator'], 'documentUnderTest.sha256')
        self.assertEqual(a['path']['intake_locator'], 'documents[intakeId=test-document].archivePath')
        self.assertEqual(a['intake_source_locator'], 'test page')
        self.assertEqual(r['identity_record']['sha256'], hashlib.sha256(self.path.read_bytes()).hexdigest())
        self.assertEqual(r['identity_source_references']['external_verification'], self.record['externalVerification'])
        self.assertEqual(r['identity_claim_comparisons']['cin']['verification_record_claims']['cin']['pages'], [2])

    def test_conflicting_and_missing_document_anchor(self):
        self.record['documentUnderTest']['sha256'] = '2' * 64
        del self.record['documentUnderTest']['path']
        r = self.run_check()
        self.assertEqual(r['document_anchor']['sha256']['result'], 'MISMATCH')
        self.assertEqual(r['document_anchor']['path']['result'], 'UNVERIFIED')
        self.assertIn('IDENTITY_DOCUMENT_ANCHOR_MISMATCH', r['exceptions'])
        self.assertIn('IDENTITY_DOCUMENT_ANCHOR_UNVERIFIED', r['exceptions'])

    def test_tampered_pdf_does_not_gain_anchor_verification(self):
        (self.f.bundle / 'documents' / 'fiction.pdf').write_bytes(b'%PDF-tampered')
        r = self.run_check()
        self.assertFalse(r['document_anchor']['actual_bytes_match_intake'])
        self.assertIn('IDENTITY_DOCUMENT_ANCHOR_UNVERIFIED', r['exceptions'])
        self.assertIn('SOURCE_BYTES_HASH_OR_FORMAT_MISMATCH', r['exceptions'])

    def test_missing_record_sections_are_unverified(self):
        self.record = {}
        r = self.run_check()
        self.assertTrue(all(x['result'] == 'UNVERIFIED' for x in r['identity_claim_comparisons'].values()))
        self.assertIn('IDENTITY_DOCUMENT_ANCHOR_UNVERIFIED', r['exceptions'])
        self.assertEqual(r['status'], 'WITHHELD')

    def test_cli_read_only(self):
        self.run_check()
        before = {str(p.relative_to(self.f.repo)): p.read_bytes() for p in self.f.repo.rglob('*') if p.is_file()}
        p = subprocess.run([sys.executable, str(HERE / 'hosp_identity_join.py'), '--repo-root', str(self.f.repo),
                            '--manifest', str(self.f.path), '--identity-record', str(self.path),
                            '--document-id', 'test-document'], capture_output=True, text=True)
        self.assertEqual(p.returncode, 0, p.stderr); self.assertEqual(json.loads(p.stdout)['status'], 'WITHHELD')
        after = {str(p.relative_to(self.f.repo)): p.read_bytes() for p in self.f.repo.rglob('*') if p.is_file()}
        self.assertEqual(before, after)


if __name__ == '__main__': unittest.main()
