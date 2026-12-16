import copy,unittest
import consumer_pool_partial_reconciliation as m
from consumer_record_audit_filing_check import ROOT,H,POOL_PIN,get
class PoolPartial(unittest.TestCase):
 @classmethod
 def setUpClass(cls):
  cls.pool=get(ROOT,H/'reviews/consumer_asian_capital_pool.review.json',POOL_PIN)
  cls.reports=[m.run(s) for s in ['consumer_critical_record_ledger.py','consumer_dabur_fy25_recheck.py','consumer_remaining_pool_source_recheck.py','consumer_britannia_full_pnl_recheck.py','consumer_britannia_capital_recheck.py','consumer_hul_restated_resilience_recheck.py']]
 def test_43_populated_values_not_audit(self):
  r=m.reconcile(self.pool,*self.reports)
  self.assertEqual((r['population'],r['populatedMetricValues'],r['partialNumericalMatches'],r['scopeReviewRequired']),(14,43,42,1))
  self.assertEqual(r['independentRecordsAudited'],0);self.assertIsNone(r['auditAgreementPercent']);self.assertFalse(r['gateCounted'])
  self.assertFalse(any(x['independentRecordAuditComplete'] for x in r['records']))
 def test_missing_and_duplicate_evidence_rejected(self):
  x=copy.deepcopy(self.reports);x[3]['records'][0]['metrics'].pop()
  with self.assertRaisesRegex(ValueError,'Missing metric evidence'):m.reconcile(self.pool,*x)
  x=copy.deepcopy(self.reports);x[3]['records'][0]['metrics'].append(x[3]['records'][0]['metrics'][0])
  with self.assertRaisesRegex(ValueError,'Duplicate metric evidence'):m.reconcile(self.pool,*x)
 def test_changed_candidate_and_gate_flag_rejected(self):
  x=copy.deepcopy(self.reports);x[4]['records'][0]['checks'][0]['candidate']=-1
  with self.assertRaisesRegex(ValueError,'Evidence candidate differs'):m.reconcile(self.pool,*x)
  x=copy.deepcopy(self.reports);x[0]['gateCounted']=True
  with self.assertRaisesRegex(ValueError,'Report pool/status mismatch'):m.reconcile(self.pool,*x)
if __name__=='__main__':unittest.main()
