import copy,hashlib,json,tempfile,unittest
from pathlib import Path
from unittest.mock import patch
from consumer_lookback_sample_audit import H,I,P,pinned,pdf
from consumer_e06_proxy_timing import build
import consumer_freeze_e06 as writer
class TimingTest(unittest.TestCase):
 @classmethod
 def setUpClass(cls):
  cls.c=pinned(H/'lookback-working-candidate/consumer_lookback_candidate.json',P);cls.i=pinned(H/'consumer-source-inventory.json',I);cls.result=build(cls.c,cls.i)
 def test_14_and_three_eleven(self):
  self.assertEqual(self.result['count'],14);self.assertEqual(self.result['tiers'],{'PAGE1_EXCHANGE_LETTER':3,'IN_PDF_BOARD_AUDIT_SIGNING_DATE':11})
  self.assertTrue(all(r['date']<='2026-12-04' for r in self.result['records']))
  self.assertEqual(next(r for r in self.result['records'] if r['recordId']=='sector.consumer:HINDUSTAN_UNILEVER:2025-03-31')['date'],'2025-04-24')
 def test_evidence_missing_fails(self):
  def bad(inv,prefix,page):
   text,ref=pdf(inv,prefix,page);return ('missing date' if 'BRITANNIA/FY2025-26' in prefix else text),ref
  with self.assertRaisesRegex(ValueError,'Missing signing evidence'):build(self.c,self.i,bad)
 def test_cutoff_tamper_fails(self):
  c=copy.deepcopy(self.c);c['observationAsOf']='2025-01-01'
  with self.assertRaises(ValueError):build(c,self.i)
 def test_pdf_tamper_fails(self):
  with self.assertRaisesRegex(ValueError,'PDF bytes mismatch'):writer.verify_pdf_sources([{'ref':'docs/BRITANNIA/FY2025-26/ANNUAL_REPORT/'+next(r['ref'].split('/')[-1] for r in self.i['records'] if r['ref'].startswith('docs/BRITANNIA/FY2025-26/ANNUAL_REPORT/') and r['ref'].endswith('.pdf')),'sha256':'0'*64,'bytes':1}])
class WriteTest(unittest.TestCase):
 def test_preserves_hospitality_and_refuses_overwrite(self):
  with tempfile.TemporaryDirectory() as d:
   state=Path(d)/'state.json';data=Path(d)/'frozen.json';old={'e06Entry':{'engineId':'sector.hospitality','datasetDigest':'hospitality'},'observations':[{'engineId':'sector.consumer','datasetDigest':''},{'engineId':'sector.hospitality','datasetDigest':'hospitality'}]};state.write_text(json.dumps(old))
   raw=json.dumps({'candidateDigest':'c'}).encode();digest=hashlib.sha256(raw).hexdigest();projection={'engineId':'sector.consumer','datasetDigest':digest}
   with patch.object(writer,'STATE',state),patch.object(writer,'DATA',data),patch.object(writer,'R',Path(d)),patch.object(writer,'H',Path(d)):
    writer.write(raw,digest,projection);new=json.loads(state.read_text());self.assertEqual(new['e06Entry'],old['e06Entry']);self.assertEqual(new['observations'][1],old['observations'][1]);self.assertEqual(data.read_bytes(),raw)
    with self.assertRaises(ValueError):writer.write(raw,digest,projection)
 def test_occupied_dataset_does_not_modify_state(self):
  with tempfile.TemporaryDirectory() as d:
   state=Path(d)/'state.json';data=Path(d)/'frozen.json';state.write_text(json.dumps({'e06Entry':{'engineId':'sector.hospitality'},'observations':[{'engineId':'sector.consumer','datasetDigest':''}]}));data.write_text('do not overwrite');old=state.read_bytes()
   with patch.object(writer,'STATE',state),patch.object(writer,'DATA',data),patch.object(writer,'R',Path(d)),patch.object(writer,'H',Path(d)):
    with self.assertRaises(FileExistsError):writer.write(b'{}','x',{})
   self.assertEqual(state.read_bytes(),old);self.assertEqual(data.read_text(),'do not overwrite')
if __name__=='__main__':unittest.main()
