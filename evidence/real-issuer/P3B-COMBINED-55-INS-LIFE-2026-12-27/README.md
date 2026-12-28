# P3B-COMBINED-55-INS-LIFE-2026-12-27

Candidate `IIPS_INVESTMENT_FUNDAMENTALS_V5` dataset pack admitting **HDFC Life Insurance Company Limited** (`IN:CIN:L65110MH2000PLC128245`, `INE795G01014`) and **SBI Life Insurance Company Limited** (`IN:CIN:L99999MH2000PLC129113`, `INE123W01016`) FY24–FY26 alongside the 53 unchanged constituent bundles from `P3B-COMBINED-53-NET-DEBT-FIX-2026-12-27`.

- **Dataset version / content digest:** `sha256:4604a5f0c884b181b2850d4fc9ca0cf7eecbcdf2eb9610a0e03d2051822897cb`
- **Authorization record:** `docs/integration/IID-O3-P3B-COMBINED-55-INS-LIFE-PA-DECISION-2026-12-27.md` (`sha256:6098a31be94552758bc5570c8fbab782103caa698c15dbc2ad6066e0bb2f3206`)
- **Coverage:** 55 issuers, 50 securities, 52 listings, 186 prices, 175 annual periods, 5 quarterly periods, 331 operating metrics, 2 corporate actions, 55/55 issuers with ≥3 annual periods, 0 errors, 0 warnings, 13/13 `G1_ENABLED`.
- **Custody PDFs:** `evidence/insurance-life-intake-raw@e4e21e7faca401d0f0977069a4908a118664dd32` (`evidence/real-issuer/W11-EV-INSURANCE-INTAKE/raw/INS-{HDFCLIFE,SBILIFE}-FY{24,25,26}.pdf`).
- **Prices:** NSE Bhavcopy EQ closes (`2024-03-28`, `2025-03-28`, `2026-03-30`, `2026-12-24`) from `evidence/prices-bhavcopy-2026-12-25-raw@d7ad255c73ee8d8ee4cc00a756cc40e912834507`.
- **Life-insurer Engine v1 valuation (`P_EMBEDDED_VALUE`, `3/3` life insurers live):**
  - `HDFCLIFE`: EV ₹62,139 Cr, VNB Margin 24.2%, Solvency 1.77 → ₹565.77 mid (`1.965x`, ₹480.90–₹650.63) vs ₹583.15 close (`2026-12-24`).
  - `SBILIFE`: EV ₹80,791 Cr (WTW-reviewed post GST/Labour code; pre-impact ₹81,361 Cr), VNB Margin 27.5%, Solvency 1.90 → ₹1,781.50 mid (`2.213x`, ₹1,514.27–₹2,048.72) vs ₹1,739.50 close (`2026-12-24`).
  - `LICI`: EV ₹789,185 Cr, VNB Margin 21.2%, Solvency 2.35 → ₹2,171.03 mid (`1.740x`, ₹1,845.38–₹2,496.69) vs ₹401.50 close (`2026-12-24`).
- **Added bundles:**
  - `hdfclife`: `sha256:d624646790dbb12127fa744c2216526327f8c637947aa120edcfebd74bc331b1`
  - `sbilife`: `sha256:e891f97d410cc0ce2e1f767ceac98606aa6db318ba07457893261e5155992173`
- **Verification:** `verify-installed-dataset.ts` PASS (`0` failed; `0` issues). Local personal use only; redistribution not authorised.
