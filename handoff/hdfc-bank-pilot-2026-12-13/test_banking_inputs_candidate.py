import unittest
from dataclasses import replace
from datetime import date, datetime, timezone, timedelta
from banking_inputs_candidate import FIELDS, Input, check_inputs

NOW = datetime(2026, 12, 13, 12, tzinfo=timezone.utc)
END = date(2026, 9, 30)
AVAILABLE = datetime(2026, 10, 17, 10, tzinfo=timezone.utc)
VALUES = {'ROA': 1.4, 'ROE': 12., 'NIM': 3., 'CASA': 35., 'GNPA': 2., 'NNPA': 1., 'CET1': 13., 'CAR': 16.}
def fixture():
    return [Input(name, 'fictional', 'STANDALONE', END, AVAILABLE, VALUES[name], unit, basis,
                  'fictional-source', 'a' * 64, True, True)
            for name, (unit, basis, _, _) in FIELDS.items()]
def change(rows, field, **kw):
    return [replace(row, **kw) if row.field == field else row for row in rows]
def check(rows, now=NOW):
    return check_inputs(rows, 'fictional', END, now)

class ContractTests(unittest.TestCase):
    def test_complete_is_only_structural(self):
        self.assertEqual(check(fixture()).state, 'SYNTHETIC_STRUCTURE_ONLY')
    def test_missing_and_duplicates_refuse(self):
        rows = fixture()
        self.assertIn('ROA:MISSING_FIELD', check(rows[1:]).issues)
        self.assertIn('ROA:DUPLICATE_FIELD', check(rows + [rows[0]]).issues)
    def test_scope_issuer_and_period_mismatch(self):
        rows = change(fixture(), 'ROA', scope='CONSOLIDATED', issuer='other', period_end=date(2026, 6, 30))
        result = check(rows)
        for s in ('ROA:SCOPE_MISMATCH', 'ROA:ISSUER_MISMATCH', 'ROA:PERIOD_MISMATCH'):
            self.assertIn(s, result.issues)
    def test_basis_and_units_are_explicit(self):
        r = check(change(fixture(), 'ROA', basis='NON_ANNUALIZED_AVERAGE_ASSETS', unit='FRACTION'))
        self.assertIn('ROA:BASIS_UNVERIFIED_OR_MISMATCH', r.issues)
        self.assertIn('ROA:UNIT_MISMATCH', r.issues)
        self.assertIn('NIM:BASIS_UNVERIFIED_OR_MISMATCH', check(change(fixture(), 'NIM', basis='TOTAL_ASSETS')).issues)
    def test_evidence_rights_and_source_are_required(self):
        r = check(change(fixture(), 'ROE', source_ref='', source_sha256='fake', evidence_verified=False, rights_verified=False))
        for s in ('ROE:SOURCE_IDENTITY_INVALID', 'ROE:EVIDENCE_UNVERIFIED', 'ROE:RIGHTS_UNVERIFIED'):
            self.assertIn(s, r.issues)
    def test_no_lookahead_and_timestamp_validation(self):
        self.assertIn('ROA:NOT_YET_PUBLIC', check(change(fixture(), 'ROA', available_at=NOW + timedelta(seconds=1))).issues)
        self.assertIn('ROA:INVALID_TIMESTAMP_OR_PERIOD', check(change(fixture(), 'ROA', available_at=NOW.replace(tzinfo=None))).issues)
        self.assertIn('ROA:AVAILABILITY_BEFORE_PERIOD_END', check(change(fixture(), 'ROA', available_at=datetime(2026, 9, 1, tzinfo=timezone.utc))).issues)
    def test_window_boundary(self):
        self.assertEqual(check(fixture(), datetime(2027, 2, 12, 12, tzinfo=timezone.utc)).state, 'SYNTHETIC_STRUCTURE_ONLY')
        self.assertIn('ROA:PERIOD_OUTSIDE_CANDIDATE_WINDOW', check(fixture(), datetime(2027, 2, 13, 12, tzinfo=timezone.utc)).issues)
    def test_invalid_numbers_and_range(self):
        for value in (None, float('nan'), float('inf'), True):
            self.assertIn('GNPA:VALUE_MISSING_OR_INVALID', check(change(fixture(), 'GNPA', value=value)).issues)
        self.assertIn('GNPA:OUT_OF_RANGE', check(change(fixture(), 'GNPA', value=101)).issues)
        self.assertNotIn('GNPA:VALUE_MISSING_OR_INVALID', check(change(fixture(), 'GNPA', value=0)).issues)
    def test_cross_field_rules(self):
        self.assertIn('NNPA:GNPA:ORDER_REQUIRES_REVIEW', check(change(fixture(), 'NNPA', value=3)).issues)
        self.assertIn('CET1:CAR:ORDER_REQUIRES_REVIEW', check(change(fixture(), 'CET1', value=17)).issues)
    def test_unknown_field_refuses(self):
        extra = replace(fixture()[0], field='UNKNOWN')
        self.assertIn('UNKNOWN:UNKNOWN_FIELD', check(fixture() + [extra]).issues)
    def test_intraday_no_lookahead_and_timezone_equivalence(self):
        later = NOW + timedelta(seconds=1)
        self.assertIn('ROA:NOT_YET_PUBLIC', check(change(fixture(), 'ROA', available_at=later)).issues)
        same_in_ist = NOW.astimezone(timezone(timedelta(hours=5, minutes=30)))
        self.assertEqual(check(change(fixture(), 'ROA', available_at=same_in_ist)).state, 'SYNTHETIC_STRUCTURE_ONLY')
    def test_no_naive_request_clock(self):
        with self.assertRaises(ValueError): check(fixture(), NOW.replace(tzinfo=None))

if __name__ == '__main__': unittest.main()
