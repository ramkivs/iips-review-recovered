# Consumer E-06 — individual leaf-input audit

**Result: 53/248 individual per-record modeled terms (21.370968%), all exact matches.** The 20% counting gap is resolved; this is not a freeze or an E-06 entry.

The prior count was 42. This pass adds 12 individually checked Asian Paints revenue leaves. It also removes one earlier counted parent: the ₹604.13 crore current-borrowing total includes the separately counted ₹15.90 crore maturities. Thus **42 − 1 + 12 = 53**. The 16 original subtotal/overlapping comparisons remain available for context but do not count toward the leaf numerator. Each added bridge sums exactly to the corresponding revenue used by the candidate. Values below are INR crore; candidate equals the PDF value exactly in every row.

| Occurrence | Candidate | PDF | Difference | PDF page, note, column |
|---|---:|---:|---:|---|
| 2022:product_sales | 28830.02 | 28830.02 | 0.00 | 191, 23A, comparative FY22 |
| 2022:service_sales | 93.46 | 93.46 | 0.00 | 191, 23A, comparative FY22 |
| 2022:other_operating_revenue | 177.80 | 177.80 | 0.00 | 191, 23A, comparative FY22 |
| 2023:product_sales | 34253.35 | 34253.35 | 0.00 | 191, 23A, current FY23 |
| 2023:service_sales | 114.48 | 114.48 | 0.00 | 191, 23A, current FY23 |
| 2023:other_operating_revenue | 120.76 | 120.76 | 0.00 | 191, 23A, current FY23 |
| 2024:product_sales | 35248.88 | 35248.88 | 0.00 | 210, 22A, current FY24 |
| 2024:service_sales | 133.24 | 133.24 | 0.00 | 210, 22A, current FY24 |
| 2024:other_operating_revenue | 112.61 | 112.61 | 0.00 | 210, 22A, current FY24 |
| 2025:product_sales | 33626.82 | 33626.82 | 0.00 | 223, 22A, current FY25 |
| 2025:service_sales | 170.54 | 170.54 | 0.00 | 223, 22A, current FY25 |
| 2025:other_operating_revenue | 108.26 | 108.26 | 0.00 | 223, 22A, current FY25 |

All rows are Asian Paints consolidated P&L, left panel. Source pin by page:

- **p191, Note 23A** — `docs/ASIAN_PAINTS/FY2022-23/ANNUAL_REPORT/Asian-Paints-rev-ar-22-23.pdf`; SHA-256 `cebefec81e52cdf70faf42af3e3b95ab1bbaed0e6e175569e82d8002c89b0c11`.
- **p210, Note 22A** — `docs/ASIAN_PAINTS/FY2023-24/ANNUAL_REPORT/AR_24066_ASIANPAINT_2023_2024_3105202418521.pdf`; SHA-256 `9a1375324a65d21104e91597c2a8c974f29da03c6e275c47456eb9ee3f317858`.
- **p223, Note 22A** — `docs/ASIAN_PAINTS/FY2024-25/ANNUAL_REPORT/Asian_Paints_IR_2024-25.pdf`; SHA-256 `471b651edb68fdb43fc052a871cac50a05482249ddbc701d4393e637e14c458b`.

The FY22 leaves use the comparative column of the FY23 report; FY23 uses the current column of that same report. The individual PDF row names and candidate bridge JSON paths are recorded with every assertion in `consumer-sample-leaf-audit.json` and `consumer-e06-closure-check.json`.

## Remaining non-counting blockers

1. Historical observation-specific as-of and pre-observation dissemination are not established for each of the 14 records and their supporting sources.
2. Sample record audits and 14 source-supported classification determinations are incomplete; 12 metric matches do not establish complete record agreement.
3. A genuine record-level NOT_APPLICABLE has not been established; absent evidence and structural pillar NAs are not genuine record NAs.
4. HUL exchange screen has zero in-window rows but unknown action-universe completeness; share-count continuity is retrospective and does not establish every action.
5. Zero estimated observations has not been established for the full population.
6. A Consumer-specific verified freeze/state writer is not implemented; this read-only diagnostic cannot enter E-06.

The separate source-meaning, NA, timing, action and writer gaps were not worked in this narrowly scoped pass. No gate, freeze, Hospitality, candidate or prior population-arithmetic/estimate artifacts were changed. The earlier 42/248 status in `CONSUMER-E06-CLOSURE-CHECK.md` is superseded by this report.

## Verification

- `consumer_sample_leaf_audit.py` reopens only the three pinned Asian Paints PDFs, independently reads the three revenue rows, checks each against the bound candidate base bridge, and checks each bridge sum against the used candidate revenue.
- `consumer_e06_closure_check.py` exits 1 intentionally because non-counting blockers remain; it verifies the leaf-artifact and candidate-base SHA-256 pins, sample membership, distinct occurrence IDs, source pins, bridge values, and exact matches.
- 30 focused Python tests, 9 targeted Consumer TypeScript tests, and platform typecheck passed. The broader `npm test` suite did **not** pass: 923 passed and 38 failed because the historical Git baseline object `5ca181c7564a063a01265efdfdc5996563888d49` is absent from this checkout. The two failure groups are A13 protected-surface tests and W11 baseline tests; no tests were changed to suppress them.
- Closure JSON SHA-256: `1008e9e69c1b7ae48135b87a456b0538e0455772fdc858c141c7dd10a28a02f2`.
- Leaf-audit JSON SHA-256: `3bc47a0e324a76302790de340f9c8a59d9fd991de7eef7d2e7d9c969c18b7beb`.
