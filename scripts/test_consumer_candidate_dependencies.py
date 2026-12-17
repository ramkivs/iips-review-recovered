import copy,unittest
from consumer_candidate_dependency_analysis import analyze,POOL,CAL
from consumer_selection_feasibility import load

class Dependencies(unittest.TestCase):
 @classmethod
 def setUpClass(cls):cls.pool,cls.cal=load(POOL,CAL)
 def test_provisional_coverage_and_sole_dependencies(self):
  before=copy.deepcopy(self.pool);x=analyze(self.pool,self.cal)
  self.assertEqual(self.pool,before)
  self.assertEqual(x['solePopulatedFamilyRecords'],{'peRatio':'sector.consumer:HINDUSTAN_UNILEVER:2025-03-31',
   'priceContribution':'sector.consumer:HINDUSTAN_UNILEVER:2026-03-31'})
  scenarios=x['scenarios'];allv=scenarios['all_candidate_values']
  self.assertEqual([allv['selectionSizes'][str(i)]['provisionallyCoveringFamiliesSegmentsYearsModels'] for i in (12,13,14)],[44,10,1])
  self.assertEqual({r.split(':')[1] for r in allv['selectionSizes']['12']['recordsInEveryPassingCombination']},
   {'HINDUSTAN_UNILEVER','AVENUE_SUPERMARTS','JUBILANT_FOODWORKS'})
  for name,families in [('withhold_peRatio',6),('withhold_priceContribution',6),('withhold_both',5)]:
   s=scenarios[name];self.assertEqual(s['populatedFamilies'],families)
   self.assertTrue(all(v['provisionallyCoveringFamiliesSegmentsYearsModels']==0 and not v['recordsInEveryPassingCombination'] for v in s['selectionSizes'].values()))
  self.assertFalse(x['gateCounted']);self.assertFalse(x['frozen']);self.assertFalse(x['auditPassed'])
 def test_fail_closed_on_changed_pool(self):
  p=copy.deepcopy(self.pool);p['observations'][0]['metrics']['peRatio']=float('nan')
  with self.assertRaises(ValueError):analyze(p,self.cal)
  p=copy.deepcopy(self.pool);p['counts']['peRatio']=2
  with self.assertRaises(ValueError):analyze(p,self.cal)
  p=copy.deepcopy(self.pool);p['frozen']=True
  with self.assertRaises(ValueError):analyze(p,self.cal)
if __name__=='__main__':unittest.main()
