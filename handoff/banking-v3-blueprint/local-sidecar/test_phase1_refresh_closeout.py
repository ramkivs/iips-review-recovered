import collections, importlib.util, pathlib, unittest
from unittest.mock import patch
HERE=pathlib.Path(__file__).resolve().parent
spec=importlib.util.spec_from_file_location('refresh', HERE/'phase1_refresh_closeout.py')
m=importlib.util.module_from_spec(spec);spec.loader.exec_module(m)
ROOT=HERE.parents[2]
SNAP=pathlib.Path('evidence/real-issuer/W11-EV-BANKING-PHASE1-SIDECAR-SNAPSHOTS/20261229T101259Z-3019f9cf')
PREV=pathlib.Path('handoff/banking-v3-blueprint/phase1-closeout-runs/20261229T101526Z')
REVIEW=pathlib.Path('handoff/banking-v3-blueprint/phase1-closeout-runs/gate-review-20261229T102000Z')
class RefreshTests(unittest.TestCase):
 def test_joins_and_open_gates(self):
  d=m.build(ROOT,SNAP,PREV,REVIEW)
  self.assertEqual(len(d['master']),192)
  self.assertEqual(collections.Counter(x['classification'] for x in d['classified']),{'POINTER_LETTER_NOT_DECK':3,'TEXT_PARITY_EXTRA_COVER':1,'DIFFERENT_DOCUMENT_TYPE_LOCAL_BYTES_FOUND':1,'CANDIDATE_PDF_MISSING_OFFLINE':11})
  self.assertTrue(all(x['manual_verdict']=='PENDING_MANUAL_CHECK' and x['decision']=='WITHHELD' for x in d['classified']))
  self.assertEqual(sum(x['type']=='BSE_EOD_CSV' for x in d['fetch']),3)
  self.assertEqual(sum(x['type']=='MISMATCH_PDF' for x in d['fetch']),11)
  self.assertTrue(all(x['decision']=='WITHHELD' and x['phase1_admission_ready']=='False' for x in d['master']))
 def test_snapshot_hash_mismatch_fails(self):
  original=m.sha
  def bad(p):
   if p.name=='hdfc_press_evidence_verified.csv':return '0'*64
   return original(p)
  with patch.object(m,'sha',side_effect=bad):
   with self.assertRaisesRegex(ValueError,'Snapshot mismatch'):m.build(ROOT,SNAP,PREV,REVIEW)
if __name__=='__main__':unittest.main()
