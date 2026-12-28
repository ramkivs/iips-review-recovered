import csv
import gzip
import hashlib
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

import phase1_market_mirror as m


class MarketMirrorTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.path = Path(self.temp.name) / 'data.csv.gz'
        self.rows = []
        for d in m.DATES:
            for symbol in m.SYMBOLS:
                row = dict.fromkeys(m.FIELDS, '')
                row.update(TradDt=d, BizDt=d, Sgmt='CM', Src='NSE', FinInstrmTp='STK',
                           TckrSymb=symbol, SctySrs='EQ', OpnPric='10', HghPric='12',
                           LwPric='9', ClsPric='11', TtlTradgVol='100')
                self.rows.append(row)

    def tearDown(self):
        self.temp.cleanup()

    def write_source(self):
        with gzip.open(self.path, 'wt', encoding='utf-8', newline='') as f:
            writer = csv.DictWriter(f, fieldnames=m.FIELDS)
            writer.writeheader()
            writer.writerows(self.rows)
        return hashlib.sha256(self.path.read_bytes()).hexdigest()

    def run_extract(self):
        with patch.object(m, 'EXPECTED_SHA256', self.write_source()):
            return m.extract(self.path)

    def test_complete_leads_are_ineligible(self):
        result = self.run_extract()
        self.assertEqual(len(result['rows']), 16)
        self.assertTrue(all(not row['candidate_eligible'] for row in result['rows']))
        march = [row for row in result['rows'] if row['quarter_end_reference'] == '2026-03-31']
        self.assertTrue(all(row['third_party_row']['TradDt'] == '2026-03-30' for row in march))

    def test_invalid_hash_fails(self):
        self.write_source()
        with self.assertRaisesRegex(ValueError, 'SHA-256 mismatch'):
            m.extract(self.path)

    def test_duplicate_fails(self):
        self.rows.append(self.rows[0].copy())
        with self.assertRaisesRegex(ValueError, 'duplicate'):
            self.run_extract()

    def test_missing_fails(self):
        self.rows.pop()
        with self.assertRaisesRegex(ValueError, 'missing selected'):
            self.run_extract()

    def test_invalid_prices_fail(self):
        self.rows[0]['ClsPric'] = '13'
        with self.assertRaisesRegex(ValueError, 'invalid price'):
            self.run_extract()

    def test_wrong_market_fails(self):
        self.rows[0]['Sgmt'] = 'FO'
        with self.assertRaisesRegex(ValueError, 'unexpected source'):
            self.run_extract()


if __name__ == '__main__':
    unittest.main()
