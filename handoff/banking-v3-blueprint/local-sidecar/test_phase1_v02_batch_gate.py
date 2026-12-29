import csv,importlib.util,pathlib,unittest
from unittest.mock import patch
HERE=pathlib.Path(__file__).resolve().parent;ROOT=HERE.parents[2]
spec=importlib.util.spec_from_file_location('batchgate',HERE/'phase1_v02_batch_gate.py');m=importlib.util.module_from_spec(spec);spec.loader.exec_module(m)
M=ROOT/'handoff/banking-v3-blueprint/phase1-closeout-runs/20261229T132353Z-v02-one-pass/comparability_source_selection_176.csv';P=ROOT/'handoff/banking-v3-blueprint/phase1-closeout-runs/20261229T130435Z-locked-research/research_pack.csv';OUT=ROOT/'handoff/banking-v3-blueprint/phase1-closeout-runs/v02-batch-shape-gate'
class BatchGateTests(unittest.TestCase):
 def test_class_selection_sbi_and_persisted_results(self):
  rows,new,scenario,fail=m.build(ROOT,M,P)
  self.assertEqual(len(rows),176);self.assertEqual(sum(x['class_selection_state']=='CLASS_SELECTED_SOURCE_LEAD_NOT_COLUMN_VERIFIED' for x in rows),147)
  self.assertEqual({x['row_num'] for x in new},{'170','172','177'});self.assertEqual({x['scenario_value'] for x in new},{'14.04','10.99','2.99'})
  s=next(x for x in scenario if x['bank']=='SBI' and x['quarter']=='Q3FY26');self.assertEqual((s['scenario_visible_count'],s['scenario_present_pillars'],s['draft_mask_shape']),('10','6','PASS'))
  a=next(x for x in scenario if x['bank']=='AU_SFB' and x['quarter']=='Q3FY26');self.assertEqual((a['scenario_visible_count'],a['scenario_present_pillars'],a['draft_mask_shape']),('10','5','FAIL'))
  self.assertEqual({x['row_num'] for x in fail if 'MASK_CONTRIBUTES' in x['failing_checks']},{'27','31'})
  self.assertEqual(rows,m.read(OUT/'batch_source_selection_176.csv'));self.assertEqual(new,m.read(OUT/'sbi_q3_source_selected_leads.csv'));self.assertEqual(scenario,m.read(OUT/'three_archetype_mask_scenario.csv'));self.assertEqual(fail,m.read(OUT/'exact_failing_rows.csv'))
 def test_missing_source_fails_closed(self):
  rows=m.read(M);next(x for x in rows if x['row_num']=='1')['research_source_path_lead']='not-a-source.pdf';orig=m.read
  with patch.object(m,'read',side_effect=lambda path: rows if path==M else orig(path)):
   with self.assertRaises(ValueError):m.build(ROOT,M,P)
 def test_does_not_clear_sbi_conflict_or_eligibility(self):
  _,new,scenario,fail=m.build(ROOT,M,P)
  self.assertIn('2.98',next(x for x in new if x['row_num']=='177')['value_conflict']);self.assertTrue(all(x['comparable_eligible']=='NOT_ESTABLISHED' for x in scenario));self.assertIn('SBI_NIM_Q3_VS_Q4_COMPARATIVE_CONFLICT',next(x for x in fail if x['row_num']=='177')['failing_checks'])
if __name__=='__main__':unittest.main()
