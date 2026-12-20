import unittest
from datetime import date, datetime, timezone
from dataclasses import replace
from banking_quarter_selector_candidate import Filing, select_quarter

UTC = timezone.utc
NOW = datetime(2026, 12, 13, 12, tzinfo=UTC)
F = Filing('fictional', 'STANDALONE', 'QUARTER', date(2026, 9, 30), datetime(2026, 10, 17, 10, tzinfo=UTC), 'fictional-ref')

class SelectorTests(unittest.TestCase):
    def select(self, records, pinned=None):
        return select_quarter(records, 'fictional', NOW, pinned)

    def test_scope_and_issuer_are_filtered_not_mixed(self):
        other = [replace(F, scope='CONSOLIDATED'), replace(F, issuer='other')]
        self.assertEqual(self.select(other + [F]).selected, F)
        self.assertEqual(self.select(other).reason, 'NO_ELIGIBLE_PERIOD')

    def test_quarter_does_not_fall_back_to_annual(self):
        self.assertEqual(self.select([replace(F, kind='ANNUAL')]).reason, 'NO_ELIGIBLE_PERIOD')

    def test_pinned_date_never_substitutes(self):
        self.assertEqual(self.select([F], date(2026, 6, 30)).reason, 'NO_ELIGIBLE_PERIOD')
        self.assertEqual(self.select([F], F.period_end).selected, F)

    def test_later_unpublished_revision_is_not_used(self):
        later = replace(F, available_at=datetime(2026, 12, 14, tzinfo=UTC), ref='revision')
        self.assertEqual(self.select([F, later]).selected, F)

    def test_ambiguous_public_revisions_refuse(self):
        self.assertEqual(self.select([F, replace(F, ref='revision')]).reason, 'AMBIGUOUS_REVISION')

    def test_invalid_chronology_refuses(self):
        bad = replace(F, available_at=datetime(2026, 9, 29, tzinfo=UTC))
        self.assertEqual(self.select([bad]).reason, 'INVALID_CHRONOLOGY')

    def test_stale_and_boundary(self):
        boundary = replace(F, period_end=date(2026, 7, 31), available_at=datetime(2026, 8, 1, tzinfo=UTC))
        older = replace(boundary, period_end=date(2026, 7, 30))
        self.assertEqual(self.select([boundary]).state, 'SELECTED_FOR_DESIGN_ONLY')
        self.assertEqual(self.select([older]).reason, 'STALE_PERIOD')

    def test_latest_eligible_and_missing_ref(self):
        prior = replace(F, period_end=date(2026, 6, 30), available_at=datetime(2026, 8, 1, tzinfo=UTC))
        self.assertEqual(self.select([prior, F]).selected, F)
        with self.assertRaises(ValueError): self.select([replace(F, ref='')])

    def test_naive_as_of_rejected(self):
        with self.assertRaises(ValueError): select_quarter([], 'fictional', datetime(2026, 12, 13))

if __name__ == '__main__': unittest.main()
