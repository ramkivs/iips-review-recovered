# P2 — precision-aware cross-field ordering experiment

**Isolated synthetic analysis; not a source check, production policy, qualification or score.**

The Python EOD contract compares supplied floating-point values and withholds when the asserted NNPA display exceeds GNPA or CET1 exceeds CAR. Its former `CROSS_FIELD_VIOLATION` label overstated what was known when precision, rounding or aligned definitions are unproved. The synthetic Python checks now say `ORDER_REQUIRES_REVIEW`, and the TypeScript synthetic quarterly spike now withholds on inverted asserted displays before passing inputs to the fictional executor. `EodMetric` still carries no explicit display precision; these checks do not prove issuer error, and non-inverted displays do not prove the invariant. Neither implementation is the disabled production boundary.

`fictional_rounding_order_audit.py` explores a narrower, explicitly fictional assumption: nonnegative, scope-aligned ratios each rounded to nearest at their stated precision. It uses exact `Decimal`, models all possible values using conservative **closed** half-unit intervals, and clips to the fixture's 0–100% range. It reports:

- `FICTIONAL_CONTRADICTION` only when even the over-approximated intervals contain no ordered pair;
- `FICTIONAL_ORDER_CONSISTENT` only when *all* combinations are ordered; and
- `WITHHELD` for overlapping intervals, invalid displays or unverified assumptions.

For example, fictional displays 1.0 and 0.98 at one and two decimal places respectively can arise from exact 0.96 and 0.984. The first display is larger while the underlying first value is smaller: raw display ordering alone cannot prove a contradiction. Closed intervals intentionally over-withhold at tie boundaries; we make no assumption about half-even vs half-up. If an issuer truncates instead of rounds, reports adverse-conservative rounding, or has values outside these assumptions, this model does not apply.

RBI's aligned NPA deduction proof and its positive denominator requirements are documented separately in `P2-PRIMARY-SOURCE-METHODOLOGY-2026-12-13.md`. CET1≤CAR likewise requires aligned scope, reporting date, risk-weighted denominator and components; the mathematical fixture alone establishes none of those. Precision metadata, independent source extraction, policy review and approved display rules are necessary before using any check on actual filings.

`test_fictional_rounding_order_audit.py` covers mixed precision, tie endpoints, invalid decimals, missing assumptions, zero and 100% bounds. The later follow-through changed the synthetic refusal label and added a TypeScript pre-executor review guard, not a precision-aware production policy. The complete pilot Python suite passed **137/137**, and six related TypeScript fixture suites passed **37/37**, including an assertion that inverted fictional values do not reach the injected executor. Legacy timestamp fixtures in the full test run are regression checks only; intraday remains out of scope. No live route or frozen engine was modified.
