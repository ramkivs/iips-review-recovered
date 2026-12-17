import unittest
from decimal import Decimal
from unittest.mock import patch
from consumer_hul_fcf_sensitivity import check
class Hulfy25Test(unittest.TestCase):
 def test_source_values(self):
  x=check();self.assertEqual(x['assumedCapex'],'1275');self.assertEqual(x['freeCashFlow'],'10611');self.assertTrue(Decimal('1.92')<Decimal(x['yieldPercent'])<Decimal('1.93'));self.assertEqual(x['status'],'ILLUSTRATIVE_NOT_QUALIFIED')
 def test_missing_evidence_refuses(self):
  with patch('consumer_hul_fcf_sensitivity.pdf',return_value=('unrelated',{})):
   with self.assertRaises(ValueError):check()
if __name__=='__main__':unittest.main()
