import contextlib,copy,io,json,unittest
from unittest.mock import patch
import consumer_critical_source_review as r

class CriticalReview(unittest.TestCase):
 def run_main(self):
  with contextlib.redirect_stdout(io.StringIO()) as out:r.main()
  return json.loads(out.getvalue())
 def test_actual_extracted_sources(self):
  x=self.run_main();self.assertFalse(x['gateCounted']);self.assertFalse(x['independentRecordAuditPassed'])
  self.assertEqual(x['hul']['profitINRCrore'],'10649');self.assertIn('10,630',x['hul']['annualTotalComprehensiveP371'])
  self.assertEqual(x['jubilant']['page79RestaurantTokenCount'],1);self.assertFalse(x['jubilant']['page79PrincipalOrActivityWordPresent'])
  self.assertIn('Holding Company',x['avenue']['holdingCompanyActivity'])
  self.assertIn("the Group's position as a leader for Domino’s",x['jubilant']['groupActivityP106'])
  self.assertIn('94.06%',x['jubilant']['groupSubsidiaryP106'])
 def test_missing_group_activity_fails_closed(self):
  original=r.get
  def altered(root,path,pin):
   x=copy.deepcopy(original(root,path,pin))
   p=next(p for d in x['documents'] if 'JUBILANT_FOODWORKS' in d['ref'] for p in d['extractedPages'] if p['pdfPage']==106)
   for w in p['words']:
    if w[4]=='Domino’s':w[4]='Changed'
   return x
  with patch.object(r,'get',side_effect=altered):
   with self.assertRaisesRegex(ValueError,'group-level Domino'):self.run_main()
 def test_changed_pinned_source_and_altered_owner_profit_fail_closed(self):
  original=r.get
  def altered(root,path,pin):
   x=copy.deepcopy(original(root,path,pin));page=next(p for d in x['documents'] if d['ref'].endswith('hul-mq25-results.pdf') for p in d['extractedPages'] if p['pdfPage']==16)
   page['text']=page['text'].replace('10,649','11,649');return x
  with patch.object(r,'get',side_effect=altered):
   with self.assertRaisesRegex(ValueError,'owner'):self.run_main()
  with patch.object(r,'PIN','0'*64):
   with self.assertRaises(ValueError):self.run_main()
if __name__=='__main__':unittest.main()
