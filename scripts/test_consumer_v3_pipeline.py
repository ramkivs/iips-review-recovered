import json
from pathlib import Path
import tempfile
from types import SimpleNamespace
import unittest

import consumer_v3_pipeline as c
from test_consumer_v3_extract import statement


class PipelineTests(unittest.TestCase):
    def test_replay(self):
        p = json.loads((Path(__file__).resolve().parents[1]/'pilot/HINDUSTAN_UNILEVER_FY2024-25/consumer_v3_pilot_review.json').read_text(encoding='utf8'))
        series = {}
        for fy, h in p['marginHistory'].items():
            fields = {k:v['value'] for k,v in h['inputs'].items() if v['status']!='CONFIRMED_FROM_PDF'}
            item = dict(fiscalYear=fy,periodEnd=h['periodEnd'],pdfPage=h['pdfPage'],sha256=h['sourceSha256'],values=fields)
            series[c.end_year(fy)] = c.reconcile(item,p,[])
        metrics=c.calculate(series,2025)
        for key in c.METRICS:
            self.assertEqual(metrics[key],p['reviewCalculations'][key])
        self.assertEqual(c.check_market(p)['indicativePE'],51.835968)
        del series[2024]
        incomplete=c.calculate(series,2025)
        self.assertIsNone(incomplete['marginResilience'])
        self.assertIsNone(incomplete['revenueGrowth'])

    def test_register_to_review(self):
        with tempfile.TemporaryDirectory() as tmp:
            root=Path(tmp)
            fy='FY2024-25'
            issuer='MARICO'
            data=statement()
            doc=root/issuer/fy/'ANNUAL_REPORT'/'m.pdf'
            doc.parent.mkdir(parents=True)
            doc.write_bytes(data)
            entry=dict(fiscalYear=fy,docType='ANNUAL_REPORT',periodStart='2024-04-01',periodEnd='2025-03-31',
                       sha256=c.sha(data),bytes=len(data),isPdf=True,externalRef='external:'+doc.relative_to(root).as_posix())
            reg=dict(issuerFolder=issuer,refusals=[],documents=[entry],counts=dict(documentsRegistered=1,documentsRefused=0,totalBytes=len(data)))
            reg['registerDigest']=c.sha(json.dumps(reg,separators=(',',':')).encode())
            (root/'marico.json').write_text(json.dumps(reg))
            args=SimpleNamespace(archive=root,register_dir=root,pilot_dir=root/'pilot',fy=[fy])
            c.pipeline(issuer,args)
            path=next(args.pilot_dir.glob('*/*.json'))
            result=json.loads(path.read_bytes())
            self.assertFalse(result['gateCounted'])
            self.assertEqual(set(result['admittedMetrics'].values()),{None})
            self.assertEqual(result['pnlHistory'][0]['pdfPage'],1)
            self.assertNotIn(tmp,path.read_text())
            c.pipeline(issuer,args)
            path.write_bytes(b'preserve')
            with self.assertRaises(ValueError): c.pipeline(issuer,args)
            self.assertEqual(path.read_bytes(),b'preserve')
            doc.write_bytes(data+b'!')
            with self.assertRaisesRegex(ValueError,'original bytes'): c.pipeline(issuer,args)
