# P3B-COMBINED-53-HISTORY-BACKFILL-2026-12-26

Historical annual-period backfill over `P3B-COMBINED-53-SIGNED-CLEAN-2026-12-26/` (`sha256:6bd16b83…`), raising issuers with ≥3 annual periods from **`43/53` → `52/53` (`98.1%`)**:

- **`10` updated issuer bundles** (the remaining `43` bundles are byte-identical to `P3B-COMBINED-53-SIGNED-CLEAN-2026-12-26/`):
  - **Hospitality (`+4` FY24 rows):** `chalet`, `indhotel`, `rohltd` (from `origin/main` FY24-25 AR PDFs), `sinclair` (from user-attached `SHL-AR-2024-25.pdf`, `/MTxx` ASCII-decoded, INR Lakh).
  - **Healthcare (`+4` rows):** `cipla` FY24 (`CIPLA_FY24.pdf`), `drreddy` FY24 (`DRREDDY_FY24.pdf`), `lalpathlab` FY24 & FY26 (`LALPATHLAB_FY24.pdf`, `LALPATHLAB_FY26.pdf`; FY25 kept `AS_FILED` pre-1:1-bonus).
  - **Auto (`+2` rows):** `maruti` FY25 & FY26 (`AUTO-MARUTI-FY25.pdf`, `AUTO-MARUTI-FY26.pdf`).
  - **Materials (`+1` FY26 row + FY25 Note 19(a) CM split):** `vedl` FY26 continuing operations (`AR_32042_VEDL_2025_2026_A_10111875_16092026144013.pdf`, Note 19(a) `CM=9509` continuing / `FY25 CM=17547`, Note 15 `SHARES_OUTSTANDING=3910000000` & `PREFERENCE_CAPITAL=NIL`).
  - **Capital Markets (`+1` FY25 row + full FY26 enrichment + FY25 `CM_AUM`):** `tataamc` FY25 & FY26 from `TATAAMC_FY26.pdf` pp. 32–35 (`SHARES_OUTSTANDING=26250000`, `CM_AUM FY25=177082.19 Cr`). `TATAAMC_FY24.pdf` has `0` digital text pages (scanned images) and is **explicitly left un-extracted** rather than guessed.
- **Result:** **`0` errors, `0` warnings**, **`13/13` `G1_ENABLED` (`38/38` usable methods)**, **`52/53` issuers ≥3 annual periods**, **`verify-installed-dataset.ts` `0/0 PASS`**, **live valuation outputs `47/159` (`+15` vs `32/159` baseline; `Vedanta NAV_RESERVES ₹255.77` & `Tata AMC P_AUM ₹3,731.79` live!)**.

- `datasetSchema`: `IIPS_INVESTMENT_FUNDAMENTALS_V5`
- `datasetVersion`: `sha256:25b96b40f8640dc11243fe15962422ed08dc17cd12cc2071dd1eedbf18abb6db`
- `issuers`: `53` | `securities`: `48` | `listings`: `50` | `prices`: `178`
- `annualPeriods`: `168` | `quarterlyPeriods`: `5` | `operatingMetrics`: `301`
- `errors`: `0` | `warnings`: `0`
