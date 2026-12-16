import unittest
from unittest.mock import patch
import consumer_asian_fy25_direct_capital as m
class CapitalNotes(unittest.TestCase):
 def test_original_notes_reconcile_without_estimates(self):
  r=m.build(m.load_pinned(m.H/'consumer-source-inventory.json',m.PIN));self.assertEqual(r['components']['shortTermBorrowings'],'588.23')
  self.assertEqual(r['components']['currentMaturities'],'15.90');self.assertEqual(r['components']['grossDebt'],'2290.29');self.assertFalse(r['recordAuditComplete'])
 def test_missing_note_does_not_become_zero(self):
  with self.assertRaisesRegex(ValueError,'Missing or changed issuer note'):m.must('Current maturities unavailable',r'Current maturities 15\.90')
 def test_note_change_refused(self):
  real=m.source
  def broken(inv,prefix,page,*args):
   text,ref=real(inv,prefix,page,*args)
   return (text.replace('Secured 15.90 21.37','Secured 15.91 21.37') if page==248 else text),ref
  with patch.object(m,'source',side_effect=broken):
   with self.assertRaisesRegex(ValueError,'Missing or changed issuer note'):m.build(m.load_pinned(m.H/'consumer-source-inventory.json',m.PIN))
if __name__=='__main__':unittest.main()
