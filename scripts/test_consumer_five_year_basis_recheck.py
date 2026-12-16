import unittest
from decimal import Decimal,localcontext
from consumer_five_year_basis_recheck import resilience,margin,parse_britannia
class BasisTests(unittest.TestCase):
 def test_population_resilience(self):
  with localcontext() as c:
   c.prec=28
   rows=[{'revenue':Decimal(100),'pbt':Decimal(x),'finance':Decimal(0),'depreciation':Decimal(0)} for x in (10,20,30)]
   self.assertEqual(margin(rows[0]),Decimal('.1'))
   self.assertAlmostEqual(float(resilience(rows)),.591751709536137,places=13)
 def test_negative_scope(self):
  with self.assertRaisesRegex(ValueError,'scope'):parse_britannia('Standalone Statement of Profit and Loss')
 def test_zero_mean_rejected(self):
  with self.assertRaisesRegex(ValueError,'Non-positive mean'):
   resilience([{'revenue':Decimal(1),'pbt':Decimal(0),'finance':Decimal(0),'depreciation':Decimal(0)}]*3)
if __name__=='__main__':unittest.main()
