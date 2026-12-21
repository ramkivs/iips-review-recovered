"""Standalone-bank, end-of-day candidate contract; synthetic-only, no scoring or admission.

All source and permission flags are caller assertions, not proof. No production imports this module.
"""
from dataclasses import dataclass
from datetime import date
from math import isfinite
from banking_eod_freshness_candidate import classify_eod_quarter
from banking_inputs_candidate import FIELDS

@dataclass(frozen=True)
class EodMetric:
    field: str
    issuer: str
    scope: str
    period_end: date
    publication_date: date | None
    unit: str
    basis: str
    value: float | None
    source_id: str
    evidence_verified: bool
    rights_verified: bool

@dataclass(frozen=True)
class EodContractResult:
    state: str
    issues: tuple[str, ...]


def check_eod_contract(items: list[EodMetric], issuer: str, period_end: date, as_of: date) -> EodContractResult:
    # Validate caller dates even if the input list is empty.
    classify_eod_quarter(period_end, None, as_of)
    if not isinstance(issuer, str) or not issuer.strip():
        raise ValueError('issuer required')
    issues: set[str] = set()
    by_field: dict[str, EodMetric] = {}
    for item in items:
        field = item.field
        if field not in FIELDS:
            issues.add(f'{field}:UNKNOWN_FIELD'); continue
        if field in by_field:
            issues.add(f'{field}:DUPLICATE_FIELD'); continue
        by_field[field] = item
        unit, basis, low, high = FIELDS[field]
        if item.issuer != issuer: issues.add(f'{field}:ISSUER_MISMATCH')
        if item.scope != 'STANDALONE': issues.add(f'{field}:SCOPE_MISMATCH')
        if item.period_end != period_end: issues.add(f'{field}:PERIOD_MISMATCH')
        if item.unit != unit: issues.add(f'{field}:UNIT_MISMATCH')
        if item.basis != basis: issues.add(f'{field}:BASIS_UNVERIFIED_OR_MISMATCH')
        if not isinstance(item.source_id, str) or not item.source_id.strip(): issues.add(f'{field}:SOURCE_MISSING')
        if item.evidence_verified is not True: issues.add(f'{field}:EVIDENCE_UNVERIFIED')
        if item.rights_verified is not True: issues.add(f'{field}:RIGHTS_UNVERIFIED')
        if isinstance(item.value, bool) or not isinstance(item.value, (int, float)) or not isfinite(item.value):
            issues.add(f'{field}:VALUE_MISSING_OR_INVALID')
        elif (low is not None and item.value < low) or (high is not None and item.value > high):
            issues.add(f'{field}:OUT_OF_RANGE')
        try:
            timing = classify_eod_quarter(item.period_end, item.publication_date, as_of)
            if timing.state != 'FRESH_FOR_EOD_DESIGN_ONLY': issues.add(f'{field}:{timing.reason}')
        except (TypeError, ValueError):
            issues.add(f'{field}:INVALID_DATE')
    for name in FIELDS:
        if name not in by_field: issues.add(f'{name}:MISSING_FIELD')
    for low_name, high_name in [('NNPA','GNPA'), ('CET1','CAR')]:
        a, b = by_field.get(low_name), by_field.get(high_name)
        if a and b and a.issuer == b.issuer == issuer and a.scope == b.scope == 'STANDALONE' and a.period_end == b.period_end == period_end:
            if all(isinstance(x,(int,float)) and not isinstance(x,bool) and isfinite(x) for x in (a.value,b.value)) and a.value > b.value:
                # Precision and rounding are absent: this is a review trigger,
                # not proof of a contradictory source or accounting error.
                issues.add(f'{low_name}:{high_name}:ORDER_REQUIRES_REVIEW')
    return EodContractResult('WITHHELD' if issues else 'SYNTHETIC_STRUCTURE_ONLY', tuple(sorted(issues)))
