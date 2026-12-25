# PR-3A-2 — Wave 3A Hospitality + Auto V5 Candidate Add-On (2026-12-25)

Additive-only `IIPS_INVESTMENT_FUNDAMENTALS_V5` ingestion inputs and staged candidate verification for **Hospitality** (`6` issuers) and **Auto** (`2` issuers), stacked on PR #928 (`bce0dccc58e3ac04e5b5a9ca939868592aee57fc`).

- **Staged V5 `contentDigest` / `datasetVersion`:** `sha256:9370685c712cd3f1eb9cf9c68692cd578a764c82391d129348595f90f201be49`
- **Staged build dir (ephemeral, uncommitted):** `/tmp/p3a-hosp-auto-v5/investment/dataset`
- **`dataAsOf` / `priceAsOf` / `knownAsOf`:** `2026-03-31` / `2026-12-24` / `2026-12-25T10:00:00Z`
- **Active V5 candidate (untouched):** `sha256:295ae099d9a541c84f392c2c24dfd7fe0215850795ad6e8521b452e8d0a72cf6`
- **Price anchor (`2026-12-24` NSE CM UDiFF Bhavcopy):** `evidence/prices-bhavcopy-2026-12-25-raw@d7ad255c73ee8d8ee4cc00a756cc40e912834507:evidence/real-issuer/P2-BHAVCOPY-2026-12-25/raw/BhavCopy_NSE_CM_0_0_0_20261224_F_0000.csv` (`sha256:abc68f0f3cab901a24839d5c9532c01d7a85016669e417ec4d79969eb748079a`)
- **Boundaries held:** No raw PDFs/CSVs/ZIPs merged into `main`; no historical bundles, folders, prior O3 records, or `authorizationRecords.ts` modified; `IIPS_G3_DATABASE_PATH` untouched; Healthcare, Banking, and Wave 3B not started.

## Included Issuers (`8` issuers, `19` audited annual rows, `33` operating metric rows, `8` NSE `EQ` closes)

### Hospitality (`6` issuers — `G1_ENABLED`, `3` usable methods, `stmt 90.2%`, `metric 57.1%`)
- `INDHOTEL` (`IN:CIN:L74999MH1902PLC000183`): FY25–FY26 Consolidated (`CRORE`), `HM_OCCUPANCY`, `HM_REVPAR`, and explicit like-for-like `HM_LFL_REVPAR_GROWTH_PCT` (`12%` / `8%`).
- `CHALET` (`IN:CIN:L55101MH1986PLC038538`): FY25–FY26 Consolidated (`MILLION`), `HM_OCCUPANCY`, `HM_REVPAR`. Portfolio `revparGrowth` omitted from `HM_LFL_REVPAR_GROWTH_PCT` (not declared LFL). `NON_CONTROLLING_INTEREST` kept verbatim (`-6.37` FY26, `-5.45` FY25 per Consolidated BS p.254).
- `EIHOTEL` (`IN:CIN:L55101WB1949PLC017981`): FY24–FY26 Consolidated (`MILLION`), FY26 `HM_OCCUPANCY`/`HM_REVPAR` only (FY24–FY25 undisclosed; borrowings blank pending explicit NIL statement).
- `LEMONTREE` (`IN:CIN:L74899HR1992PLC140546`): FY24–FY26 Consolidated (`LAKH`), `HM_OCCUPANCY`, `HM_REVPAR`. **Split custody folders pinned verbatim without renaming:** `W11-EV-LEMON-TREE-INTAKE` (`FY26`) and `W11-EV-LEMON_TREE-INTAKE` (`FY24`, `FY25`).
- `ROHLTD` (`IN:CIN:L55101KA1986PLC007392`): FY25–FY26 Consolidated (`LAKH`); `operating-metrics.csv` empty (occupancy/RevPAR/RevPAR growth missing in VR v4).
- `SINCLAIR` (`IN:CIN:L55101WB1971PLC028152`): FY25–FY26 **STANDALONE sole entity** (`LAKH`, CARO 2020 clause 3(ix)(e)), borrowings governed `NIL_BY_DISCLOSURE` (`STANDALONE_COMPANY`). **Missing GLEIF LEI JSON** in `W11-HOSP-GLEIF-LEI/`. `operating-metrics.csv` empty.

### Auto (`2` issuers — `G1_ENABLED`, `3` usable methods, `stmt 95%`, `metric 100%`)
- `HYUNDAI` (`IN:CIN:L29309TN1996PLC035377`): FY23–FY26 Consolidated (`MILLION`), `AU_PRODUCTION_VOLUME`, `AU_CAPACITY_UTILISATION`, `AU_MARKET_SHARE`. **CIN drift note:** staged using post-IPO listed CIN `L29309TN1996PLC035377` (`AUTO-HYUNDAI-FY26.pdf` pp. 96, 98, 124–126, 153, 158–160, 187); `auto-e06-frozen-dataset.json` carries pre-IPO `U29309TN1996PLC035377` (printed on FY24 AR p. 51).
- `MARUTI` (`IN:CIN:L34103DL1981PLC011375`): FY24 Consolidated (`MILLION`), `AU_PRODUCTION_VOLUME`, `AU_CAPACITY_UTILISATION`, `AU_MARKET_SHARE`. **`FY25–FY26` `AU_MARKET_SHARE` strictly omitted / fail-closed** (full domestic units undisclosed).

## Excluded / Fail-Closed Items
- **Excluded Auto issuers (0 rows ingested):** `TATAMOTORS` (absent on `2026-12-24`, demerged into `TMPV`/`TMCV`), `ATULAUTO` (stale `FY18–FY20`), `SMLMAH` (incomplete FY25 disclosures, CIN unverified).
- **Hospitality `demandQualityMix` and `debtEbitda`:** strictly fail-closed (not in V5 `operatingMetrics` permit; zero-backfills forbidden).
- **`currentMaturitiesOfLongTermDebt` and `preferenceCapital`:** blank (`NOT_REPORTED`) across all 19 rows.
- **Imputation audit:** `PRESENT: 734`, `MISSING: 154`, `NIL_BY_DISCLOSURE: 4`, **`IMPUTED: 0`**. `AS_FILED: 650`, `DERIVED: 107`, **`IMPUTED: 0`**.

## Verification Results
- `verifyManifest`: **`ok: true`**, `digestOk: true`, `mismatches: []` (`sha256:9370685c712cd3f1eb9cf9c68692cd578a764c82391d129348595f90f201be49`).
- `verify-installed-dataset.ts` (isolated `/tmp/p3a-isolated-target`, throwaway SQLite `/tmp/p3a-isolated-store/g3.sqlite`): **`27/29 PASS`**, `2 FAIL` (`ingestion-issues`, `coverage-issues`) solely due to `CHALET`'s genuine audited negative `NON_CONTROLLING_INTEREST` (`-6.37` FY26, `-5.45` FY25) vs `lineItems.ts` `POSITIVE_MAGNITUDE` sign rule — preserved verbatim so `EQUITY_ATTRIBUTABLE_TO_OWNERS + NCI === TOTAL_EQUITY` holds exactly.
- Exact SHA-256 digests of all 32 staged `ingest-input` files live in `digests.json`.
