# IID Decision O3 — P3B Combined 55 Life Insurance Admission (2026-12-27)

**Decision identifier:** `O3`  
**Decision date:** 2026-12-27  
**Pack:** `P3B-COMBINED-55-INS-LIFE-2026-12-27`  
**Instrument:** `OPERATOR_DECLARATION`  
**Redistribution:** `NOT_AUTHORISED`

## 1. Operative Text

> Personal-use operator declaration admitting the newly extracted `hdfclife` and `sbilife` bundles under `evidence/real-issuer/P3B-COMBINED-55-INS-LIFE-2026-12-27/ingest-input` together with the 53 unchanged bundles previously admitted under `P3B-COMBINED-53-NET-DEBT-FIX-2026-12-27`

## 2. Prior Record Pinned

- `docs/integration/IID-O3-P3B-COMBINED-53-NET-DEBT-FIX-PA-DECISION-2026-12-27.md` (`sha256:7cd357cad2c668891ab09507cc8da17b1817f9216b641623327068e02839a196`)

## 3. Admitted Additions

Two new standalone `IRDAI_STATUTORY` (`CRORE`) life-insurer constituent bundles (FY24–FY26, 3 annual periods each, 15 operating metrics each, 4 NSE Bhavcopy EQ closes each), sourced from verified custody Annual Report PDFs on `evidence/insurance-life-intake-raw@e4e21e7faca401d0f0977069a4908a118664dd32` (`evidence/real-issuer/W11-EV-INSURANCE-INTAKE/raw/`) and NSE Bhavcopy archives on `evidence/prices-bhavcopy-2026-12-25-raw@d7ad255c73ee8d8ee4cc00a756cc40e912834507` (all 53 prior bundles unchanged):

- `hdfclife` (`IN:CIN:L65110MH2000PLC128245`, `INE795G01014`, Insurance / `life`): `sha256:d624646790dbb12127fa744c2216526327f8c637947aa120edcfebd74bc331b1`
  - PDFs: `INS-HDFCLIFE-FY24.pdf` (`sha256:b82ad6b68b3ab5158772246131d93ca6bd3f0173801021823d94844e4f2fb00c`), `INS-HDFCLIFE-FY25.pdf` (`sha256:937c706554133dfd9b3dbc82cb04661bb069ec51bc1255ef67314da4b59aec90`), `INS-HDFCLIFE-FY26.pdf` (`sha256:379932f143c0c0d77ae9afe306e7c0bf06445aff4d6572ccb7931670eaf90543`).
  - NSE EQ closes: `2024-03-28` `633.35`, `2025-03-28` `685.70`, `2026-03-30` `590.60`, `2026-12-24` `583.15`.
  - EV / VNB / APE / VNB Margin / Solvency: FY24 `47,468` / `3,501` / `13,291` / `26.3%` / `1.87`; FY25 `55,423` / `3,962` / `15,479` / `25.6%` / `1.94`; FY26 `62,139` / `4,034` / `16,641` / `24.2%` / `1.77`.
  - Disclosures: FY24 Form A-BS/PL/RA/R&P printed in INR `'000` (÷10⁴ → Cr); FY25–FY26 in INR Lakh (÷10² → Cr). Schedule 7 Borrowings are unsecured IRDAI-compliant NCDs with Nil due within 12 months (`LONG_TERM_BORROWINGS`: `950.00` / `2,950.00` / `3,099.00` Cr). FY24 net income tax refund inflow (`1,394.87` Cr, p. 319) left blank for `INCOME_TAX_PAID` because V5 enforces `POSITIVE_MAGNITUDE`. `IM_COMBINED_RATIO` unpublished for life insurers; `IM_PERSISTENCY` held back pending PA basis ruling.
- `sbilife` (`IN:CIN:L99999MH2000PLC129113`, `INE123W01016`, Insurance / `life`): `sha256:e891f97d410cc0ce2e1f767ceac98606aa6db318ba07457893261e5155992173`
  - PDFs: `INS-SBILIFE-FY24.pdf` (`sha256:028086611654460a9543ef3f3b41eba679b83e236cfbcc5038995f5fc5d6ca07`), `INS-SBILIFE-FY25.pdf` (`sha256:343203db0e93d6fbddd431dd46a969012b83628023a39dcaf73646ef4a09a84b`), `INS-SBILIFE-FY26.pdf` (`sha256:5233a7a1b89c2d05c18f09c2fbf47e23be88642f7f392fda4915ed5819ce7a7e`).
  - NSE EQ closes: `2024-03-28` `1500.25`, `2025-03-28` `1547.85`, `2026-03-30` `1777.30`, `2026-12-24` `1739.50`.
  - EV / VoNB / APE / VNB Margin / Solvency: FY24 `58,259` / `5,548` / `19,723` / `28.1%` / `1.96`; FY25 `70,250` / `5,954` / `21,417` / `27.8%` / `1.96`; FY26 `80,791` / `6,667` / `24,266` / `27.5%` / `1.90`.
  - Disclosures: FY24 Form A-BS/PL/RA/R&P printed in INR `'000` (÷10⁴ → Cr); FY25–FY26 in INR Lakh (÷10² → Cr); EV/VoNB/APE printed in INR billion (×100 → `INR_CRORE`). FY26 `IM_EMBEDDED_VALUE` uses the official WTW-reviewed, Board-reported closing IEV of INR `807.91` bn (`80,791` Cr, post GST & Labour code impact of `-5.70` bn); pre-impact closing IEV was INR `813.61` bn (`81,361` Cr, FY26 p. 256). `TOTAL_INCOME` uses Policyholders' Form A-RA `Total (A)` excluding Shareholders' Account contribution transfers for 3-year comparability (`131,003.83` / `115,780.45` / `111,100.83` Cr). Borrowings are nil across FY24–FY26. `IM_COMBINED_RATIO` unpublished for life insurers; `IM_PERSISTENCY` held back pending PA basis ruling.

## 4. Candidate Dataset

- Schema: `IIPS_INVESTMENT_FUNDAMENTALS_V5`
- Dataset version: `sha256:4604a5f0c884b181b2850d4fc9ca0cf7eecbcdf2eb9610a0e03d2051822897cb`
- Coverage: `55` issuers, `50` securities, `52` listings, `186` prices, `175` annual periods, `5` quarterly periods, `331` operating metrics, `2` corporate actions, `55/55` issuers with `>=3` annual periods, `0` errors, `0` warnings, `13/13 G1_ENABLED`.
- Engine v1 valuation impact: `P_EMBEDDED_VALUE` now live across all 3 life insurers (`LICI`, `HDFCLIFE`, `SBILIFE`: `3/4` Insurance issuers, `ICICIGI` general insurer excluded as expected); `73/148` live method results (`49.3%`, `+4` vs `69/144` under the same `applicable && !notApplicableReason` predicate, `0` violations).
  - `HDFCLIFE`: `P_EMBEDDED_VALUE` `₹565.77` mid (`₹480.90–₹650.63`, `1.965x` EV) vs `₹583.15` close (`2026-12-24`).
  - `SBILIFE`: `P_EMBEDDED_VALUE` `₹1,781.50` mid (`₹1,514.27–₹2,048.72`, `2.213x` EV) vs `₹1,739.50` close (`2026-12-24`).
  - `LICI`: `P_EMBEDDED_VALUE` `₹2,171.03` mid (`₹1,845.38–₹2,496.69`, `1.740x` EV) vs `₹401.50` close (`2026-12-24`).

## 5. Restrictions

- Local personal use only
- Single user; local host only.
- No commercial or production deployment.
- No SaaS, multi-user, hosted or service-bureau use.
- No redistribution
- No re-licensing or transfer
