import importlib.util
import hashlib
import io
from unittest.mock import patch
import tempfile
import shutil
import subprocess
import unittest
from pathlib import Path

spec=importlib.util.spec_from_file_location('push_banking',Path(__file__).with_name('push_banking_phase1_folders.py'))
m=importlib.util.module_from_spec(spec);spec.loader.exec_module(m)

class PushBankingTests(unittest.TestCase):
 def test_copy_all_nested_exact_bytes_and_hashes(self):
  with tempfile.TemporaryDirectory() as t:
   root=Path(t);a=root/'a';b=root/'b';dest=root/'dest';a.mkdir();b.mkdir()
   (a/'one.csv').write_bytes(b'header\r\nabc\r\n');(a/'nested').mkdir();(a/'nested'/'binary.pdf').write_bytes(b'\x00\xff\x01');(b/'two.json').write_bytes(b'{"ok":true}\n')
   rows=m.snapshot({'missing/run':a,'reconcile_out/run':b},dest,{('missing/run','one.csv'):13})
   self.assertEqual(len(rows),3);self.assertEqual((dest/'missing/run/nested/binary.pdf').read_bytes(),b'\x00\xff\x01')
   self.assertEqual({x['path'] for x in rows},{'missing/run/one.csv','missing/run/nested/binary.pdf','reconcile_out/run/two.json'})
   self.assertTrue(all(len(x['sha256'])==64 for x in rows))
 def test_expected_size_fail_closed(self):
  with tempfile.TemporaryDirectory() as t:
   a=Path(t)/'a';a.mkdir();(a/'file').write_bytes(b'123')
   with self.assertRaises(ValueError):m.snapshot({'x':a},Path(t)/'dest',{('x','file'):4})
 def test_credential_file_fails_without_skipping(self):
  with tempfile.TemporaryDirectory() as t:
   a=Path(t)/'a';a.mkdir();(a/'.env').write_text('secret')
   with self.assertRaises(ValueError):m.scan(a)
 def test_blob_filter_mismatch_fails_closed(self):
  class FakeProc:
   def __init__(self, data): self.stdout=io.BytesIO(data)
   def wait(self): return 0
  with patch.object(m.subprocess,'Popen',return_value=FakeProc(b'changed')):
   with self.assertRaises(ValueError):m.verify_git_blob(Path('.'),'x',hashlib.sha256(b'original').hexdigest())
  with patch.object(m.subprocess,'Popen',return_value=FakeProc(b'original')):
   m.verify_git_blob(Path('.'),'x',hashlib.sha256(b'original').hexdigest(),'HEAD:')
 def test_real_git_detects_transformed_staged_bytes(self):
  if not shutil.which('git'): self.skipTest('git unavailable')
  with tempfile.TemporaryDirectory() as t:
   repo=Path(t);subprocess.run(['git','init','-q','--initial-branch='+m.BRANCH,str(repo)],check=True)
   (repo/'.gitattributes').write_text('*.csv text eol=lf\n',encoding='utf-8')
   (repo/'row.csv').write_bytes(b'a,b\r\n1,2\r\n')
   subprocess.run(['git','-C',str(repo),'add','--','.gitattributes','row.csv'],check=True,stdout=subprocess.PIPE,stderr=subprocess.PIPE)
   with self.assertRaises(ValueError):m.verify_git_blob(repo,'row.csv',m.sha_file(repo/'row.csv'))
 def test_windows_extended_paths(self):
  self.assertEqual(m.windows_extended_string(r'C:\dir\file.csv'),r'\\?\C:\dir\file.csv')
  self.assertEqual(m.windows_extended_string(r'\\server\share\file.csv'),r'\\?\UNC\server\share\file.csv')
  self.assertEqual(m.windows_extended_string(r'\\?\C:\dir\file.csv'),r'\\?\C:\dir\file.csv')
 def test_long_nested_path_and_crlf_preserved_through_git(self):
  if not shutil.which('git'): self.skipTest('git unavailable')
  with tempfile.TemporaryDirectory() as t:
   base=Path(t);repo=base/'repo';src=base/'src';repo.mkdir();src.mkdir()
   subprocess.run(['git','init','-q','--initial-branch='+m.BRANCH,str(repo)],check=True)
   subprocess.run(['git','-C',str(repo),'config','core.autocrlf','true'],check=True)
   nested=src/('a'*100)/('b'*100);nested.mkdir(parents=True);(nested/'test.csv').write_bytes(b'a,b\r\n1,2\r\n')
   dest=repo/'evidence'/'snapshot';dest.mkdir(parents=True)
   (dest/'.gitattributes').write_text(m.BYTE_ATTRIBUTES,encoding='utf-8',newline='\n')
   entries=m.snapshot({'run':src},dest,{})
   subprocess.run(['git','-C',str(repo),'add','-f','--','evidence/snapshot'],check=True,stderr=subprocess.PIPE)
   for x in entries:m.verify_git_blob(repo,'evidence/snapshot/'+x['path'],x['sha256'])
   subprocess.run(['git','-C',str(repo),'-c','user.name=Test','-c','user.email=test@example.invalid','commit','-q','-m','fixture','--','evidence/snapshot'],check=True,stderr=subprocess.PIPE)
   for x in entries:m.verify_git_blob(repo,'evidence/snapshot/'+x['path'],x['sha256'],'HEAD:')
 def test_cleanup_error_after_push_is_nonfatal(self):
  with patch.object(m.shutil,'rmtree',side_effect=PermissionError('denied')), patch('sys.stderr',new_callable=io.StringIO) as err:
   m.cleanup_after_push(Path('temporary'))
   self.assertIn('push succeeded',err.getvalue())
   self.assertNotIn('no successful push',err.getvalue())
 def test_symlink_fails_closed(self):
  with tempfile.TemporaryDirectory() as t:
   a=Path(t)/'a';a.mkdir();(a/'one').write_text('x')
   try:(a/'link').symlink_to(a/'one')
   except OSError:self.skipTest('symlinks not available')
   with self.assertRaises(ValueError):m.scan(a)

if __name__=='__main__':unittest.main()
