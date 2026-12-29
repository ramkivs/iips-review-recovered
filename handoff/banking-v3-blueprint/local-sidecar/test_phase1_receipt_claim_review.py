import copy
import json
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch
import phase1_receipt_claim_review as review
import phase1_source_receipts as receipts

class ReceiptClaimTests(unittest.TestCase):
    def test_real_claims(self):
        root=Path(__file__).resolve().parents[3]
        rows=list(review.build(root).values())
        self.assertEqual(len(rows), 14)
        self.assertEqual(sum(r['remote_hash_claim_matches_verified_local'] for r in rows), 11)
        self.assertTrue(all(r['clock_claim_after_review_date'] and r['clock_claim_after_pilot_date'] and r['clock_claim_after_study_ceiling'] for r in rows))
        self.assertEqual(sum(r['remote_bytes_provided'] for r in rows),3)
        self.assertTrue(all(not r['filing_attachment_link_verified'] and not r['capture_time_trusted'] for r in rows))

    def test_inconsistent_or_elevated_claim_fails_closed(self):
        with tempfile.TemporaryDirectory() as t:
            root=Path(t); data=b'%PDF-1.4 local'; (root/'source.pdf').write_bytes(data)
            digest=receipts.sha256(data)
            expected={'issuer':'SBI','quarter':'Q1FY27','document_type':'Results','manifest_sha256_claim':digest,'local_path':'source.pdf','candidate_url':'https://nsearchives.nseindia.com/corporate/test.pdf'}
            row={**expected,'local_sha256_actual':digest,'local_matches_manifest':True,'capture_time_trusted':False,'filing_attachment_link_verified':False,'candidate_eligible':False,'status':'FETCHED_PDF','captured_sha256':digest,'captured_size':len(data),'captured_matches_local':True,'clock_utc_claim':'2026-12-28T20:00:00+00:00'}
            dest=root/review.RECEIPTS; dest.parent.mkdir(parents=True)
            def run(record):
                dest.write_text(json.dumps({'rows':[record]}))
                with patch.object(review,'candidates',return_value=[expected]):
                    return review.build(root)
            self.assertTrue(run(row)['source.pdf']['remote_hash_claim_matches_verified_local'])
            for key,value in [('captured_matches_local',False),('capture_time_trusted',True),('candidate_eligible',True),('local_sha256_actual','0'*64),('clock_utc_claim','2026-12-28')]:
                changed=copy.deepcopy(row); changed[key]=value
                with self.subTest(key=key), self.assertRaises(ValueError): run(changed)

if __name__ == '__main__':
    unittest.main()
