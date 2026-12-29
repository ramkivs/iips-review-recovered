import collections, importlib.util, pathlib, tempfile, unittest
P=pathlib.Path(__file__).resolve().parent
spec=importlib.util.spec_from_file_location('closeout_fetch',P/'phase1_closeout_fetch_manifest.py'); m=importlib.util.module_from_spec(spec);spec.loader.exec_module(m)
class CloseoutTests(unittest.TestCase):
    def test_integration_hdfc_and_precise_counts(self):
        master,logs,mismatches,requests,groups=m.build(P.parents[2])
        self.assertEqual(len(master),192);self.assertEqual({x['row_num'] for x in logs},m.HDFC_ROWS)
        self.assertTrue(all(x['defer_decision']=='CONFIRMED_IN_RESULTS_FILING' for x in logs))
        self.assertEqual(groups,{'POINTER_LETTER_NOT_DECK':3,'TEXT_PARITY_EXTRA_COVER':1,'PRESS_RELEASE_NOT_RESULTS':1,'CANDIDATE_PDF_MISSING_OFFLINE':11})
        self.assertTrue(all(x['decision']=='WITHHELD' and x['verdict']=='PENDING_MANUAL_CHECK' for x in mismatches))
        self.assertEqual(collections.Counter(x['type'] for x in requests),{'BSE_EOD_CSV':3,'MISMATCH_CANDIDATE_PDF':11})
        self.assertEqual(sum(len(x['affected_row_numbers'].split()) for x in requests if x['type']=='BSE_EOD_CSV'),12)
        self.assertTrue(all(len(x['expected_sha256'])==64 for x in requests))
    def test_refuse_existing_output_csv(self):
        with tempfile.TemporaryDirectory() as d:
            p=pathlib.Path(d)/'existing.csv'; p.write_text('preserve');
            with self.assertRaises(FileExistsError):m.write_csv(p,[{'x':'y'}])
            self.assertEqual(p.read_text(),'preserve')
if __name__=='__main__':unittest.main()
