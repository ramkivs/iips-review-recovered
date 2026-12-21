import tempfile
import unittest
from dataclasses import replace
from datetime import timedelta
from hashlib import sha256
from pathlib import Path
from banking_evidence_flow_candidate import evaluate_evidence_flow
from source_integrity_candidate import SourceManifest
from test_banking_inputs_candidate import fixture, NOW, AVAILABLE
from test_banking_pilot_candidate import F

class EvidenceFlowTests(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.addCleanup(self.tmp.cleanup)
        self.root = Path(self.tmp.name)
        self.payload = b'fictional disclosure'
        (self.root / 'report').write_bytes(self.payload)
        self.digest = sha256(self.payload).hexdigest()
        self.manifest = SourceManifest('fictional-source', 'report', self.digest, AVAILABLE, 'fictional-publication', 'fictional-rights')
        self.rows = [replace(r, source_sha256=self.digest) for r in fixture()]
    def check(self, filings=None, rows=None, manifests=None):
        return evaluate_evidence_flow(self.root, [F] if filings is None else filings,
                                      self.rows if rows is None else rows,
                                      [self.manifest] if manifests is None else manifests,
                                      'fictional', NOW)
    def test_success_is_only_fictional_linkage(self):
        self.assertEqual(self.check().state, 'SYNTHETIC_LINKAGE_ONLY')
    def test_changed_source_byte_blocks_all_fields_and_filing(self):
        (self.root / 'report').write_bytes(b'changed')
        r = self.check()
        self.assertEqual(r.state, 'WITHHELD')
        self.assertIn('FILING:SOURCE_SHA256_MISMATCH', r.issues)
        self.assertIn('ROA:SOURCE_SHA256_MISMATCH', r.issues)
    def test_missing_and_ambiguous_manifest_fail_closed(self):
        self.assertIn('FILING:MANIFEST_MISSING', self.check(manifests=[]).issues)
        self.assertIn('FILING:SOURCE_ID_AMBIGUOUS', self.check(manifests=[self.manifest, self.manifest]).issues)
    def test_field_cannot_borrow_different_digest_or_release(self):
        rows = list(self.rows)
        rows[0] = replace(rows[0], source_sha256='b'*64, available_at=AVAILABLE+timedelta(seconds=1))
        r = self.check(rows=rows)
        self.assertIn('ROA:MANIFEST_DIGEST_MISMATCH', r.issues)
        self.assertIn('ROA:DISCLOSURE_TIME_MISMATCH', r.issues)
    def test_permission_reference_is_required_not_proven(self):
        self.assertIn('FILING:SOURCE_MISSING_PERMISSION_REF', self.check(manifests=[replace(self.manifest, permission_ref='')]).issues)
    def test_later_revision_cannot_enter_before_release(self):
        future = replace(F, ref='future-revision', available_at=NOW+timedelta(seconds=1))
        self.assertEqual(self.check(filings=[F, future]).state, 'SYNTHETIC_LINKAGE_ONLY')
        public = replace(future, available_at=NOW)
        self.assertEqual(self.check(filings=[F, public]).issues, ('AMBIGUOUS_REVISION',))
    def test_source_from_other_document_must_be_bound(self):
        rows = list(self.rows)
        rows[0] = replace(rows[0], source_ref='second')
        self.assertIn('ROA:MANIFEST_MISSING', self.check(rows=rows).issues)
        second = replace(self.manifest, source_id='second')
        self.assertEqual(self.check(rows=rows, manifests=[self.manifest, second]).state, 'SYNTHETIC_LINKAGE_ONLY')
    def test_scope_and_missing_field_still_refuse(self):
        rows = list(self.rows)
        rows[0] = replace(rows[0], scope='CONSOLIDATED')
        result = self.check(rows=rows[:-1])
        self.assertIn('ROA:SCOPE_MISMATCH', result.issues)
        self.assertIn('CAR:MISSING_FIELD', result.issues)

if __name__ == '__main__': unittest.main()
