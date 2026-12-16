import json
import tempfile
import unittest
from pathlib import Path
from types import SimpleNamespace
import consumer_v3_capital as c


def sample(scope='Consolidated', unit='crores'):
    with c.pymupdf.open() as pdf:
        p = pdf.new_page(width=1200, height=810)
        for dx in (0,600):
            p.insert_text((dx+20,35), f'{scope} Balance Sheet as at 31 March 2025 (INR in {unit})')
            entries = [('Current assets', '', ''), ('Investments','3,200','800'),
                       ('Cash and cash equivalents','6,071','812')] if not dx else [
                       ('Non-current liabilities','',''),('Borrowings','100','200'),('Lease liabilities','900','710'),
                       ('Current liabilities','',''),('Borrowings','80','50'),('Lease liabilities','45','40'),
                       ('Current maturities of long-term debt','-','30')]
            for i,(label,now,prior) in enumerate([('Particulars','2025','2024')]+entries):
                y=60+20*i
                p.insert_text((dx+20,y),label)
                for x,cell in [(460,now),(537,prior)]:
                    if cell:
                        p.insert_text((dx+x-c.pymupdf.get_text_length(cell),y),cell)
        p=pdf.new_page()
        p.insert_text((20,40),f'Notes to the {scope} Financial Statements')
        p.insert_text((20,60),'Equity share capital as at 31 March')
        p.insert_text((420,80),'2025')
        p.insert_text((390,100),'No of shares')
        p.insert_text((20,120),'Outstanding at end of year')
        p.insert_text((390,120),'2,345,678')
        return pdf.tobytes()


class CapitalTest(unittest.TestCase):
    def test_spread_and_notes(self):
        result=c.scan_capital(sample(),2025)
        vals={r['field']:r['value'] for r in result['candidates']}
        self.assertEqual(vals,{c.INV:3200,'CASH_AND_CASH_EQUIVALENTS':6071,c.LONG:100,
            'NON_CURRENT_LEASE_LIABILITIES':900,'CURRENT_BORROWINGS_TOTAL':80,
            'CURRENT_LEASE_LIABILITIES':45, c.SHARES:2345678})
        self.assertNotIn(c.SHORT, vals)
        self.assertNotIn(c.MATURITY, vals)

    def test_scope_and_year(self):
        self.assertFalse(c.scan_capital(sample('Standalone'),2025)['candidates'])
        self.assertFalse(c.scan_capital(sample(),2026)['candidates'])
        self.assertFalse(any(r['unit']=='INR_CRORES' for r in c.scan_capital(sample(unit='million'),2025)['candidates']))

    def test_preserve_and_refuse(self):
        with tempfile.TemporaryDirectory() as tmp:
            root=Path(tmp)
            issuer,fy=c.ISSUERS[0],'FY2024-25'
            path=root/issuer/fy/'ANNUAL_REPORT'/'test.pdf'
            path.parent.mkdir(parents=True)
            data=sample()
            path.write_bytes(data)
            doc=dict(docType='ANNUAL_REPORT', fiscalYear=fy, periodStart='2024-04-01',periodEnd='2025-03-31',
                     externalRef='external:'+path.relative_to(root).as_posix(), isPdf=True, sha256=c.sha(data),bytes=len(data))
            register=dict(issuerFolder=issuer,refusals=[],documents=[doc],counts=dict(documentsRegistered=1,
                          documentsRefused=0,totalBytes=len(data)))
            register['registerDigest']=c.sha(json.dumps(register,separators=(',',':')).encode())
            (root/(issuer.lower()+'.json')).write_text(json.dumps(register))
            fields={k:dict(sourcePdf='test.pdf',sourceSha256=doc['sha256'],fiscalYear=fy,
                    unit='COUNT' if k==c.SHARES else 'INR_CRORES',value=None) for k in (c.SHARES,c.INV,'GROSS_DEBT')}
            source=root/'review3.json'
            source.write_text(json.dumps(dict(issuer=issuer,scope='CONSOLIDATED',engineVersion='3.0.0',
                rawFinancialInputsByFiscalYear={fy:fields})))
            args=SimpleNamespace(input=source,archive=root,register_dir=root,pilot_dir=root)
            path.write_bytes(data+b'!')
            with self.assertRaises(ValueError): c.run(issuer,args)
            path.write_bytes(data)
            c.run(issuer,args)
            review=json.loads((root/'consumer_v3_raw_extraction.review4.json').read_text())
            self.assertEqual(review['rawFinancialInputsByFiscalYear'][fy],fields)
            self.assertEqual(review['capitalReviewInputSha256'], c.sha(source.read_bytes()))
            with self.assertRaises(ValueError): c.run(issuer,args)


if __name__=='__main__':
    unittest.main()
