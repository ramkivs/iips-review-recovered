# P3B-COMBINED-52-MAX25-REFRESH-2026-12-26

Incremental V5 refresh over `P3B-COMBINED-52-OIL-FY25-REFRESH-2026-12-26/` (`sha256:2929135e…`):

- **Healthcare (`maxhealth`):** added audited **FY25 `CONSOLIDATED` BS/P&L/CF row** (`LAKH`, `2024-04-01` to `2025-03-31`) from the FY25 comparative columns of `max_healthcare_institute_fy202526_ar_v2.pdf` pp. 267–268 (`sha256:4899fa0c4c5c87a52ecfc4cbc0d701bcb89081ab01baf29c1b81cbf5e87ffd1c`).
  - *(Note: standalone `MAXHEALTH_FY25_AR_AR_26742_MAXHEALTH_2024_2025_A_04072025211500.pdf` is truncated at `3,407,872` bytes / `0x340000`, no `%%EOF`, `sha256:47bd401b…` on both operator upload and `evidence/healthcare-invcov-raw`.)*
  - Result: **clears both remaining `MAXHEALTH` FY25 `METRIC_PERIOD_NOT_IN_DATASET` warnings** (`warnings: 21 -> 19`), `maxhealth` now has full FY24–26 audited consolidated history (`3` annual rows).
  - **Healthcare coverage:** `stmt=90.9%`, `metric=50%` (`G1_ENABLED`).

Prior packs are untouched.

- `datasetSchema`: `IIPS_INVESTMENT_FUNDAMENTALS_V5`
- `datasetVersion`: `sha256:56a80a6e4fd4ea1947e09cf502931990c562922f9fb54fbfce7c3b564d3237c8`
- `annualPeriods`: `150` | `quarterlyPeriods`: `5` | `operatingMetrics`: `278`
- `stages`: `9` `G1_ENABLED` / `4` `G2_PARTIAL` / `0` `G3_WITHHELD` | `usableMethods`: `34/38`
- `errors`: `0` | `warnings`: `19`
- `verifyInstalledDataset`: `21/23 PASS`
