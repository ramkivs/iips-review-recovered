"""Synthetic end-of-day selection + contract experiment, not a production integration.

Publication dates, completeness, provenance and rights are caller assertions. A supplied
snapshot must retain original and later revisions independently; never overwrite prior values.
"""
from dataclasses import dataclass
from datetime import date, datetime
from banking_eod_contract_candidate import EodMetric, check_eod_contract
from banking_eod_freshness_candidate import classify_eod_quarter

@dataclass(frozen=True)
class Filing:
    issuer: str
    scope: str
    period_end: date
    published_date: date | None
    version_id: str
    items: tuple[EodMetric, ...]

@dataclass(frozen=True)
class Result:
    state: str
    reasons: tuple[str, ...]
    selected_version: str | None = None


def select_and_check(filings: list[Filing], issuer: str, as_of: date, pinned_end: date | None = None) -> Result:
    if not isinstance(issuer, str) or not issuer.strip(): raise ValueError('issuer required')
    if not isinstance(as_of, date) or isinstance(as_of, datetime): raise ValueError('date-only as-of required')
    if pinned_end is not None and (not isinstance(pinned_end, date) or isinstance(pinned_end, datetime)):
        raise ValueError('date-only pinned end required')
    relevant = [f for f in filings if f.issuer == issuer and f.scope == 'STANDALONE' and (pinned_end is None or f.period_end == pinned_end)]
    eligible = []
    for f in relevant:
        if not isinstance(f.version_id, str) or not f.version_id.strip(): return Result('WITHHELD', ('VERSION_ID_MISSING',))
        try: status = classify_eod_quarter(f.period_end, f.published_date, as_of)
        except (ValueError, TypeError): return Result('WITHHELD', ('INVALID_DATE',))
        if status.reason in ('PUBLICATION_DATE_UNKNOWN', 'PUBLICATION_BEFORE_PERIOD_END'):
            return Result('WITHHELD', (status.reason,))
        if status.reason in ('FUTURE_PERIOD', 'NOT_YET_PUBLIC'): continue
        eligible.append((f, status))
    if not eligible: return Result('WITHHELD', ('NO_ELIGIBLE_PERIOD',))
    latest = max(f.period_end for f, _ in eligible)
    versions = [(f, s) for f, s in eligible if f.period_end == latest]
    # Even a later public revision is not selected without governed revision semantics.
    if len(versions) != 1: return Result('WITHHELD', ('AMBIGUOUS_PUBLIC_VERSIONS',))
    filing, freshness = versions[0]
    if freshness.state != 'FRESH_FOR_EOD_DESIGN_ONLY': return Result('WITHHELD', (freshness.reason,))
    # Metrics may come from independently published documents. This snapshot's own
    # availability still gates the complete bundle, independently of field dates.
    result = check_eod_contract(list(filing.items), issuer, filing.period_end, as_of)
    if result.issues: return Result('WITHHELD', result.issues)
    return Result('SYNTHETIC_STRUCTURE_ONLY', ('NOT_QUALIFIED',), filing.version_id)
