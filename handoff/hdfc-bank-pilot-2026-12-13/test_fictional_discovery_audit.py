import unittest
from dataclasses import replace
from datetime import date, datetime
from fictional_discovery_audit import Audit, Entry, Page, Snapshot, audit_discovery

START=date(2026,10,1); END=date(2026,12,13)
A=Entry('fiction-a',date(2026,10,19),'RELATED')
B=Entry('fiction-b',date(2026,11,23),'UNRELATED')

def fixture():
 return Snapshot('FICTIONAL_TEST_BANK_ONLY','FICTIONAL_ALL_FORMS',START,END,'first',(
  Page('first','second',(A,)),Page('second',None,(B,))))

def check(s): return audit_discovery(s,START,END)

class DiscoveryTests(unittest.TestCase):
 def test_later_unrelated_is_not_selected_as_revision(self):
  r=check(fixture()); self.assertEqual(r.state,'FICTIONAL_CONSISTENCY_ONLY'); self.assertEqual(r.related,('fiction-a',))
 def test_unknown_must_withhold(self):
  f=fixture(); p=replace(f.pages[1],entries=(replace(B,classification='UNKNOWN'),))
  self.assertEqual(check(replace(f,pages=(f.pages[0],p))).reasons,('RELATIONSHIP_UNKNOWN',))
 def test_missing_cyclic_and_unreachable_pages(self):
  f=fixture(); self.assertEqual(check(replace(f,pages=f.pages[:1])).reasons,('PAGE_MISSING',))
  p=replace(f.pages[1],next_cursor='first'); self.assertEqual(check(replace(f,pages=(f.pages[0],p))).reasons,('CURSOR_CYCLE',))
  p=replace(f.pages[1],cursor='other'); first=replace(f.pages[0],next_cursor=None)
  self.assertEqual(check(replace(f,pages=(first,p))).reasons,('UNREACHABLE_PAGE',))
 def test_duplicate_accession_and_cursor(self):
  f=fixture(); p=replace(f.pages[1],entries=(A,)); self.assertEqual(check(replace(f,pages=(f.pages[0],p))).reasons,('DUPLICATE_OR_INVALID_ACCESSION',))
  self.assertEqual(check(replace(f,pages=(f.pages[0],f.pages[0]))).reasons,('DUPLICATE_OR_INVALID_CURSOR',))
 def test_incomplete_window_scope_and_date(self):
  f=fixture()
  self.assertEqual(check(replace(f,start=date(2026,10,2))).reasons,('SEARCH_WINDOW_MISMATCH',))
  self.assertEqual(check(replace(f,form_family='6-K')).reasons,('SEARCH_SCOPE_MISMATCH',))
  self.assertEqual(audit_discovery(f,START,datetime(2026,12,13)).reasons,('INVALID_REQUEST_WINDOW',))
  p=replace(f.pages[1],entries=(replace(B,filed=date(2026,12,14)),))
  self.assertEqual(check(replace(f,pages=(f.pages[0],p))).reasons,('ENTRY_OUTSIDE_WINDOW',))
 def test_omitted_entry_is_undetectable(self):
  f=fixture(); p=replace(f.pages[1],entries=())
  self.assertEqual(check(replace(f,pages=(f.pages[0],p))).state,'FICTIONAL_CONSISTENCY_ONLY')
  # This apparent success is explicitly not evidence the upstream search was complete.
  self.assertIn('NO_COMPLETENESS_OR_AUTHENTICITY_PROOF',check(replace(f,pages=(f.pages[0],p))).reasons)
 def test_empty_search_is_not_proof_no_revision_exists(self):
  f=fixture(); r=check(replace(f,pages=(Page('first',None,()),)))
  self.assertEqual(r,Audit('FICTIONAL_CONSISTENCY_ONLY',('NO_COMPLETENESS_OR_AUTHENTICITY_PROOF',),()))

if __name__=='__main__':unittest.main()
