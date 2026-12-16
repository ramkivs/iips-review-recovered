import copy,unittest
from consumer_e06_dissemination_check import SPECS,build,date_from_cover
from consumer_lookback_sample_audit import H,I,P,pinned
class DisseminationTests(unittest.TestCase):
 @classmethod
 def setUpClass(cls):
  cls.candidate=pinned(H/'lookback-working-candidate/consumer_lookback_candidate.json',P);cls.inv=pinned(H/'consumer-source-inventory.json',I)
 def test_exact_pinned_pdfs_cover_letters(self):
  out=build(self.candidate,self.inv);self.assertEqual((out['recordCount'],out['datedEmbeddedLetterCount'],out['unverifiedCount']),(14,3,11));self.assertTrue(all(r['citation']['pdfPage']==1 for r in out['records'] if r['citation']))
 def test_missing_letter_or_date_refused(self):
  spec=SPECS['MARICO','FY2024-25']
  with self.assertRaisesRegex(ValueError,'Missing dated cover evidence'):date_from_cover('July 24, 2025',spec)
 def test_pdf_bytes_tampering_fails(self):
  with self.assertRaisesRegex(ValueError,'PDF hash mismatch'):build(self.candidate,self.inv,lambda ref:b'invalid')
 def test_wrong_cutoff_fails(self):
  c=copy.deepcopy(self.candidate);c['observationAsOf']='2025-05-30'
  with self.assertRaisesRegex(ValueError,'Unexpected candidate'):build(c,self.inv)
 def test_missing_report_fails(self):
  inv=copy.deepcopy(self.inv);inv['records']=[r for r in inv['records'] if '/HINDUSTAN_UNILEVER/FY2024-25/ANNUAL_REPORT/' not in r['ref']]
  with self.assertRaisesRegex(ValueError,'Missing or ambiguous'):build(self.candidate,inv)
if __name__=='__main__':unittest.main()
