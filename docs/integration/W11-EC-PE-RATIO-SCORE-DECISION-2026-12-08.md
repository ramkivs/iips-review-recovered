# W11-EC — Separate Score-Methodology Decision: `UM-PE-RATIO` Band Scores

**Decision ID:** `PA-W11-SCORE-04`
**Authority Action ID:** `IRR-W11-UTIL-PERATIO-SCORES-2026-12-08`
**Deciding Authority:** Ramki — sole owner, sole user, Principal / Program Authority
**Date (UTC):** 2026-12-08
**Baseline:** `6b91527` · branch `arena/04f25b84-iips-review-recovered` · PR #699 OPEN, unmerged

---

## 1. What this decision is, and what it is not

This is a **separate score-methodology decision**. It fixes the four numeric band scores for the
`UM-PE-RATIO` family, on boundaries that were already approved.

**It is not `PA-PH-A-05`.** `PA-PH-A-05 §11.1(5)` approved the boundaries and explicitly withheld the
scores:

> Add dedicated Utilities **`UM-PE-RATIO`** calibration bands in the `v3.0.0` calibration — **`<12x`**,
> **`12–18x`**, **`18–25x`**, **`>25x`**. **No numeric band scores are inferred or added by this ruling**;
> any band scores require separate authorization.

`§11.2` repeats that implementation of `UM-PE-RATIO` band scores was withheld pending separate
authorisation. **This decision is that authorisation and nothing more.** These scores were **not** approved
by `PA-PH-A-05`, and no record in this repository may say they were. `PA-PH-A-05` is left byte-identical
and is not reopened, reinterpreted or expanded.

## 2. The authorised scores (descending)

Boundaries are transcribed unchanged from `PA-PH-A-05 §11.1(5)`. Only the scores are new.

| band | score |
| :--- | ---: |
| `<12x` | **90** |
| `12–<18x` | **75** |
| `18–25x` | **55** |
| `>25x` | **30** |

**Boundary semantics preserved exactly.** Intervals are half-open on the lower bound, matching every
existing v3 band family (`["range", lo, hi, score]` is `lo ≤ x < hi`). Therefore `12x` scores 75, `18x`
scores 55 and `25x` scores 55. Verified at `11.99 / 12 / 17.99 / 18 / 24.99 / 25 / 25.01` in
`tests/investment/g3-utilities-peratio.test.ts`.

**Direction.** The ladder is **descending**: a cheaper earnings multiple scores higher. This matches the
item register for input `028` (`W10-PHASEA-QGAP2-QGAP3-PA-DECISION-PACKET-2026-12-04.md` L102:

> dedicated `UM-PE-RATIO` **descending** bands (`<12:90, 12-18:75, 18-25:55, >25:30`)

), every existing v3 valuation family (`CM-009-valuation` `<12 → 90`; `MM-008` `<5/<8 → 90`), and the
purpose of the row, which exists to remove the defect recorded at `W10-62-INPUT-PA-DECISION-DOCKET-
2026-12-04.md` L380 — that `peRatio` was wired into the `UM-003-leverage` family, *"so any normal utility
trading at `10–30× P/E` scores `30` (floor!)"*.

The ascending ladder proposed in `W11-EB` §7(b) was **considered and declined by the PA**; it is recorded
here only as the rejected alternative. It is not authorised and must not be implemented.

## 3. What is unchanged

- **Metric and formula:** `PE_RATIO_X` = `(R-6 price × SHARES_OUTSTANDING) ÷ NET_PROFIT_ATTRIBUTABLE_TO_OWNERS`,
  per `PA-PH-A-05 §11.1(2)`.
- **Refusal rules, unchanged and not weakened** (`§11.1(4)`): earnings `<= 0` are refused — zero with
  `FIELD_ZERO_DENOMINATOR`, negative with `FIELD_NEGATIVE_BASE`. No sign-flip, no absolute value, no floor
  substitution, no neutral fallback. `SHARES_OUTSTANDING` closing only; **no diluted-shares fallback**
  (`§11.1(3)`).
- **Scope:** `sector.utilities::peRatio` (input `028`) only. The shared non-Batch-4 input `033`
  (`sector.consumer::peRatio`) is **not** touched — no `G-3.Consumer` tranche is authorised.
- **No other band, sector, selector, taxonomy, registry, certification or routing change.**

## 4. Consequences recorded

- Authorises exactly the four integers above, for one calibration file, in one additive `v3.0.0`
  generation.
- Grants **no** certification, registration, live qualification or routing. The Utilities v3 generation
  ships `PENDING_VERIFICATION`, `liveQualificationAllowed: false`, `certified: false`.
- Does not resolve `Q-GAP-3` Utilities segment selectors.
- Does not move `AU-002` (`CONFLICT`), `AU-007` (`UNMAPPED`), the 2 blocked Auto inputs, any GRA row, or
  the `PA-B4-QUAL-01` Option `Q-1` `NOT PASSED` lock.

---

## 5. Mapping status — `CONFLICT → DERIVED`, and why not `MAPPED`

The implementation grant described the transition as `CONFLICT → MAPPED`. A **`DERIVED`** transition was
implemented instead, because `MAPPED` is not a lawful state for this row and the difference is enforced by
the test suite:

- `tests/investment/w10IssuerEngineMapping.test.ts` (`'MAPPED selectors are the only enum mappings, and
  DERIVED fields name a closed derivation'`) asserts that a `MAPPED` row whose source is not an
  `OPERATING_METRIC` must be an enum selector kind (`ISSUER_SUBSECTOR`, `ISSUER_ARCHETYPE`, …) **and** must
  carry `engineUnit: 'ENUM'`. A `MAPPED` row sourced from `PE_RATIO_X` would therefore **fail**.
- The registry has **zero** derivation-sourced `MAPPED` rows against **52** derivation-sourced `DERIVED`
  rows. `MAPPED` means "the value is read from a canonical operating-metric record"; `DERIVED` means "the
  value is computed by a named closed derivation". `peRatio` is the latter.
- The direct precedent is the completed `G-3.Materials` tranche, which moved `MM-004` and `MM-008` from
  `CONFLICT` to **`DERIVED`** against `ROCE_CLOSING_PCT` and `EV_TO_TRAILING_EBITDA_X`.

`DERIVED` is the stronger of the two states — it names the derivation and enumerates its required inputs —
so nothing is weakened. The transition is recorded in `W11-ED` and is **not** asserted to be `MAPPED`
anywhere.
