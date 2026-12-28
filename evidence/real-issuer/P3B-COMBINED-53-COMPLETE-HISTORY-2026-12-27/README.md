# P3B-COMBINED-53-COMPLETE-HISTORY-2026-12-27

Rebuilds the 53-issuer `IIPS_INVESTMENT_FUNDAMENTALS_V5` dataset with audited FY24 standalone financial statements for **Tata Asset Management Private Limited (`tataamc`)**, bringing **53/53 (100%)** issuers to `>=3` annual periods.

- **Dataset version:** `sha256:08dc5fb8cf4be5dfb34a2a60ed60220596379775c96b71c2fbe45ec1871f53b9`
- **Coverage:** `53` issuers, `169` annual periods (`+1` vs `P3B-COMBINED-53-HISTORY-BACKFILL-2026-12-26`), `5` quarterly periods, `301` operating metrics, `0` issues, `13/13 G1_ENABLED`.
- **Verification:** `verify-installed-dataset.ts` read-only: **`PASS — 28 passed, 0 failed`**.
- **53-issuer `assessCompany` smoke test:** **`0` violations**, **`48/159` live (`30.2%`)** (`tataamc` now produces live `P_AUM` ₹3,731.79 and live `PE_RELATIVE` ₹2,460.92 alongside FY24-FY26 history).
- **Updated bundle:** `tataamc` (`sha256:5cf1fb314d20ef03363ef57517a761d24fb6a1c2678c39684a9f082780e5f233`) — visual 3x extraction of scanned MRC `TATAAMC_FY24.pdf` pp. 12-15, Note 3.11 p. 37, Note 3.16 p. 38, Notes 5 & 8 p. 44 (`sha256:ac9aaed99ff0b273582c4c260c8b015fe6aa8c9632816b2a568b49cc9020c402`, B S R & Co. LLP signed `2024-04-22`).
- **Source caveats:**
  - `OTHER_EXPENSES` (`83.12`) excludes `Fee and commission expense` (`26.17`), matching FY25/FY26 convention.
  - `TRADE_PAYABLES` uses Note 3.11 printed total (`16.42`, `0.01 Cr` rounding vs `6.18 + 10.25`).
  - Cash flow `p.14` prints the principal lease repayment line as positive `+22.21` while financing cash flow sums cleanly to `-35.05` and cash ties `3.59 + 6.58 = 10.17`.
  - `FY24` carries no own-vintage AUM disclosure (FY25 `177,082.19 Cr` and FY26 `217,692.18 Cr` remain from `TATAAMC_FY26.pdf`).
- **Authorization:** `docs/integration/IID-O3-P3B-COMBINED-53-COMPLETE-HISTORY-PA-DECISION-2026-12-27.md` (`AUTHORIZATION_RECORDS[15]`).
- All 53 `inputs[*].inputDir` entries in `runs/candidate-manifest.json` use committed `evidence/real-issuer/...` paths (zero `/tmp/calc-smoke-in` paths).
