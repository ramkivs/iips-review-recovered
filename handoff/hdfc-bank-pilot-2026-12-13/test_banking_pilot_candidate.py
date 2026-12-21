import unittest
from dataclasses import replace
from datetime import datetime, timezone
from banking_pilot_candidate import evaluate_design
from banking_quarter_selector_candidate import Filing
from test_banking_inputs_candidate import fixture, NOW, END, AVAILABLE

F = Filing('fictional', 'STANDALONE', 'QUARTER', END, AVAILABLE, 'fictional-source')
class PilotFlowTests(unittest.TestCase):
    def test_complete_fixture_is_not_a_real_assessment(self):
        result = evaluate_design([F], fixture(), 'fictional', NOW)
        self.assertEqual(result.state, 'SYNTHETIC_STRUCTURE_ONLY')
        self.assertEqual(result.period_end, '2026-09-30')
    def test_no_filing_or_no_publication_refuses(self):
        self.assertEqual(evaluate_design([], fixture(), 'fictional', NOW).issues, ('NO_ELIGIBLE_PERIOD',))
        before = datetime(2026, 10, 17, 9, tzinfo=timezone.utc)
        self.assertEqual(evaluate_design([F], fixture(), 'fictional', before).issues, ('NO_ELIGIBLE_PERIOD',))
    def test_missing_and_mixed_scope_inputs_refuse(self):
        missing = evaluate_design([F], fixture()[1:], 'fictional', NOW)
        self.assertEqual(missing.state, 'WITHHELD')
        self.assertIn('ROA:MISSING_FIELD', missing.issues)
        rows = fixture()
        rows[0] = replace(rows[0], scope='CONSOLIDATED')
        self.assertIn('ROA:SCOPE_MISMATCH', evaluate_design([F], rows, 'fictional', NOW).issues)
    def test_stale_period_and_ambiguous_filing_refuse(self):
        later = datetime(2027, 2, 13, 12, tzinfo=timezone.utc)
        self.assertEqual(evaluate_design([F], fixture(), 'fictional', later).issues, ('STALE_PERIOD',))
        self.assertEqual(evaluate_design([F, replace(F, ref='revision')], fixture(), 'fictional', NOW).issues, ('AMBIGUOUS_REVISION',))
    def test_field_timestamp_cannot_be_borrowed_from_filing(self):
        rows = fixture()
        rows[0] = replace(rows[0], available_at=datetime(2026, 12, 14, tzinfo=timezone.utc))
        self.assertIn('ROA:NOT_YET_PUBLIC', evaluate_design([F], rows, 'fictional', NOW).issues)

if __name__ == '__main__': unittest.main()
