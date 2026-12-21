import unittest
from fictional_rounding_order_audit import Display, audit_order, interval
from decimal import Decimal
A='FICTIONAL_ALIGNED_NONNEGATIVE_NEAREST_ROUNDING'

def check(a,b):return audit_order(a,b,assumptions=A)
class PrecisionAuditTests(unittest.TestCase):
 def test_obvious_consistency_and_contradiction(self):
  self.assertEqual(check(Display('0.40',2),Display('1.20',2)).state,'FICTIONAL_ORDER_CONSISTENT')
  self.assertEqual(check(Display('1.20',2),Display('0.40',2)).state,'FICTIONAL_CONTRADICTION')
 def test_mixed_precision_can_reverse_display_order(self):
  # 1.0 could reflect 0.96 and 0.98 could reflect 0.984: ordered despite 1.0 > 0.98.
  self.assertEqual(check(Display('1.0',1),Display('0.98',2)).reason,'ROUNDING_INTERVALS_OVERLAP')
 def test_equal_precision_different_displays_are_definitely_inverted(self):
  # Adjacent nearest-rounding intervals touch at the included endpoint: conservative ambiguity.
  self.assertEqual(check(Display('1.01',2),Display('1.00',2)).reason,'ROUNDING_INTERVALS_OVERLAP')
  self.assertEqual(check(Display('1.02',2),Display('1.00',2)).state,'FICTIONAL_CONTRADICTION')
 def test_overlap_and_same_display_withhold(self):
  self.assertEqual(check(Display('1.0',1),Display('1.0',1)).state,'WITHHELD')
  self.assertEqual(check(Display('1.00',2),Display('1.0',1)).state,'WITHHELD')
 def test_zero_upper_bounds_and_exact_decimal_intervals(self):
  self.assertEqual(interval(Display('0.00',2)),(Decimal('0'),Decimal('0.005')))
  self.assertEqual(interval(Display('100.0',1)),(Decimal('99.95'),Decimal('100')))
 def test_invalid_or_unverified_withhold(self):
  bad=[Display('-1',0),Display('NaN',0),Display('1e0',0),Display('101',0),Display('1.0',2),Display('01.0',1),Display('1',True),Display('1',7)]
  for d in bad:
   with self.subTest(d=d): self.assertEqual(check(d,Display('2',0)).reason,'INVALID_DISPLAY')
  self.assertEqual(audit_order(Display('1',0),Display('2',0),assumptions='unknown').reason,'ASSUMPTIONS_UNVERIFIED')
 def test_npa_and_capital_order_use_the_same_math_only_when_assumed_aligned(self):
  # These are fictional ratios, not actual bank observations or a regulatory decision.
  self.assertEqual(check(Display('8.1',1),Display('10.2',1)).state,'FICTIONAL_ORDER_CONSISTENT')

if __name__=='__main__':unittest.main()
