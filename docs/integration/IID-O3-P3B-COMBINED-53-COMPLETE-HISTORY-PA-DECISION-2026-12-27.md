# IID Decision O3 — P3B Combined 53 Complete-History Admission (2026-12-27)

**Decision identifier:** `O3`  
**Decision date:** 2026-12-27  
**Pack:** `P3B-COMBINED-53-COMPLETE-HISTORY-2026-12-27`  
**Instrument:** `OPERATOR_DECLARATION`  
**Redistribution:** `NOT_AUTHORISED`

## 1. Operative Text

> Personal-use operator declaration admitting the FY24-FY26 `tataamc` bundle under `evidence/real-issuer/P3B-COMBINED-53-COMPLETE-HISTORY-2026-12-27/ingest-input/tataamc` together with the 52 unchanged bundles previously admitted under `P3B-COMBINED-53-HISTORY-BACKFILL-2026-12-26`

## 2. Prior Record Pinned

- `docs/integration/IID-O3-P3B-COMBINED-53-HISTORY-BACKFILL-PA-DECISION-2026-12-26.md` (`sha256:f4f30353cce32034449cf508cd68101d78191c1a4513198198ebe1ab9be4de00`)

## 3. Admitted Change

Single updated constituent bundle (all other 52 bundles remain byte-for-byte unchanged from `P3B-COMBINED-53-HISTORY-BACKFILL-2026-12-26`):

- `tataamc` (`IN:CIN:U65990MH1994PTC077090`, Capital Markets): `sha256:5cf1fb314d20ef03363ef57517a761d24fb6a1c2678c39684a9f082780e5f233`
  - Adds audited FY24 (`2023-04-01` to `2024-03-31`) standalone Balance Sheet, Statement of Profit & Loss, and Statement of Cash Flows extracted visually at 3x resolution from `TATAAMC_FY24.pdf` (pp. 12-15, Note 3.11 p. 37, Note 3.16 p. 38, Notes 5 & 8 p. 44; audited by B S R & Co. LLP, signed `2024-04-22`, `sha256:ac9aaed99ff0b273582c4c260c8b015fe6aa8c9632816b2a568b49cc9020c402`, matching custody branch `evidence/capital-markets-ev3-raw` blob `8ae851ca185df783d7f54a4ca3053844fc8c2e3e`).
  - Notes: `OTHER_EXPENSES` (`83.12`) excludes `Fee and commission expense` (`26.17`), matching FY25/FY26 convention. `TRADE_PAYABLES` uses Note 3.11 printed total (`16.42`, 0.01 Cr rounding). `p.14` prints the principal lease repayment line as positive `+22.21` while financing cash flow sums cleanly to `-35.05` and cash ties `3.59 + 6.58 = 10.17`. `FY24` has no own-vintage AUM disclosure.

## 4. Candidate Dataset

- Schema: `IIPS_INVESTMENT_FUNDAMENTALS_V5`
- Dataset version: `sha256:08dc5fb8cf4be5dfb34a2a60ed60220596379775c96b71c2fbe45ec1871f53b9`
- Coverage: `53` issuers, `48` securities, `50` listings, `178` prices, **`169` annual periods (`+1`)**, `5` quarterly periods, `301` operating metrics, `2` corporate actions, **`53/53` issuers with `>=3` annual periods**, `0` errors, `0` warnings, `13/13 G1_ENABLED`.

## 5. Restrictions

- Local personal use only
- Single user; local host only.
- No commercial or production deployment.
- No SaaS, multi-user, hosted or service-bureau use.
- No redistribution
- No re-licensing or transfer
