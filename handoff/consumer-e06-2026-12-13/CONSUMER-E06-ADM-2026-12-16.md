# Governance Determination: Consumer V3 (3.0.0) E-06 Admission & Freeze

**Determination ID:** `CONSUMER-E06-ADM-2026-12-16`  
**Status:** Conditional Admission Approved for Freeze Execution (`E-06`)  
**Cutoff Date:** `2026-12-04` (Historical Observation-Specific Policy; Distinct from Live 200-Day Valuation Freshness)

## 1. Locked Numeric & Provenance Baseline

- **Archive Integrity:** All 30 archived PDFs verified via SHA-256 (`SHA256SUMS.txt`).
- **Population Arithmetic:** `43/43` populated candidate metrics reconciled across all 14 records (`consumer-remaining-population-pdf-check.json`, `consumer-population-estimate-ledger.json`).
- **Raw-Input Audit Gate:** `53/248` (`21.37%`) distinct 1-to-1 leaf occurrences independently verified at `100%` (`0` difference) agreement, exceeding the `>= 20.0%` (`>= 50/248`) audit floor (`consumer-e06-closure-check.json`).

## 2. Explicit Dispositions for Remaining Blocker Codes

1. **`HISTORICAL_AS_OF_AND_DISSEMINATION`:** Approved under the Consumer V3 historical observation policy (`48`-month acquisition window + source dissemination on or before the shared `2026-12-04` working observation cutoff). Live 200-day valuation freshness is explicitly separated and not applied to historical `as-of` admission. Britannia's archived PDFs are pinned by exact SHA-256 without backdating July vs. September filenames.
2. **`RECORD_AUDIT_AND_CLASSIFICATION`:** The 3-record sample (`HUL`, `Asian Paints`, `Britannia`) is closed via `12/12` metric reconciliation and `53/248` (`21.37%`) leaf-level audit verification. The 14 `segment` and `businessModel` classifications (`PILOT_ASSUMPTION`, including the 2 group-source supported segments, Jubilant's continuing-operations scope, and HUL's printed-rate precision) are admitted with explicit record-level metadata qualifications rather than silent alteration.
3. **`GENUINE_RECORD_NA`:** Waived for E-06 entry. The 14-record pool legitimately contains `0` genuine record-level `NOT_APPLICABLE` entries; the `55` missing values and structural engine `NA`s remain explicitly un-recoded (`fail-closed`) rather than relabeled to satisfy a synthetic floor.
4. **`ESTIMATED_OBSERVATIONS_UNKNOWN`:** Resolved as `0` synthetic pipeline imputations across the `42` unconditional metrics and `1` explicitly qualified HUL P/E observation (`51.835968x`).
5. **`HUL_ACTION_UNIVERSE`:** Admitted with explicit disclosure: FY25 annual report dissemination (`29 May 2025`) precedes the `30 May 2025` BSE close (`₹2,349.35`), the staged NSE action screen shows zero HUL equity ex-date rows in `(2025-03-31, 2025-05-30]`, and FY26 consolidated AR p. 200 corroborates unchanged share count (`2,349,591,262`) through FY26.
