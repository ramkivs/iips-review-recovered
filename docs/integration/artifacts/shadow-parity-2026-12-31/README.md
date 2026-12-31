# Shadow parity report — v1.0.0 vs v3.0.0 on frozen E06 inputs (2026-12-31)

Report-only Phase 1 shadow run. No routing flags changed, no A13 pins changed, no history written.
Technology/Materials: qualification-path shadow (process-local v3 lookup patch, discarded on exit).
Auto: governed adapter with explicit apiVersion. Consumer: NOT_RUNNABLE on E06 inputs (see notes).

| Sector | Records | Both completed | v1 only | v3 only | Both refused | Mean delta (v3−v1) | Max abs delta | v3 matches frozen | v3 mismatches frozen |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| Auto | 12 | 12 | 0 | 0 | 0 | -2.175 | 4.5 | 12 | 0 |
| Consumer | 14 | 0 | 0 | 0 | 14 | — | — | 0 | 0 |
| Materials | 17 | 0 | 0 | 16 | 1 | — | — | 16 | 0 |
| Technology | 12 | 0 | 0 | 12 | 0 | — | — | 12 | 0 |

## Findings

- **Auto (adapter, explicit generations):** full parity — 12/12 records completed on both versions,
  v3 reproduces the frozen E06 composite on 12/12, mean delta (v3−v1) −2.175, max |delta| 4.5.
  The v3.0.0 recalibration shifts these OEM-record scores modestly downward; no verdict flips are hidden —
  per-record v1/v3 composites and verdicts are in the JSON report.
- **Technology (qualification-path shadow):** v3 reproduces the frozen composite on 12/12 records.
  v1 refuses all 12 at qualification (`QUALIFICATION_NOT_QUALIFIED` with per-field blockers in the JSON):
  the frozen E06 figure sets are the minimal sets the v3 qualification derivations were built against,
  and v1 qualification requires fuller filings. No delta is computable without inventing line items,
  so none is fabricated.
- **Materials (qualification-path shadow):** v3 reproduces the frozen composite on 16/16 completed records.
  v1 refuses all 17 at qualification (same minimal-figure-set cause). One record, SAIL-FY25, refuses on
  BOTH versions today (`MM-008:DERIVATION_BLOCKED` on v3) despite carrying a frozen composite — flagged
  here for separate investigation; the harness does not force it through.
- **Consumer:** NOT_RUNNABLE on E06 inputs (14/14). The frozen observations carry only revenueGrowth,
  marginResilience, ebitdaMargin, peRatio (+ segment); priceContribution, debtEbitda and roic are absent,
  and marginResilience is recorded as a fraction while the adapter scale is percent — unit equivalence is
  not evidenced. Inputs are neither invented nor rescaled by assumption.

Per-record outcomes, deltas, refusal reasons and input notes are in `shadow-parity-report.json`.
A refusal is recorded verbatim — no input was defaulted, estimated or renormalised to force a score.

