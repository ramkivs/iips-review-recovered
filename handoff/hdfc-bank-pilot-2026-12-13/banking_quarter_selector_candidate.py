"""Isolated design experiment; never imported by production. Not source admission or qualification."""
from dataclasses import dataclass
from datetime import date, datetime
from banking_freshness_candidate import Observation, classify

@dataclass(frozen=True)
class Filing:
    issuer: str
    scope: str
    kind: str
    period_end: date
    available_at: datetime
    ref: str

@dataclass(frozen=True)
class Selection:
    state: str
    reason: str
    selected: Filing | None = None


def select_quarter(filings: list[Filing], issuer: str, as_of: datetime,
                   pinned_end: date | None = None) -> Selection:
    """Select only public standalone quarters. Ambiguous revisions refuse; never mix scopes.

    Supplied timestamps are hypothetical until independently evidenced. No fallback from
    a stale latest eligible quarter, and no claim about completeness of the source feed.
    """
    if not issuer or not isinstance(as_of, datetime) or as_of.tzinfo is None or as_of.utcoffset() is None:
        raise ValueError('issuer and timezone-aware as_of required')
    if pinned_end is not None and (not isinstance(pinned_end, date) or isinstance(pinned_end, datetime)):
        raise ValueError('pinned_end must be a date')
    candidates = []
    for filing in filings:
        if filing.issuer != issuer or filing.scope != 'STANDALONE' or filing.kind != 'QUARTER':
            continue
        if not filing.ref:
            raise ValueError('source ref required')
        status = classify(Observation(filing.period_end, filing.available_at, 'QUARTER'), as_of)
        if status.reason in ('FUTURE_PERIOD', 'AVAILABILITY_BEFORE_PERIOD_END'):
            return Selection('WITHHELD', 'INVALID_CHRONOLOGY')
        if status.reason == 'NOT_YET_PUBLIC':
            continue
        if pinned_end is None or filing.period_end == pinned_end:
            candidates.append((filing, status))
    if not candidates:
        return Selection('WITHHELD', 'NO_ELIGIBLE_PERIOD')
    latest = max(f.period_end for f, _ in candidates)
    chosen = [(f, s) for f, s in candidates if f.period_end == latest]
    if len(chosen) != 1:
        return Selection('WITHHELD', 'AMBIGUOUS_REVISION')
    filing, status = chosen[0]
    if status.state != 'FRESH':
        return Selection('WITHHELD', 'STALE_PERIOD')
    return Selection('SELECTED_FOR_DESIGN_ONLY', 'NOT_QUALIFIED', filing)
