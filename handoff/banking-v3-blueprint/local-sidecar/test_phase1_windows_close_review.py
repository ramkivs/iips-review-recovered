import unittest
from pathlib import Path
import phase1_windows_close_review as w

class WindowsCloseTests(unittest.TestCase):
    def test_exported_records_and_local_file_matches(self):
        rows=w.build(Path(__file__).resolve().parents[3])
        self.assertEqual(len(rows),52)
        self.assertEqual(len({day for bank,day in rows}),13)
        self.assertTrue(all(not r['candidate_eligible'] and r['retrieved_later_claim'] and r['retrieval_claim_after_review_date'] for r in rows.values()))
        local=[r for r in rows.values() if r['local_capture_check']]
        self.assertEqual(len(local),8)
        self.assertTrue(all(r['local_capture_check']['capture_digest_matches_local'] and r['local_capture_check']['selected_fields_match'] for r in local))
        self.assertEqual(rows['AU_SFB','2026-12-24']['source_row_claim']['ClsPric'],'952.00')
        self.assertTrue(rows['AU_SFB','2026-12-24']['event_after_review_date'])
        self.assertEqual(rows['AU_SFB','2026-03-30']['source_row_claim']['ClsPric'],'842.75')
        self.assertFalse(rows['AU_SFB','2026-03-30']['event_after_review_date'])

if __name__=='__main__':unittest.main()
