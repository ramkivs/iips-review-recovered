import unittest
from decimal import Decimal
from consumer_remaining_population_pdf_check import simple
from consumer_lookback_sample_audit import need
class RemainingTests(unittest.TestCase):
 def test_parser_independent_line_items(self):
  t='Revenue from operations 34 120 100 Finance costs 39 3 2 Depreciation and amortization expense 40 4 3 Profit before tax 50 40'
  r=simple(t,34,39,40);self.assertEqual(r['revenue'],(Decimal(120),Decimal(100)));self.assertEqual(r['pbt'][0],50)
 def test_missing_rows_and_note_fail(self):
  with self.assertRaises(ValueError):simple('Revenue from operations 34 120 100',34,39,40)
  with self.assertRaises(ValueError):need('Current maturities not supplied',r'Current maturities.*25\.31')
 def test_ambiguous_rows_fail(self):
  t='Revenue from operations 34 120 100 Revenue from operations 34 121 101 Finance costs 39 3 2 Depreciation and amortization expense 40 4 3 Profit before tax 50 40'
  with self.assertRaises(ValueError):simple(t,34,39,40)
if __name__=='__main__':unittest.main()
