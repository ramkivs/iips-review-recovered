import importlib.util,pathlib,unittest
HERE=pathlib.Path(__file__).resolve().parent
spec=importlib.util.spec_from_file_location('archive_check',HERE/'phase1_archive_manifest_check.py');m=importlib.util.module_from_spec(spec);spec.loader.exec_module(m)
RUN=HERE.parents[2]/'handoff/banking-v3-blueprint/phase1-closeout-runs/20261229T105028Z-refresh'
class ArchiveTests(unittest.TestCase):
 def setUp(self):
  self.manifest=m.rows((RUN/'local_fetch_manifest.csv').read_bytes());self.receipt=m.rows((RUN/'phase1_manifest_check_14_of_14.csv').read_bytes())
 def test_all_14_join(self):m.verify(self.manifest,self.receipt)
 def test_failed_check_rejected(self):
  self.receipt[0]['size_match']='False'
  with self.assertRaises(ValueError):m.verify(self.manifest,self.receipt)
 def test_duplicate_rejected(self):
  self.receipt[-1]=self.receipt[0]
  with self.assertRaises(ValueError):m.verify(self.manifest,self.receipt)
 def test_missing_expected_size_rejected(self):
  self.manifest[-1]['expected_size_bytes']=''
  with self.assertRaises(ValueError):m.verify(self.manifest,self.receipt)
if __name__=='__main__':unittest.main()
