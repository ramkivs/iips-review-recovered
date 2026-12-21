"""Synthetic Banking candidate contract. Isolated: not qualification, scoring or source admission.

Caller assertions about evidence, basis, and permissions must be independently governed;
this experiment cannot authenticate them. No production module imports this file.
"""
from dataclasses import dataclass
from datetime import date, datetime
from math import isfinite
from banking_freshness_candidate import Observation, classify

# Exact conventions are design candidates, NOT calibrated/approved policy.
FIELDS = {
    'ROA': ('PERCENT', 'REPORTED_ANNUALIZED_AVERAGE_ASSETS', None, None),
    'ROE': ('PERCENT', 'REPORTED_ANNUALIZED_AVERAGE_EQUITY', None, None),
    'NIM': ('PERCENT', 'REPORTED_ANNUALIZED_AVERAGE_INTEREST_EARNING_ASSETS', -10, 25),
    'CASA': ('PERCENT', 'PERIOD_END_CASA_TO_DEPOSITS', 0, 100),
    'GNPA': ('PERCENT', 'PERIOD_END_GROSS_NPA_TO_GROSS_ADVANCES', 0, 100),
    'NNPA': ('PERCENT', 'PERIOD_END_NET_NPA_TO_NET_ADVANCES', 0, 100),
    'CET1': ('PERCENT', 'PERIOD_END_CET1_TO_RWA', 0, 60),
    'CAR': ('PERCENT', 'PERIOD_END_TOTAL_CAPITAL_TO_RWA', 0, 80),
}

@dataclass(frozen=True)
class Input:
    field: str
    issuer: str
    scope: str
    period_end: date
    available_at: datetime
    value: float | None
    unit: str
    basis: str
    source_ref: str
    source_sha256: str
    evidence_verified: bool
    rights_verified: bool

@dataclass(frozen=True)
class Result:
    state: str
    issues: tuple[str, ...]


def check_inputs(items: list[Input], issuer: str, quarter_end: date, as_of: datetime) -> Result:
    """Refuse incomplete, mixed, unknown or conflicting inputs; synthetic caller data only.

    A structurally valid result is NOT evidence of an actual source, methodology approval,
    calibration, a current-quarter selection, identity resolution or readiness to score.
    """
    if not issuer or not isinstance(quarter_end, date) or isinstance(quarter_end, datetime):
        raise ValueError('issuer and quarter-end date required')
    if not isinstance(as_of, datetime) or as_of.tzinfo is None or as_of.utcoffset() is None:
        raise ValueError('aware as_of required')
    issues: set[str] = set()
    by_field: dict[str, Input] = {}
    for item in items:
        if item.field not in FIELDS:
            issues.add(f'{item.field}:UNKNOWN_FIELD')
            continue
        if item.field in by_field:
            issues.add(f'{item.field}:DUPLICATE_FIELD')
            continue
        by_field[item.field] = item
        field = item.field
        unit, basis, low, high = FIELDS[field]
        if item.issuer != issuer: issues.add(f'{field}:ISSUER_MISMATCH')
        if item.scope != 'STANDALONE': issues.add(f'{field}:SCOPE_MISMATCH')
        if item.period_end != quarter_end: issues.add(f'{field}:PERIOD_MISMATCH')
        if item.unit != unit: issues.add(f'{field}:UNIT_MISMATCH')
        if item.basis != basis: issues.add(f'{field}:BASIS_UNVERIFIED_OR_MISMATCH')
        if (not isinstance(item.source_ref, str) or not item.source_ref.strip() or
                not isinstance(item.source_sha256, str) or len(item.source_sha256) != 64 or
                any(c not in '0123456789abcdef' for c in item.source_sha256)):
            issues.add(f'{field}:SOURCE_IDENTITY_INVALID')
        if item.evidence_verified is not True: issues.add(f'{field}:EVIDENCE_UNVERIFIED')
        if item.rights_verified is not True: issues.add(f'{field}:RIGHTS_UNVERIFIED')
        if isinstance(item.value, bool) or not isinstance(item.value, (int, float)) or not isfinite(item.value):
            issues.add(f'{field}:VALUE_MISSING_OR_INVALID')
        elif (low is not None and item.value < low) or (high is not None and item.value > high):
            issues.add(f'{field}:OUT_OF_RANGE')
        try:
            freshness = classify(Observation(item.period_end, item.available_at, 'QUARTER'), as_of)
            if freshness.state != 'FRESH': issues.add(f'{field}:{freshness.reason}')
        except (TypeError, ValueError, AttributeError):
            issues.add(f'{field}:INVALID_TIMESTAMP_OR_PERIOD')
    for field in FIELDS:
        if field not in by_field: issues.add(f'{field}:MISSING_FIELD')
    # Check only comparable, validly identified records; other issues still refuse the batch.
    for lo, hi in [('NNPA', 'GNPA'), ('CET1', 'CAR')]:
        a, b = by_field.get(lo), by_field.get(hi)
        if a and b and a.issuer == b.issuer == issuer and a.scope == b.scope == 'STANDALONE' and a.period_end == b.period_end == quarter_end:
            if all(isinstance(v, (int, float)) and not isinstance(v, bool) and isfinite(v) for v in (a.value, b.value)) and a.value > b.value:
                # Display precision, rounding and full alignment are not proven.
                issues.add(f'{lo}:{hi}:ORDER_REQUIRES_REVIEW')
    return Result('WITHHELD' if issues else 'SYNTHETIC_STRUCTURE_ONLY', tuple(sorted(issues)))
