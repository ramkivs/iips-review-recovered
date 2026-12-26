# P3B-COMBINED-53-ALL-G1-2026-12-26

Milestone V5 refresh over `P3B-COMBINED-53-UTL-GERC-REFRESH-2026-12-26/` (`sha256:453eb3bf…`) achieving **100% sector and method readiness across the entire 13-sector, 53-issuer IIPS platform**:

- **Materials (`vedl`, `IN:CIN:L13209MH1965PLC291394`):** added `1` official `MM_RESERVE_LIFE` row (`FY25`, `2025-03-31`, `CONSOLIDATED`, `OPERATOR_ENTERED`) from Vedanta Limited's FY24-25 Integrated Report & Annual Accounts pp.56–57 (`VEDL_reserve_pages.pdf`, 8p excerpt, `sha256:6087ba1bfe55eff5ac7deb970edf420ba81c6ceb6c36be19791d83d46145f844`; full AR in `evidence/materials-intake-raw@bbb402215db2`):
  - **`MM_RESERVE_LIFE = 11.58 YEARS`:** conservative Zinc India / Hindustan Zinc Limited (HZL) **P&P Ore Reserves `189.1 Mt` ÷ FY25 production depletion `16.33 Mt` = `11.58 years`** (frozen band `10–15` yrs; excludes `264.1 Mt` exclusive mineral resources — combined R&R `453.2 Mt` yields the printed `">25 years"` note).
  - **Scope disclosure:** Vedanta is diversified across multiple commodities; no single consolidated reserve life exists. HZL represents `69.08%` of FY25 consolidated profit and is the exact mined asset anchoring existing `MM_COST_POSITION = 1` (Aluminium bauxite is sourced via OMC linkage). Other segments disclosed in `VEDL_reserve_pages.pdf` and documented in `source_ref`: Oil & Gas (Note 44, NWI 2P `123.21 / 25.53 = 4.83 yrs` in FY25; `158.99 / 30.10 = 5.28 yrs` in FY24) and Iron Ore (combined R&R `212.6 / 10.5 = 20.25 yrs`).
- **Unlocks `Materials` `NAV_RESERVES` → `G1_ENABLED` (`3/3` usable methods, `0` withheld; metric coverage `5.9% → 8.8%`).**
- **Global readiness:** **`13/13` `G1_ENABLED` / `0` `G2_PARTIAL` / `0` `G3_WITHHELD`**, **`38/38` usable methods (`100.0%`)**.

Prior packs are untouched.

- `datasetSchema`: `IIPS_INVESTMENT_FUNDAMENTALS_V5`
- `datasetVersion`: `sha256:3b3dda5d9176bb84af204c44e45366d61a78fad5627cc54ccb27ceac0eaef343`
- `issuers`: `53` | `securities`: `48` | `listings`: `50` | `prices`: `178`
- `annualPeriods`: `156` | `quarterlyPeriods`: `5` | `operatingMetrics`: `300`
- `errors`: `0` | `warnings`: `14` (`0` `METRIC_PERIOD_NOT_IN_DATASET`, `14` `SIGN_RULE_VIOLATION` genuine audited negatives)
- `verifyInstalledDataset`: `25/27 PASS`
