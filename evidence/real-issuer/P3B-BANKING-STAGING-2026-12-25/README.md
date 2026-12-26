# PR-3B — Banking `FY24–FY26` Audited AR Staging (`P3B-BANKING-STAGING-2026-12-25`)

Stages the **`4` Banking issuers** (`HDFCBANK`, `ICICIBANK`, `SBIN`, `AUBANK`) × **`3` audited standalone annual periods (`FY24`, `FY25`, `FY26`)** from the cryptographically verified custody branch `origin/evidence/banking-ar-intake-raw@df7e2bc5f76cb6b696af4f7d92cbb7a16b55d252` (`12/12` PDFs + `manifest-2.csv`), completing **`13 / 13` sectors** in `P3B-COMBINED-52`.

> **Status:** `DATA_STAGED_V5_CANDIDATE` (unsigned `DRAFT` O3 packet at `docs/integration/IID-O3-P3B-COMBINED-52-PA-DECISION-DRAFT-2026-12-25.md`). Sealed quarterly intake `W11-EV-BANKING-INTAKE/` remains **untouched**. No raw PDFs are committed to the repo.

## Dataset Verification

| Run | `datasetSchema` | `datasetVersion` | Sector Gate | Usable / Withheld | Stmt % / Metric % | Issues |
|---|---|---|---|---|---|---|
| Standalone (`4` banks) | `IIPS_INVESTMENT_FUNDAMENTALS_V5` | `sha256:6dc06e921483648522567aa11313f76a24b144966003d26ca6bb0f3183ea7c83` | `Banking: G1_ENABLED` | `3 / 0` | `100% / 100%` | **`0` errors, `0` warnings** |
| Combined-52 preview | `IIPS_INVESTMENT_FUNDAMENTALS_V5` | `sha256:6e2e845246173355e769a07adc17422edb672e56ad64445276cd6b185133843e` | **`13 / 13` sectors measured** | `26` usable (`47/52` `COVERED`) | `Banking: 100% / 100%` | **`0` errors, `0` new warnings** (`16` pre-existing) |

## Issuers & Extracted Scope (`12` Annual Periods, `72` KPIs, `20` Prices)

| Ticker | Canonical `issuerId` | Sub-segment | FV | Standalone Periods | KPIs (`BM_*` × `3` yrs) | Bhavcopy EQ Closes |
|---|---|---|---|---|---|---|
| `HDFCBANK` | `IN:CIN:L65920MH1994PLC080618` | `private-bank` | `₹1` | `FY24–FY26` | `18` | `5` (`2024-03-28` → `2026-12-24`) |
| `ICICIBANK` | `IN:CIN:L65190GJ1994PLC021012` | `private-bank` | `₹2` | `FY24–FY26` | `18` | `5` (`2024-03-28` → `2026-12-24`) |
| `SBIN` | `IN:EQISIN:INE062A01020` | `psu-bank` | `₹1` | `FY24–FY26` | `18` | `5` (`2024-03-28` → `2026-12-24`) |
| `AUBANK` | `IN:CIN:L36911RJ1996PLC011381` | `sfb` | `₹10` | `FY24–FY26` | `18` | `5` (`2024-03-28` → `2026-12-24`) |

## Accounting & Audit Notes

- **Taxonomy:** `IGAAP` (Banking Regulation Act, 1949 / RBI Indian GAAP — Ind AS for Scheduled Commercial Banks remains deferred by RBI).
- **Scale:** All `4` banks report standalone Form A/B/CF in `₹ in '000`; divided by `10,000` into `₹ Crore` (`source_scale=CRORE`).
- **Capital & Shares:** `TOTAL_EQUITY = Capital + ESOP/ESUS outstanding + Reserves & Surplus`, `NON_CONTROLLING_INTEREST = 0.0`. `PREFERENCE_CAPITAL` carries verbatim `NIL[...]` quotes from each bank's `Schedule 1`.
- **`HDFCBANK` 1:1 bonus (`2025-08-28`):** `7,677,039,761` bonus shares allotted (`HDFCBANK_FY26_Annual_Report.pdf` Note 18(1) p.377). `FY26` EPS (`48.62 / 48.40`) & shares (`15,393,368,328`) are post-bonus; `FY25` (`88.29 / 87.90`, `7,652,221,674` sh) and `FY24` (`85.83 / 85.44`, `7,596,910,662` sh) stay on as-filed pre-bonus basis to align with FY-end NSE Bhavcopy closes (`₹1,828.20` on `2025-03-28`, `₹1,447.90` on `2024-03-28` vs post-bonus `₹731.55` on `2026-03-30`).
- **`SBIN` keyBasis:** Statutory banking corporation constituted under the SBI Act, 1955 (no MCA CIN; canonical key `IN:EQISIN:INE062A01020`). FY26 QIP allotted `305,997,552` shares on `2025-07-21`.
- **`AUBANK` Fincare amalgamation:** Effective `2024-04-01` (`73,525,352` shares allotted in `FY25`, AS-14 pooling of interest); `FY24` is pre-amalgamation standalone, `FY25–FY26` include eFincare SFB.
- **KPI basis:** `BM_CET1`, `BM_CAR`, `BM_NIM`, `BM_GNPA`, `BM_NNPA` sourced directly from RBI `Schedule 18` / MD&A disclosures (`OPERATOR_ENTERED`). `BM_CASA` computed verbatim from audited `Schedule 3` `(Demand Deposits + Savings Bank Deposits) / Total Deposits`.
- **Dividend basis:** `DIVIDENDS_PAID` sourced from Cash Flow Statement dividend paid outflow magnitude (consistent with prior `P3B` packs).
- **Custody PDFs:** All `12` PDFs (`205.03 MiB`) reside on `origin/evidence/banking-ar-intake-raw@df7e2bc5` under `evidence/real-issuer/W11-EV-BANKING-AR-INTAKE/raw/`; `manifest-2.csv` sha256 verified verbatim.
