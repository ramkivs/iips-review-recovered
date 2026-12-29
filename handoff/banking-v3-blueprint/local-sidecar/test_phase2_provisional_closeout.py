import copy,importlib.util,json,pathlib,unittest
HERE=pathlib.Path(__file__).resolve().parent;ROOT=HERE.parents[2]
def module(name,file):
 s=importlib.util.spec_from_file_location(name,HERE/file);m=importlib.util.module_from_spec(s);s.loader.exec_module(m);return m
c=module('closeout','phase2_provisional_closeout.py');v=module('lockedscore','scorer_research_v02_provisional.py');d=module('oldscore','scorer_v02_draft.py')
BASE=ROOT/'handoff/banking-v3-blueprint/phase1-closeout-runs';M=BASE/'v02-batch-shape-gate/batch_source_selection_176.csv';PACK=BASE/'20261229T130435Z-locked-research/research_pack.csv';SD=BASE/'v02-provisional-locked-score';OUT=BASE/'v02-provisional-closeout'
class ProvisionalCloseoutTests(unittest.TestCase):
 def test_promotes_policy_not_evidence(self):
  rows,verdict=c.build(M,SD/'draft_score_results.json',SD/'draft_contract.json')
  self.assertEqual(len(rows),176);self.assertEqual(verdict['matrix_policy_promoted'],176);self.assertEqual(verdict['matrix_hard_exclusions'],[]);self.assertEqual(verdict['phase2_closeout_verdict'],'CONDITIONALLY_QUALIFIED_FOR_V3_REVIEW');self.assertFalse(verdict['formal_phase2_admission_ready']);self.assertFalse(verdict['registered']);self.assertFalse(verdict['live_qualified']);self.assertFalse(verdict['row_source_audit_performed'])
  self.assertTrue(all(r['formal_admission_after_promotion']=='WITHHELD' and r['evidence_verification_status']=='NOT_RECHECKED_NOT_CERTIFIED' for r in rows));self.assertEqual(rows,c.read_csv(OUT/'provisional_comparability_176.csv'));self.assertEqual(verdict,json.loads((OUT/'phase2_closeout_verdict.json').read_text()))
 def test_selected_inputs_not_rewritten(self):
  before=c.read_csv(M);after=c.promote(before)
  for a,b in zip(before,after):self.assertTrue(all(b[k]==value for k,value in a.items()))
 def test_duplicate_and_nonfinite_are_hard_excluded(self):
  rows=c.read_csv(M);rows[0]['research_lead']='NaN';rows[1]['bank']=rows[2]['bank'];rows[1]['quarter']=rows[2]['quarter'];rows[1]['metric_family']=rows[2]['metric_family']
  out=c.promote(rows);self.assertIn('INVALID_VALUE',out[0]['hard_exclusion_reason']);self.assertIn('DUPLICATE_KEY',out[1]['hard_exclusion_reason']);self.assertIn('DUPLICATE_KEY',out[2]['hard_exclusion_reason'])
 def test_locked_snapshot_preserves_draft_scoring(self):
  a=v.run(PACK);b=d.run(PACK)
  self.assertEqual(len(a),12);self.assertEqual(v.BOUNDS,d.BOUNDS);self.assertEqual(v.PILLARS,d.PILLARS)
  for new,old in zip(a,b):
   self.assertEqual(new.pop('scorer_version'),'RESEARCH_V02_PROVISIONAL');self.assertEqual(new,old)
  self.assertTrue(all(x['scorer_version']==c.VERSION for x in json.loads((SD/'draft_score_results.json').read_text())))
 def test_reject_score_claiming_live_qualification(self):
  import tempfile
  scores=json.loads((SD/'draft_score_results.json').read_text());scores[0]['live_qualified']=True
  with tempfile.TemporaryDirectory() as t:
   p=pathlib.Path(t)/'scores.json';p.write_text(json.dumps(scores))
   with self.assertRaises(ValueError):c.build(M,p,SD/'draft_contract.json')
if __name__=='__main__':unittest.main()
