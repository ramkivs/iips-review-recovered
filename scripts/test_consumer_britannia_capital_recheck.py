import copy,unittest
import consumer_britannia_capital_recheck as m
from consumer_record_audit_filing_check import ROOT,H,POOL_PIN,get

class BritanniaCapital(unittest.TestCase):
 @classmethod
 def setUpClass(cls):
  cls.pool=get(ROOT,H/'reviews/consumer_asian_capital_pool.review.json',POOL_PIN)
  source=get(ROOT,m.pnl.SOURCE,m.pnl.SOURCE_PIN);layout=get(ROOT,m.pnl.earlier.LAYOUT,m.pnl.earlier.LAYOUT_PIN)
  seals={fy:get(ROOT,H/f'reconstructed-pilot/BRITANNIA_{fy}/consumer_v3_local_seal.json',pin) for fy,(pin,_) in m.pnl.earlier.SEALS.items()}
  cls.pnl=m.pnl.evaluate(source,layout,cls.pool,seals)
  cls.supplements={fy:get(ROOT,H/f'reconstructed-pilot/BRITANNIA_{fy}/consumer_v3_capital_supplement.json',pin) for fy,pin in m.SUPPLEMENT_PINS.items()}
 def test_four_conditional_comparisons(self):
  r=m.evaluate(self.pool,self.pnl,self.supplements);self.assertEqual(r['metricComparisons'],4)
  self.assertEqual(r['independentRecordsAudited'],0);self.assertFalse(r['gateCounted']);self.assertIsNone(r['auditAgreementPercent'])
  self.assertTrue(all(c['status']=='CONDITIONAL_SUPPLEMENT_ARITHMETIC_MATCH' for o in r['records'] for c in o['checks']))
 def test_changed_note_value_refused(self):
  s=copy.deepcopy(self.supplements);note=s['FY2025-26']['borrowingsNote'];next(r for r in note['rows'] if r['row']==17)['cells'][0][1]='99'
  with self.assertRaisesRegex(ValueError,'Borrowing decomposition mismatch'):m.evaluate(self.pool,self.pnl,s)
 def test_changed_supplement_binding_or_metric_refused(self):
  s=copy.deepcopy(self.supplements);s['FY2024-25']['baseSeal']='0'*64
  with self.assertRaisesRegex(ValueError,'Supplement binding mismatch'):m.evaluate(self.pool,self.pnl,s)
  p=copy.deepcopy(self.pool);next(r for r in p['observations'] if r['recordId']=='sector.consumer:BRITANNIA:2025-03-31')['metrics']['roic']=1
  with self.assertRaisesRegex(ValueError,'Capital metric mismatch'):m.evaluate(p,self.pnl,self.supplements)
 def test_wrong_supplement_pin_refused(self):
  with self.assertRaisesRegex(ValueError,'Changed input'):get(ROOT,H/'reconstructed-pilot/BRITANNIA_FY2024-25/consumer_v3_capital_supplement.json','0'*64)
if __name__=='__main__':unittest.main()
