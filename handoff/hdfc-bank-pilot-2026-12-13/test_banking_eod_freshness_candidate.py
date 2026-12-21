import unittest
from datetime import date, datetime, timedelta, timezone
from banking_eod_freshness_candidate import classify_eod_quarter

END = date(2026, 9, 30)
PUB = date(2026, 10, 17)
class EodTests(unittest.TestCase):
    def test_same_publication_date_is_eod_only(self):
        self.assertEqual(classify_eod_quarter(END, PUB, PUB).state, 'FRESH_FOR_EOD_DESIGN_ONLY')
        self.assertEqual(classify_eod_quarter(END, PUB, PUB).reason, 'NOT_QUALIFIED')
    def test_published_next_day_refused(self):
        self.assertEqual(classify_eod_quarter(END, PUB, PUB-timedelta(days=1)).reason, 'NOT_YET_PUBLIC')
    def test_restated_next_day_cannot_enter_earlier_asof(self):
        self.assertEqual(classify_eod_quarter(END, date(2026, 12, 14), date(2026, 12, 13)).reason, 'NOT_YET_PUBLIC')
    def test_unknown_publication_date_refused(self):
        self.assertEqual(classify_eod_quarter(END, None, date(2026, 12, 13)).reason, 'PUBLICATION_DATE_UNKNOWN')
    def test_135_inclusive_136_stale(self):
        self.assertEqual(classify_eod_quarter(END, PUB, END+timedelta(days=135)).state, 'FRESH_FOR_EOD_DESIGN_ONLY')
        self.assertEqual(classify_eod_quarter(END, PUB, END+timedelta(days=136)).state, 'STALE')
    def test_future_period_and_invalid_chronology(self):
        self.assertEqual(classify_eod_quarter(END, PUB, END-timedelta(days=1)).reason, 'FUTURE_PERIOD')
        self.assertEqual(classify_eod_quarter(END, END-timedelta(days=1), PUB).reason, 'PUBLICATION_BEFORE_PERIOD_END')
    def test_timestamps_are_not_silently_converted(self):
        with self.assertRaises(ValueError): classify_eod_quarter(END, PUB, datetime(2026, 10, 17, tzinfo=timezone.utc))
        with self.assertRaises(ValueError): classify_eod_quarter(END, datetime(2026, 10, 17, tzinfo=timezone.utc), PUB)

if __name__ == '__main__': unittest.main()
