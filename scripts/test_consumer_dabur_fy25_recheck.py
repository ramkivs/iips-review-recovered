import copy,json,unittest
from decimal import Decimal
from consumer_record_audit_filing_check import ROOT,H,REVIEW,REVIEW_PIN,POOL_PIN,get
from consumer_dabur_fy25_recheck import read_history,calculate

class DaburFY25Recheck(unittest.TestCase):
 @classmethod
 def setUpClass(cls):
  cls.review=get(ROOT,REVIEW,REVIEW_PIN)
  pool=get(ROOT,H/'reviews/consumer_asian_capital_pool.review.json',POOL_PIN)
  cls.candidate=next(r for r in pool['observations'] if r['recordId']=='sector.consumer:DABUR:2025-03-31')
 def test_three_partial_matches_and_total_income_sensitivity(self):
  checks,p=calculate(read_history(self.review['documents']),self.candidate)
  self.assertEqual([x['field'] for x in checks],['ebitdaMargin','revenueGrowth','marginResilience'])
  self.assertEqual(p['ebitda'],'2866.99');self.assertEqual(p['totalIncome'],'13113.19')
  self.assertLess(Decimal(p['totalIncomeMarginSensitivity']),Decimal(str(self.candidate['metrics']['ebitdaMargin'])))
  self.assertLess(Decimal(p['additionalPriorYearScenario']['hypotheticalFourPeriodResilience']),Decimal(str(self.candidate['metrics']['marginResilience'])))
  self.assertEqual(p['additionalPriorYearScenario']['status'],'SENSITIVITY_NOT_ADMITTED')
 def test_changed_comparative_refused(self):
  d=copy.deepcopy(self.review['documents']);doc=next(x for x in d if x['ref'].startswith('docs/DABUR/FY2024-25/'))
  page=doc['extractedPages'][0];page['text']=page['text'].replace('12,563.09              12,404.01','12,563.09              12,404.02',1)
  with self.assertRaisesRegex(ValueError,'Comparative mismatch'):read_history(d)
 def test_swapped_columns_refused(self):
  d=copy.deepcopy(self.review['documents']);doc=next(x for x in d if x['ref'].startswith('docs/DABUR/FY2024-25/'))
  page=doc['extractedPages'][0];page['text']=page['text'].replace('31 March 2025       31 March 2024','31 March 2024       31 March 2025',1)
  with self.assertRaisesRegex(ValueError,'column order'):read_history(d)
 def test_missing_year_and_wrong_metric_refused(self):
  docs=[d for d in self.review['documents'] if not d['ref'].startswith('docs/DABUR/FY2022-23/')]
  with self.assertRaisesRegex(ValueError,'document'):read_history(docs)
  candidate=copy.deepcopy(self.candidate);candidate['metrics']['marginResilience']=.5
  with self.assertRaisesRegex(ValueError,'Candidate mismatch'):calculate(read_history(self.review['documents']),candidate)
if __name__=='__main__':unittest.main()
