# PR-3A-3 — Healthcare V5 Candidate Add-On (`2026-12-25`)

Additive evidence bundle staging the **5 in-scope Healthcare issuers** (`APOLLOHOSP`, `MAXHEALTH`, `CIPLA`, `DRREDDY`, `LALPATHLAB`) under **`IIPS_INVESTMENT_FUNDAMENTALS_V5`**, stacked on PR #928 (`4c8c2e7bf6aef4ded9e937180025050766825bee`, branch `arena/1ade3677-iips-review-recovered`, base `main` `5c1872fbae4ff385e1691327f9af247a95bffe08`).

- **No live-store mutation:** Built exclusively into `/tmp/p3a-healthcare-v5/investment/dataset` and verified against an isolated root (`/tmp/p3a-hc-isolated-target`) with a throwaway SQLite (`IIPS_G3_DATABASE_PATH=/tmp/p3a-isolated-store/g3.sqlite`).
- **Active V5 candidate unchanged:** `sha256:295ae099d9a541c84f392c2c24dfd7fe0215850795ad6e8521b452e8d0a72cf6` (PR #927, untouched).
- **PR-3A-2 staged Hospitality/Auto V5 candidate unchanged:** `sha256:9370685c712cd3f1eb9cf9c68692cd578a764c82391d129348595f90f201be49`.
- **No merge, no Banking, no Wave 3B.**

## Staged V5 Candidate Summary

| Field | Value |
|---|---|
| `datasetSchema` | `IIPS_INVESTMENT_FUNDAMENTALS_V5` (did **not** bump to V6) |
| `datasetVersion` / `contentDigest` | `sha256:56702abdce723d134befa1a87b2e2a54991213ec501bcea3dba4597f48391ead` |
| `dataAsOf` / `knownAsOf` / `priceAsOf` | `2026-03-31` / `2026-12-25T10:00:00Z` / `2026-12-24` |
| Issuers / Securities / Listings / Prices | `5` / `5` / `5` / `5` |
| Annual / Quarterly periods | `7` / `0` (`2025-03-31` → `2026-03-31`) |
| Operating metric records | `3` (`APOLLOHOSP` `HC_OCCUPANCY=67%`; `MAXHEALTH` `HC_OCCUPANCY=76%`, `HC_ARPOB=₹76,000`) |
| Presence counts | `PRESENT: 213`, `MISSING: 67`, `NIL_BY_DISCLOSURE: 0`, **`IMPUTED: 0`** |
| Basis / Derived counts | `AS_FILED: 213`, `DERIVED_PRESENT: 34`, `DERIVED_MISSING: 0`, **`IMPUTED: 0`** |
| Ingestion issues | `0` |
| Sector coverage (`Healthcare`) | **`G1_ENABLED`**, usable `3/3` (`DCF_FCFF`: 4/5, `EV_EBITDA`: 1/5 [`MAXHEALTH`], `PE_RELATIVE`: 4/5), withheld `0`, statement coverage `85.7%`, operating-metric coverage `21.4%` |

## Issuers & Primary Custody Sources

| Symbol | Issuer ID (CIN) | Sub-segment | Staged FYs | Scale | Primary Source PDF & Pages | NSE `2026-12-24` Close (INR) |
|---|---|---|---|---|---|---:|
| `APOLLOHOSP` | `IN:CIN:L85110TN1979PLC008035` | `hospitals` | `FY26` only | `MILLION` | `apollo_hospitals_enterprise_fy202526_ar.pdf` (`sha256:d90bc4ab…`, Integrated Annual Summary pp.17–18; parsed via raw zlib due to `pdf-lib` error at ref `591 0 R`) | `9457.5` |
| `MAXHEALTH` | `IN:CIN:L72200MH2001PLC322854` | `hospitals` | `FY26` only | `LAKH` | `max_healthcare_institute_fy202526_ar_v2.pdf` (`sha256:4899fa0c…`, Consolidated Ind AS pp.267–268; metrics pp.122, 128; signed `2026-05-21`) | `1095.2` |
| `CIPLA` | `IN:CIN:L24239MH1935PLC002380` | `pharma` | `FY25`, `FY26` | `CRORE` | `cipla_fy202425_ar_v2.pdf` (`sha256:b77c5d28…`, pp.330–334, signed `2025-05-13`) & `cipla_fy202526_ar.pdf` (`sha256:f6f1f80d…`, pp.335–340, signed `2026-05-13`) | `1536.6` |
| `DRREDDY` | `IN:CIN:L85195TG1984PLC004507` | `pharma` | `FY25`, `FY26` | `MILLION` | `dr_reddy_s_laboratories_fy202526_ar_v2.pdf` (`sha256:edc4c3ed…`, Consolidated Ind AS pp.193, 195, signed `2026-05-12`) | `1329.5` |
| `LALPATHLAB` | `IN:CIN:L74899DL1995PLC065388` | `diagnostics` | `FY25` only | `MILLION` | `dr_lal_pathlabs_fy202425_ar.pdf` (`sha256:950e0f3b…`, Consolidated Ind AS pp.258–261, signed `2025-04-25`) | `1941.2` |

Price anchor: `evidence/prices-bhavcopy-2026-12-25-raw@d7ad255c73ee8d8ee4cc00a756cc40e912834507:evidence/real-issuer/P2-BHAVCOPY-2026-12-25/raw/BhavCopy_NSE_CM_0_0_0_20261224_F_0000.csv` (`sha256:abc68f0f3cab901a24839d5c9532c01d7a85016669e417ec4d79969eb748079a`).

## Strict Fail-Closed Omissions & Custody Findings

- **`MAXHEALTH` FY25:** Left unpopulated (`max_healthcare_institute_fy202425_ar` download failed).
- **`APOLLOHOSP` FY25:** Left unpopulated (`apollo_hospitals_enterprise_fy202425_ar.html` is an HTML landing page; `apollo_hospitals_enterprise_fy202425_sup.pdf` is a 48-page BRSR report).
- **`APOLLOHOSP` FY26:** Custody PDF is an Integrated Annual Summary (not statutory Schedule III BS/PL/CF); `apollo_hospitals_enterprise_fy202526_sup.pdf` is a 52-page BRSR report. Unprinted lines (`TOTAL_ASSETS`, `OPERATING_CASH_FLOW`, `CAPITAL_EXPENDITURE`, debt split, cash, receivables, payables, D&A, finance costs, tax expense, total net profit incl. NCI, diluted EPS) remain blank (`NOT_REPORTED`). **`HC_ARPOB`** is omitted because Apollo discloses `Average Revenue Per Patient` (`₹178,434`), not `ARPOB`. `filed_at=2026-08-31` is an approximate release date (no statutory audit report signing date in the summary PDF).
- **`LALPATHLAB` FY26:** Left unpopulated because `dr_lal_pathlabs_fy202526_ar.pdf` (`sha256:63dda5a3…`, 48 pages) is a **BRSR report** with no financial statements, and `dr_lal_pathlabs_fy202526_sup.pdf` is a 3-page non-financial filing.
- **`CIPLA`:** HTML landing page and unpatched `cipla_fy202425_extra1` failure ignored; `FY25` staged from `cipla_fy202425_ar_v2.pdf` and matches the `FY26` comparative column exactly.
- **`DRREDDY` deduplication & Ind AS vs IFRS reconciliation (`FY25`):**
  - `dr_reddy_s_laboratories_fy202526_extra1.pdf` and `extra2.pdf` are byte-identical (`sha256:eea9e760426e71e0a9ae6f0fb0e893d22337aeddff434d4113f4e0040d2f00af`); deduplicated (noted once).
  - Staged strictly Consolidated **Ind AS** (`FY25`/`FY26`) from `dr_reddy_s_laboratories_fy202526_ar_v2.pdf` to avoid mixing IFRS and Ind AS GAAP rows. Unreconciled Ind AS gaps remain `NOT_REPORTED`. Verified deltas vs `dr_reddy_s_laboratories_fy202425_20f.pdf` (`sha256:3d7f4202…`, IFRS, INR million):

  | Line | IFRS Form 20-F (pp.121–122) | Ind AS AR (p.193) | Delta (Ind AS − IFRS) |
  |---|---:|---:|---:|
  | Revenue | `325,535` | `326,439` | `+904` (`Other operating income`) |
  | Total Assets | `492,989` | `494,266` | `+1,277` |
  | Total Equity | `337,166` | `339,274` | `+2,108` |
  | Profit Before Tax | `76,784` | `76,795` | `+11` |
  | Net Profit | `57,245` | `57,252` | `+7` |
  | Basic EPS (INR) | `67.88` | `67.89` | `+0.01` |

- **V5 schema & forbidden fields (all verified `count=0` in dataset content JSONs):**
  - `HC_RECURRING_REVENUE_PCT` (V6-only) omitted.
  - `UNMAPPED` Healthcare fields (`HC-003`, `HC-006`, `HC-008`, `HC-009`, `HC-010`, `HC-011`) strictly absent.
  - `clinicalQuality` strictly absent (no governed USFDA/CDSCO regulatory standing record in intake).
  - `HC_OCCUPANCY` / `HC_ARPOB` omitted for pharma (`CIPLA`, `DRREDDY`) and diagnostics (`LALPATHLAB`).
  - `SHARES_OUTSTANDING` left blank where not explicitly printed on statement faces (no back-solving from share capital/face value).
- **Statement line-item note:** `MAXHEALTH` (`Professional and consultancy fee` = `179,401` lakh) and `LALPATHLAB` (`Fees to collection centers/channel partners` = `3,416.59` million) are reported separately from `Other expenses` on the face of P&L; `OTHER_EXPENSES` maps strictly the face-value `Other expenses` line. `MAXHEALTH` `HC_OCCUPANCY` records the audited headline `76%` (`p.122`, E06 `MAX-01-HC001`; note `2,868 / 3,841 = 74.67%` on `p.128`).

## Verification Results

- `verifyManifest`: **PASS** (`ok: true, digestOk: true, mismatches: []`)
- `verify-installed-dataset.ts` (isolated root + throwaway SQLite): **21/21 PASS, 0 failed**
- `npm run lint:rosters`: **42/42 PASS, 0 failed**
- `npm run typecheck`: **PASS (0 errors)**
- Targeted tests (`coverage*.test.ts`, `manifest*.test.ts`, `ingest*.test.ts`, `operating*.test.ts`, `dataset*.test.ts`): **117/117 PASS, 0 failed**
- Exact SHA-256s for all 20 staged input files and all 8 custody PDFs are recorded in `digests.json`.
