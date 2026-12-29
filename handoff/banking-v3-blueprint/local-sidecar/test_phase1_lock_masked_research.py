import csv,importlib.util,json,pathlib,unittest
HERE=pathlib.Path(__file__).resolve().parent;ROOT=HERE.parents[2]
spec=importlib.util.spec_from_file_location('locked_research',HERE/'phase1_lock_masked_research.py');m=importlib.util.module_from_spec(spec);spec.loader.exec_module(m)
BATCH=ROOT/'handoff/banking-v3-blueprint/phase1-closeout-runs/20261229T122602Z-batch-policy';OUT=ROOT/'handoff/banking-v3-blueprint/phase1-closeout-runs/20261229T130435Z-locked-research'
class LockedPackTests(unittest.TestCase):
 def test_operator_masks_and_no_scoring(self):
  pack,decisions=m.build(BATCH)
  self.assertEqual(len(pack),192); self.assertEqual(len(decisions),16)
  self.assertEqual({x['row_num'] for x in decisions},m.INITIAL|m.REVIEW)
  self.assertTrue(all(x['research_display_value']=='' for x in pack if x['research_cell_status']=='MASKED'))
  self.assertTrue(all(x['formal_decision']=='WITHHELD' and x['phase1_admission_ready']=='false' for x in pack))
  self.assertEqual(sum(x['value_source']=='OPERATOR_BSE_CLOSE_RECEIPT' for x in pack),16)
 def test_manifest_and_actual_output(self):
  s=json.loads((OUT/'pack_summary.json').read_text());self.assertEqual((s['rows'],s['masked'],s['visible_unscored_not_eligible']),(192,16,176));self.assertFalse(s['scoring_enabled']);self.assertFalse(s['phase1_admission_ready'])
  for e in json.loads((OUT/'manifest.json').read_text())['artifacts']:
   b=(OUT/e['path']).read_bytes();self.assertEqual(len(b),e['size_bytes']);self.assertEqual(m.sha(b),e['sha256'])
  actual=m.read(OUT/'research_pack.csv');expected,_=m.build(BATCH);self.assertEqual(actual,expected)
if __name__=='__main__':unittest.main()
