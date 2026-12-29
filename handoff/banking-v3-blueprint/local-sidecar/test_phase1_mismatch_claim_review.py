import unittest
import json
import hashlib
from pathlib import Path
import phase1_mismatch_claim_review as m

class MismatchClaimsTests(unittest.TestCase):
    def test_provided_pdf_matches_prior_release_digest_claim(self):
        root=Path(__file__).resolve().parents[3]
        base=root/'evidence/real-issuer/W11-EV-BANKING-PHASE1-20261228'
        assets={x['asset']:x['sha256'] for x in json.loads((base/'release-manifest.json').read_text())['files']}
        pairs={'002-HDFC_Bank-Q4FY26-Presentation.pdf':'HDFC_Bank_Q4FY26_Presentation_NSE.pdf',
               '003-HDFC_Bank-Q2FY27-Results.pdf':'HDFC_Bank_Q2FY27_Results_NSE.pdf',
               '004-ICICI_Bank-Q1FY27-Presentation.pdf':'ICICI_Bank_Q1FY27_Presentation_NSE.pdf'}
        for local,asset in pairs.items():
            self.assertEqual(hashlib.sha256((base/'review-attachments'/local).read_bytes()).hexdigest(),assets[asset])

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
        self.assertTrue(all(x['downloaded_bytes_provided'] and not x['candidate_eligible'] for x in data.values()))
        self.assertEqual(h2['direct_same_extractor_offset_one_local_pages'],list(range(1,18)))
        self.assertEqual(ic['direct_same_extractor_offset_one_local_pages'],list(range(1,60)))
        for value in data.values():
            covered=value['independently_reproduced_local_text_hash_pages']+value['local_text_hash_not_reproduced_pages']
            self.assertEqual(sorted(covered),list(range(1,value['local_pages']+1)))

if __name__=='__main__': unittest.main()
