import importlib.util,json,pathlib,tempfile,unittest
HERE=pathlib.Path(__file__).resolve().parent
spec=importlib.util.spec_from_file_location('adapter_v02',HERE/'adapters_v02.py');a=importlib.util.module_from_spec(spec);spec.loader.exec_module(a)
class AdapterV02Tests(unittest.TestCase):
 def setUp(self):
  self.tmp=tempfile.TemporaryDirectory();self.addCleanup(self.tmp.cleanup);self.base=pathlib.Path(self.tmp.name);self.root=self.base/'source';self.root.mkdir();self.out=self.base/'output'
  self.config={'requests':[{'issuer':'FIXTURE','quarter':'Q1','as_of_timestamp':'2026-04-30T23:00:00+05:30'}],'feeds':[{'path':'feed.csv'}],**{k:{'path':k+'.json'} for k in a.KINDS}}
  (self.root/'feed.csv').write_bytes(b'a,b\r\n1,2\r\n')
  for k in a.KINDS:(self.root/(k+'.json')).write_text('[]')
 def test_copy_is_exact_and_input_not_changed(self):
  report=a.adapt(self.config,self.root,self.out);self.assertFalse(report['phase1_admission_ready']);self.assertEqual((self.out/'feed.csv').read_bytes(),(self.root/'feed.csv').read_bytes());self.assertEqual(json.loads((self.out/'bundle.json').read_text()),self.config)
 def test_path_escape_rejected_before_write(self):
  self.config['feeds'][0]['path']='../outside';
  with self.assertRaises(ValueError):a.adapt(self.config,self.root,self.out)
  self.assertFalse(self.out.exists())
 def test_output_inside_source_rejected(self):
  with self.assertRaises(ValueError):a.adapt(self.config,self.root,self.root/'out')
 def test_existing_output_rejected(self):
  self.out.mkdir()
  with self.assertRaises(ValueError):a.adapt(self.config,self.root,self.out)
if __name__=='__main__':unittest.main()
