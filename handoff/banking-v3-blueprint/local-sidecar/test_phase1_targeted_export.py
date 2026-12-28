import json
import sqlite3
import tempfile
import unittest
import zipfile
from pathlib import Path
import phase1_targeted_export as e

class TargetedExportTests(unittest.TestCase):
    def setup_files(self,root):
        store=root/'store'; receipts=store/'phase1-nse-receipts-NEW';receipts.mkdir(parents=True)
        db=store/'db'/'research.db';db.parent.mkdir()
        con=sqlite3.connect(db)
        con.executescript('CREATE TABLE observations(id INTEGER,subject_key TEXT,kind TEXT,event_date TEXT,retrieved_date TEXT,payload_json TEXT,parser_name TEXT,capture_sha256 TEXT,tier TEXT,locator TEXT); CREATE TABLE identity_claims(observation_id INTEGER,claim_kind TEXT,claim_value TEXT,source_capture_sha256 TEXT); CREATE TABLE captures(sha256 TEXT,size_bytes INTEGER,original_name TEXT,captured_at TEXT);')
        h='a'*64
        payload=json.dumps({'ClsPric':'42.50','ISIN':'INE000000000','secret':'PRIVATE','source_url':'https://www.bseindia.com/path?token=SECRET','rows':[{'ISIN':'UNRELATED'}]})
        for i,bank in enumerate((*e.BANKS,'IHCL'),1):
            con.execute('INSERT INTO observations VALUES(?,?,?,?,?,?,?,?,?,?)',(i,bank,'market_close','2026-12-11','2026-12-13',payload,'parse_bhavcopy',h,'unverified','line 1'))
            con.execute('INSERT INTO identity_claims VALUES(?,?,?,?)',(i,'isin','INE000000000',h))
            con.execute('INSERT INTO identity_claims VALUES(?,?,?,?)',(i,'email','private@example.com',h))
        con.execute('INSERT INTO captures VALUES(?,?,?,?)',(h,123,'capture.csv','2026-12-13'));con.commit();con.close()
        rows=[]
        for name in e.PDFS:
            path=receipts/name;path.write_bytes(b'%PDF-1.4\nexample')
            rows.append({'captured_file':name,'status':'FETCHED_PDF','captured_sha256':e.digest(path),'captured_size':path.stat().st_size,'candidate_url':'https://nsearchives.nseindia.com/corporate/x.pdf?token=SECRET','clock_utc_claim':'2026-12-28T00:00:00+00:00'})
        (receipts/'receipts.json').write_text(json.dumps({'rows':rows}))
        return store,receipts

    def test_package_only_four_banks_and_safe_fields(self):
        with tempfile.TemporaryDirectory() as t:
            root=Path(t);store,receipts=self.setup_files(root);output=root/'result.zip'
            e.run(store,receipts,output)
            with zipfile.ZipFile(output) as z:
                self.assertEqual(set(z.namelist()),{'targeted-evidence.json',*('pdfs/'+x for x in e.PDFS)})
                content=z.read('targeted-evidence.json').decode()
                self.assertNotIn('PRIVATE',content);self.assertNotIn('SECRET',content);self.assertNotIn('IHCL',content);self.assertNotIn('private@example.com',content)
                report=json.loads(content)
                self.assertEqual(len(report['database']['close_observations']),4)
                self.assertEqual(len(report['database']['identity_claims']),4)
                self.assertEqual(report['database']['close_observations'][0]['payload_allowlisted']['ClsPric'],'42.50')
            with self.assertRaises(ValueError): e.run(store,receipts,output)
            with self.assertRaises(ValueError): e.run(store,receipts,store/'bad.zip')

    def test_hash_mismatch_fails_before_archive(self):
        with tempfile.TemporaryDirectory() as t:
            root=Path(t);store,receipts=self.setup_files(root)
            (receipts/e.PDFS[0]).write_bytes(b'%PDF-1.4 modified')
            with self.assertRaises(ValueError): e.run(store,receipts,root/'out.zip')
            self.assertFalse((root/'out.zip').exists())

if __name__=='__main__': unittest.main()
