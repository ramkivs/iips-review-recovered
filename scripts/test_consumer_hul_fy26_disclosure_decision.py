import unittest
from unittest.mock import patch
import consumer_hul_fy26_disclosure_decision as m
class DisclosureDecision(unittest.TestCase):
 def test_source_scope_and_rounding_qualification(self):
  r=m.evaluate(m.load_pinned(m.H/'consumer-source-inventory.json',m.PIN));self.assertTrue(r['sourceBasisSupported']);self.assertEqual(r['computedFromPrintedRatesPct'],'20')
  self.assertFalse(r['actualUnroundedResidualKnown']);self.assertFalse(r['recordAdmitted']);self.assertFalse(r['frozen'])
 def test_missing_scope_refuses(self):
  real=m.source
  def changed(inv,prefix,page,*args):
   text,ref=real(inv,prefix,page,*args)
   return text.replace('All reported figures exclude Ice Cream results for the full reporting period','Scope unstated'),ref
  with patch.object(m,'source',side_effect=changed):
   with self.assertRaisesRegex(ValueError,'Missing source wording'):m.evaluate(m.load_pinned(m.H/'consumer-source-inventory.json',m.PIN))
if __name__=='__main__':unittest.main()
