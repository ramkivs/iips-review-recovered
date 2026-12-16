import contextlib,io,json,unittest
from unittest.mock import patch
import consumer_corrected_sample_pdf_audit as m
class CorrectedSamplePdfTest(unittest.TestCase):
 def test_actual_pdf_rows_and_sample_coverage(self):
  out=io.StringIO()
  with contextlib.redirect_stdout(out):m.main()
  r=json.loads(out.getvalue());self.assertEqual(r['sampleRecords'],4);self.assertEqual(r['sampleMetricValues'],13)
  self.assertEqual(r['pdfArithmeticMatches'],10);self.assertEqual(r['conditionalArithmeticMatches'],3)
  self.assertEqual(r['outstandingMetricChecks'],[]);self.assertEqual(r['independentRecordsAudited'],0);self.assertFalse(r['frozen'])
 def test_refuses_changed_candidate(self):
  with patch.object(m.hashlib,'sha256') as sha:
   sha.return_value.hexdigest.return_value='wrong'
   with self.assertRaisesRegex(ValueError,'Pinned file changed'):m.main()
 def test_missing_or_ambiguous_source_rows_refused(self):
  with self.assertRaisesRegex(ValueError,'Missing/ambiguous row'):m.row('Revenue from operations 1 2 Revenue from operations 3 4','Revenue from operations')
if __name__=='__main__':unittest.main()
