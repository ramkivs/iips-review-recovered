import unittest
from decimal import Decimal,localcontext
from consumer_lookback_sample_audit import pair,need,calc_history
class IndependentCheckTests(unittest.TestCase):
 def test_pair_requires_single_numeric_row(self):
  self.assertEqual(pair('Revenue 100.50 80.25',r'Revenue'),(Decimal('100.50'),Decimal('80.25')))
  with self.assertRaises(ValueError):pair('Revenue 100 80 Revenue 99 88',r'Revenue')
  with self.assertRaises(ValueError):pair('Revenue unavailable',r'Revenue')
 def test_missing_note_is_not_zero(self):
  with self.assertRaises(ValueError):need('debt not separately shown','Current maturities')
 def test_comparative_change_rejected(self):
  r=lambda a,b:{'revenue':(Decimal(a),Decimal(b)),'pbt':(Decimal(10),Decimal(10)),'finance':(Decimal(1),Decimal(1)),'depreciation':(Decimal(1),Decimal(1))}
  with localcontext() as c:
   c.prec=28
   with self.assertRaisesRegex(ValueError,'Comparatives disagree'):calc_history([r(100,90),r(120,101)])
if __name__=='__main__':unittest.main()
