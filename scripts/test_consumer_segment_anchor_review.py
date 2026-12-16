import contextlib,copy,io,json,unittest
from unittest.mock import patch
import consumer_segment_anchor_review as review

class SegmentAnchorReview(unittest.TestCase):
 def run_main(self):
  with contextlib.redirect_stdout(io.StringIO()) as out:review.main()
  return json.loads(out.getvalue())
 def test_only_partial_source_and_identity_checks(self):
  x=self.run_main();self.assertFalse(x['gateCounted']);a,j=x['records']
  self.assertTrue(a['inPriorProposedSample']);self.assertFalse(j['inPriorProposedSample'])
  self.assertTrue(a['ebitdaMargin']['arithmeticMatches']);self.assertTrue(j['ebitdaMargin']['arithmeticMatches'])
  for r in (a,j):
   self.assertFalse(r['independentRecordAuditComplete']);self.assertEqual(r['classificationStatus'],'SOURCE_TEXT_AND_GROUP_SCOPE_REVIEW_REQUIRED')
 def test_tampered_identity_or_metric_is_rejected(self):
  original=review.get
  for target in ('consumer_identity_crosscheck.review.json','consumer_asian_capital_pool.review.json'):
   def forged(root,path,pin):
    x=original(root,path,pin)
    if path.name==target:
     x=copy.deepcopy(x)
     if target.startswith('consumer_identity'):next(r for r in x['records'] if r['issuer']=='AVENUE_SUPERMARTS')['cin']='BAD'
     else:next(r for r in x['observations'] if r['issuer']=='AVENUE_SUPERMARTS')['metrics']['ebitdaMargin']=1
    return x
   with patch.object(review,'get',side_effect=forged):
    with self.assertRaises(ValueError):self.run_main()
if __name__=='__main__':unittest.main()
