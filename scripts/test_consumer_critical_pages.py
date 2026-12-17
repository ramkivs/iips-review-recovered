import hashlib,tempfile,unittest
from pathlib import Path
from unittest.mock import patch
import pymupdf
import consumer_critical_pages as critical

class CriticalPages(unittest.TestCase):
 def setUp(self):
  self.tmp=tempfile.TemporaryDirectory();self.root=Path(self.tmp.name).resolve();(self.root/'docs').mkdir()
  self.ref='docs/fixture.pdf';pdf=pymupdf.open();p=pdf.new_page();p.insert_text((50,50),'Sample consolidated principal activity retail');pdf.save(self.root/self.ref);pdf.close()
  self.pin=hashlib.sha256((self.root/self.ref).read_bytes()).hexdigest()
  self.entry={'ref':self.ref,'sha256':self.pin,'pages':[1],'recordIds':['fixture']}
 def tearDown(self):self.tmp.cleanup()
 def test_read_and_partial_failure(self):
  out=critical.extract_one(self.root,self.entry)
  self.assertEqual(out['pageCount'],1);self.assertIn('principal activity',out['extractedPages'][0]['text']);self.assertFalse(out['additionalHitsTruncated'])
  bad={**self.entry,'ref':'docs/missing.pdf'}
  with patch.object(critical,'MANIFEST',[self.entry,bad]):report=critical.collect(self.root)
  self.assertEqual((report['sourceDocumentsExtracted'],len(report['failures'])),(1,1));self.assertFalse(report['gateCounted'])
 def test_tamper_escape_and_page_overflow_rejected(self):
  for entry in [{**self.entry,'sha256':'0'*64},{**self.entry,'ref':'docs/../fixture.pdf'},{**self.entry,'pages':[2]}]:
   with self.assertRaises(ValueError):critical.extract_one(self.root,entry)
  outside=self.root.parent/'not-an-evidence-file.pdf'
  try:
   outside.write_bytes((self.root/self.ref).read_bytes())
   try:(self.root/'docs/link.pdf').symlink_to(outside)
   except OSError:return
   with self.assertRaisesRegex(ValueError,'SOURCE_OUTSIDE_ARCHIVE'):critical.extract_one(self.root,{**self.entry,'ref':'docs/link.pdf'})
  finally:outside.unlink(missing_ok=True)
if __name__=='__main__':unittest.main()
