# P3B-COMBINED-55-CA-VEDL-2026-12-27

Candidate `IIPS_INVESTMENT_FUNDAMENTALS_V5` dataset pack adding verified split/bonus corporate actions for **`LICI`**, **`DRREDDY`**, **`LALPATHLAB`**, and **`HDFCAMC`**, verified historical NSE Bhavcopy closes for **`DRREDDY`** and **`LALPATHLAB`**, and the audited FY24 Current Borrowings split for **`VEDL`** (`MAT-VEDL-FY24.pdf` Note 19(A)/19(B)(a), pp. 31–32).

- **Dataset version / content digest:** `sha256:c4a4d17ee3f7d3196bc690291ff45611c32222420bbf8d04f84af34653450cc5`
- **Authorization record:** `docs/integration/IID-O3-P3B-COMBINED-55-CA-VEDL-PA-DECISION-2026-12-27.md` (`AUTHORIZATION_RECORDS[18]`)
- **Coverage:** 55 issuers, 50 securities, 52 listings, **191 prices** (+5), 175 annual periods, 5 quarterly periods, 331 operating metrics, **6 corporate actions** (+4), 55/55 issuers ≥3 annual periods, 0 errors, 0 warnings, 13/13 `G1_ENABLED`.
- **Corporate-action normalization (`margin.ts` comparability guard verified at `2026-12-24T23:59:59Z`):**
  - `LICI`: `CA-LICI-BONUS-2026-06-01` (1:1 bonus, allotted `2026-06-01`, `factor: 0.5`, `LIC/SE/2026-27/48`).
  - `DRREDDY`: `CA-DRREDDY-SPLIT-2024-10-28` (5:1 split, `INE089A01023 -> INE089A01031`, `factor: 0.2`, `SEC Form 6-K Ex 99.1`) + post-split closes `2025-03-28: 1144.20`, `2026-03-30: 1254.90`.
  - `LALPATHLAB`: `CA-LALPATHLAB-BONUS-2025-12-22` (1:1 bonus, deemed allotment `2025-12-22`, `factor: 0.5`) + closes `2024-03-28: 2262.85`, `2025-03-28: 2478.80`, `2026-03-30: 1312.10`.
  - `HDFCAMC`: `CA-HDFCAMC-BONUS-2025-11-27` (1:1 bonus, allotted `2025-11-27`, `factor: 0.5`, BSE Notice `DR-764/2025-2026`).
- **VEDL FY24 debt breakdown:** `SHORT_TERM_BORROWINGS = 4264` + `CURRENT_MATURITIES_OF_LONG_TERM_DEBT = 16861` == `21125` Cr (`LONG_TERM_BORROWINGS = 50633`, total `71758` Cr). Ex-demerger (`2026-04-30`, spin-off of `VAML`/`TSPL`/`MEL`/`VISL`) disclosed in `_notes`.
- **Verification:** `verify-installed-dataset.ts` PASS (29 passed, 0 failed); `0` violations; `73/148` live method results.
