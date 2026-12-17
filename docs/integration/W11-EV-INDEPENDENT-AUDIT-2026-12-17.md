# W11-EV — Independent Verification Audit (Incremental E-06 Re-Freeze, 2026-12-17)

- **Work item:** `W11-EV` / `PA-W11-VER-01` Revision 6 (`sector.hospitality` `E-06` 14-observation re-freeze)
- **Date:** `2026-12-17`
- **Prior audit report (preserved untouched):** `docs/integration/W11-EV-INDEPENDENT-AUDIT-2026-12-12.md` (`4 / 12 = 33.3%` stratified sample, `100%` agreement)
- **Incremental sample audited here:** **2 of 2** newly added observations (`LEMON-TREE-FY2021-OBSERVATION-04`, `SINCLAIRS-FY2026-OBSERVATION-01`)
- **Combined frozen-dataset audit coverage:** **`6 / 14 = 42.9%`** (floor: `≥ 20%` per `PA-W11-VER-01` `V-09`)
- **Agreement:** **`100%`** (`6 / 6` extracted numeric values + `12 / 12` absence/NA/NIL decisions + `2 / 2` archived PDF SHA-256 & byte-length checks + `2 / 2` `pages.json` SHA-256 & quote checks)
- **Re-freeze dataset digest:** `9f219e065e45d2ca20945e473a26c074021fca096948c6d57f2a721db47d69c8` (`docs/integration/artifacts/w11-de-2026-12-04/e06-frozen-dataset.json`, superseding archived 12-record v1 `9c8d36105ec72d8c121554b6fd9bde082a1f29e9b9a7861568ebbebfcb2679da` at `e06-frozen-dataset-v1-9c8d3610.json`)

> **Scope & independence disclosure (per `W11-DM`).**
> Single-user local non-production scope (`Principal / Program Authority Ramki`); no independent third-party
> human verifier is claimed. Re-derivations below were executed independently in Python (`python3`) outside
> the TypeScript extraction scripts against the committed PDFs (raw SHA-256, byte length, PDF header) and the
> committed `pages.json` sidecars (SHA-256 verified against merged PRs `#849` and `#850`). No Python PDF parser
> (`pypdf` / `pdfplumber`) is installed in the local sandbox, so direct binary-PDF text re-extraction was not
> performed locally; every `pages.json` sidecar matches its merged PR SHA-256 byte-for-byte.

---

## 1. Frozen-Dataset Audit Sample (6 / 14 = 42.9%)

| # | Record ID | Source Audit | Extracted Fields Re-Derived | Result |
| :-: | :--- | :--- | :---: | :---: |
| 1 | `IHCL-FY2026-OBSERVATION-01` | `2026-12-12` (preserved) | 7 | PASS (100%) |
| 2 | `EIH-FY2025-OBSERVATION-02` | `2026-12-12` (preserved) | 3 | PASS (100%) |
| 3 | `CHALET-FY2026-OBSERVATION-01` | `2026-12-12` (preserved) | 6 | PASS (100%) |
| 4 | `ROYAL-ORCHID-FY2026-OBSERVATION-01` | `2026-12-12` (preserved) | 3 | PASS (100%) |
| 5 | `LEMON-TREE-FY2021-OBSERVATION-04` | **This report (`2026-12-17`)** | **4** | **PASS (100%)** |
| 6 | `SINCLAIRS-FY2026-OBSERVATION-01` | **This report (`2026-12-17`)** | **2** | **PASS (100%)** |

All 12 prior `2026-12-12` `observation.json` artifacts remain byte-identical to their `2026-12-12` sealed digests (verified by `sha256sum` and `hospitality-verification-replay.ts` `14/14` provenance check).

---

## 2. Record 5 — `LEMON-TREE-FY2021-OBSERVATION-04` (PR `#849`, merge `d01ca54a`)

### 2.1 Archived Document & Sidecar Integrity
- **PDF:** `evidence/real-issuer/W11-EV-LEMON_TREE-INTAKE/LTHL_Annual_Report_2020_21.pdf`
  - Bytes: `3,876,423` · Header: `%PDF-1.6` · SHA-256: `906698bed8020eb87a653def762a14129539db9ba30770966a124fae439ba2d7` — **MATCH**
- **Sidecar:** `docs/integration/artifacts/w11-ev-observation-lemon-tree-fy2021-2026-12-17/pages.json`
  - Bytes: `788,476` · Pages: `249 / 249` non-empty · SHA-256: `eaa37dc3a6cba4cedacd2325addf2955050cbf8cc55d18f8d02298c8108faa2e` — **MATCH**
- **Identity:** LEI `335800QFBWIUBBCRJN72` (`GLEIF` `registeredAs` `L74899HR1992PLC140546`); filing prints pre-relocation Delhi CIN `L74899DL1992PLC049022` on PDF p.58 & p.65 (single printer typo `L74899DL1992PTC049022` on p.75). Matches existing LTHL FY2023-24/FY2024-25 disclosure.
- **Audit date & UDIN:** Deloitte Haskins & Sells LLP, `2021-06-15`, Consolidated UDIN `21094468AAAAFC8355` (p.88–90). `publishedAt` records `2021-06-15` (printed signing date); intake metadata date `2021-09-07` does not appear verbatim in the PDF and is documented in `document.publishedAtNote`.
- **Window:** `DEFAULT_WINDOW` (`PA-WR4-063`, 48 months as of `2026-12-04`) returns `PERIOD_OUT_OF_WINDOW` (preserved in `defaultWindowValidation`). Governed historical-stress window (`asOf: 2026-12-17`, `windowStart: 2020-04-01`, `maxStalenessMonths: 72`, `PA-W11-VER-01` Rev 6) passes with `0` issues (for `E-06` / `V-08`–`V-10` only; no live valuation freshness).

### 2.2 Independent Numeric Re-Derivation (INR lakhs)

| Field | Formula / Source | Sealed Value | Python Re-Derived | Diff | Band (v3.1.0) | Status |
| :--- | :--- | :---: | :---: | :---: | :---: | :---: |
| `occupancy` | Direct, MD&A p.19 & CMD p.11 | `39.8%` | `39.8%` | `0` | `35` (`< 60`) | **MATCH** |
| `ebitdaMargin` | `7,452.83 / 26,497.92 × 100` (Cons P&L p.92; issuer prints `28.1%`) | `28.126094%` | `28.126094%` | `0` | `75` (`25–35`) | **MATCH** |
| `feeMix` | `311.80 / 25,172.04 × 100` (Cons Note 24 p.145) | `1.238676%` | `1.238676%` | `0` | `40` (`< 15`) | **MATCH** |
| `debtEbitda` | `(151,351.15 + 5,955.98 + 11,219.48 − 1,368.50) / 7,452.83` (p.91 + Note 22(iii) p.144 + p.92) | `22.428810x` | `22.428810x` | `0` | `30` (`> 5`) | **MATCH** |

### 2.3 Non-Admissible `feeMix` Scope Reconciliation & Caveats Verified
- **Standalone Note 20 (p.223):** `2,042.47 / 7,991.57 = 25.5578%` — **NOT ADMISSIBLE** (`resolve.ts:1681` refuses `STANDALONE` with `SCOPE_MISMATCH / FIELD_SCOPE_MISMATCH`); `1,730.67` lakh (`84.73%`) eliminates on consolidation against subsidiaries (`311.80` retained).
- **Standalone Note 33 RP Gross Fees (p.239):** Fleur `961.67` + Hyacinth `202.77` + Berggruen `174.05` + Celsia `57.63` + Others `90.36` = `1,486.48` lakh gross (`+ 13.25` Carnation trademark incl. GST); all residual non-subsidiary checks remain `< 15%`.
- **Management commentary (non-admissible):** CMD p.11 `₹ 6.96 crores` (`= 696 lakhs`, `2.7650%` of Cons RevOps, `-66.05%` vs `2,050`); MD&A p.19 `768 lakhs` (`3.0510%`, printed `-66.0%` vs actual arithmetic `-62.54%`).
- **`debtEbitda` sensitivity:** cash-netted `20.7186x`, gross `22.6124x`, lease-included (`+46,795.50`) `28.7077x` — all hit rung `30`.
- **Absence decisions:** `revpar` / `revparGrowth` `MISSING / NOT_REPORTED` (brand-level RevPAR only on p.9; `ADR × occ` not registered in `DERIVATIONS`); `gopMargin` `MISSING / NOT_REPORTED` (`0` GOP hits across 249 pages); `roic` `MISSING / NEGATIVE_BASE` (Cons P&L p.92 `PBT = (21,874.42) ≤ 0`, `resolve.ts` returns `DERIVATION_BLOCKED / FIELD_NEGATIVE_BASE`); `demandQualityMix` `MISSING / DERIVATION_NOT_SUPPORTED`.
- **Minor source caveats checked:** Board's Report p.22 prints EBITDA `8,326.15` (includes `873.32` finance income, not used); MD&A p.19 prints total comprehensive loss `(18,827)` vs audited p.92 `(18,676.37)` / PAT `(18,654.17)`.
- **Engine reproduction:** `composite = 46.4` (`managed`; `owned`/`leased` counter-check `46.5`, `Δ = +0.1`), `auditSeal.passed = true`, `100%` agreement, `recordDigest = 700a787923704df93a7e24412f3409f751d52d42e934718f2061ce491761c475`, `artifactDigest = 33d9cc01ad4d14164b05628ebf13d753b42ce0778e1d742f9569adbc56a7d2f3`.

---

## 3. Record 6 — `SINCLAIRS-FY2026-OBSERVATION-01` (PR `#850`, merge `289d7b19`)

### 3.1 Archived Document, Decoding Provenance & Identity
- **PDF:** `evidence/real-issuer/W11-EV-SINCLAIRS-INTAKE/Sinclairs_Annual_Report_2025-26.pdf`
  - Bytes: `5,054,075` · Header: `%PDF-1.7` · SHA-256: `69e703f4fb0154cef48dd2131eee7dbf7bd7831ac19888e4975a8b361ca189c5` — **MATCH**
- **Sidecar:** `docs/integration/artifacts/w11-ev-observation-sinclairs-fy2026-2026-12-17/pages.json`
  - Bytes: `281,759` · Pages: `80 / 80` non-empty · SHA-256: `8f808d8cfbace20244391f3c19ac96328bfce6f7933f037dbc4f4e6a22ae7211` — **MATCH**
  - Raw `pypdf` `.pypdf.bak` provenance (PR `#850`): `745,531` B, SHA-256 `2b1123a03ccde374019aa1539eef0597e13365920c6b5960332068d91104d518`; 40 pages (`[2–5, 34–69]`) decoded from 87 `/MT<n>` glyph codes via `cp1252` (`0` leftover `/MT` or C1 control codes; raw PDF untouched).
- **Published date & audit:** Reg 34 cover letter `2026-08-11` (PDF p.1; authoritative filing date). B S R & Co. LLP audit report `2026-05-21`, UDIN `26055757ZURERG3701` (p.28–31). Sole entity per CARO 2020 clause 3(ix)(e) (p.30; no subsidiaries, associates, or JVs).
- **Identity (no LEI):** No LEI appears in the PDF. Live GLEIF Golden Copy API queries (`2026-12-17T00:00:00Z`) for `L55101WB1971PLC028152`, `Sinclairs Hotels`, and `country=IN&fulltext=SINCLAIRS` all returned `total: 0`. `issuer.lei` is kept `null` (never fabricated); `validateObservation` reports `LEI_SHAPE_INVALID` as its **sole** issue (`0` other issues). Admitted under `PA-W11-VER-01` `OBSERVATION_RULES[0]` ("LEI or equivalent") + Rev 6 via primary-filing CIN `L55101WB1971PLC028152` (p.34/35) and BSE `523023` / NSE `SINCLAIR` / CSE `029074` (p.1). (ISIN `INE985A01022` is from exchange metadata and is noted as not printed verbatim inside the PDF.)

### 3.2 Independent Numeric Re-Derivation (INR Lakh)

| Field | Formula / Source | Sealed Value | Python Re-Derived | Diff | Band (v3.1.0) | Status |
| :--- | :--- | :---: | :---: | :---: | :---: | :---: |
| `ebitdaMargin` | `2,215.39 / 6,241.90 × 100` (MD&A p.12 & P&L p.35: `1,193.90 + 291.05 + 730.44 = 2,215.39`) | `35.492238%` | `35.492238%` | `0` | `90` (`> 35`) | **MATCH** |
| `roic` | `NOPAT / avgIC × 100`: `EBIT = 1,484.95`, `taxRate = 288.46 / 1,193.90 = 0.241612`, `NOPAT = 1,126.169000`, `avgIC = (15,879.58 + 14,114.24) / 2 = 14,996.91` (p.34/35) | `7.509340%` | `7.509340%` | `0` | `60` (`6–10`) | **MATCH** |

### 3.3 `NIL_BY_DISCLOSURE`, Genuine `NOT_APPLICABLE`, & Sensitivities Verified
- **`debtEbitda` (`NIL_BY_DISCLOSURE / DECLARED_NIL_IN_SOURCE`):** All 3 verbatim borrowings-nil statements verified in `pages.json` (MD&A p.12, CARO 3(ix)(a)/(c) p.30, Note 36 p.62); BS p.34 has no borrowings line; Note 19 (p.53, `143.99`) has no current maturities; Note 27 (p.54, `291.05`) is 100% lease liability interest. Ind AS 116 lease liabilities (`3,199.93` NC + `238.85` C = `3,438.78` lakh; FY25 `2,061.59`; undiscounted `4,853.80` p.60; cash outflows `855.90` p.64; short-term lease expense `23.66` p.55/64) are recorded in `perimeter.borrowingsAndLeases`. Under W07 `capitalStructure.ts` (Ind AS 116 lease-inclusive, `3` bound `NIL_BY_DISCLOSURE` borrowings), `qualifyIssuerToEngines` resolves `debtEbitda = 3,438.78 / 2,215.39 = 1.552223x` (rung `90`).
- **`feeMix` (`NOT_APPLICABLE / SECTOR_METHOD_NOT_APPLICABLE` — 3rd genuine NA in corpus):** Complete Note 23 (p.53) revenue disaggregation (`3,362.05 + 2,312.89 + 63.35 + 185.62 = 5,923.91`) contains no management/franchise fee line; owner-operator sole entity.
- **`roic` sensitivity (Note 24 p.54):** sealed no-fin-income-netting `7.5093%` (rung `60`, matching Chalet precedent); net Note 24 interest (`0.76 + 61.14 + 14.21 + 2.83 = 78.94`) `7.1101%` (rung `60`); net all investment income (`78.94 + 123.17 + 108.29 = 310.40`) `5.9397%` (rung `40`).
- **Absence decisions:** `occupancy`, `revpar`, `revparGrowth`, `gopMargin` `MISSING / NOT_REPORTED` (`0` GOP hits; `occupancy` narrative-only on p.11); `demandQualityMix` `MISSING / DERIVATION_NOT_SUPPORTED`.
- **Engine reproduction:** `composite = 77.1` (`owned`), `auditSeal.passed = true`, `100%` agreement, `recordDigest = 4608bcb23e20e642dd2720bb2978f4039530caab37c3032635ae91ed617ab2b4`, `artifactDigest = de6c3c95069831aaf6da75336cda35ede208c790df0313857454848dcdcb47a4`.
