# IID Decision O3 — P3B Combined 55 Full Corporate-Action Normalization (2026-12-27)

**Decision identifier:** `O3`  
**Decision date:** 2026-12-27  
**Pack:** `P3B-COMBINED-55-CA-ALL-2026-12-27`  
**Instrument:** `OPERATOR_DECLARATION`  
**Redistribution:** `NOT_AUTHORISED`

## 1. Operative Text

> Personal-use operator declaration admitting the corporate-action-normalized `hdfcbank`, `motilalofs`, `siemens`, and `vedl` bundles under `evidence/real-issuer/P3B-COMBINED-55-CA-ALL-2026-12-27/ingest-input` together with the 51 unchanged bundles previously admitted under `P3B-COMBINED-55-CA-VEDL-2026-12-27`

## 2. Prior Record Pinned

- `docs/integration/IID-O3-P3B-COMBINED-55-CA-VEDL-PA-DECISION-2026-12-27.md` (`sha256:0ef10184b75933a5d01116af149d919a1dc6b255649af0d3745695d962033305`)

## 3. Admitted Changes

Four updated constituent bundles (`corporateActions: 6 -> 10`; all 51 other bundles unchanged):

- `hdfcbank` (`IN:CIN:L65920MH1994PLC080618`, `INE040A01034`): `sha256:a39b2bc1c56c7a6b8f2310a74954facc2baa54e9171230cfcda4345a44748e28`
  - Added `CA-HDFCBANK-BONUS-2025-08-28` (`BONUS`, `2025-08-28`, `adjustmentFactor: 0.5`, `perShareComparable: false`): 1:1 bonus allotted `2025-08-28` (Ref. No. `SE/2025-26/94`, BSE Notice `DR-702/2025-2026`, record date `2025-08-27`, `7,677,039,761` bonus shares; total `15,354,079,522`).
- `motilalofs` (`IN:CIN:L67190MH2005PLC153397`, `INE338I01027`): `sha256:9d87a0a1a20ad53a1bc638bf4e2489d0ad96a539ab648d7de8c3daacf21722db`
  - Added `CA-MOTILALOFS-BONUS-2024-06-10` (`BONUS`, `2024-06-10`, `adjustmentFactor: 0.25`, `perShareComparable: false`): 3:1 bonus (BSE Notice `20240604-37` / `DR-649/2024-2025`, record/ex-bonus date `2024-06-10`, `149.0M -> 599.3M` shares).
- `siemens` (`IN:CIN:L28920MH1957PLC010839`, `INE003A01024`): `sha256:431314c70fa3095a8da5dcb72a194141f80a9222ea33aade5878b05cdc28a053`
  - Added `CA-SIEMENS-DEMERGER-2025-04-07` (`DEMERGER`, `2025-04-07`, `adjustmentFactor: 0.7618`, `perShareComparable: false`): 1:1 Energy business spin-off into Siemens Energy India Limited (`IN:CIN:L28110MH2024PLC418770`, listed `2025-06-19`). Official Section 49(2C) cost-of-acquisition apportionment (`2025-04-14` filing): `0.7618` / `0.2382` (sums to `1.0000`).
- `vedl` (`IN:CIN:L13209MH1965PLC291394`, `INE205A01025`): `sha256:b666b25827a9f748315f9424c6c4065b8d1befc89f578e33a624988679b92ad8`
  - Added `CA-VEDL-DEMERGER-2026-04-30` (`DEMERGER`, `2026-04-30`, `adjustmentFactor: 0.5234`, `perShareComparable: false`): 5-way spin-off (effective/record date `2026-05-01`, 1:1 each into `VAML` `L24202MH2023PLC411663`, `TSPL`/Vedanta Power `U40101MH2007PLC433557`, `MEL`/Vedanta Oil & Gas `U31300MH2001PLC428719`, `VISL` `U24109MH2023PLC411777`). Official Section 49(2C) cost-of-acquisition apportionment: `0.5234` / `0.0715` / `0.1223` / `0.2149` / `0.0679` (sums to `1.0000`). Prevents comparing post-demerger `INR 222.00` against pre-demerger FY24–FY26 consolidated filings.

Note: `adjustmentFactor` carries the official Section 49(2C) retained-entity cost-of-acquisition ratio (`0.7618` for `SIEMENS`, `0.5234` for `VEDL`) with `perShareComparable: false`, so `margin.ts` continues to refuse unadjusted price comparisons across both demergers.

## 4. Candidate Dataset

- Schema: `IIPS_INVESTMENT_FUNDAMENTALS_V5`
- Dataset version: `sha256:4ec0741e2a1683c9ed4b2b062071f6a03ae779aed5dc37f82c517b785bd30b9f`
- Coverage: `55` issuers, `50` securities, `52` listings, `191` prices, `175` annual periods, `5` quarterly periods, `331` operating metrics, `10` corporate actions, `55/55` issuers with `>=3` annual periods, `0` errors, `0` warnings, `13/13 G1_ENABLED`.
- Engine v1 change: `pEmbeddedValue` now returns `NON_LIFE_INSURER_NOT_APPLICABLE` for `sectorSubsegment: "general"` (`ICICIGI`, retaining `IM_SOLVENCY = 2.67`), while preserving all 38 matrix entries in `SECTOR_METHODS`.

## 5. Restrictions

- Local personal use only
- Single user; local host only.
- No commercial or production deployment.
- No SaaS, multi-user, hosted or service-bureau use.
- No redistribution
- No re-licensing or transfer
