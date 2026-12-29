import collections,csv,importlib.util,pathlib,unittest
HERE=pathlib.Path(__file__).resolve().parent;ROOT=HERE.parents[2]
spec=importlib.util.spec_from_file_location('matrix',HERE/'phase1_proposed_comparability_matrix.py');m=importlib.util.module_from_spec(spec);spec.loader.exec_module(m)
P=ROOT/'handoff/banking-v3-blueprint/phase1-closeout-runs/20261229T130435Z-locked-research/research_pack.csv'
C=ROOT/'handoff/banking-v3-blueprint/PHASE-2-FIELD-COVERAGE.csv'
B=ROOT/'handoff/banking-v3-blueprint/phase1-closeout-runs/20261229T122602Z-batch-policy/research_batch_rows.csv'
O=ROOT/'handoff/banking-v3-blueprint/PHASE-1-PROPOSED-COMPARABILITY-176.csv'
class MatrixTests(unittest.TestCase):
 def test_all_visible_rows_and_actual_conflicts(self):
  rows=m.build(m.read(P),m.read(C),m.read(B));self.assertEqual(len(rows),176);self.assertEqual(rows,m.read(O))
  conflicts=[x for x in rows if 'PENDING_DIFFERENT_PRIOR_VALUE_OR_BASIS' in x['pending_verification']]
  self.assertEqual({x['row_num'] for x in conflicts},{'57','69','81','93'})
  self.assertTrue(all(x['formal_admission']=='WITHHELD' and x['source_column_lock']=='PROPOSED_NOT_VERIFIED' for x in rows))
 def test_coverage_proof_mask_shape(self):
  rows=m.read(P);groups=collections.defaultdict(set)
  for x in rows:
   if x['research_cell_status']=='MASKED':groups[(x['issuer'],x['quarter'])].add(x['field'])
  self.assertEqual(len(groups[('SBI','Q3FY26')]),5);self.assertTrue({'car','cet1'}.issubset(groups[('SBI','Q3FY26')]))
  self.assertEqual(sum(x['research_cell_status']=='MASKED' for x in rows),16)
  self.assertEqual(sum(x['research_cell_status']=='VISIBLE_UNSCORED_NOT_ELIGIBLE' for x in rows),176)
 def test_duplicate_or_missing_keys_fail(self):
  pack=m.read(P);pack[-1]=pack[0]
  with self.assertRaises(ValueError):m.build(pack,m.read(C),m.read(B))
if __name__=='__main__':unittest.main()
