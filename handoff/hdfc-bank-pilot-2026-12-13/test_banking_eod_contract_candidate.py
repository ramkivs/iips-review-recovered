import unittest
from dataclasses import replace
from datetime import date, datetime
from banking_eod_contract_candidate import EodMetric, check_eod_contract
from banking_inputs_candidate import FIELDS

END = date(2026, 9, 30)
PUBLIC = date(2026, 10, 17)
ASOF = date(2026, 12, 13)
VALUES = {'ROA':1.4,'ROE':12.,'NIM':3.,'CASA':35.,'GNPA':2.,'NNPA':1.,'CET1':13.,'CAR':16.}
def fixture():
    return [EodMetric(name, 'fictional', 'STANDALONE', END, PUBLIC, unit, basis, VALUES[name], 'fictional-source', True, True)
            for name,(unit,basis,_,_) in FIELDS.items()]
def alter(rows, field, **changes):
    return [replace(x, **changes) if x.field == field else x for x in rows]
def check(rows, asof=ASOF): return check_eod_contract(rows, 'fictional', END, asof)
class EodContractTests(unittest.TestCase):
    def test_complete_fixture_never_claims_qualification(self):
        self.assertEqual(check(fixture()).state,'SYNTHETIC_STRUCTURE_ONLY')
    def test_same_publication_day_allowed_for_end_of_day(self):
        self.assertEqual(check(fixture(),PUBLIC).state,'SYNTHETIC_STRUCTURE_ONLY')
    def test_later_and_unknown_source_dates_refused(self):
        self.assertIn('ROA:NOT_YET_PUBLIC',check(alter(fixture(),'ROA',publication_date=date(2026,12,14))).issues)
        self.assertIn('ROA:PUBLICATION_DATE_UNKNOWN',check(alter(fixture(),'ROA',publication_date=None)).issues)
    def test_mixed_group_and_wrong_issuer_refused(self):
        r=check(alter(fixture(),'ROA',scope='CONSOLIDATED',issuer='other'))
        self.assertIn('ROA:SCOPE_MISMATCH',r.issues)
        self.assertIn('ROA:ISSUER_MISMATCH',r.issues)
    def test_wrong_return_basis_and_nim_basis_refuse(self):
        self.assertIn('ROA:BASIS_UNVERIFIED_OR_MISMATCH',check(alter(fixture(),'ROA',basis='UNANNUALIZED')).issues)
        self.assertIn('NIM:BASIS_UNVERIFIED_OR_MISMATCH',check(alter(fixture(),'NIM',basis='TOTAL_ASSETS')).issues)
    def test_missing_duplicate_and_cross_field(self):
        rows=fixture()
        self.assertIn('ROA:MISSING_FIELD',check(rows[1:]).issues)
        self.assertIn('ROA:DUPLICATE_FIELD',check(rows+[rows[0]]).issues)
        self.assertIn('NNPA:GNPA:ORDER_REQUIRES_REVIEW',check(alter(rows,'NNPA',value=3.)).issues)
        self.assertIn('CET1:CAR:ORDER_REQUIRES_REVIEW',check(alter(rows,'CET1',value=17.)).issues)
        # Mixed display precision can invert display order without violating exact ordering.
        ambiguous=alter(alter(rows,'NNPA',value=1.0),'GNPA',value=0.98)
        self.assertEqual(check(ambiguous).state,'WITHHELD')
        self.assertIn('NNPA:GNPA:ORDER_REQUIRES_REVIEW',check(ambiguous).issues)
    def test_rights_and_source_flags_are_not_implicit(self):
        r=check(alter(fixture(),'ROE',source_id='',rights_verified=False,evidence_verified=False))
        for reason in ('ROE:SOURCE_MISSING','ROE:RIGHTS_UNVERIFIED','ROE:EVIDENCE_UNVERIFIED'): self.assertIn(reason,r.issues)
    def test_date_only_and_stale(self):
        with self.assertRaises(ValueError): check(fixture(),datetime(2026,12,13))
        self.assertIn('ROA:PERIOD_OUTSIDE_DESIGN_WINDOW',check(fixture(),date(2027,2,13)).issues)
    def test_invalid_or_missing_value(self):
        self.assertIn('ROA:VALUE_MISSING_OR_INVALID',check(alter(fixture(),'ROA',value=None)).issues)
        self.assertIn('GNPA:OUT_OF_RANGE',check(alter(fixture(),'GNPA',value=101)).issues)

if __name__ == '__main__': unittest.main()
