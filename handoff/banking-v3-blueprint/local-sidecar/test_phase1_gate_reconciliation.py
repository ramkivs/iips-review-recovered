import importlib.util
import pathlib
import unittest
from unittest.mock import patch

HERE=pathlib.Path(__file__).resolve().parent
spec=importlib.util.spec_from_file_location('gate_review',HERE/'phase1_gate_reconciliation.py')
m=importlib.util.module_from_spec(spec); spec.loader.exec_module(m)

class GateReviewTest(unittest.TestCase):
    def test_full_source_join_and_fail_closed_status(self):
        mismatch,market=m.build(HERE.parents[2])
        self.assertEqual(len(mismatch),16)
        self.assertEqual(sum(x['affected_rows'] for x in mismatch),92)
        self.assertEqual(sum(bool(x['candidate_local_paths']) for x in mismatch),4)
        self.assertTrue(all(x['disposition']=='PENDING_MANUAL_CHECK' and x['decision']=='WITHHELD' for x in mismatch))
        self.assertEqual(len(market),16)
        self.assertEqual(sum(x['comparison']=='MATCHES_LOCAL_FILE_AND_SELECTED_ROW' for x in market),4)
        self.assertTrue(all(x['decision']=='WITHHELD' and x['calendar_open_record']=='NOT_EVIDENCED' and x['corporate_actions_coverage']=='NOT_EVIDENCED' for x in market))
    def test_empty_scans_do_not_count_as_page_matches(self):
        class Page:
            def extract_text(self): return ''
        class PDF:
            pages=[Page(),Page()]
        with patch.object(m,'PdfReader',return_value=PDF()):
            result=m.compare_pages('a','b')
        self.assertEqual(result['matching_nonempty_pages'],0)
        self.assertIsNone(result['best_offset'])
if __name__=='__main__': unittest.main()
