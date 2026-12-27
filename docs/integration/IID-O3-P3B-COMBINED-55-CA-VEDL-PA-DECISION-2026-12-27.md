# IID Decision O3 — P3B Combined 55 Corporate-Action Normalization & VEDL FY24 Debt Split (2026-12-27)

**Decision identifier:** `O3`  
**Decision date:** 2026-12-27  
**Pack:** `P3B-COMBINED-55-CA-VEDL-2026-12-27`  
**Instrument:** `OPERATOR_DECLARATION`  
**Redistribution:** `NOT_AUTHORISED`

## 1. Operative Text

> Personal-use operator declaration admitting the corporate-action-normalized `lici`, `drreddy`, `lalpathlab`, and `hdfcamc` bundles and the FY24-debt-reconciled `vedl` bundle under `evidence/real-issuer/P3B-COMBINED-55-CA-VEDL-2026-12-27/ingest-input` together with the 50 unchanged bundles previously admitted under `P3B-COMBINED-55-INS-LIFE-2026-12-27`

## 2. Prior Record Pinned

- `docs/integration/IID-O3-P3B-COMBINED-55-INS-LIFE-PA-DECISION-2026-12-27.md` (`sha256:6098a31be94552758bc5570c8fbab782103caa698c15dbc2ad6066e0bb2f3206`)

## 3. Admitted Changes

Five updated constituent bundles (`corporateActions: 2 -> 6`, `prices: 186 -> 191`; all 50 other bundles unchanged):

- `lici` (`IN:EQISIN:INE0J1Y01017`, `INE0J1Y01017`): `sha256:4d2739e9f24ddb031a6c87313c1f243ec0b0fd08330cab6f3d849dbea6643083`
  - Added `CA-LICI-BONUS-2026-06-01` (`BONUS`, `2026-06-01`, `adjustmentFactor: 0.5`, `perShareComparable: false`): 1:1 bonus issue allotted `2026-06-01` (record date `2026-05-29`, Ref. No. `LIC/SE/2026-27/48`; paid-up shares `6,324,997,701 -> 12,649,995,402`). Explains `2026-03-30` pre-bonus close (`INR 725.65`) vs `2026-12-24` post-bonus close (`INR 401.50`) and prevents pre-bonus fair-value comparisons against unadjusted post-bonus prices.
- `drreddy` (`IN:CIN:L85195TG1984PLC004507`, `INE089A01031`): `sha256:84840b14ef9f0ec53305dda94e3fdff108880d7c0dbc5ca0b744fda3e106999b`
  - Added `CA-DRREDDY-SPLIT-2024-10-28` (`SPLIT`, `2024-10-28`, `adjustmentFactor: 0.2`, `perShareComparable: false`): 5:1 stock split FV INR 5 (`INE089A01023`) -> FV INR 1 (`INE089A01031`), SEC Form 6-K Ex 99.1 dated `2024-10-29`, shares `166,876,946 -> 834,384,730`.
  - Added verified post-split NSE Bhavcopy EQ closes (`INE089A01031`): `2025-03-28` `1144.20`, `2026-03-30` `1254.90` (`1 -> 3` prices).
- `lalpathlab` (`IN:CIN:L74899DL1995PLC065388`, `INE600L01024`): `sha256:b71aef200412bd86ea7639f349c113f8b5c1785826e1bc499f02298bd6d654c1`
  - Added `CA-LALPATHLAB-BONUS-2025-12-22` (`BONUS`, `2025-12-22`, `adjustmentFactor: 0.5`, `perShareComparable: false`): 1:1 bonus issue (record date `2025-12-19`, deemed allotment `2025-12-22`, shares `83,775,510 -> 167,551,020`).
  - Added verified NSE Bhavcopy EQ closes: `2024-03-28` `2262.85`, `2025-03-28` `2478.80`, `2026-03-30` `1312.10` (`1 -> 4` prices).
- `hdfcamc` (`IN:CIN:L65991MH1999PLC123027`, `INE127D01025`): `sha256:c88f92c9b2252ebcafa613abfe16c47c93926d7dc143075204bacef49258acee`
  - Added `CA-HDFCAMC-BONUS-2025-11-27` (`BONUS`, `2025-11-27`, `adjustmentFactor: 0.5`, `perShareComparable: false`): 1:1 bonus issue (BSE Notice `DR-764/2025-2026`, record date `2025-11-26`, allotment `2025-11-27`, shares `214,154,246 -> 428,308,492`).
- `vedl` (`IN:CIN:L13209MH1965PLC291394`, `INE205A01025`): `sha256:9b4da1dabe08732dfdfd6c56deae8cda23333612c40b02e167001d20250cfa31`
  - Split FY24 Current Borrowings (`21,125` Cr) from audited `MAT-VEDL-FY24.pdf` Note 19(A)/19(B)(a) (pp. 31–32): `SHORT_TERM_BORROWINGS = 4264` + `CURRENT_MATURITIES_OF_LONG_TERM_DEBT = 16861` == `21125` Cr (`LONG_TERM_BORROWINGS = 50633`, total borrowings `71758` Cr).
  - Disclosure: `VEDL` turned ex-demerger on `2026-04-30` (record date `2026-05-01`; spin-off of `VAML`, `TSPL`, `MEL`, `VISL`), resetting traded price from `INR 773.60` to `INR 289.50` SPOS open (`2026-12-24` close `INR 222.00`); not modelled as a scalar adjustment factor.

## 4. Candidate Dataset

- Schema: `IIPS_INVESTMENT_FUNDAMENTALS_V5`
- Dataset version: `sha256:c4a4d17ee3f7d3196bc690291ff45611c32222420bbf8d04f84af34653450cc5`
- Coverage: `55` issuers, `50` securities, `52` listings, `191` prices, `175` annual periods, `5` quarterly periods, `331` operating metrics, `6` corporate actions, `55/55` issuers with `>=3` annual periods, `0` errors, `0` warnings, `13/13 G1_ENABLED`.
- Margin-of-safety comparability guard verified at `2026-12-24T23:59:59Z`: `LICI`, `DRREDDY`, `LALPATHLAB`, `HDFCAMC`, and `INFY` all refuse unadjusted price comparisons across their respective corporate actions.
- Engine v1 valuation live count unchanged: `73/148` (`49.3%`, `0` violations).

## 5. Restrictions

- Local personal use only
- Single user; local host only.
- No commercial or production deployment.
- No SaaS, multi-user, hosted or service-bureau use.
- No redistribution
- No re-licensing or transfer
