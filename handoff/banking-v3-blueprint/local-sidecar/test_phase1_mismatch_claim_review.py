import unittest
from pathlib import Path
import phase1_mismatch_claim_review as m

class MismatchClaimsTests(unittest.TestCase):
    def test_three_cases_and_page_alignment_claims(self):
        data=m.build(Path(__file__).resolve().parents[3])
        self.assertEqual(len(data),3)
        h4=next(v for k,v in data.items() if 'HDFC_Bank_Q4FY26_Presentation' in k)
        h2=next(v for k,v in data.items() if 'HDFC_Bank_Q2FY27_Results' in k)
        ic=next(v for k,v in data.items() if 'ICICI_Bank_Q1FY27_Presentation' in k)
        self.assertEqual((h4['local_pages'],h4['downloaded_pages_claim']), (38,1))
        self.assertEqual(h4['operator_claimed_offset_one_local_pages'], [])
        self.assertEqual(h2['operator_claimed_offset_one_local_pages'], list(range(1,18)))
        self.assertEqual(ic['operator_claimed_offset_one_local_pages'], list(range(1,60)))
        self.assertTrue(all(not x['downloaded_bytes_provided'] and not x['candidate_eligible'] for x in data.values()))
        for value in data.values():
            covered=value['independently_reproduced_local_text_hash_pages']+value['local_text_hash_not_reproduced_pages']
            self.assertEqual(sorted(covered),list(range(1,value['local_pages']+1)))

if __name__=='__main__': unittest.main()
