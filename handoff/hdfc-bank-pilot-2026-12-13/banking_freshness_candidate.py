"""PILOT ONLY: candidate freshness classification, not qualification or scoring.

Fictional, caller-supplied observations only; explicit scope/period/rights/metric
validation is outside this demonstrator. No production policy is modified.
"""
from dataclasses import dataclass
from datetime import date, datetime, timedelta, timezone
from typing import Literal

Kind = Literal['QUARTER', 'ANNUAL']
# Proposal only: 90-day quarter + 45 days publication allowance; annual history
# is context, not a substitute for a current quarter. Neither is production policy.
WINDOW_DAYS = {'QUARTER': 135, 'ANNUAL': 450}

@dataclass(frozen=True)
class Observation:
    period_end: date
    available_at: datetime
    kind: Kind

@dataclass(frozen=True)
class Classification:
    state: str
    reason: str
    age_days: int | None


def classify(obs: Observation, as_of: datetime) -> Classification:
    if obs.kind not in WINDOW_DAYS:
        raise ValueError('unsupported period kind')
    if not isinstance(obs.period_end, date) or isinstance(obs.period_end, datetime):
        raise ValueError('period_end must be a date')
    if not isinstance(as_of, datetime) or not isinstance(obs.available_at, datetime):
        raise ValueError('availability and as_of timestamps required')
    if as_of.tzinfo is None or as_of.utcoffset() is None or obs.available_at.tzinfo is None or obs.available_at.utcoffset() is None:
        raise ValueError('timestamps must be timezone-aware')
    now = as_of.astimezone(timezone.utc)
    released = obs.available_at.astimezone(timezone.utc)
    # Fiscal periods are Indian-market dates; compare by IST calendar date.
    ist = timezone(timedelta(hours=5, minutes=30))
    if obs.period_end > now.astimezone(ist).date():
        return Classification('WITHHELD', 'FUTURE_PERIOD', None)
    if obs.period_end > released.astimezone(ist).date():
        return Classification('WITHHELD', 'AVAILABILITY_BEFORE_PERIOD_END', None)
    if released > now:
        return Classification('WITHHELD', 'NOT_YET_PUBLIC', None)
    age = (now.astimezone(ist).date() - obs.period_end).days
    if age > WINDOW_DAYS[obs.kind]:
        return Classification('STALE', 'PERIOD_OUTSIDE_CANDIDATE_WINDOW', age)
    return Classification('FRESH', 'WITHIN_CANDIDATE_WINDOW_ONLY', age)
