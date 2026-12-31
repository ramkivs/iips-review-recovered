# Shadow parity report (Wave 2) — v1.0.0 vs v3.0.0 on E06 corpora (2026-12-31)

Report-only Phase 2 evidence run. No routing flags changed, no A13 pins changed, no history written.
All six sectors: governed adapter with explicit apiVersion; input assemblies replay the committed
corpus builders from the sealed records (see `scripts/shadow-parity-wave2.ts` header).

| Sector | Records | Both completed | v1 only | v3 only | Both refused | Mean delta (v3−v1) | Max abs delta | v3 matches frozen | v3 mismatches frozen |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| Capital Markets | 8 | 8 | 0 | 0 | 0 | -0.3125 | 2 | 8 | 0 |
| Energy | 13 | 0 | 0 | 13 | 0 | — | — | 13 | 0 |
| Insurance | 8 | 8 | 0 | 0 | 0 | 5.9125 | 9 | 8 | 0 |
| Utilities | 12 | 0 | 0 | 12 | 0 | — | — | 12 | 0 |
| Telecom | 13 | 6 | 7 | 0 | 0 | 9.5833 | 17.8 | 6 | 0 |
| Industrials | 12 | 1 | 0 | 0 | 11 | 0 | 0 | 1 | 0 |

## Findings

- **Capital Markets:** full parity — 8/8 v3 completions reproduce the frozen composite (8/8 matched, 0 mismatches); v1 completes 8/8 with small deltas (mean -0.3125, max |delta| 2). The brokerage record completes via its genuine NOT_APPLICABLE CM-001 path (PA-B4-NA-02), as sealed.
- **Energy:** v3 reproduces the frozen composite on 13/13 records (0 mismatches) under the corpus builder's sealed assembly (integrated segment, price-taker exposure, liftingCost NOT_APPLICABLE). v1 refuses all 13 verbatim (no band for EM-007-lifting-cost once guard properties are stripped, per the Wave 1 convention) — the v3Only pattern already accepted for Technology/Utilities: no delta is computable without inventing inputs, so none is fabricated.
- **Insurance:** full parity — 8/8 v3 completions match frozen (0 mismatches); v1 completes 8/8, recalibration lifting scores modestly (mean delta 5.9125, max |delta| 9).
- **Utilities:** v3 reproduces the frozen composite on 12/12 records (0 mismatches). v1 refuses all 12 verbatim (no band for UM-006-rate-base-growth) — v3Only pattern, as for Technology.
- **Telecom:** v3 completes 6/13 records, all 6 matching frozen (0 mismatches); the other 7 refuse on v3 by name (missing TL-001), exactly as sealed in the corpus — named refusals, never forced scores (the Materials/SAIL-FY25 pattern). v1 completes 13/13 (it does not require TL-001).
- **Industrials:** derivation replay reproduces the sealed corpus outcomes record-for-record: 1/1 scored record matches its sealed composite (SIEMENS FY24, 67.3; delta vs v1 0), 11 refuse by name with the sealed missing-field reasons (bookToBill/orderGrowth/revenueGrowth). The v1.0.0 host returns a non-numeric composite on those records; the harness reports them as refusals rather than fabricating deltas. This mirrors the corpus's own LIM-INDUSTRIALS-SINGLE-SCORE posture (§16.675): thin, but honestly so — the flip evidence is the replay fidelity, not completion volume.

Per-record outcomes, deltas, refusal reasons and assembly notes are in `shadow-parity-report.json`.
A refusal is recorded verbatim — no input was defaulted, estimated or renormalised to force a score.
