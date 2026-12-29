import unittest
from phase1_field_definition_review import describe, FIELDS

class FieldDefinitionReviewTests(unittest.TestCase):
 def test_all_banks_quarters_and_fields_withheld(self):
  for bank in ('AU_SFB','HDFC_Bank','ICICI_Bank','SBI'):
   for quarter in ('Q3FY26','Q4FY26','Q1FY27','Q2FY27'):
    for field in FIELDS:
     r=describe(bank,quarter,field)
     self.assertEqual(r['review_status'],'WITHHELD');self.assertNotIn('value',r)
 def test_basis_discrepancies_visible(self):
  self.assertIn('off-book',describe('AU_SFB','Q2FY27','nim')['issuer_specific_note'])
  self.assertIn('30.0%',describe('ICICI_Bank','Q2FY27','growth')['issuer_specific_note'])
  self.assertIn('2.98',describe('SBI','Q3FY26','nim')['issuer_specific_note'])
  self.assertIn('Tier I',describe('AU_SFB','Q2FY27','cet1')['issuer_specific_note'])
 def test_unknown_scope_rejected(self):
  with self.assertRaises(ValueError):describe('SBI','Q2FY27','unknown')
  with self.assertRaises(ValueError):describe('OTHER','Q2FY27','roa')

if __name__=='__main__':unittest.main()
