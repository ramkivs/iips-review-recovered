# P3B-COMBINED-52-P1P2-REFRESH-2026-12-26

Refreshed V5 52-issuer candidate evidence pack incorporating Phase 1/2 AR extractions, `SBIN` FY25 `RESTATED` basis (`96aafb7f`), and the verified pending Agent pass (`TATACOMM` FY23–26 BS lines + FY25 `NCI`/`TOTAL_EQUITY`, `ANGELONE` FY26 `INCOME_TAX_PAID`, `NUVAMA` FY26 `TRADE_PAYABLES`, `BARODABNP` FY24–26 + FY26 D&A OCR fix, `SIEMENS` `IN_BOOK_TO_BILL`, `VEDL` `MM_COST_POSITION`).

Previously signed `P3B-COMBINED-52-2026-12-25/` (`sha256:6e2e8452…`) is untouched.

- `datasetSchema`: `IIPS_INVESTMENT_FUNDAMENTALS_V5`
- `datasetVersion`: `sha256:56a73b63102d3aa0a940f74bbdde9ce942441a55886d73bfb15245566d33175a`
- `issuers`: `52` across `13/13` sectors
- `annualPeriods`: `146` | `quarterlyPeriods`: `5` | `operatingMetrics`: `267`
- `stages`: `9` `G1_ENABLED` / `4` `G2_PARTIAL` / `0` `G3_WITHHELD`
- `usableMethods`: `34/38` (`Industrials` upgraded `G2_PARTIAL -> G1_ENABLED`, `EV_REVENUE` available)
- `errors`: `0` | `warnings`: `19` (`5` `METRIC_PERIOD_NOT_IN_DATASET` + `14` `SIGN_RULE_VIOLATION`)
- `verifyInstalledDataset`: `21/23 PASS` (only warning flags)

## Truthfully Deferred / Not Fabricated
- `AXISAMC` FY26: `AXISAMC_FY26.pdf` on `origin/evidence/capital-markets-ev3-raw` is the mutual fund scheme-level Trustee Report (954p), not AMC standalone corporate financials; `CM_AUM` for `2026-03-31` stays without a fabricated FY26 corporate row.
- `SIEMENS` `IN_ORDER_BOOK` / `IN_BOOK_TO_BILL`: truthfully tagged `STANDALONE` per Directors' Report highlights (`IND-SIEMENS-FY24.pdf pp.2,7`, `IND-SIEMENS-FY26.pdf pp.2,7`) while `periods.csv` is `CONSOLIDATED`.
- `EM_LIFTING_COST` (`oil`), `MM_RESERVE_LIFE` (`vedl` discloses segment-only 25+/20+ yrs), `UM_RAB` (`cesc`/`jswenergy`/`torntpower` disclose no ₹ Cr RAB), `TM_NRR`, `TM_RECURRING_REVENUE_PCT` (`hcltech` discloses software-only ARR `$1045m`): not disclosed in canonical consolidated basis in custody PDFs; left blank / withheld.
