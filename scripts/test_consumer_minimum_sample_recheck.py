import copy,unittest
import consumer_minimum_sample_recheck as m
from consumer_record_audit_filing_check import get,ROOT,POOL_PIN

class TestMinimumSample(unittest.TestCase):
 @classmethod
 def setUpClass(cls):
  cls.proposal=get(ROOT,m.PROPOSAL,m.PROPOSAL_PIN);cls.pool=get(ROOT,m.POOL,POOL_PIN)
  cls.filing=m.run('consumer_record_audit_filing_check.py');cls.dabur=m.run('consumer_dabur_fy25_recheck.py');cls.hul=m.run('consumer_hul_remaining_checks.py')
 def build(self,p=None,pool=None,filing=None,dabur=None,hul=None):
  return m.build(p or self.proposal,pool or self.pool,filing or self.filing,dabur or self.dabur,hul or self.hul)
 def test_actual_sample_and_no_audit_claim(self):
  r=self.build();self.assertEqual((r['sampleRecords'],r['sampleMetricValues'],r['populationMetricValues']),(4,9,43))
  self.assertEqual(r['arithmeticMatches'],9);self.assertEqual(r['conditionalScopeOrPrecisionMatches'],1)
  self.assertEqual(r['independentRecordsAudited'],0);self.assertIsNone(r['agreementPercent']);self.assertFalse(r['gateCounted'])
  self.assertFalse(any(x['independentRecordAuditComplete'] for x in r['records']))
 def test_changed_sample_fields_refused(self):
  p=copy.deepcopy(self.proposal);p['sample'][0]['metricFields']=[]
  with self.assertRaisesRegex(ValueError,'metrics changed'):self.build(p=p)
 def test_changed_calculation_refused(self):
  d=copy.deepcopy(self.dabur);d['checks'][0]['rederived']='999'
  with self.assertRaisesRegex(ValueError,'Numerical mismatch'):self.build(dabur=d)
 def test_nonmatching_source_check_refused(self):
  h=copy.deepcopy(self.hul);h['priceContribution']['arithmeticMatch']=False
  with self.assertRaisesRegex(ValueError,'HUL recheck mismatch'):self.build(hul=h)
 def test_duplicate_record_refused(self):
  p=copy.deepcopy(self.proposal);p['sample'][1]=copy.deepcopy(p['sample'][0])
  with self.assertRaisesRegex(ValueError,'Invalid sample'):self.build(p=p)
 def test_source_extract_pin_and_proposal_pin_checked(self):
  with self.assertRaisesRegex(ValueError,'Changed input'):get(ROOT,m.PROPOSAL,'0'*64)

if __name__=='__main__':unittest.main()
