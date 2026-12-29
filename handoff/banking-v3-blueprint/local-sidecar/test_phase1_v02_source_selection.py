import collections,importlib.util,pathlib,unittest
HERE=pathlib.Path(__file__).resolve().parent;ROOT=HERE.parents[2]
spec=importlib.util.spec_from_file_location('v02selection',HERE/'phase1_v02_source_selection.py');m=importlib.util.module_from_spec(spec);spec.loader.exec_module(m)
M=ROOT/'handoff/banking-v3-blueprint/PHASE-1-PROPOSED-COMPARABILITY-176.csv';B=ROOT/'handoff/banking-v3-blueprint/phase1-closeout-runs/20261229T122602Z-batch-policy/research_batch_rows.csv';P=ROOT/'handoff/banking-v3-blueprint/phase1-closeout-runs/20261229T130435Z-locked-research/research_pack.csv';S=ROOT/'evidence/real-issuer/W11-EV-BANKING-PHASE1-SIDECAR-SNAPSHOTS/20261229T101259Z-3019f9cf';OUT=ROOT/'handoff/banking-v3-blueprint/phase1-closeout-runs/20261229T132353Z-v02-one-pass'
class V02SelectionTests(unittest.TestCase):
 def test_sources_and_coverage_are_not_promoted(self):
  rows,coverage=m.build(ROOT,M,B,P,S);self.assertEqual(len(rows),176);self.assertEqual(len(coverage),16)
  self.assertEqual(collections.Counter(x['selected_source_status'] for x in rows),{'PENDING_SOURCE_COLUMN_VERIFICATION':147,'SELECTED_OPERATOR_RECEIPT_SESSION_NOT_ADMITTED':16,'SELECTED_PRIOR_CONFIRMED_FILING_NOT_ADMITTED':9,'SELECTED_VISUALLY_STANDALONE_IEA_NOT_ADMITTED':4})
  self.assertTrue(all(x['formal_decision']=='WITHHELD' for x in rows));self.assertTrue(all(x['comparable_eligible_quarter']=='NOT_ESTABLISHED' for x in coverage))
  s=next(x for x in coverage if x['bank']=='SBI' and x['quarter']=='Q3FY26');self.assertEqual((s['masked_cells'],s['visible_unscored_cells'],s['draft_mask_shape_only']),('5','7','FAIL'))
  self.assertEqual(rows,m.read(OUT/'comparability_source_selection_176.csv'));self.assertEqual(coverage,m.read(OUT/'archetype_quarter_mask_shape.csv'))
 def test_one_bad_hdfc_value_fails_closed(self):
  rows=m.read(M);next(x for x in rows if x['row_num']=='69')['research_lead']='3.16'
  from unittest.mock import patch
  original=m.read
  def replacement(path):return rows if path==M else original(path)
  with patch.object(m,'read',side_effect=replacement):
   with self.assertRaises(ValueError):m.build(ROOT,M,B,P,S)
if __name__=='__main__':unittest.main()
