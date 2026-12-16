import copy,tempfile,unittest
from pathlib import Path
from unittest.mock import patch
from consumer_e06_admission_determination import evaluate
class DeterminationTests(unittest.TestCase):
 @classmethod
 def setUpClass(cls):cls.report=evaluate()
 def test_decision_applied_without_losing_limits(self):
  r=self.report;self.assertEqual(r['determinationId'],'CONSUMER-E06-ADM-2026-12-16');self.assertEqual(len(r['records']),14)
  self.assertEqual(r['decisions']['genuineRecordNa'],'WAIVED_ZERO_NO_MISSING_FIELD_RELABELED');self.assertFalse(r['frozen']);self.assertEqual(r['gateStatus'],'NOT_ENTERED')
  self.assertEqual({b['code'] for b in r['remainingChecks']},{'SOURCE_DISSEMINATION_NOT_VERIFIED','CONSUMER_FREEZE_WRITER_NOT_IMPLEMENTED'})
 def test_no_missing_value_relabelled(self):
  for r in self.report['records']:
   self.assertTrue(all(x['status']!='NOT_APPLICABLE' for x in r['metrics'].values()))
 def test_missing_and_wrong_determination_fail(self):
  with tempfile.TemporaryDirectory() as t:
   root=Path(t)
   with self.assertRaises(FileNotFoundError):evaluate(root)
   (root/'CONSUMER-E06-ADM-2026-12-16.md').write_text('altered')
   with self.assertRaisesRegex(ValueError,'pin mismatch'):evaluate(root)
 def test_metric_baseline_cannot_be_silently_changed(self):
  from consumer_e06_disposition_check import inspect
  facts=copy.deepcopy(inspect());facts['lockedEvidence']['individualRawTerms']='49/248'
  with patch('consumer_e06_admission_determination.inspect',return_value=facts):
   with self.assertRaisesRegex(ValueError,'baseline changed'):evaluate()
if __name__=='__main__':unittest.main()
