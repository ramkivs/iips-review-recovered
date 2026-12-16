import copy,unittest
import consumer_remaining_pool_source_recheck as m
from consumer_record_audit_filing_check import ROOT,H,POOL_PIN,get

class RemainingPoolChecks(unittest.TestCase):
 @classmethod
 def setUpClass(cls):
  cls.layout=get(ROOT,m.LAYOUT,m.LAYOUT_PIN)
  cls.pool=get(ROOT,H/'reviews/consumer_asian_capital_pool.review.json',POOL_PIN)
  cls.seals={fy:get(ROOT,H/f'reconstructed-pilot/BRITANNIA_{fy}/consumer_v3_local_seal.json',pin) for fy,(pin,_) in m.SEALS.items()}
 def test_existing_extract_comparisons_remain_partial(self):
  n=m.evaluate_nestle(self.layout,self.pool);b=m.evaluate_britannia(self.layout,self.pool,self.seals)
  self.assertEqual(len(n['checks']),2);self.assertTrue(all(c['status']=='PARTIAL_COORDINATE_ARITHMETIC_MATCH' for c in n['checks']))
  self.assertEqual((b['currentSourceTermComparisons'],b['comparativeContinuityComparisons']),(12,9))
  self.assertEqual(len(b['recordIds']),2)
 def test_changed_nestle_comparative_refused(self):
  x=copy.deepcopy(self.layout);d=next(d for d in x['documents'] if d['issuer']=='NESTLE_INDIA' and d['folderYear']=='FY2025-26' and d['kind']=='ANNUAL_REPORT')
  p=next(p for p in d['layouts'] if p['pdfPage']==119 and p['panel']=='full');r=next(r for r in p['rows'] if r['row']==11)
  r['numericCells'][-1][1]='1'
  with self.assertRaisesRegex(ValueError,'Prior/comparative mismatch'):m.evaluate_nestle(x,self.pool)
 def test_swapped_britannia_header_and_bad_row_fail(self):
  x=copy.deepcopy(self.layout);d=next(d for d in x['documents'] if d['issuer']=='BRITANNIA' and d['folderYear']=='FY2025-26' and d['kind']=='ANNUAL_REPORT')
  p=next(p for p in d['layouts'] if p['pdfPage']==132 and p['panel']=='right');r=next(r for r in p['rows'] if r['row']==4)
  r['years'].reverse()
  with self.assertRaisesRegex(ValueError,'column years mismatch'):m.evaluate_britannia(x,self.pool,self.seals)
  r['years'].reverse();next(r for r in p['rows'] if r['row']==16)['labels']=[]
  with self.assertRaisesRegex(ValueError,'Missing/ambiguous label'):m.evaluate_britannia(x,self.pool,self.seals)
 def test_seal_and_pool_mismatch_refused(self):
  s=copy.deepcopy(self.seals);s['FY2025-26']['sources'][0]['values']['pbt']=0
  with self.assertRaisesRegex(ValueError,'Britannia row differs'):m.evaluate_britannia(self.layout,self.pool,s)
  p=copy.deepcopy(self.pool);r=next(x for x in p['observations'] if x['recordId']=='sector.consumer:NESTLE_INDIA:2026-03-31');r['metrics']['revenueGrowth']=0
  with self.assertRaisesRegex(ValueError,'Nestle value mismatch'):m.evaluate_nestle(self.layout,p)
 def test_digest_pin_refused(self):
  with self.assertRaisesRegex(ValueError,'Changed input'):get(ROOT,m.LAYOUT,'0'*64)
if __name__=='__main__':unittest.main()
