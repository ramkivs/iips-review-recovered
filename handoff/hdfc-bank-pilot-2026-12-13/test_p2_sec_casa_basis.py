"""Arithmetic only on manually transcribed, rounded SEC exhibit figures.

Not an authenticated extraction, source validation, exact reconstruction, or score.
"""
import unittest
from decimal import Decimal as D, ROUND_HALF_UP

class SecCasaResearch(unittest.TestCase):
 def test_end_of_period_and_average_are_not_interchangeable(self):
  end=(D('3356')+D('7163'))/D('33274')*100
  average=D('9712')/D('31664')*100
  self.assertEqual(end.quantize(D('0.1'),rounding=ROUND_HALF_UP),D('31.6'))
  self.assertEqual(average.quantize(D('0.1'),rounding=ROUND_HALF_UP),D('30.7'))
  self.assertNotEqual(end.quantize(D('0.1')),average.quantize(D('0.1')))
 def test_rounded_amounts_are_not_exact_percentage(self):
  # The issuer's integer-billion components can vary by half a billion each.
  low=(D('3355.5')+D('7162.5'))/D('33274.5')*100
  high=(D('3356.5')+D('7163.5'))/D('33273.5')*100
  self.assertLess(low,high)
  self.assertNotEqual(low,high)
  self.assertEqual(low.quantize(D('0.1'),rounding=ROUND_HALF_UP),D('31.6'))
  self.assertEqual(high.quantize(D('0.1'),rounding=ROUND_HALF_UP),D('31.6'))

if __name__=='__main__':unittest.main()
