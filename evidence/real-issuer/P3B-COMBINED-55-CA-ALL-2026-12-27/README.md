# P3B-COMBINED-55-CA-ALL-2026-12-27

Candidate `IIPS_INVESTMENT_FUNDAMENTALS_V5` dataset pack completing corporate-action normalization across all flagged price steps (**`HDFCBANK`**, **`MOTILALOFS`**, **`SIEMENS`**, and **`VEDL`** — `corporateActions: 6 -> 10`), paired with the non-life insurance engine distinction for **`ICICIGI`** (`NON_LIFE_INSURER_NOT_APPLICABLE` on `P_EMBEDDED_VALUE`).

- **Dataset version / content digest:** `sha256:4ec0741e2a1683c9ed4b2b062071f6a03ae779aed5dc37f82c517b785bd30b9f`
- **Authorization record:** `docs/integration/IID-O3-P3B-COMBINED-55-CA-ALL-PA-DECISION-2026-12-27.md` (`AUTHORIZATION_RECORDS[19]`)
- **Coverage:** 55 issuers, 50 securities, 52 listings, 191 prices, 175 annual periods, 5 quarterly periods, 331 operating metrics, **10 corporate actions** (+4), 55/55 issuers ≥3 annual periods, **0 errors, 0 warnings**, 13/13 `G1_ENABLED`.
- **Added corporate actions:**
  - `HDFCBANK`: `CA-HDFCBANK-BONUS-2025-08-28` (1:1 bonus allotted `2025-08-28`, `factor: 0.5`, Ref. `SE/2025-26/94`).
  - `MOTILALOFS`: `CA-MOTILALOFS-BONUS-2024-06-10` (3:1 bonus ex/RD `2024-06-10`, `factor: 0.25`, BSE Notice `20240604-37`).
  - `SIEMENS`: `CA-SIEMENS-DEMERGER-2025-04-07` (1:1 Energy spin-off into `SEIL`, Section 49(2C) `0.7618 / 0.2382`, `adjustmentFactor: 0.7618`, `perShareComparable: false`).
  - `VEDL`: `CA-VEDL-DEMERGER-2026-04-30` (5-way spin-off into `VAML`/`TSPL`/`MEL`/`VISL`, Section 49(2C) `0.5234 / 0.0715 / 0.1223 / 0.2149 / 0.0679`, `adjustmentFactor: 0.5234`, `perShareComparable: false`).
- **Verification:** `verify-installed-dataset.ts` PASS (29 passed, 0 failed); `116/116` targeted tests pass; `tsc --noEmit` clean.
