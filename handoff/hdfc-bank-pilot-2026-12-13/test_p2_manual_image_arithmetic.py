"""Manual image-reading arithmetic checks; these values are NOT admitted inputs or scores.

Values transcribed from the user-provided Q2 standalone screenshot, not from an OCR pipeline.
The source PDF's authenticity, historical availability and rights are outside this test.
"""
import unittest
from decimal import Decimal, ROUND_HALF_UP
D=Decimal
Q2={'pbt':D('25909.80'),'tax':D('6399.84'),'pat':D('19509.96')}
Q1={'pbt':D('25108.30'),'tax':D('6048.58'),'pat':D('19059.72')}
HALF={'pbt':D('51018.10'),'tax':D('12448.42'),'pat':D('38569.68')}
class ManualImageArithmetic(unittest.TestCase):
 def test_pbt_minus_tax_equals_pat(self):
  for row in (Q2,Q1,HALF): self.assertEqual(row['pbt']-row['tax'],row['pat'])
 def test_quarters_add_to_half_year(self):
  for field in ('pbt','tax','pat'): self.assertEqual(Q2[field]+Q1[field],HALF[field])
 def test_crore_to_billion_rounding_consistent_with_issuer_release(self):
  for row,expected in ((Q2,'195.1'),(Q1,'190.6'),(HALF,'385.7')):
   self.assertEqual((row['pat']/100).quantize(D('0.1'),rounding=ROUND_HALF_UP),D(expected))
 def test_ocr_conflicting_numbers_do_not_reconcile(self):
  self.assertNotEqual(Q2['pbt']-Q2['tax'],D('19609.96'))
  self.assertNotEqual(Q1['pbt']-Q1['tax'],D('19069.72'))
  self.assertNotEqual(HALF['pbt']-HALF['tax'],D('38669.68'))

if __name__=='__main__': unittest.main()
