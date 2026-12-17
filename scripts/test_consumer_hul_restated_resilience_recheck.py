import copy,json,subprocess,sys,unittest
import consumer_hul_restated_resilience_recheck as m
from consumer_record_audit_filing_check import ROOT,H,REVIEW,REVIEW_PIN,POOL_PIN,get

class HulRestated(unittest.TestCase):
 @classmethod
 def setUpClass(cls):
  cls.review=get(ROOT,REVIEW,REVIEW_PIN);cls.pool=get(ROOT,H/'reviews/consumer_asian_capital_pool.review.json',POOL_PIN)
  cls.old=json.loads(subprocess.run([sys.executable,'-B',str(ROOT/'scripts/consumer_hul_resilience_scope_check.py')],cwd=ROOT,capture_output=True,text=True,check=True).stdout)
 def page24(self,r):
  d=next(d for d in r['documents'] if d['ref']==m.REF24)
  return next(p for p in d['extractedPages'] if p['pdfPage']==179)
 def test_restated_series_and_no_approval(self):
  r=m.evaluate(self.review,self.pool,self.old)
  self.assertEqual(r['periods'][0]['terms'],{'revenue':'60580','pbt':'13344','finance':'114','da':'1137'})
  self.assertEqual(r['periods'][0]['basis'],'FY24_RECLASSIFIED_COMPARATIVE')
  self.assertTrue(r['reclassifiedResilience'].startswith('0.9749557776'))
  self.assertIn('reclassified the comparative information for discontinued operation on the same basis',r['sourceNote'])
  self.assertFalse(r['gateCounted']);self.assertFalse(r['independentRecordAuditComplete'])
 def test_missing_reclassification_note_refused(self):
  x=copy.deepcopy(self.review);page=self.page24(x)
  for w in page['words']:
   if w[4].lower()=='reclassified' and w[0]>page['width']/2 and 275<=w[1]<=315:w[4]='unknown'
  with self.assertRaisesRegex(ValueError,'Reclassification note missing'):m.evaluate(x,self.pool,self.old)
 def test_changed_comparative_refused(self):
  x=copy.deepcopy(self.review);d=next(d for d in x['documents'] if d['ref']==m.REF25);p=next(p for p in d['extractedPages'] if p['pdfPage']==370)
  p['text']=p['text'].replace('63,121          61,896','63,121          61,895')
  with self.assertRaisesRegex(ValueError,'FY24 comparative mismatch'):m.evaluate(x,self.pool,self.old)
 def test_candidate_mismatch_refused(self):
  p=copy.deepcopy(self.pool);next(r for r in p['observations'] if r['recordId']=='sector.consumer:HINDUSTAN_UNILEVER:2025-03-31')['metrics']['marginResilience']=.5
  with self.assertRaisesRegex(ValueError,'Candidate mismatch'):m.evaluate(self.review,p,self.old)
if __name__=='__main__':unittest.main()
