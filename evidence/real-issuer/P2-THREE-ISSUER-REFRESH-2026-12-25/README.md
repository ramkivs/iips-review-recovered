# P2 — Three-Issuer Refresh Successor Candidate (2026-12-25)

Append-only Phase 2 successor candidate bundle for the 3 currently structured real issuers (`Infosys`, `Marico`, `KEC`). Historical evidence bundles (including `S4-R3-FILING-REFRESH-2026-11-14/runs/candidate-manifest.json` pinned at `sha256:b9217419…`) are untouched. No raw PDFs are merged into `main`.

## Candidate Summary

- **Schema:** `IIPS_INVESTMENT_FUNDAMENTALS_V5` (supports bound `NIL_BY_DISCLOSURE`, `SHARES_OUTSTANDING`, `RD_EXPENSE_RECOGNISED`)
- **Dataset version (`contentDigest`):** `sha256:295ae099d9a541c84f392c2c24dfd7fe0215850795ad6e8521b452e8d0a72cf6` (updated with PDF-verified Infosys `FY25` consolidated D&A `4,812` and `FY25–FY26` borrowings citations; supersedes prior P2 builds `sha256:a832d5b728aba936a3b0d770739c2da97fef06f90c8099ba9234f665c7ac4d05` and `sha256:d322cdb0a97ecd212fbc316d576aa498b15081126fb0704241c7fc2e4da30af6`)
- **Supersedes:** `sha256:bdfb2527389d1e9701dd87125f053ee6197e286fa7602bc6a558e4c7fee0504b` (V1, 3 issuers, 11A + 2Q, 0 prices, 0 metrics, 0 corporate actions)
- **Cross-checked:** `S4-R3-INFOSYS-REFRESH-2026-11-19` (`sha256:ce341a125445de1f30b48d150a925151749b69623250e86bbc12c408a0bd0003`)
- **Population:** 3 issuers, 3 securities, 5 listings, **13 annual periods**, **5 quarterly periods**, **28 closing prices**, **4 operating metric records**, **2 corporate actions**, **0 ingestion issues**
- **Completeness honesty:** Legacy manifest reports `quality: good` / `completenessPct: 100` (legacy cap). Phase 1 `statementCompleteness` reports **`55.3%`** (`410 / 741` `PRESENT` cells across `57` permitted V5 line items, `0 IMPUTED`, excluding prices/metrics/corporate actions).

## Provenance & Fail-Closed Decisions

1. **Infosys (`Technology`, `subSegment: "it-services"`):**
   - `roster.json` and `operating-metrics.csv` copied verbatim from `A1-INFOSYS-SUBSEGMENT-2026-12-22/ingest-input-refresh-2026-12-22/`.
   - `periods.csv` derives from `A1-INFOSYS-SUBSEGMENT-2026-12-22` with PDF-verified updates recorded in `runs/infosys-fy24-fy26-pdf-verification.json` (source: `evidence/technology-intake-raw@d4a6f5d386fbc58193c33be4f696265964860771`):
     - `FY24` (`TECH-INFY-FY24.pdf`, 352 pp, `sha256:93fcc9d4…`): consolidated D&A `4,678` confirmed (PDF pp. 272, 279, 337; standalone ref `2,944`); no-outstanding-borrowings & CARO 3(ix)(a) confirmed (PDF pp. 302, 225, 188); Note 2.11 bound-nil borrowings & `WI5-preference-capital-review` preserved untouched.
     - `FY25` (`TECH-INFY-FY25.pdf`, 369 pp, `sha256:a2b9acdf…`): consolidated D&A updated to **`4,812`** (PDF pp. 276, 283, 345; standalone ref `2,619`); `LONG_TERM_BORROWINGS` & `SHORT_TERM_BORROWINGS` bound-nil text cites PDF pp. 307, 228, 192 (CARO 3(ix)(a)).
     - `FY26` (`TECH-INFY-FY26.pdf`, 383 pp, `sha256:602f04ec…`): consolidated D&A `4,902` confirmed (PDF pp. 287, 294, 356; standalone ref `2,394`); `LONG_TERM_BORROWINGS` & `SHORT_TERM_BORROWINGS` bound-nil text cites PDF pp. 319, 241, 205 (CARO 3(ix)(a)).
     - `FY22–FY23` borrowings and `FY25–FY26` `CURRENT_MATURITIES_OF_LONG_TERM_DEBT` & `PREFERENCE_CAPITAL` remain strictly empty (`NOT_REPORTED`, fail-closed, no zero-backfills).
   - `corporate-actions.json` copied verbatim from `L031-INFOSYS-WINDOW-COVERAGE-2026-11-20` (strict superset of `S4-R8`: `CA-INFY-BONUS-2018-09-06` + `CA-INFY-BUYBACK-TENDER-2025-12-04`).
   - `TM_NRR` and `TM_RECURRING_REVENUE_PCT` remain strictly **absent**.
2. **Marico (`Consumer`):**
   - `roster.json` and `periods.csv` (`FY22–FY26` + `Q1–Q2 FY27`) copied verbatim from `S4-R3-Marico-QUARTERLY-REFRESH-2026-11-19/ingest-input/marico/`.
3. **KEC (`Industrials`):**
   - `roster.json` and `periods.csv` (`FY24–FY26` + `Q1–Q2 FY27`) copied verbatim from `S4-R3-FILING-REFRESH-2026-11-14/ingest-input/kec/`.
   - `IN_BOOK_TO_BILL` remains strictly **absent**.
4. **Prices (`28` total, no branch merge):**
   - 7 NSE Bhavcopy EQ closing dates (`2023-03-31`, `2023-09-29`, `2024-03-28`, `2024-09-30`, `2025-03-28`, `2025-09-30`, `2026-03-30`) × 3 issuers extracted from `evidence/industrials-intake-raw@81eb71d7c897a9d9e8c27993555347e2dca0da30` (3 zips byte-identical to `evidence/technology-intake-raw@d4a6f5d386fbc58193c33be4f696265964860771`).
   - 2 current-window NSE UDiFF Bhavcopy EQ closing dates (`2026-12-21` and `2026-12-24`, **1 day before `2026-12-25`**) × 3 issuers verified from `evidence/prices-bhavcopy-2026-12-25-raw@d7ad255c73ee8d8ee4cc00a756cc40e912834507`: `2026-12-21` (`INFY=1115.0`, `MARICO=950.0`, `KEC=304.6`) and `2026-12-24` (`INFY=1083.5`, `MARICO=950.0`, `KEC=309.85`).
   - Infosys also retains `2026-11-06` BSE close `1180.65` (`WI2-PRICE-OBSERVATION-2026-11-06`), giving **10** Infosys, **9** Marico, and **9** KEC closes.
   - Every entry pins `branch@commitSHA:path` + `sha256` in `sourceRef`.

## Verification (`runs/`)

- `verifyManifest`: `ok: true`, `mismatches: []`, `digestOk: true`
- `verify-installed-dataset.ts`: exit `0`, 8/8 file digests recomputed, 0 issues
- **Freshness as of `2026-12-25`:** all 3 issuers `STALE` (`VALUATION_BASIS_BEYOND_PNL_WINDOW`) — annual basis `2026-03-31` is `269d` old; latest reported `Q2 FY27` (`2026-09-30`) is `86d` old; `0` sequence gaps.

## Custody Notes (No Raw PDF Merges, No Edits)

- **Materials (`MAT-TATASTEEL-FY26`):** `evidence/materials-intake-raw@bbb402215db2e1934435adc257ce3146b59075a2:evidence/real-issuer/W11-EV-MATERIALS-INTAKE/raw/MAT-TATASTEEL-FY26.pdf` is a `34,574,951`-byte PDF (git blob `dbce1eaf76e7918f81c66f92c1a492155d3f4d46`). `main`'s `materials-operator-manifest.json` (`utf-8-sig` with UTF-8 BOM, `sha256:ebcbcf140843ab9f51d2f3cccef67b600c0ec6ac27781d42dbbce47a25c4d610`) still lists `MAT-TATASTEEL-FY26.html` with note requesting download of the linked PDF.
- **Capital Markets (`KOTAKAMC` duplicate check):** On `evidence/capital-markets-ev3-raw@771f14e85c7832497de8f3bb43e6424c8a0648d6`, the two files are **distinct documents, not duplicates**:
  - `KOTAKAMC_FY 2025-26.pdf`: `992,866` bytes, `sha256:c4fb1fc6ae6750a3fddb12dd9fd5a3d331e2dcb58083a2ac1a2b75c204b9f4a2`, git blob `8eeed3e56a4e3dcd74dbbd36a6d0fd52ecd8b355`, `%PDF-1.7`, ~105 pages.
  - `KOTAKAMC_FY26.pdf`: `11,729,303` bytes, `sha256:b2255be191359546b9ce993c74b807813e6baab26e2e8bc19a7706cd3fcd4d24`, git blob `1fc72c8e2905a85599b75a024152c2751b15e04c`, `%PDF-1.6`, ~274 pages.
- **Energy (on `main`):**
  - `67184500312.pdf`: **133-byte** Git LFS pointer stub (`sha256:c1115b6a1c4aee2bc7f09f34da683d12954e921b94d268b678dc5410a6ba39e4`).
  - `NRG-L1-ONG-FY21.pdf`: **134-byte** Git LFS pointer stub (`sha256:ff0db4f35b3de4a4f7e91db9adde690f80640e01c55d47c50fb931ca8f4671a9`).
  - `NRG-L1-ONG-FY23.pdf`: **17,123,164-byte** real `%PDF-1.6` (`sha256:fa0649cda5c52e48bb164e84d3f794613b88fe992c4669bd6d786e257917c424`) repaired on `main` without updating `energy_intake_manifest.json` (`sha256:153975dc53166f60535dc017c0a47c9174996a7dffcb67e059c5b820bb73c19f`).
