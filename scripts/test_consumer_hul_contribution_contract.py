import contextlib,copy,io,json,unittest
from decimal import Decimal as D
from unittest.mock import patch
import consumer_hul_contribution_contract as m
class HULContract(unittest.TestCase):
 def run_main(self):
  with contextlib.redirect_stdout(io.StringIO()) as buf:m.main()
  return json.loads(buf.getvalue())
 def test_reported_pair_and_disclosed_basis(self):
  x=self.run_main();self.assertEqual(x['reportedPairArithmetic'],'20');self.assertEqual(x['scopeAndPrecisionDetermination'],'REVIEW_REQUIRED')
  self.assertEqual(x['continuingStatementRevenueINRCrore']['fy2026'],'64468');self.assertFalse(x['gateCounted'])
  b=x['conditionalNearestWholeRoundingSensitivity'];self.assertLess(D(b['examples'][0]['contributionPct']),30);self.assertGreater(D(b['examples'][1]['contributionPct']),30)
  self.assertGreater(D(b['supremumContributionPct']),30);self.assertFalse(b['boundsAttained']);self.assertFalse(x['independentRecordAuditPassed'])
 def test_refuses_zero_or_negative_denominator_and_missing_source_context(self):
  for g in (D(0),D(-1)):
   with self.assertRaises(ValueError):m.diagnostic(g,D(4))
  original=m.get
  def altered(root,path,pin):
   x=original(root,path,pin)
   if path==m.REVIEW:
    x=copy.deepcopy(x)
    d=next(d for d in x['documents'] if d['ref'].endswith('OutcomeofBoardMeeting30042026signed.pdf'))
    p=next(p for p in d['extractedPages'] if p['pdfPage']==47);p['text']=p['text'].replace('4% UVG','6% UVG')
   return x
  with patch.object(m,'get',side_effect=altered):
   with self.assertRaisesRegex(ValueError,'paired values'):self.run_main()
if __name__=='__main__':unittest.main()
