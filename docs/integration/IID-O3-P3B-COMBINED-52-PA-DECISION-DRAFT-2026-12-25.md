# IID-O3-P3B-COMBINED-52-PA-DECISION-DRAFT-2026-12-25

> **Status: UNSIGNED DRAFT — NOT BINDING.**
> This draft is prepared for Principal Architect (PA) review only. It does **not** authorize installation, admission, or modification of `authorizationRecords.ts`, `PA-W11-VER-01`, or `IIPS_G3_DATABASE_PATH`.

## Proposed Admission Target

| Field | Value |
|---|---|
| Candidate Pack | `evidence/real-issuer/P3B-COMBINED-52-2026-12-25/` |
| `datasetSchema` | `IIPS_INVESTMENT_FUNDAMENTALS_V5` |
| `datasetVersion` / `contentDigest` | `sha256:6e2e845246173355e769a07adc17422edb672e56ad64445276cd6b185133843e` |
| Supersedes (pending signature) | `P3B-COMBINED-48` (`sha256:5172ae99ba0fee48a0aefd0adb8744a55eff3d30f05d140ce3b8da08c2ef4b1b`, O3 `sha256:b6b984c2…`, PR #941) |
| Added Sector Bundle | `P3B-BANKING-STAGING-2026-12-25/` (`4` issuers: `HDFCBANK`, `ICICIBANK`, `SBIN`, `AUBANK`; standalone `sha256:6dc06e921483648522567aa11313f76a24b144966003d26ca6bb0f3183ea7c83`; `0` errors, `0` warnings) |
| Custody Ref (Banking ARs) | `origin/evidence/banking-ar-intake-raw@df7e2bc5f76cb6b696af4f7d92cbb7a16b55d252` (`12/12` PDFs + `manifest-2.csv`) |
| Coverage Milestone | **`13 / 13` sectors measured (`outstanding: none`)**, `52` issuers (`47/52` `COVERED`), **`26` usable methods** across `13` sectors |
| Dataset Totals | `52` issuers / `47` securities / `49` listings / `145` annual + `5` quarterly periods / `264` operating metrics / `174` prices / `2` corporate actions |
| Verification | `verify-installed-dataset`: `22/26 PASS` (`0` errors; `16` pre-existing non-error warnings; `0` added by Banking; `Insurance`/`Utilities` `G3_WITHHELD`) |

## Explicit Non-Claims & Preserved Disclosures

1. `authorizationRecords.ts` remains at its `6` existing binding O3 records (latest `P3B-COMBINED-48` `sha256:b6b984c2…`) until the PA signs this decision.
2. `Banking` `BM_*` KPIs are `OPERATOR_ENTERED` extracted from audited `FY24–FY26` standalone Annual Reports (`IGAAP` / BR Act 1949; `Schedule 3` CASA ratio, `Schedule 18` / MD&A CET1, CAR, NIM, GNPA, NNPA).
3. `HDFCBANK` `1:1` bonus issue (`2025-08-28`, `7,677,039,761` shares): `FY26` shares/EPS are post-bonus; `FY25`/`FY24` remain as-filed pre-bonus to match FY-end NSE Bhavcopy closes.
4. `SBIN` uses `EQUITY_ISIN` (`IN:EQISIN:INE062A01020`) as a statutory corporation under the SBI Act, 1955 (no MCA CIN).
5. `AUBANK` `FY24` is pre-Fincare SFB amalgamation (`2024-04-01`); `FY25–FY26` include eFincare SFB.
6. Deferred V6 schema items (`IM_EXPENSE_RATIO_PCT` for `Insurance`; `LEASE_PRINCIPAL_PAID` for `Telecom`) remain tracked separately.

## PA Signature Block (UNFILLED — DRAFT)

- **Decision:** `[ ] APPROVE  [ ] REJECT  [ ] REQUEST CHANGES`
- **Signed By:** `_unfilled_`
- **Date (UTC):** `_unfilled_`
- **Notes:** `_unfilled_`
