"""Fictional-only interval analysis; no qualification, source or production routing.

For demonstration, assume nonnegative exact ratios rounded to nearest at each
stated decimal precision; model both half-step endpoints as inclusive, even where
a real tie-breaking rule would exclude one. This deliberately over-approximates
possible values. It does not establish rounding rules or aligned source definitions.
"""
from dataclasses import dataclass
from decimal import Decimal, InvalidOperation, localcontext
import re

@dataclass(frozen=True)
class Display:
    value: str
    places: int

@dataclass(frozen=True)
class OrderAudit:
    state: str
    reason: str


def interval(display: Display):
    if not isinstance(display, Display) or not isinstance(display.places, int) or isinstance(display.places, bool) or not 0 <= display.places <= 6:
        raise ValueError('INVALID_PRECISION')
    if not isinstance(display.value, str) or not re.fullmatch(r'(?:0|[1-9][0-9]{0,2})(?:\.[0-9]+)?', display.value):
        raise ValueError('INVALID_DECIMAL')
    decimal_part=display.value.partition('.')[2]
    if len(decimal_part) != display.places:
        raise ValueError('PRECISION_MISMATCH')
    try:
        with localcontext() as ctx:
            ctx.prec=32
            value=Decimal(display.value)
            if value > Decimal('100'): raise ValueError('OUT_OF_RANGE')
            half=Decimal(5).scaleb(-display.places-1)
            return max(Decimal(0),value-half), min(Decimal(100),value+half)
    except InvalidOperation as exc:
        raise ValueError('INVALID_DECIMAL') from exc


def audit_order(lower: Display, upper: Display, *, assumptions: str) -> OrderAudit:
    """Check *assumed* lower <= upper without accepting the underlying ratios.

    Only an explicitly fictional scenario is accepted, and even a consistent
    interval says nothing about observed issuer data or policy approval.
    """
    if assumptions != 'FICTIONAL_ALIGNED_NONNEGATIVE_NEAREST_ROUNDING':
        return OrderAudit('WITHHELD','ASSUMPTIONS_UNVERIFIED')
    try: lo_low,lo_high=interval(lower); hi_low,hi_high=interval(upper)
    except (ValueError, TypeError, AttributeError): return OrderAudit('WITHHELD','INVALID_DISPLAY')
    if lo_low > hi_high:
        return OrderAudit('FICTIONAL_CONTRADICTION','NO_ORDERED_VALUES_IN_CONSERVATIVE_INTERVALS')
    if lo_high <= hi_low:
        return OrderAudit('FICTIONAL_ORDER_CONSISTENT','ALL_VALUES_ORDERED_UNDER_ASSERTED_ASSUMPTIONS')
    return OrderAudit('WITHHELD','ROUNDING_INTERVALS_OVERLAP')
