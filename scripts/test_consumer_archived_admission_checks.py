import contextlib,io,json,unittest
from unittest.mock import patch
import consumer_archived_admission_checks as m
class OriginalPdfEvidenceTests(unittest.TestCase):
 def test_real_pages_support_both_classes_without_freeze(self):
  out=io.StringIO()
  with contextlib.redirect_stdout(out):m.main()
  result=json.loads(out.getvalue());self.assertEqual([x['segment'] for x in result['classifications']],['retailer','restaurant'])
  self.assertEqual(result['hulFY25Comparative']['fy23PbtComparative'],'13344')
  self.assertEqual(result['daburFY22Comparative']['eligibilityForFinalLookback'],'NOT_DETERMINED');self.assertFalse(result['frozen'])
 def test_missing_issuer_statement_rejected(self):
  with self.assertRaisesRegex(ValueError,'Missing issuer evidence'):m.require('Group runs offices',r'Group is into the business of retail')
 def test_source_hash_tampering_rejected(self):
  with patch.object(m.subprocess,'run') as run:
   run.return_value.stdout=b'not original';
   with self.assertRaisesRegex(ValueError,'Source hash mismatch'):m.open_source('avenue')
if __name__=='__main__':unittest.main()
