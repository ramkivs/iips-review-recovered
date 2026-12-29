import unittest
from pathlib import Path
from phase1_bvps_quarterly_audit import build, EXPECTED

class QuarterlyBvpsTests(unittest.TestCase):
 def test_sixteen_quarters_and_no_substitutions(self):
  data=build(Path(__file__).resolve().parents[3]);self.assertEqual(len(data),16)
  for bank,quarters in EXPECTED.items():
   for quarter,value in quarters.items():
    x=data[bank,quarter];self.assertEqual(x['status'],'WITHHELD');self.assertEqual(x['reported_value'],value)
    if bank!='SBI':self.assertEqual(x['check'],'VALUE_AND_LABEL_TOKENS_PRESENT_NOT_AUTOMATIC_COLUMN_OR_SCOPE_PROOF')
  self.assertIsNone(data['SBI','Q4FY26']['reported_value'])
  self.assertIn('conflicts',data['HDFC_Bank','Q2FY27']['note'])
  self.assertIn('not explicitly per-share',data['ICICI_Bank','Q4FY26']['note'])

if __name__=='__main__':unittest.main()
