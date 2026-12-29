import copy,importlib.util,pathlib,unittest
HERE=pathlib.Path(__file__).resolve().parent;ROOT=HERE.parents[2]
spec=importlib.util.spec_from_file_location('bse_receipt',HERE/'phase1_bse_receipt_review.py');m=importlib.util.module_from_spec(spec);spec.loader.exec_module(m)
RUN=ROOT/'handoff/banking-v3-blueprint/phase1-closeout-runs/20261229T113455Z-bse-receipts'
class BseReceiptTests(unittest.TestCase):
 def setUp(self):
  self.cal=m.read(RUN/'bse_bhavcopy_calendar_check.csv');self.close=m.read(RUN/'bse_bhavcopy_bank_closes.csv')
  self.claim=m.read(ROOT/'evidence/real-issuer/W11-EV-BANKING-PHASE1-SIDECAR-SNAPSHOTS/20261229T101259Z-3019f9cf/missing/run_20261229_140654/bse_eod_close.csv')
  self.march=m.read(ROOT/'handoff/consumer-e06-2026-12-13/reviews/_sources/BhavCopy_BSE_CM_0_0_0_20260330_F_0000.CSV')
 def test_join(self):
  result=m.check(self.cal,self.close,self.claim,self.march);self.assertEqual(len(result),16);self.assertEqual(sum(x['raw_source_independently_checked'] for x in result),4);self.assertTrue(all(x['decision']=='WITHHELD' for x in result));self.assertTrue(all(x['receipt_previous_close']=='' for x in result))
 def test_bad_close_fails(self):
  self.close[0]['ClsPric']='999999'
  with self.assertRaises(ValueError):m.check(self.cal,self.close,self.claim,self.march)
 def test_duplicate_fails(self):
  self.close[0]=copy.copy(self.close[1])
  with self.assertRaises(ValueError):m.check(self.cal,self.close,self.claim,self.march)
 def test_bad_calendar_hash_fails(self):
  self.cal[0]['sha256']='0'*64
  with self.assertRaises(ValueError):m.check(self.cal,self.close,self.claim,self.march)
if __name__=='__main__':unittest.main()
