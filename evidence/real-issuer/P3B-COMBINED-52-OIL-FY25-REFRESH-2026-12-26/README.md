# P3B-COMBINED-52-OIL-FY25-REFRESH-2026-12-26

Incremental V5 refresh over `P3B-COMBINED-52-INVCOV-REFRESH-2026-12-26/` (`sha256:f19c340d…`, PR #944):

- **Energy (`oil`):** added **FY25 `EM_RESERVE_REPLACEMENT = 0.94`** (`STANDALONE`, `RATIO`, `2025-03-31`) from `NRG-L1B-OIL-FY26.pdf` pp. 10, 34, 35, 46, 47 (`"improved to 1.02, up from 0.94 in FY 25"`, `evidence/energy-intake-raw@21ef05dd`, `sha256:cacdc7d8d8573f47dfa09a498305d166c00aa455efe555df1159aa9914ea5651`).
  - Result: `OIL` now has full FY24–26 `EM_RESERVE_REPLACEMENT` (`0.97` / `0.94` / `1.02`), matching `ONGC` (`1.15` / `1.01` / `1.17`).
  - **Energy coverage:** `stmt=100%`, `metric=33.3%` (was `27.8%`).
  - All 6 Energy AR PDFs (`ONGC`/`OIL` FY24–26) + 3 Energy sidecar PDFs (`NRG-AGM-ONG-FY25/26`, `NRG-BRSR-ONG-FY25`) were scanned and confirmed to contain no `EM_LIFTING_COST` / `EM_LIFTING_COST_USD_BOE`, so `EV_EBITDAX` remains withheld (`G2_PARTIAL`).

Prior packs are untouched.

- `datasetSchema`: `IIPS_INVESTMENT_FUNDAMENTALS_V5`
- `datasetVersion`: `sha256:2929135ecb47113467c9df693820db461ce2f765e4ef6db079216936da2d0de8`
- `annualPeriods`: `149` | `quarterlyPeriods`: `5` | `operatingMetrics`: `278`
- `stages`: `9` `G1_ENABLED` / `4` `G2_PARTIAL` / `0` `G3_WITHHELD` | `usableMethods`: `34/38`
- `errors`: `0` | `warnings`: `21`
- `verifyInstalledDataset`: `21/23 PASS`
