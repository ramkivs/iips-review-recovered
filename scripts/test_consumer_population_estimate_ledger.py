import unittest
from consumer_population_estimate_ledger import load,combine
class EstimateLedgerTests(unittest.TestCase):
 def setUp(self):self.c,self.s,self.o,self.p=[load(x) for x in ('candidate','sample','other','provenance')]
 def test_coverage_and_conditional_not_zero(self):
  x=combine(self.c,self.s,self.o,self.p)
  self.assertEqual((x['metricValues'],x['sourceArithmeticMatches'],x['marketActionConditional']),(43,43,1))
  self.assertIsNone(x['estimatedObservationsVerified']);self.assertFalse(x['frozen'])
 def test_missing_check_refused(self):
  self.o['checks'].pop()
  with self.assertRaises(ValueError):combine(self.c,self.s,self.o,self.p)
 def test_bad_source_match_refused(self):
  self.s['checks'][0]['arithmeticStatus']='MISMATCH'
  with self.assertRaises(ValueError):combine(self.c,self.s,self.o,self.p)
if __name__=='__main__':unittest.main()
