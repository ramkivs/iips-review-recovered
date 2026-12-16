import json,subprocess,sys,unittest
from pathlib import Path
from decimal import Decimal
from consumer_record_audit_filing_check import row
ROOT=Path(__file__).resolve().parent.parent

class FilingChecks(unittest.TestCase):
 def run_script(self,name):
  p=subprocess.run([sys.executable,'-B',str(ROOT/'scripts'/name)],cwd=ROOT,capture_output=True,text=True,check=True)
  return json.loads(p.stdout)
 def test_record_checks(self):
  x=self.run_script('consumer_record_audit_filing_check.py')
  self.assertEqual((x['recordsWithPartialChecks'],x['metricChecks'],x['fullyAuditedRecords']),(5,8,0))
  self.assertTrue(all(c['match'] for r in x['results'] for c in r['checks']))
 def test_split_sources(self):
  x=self.run_script('consumer_record_audit_split_pages.py')
  self.assertEqual((x['recordsWithPartialChecks'],x['metricChecks'],x['matches'],x['fullyAuditedRecords']),(4,12,12,0))
 def test_asian_statement_arithmetic(self):
  x=self.run_script('consumer_asian_capital_statement_check.py')
  self.assertEqual((x['checks'],x['matches'],x['fullyAuditedRecords']),(4,4,0))
  self.assertTrue(all(c['match'] for r in x['results'] for c in r['checks']))
 def test_hul_valuation_and_precision_scenarios(self):
  x=self.run_script('consumer_hul_remaining_checks.py')
  self.assertTrue(x['pe']['arithmeticMatch'])
  self.assertTrue(x['priceContribution']['arithmeticMatch'])
  self.assertEqual([c['band'] for c in x['priceContribution']['hypotheticalRoundingSensitivity']],['below 30','30 or above'])
  self.assertFalse(x['independentRecordAuditPassed'])
 def test_independent_outputs(self):
  x=self.run_script('consumer_independent_score_audit.py')
  self.assertEqual((x['records'],x['matching'],x['fullyAuditedRecords']),(14,14,0))
 def test_integrated_ledger_never_counts_partial_metrics_as_record_audits(self):
  x=self.run_script('consumer_record_audit_ledger.py')
  self.assertEqual((x['proposedSampleRecords'],x['metricValues'],x['independentRecordsAudited']),(9,27,0))
  self.assertEqual(x['inputStatusCounts'],{'CONDITIONAL_SUBTOTAL_MATCH':4,'PARTIAL_ROW_AND_ARITHMETIC_MATCH':20,'SCOPE_REVIEW_REQUIRED':1,'CONDITIONAL_ARITHMETIC_MATCH':2})
  self.assertIsNone(x['agreementPercent']);self.assertFalse(x['gateCounted'])
 def test_hul_scope_discrepancy_not_silenced(self):
  x=self.run_script('consumer_hul_resilience_scope_check.py')
  self.assertEqual(x['status'],'SCOPE_REVIEW_REQUIRED')
  self.assertEqual((x['fy23ContinuingPbt'],x['fy23TotalPbtAsNextYearComparative']),('13345','13344'))
  self.assertNotEqual(x['candidateResilience'],x['substitutePbtSensitivity'])
  self.assertFalse(x['independentRecordAuditPassed'])
 def test_missing_and_duplicate_rows_fail(self):
  self.assertEqual(row('Revenue from operations 26 59,358.05 50,788.83','revenue from operations',True)['current'],Decimal('59358.05'))
  for text in ('', 'Profit before tax 1 2\nProfit before tax 3 4'):
   with self.assertRaises(ValueError):row(text,'profit before tax',False)
if __name__=='__main__':unittest.main()
