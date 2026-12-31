import csv
import tempfile
import unittest
from pathlib import Path
from inspect_nse_actions import inspect


class InspectorTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.path = Path(self.temp.name) / 'actions.csv'
        self.addCleanup(self.temp.cleanup)

    def write(self, rows):
        with self.path.open('w', encoding='utf-8', newline='') as stream:
            writer = csv.writer(stream)
            writer.writerow(['SYMBOL', 'SERIES', 'PURPOSE', 'EX-DATE'])
            writer.writerows(rows)

    def test_wrong_year_does_not_count_as_coverage(self):
        self.write([['SBIN', 'EQ', 'Dividend', '16-May-2025']])
        out = inspect(self.path, '2026-09-30', '2026-12-13')
        self.assertEqual(out['rowsOutsideRequestedWindow'], 1)
        self.assertEqual(out['matchingEquityRowCounts']['SBIN'], 0)
        self.assertEqual(out['observedMaximumExDate'], '2025-05-16')
        self.assertEqual(out['targetSymbolDiagnostics']['SBIN']['outsideWindowRows'], 1)
        self.assertFalse(out['writes'])
        self.assertIn('not coverage', out['caveat'])

    def test_quotes_series_and_invalid_dates(self):
        self.write([['HDFCBANK', 'EQ', 'Split, proposed', '02-Oct-2026'],
                    ['SBIN', 'BE', 'Other series', '03-Oct-2026'],
                    ['AUBANK', 'EQ', 'Invalid date', 'oops']])
        out = inspect(self.path, '2026-09-30', '2026-12-13')
        self.assertEqual(out['matchingEquityRowCounts']['HDFCBANK'], 1)
        self.assertEqual(out['matchingEquityRows']['HDFCBANK'][0]['purpose'], 'Split, proposed')
        self.assertEqual(out['matchingEquityRowCounts']['SBIN'], 0)
        self.assertEqual(out['rowsWithInvalidExDate'], 1)
        self.assertEqual(out['targetSymbolDiagnostics']['AUBANK']['invalidExDateRows'], 1)
        self.assertEqual(out['targetSymbolDiagnostics']['SBIN']['insideWindowNonEquityRows'], 1)
        self.assertEqual(out['targetSymbolDiagnostics']['HDFCBANK']['allRows'], 1)

    def test_bad_headers_and_backwards_dates_rejected(self):
        self.path.write_text('SYMBOL,SYMBOL\nX,Y\n')
        with self.assertRaises(ValueError): inspect(self.path, '2026-09-30', '2026-12-13')
        with self.assertRaises(ValueError): inspect(self.path, '2026-12-13', '2026-09-30')


if __name__ == '__main__':
    unittest.main()
