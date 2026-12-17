# Consumer FCF yield — proposal and 14-observation sensitivity

**Status: proposal and diagnostic only.** Existing Consumer scores, the frozen E-06 dataset, gate state, registry and calibrations are unchanged. The proposed Consumer thresholds are borrowed as a starting hypothesis from Energy’s ladder, not approved or validated Consumer-specific scores.

## Proposed ladder and weighting

| FCF yield | Proposed pillar score |
|---|---:|
| < 0% | 40 |
| ≥ 0% and < 3% | 60 |
| ≥ 3% and ≤ 6% | 75 |
| > 6% | 90 |

Use the existing `capitalEfficiency` segment weight of 0.10 where the value is qualified, with the current engine’s applicable-pillar renormalisation. If unavailable, retain the present omission behavior; absence is not zero and must not be claimed as genuine record-level NA. Scores are an illustrative starting point, not an empirically validated Consumer calibration.

Formula: `100 × (operating cash flow − non-negative capex) ÷ (qualified INR closing price × closing shares outstanding)`. Preserve a negative numerator; never substitute diluted shares. Reject missing, stale, imputed, scope/period-inconsistent, invalid or corporate-action-misaligned inputs under the existing resolver policy.

## Conditional outcomes for all 14 records

Each column is a **hypothetical resulting composite if that record had a valid FCF-yield input in that band**. It is not a measured yield or actual forecast. Existing pillar inputs are held fixed, and the actual v3 scorer’s baseline was replayed. Existing source, classification, timing and runtime-freshness qualifications remain.

| Observation | Frozen score | Yield <0 (40) | 0–<3 (60) | 3–6 (75) | >6 (90) |
|---|---:|---:|---:|---:|---:|
| HINDUSTAN_UNILEVER / 2025-03-31 | 76.7 | 72.4 | 74.7 | 76.5 | 78.2 |
| HINDUSTAN_UNILEVER / 2026-03-31 | 52.7 | 50.8 | 53.8 | 56.2 | 58.5 |
| DABUR / 2025-03-31 | 75.0 | 70.6 | 73.1 | 75.0 | 76.9 |
| DABUR / 2026-03-31 | 82.5 | 77.2 | 79.7 | 81.6 | 83.4 |
| ASIAN_PAINTS / 2025-03-31 | 72.6 | 69.2 | 71.3 | 72.9 | 74.5 |
| ASIAN_PAINTS / 2026-03-31 | 78.5 | 74.5 | 76.6 | 78.2 | 79.7 |
| NESTLE_INDIA / 2025-03-31 | 75.0 | 63.3 | 70.0 | 75.0 | 80.0 |
| NESTLE_INDIA / 2026-03-31 | 81.4 | 72.2 | 76.7 | 80.0 | 83.3 |
| BRITANNIA / 2025-03-31 | 84.9 | 80.2 | 82.3 | 83.8 | 85.4 |
| BRITANNIA / 2026-03-31 | 84.9 | 80.2 | 82.3 | 83.8 | 85.4 |
| MARICO / 2025-03-31 | 85.7 | 80.0 | 82.5 | 84.4 | 86.3 |
| MARICO / 2026-03-31 | 85.7 | 80.0 | 82.5 | 84.4 | 86.3 |
| AVENUE_SUPERMARTS / 2025-03-31 | 40.0 | 40.0 | 46.7 | 51.7 | 56.7 |
| JUBILANT_FOODWORKS / 2025-03-31 | 75.0 | 63.3 | 70.0 | 75.0 | 80.0 |

Some changes are large because the 0.10 weight is renormalised over the pillars currently populated, not added to a fully populated score. In particular, the previously entered E-06 sample and its scores are not silently replaced.

## HUL FY25 illustrative source calculation

The pinned annual report’s consolidated cash-flow statement (PDF page 374, SHA-256 `2f8288b1afc9dcd8771e7d0b7f3a4418992ccf2ac2a38898f3a3d44ce56b82a8`) shows operating cash flow ₹11,886 crore, PPE purchases ₹1,254 crore and intangible purchases ₹21 crore. **Proposed capex scope** for this example is cash purchases of PPE plus intangibles (₹1,275 crore), excluding sale proceeds and business acquisitions; that scope is an assumption, not an established universal rule. Thus illustrative FCF is ₹10,611 crore.

At the pinned BSE 30 May 2025 close of ₹2,349.35 and 2,349,591,262 closing shares (report PDF page 398), market cap is ₹552,001.22 crore and yield is **1.9223%**. Under the hypothetical ladder that maps to 60 and a composite of **74.7 vs 76.7** (−2.0 points). This is a historical diagnostic, not a qualified or independently audited valuation.

The annual report timing uses the accepted HUL timing proxy and the separately corroborated May 29 release; exact PDF-byte identity with that release was not established. The corporate-action screen is not known complete; later share-count continuity is retrospective. The as-filed consolidated cash-flow figure is not described as continuing-only. The 30 May price is not automatically valid under live freshness at the shared 4 December cutoff.

For the other 13 observations, this exercise does not establish the complete qualified combination of operating cash flow, capex, closing shares, dated price and action alignment; no actual band is inferred.

## Implementation implications

- The current registry row is for the certified v1 Consumer engine, which reads FCF yield through revenue-growth bands. Simply flipping it to `DERIVED` would retain a unit/meaning mismatch. V3 removed the field; changes must be version-specific and must not silently alter v1.
- Implementing the proposed v3 family requires a deliberate Consumer methodology choice and a reproducible input contract, followed by score replay and an explicit reassessment of the frozen E-06 evidence. The existing entry is not certification.
- The live 200-day freshness rule and the issuer price-date/availability constraints remain separate; no implicit refresh or market-price substitution is made.

## Reproduction and checks

- `iips-platform/scripts/consumer-fcf-sensitivity.ts` replays the pinned frozen candidate and generates `consumer-fcf-sensitivity.json`.
- `scripts/consumer_hul_fcf_sensitivity.py` re-reads the pinned PDF and price CSV for the illustrative HUL calculation; output is `consumer-hul-fcf-sensitivity.json`.
- New tests: 2 Python and 2 TypeScript passed; platform typecheck passed. No frozen dataset or gate file was changed.
