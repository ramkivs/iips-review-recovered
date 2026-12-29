import copy,importlib.util,json,pathlib,unittest
from decimal import Decimal
HERE=pathlib.Path(__file__).resolve().parent;ROOT=HERE.parents[2]
spec=importlib.util.spec_from_file_location('draftscorer',HERE/'scorer_v02_draft.py');m=importlib.util.module_from_spec(spec);spec.loader.exec_module(m)
PACK=ROOT/'handoff/banking-v3-blueprint/phase1-closeout-runs/20261229T130435Z-locked-research/research_pack.csv'
OUT=ROOT/'handoff/banking-v3-blueprint/phase1-closeout-runs/v02-draft-scorer-waiver'
class DraftScorerTests(unittest.TestCase):
 def setUp(self):
  self.cells={x:'1' for x in m.FIELDS};self.cells.update(gnpa='2',nnpa='1',cet1='2',car='3',marketClose='100')
 def test_full_cohort_and_unregistered(self):
  r=m.run(PACK);self.assertEqual(len(r),12);self.assertTrue(all(x['waived_mask_shape'] for x in r));self.assertTrue(all(not x['phase2_admission_ready'] and not x['registered'] and not x['live_qualified'] for x in r));self.assertEqual(r,json.loads((OUT/'draft_score_results.json').read_text()))
  s=next(x for x in r if x['bank']=='SBI' and x['quarter']=='Q3FY26');self.assertEqual(s['masked_fields'],['bookValuePerShare','roe']);self.assertIn('1bp_revision_flag',s['nim_revision_flag']);self.assertEqual(s['visible_count'],10)
 def test_waiver_is_exact_and_limited(self):
  c=self.cells.copy();c['casa']=c['growth']=None
  a=m.score(c,'AU_SFB','Q3FY26');self.assertFalse(a['standard_mask_shape']);self.assertEqual(a['coverage_waiver'],'AU_Q3_COVERAGE_WAIVER');self.assertTrue(a['waived_mask_shape'])
  for bank,q in [('AU_SFB','Q4FY26'),('SBI','Q3FY26')]:
   x=m.score(c,bank,q);self.assertFalse(x['waived_mask_shape']);self.assertIsNone(x['draft_score'])
  c['roe']=None;self.assertFalse(m.score(c,'AU_SFB','Q3FY26')['waived_mask_shape'])
 def test_weights_and_no_valuation(self):
  r=m.score(self.cells,'HDFC_Bank','Q1FY27');self.assertAlmostEqual(sum(Decimal(x) for x in r['effective_component_weights'].values()),Decimal(1),places=24);self.assertNotIn('marketClose',r['effective_component_weights']);self.assertNotIn('bookValuePerShare',r['effective_component_weights']);self.assertEqual(r['valuation_contribution'],'WITHHELD_NOT_ZERO_OBSERVATION')
 def test_nonfinite_inconsistent_and_missing_fail_closed(self):
  for k,v in [('roa','NaN'),('nim','Infinity'),('gnpa','0.5'),('car','1')]:
   c=self.cells.copy();c[k]=v
   with self.subTest(k=k),self.assertRaises(ValueError):m.score(c,'SBI','Q1FY27')
  c=self.cells.copy();del c['nim']
  with self.assertRaises(ValueError):m.score(c,'SBI','Q1FY27')
 def test_core_and_no_weight_fail_closed(self):
  c=self.cells.copy();c['gnpa']=None;self.assertIsNone(m.score(c,'HDFC_Bank','Q1FY27')['draft_score'])
  c={k:None for k in m.FIELDS}
  with self.assertRaises(ValueError):m.score(c,'SBI','Q3FY26')
 def test_bounded_transform_is_deterministic(self):
  a=m.score(self.cells,'HDFC_Bank','Q1FY27');b=m.score(copy.deepcopy(self.cells),'HDFC_Bank','Q1FY27');self.assertEqual(a,b);self.assertTrue(Decimal(0)<=Decimal(a['draft_score'])<=Decimal(100))
if __name__=='__main__':unittest.main()
