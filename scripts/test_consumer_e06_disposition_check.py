import copy,hashlib,json,subprocess,sys,tempfile,unittest
from pathlib import Path
from unittest.mock import patch
from consumer_e06_disposition_check import H,inspect
from consumer_freeze_e06 import run
class DispositionTests(unittest.TestCase):
 @classmethod
 def setUpClass(cls):cls.report=inspect()
 def test_population_and_no_asof_fabrication(self):
  r=self.report;self.assertEqual(len(r['records']),14);self.assertEqual(sum(x['sampled'] for x in r['records']),3)
  self.assertTrue(all(x['timing']['candidateObservationAsOf']=='2026-12-04' and x['timing']['recordSpecificObservationAsOf'] is None for x in r['records']))
  self.assertTrue(all(len(x['metrics'])==7 for x in r['records']))
  self.assertFalse(r['frozen']);self.assertFalse(r['policy']['approvalRequired'])
 def test_scope_and_precision_are_preserved(self):
  r=self.report['records'];j=next(x for x in r if ':JUBILANT_FOODWORKS:' in x['recordId']);h=next(x for x in r if x['recordId']=='sector.consumer:HINDUSTAN_UNILEVER:2026-03-31')
  self.assertIn('discontinued',j['qualifications'][0]);self.assertIn('printed',h['qualifications'][0])
 def test_na_is_not_fabricated(self):
  self.assertEqual(self.report['genuineNA']['verifiedCount'],0)
  self.assertTrue(all(m['status']!='NOT_APPLICABLE' for r in self.report['records'] for m in r['metrics'].values()))
 def test_incomplete_file_fails_with_exact_path(self):
  with tempfile.TemporaryDirectory() as t:
   with self.assertRaises(FileNotFoundError) as cm:inspect(Path(t))
   self.assertIn('consumer-e06-closure-check.json',str(cm.exception))
 def test_tampered_locked_file_fails(self):
  with tempfile.TemporaryDirectory() as t:
   p=Path(t)/'consumer-e06-closure-check.json';p.write_text('{}')
   with self.assertRaisesRegex(ValueError,'SHA-256 mismatch'):inspect(Path(t))
 def test_guard_cannot_write_even_if_inspection_claims_ready(self):
  report=copy.deepcopy(self.report);report['blockers']=[];report['status']='READY'
  with patch('consumer_freeze_e06.inspect',return_value=report),patch.object(sys,'argv',['consumer_freeze_e06.py','--write']),patch('builtins.print'):
   self.assertEqual(run(),1)
 def test_actual_write_attempt_never_touches_shared_state(self):
  repo=H.parent.parent;state=repo/'docs/integration/artifacts/w11-de-2026-12-04/verification-state.json';before=hashlib.sha256(state.read_bytes()).hexdigest()
  result=subprocess.run([sys.executable,'-B',str(repo/'scripts/consumer_freeze_e06.py'),'--write'],capture_output=True,text=True)
  self.assertEqual(result.returncode,1);self.assertFalse(json.loads(result.stdout)['frozen']);self.assertEqual(before,hashlib.sha256(state.read_bytes()).hexdigest())
if __name__=='__main__':unittest.main()
