import tempfile
import unittest
from dataclasses import replace
from datetime import date, datetime
from hashlib import sha256
from pathlib import Path
from banking_eod_evidence_candidate import Manifest, evaluate
from test_banking_eod_selection_candidate import sample
from test_banking_eod_contract_candidate import ASOF, PUBLIC

class EvidenceTests(unittest.TestCase):
    def setUp(self):
        self.tmp=tempfile.TemporaryDirectory(); self.addCleanup(self.tmp.cleanup)
        self.root=Path(self.tmp.name)
        (self.root/'bundle.txt').write_text('fictional bundle')
        (self.root/'values.txt').write_text('fictional values')
        manifest=lambda ident,path: Manifest(ident,path,sha256((self.root/path).read_bytes()).hexdigest(),PUBLIC,'fake-disclosure','fake-permission')
        self.bundle=manifest('original','bundle.txt')
        self.values=manifest('fictional-source','values.txt')
        self.filings=[sample()]; self.manifests=[self.bundle,self.values]
    def go(self, filings=None, manifests=None, asof=ASOF):
        return evaluate(self.root,self.filings if filings is None else filings,self.manifests if manifests is None else manifests,'fictional',asof)
    def test_complete_same_day_linkage_is_not_admission(self):
        self.assertEqual(self.go(asof=PUBLIC).state,'SYNTHETIC_EOD_LINKAGE_ONLY')
    def test_changed_bytes_refuse(self):
        (self.root/'values.txt').write_text('modified')
        self.assertIn('ROA:SHA256_MISMATCH',self.go().issues)
    def test_wrong_public_date_refuses(self):
        result=self.go(manifests=[self.bundle,replace(self.values,published_date=date(2026,10,18))])
        self.assertIn('ROA:PUBLICATION_DATE_MISMATCH',result.issues)
    def test_missing_or_duplicate_manifest(self):
        self.assertIn('ROA:MANIFEST_MISSING',self.go(manifests=[self.bundle]).issues)
        self.assertIn('BUNDLE:MANIFEST_AMBIGUOUS',self.go(manifests=self.manifests+[self.bundle]).issues)
    def test_blank_permission_and_disclosure_are_refused(self):
        r=self.go(manifests=[self.bundle,replace(self.values,permission_ref='',disclosure_ref='')])
        self.assertIn('ROA:PERMISSION_REF_MISSING',r.issues); self.assertIn('ROA:DISCLOSURE_REF_MISSING',r.issues)
    def test_invalid_digest_and_unsafe_path(self):
        r=self.go(manifests=[self.bundle,replace(self.values,sha256_hex='fake',relative_path='../outside')])
        self.assertIn('ROA:SHA256_INVALID',r.issues); self.assertIn('ROA:FILE_UNAVAILABLE_OR_UNSAFE',r.issues)
    def test_symlink_escape_refused(self):
        (self.root/'link').symlink_to('/etc/passwd')
        self.assertIn('ROA:FILE_UNAVAILABLE_OR_UNSAFE',self.go(manifests=[self.bundle,replace(self.values,relative_path='link')]).issues)
    def test_later_restatement_excluded_but_public_revisions_withhold(self):
        revised=replace(sample(),version_id='revised',published_date=date(2026,12,14))
        self.assertEqual(self.go(filings=[sample(),revised]).version_id,'original')
        self.assertEqual(self.go(filings=[sample(),revised],asof=date(2026,12,14)).issues,('AMBIGUOUS_PUBLIC_VERSIONS',))
    def test_reused_version_id_cannot_bind_other_snapshot(self):
        another=replace(sample(),period_end=date(2026,6,30),published_date=date(2026,7,20))
        self.assertEqual(self.go(filings=[sample(),another]).issues,('VERSION_ID_AMBIGUOUS',))
    def test_multiple_sources_each_uses_its_own_publication_date(self):
        later=date(2026,10,19)
        (self.root/'supplement.txt').write_text('fictional supplement')
        supplemental=Manifest('supplement','supplement.txt',sha256((self.root/'supplement.txt').read_bytes()).hexdigest(),later,'fake-disclosure','fake-permission')
        f=sample(); items=list(f.items); items[0]=replace(items[0],source_id='supplement',publication_date=later)
        f=replace(f,items=tuple(items))
        self.assertEqual(self.go(filings=[f],manifests=self.manifests+[supplemental]).state,'SYNTHETIC_EOD_LINKAGE_ONLY')
        self.assertIn('ROA:NOT_YET_PUBLIC',self.go(filings=[f],manifests=self.manifests+[supplemental],asof=PUBLIC).issues)
    def test_timestamps_not_silently_converted(self):
        with self.assertRaises(ValueError): self.go(asof=datetime(2026,12,13))
        r=self.go(manifests=[self.bundle,replace(self.values,published_date=datetime(2026,10,17))])
        self.assertIn('ROA:PUBLICATION_DATE_INVALID',r.issues)

if __name__ == '__main__': unittest.main()
