# IID Decision O3 — P3B Combined 53 Net-Debt Fix Admission (2026-12-27)

**Decision identifier:** `O3`  
**Decision date:** 2026-12-27  
**Pack:** `P3B-COMBINED-53-NET-DEBT-FIX-2026-12-27`  
**Instrument:** `OPERATOR_DECLARATION`  
**Redistribution:** `NOT_AUTHORISED`

## 1. Operative Text

> Personal-use operator declaration admitting the net-debt-reconciled `bhartiartl`, `idea`, and `ongc` bundles under `evidence/real-issuer/P3B-COMBINED-53-NET-DEBT-FIX-2026-12-27/ingest-input` together with the 50 unchanged bundles previously admitted under `P3B-COMBINED-53-COMPLETE-HISTORY-2026-12-27`

## 2. Prior Record Pinned

- `docs/integration/IID-O3-P3B-COMBINED-53-COMPLETE-HISTORY-PA-DECISION-2026-12-27.md` (`sha256:b1a75055fbacacae89ef784f9b5822f7398eea65c43604da80a5f3f80c70cb2e`)

## 3. Admitted Change

Three updated constituent bundles splitting Schedule III revised Division II `Current Borrowings` into `SHORT_TERM_BORROWINGS` + `CURRENT_MATURITIES_OF_LONG_TERM_DEBT` directly from audited FY26 Annual Reports (sum equals Balance Sheet total exactly; all other 50 bundles unchanged):

- `bhartiartl` (`IN:CIN:L74899HR1995PLC095967`, Telecom): `sha256:a553019aabb6e42b53b93316b5a6f644c6698d05ba194cf27af6116b0016f098`
  - Source: `TL-BHARTIARTL-FY26.pdf` Note 18 (p. 240, ₹ Mn -> ÷10 = ₹ Cr) on `evidence/telecom-intake-raw`.
  - FY26: `ST = 7230.4` + `CM = 14356.1` == `21586.5` Cr.
  - FY25: `ST = 22234.6` + `CM = 21213.9` == `43448.5` Cr.
- `idea` (`IN:CIN:L32100GJ1996PLC030976`, Telecom): `sha256:a16e685639fe0e966bf29afc57406400336de1d3fb61652ddfd52cd796974e20`
  - Source: `TL-IDEA-FY26.pdf` Note 26(A) + Note 26(B) (p. 305, ₹ Cr) on `evidence/telecom-intake-raw`.
  - FY26: `ST = 0.0` + `CM = 3707.0` == `3707.0` Cr (`726` banks + `2981` deferred payment).
  - FY25: `ST = 0.0` + `CM = 13528.0` == `13528.0` Cr (`2326` banks + `11202` deferred payment).
- `ongc` (`IN:CIN:L74899DL1993GOI054155`, Energy): `sha256:caebb238e8263413505abfd633cfeb260b623d360c8404ded0b1f1c09de58036`
  - Source: `NRG-L1-ONG-FY26.pdf` Note 27 (pp. 347-348, ₹ Mn -> ÷10 = ₹ Cr) on `evidence/energy-intake-raw`.
  - FY26: `ST = 4020.0` + `CM = 0.0` == `4020.0` Cr (`6.40% ONGC 2031` matures Apr 2031).
  - FY25: `ST = 4347.888` + `CM = 499.999` == `4847.887` Cr (`5.25% ONGC 2025`, repaid Apr 2025).

## 4. Candidate Dataset

- Schema: `IIPS_INVESTMENT_FUNDAMENTALS_V5`
- Dataset version: `sha256:5b2c4fc9daf5a57a14a7128ba1b4da664a07cf31789b5f4aeda598df3670d17c`
- Coverage: `53` issuers, `48` securities, `50` listings, `178` prices, `169` annual periods, `5` quarterly periods, `301` operating metrics, `2` corporate actions, `53/53` issuers with `>=3` annual periods, `0` errors, `0` warnings, `13/13 G1_ENABLED`.
- Engine v1 valuation impact: **`51/159` (32.1%) -> `57/159` (35.8%) live valuations (`+6`, `0` violations)**.

## 5. Restrictions

- Local personal use only
- Single user; local host only.
- No commercial or production deployment.
- No SaaS, multi-user, hosted or service-bureau use.
- No redistribution
- No re-licensing or transfer
