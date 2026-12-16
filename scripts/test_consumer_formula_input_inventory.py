import unittest
from pathlib import Path
from consumer_formula_input_inventory import get,build,H,P
class InventoryTests(unittest.TestCase):
 def setUp(self):
  self.c=get(H/'lookback-working-candidate/consumer_lookback_candidate.json',P)
  self.a=get(H/'consumer-lookback-sample-independent-check.json')
  self.p=get(H/'consumer-population-provenance.json')
 def test_occurrence_coverage_and_duplicate_sensitivity(self):
  r=build(self.c,self.a,self.p)
  self.assertEqual((r['populationRecords'],r['populatedEngineMetrics'],r['rawFormulaInputOccurrences'],r['sampleInputOccurrencesUsedInSourceRederivedMetrics']),(14,43,248,75))
  self.assertEqual(r['alternativeIssuerPeriodTermDedup']['population'],171)
  self.assertEqual(len({(x['recordId'],t['key']) for x in r['records'] for t in x['inputs']}),248)
 def test_reject_inconsistent_sample(self):
  self.a['checks'][0]['arithmeticStatus']='MISMATCH'
  with self.assertRaisesRegex(ValueError,'Sample source mismatch'):build(self.c,self.a,self.p)
 def test_wrong_candidate(self):
  self.p['candidateDigest']='different'
  with self.assertRaisesRegex(ValueError,'Candidate mismatch'):build(self.c,self.a,self.p)
if __name__=='__main__':unittest.main()
