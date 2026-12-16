import json
import tempfile
import unittest
from pathlib import Path
from types import SimpleNamespace

import consumer_v3_extract as c


def statement(scope='Consolidated', period='Year ended', unit='crores', reverse=False):
    with c.pymupdf.open() as pdf:
        p = pdf.new_page()
        p.insert_text((25, 35), f'{scope} Statement of Profit and Loss (INR in {unit})')
        p.insert_text((25, 55), period + ' 31 March')
        for i, row in enumerate([
            ('Particulars', 'Note', '2025', '2024'),
            ('Revenue from operations', '27', '63,121', '61,896'),
            ('Finance costs', '32', '1,23,456.75', '700'),
            ('Depreciation & amortisation expense', '33', '900', '888'),
            ('Profit before exceptional items and tax', '34', '14,110', '12000'),
            ('Profit before tax', '', '(340)', '9,000'),
        ]):
            if reverse:
                row = (*row[:2], row[3], row[2])
            for j, cell in enumerate(row):
                x = (25, 300, 410, 510)[j]
                if j >= 2:
                    x -= c.pymupdf.get_text_length(cell)
                p.insert_text((x, 80+i*20), cell)
        return pdf.tobytes()


class ExtractionTest(unittest.TestCase):
    def test_columns(self):
        for reverse in (True, False):
            self.assertEqual(c.scan(statement(reverse=reverse), 2025), (1, [(1, {
                'REVENUE_FROM_OPERATIONS':63121, 'PROFIT_BEFORE_TAX':-340,
                'FINANCE_COSTS':123456.75, 'DEPRECIATION_AND_AMORTISATION':900})]))

    def test_hul_year_headers_and_facing_columns(self):
        for year, x, y, spread in [(2023,463,534,True), (2024,463,535,True),
                                   (2025,463,535,False), (2026,453,536,True)]:
            words = []
            def add(text, right, line):
                words.append((right-len(str(text))*5, line-8, right, line, str(text)))
            add('Consolidated Statement of Profit and Loss in crores', 310, 20)
            add('Year ended 31st March', 190, 40)
            add(year,229,40)
            for offset in ([0,601] if spread else [0]):
                add(year,x+offset,60)
                add(year-1,y+offset,60)
            for n, (label, value) in enumerate([('Revenue from operations', '63,121'),
                ('Finance costs', '395'), ('Depreciation and amortisation expense', '1,355'),
                ('Profit before exceptional items and tax', '14,110'), ('Profit before tax (VII + VIII)', '14,415')]):
                line = 80+n*20
                add(label,260,line)
                add('27',384,line)
                add(value,x+1,line)
                add('1,234',y,line)
                if spread:
                    add('-',757,line)
                    add('10,120',x+601,line)
                    add('8,879',y+601,line)
            self.assertEqual(c.scan_page(words, year), dict(zip(c.LABELS, [63121,14415,395,1355])))
            add(year,x,70)
            add(year-1,y,70)
            self.assertIsNone(c.scan_page(words, year))

    def test_refusals(self):
        for pdf in (statement('Standalone'), statement(period='15 months Year ended'), statement(unit='million')):
            self.assertFalse(c.scan(pdf, 2025)[1])
        self.assertFalse(c.scan(statement(), 2026)[1])

    def test_review_and_pins(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            args = SimpleNamespace(archive=root, pilot_dir=root/'pilot', register_dir=root)
            issuer, fy = c.ISSUERS[0], 'FY2024-25'
            pdf = root/issuer/fy/'ANNUAL_REPORT'/'r.pdf'
            pdf.parent.mkdir(parents=True)
            data = statement()
            pdf.write_bytes(data)
            doc = dict(docType='ANNUAL_REPORT', fiscalYear=fy, periodStart='2024-04-01',
                       periodEnd='2025-03-31', bytes=len(data), sha256=c.sha(data), isPdf=True,
                       externalRef='external:'+pdf.relative_to(root).as_posix())
            reg = dict(issuerFolder=issuer, documents=[doc], refusals=[],
                       counts=dict(documentsRegistered=1, documentsRefused=0, totalBytes=len(data)))
            reg['registerDigest'] = c.sha(json.dumps(reg, separators=(',',':')).encode())
            register = root/(issuer.lower()+'.json')
            register.write_text(json.dumps(reg))
            c.extract(issuer, args)
            review = root/'pilot'/(issuer+'_'+fy)/'consumer_v3_raw_extraction.review.json'
            result = json.loads(review.read_text())
            anchor = result['rawFinancialInputsByFiscalYear'][fy]['PROFIT_BEFORE_TAX']
            anchor.update(value=123, status='VERIFIED_PILOT_ANCHOR')
            review.rename(review.with_name(c.RAW))
            review.with_name(c.RAW).write_text(json.dumps(result))
            c.extract(issuer, args)
            result = json.loads(review.read_text())
            self.assertIn('PROFIT_BEFORE_TAX',result['annualReportReview'][fy]['conflicts'])
            self.assertEqual(result['rawFinancialInputsByFiscalYear'][fy]['PROFIT_BEFORE_TAX'],anchor)
            with self.assertRaises(FileExistsError):
                c.extract(issuer,args)
            pdf.write_bytes(data+b'!')
            with self.assertRaises(ValueError):
                c.extract(issuer,args)
            reg['issuerFolder'] = 'other'
            register.write_text(json.dumps(reg))
            with self.assertRaises(ValueError):
                c.load_register(register,issuer)


if __name__ == '__main__':
    unittest.main()
