import contextlib,io,json,unittest
from unittest.mock import patch
import consumer_archived_sample_recheck as m
class ArchivedSourceTests(unittest.TestCase):
 def test_real_pdfs_and_sample(self):
  out=io.StringIO()
  with contextlib.redirect_stdout(out):m.main()
  r=json.loads(out.getvalue());self.assertEqual(r['verifiedPdfCount'],30);self.assertEqual(len(r['sampleMetrics']),9)
  self.assertEqual(sum(x['status']=='PDF_ROW_ARITHMETIC_MATCH' for x in r['sampleMetrics']),8)
  self.assertEqual(r['independentRecordAuditsCompleted'],0);self.assertFalse(r['frozen'])
 def test_changed_source_refused(self):
  with patch.object(m,'read_git',return_value=b'not the pdf'):
   with self.assertRaisesRegex(ValueError,'Source hash mismatch'):m.main()
if __name__=='__main__':unittest.main()
