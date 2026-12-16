import copy
import unittest
from consumer_selection_feasibility import FAMILIES, analyze

class SelectionFeasibilityTest(unittest.TestCase):
 def make(self):
  o=[]
  for i in range(14):
   segment=['retailer','restaurant','staples','discretionary'][i] if i<4 else 'staples'
   values={k:float(i+1) for k in FAMILIES}
   o.append(dict(recordId=f'id-{i}',segment=segment,businessModel=segment,
                 fiscalYear=['FY24','FY25'][i%2],metrics=values))
  p=dict(observations=o,gateCounted=False,sourceInterpretationAudited=False,
         counts={k:14 for k in FAMILIES})
  # Synthetic data matches the actual pool's expected 39 metric values.
  for i in range(4,14):
   p['observations'][i]['metrics']={}
  p['observations'][4]['metrics']={k:5.0 for k in list(FAMILIES)[:3]}
  p['observations'][5]['metrics']={k:6.0 for k in list(FAMILIES)[:4]}
  p['observations'][6]['metrics']={k:7.0 for k in list(FAMILIES)[:4]}
  p['counts']={k:sum(k in r['metrics'] for r in o) for k in FAMILIES}
  cal={'bandScores':{v:[['lt',2,40],['gt',2,90]] for v in FAMILIES.values()}}
  return p,cal
 def test_exact_combinations_and_no_mutation(self):
  p,c=self.make();original=copy.deepcopy(p)
  r=analyze(p,c)
  self.assertEqual(r['combinationsConsidered'],91)
  self.assertEqual(sum(r['segmentFamilyYearHistogram'].values()),91)
  self.assertFalse(r['selected']);self.assertFalse(r['gateCounted']);self.assertEqual(p,original)
 def test_updated_43_value_pool(self):
  p,c=self.make()
  p['schema']='consumer-asian-capital-pool-audit/1'
  for idx in (7,8):
   p['observations'][idx]['metrics']={'debtEbitda':1.0,'roic':18.0}
  p['counts']={k:sum(k in r['metrics'] for r in p['observations']) for k in FAMILIES}
  r=analyze(p,c)
  self.assertEqual(r['sourceMetricCount'],43)
  self.assertFalse(r['selected'])
 def test_bad_updated_cardinality_refused(self):
  p,c=self.make();p['schema']='consumer-asian-capital-pool-audit/1'
  with self.assertRaises(ValueError):analyze(p,c)
 def test_duplicate_refused(self):
  p,c=self.make();p['observations'][1]['recordId']=p['observations'][0]['recordId']
  with self.assertRaises(ValueError):analyze(p,c)
 def test_nonfinite_refused(self):
  p,c=self.make();p['observations'][0]['metrics']['roic']=float('nan')
  with self.assertRaises(ValueError):analyze(p,c)

if __name__=='__main__':unittest.main()
