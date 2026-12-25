# PR-3A-1 — Wave 3A Custody Addendum & Identity Staging (2026-12-25)

Additive-only custody pinning and `IIPS_INVESTMENT_IDENTITY_V1` identity staging for Wave 3A (Auto, Hospitality, Healthcare, and Banking quarterly preflight).

- **Base `main` commit:** `5c1872fbae4ff385e1691327f9af247a95bffe08` (PR #927 merged)
- **Active V5 candidate (untouched):** `sha256:295ae099d9a541c84f392c2c24dfd7fe0215850795ad6e8521b452e8d0a72cf6`
- **Market identity anchor (`2026-12-24` NSE CM UDiFF Bhavcopy):** `evidence/prices-bhavcopy-2026-12-25-raw@d7ad255c73ee8d8ee4cc00a756cc40e912834507:evidence/real-issuer/P2-BHAVCOPY-2026-12-25/raw/BhavCopy_NSE_CM_0_0_0_20261224_F_0000.csv` (`sha256:abc68f0f3cab901a24839d5c9532c01d7a85016669e417ec4d79969eb748079a`)
- **Boundaries held:** No raw PDFs/CSVs/ZIPs merged into `main`; no historical bundles, folders, or prior O3 records modified; `IIPS_G3_DATABASE_PATH` and `authorizationRecords.ts` untouched; Wave 3B not started.

## Artifacts Added

- `evidence/real-issuer/W11-EV-AUTO-INTAKE/raw-push-addendum.json` — Independent re-hash of all `15/15` raw objects directly from `origin` on `evidence/auto-intake-raw@4fcd5e27578272eee65a8f19b2c6a64f861d2421` (`0` LFS stubs).
- `evidence/real-issuer/P3A-CUSTODY-2026-12-25/banking-inventory-addendum.json` — `43/43` on-`main` Banking quarterly PDFs re-hashed (`0` SHA mismatches vs `raw/intake-manifest.csv`, `43/43` blank `ContentChecked`).
- `evidence/real-issuer/P3A-CUSTODY-2026-12-25/healthcare-inventory-addendum.json` — `30/30` on-`main` Healthcare transferred files re-hashed (`0` SHA mismatches vs `transfer-receipt.json`), flagging `4` failed downloads, `3` HTML `annual_report` landing pages, and `1` byte-identical supporting PDF pair (`extra1 == extra2`).
- `evidence/real-issuer/P3A-CUSTODY-2026-12-25/hospitality-inventory-addendum.json` — `26/26` on-`main` Hospitality files re-hashed across 11 folders (`0` LFS stubs), pinning both `W11-EV-LEMON-TREE-INTAKE` and `W11-EV-LEMON_TREE-INTAKE` in place and flagging `SINCLAIR` missing GLEIF LEI JSON.
- `evidence/real-issuer/P3A-CUSTODY-2026-12-25/eligible-roster.json` — `IIPS_INVESTMENT_IDENTITY_V1` staged roster (`20` issuers: `13 ELIGIBLE` annual scope, `7 EXCLUDED` = `4` Banking quarterly-only preflight + `3` Auto excluded).
- `evidence/real-issuer/P3A-CUSTODY-2026-12-25/listing-map.json` — `IIPS_INVESTMENT_IDENTITY_V1` staged NSE `EQ` listing map (`19` listings verified on `2026-12-24`; `TATAMOTORS` absent post-demerger).
- `evidence/real-issuer/P3A-CUSTODY-2026-12-25/digests.json` — Exact byte sizes and SHA-256 hashes for all staged JSON files.

## Unresolved Identity & Custody Mismatches

1. **`HYUNDAI` CIN drift (Auto):** `auto-e06-frozen-dataset.json` carries pre-IPO `U29309TN1996PLC035377`, whereas `AUTO-HYUNDAI-FY26.pdf` (pp. 96, 98, 124–126, 153, 158–160, 187) prints listed CIN `L29309TN1996PLC035377`. Staged roster uses `L29309TN1996PLC035377`.
2. **`TATAMOTORS` demerger / `SMLISUZU` rename / `ATULAUTO` staleness (Auto):** `TATAMOTORS` is absent on `2026-12-24` (demerged into `TMPV` `INE155A01022` and `TMCV` `INE1TAE01010`); `SMLMAH` (`INE294B01019`) lacks FY25 production/capacity/domestic-unit disclosures and verified MCA CIN; `ATULAUTO` filings cover FY18–FY20 only. All three are `EXCLUDED`.
3. **`HDFCBANK` Q2FY27 CIN digit mismatch (Banking):** `HDFC_Bank_Q2FY27_Results.pdf` p. 1 extracts as `L66920MH1994PLC080618`, whereas `HDFC_Bank_Q4FY26_Results.pdf` p. 1 prints statutory CIN `L65920MH1994PLC080618`.
4. **`SBIN` statutory bank (Banking):** State Bank of India has no MCA CIN (SBI Act, 1955); staged under `issuerKeyBasis: "EQUITY_ISIN"` (`IN:EQISIN:INE062A01020`).
5. **Banking custody scope:** Quarterly PDFs only (`Q3FY26`–`Q2FY27`), `0` annual reports, `43/43` blank `ContentChecked`. All 4 Banking issuers are staged as `EXCLUDED` / `OUT_OF_SCOPE` (preflight track only).
6. **`LEMONTREE` CIN state shift & split folders (Hospitality):** Registered office shifted from historical Delhi `L74899DL1992PLC049022` to Haryana `L74899HR1992PLC140546` (matches GLEIF JSON); PDFs remain split across `W11-EV-LEMON-TREE-INTAKE` and `W11-EV-LEMON_TREE-INTAKE` (both pinned untouched).
7. **`SINCLAIR` missing GLEIF LEI (Hospitality):** No GLEIF LEI JSON in `W11-HOSP-GLEIF-LEI/`.
8. **Healthcare failed downloads & HTML landing pages:**
   - Unpatched failed downloads (`curl exit 22`): `max_healthcare_institute_fy202425_ar`, `cipla_fy202425_extra1`.
   - Patched failed downloads: `max_healthcare_institute_fy202526_ar` (via `_ar_v2.pdf`), `dr_reddy_s_laboratories_fy202425_ar` (via `_20f.pdf`).
   - HTML `annual_report` landing pages: `apollo_hospitals_enterprise_fy202425_ar.html` (**unpatched**), `cipla_fy202425_ar.html` (patched by `_ar_v2.pdf`), `dr_reddy_s_laboratories_fy202526_ar.html` (patched by `_ar_v2.pdf`).
   - Byte-identical duplicate supporting PDFs: `dr_reddy_s_laboratories_fy202526_extra1.pdf` == `dr_reddy_s_laboratories_fy202526_extra2.pdf`.
