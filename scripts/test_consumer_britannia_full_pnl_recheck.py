import copy,unittest
import consumer_britannia_full_pnl_recheck as m
from consumer_record_audit_filing_check import ROOT,H,POOL_PIN,get

class BritanniaFullPnl(unittest.TestCase):
 @classmethod
 def setUpClass(cls):
  cls.source=get(ROOT,m.SOURCE,m.SOURCE_PIN);cls.layout=get(ROOT,m.earlier.LAYOUT,m.earlier.LAYOUT_PIN)
  cls.pool=get(ROOT,H/'reviews/consumer_asian_capital_pool.review.json',POOL_PIN)
  cls.seals={fy:get(ROOT,H/f'reconstructed-pilot/BRITANNIA_{fy}/consumer_v3_local_seal.json',pin) for fy,(pin,_) in m.earlier.SEALS.items()}
 def run_report(self,source=None,layout=None,pool=None,seals=None):return m.evaluate(source or self.source,layout or self.layout,pool or self.pool,seals or self.seals)
 def test_six_metrics_match_but_no_record_audits(self):
  r=self.run_report();self.assertEqual(r['arithmeticComparisons'],6);self.assertEqual(r['independentRecordsAudited'],0)
  self.assertIsNone(r['auditAgreementPercent']);self.assertFalse(r['gateCounted']);self.assertFalse(r['frozen'])
  self.assertTrue(all(len(a['metrics'])==3 and a['sensitivityStatus']=='HYPOTHETICAL_NOT_ADMITTED' for a in r['records']))
 def get_row(self,source,year,row):
  d=next(d for d in source['documents'] if d['externalRef'].startswith('external:BRITANNIA/'+year+'/ANNUAL_REPORT/'))
  t=next(t for t in d['tables'] if t['pdfPage']==132 and t['panel']=='right')
  return next(r for r in t['rows'] if r['row']==row)
 def test_revenue_total_mismatch_refused(self):
  x=copy.deepcopy(self.source);self.get_row(x,'FY2025-26',8)['cells'][0][1]='19151.60'
  with self.assertRaisesRegex(ValueError,'Revenue subtotal mismatch'):self.run_report(source=x)
 def test_missing_operating_label_and_column_swap_refused(self):
  x=copy.deepcopy(self.source);self.get_row(x,'FY2025-26',7)['labels']=[]
  with self.assertRaisesRegex(ValueError,'wrong row'):self.run_report(source=x)
  x=copy.deepcopy(self.source);self.get_row(x,'FY2025-26',4)['years'].reverse()
  with self.assertRaisesRegex(ValueError,'Year-column mismatch'):self.run_report(source=x)
 def test_candidate_mismatch_refused(self):
  p=copy.deepcopy(self.pool);r=next(r for r in p['observations'] if r['recordId']=='sector.consumer:BRITANNIA:2025-03-31');r['metrics']['marginResilience']=0.3
  with self.assertRaisesRegex(ValueError,'Candidate mismatch'):self.run_report(pool=p)
 def test_bad_source_digest_refused(self):
  with self.assertRaisesRegex(ValueError,'Changed input'):get(ROOT,m.SOURCE,'0'*64)
if __name__=='__main__':unittest.main()
