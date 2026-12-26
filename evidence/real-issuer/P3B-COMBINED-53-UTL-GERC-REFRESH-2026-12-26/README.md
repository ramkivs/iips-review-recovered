# P3B-COMBINED-53-UTL-GERC-REFRESH-2026-12-26

Incremental V5 refresh over `P3B-COMBINED-53-RATEGAIN-REFRESH-2026-12-26/` (`sha256:37ee1335…`):

- **Utilities (`torntpower`, `IN:CIN:L31200GJ2004PLC044068`):** added `5` official GERC-approved operating metric rows (`UM_RAB` FY24/FY25/FY26 + `UM_ALLOWED_ROE` FY25/FY26; existing FY24 `UM_ALLOWED_ROE = 14%` preserved) from all `6` GERC tariff orders in `evidence/utilities-gerc-raw@edd164c648d0e1be9c51ce9fd12e80fe2953ff7a` (`12.70 MB`, `lfsPointerCount=0`):
  - **Scope (explicitly disclosed):** all `3` Gujarat regulated distribution licences (`Ahmedabad` + `Surat` + `Dahej`), *excluding* franchisee (Agra/Bhiwandi/SMK), generation, and transmission.
  - **`UM_RAB` (`INR_CRORE`, `STANDALONE`):**
    - `FY24` (`2024-03-31`, Trued-Up, Cases `2426/2427/2428`): `5956.76 + 1234.04 + 81.52 =` **`7272.32`**
    - `FY25` (`2025-03-31`, Approved, Cases `2323/2324/2325`): `6135.52 + 1622.76 + 82.01 =` **`7840.29`**
    - `FY26` (`2026-03-31`, MYT Approved incl. post-Apr-2025 Closing RRB, Cases `2426/2427/2428`): `7491.18 + 1745.80 + 79.34 =` **`9316.32`**
  - **`UM_ALLOWED_ROE` (`PERCENT`, post-tax base, `STANDALONE`):** `14%` (FY24, existing), `14%` (FY25, MYT 2016), **`13%`** (FY26, MYT 2024 Reg 35.2; MAT grossed-up `15.61%` on `16.72%` ETR disclosed in `source_ref`).
- **Unlocks `Utilities` `REGULATED_ASSET_BASE` → `G1_ENABLED` (`3/3` usable methods, `0` withheld; metric coverage `5.6% → 33.3%`).**
- **Global readiness:** **`12` `G1_ENABLED` / `1` `G2_PARTIAL` (`Materials` only) / `0` `G3_WITHHELD`**, **`37/38` usable methods (`97.4%`)**.

Prior packs are untouched.

- `datasetSchema`: `IIPS_INVESTMENT_FUNDAMENTALS_V5`
- `datasetVersion`: `sha256:453eb3bf1f784eb2d860f7951f0d86a402107277e4c291f38d9c468ab1f13252`
- `issuers`: `53` | `securities`: `48` | `listings`: `50` | `prices`: `178`
- `annualPeriods`: `156` | `quarterlyPeriods`: `5` | `operatingMetrics`: `299`
- `errors`: `0` | `warnings`: `14` (`0` `METRIC_PERIOD_NOT_IN_DATASET`, `14` `SIGN_RULE_VIOLATION`)
- `verifyInstalledDataset`: `25/27 PASS`
