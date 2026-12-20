"""Manually transcribed SEC HTML extract comparison; not source admission or scoring.

Q1 as filed 2026-07-20 versus Q2's June comparative in the 2026-10-19 filing.
The fetched pages were not byte-pinned, parsed through production, or independently
proven to have been publicly disseminated on their acceptance dates. No real inputs
are routed to an engine by this test.
"""
import unittest
from decimal import Decimal as D

# Standalone only. Monetary amounts are INR crore; ratios are percentages.
Q1={
 'interest_earned':'79362.78','other_income':'12821.60','total_income':'92184.38',
 'interest_expended':'45828.83','operating_expenses':'18187.49','total_expenditure':'64016.32',
 'operating_profit':'28168.06','provisions':'3059.76','pbt':'25108.30','tax':'6048.58',
 'pat':'19059.72','capital_adequacy':'19.57','gross_npa_amount':'35846.35',
 'net_npa_amount':'12357.27','gnpa_ratio':'1.17','nnpa_ratio':'0.41',
 'roa_nonannualized':'0.46','net_worth':'566201.13','basic_eps_nonannualized':'12.38',
}
# Read separately from the Q2 filing's June comparative column.
Q2_JUNE={
 'interest_earned':'79362.78','other_income':'12821.60','total_income':'92184.38',
 'interest_expended':'45828.83','operating_expenses':'18187.49','total_expenditure':'64016.32',
 'operating_profit':'28168.06','provisions':'3059.76','pbt':'25108.30','tax':'6048.58',
 'pat':'19059.72','capital_adequacy':'19.57','gross_npa_amount':'35846.35',
 'net_npa_amount':'12357.27','gnpa_ratio':'1.17','nnpa_ratio':'0.41',
 'roa_nonannualized':'0.46','net_worth':'566201.13','basic_eps_nonannualized':'12.38',
}
class ManuallyReadSecComparison(unittest.TestCase):
 def test_selected_rows_match_exactly(self):
  self.assertEqual(len(Q1),19)
  self.assertEqual(Q1.keys(),Q2_JUNE.keys())
  for key in Q1:self.assertEqual(D(Q1[key]),D(Q2_JUNE[key]),key)
 def test_independent_q1_arithmetic(self):
  q={k:D(v) for k,v in Q1.items()}
  self.assertEqual(q['interest_earned']+q['other_income'],q['total_income'])
  self.assertEqual(q['interest_expended']+q['operating_expenses'],q['total_expenditure'])
  self.assertEqual(q['total_income']-q['total_expenditure'],q['operating_profit'])
  self.assertEqual(q['operating_profit']-q['provisions'],q['pbt'])
  self.assertEqual(q['pbt']-q['tax'],q['pat'])
 def test_q2_pat_and_halfyear_reconciliation(self):
  q2_pbt,q2_tax,q2_pat=D('25909.80'),D('6399.84'),D('19509.96')
  self.assertEqual(q2_pbt-q2_tax,q2_pat)
  self.assertEqual(D(Q1['pat'])+q2_pat,D('38569.68'))

if __name__=='__main__':unittest.main()
