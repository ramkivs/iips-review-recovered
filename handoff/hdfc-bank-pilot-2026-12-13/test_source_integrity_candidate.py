import tempfile
import unittest
from dataclasses import replace
from datetime import datetime, timedelta, timezone
from hashlib import sha256
from pathlib import Path
from source_integrity_candidate import SourceManifest, inspect_local

NOW = datetime(2026, 12, 13, tzinfo=timezone.utc)
class SourceIntegrityTests(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.addCleanup(self.tmp.cleanup)
        self.root = Path(self.tmp.name)
        (self.root / 'fictional.txt').write_bytes(b'fictional data')
        self.m = SourceManifest('fictional', 'fictional.txt', sha256(b'fictional data').hexdigest(), NOW, 'fictional-event', 'fictional-rights')
    def check(self, manifest): return inspect_local(self.root, manifest, NOW)
    def test_matching_bytes_not_admission(self):
        self.assertEqual(self.check(self.m).state, 'INTEGRITY_SHAPE_ONLY')
    def test_changed_bytes_and_bad_hash(self):
        (self.root / 'fictional.txt').write_bytes(b'changed')
        self.assertIn('SHA256_MISMATCH', self.check(self.m).issues)
        self.assertIn('INVALID_SHA256', self.check(replace(self.m, sha256_hex='not-a-hash')).issues)
    def test_timing_and_evidence(self):
        m = replace(self.m, disclosed_at=NOW+timedelta(seconds=1), evidence_ref='', permission_ref='')
        self.assertEqual(set(self.check(m).issues), {'NOT_YET_PUBLIC', 'MISSING_DISSEMINATION_EVIDENCE_REF', 'MISSING_PERMISSION_REF'})
        self.assertIn('INVALID_DISCLOSURE_TIME', self.check(replace(self.m, disclosed_at=NOW.replace(tzinfo=None))).issues)
    def test_missing_and_outside_root(self):
        for name in ('missing', '../outside', str(self.root / 'fictional.txt')):
            self.assertIn('SOURCE_FILE_UNAVAILABLE_OR_UNSAFE', self.check(replace(self.m, relative_path=name)).issues)
    def test_symlink_outside_root_refuses(self):
        with tempfile.TemporaryDirectory() as other:
            target = Path(other) / 'target'
            target.write_bytes(b'fictional data')
            (self.root / 'link').symlink_to(target)
            self.assertIn('SOURCE_FILE_UNAVAILABLE_OR_UNSAFE', self.check(replace(self.m, relative_path='link')).issues)
    def test_naive_as_of_rejected(self):
        with self.assertRaises(ValueError): inspect_local(self.root, self.m, NOW.replace(tzinfo=None))

if __name__ == '__main__': unittest.main()
