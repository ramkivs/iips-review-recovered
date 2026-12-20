"""Fictional algebra tests of stated Annex-I conditions; no issuer data/admission."""
import unittest
from decimal import Decimal, ROUND_HALF_UP
from fractions import Fraction

class NpaRatioAlgebra(unittest.TestCase):
    def test_aligned_deductions_exhaustive_small_integer_domain(self):
        # A=gross advances, G=gross NPA, D=the SAME allowed deduction.
        # Exclude zero net advances; 0 <= D <= G <= A.
        for a in range(1, 31):
            for g in range(a + 1):
                for d in range(g + 1):
                    if a == d:
                        continue
                    gross = Fraction(g, a)
                    net = Fraction(g-d, a-d)
                    self.assertLessEqual(net, gross, (a, g, d))
                    self.assertEqual(gross-net, Fraction(d*(a-g), a*(a-d)))

    def test_equal_display_precision_preserves_order(self):
        gross=Decimal('1.2349'); net=Decimal('1.2348')
        self.assertLessEqual(net.quantize(Decimal('.01'), rounding=ROUND_HALF_UP),gross.quantize(Decimal('.01'), rounding=ROUND_HALF_UP))

    def test_different_deductions_do_not_obey_same_proof(self):
        # Illustrative mismatched definitions, NOT a claim this complies with RBI.
        a,g,d_net_npa,d_net_advances=1000,100,0,200
        self.assertGreater(Fraction(g-d_net_npa,a-d_net_advances),Fraction(g,a))

    def test_zero_net_advances_is_not_a_ratio(self):
        with self.assertRaises(ZeroDivisionError):
            Fraction(0,0)

if __name__=='__main__': unittest.main()
