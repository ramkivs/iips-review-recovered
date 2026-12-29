import importlib.util,json,pathlib,unittest
HERE=pathlib.Path(__file__).resolve().parent;ROOT=HERE.parents[2]
spec=importlib.util.spec_from_file_location('batch_policy',HERE/'phase1_batch_policy.py');m=importlib.util.module_from_spec(spec);spec.loader.exec_module(m)
REFRESH=ROOT/'handoff/banking-v3-blueprint/phase1-closeout-runs/20261229T105028Z-refresh';MARKET=ROOT/'handoff/banking-v3-blueprint/phase1-closeout-runs/20261229T113455Z-bse-receipts';OUT=ROOT/'handoff/banking-v3-blueprint/phase1-closeout-runs/20261229T122602Z-batch-policy'
class BatchPolicyTests(unittest.TestCase):
 def test_scope_and_batch_defaults(self):
  rows,cases,missing,approx,flagged=m.compute(REFRESH,MARKET)
  self.assertEqual((len(rows),len(cases),len(missing),len(approx),len(flagged)),(192,16,8,1,7))
  self.assertEqual(sum(bool(x['local_locked_session']) for x in rows),16)
  self.assertTrue(all(x['decision']=='WITHHELD' for x in rows))
  self.assertTrue(all(x['formal_evidence_decision']=='NOT_VERIFIED' for x in cases))
 def test_manifest_and_admission(self):
  manifest=json.loads((OUT/'manifest.json').read_text())
  self.assertFalse(manifest['phase1_admission_ready'])
  for item in manifest['artifacts']:
   data=(OUT/item['path']).read_bytes();self.assertEqual(len(data),item['size_bytes']);self.assertEqual(m.sha(data),item['sha256'])
  self.assertFalse(json.loads((OUT/'admission_decision.json').read_text())['phase1_admission_ready'])
if __name__=='__main__':unittest.main()
