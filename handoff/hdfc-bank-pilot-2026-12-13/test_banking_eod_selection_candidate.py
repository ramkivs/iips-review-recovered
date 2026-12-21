import unittest
from dataclasses import replace
from datetime import date, datetime
from banking_eod_selection_candidate import Filing, select_and_check
from test_banking_eod_contract_candidate import fixture, END, PUBLIC, ASOF


def sample(): return Filing('fictional','STANDALONE',END,PUBLIC,'original',tuple(fixture()))
def choose(rows, asof=ASOF, pinned=None): return select_and_check(rows,'fictional',asof,pinned)

class SelectionTests(unittest.TestCase):
    def test_complete_and_same_day_eod(self):
        for day in (PUBLIC, ASOF):
            r=choose([sample()], day)
            self.assertEqual((r.state,r.selected_version),('SYNTHETIC_STRUCTURE_ONLY','original'))
    def test_future_restatement_does_not_change_earlier_result(self):
        restated=replace(sample(),version_id='revised',published_date=date(2026,12,14))
        self.assertEqual(choose([restated,sample()]).selected_version,'original')
        self.assertEqual(choose([restated,sample()],date(2026,12,14)).reasons,('AMBIGUOUS_PUBLIC_VERSIONS',))
    def test_same_day_versions_ambiguous_not_arbitrarily_ordered(self):
        self.assertEqual(choose([sample(),replace(sample(),version_id='revision')]).reasons,('AMBIGUOUS_PUBLIC_VERSIONS',))
    def test_unknown_publication_refuses_even_if_original_present(self):
        self.assertEqual(choose([sample(),replace(sample(),version_id='unknown',published_date=None)]).reasons,('PUBLICATION_DATE_UNKNOWN',))
    def test_field_date_is_checked_independently(self):
        f=sample(); items=list(f.items); items[0]=replace(items[0],publication_date=date(2026,12,14))
        self.assertIn('ROA:NOT_YET_PUBLIC',choose([replace(f,items=tuple(items))]).reasons)
    def test_other_scope_does_not_contaminate(self):
        self.assertEqual(choose([sample(),replace(sample(),scope='CONSOLIDATED')]).selected_version,'original')
    def test_mislabeled_field_inside_standalone_bundle_refuses(self):
        f=sample(); items=list(f.items); items[0]=replace(items[0],scope='CONSOLIDATED')
        self.assertIn('ROA:SCOPE_MISMATCH',choose([replace(f,items=tuple(items))]).reasons)
    def test_pinned_period_does_not_fall_back(self):
        self.assertEqual(choose([sample()],pinned=date(2026,6,30)).reasons,('NO_ELIGIBLE_PERIOD',))
    def test_latest_public_stale_and_bad_dates_refused(self):
        self.assertEqual(choose([sample()],date(2027,2,13)).reasons,('PERIOD_OUTSIDE_DESIGN_WINDOW',))
        self.assertEqual(choose([replace(sample(),published_date=date(2026,9,29))]).reasons,('PUBLICATION_BEFORE_PERIOD_END',))
        with self.assertRaises(ValueError): choose([sample()],datetime(2026,12,13))
    def test_incomplete_newer_period_no_fallback(self):
        old=replace(sample(),period_end=date(2026,6,30),version_id='old')
        new=replace(sample(),items=sample().items[1:])
        self.assertIn('ROA:MISSING_FIELD',choose([old,new]).reasons)
    def test_rights_are_explicit_assertions(self):
        f=sample(); items=list(f.items); items[0]=replace(items[0],rights_verified=False)
        self.assertIn('ROA:RIGHTS_UNVERIFIED',choose([replace(f,items=tuple(items))]).reasons)

if __name__ == '__main__': unittest.main()
