import unittest
from datetime import date, datetime, timedelta, timezone
from banking_freshness_candidate import Observation, classify

UTC = timezone.utc

def dt(day, hour=0):
    return datetime.fromisoformat(day).replace(hour=hour, tzinfo=UTC)

class FreshnessCandidateTest(unittest.TestCase):
    def test_quarter_fresh_and_asof_filing_inclusive(self):
        o=Observation(date(2026,9,30),dt('2026-10-17',8),'QUARTER')
        self.assertEqual(classify(o,dt('2026-10-17',8)).state,'FRESH')
        self.assertEqual(classify(o,dt('2026-10-17',7)).reason,'NOT_YET_PUBLIC')
    def test_quarter_window_boundary(self):
        end=date(2026,9,30); o=Observation(end,dt('2026-10-17'),'QUARTER')
        self.assertEqual(classify(o,datetime.combine(end+timedelta(days=135),datetime.min.time(),UTC)).state,'FRESH')
        self.assertEqual(classify(o,datetime.combine(end+timedelta(days=136),datetime.min.time(),UTC)).state,'STALE')
    def test_annual_context_only_freshness(self):
        end=date(2026,3,31);o=Observation(end,dt('2026-05-01'),'ANNUAL')
        self.assertEqual(classify(o,datetime.combine(end+timedelta(days=450),datetime.min.time(),UTC)).state,'FRESH')
        self.assertEqual(classify(o,datetime.combine(end+timedelta(days=451),datetime.min.time(),UTC)).state,'STALE')
    def test_future_end(self):
        self.assertEqual(classify(Observation(date(2027,1,1),dt('2027-01-02'),'QUARTER'),dt('2026-12-13')).reason,'FUTURE_PERIOD')
    def test_release_before_period_end(self):
        self.assertEqual(classify(Observation(date(2026,9,30),dt('2026-09-29'),'QUARTER'),dt('2026-12-13')).reason,'AVAILABILITY_BEFORE_PERIOD_END')
    def test_unknown_timezone_rejected(self):
        with self.assertRaises(ValueError): classify(Observation(date(2026,9,30),datetime(2026,10,17),'QUARTER'),dt('2026-12-13'))
        with self.assertRaises(ValueError): classify(Observation(date(2026,9,30),dt('2026-10-17'),'QUARTER'),datetime(2026,12,13))
    def test_ist_day_boundary(self):
        o=Observation(date(2026,9,30),datetime(2026,9,29,19,0,tzinfo=UTC),'QUARTER')
        self.assertEqual(classify(o,datetime(2026,9,29,19,1,tzinfo=UTC)).state,'FRESH')
    def test_unknown_kind_refused(self):
        with self.assertRaises(ValueError): classify(Observation(date(2026,9,30),dt('2026-10-17'),'TTM'),dt('2026-12-13')) # type: ignore[arg-type]

if __name__=='__main__': unittest.main()
