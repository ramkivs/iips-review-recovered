# Consumer E-06 — disposition and attempted freeze

**Result: NOT ENTERED. No frozen dataset exists.** The command `python -B scripts/consumer_freeze_e06.py --write` returned exit 1 and wrote no dataset or state. It is a pre-write guard, **not an implemented successful freeze writer**. There is no approval step.

## Locked checks retained

- 14 observations, 43/43 numerical matches, 53/248 individual modeled raw terms (21.37%) at exact agreement, and 30 verified PDF hashes are read as pinned artifacts, not recalculated in this pass.
- The per-record ledger `consumer-e06-disposition-check.json` preserves each candidate label, all seven present/missing metric dispositions, source/seal references, sample membership and known qualifications. These are evidence dispositions, not automatic admission decisions.
- The candidate records **2026-12-04 as a qualified shared working observation cutoff**. Distinct per-record dates are not required, but source-specific dissemination at or before the applicable as-of is not established across the population. The diagnostic September replays are not filing dates. The 200-day live freshness rule is separate and unchanged.
- HUL FY25: the pinned screen contains no in-window HUL equity ex-date, but its action universe is unknown; the FY26 statement that 2,349,591,262 shares were unchanged is retrospective. The 30 May 2025 price is ₹2,349.35 and total-owner-earnings P/E is 51.835968×. The issuer/BSE May 29 annual report leads are not archived/byte-bound dissemination evidence.
- Britannia FY26: the July BSE submission and pinned September-named report are not proven byte-identical; neither is backdated onto the other. HUL FY26 printed-rate precision and Jubilant continuing/discontinued-operation scope remain explicitly qualified.
- Four provisional business-model labels are present, exceeding the nominal model count, but labels are not all source-admitted. No genuinely applicable record-level NA has been proven; missing fields and structural pillar NAs are not relabelled.

## Exact blocking checks

- **HISTORICAL_AS_OF_AND_DISSEMINATION**: The candidate records 2026-12-04 as a qualified shared working observation cutoff; source-specific dissemination no later than the applicable as-of has not been established for the records. A distinct date per record is not required. The HUL price also has a separate 2025-05-30 date constraint.
- **RECORD_AUDIT_AND_CLASSIFICATION**: All 12 sampled numeric metrics match but the 3 complete record audits are not established; all 14 classifications require record/model disposition, including 2 group-source supported segments.
- **GENUINE_RECORD_NA**: No evidenced genuine record-level NA is present; 55 missing values and structural engine NAs cannot be recoded as NA.
- **ESTIMATED_OBSERVATIONS_UNKNOWN**: Locked population ledger reports 42 metric-level no-imputation findings, one HUL action-conditional metric and null verified estimated-observation count.
- **HUL_ACTION_UNIVERSE**: The staged NSE screen has zero HUL equity ex-date rows in (2025-03-31, 2025-05-30], but query and event completeness are unknown. FY26 share continuity is ex-post evidence, not a complete action history.
- **CONSUMER_FREEZE_WRITER**: A fully source-verifying writer and shared-state integration are not implemented; a guard that cannot pass cannot be presented as a completed writer.

The disposition JSON gives the affected 14 record IDs and each sampled record. These are substantive gaps, not a claim that a particular externally sourced file is physically missing: the staged action CSV exists, but its coverage is not established.

## Verification and artifacts

- `consumer_e06_disposition_check.py` pins and cross-checks the supplied reports and emits the detailed 14-record diagnostic. `consumer_freeze_e06.py` refuses even a `--write` request; its tests explicitly verify no state changes and that even a simulated empty blocker list cannot bypass the current unimplemented writer.
- 37 targeted Python tests, 9 targeted TypeScript tests, and platform typecheck passed. The broader suite was not rerun in this pass; the previous run had failures caused by a missing historical Git baseline object.
- The existing closure checker returned exit 1 as designed; its regenerated output matched the locked report exactly. No Hospitality or gate/state files were modified.

- `consumer-e06-disposition-check.json` SHA-256: `4789f9df30a450d35ebba66f750747b0c54462937452bce74299d4ffcdffeeb3`
- `consumer-e06-freeze-attempt.json` SHA-256: `0b4f4e4ff736e2a9fad4612395dd9233dea9737d91b7db83625d19d113e5fc78`
