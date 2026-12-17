import contextlib,io,json,unittest
from unittest.mock import patch
import consumer_hul_valuation_action_review as r
class HULActionReview(unittest.TestCase):
 def run_main(self):
  with contextlib.redirect_stdout(io.StringIO()) as buf:r.main()
  return json.loads(buf.getvalue())
 def test_screen_is_not_coverage_proof(self):
  x=self.run_main();self.assertEqual(x['screenRows'],339);self.assertEqual(x['screenMatchesInWindow'],0)
  self.assertEqual(x['screenUniverseCompleteness'],'UNKNOWN');self.assertEqual(x['issuerRows'][0]['exDate'],'2025-06-23')
  self.assertFalse(x['gateCounted']);self.assertFalse(x['independentRecordAuditPassed'])
  self.assertEqual(x['pe']['ownerProfitINRCrore'],'10649');self.assertEqual(x['pe']['candidate'],51.835968)
 def test_changed_action_pin_refuses(self):
  with patch.object(r,'CSV_PIN','0'*64):
   with self.assertRaisesRegex(ValueError,'hash mismatch'):self.run_main()
if __name__=='__main__':unittest.main()
