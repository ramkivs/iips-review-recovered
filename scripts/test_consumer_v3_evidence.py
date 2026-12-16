import json
import os
import tempfile
import unittest
from pathlib import Path
from types import SimpleNamespace
from unittest.mock import patch

import consumer_v3_evidence as e


class EvidenceTest(unittest.TestCase):
    def test_scan(self):
        with tempfile.TemporaryDirectory() as tmp, patch.dict(os.environ,IIPS_EVIDENCE_ARCHIVE_DIR=tmp):
            root=Path(tmp)
            fy='FY2024-25'
            docs=[]
            refs=[]
            for kind in e.KINDS:
                path=root/'HUL'/fy/kind/'r.pdf'
                path.parent.mkdir(parents=True)
                with e.pymupdf.open() as pdf:
                    page=pdf.new_page()
                    page.insert_text((12,30),'FY25 Consolidated sales 5% volume growth 3%')
                    page.insert_text((12,70),'Long-term borrowings: nil')
                    pdf.new_page()
                    pdf.save(path)
                data=path.read_bytes()
                docs.append(dict(fiscalYear=fy,periodEnd='2025-03-31',docType=kind,bytes=len(data),sha256=e.sha(data),
                                 isPdf=True,externalRef='external:'+path.relative_to(root).as_posix()))
                refs.append(dict(fiscalYear=fy,documentKind=kind,byteLength=len(data),sha256=e.sha(data),fileName='r.pdf',pageCount=2))
            reg=dict(issuerFolder='HUL',refusals=[],documents=docs)
            reg['registerDigest']=e.sha(json.dumps(reg,separators=(',',':')).encode())
            (root/'hul.json').write_text(json.dumps(reg))
            src=root/'review5.json'
            src.write_text(json.dumps(dict(issuer='HUL',scope='CONSOLIDATED',engineVersion='3.0.0',registerDigest=reg['registerDigest'],
                                           rawFinancialInputsByFiscalYear={fy:{}},archiveDocuments=refs)))
            args=SimpleNamespace(issuer='HUL',fy=fy,input=src,register_dir=root,market=None)
            path.write_bytes(data+b'bad')
            with self.assertRaises(ValueError): e.run(args)
            path.write_bytes(data)
            e.run(args)
            result=(root/'consumer_v3_evidence.review6.json').read_text()
            self.assertNotIn('Long-term borrowings',result)
            self.assertNotIn(tmp,result)
            annual=json.loads(result)['documents']['ANNUAL_REPORT']
            self.assertEqual(annual['noTextPages'],[2])
            self.assertEqual(annual['leads'][0]['sameRowPercentTokens'],['5%','3%'])
            self.assertIn('NIL_LANGUAGE',annual['leads'][1]['terms'])
            with self.assertRaises(ValueError): e.run(args)

    def test_price_screen(self):
        with tempfile.TemporaryDirectory() as tmp:
            path=Path(tmp)/'prices.json'
            p=dict(securityId='EQ',value=100,currency='INR',asOf='2025-06-02',kind='CLOSE',source='DATASET_EOD',sourceRef='example',adjustment=None)
            m=dict(issuer='HUL',securityId='EQ',filedAt='2025-05-29',assessmentAsOf='2025-06-03',prices=[p],corporateActions=[])
            raw=dict(SHARES_OUTSTANDING=dict(value=10000000,unit='COUNT'),NET_PROFIT_ATTRIBUTABLE_TO_OWNERS=dict(value=10,unit='INR_CRORES'))
            def screen():
                path.write_text(json.dumps(m))
                return e.market_review(path,'HUL',e.date(2025,3,31),raw)
            self.assertEqual(screen()['indicativePE'],10)
            m['corporateActions']=[{}]
            self.assertNotIn('indicativePE',screen())
            m['corporateActions']=[]
            p['asOf']='2025-05-28'
            self.assertNotIn('indicativePE',screen())
            p['asOf']='2025-06-02'
            p['source']='OTHER'
            self.assertNotIn('indicativePE',screen())
