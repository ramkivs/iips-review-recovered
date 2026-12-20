"""Long-term pilot design: calendar-date / end-of-day classification, never a live rule.

Caller supplies an independently verified Indian-market public-availability DATE; this module
cannot verify the date or rights. A same-day source is eligible only for an explicitly end-of-day
view, with no claim it was available at an earlier time or that trading was possible that day.
"""
from dataclasses import dataclass
from datetime import date, datetime

@dataclass(frozen=True)
class EodResult:
    state: str
    reason: str
    age_days: int | None = None


def classify_eod_quarter(period_end: date, published_date: date | None, as_of_date: date) -> EodResult:
    for value in (period_end, as_of_date):
        if not isinstance(value, date) or isinstance(value, datetime):
            raise ValueError('period end and as-of must be calendar dates, not timestamps')
    if published_date is None:
        return EodResult('WITHHELD', 'PUBLICATION_DATE_UNKNOWN')
    if not isinstance(published_date, date) or isinstance(published_date, datetime):
        raise ValueError('publication date must be a calendar date')
    if period_end > as_of_date:
        return EodResult('WITHHELD', 'FUTURE_PERIOD')
    if published_date < period_end:
        return EodResult('WITHHELD', 'PUBLICATION_BEFORE_PERIOD_END')
    if published_date > as_of_date:
        return EodResult('WITHHELD', 'NOT_YET_PUBLIC')
    age = (as_of_date - period_end).days
    if age > 135:
        return EodResult('STALE', 'PERIOD_OUTSIDE_DESIGN_WINDOW', age)
    return EodResult('FRESH_FOR_EOD_DESIGN_ONLY', 'NOT_QUALIFIED', age)
