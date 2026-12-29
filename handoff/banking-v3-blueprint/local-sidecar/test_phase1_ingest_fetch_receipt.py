import importlib.util, pathlib, unittest
HERE=pathlib.Path(__file__).resolve().parent
spec=importlib.util.spec_from_file_location('receipt',HERE/'phase1_ingest_fetch_receipt.py');m=importlib.util.module_from_spec(spec);spec.loader.exec_module(m)
ROOT=HERE.parents[2]
RUN='handoff/banking-v3-blueprint/phase1-closeout-runs/20261229T105028Z-refresh/'
class ReceiptTest(unittest.TestCase):
 def setUp(self):
  self.manifest=m.read_csv((ROOT/RUN/'local_fetch_manifest.csv').read_bytes())
  for row in self.manifest:
   if row['type']=='BSE_EOD_CSV': row['expected_size_bytes']=''
  self.receipt=m.read_csv((ROOT/RUN/'phase1_local_fetch_verification_receipt.csv').read_bytes())
 def test_reconcile_and_backfill_without_rewriting_receipt(self):
  r=m.reconcile(self.manifest,self.receipt)
  self.assertEqual(len(r),14)
  self.assertEqual(sum(x['receipt_size_match_field']=='False' for x in r),3)
  self.assertTrue(all(not x['source_bytes_independently_checked'] for x in r))
  for x in self.manifest:
   if x['type']=='BSE_EOD_CSV':self.assertEqual(int(x['expected_size_bytes']),m.BSE_SIZES[x['filename']])
 def test_reject_mismatched_hash(self):
  self.receipt[0]['actual_sha256']='0'*64
  with self.assertRaisesRegex(ValueError,'Digest mismatch'):m.reconcile(self.manifest,self.receipt)
 def test_reject_failed_or_duplicate_receipt(self):
  self.receipt[0]['exists']='False'
  with self.assertRaises(ValueError):m.reconcile(self.manifest,self.receipt)
  self.receipt[-1]=self.receipt[0]
  with self.assertRaises(ValueError):m.reconcile(self.manifest,self.receipt)
if __name__=='__main__':unittest.main()
