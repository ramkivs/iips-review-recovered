import csv
import json
import tempfile
import unittest
from pathlib import Path
from pypdf import PdfReader, PdfWriter
import phase1_compare_mismatched_pdfs as m

class CompareTests(unittest.TestCase):
    def pdf(self,path, marker):
        writer=PdfWriter(); writer.add_blank_page(width=72,height=72); writer.add_metadata({'/Title':marker})
        path.parent.mkdir(parents=True,exist_ok=True)
        with path.open('wb') as f: writer.write(f)

    def test_compare_and_fail_closed(self):
        with tempfile.TemporaryDirectory() as t:
            root=Path(t); repo=root/'repo'; received=root/'receipts'; received.mkdir()
            rows=[]; manifest=[]
            for key,filename in m.CASES.items():
                issuer,quarter,kind=key
                local=repo/m.RAW/issuer/(quarter+'_2026-06-30')/f'{issuer}_{quarter}_{kind}.pdf'
                remote=received/filename
                self.pdf(local,'intake'); self.pdf(remote,'candidate')
                url='https://nsearchives.nseindia.com/corporate/example.pdf'
                rows.append({'issuer':issuer,'quarter':quarter,'document_type':kind,'status':'FETCHED_PDF',
                             'captured_matches_local':False,'captured_file':filename,'candidate_eligible':False,
                             'filing_attachment_link_verified':False,'capture_time_trusted':False,
                             'local_path':str(local.relative_to(repo)), 'local_sha256_actual':m.digest(local),
                             'manifest_sha256_claim':m.digest(local),'captured_sha256':m.digest(remote),
                             'captured_size':remote.stat().st_size,'candidate_url':url})
                manifest.append({'Issuer':issuer,'Period':quarter,'DocType':kind,'SHA256':m.digest(local),'CandidateUrls':url})
            manifest_path=repo/m.RAW/'intake-manifest.csv'
            with manifest_path.open('w',newline='',encoding='utf8') as f:
                w=csv.DictWriter(f,fieldnames=manifest[0]);w.writeheader();w.writerows(manifest)
            (received/'receipts.json').write_text(json.dumps({'rows':rows}))
            result=m.compare(repo,received,root/'report',PdfReader)
            self.assertEqual(len(result['cases']),3)
            self.assertTrue(all(not x['candidate_eligible'] for x in result['cases']))
            self.assertTrue((root/'report/comparison.md').exists())
            with self.assertRaises(FileExistsError): m.compare(repo,received,root/'report',PdfReader)
            rows[0]['captured_sha256']='0'*64
            (received/'receipts.json').write_text(json.dumps({'rows':rows}))
            with self.assertRaises(ValueError): m.compare(repo,received,root/'wrong',PdfReader)
            self.assertFalse((root/'wrong').exists())

    def test_rejects_escape(self):
        with tempfile.TemporaryDirectory() as t:
            with self.assertRaises(ValueError): m.path_under(Path(t),'../elsewhere.pdf')

if __name__=='__main__': unittest.main()
