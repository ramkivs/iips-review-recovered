# P3B-COMBINED-42 — Staged 42-Issuer V5 Candidate (`2026-12-25`)

Staged, **un-admitted** unified `IIPS_INVESTMENT_FUNDAMENTALS_V5` candidate merging:
- **`16` O3-admitted `P3A-COMBINED-16` issuers** (PR #934, `fe7641d`)
- **`6` identity-resolved `Technology`/`Industrials` depth issuers** (PR #932, `6c83b17`)
- **`20` Wave 3B verified data-staged issuers** (PR #936, `01a0e0fe`: `Insurance` `2`, `Utilities` `3`, `Materials` `6`, `Capital Markets` `9`)

Built cleanly into isolated `/tmp/p3b-combined-42-v5` and verified read-only against `/tmp/p3b-combined-42-target/investment/dataset` + throwaway SQLite `/tmp/p3b-combined-42-store/iips.sqlite`.

**Status:** **STAGED CANDIDATE — NOT ADMITTED.** Non-binding `DRAFT` O3 PA decision packet is at `docs/integration/IID-O3-P3B-COMBINED-42-PA-DECISION-DRAFT-2026-12-25.md`. Neither `authorizationRecords.ts`, prior O3 records, real `IIPS_G3_DATABASE_PATH`, `PA-W11-VER-01`, `main`, nor raw artifacts were modified.

## Candidate Summary

| Field | Value |
|---|---|
| `datasetSchema` | `IIPS_INVESTMENT_FUNDAMENTALS_V5` |
| `datasetVersion` / `contentDigest` | **`sha256:8972d9e8c74b549debe68bab65c05587ee05a74e93c51aaaace09fc75bc5baa0`** |
| Base `main` commit (post-PR #936 merge) | `01a0e0fe753b0a88cdfb4490adb25ac557b0a178` |
| Cross-bundle collisions (`issuerId` / `securityId` / `listingId` / `symbol`) | **`0` / `0` / `0` / `0`** |
| Issuers / Securities / Listings | **`42` / `37` / `39`** *(5 unlisted boundary AMCs have no public equity listing)* |
| Annual / Quarterly periods | **`111` / `5`** (`116` total; `2022-03-31` → `2026-09-30`) |
| Corporate actions / Operating metrics / Prices | **`2` / `172` / `121`** |
| Measured sectors | **`10/13`** *(up from `6/13` in `P3B-COMBINED-22`!)* |
| Covered issuers (coverage API) | **`37/42`** *(`5` non-covered are `G3_WITHHELD`: `2` `Insurance`, `3` `Utilities`)* |
| Outstanding (hard-gated) sectors | **`3/13`** (`Banking`, `Energy`, `Telecom`) |
| Forbidden / V6 / `IMPUTED` tokens | **`0`** |

## All `13` Sectors Coverage Matrix

| Sector | Stage | Issuers | Annual Periods | Usable Methods | Withheld Methods | Statement % | Metric % |
|---|---|---:|---:|---|---|---:|---:|
| `Auto` | `G1_ENABLED` | `['IN:CIN:L29309TN1996PLC035377', 'IN:CIN:L34103DL1981PLC011375']` | `5` | `PE_RELATIVE, EV_EBITDA, EV_REVENUE` | `—` | `95%` | `100%` |
| `Banking` | `UNMEASURED` | `[]` | `0` | `—` | `RESIDUAL_INCOME, PB_RELATIVE, DIVIDEND_DISCOUNT` | `0%` | `0%` |
| `Capital Markets` | `G2_PARTIAL` | `['IN:CIN:L65991MH1999PLC123027', 'IN:CIN:L67110MH1993PLC344634', 'IN:CIN:L67120MH1996PLC101709', 'IN:CIN:L67190MH2005PLC153397', 'IN:CIN:U65990MH1994PTC077090', 'IN:CIN:U65991MH1994PLC080009', 'IN:CIN:U65991MH2003PTC142972', 'IN:CIN:U65991MH2009PLC189558', 'IN:CIN:U93090TN1996PLC034615']` | `23` | `P_AUM` | `PE_RELATIVE, DCF_FCFF` | `24.2%` | `80.4%` |
| `Consumer` | `G1_ENABLED` | `['IN:CIN:L15140MH1988PLC049208']` | `5` | `DCF_FCFF, PE_RELATIVE, EV_EBITDA` | `—` | `92.5%` | `100%` |
| `Energy` | `UNMEASURED` | `[]` | `0` | `—` | `DCF_FCFF, EV_EBITDAX, NAV_RESERVES` | `0%` | `0%` |
| `Healthcare` | `G1_ENABLED` | `['IN:CIN:L24239MH1935PLC002380', 'IN:CIN:L72200MH2001PLC322854', 'IN:CIN:L74899DL1995PLC065388', 'IN:CIN:L85110TN1979PLC008035', 'IN:CIN:L85195TG1984PLC004507']` | `7` | `DCF_FCFF, EV_EBITDA, PE_RELATIVE` | `—` | `85.7%` | `21.4%` |
| `Hospitality` | `G1_ENABLED` | `['IN:CIN:L55101KA1986PLC007392', 'IN:CIN:L55101MH1986PLC038538', 'IN:CIN:L55101WB1949PLC017981', 'IN:CIN:L55101WB1971PLC028152', 'IN:CIN:L74899HR1992PLC140546', 'IN:CIN:L74999MH1902PLC000183']` | `14` | `DCF_FCFF, EV_EBITDA, PE_RELATIVE` | `—` | `90.2%` | `57.1%` |
| `Industrials` | `G2_PARTIAL` | `['IN:CIN:L28920MH1957PLC010839', 'IN:CIN:L29112PN1962PLC012276', 'IN:CIN:L45200MH2005PLC152061', 'IN:CIN:L70109TG1995PLC019116']` | `11` | `DCF_FCFF, EV_EBITDA` | `EV_REVENUE` | `79.2%` | `0%` |
| `Insurance` | `G3_WITHHELD` | `['IN:CIN:L67200MH2000PLC129408', 'IN:EQISIN:INE0J1Y01017']` | `6` | `—` | `P_EMBEDDED_VALUE, PE_RELATIVE` | `33.3%` | `66.7%` |
| `Materials` | `G2_PARTIAL` | `['IN:CIN:L13209MH1965PLC291394', 'IN:CIN:L26940MH2000PLC128420', 'IN:CIN:L26943RJ1979PLC001935', 'IN:CIN:L27100MH1907PLC000260', 'IN:CIN:L27109DL1973GOI006454', 'IN:CIN:L27203OR1981GOI000920']` | `17` | `EV_EBITDA` | `DCF_FCFF, NAV_RESERVES` | `47.8%` | `0%` |
| `Technology` | `G2_PARTIAL` | `['IN:CIN:L64200MH1986PLC041370', 'IN:CIN:L72300PN1990PLC056696', 'IN:CIN:L74140DL1991PLC046369', 'IN:CIN:L85110KA1981PLC013115']` | `14` | `DCF_FCFF, PE_RELATIVE, EV_EBITDA` | `EV_REVENUE` | `67.9%` | `0%` |
| `Telecom` | `UNMEASURED` | `[]` | `0` | `—` | `EV_SUBSCRIBER, DCF_FCFF` | `0%` | `0%` |
| `Utilities` | `G3_WITHHELD` | `['IN:CIN:L31200GJ2004PLC044068', 'IN:CIN:L31901WB1978PLC031411', 'IN:CIN:L74999MH1994PLC077041']` | `9` | `—` | `DCF_FCFF, PB_RELATIVE, REGULATED_ASSET_BASE` | `37.5%` | `5.6%` |

## Verbatim Warnings (`7` Total — `0` Errors)

```text
WARNING METRIC_PERIOD_NOT_IN_DATASET IN:CIN:L28920MH1957PLC010839/IN_ORDER_BOOK  no period for 2024-09-30 (STANDALONE)
WARNING METRIC_PERIOD_NOT_IN_DATASET IN:CIN:L28920MH1957PLC010839/IN_ORDER_BOOK  no period for 2026-03-31 (STANDALONE)
WARNING METRIC_PERIOD_NOT_IN_DATASET IN:CIN:U65991MH2003PTC142972/CM_AUM  no period for 2024-03-31 (STANDALONE)
WARNING METRIC_PERIOD_NOT_IN_DATASET IN:CIN:U65991MH2009PLC189558/CM_AUM  no period for 2026-03-31 (STANDALONE)
WARNING SIGN_RULE_VIOLATION IN:CIN:L27109DL1973GOI006454#3  "NON_CONTROLLING_INTEREST" declared POSITIVE_MAGNITUDE but is -0.01
WARNING SIGN_RULE_VIOLATION IN:CIN:L55101MH1986PLC038538#2  "NON_CONTROLLING_INTEREST" declared POSITIVE_MAGNITUDE but is -6.37
WARNING SIGN_RULE_VIOLATION IN:CIN:L55101MH1986PLC038538#3  "NON_CONTROLLING_INTEREST" declared POSITIVE_MAGNITUDE but is -5.45
```

## Verification (`verify-installed-dataset.ts`)

- Result: **`21/25 PASS, 4 FAILED`** (0 errors, 0 integrity/digest/collision failures!)
- The `4` non-PASS checks are honest governance/disclosure flags:
  1. `ingestion-issues` — the `7` verbatim warnings above
  2. `coverage-issues` — same `7` verbatim warnings
  3. `coverage-usable-methods` — `Insurance` & `Utilities` are honestly `G3_WITHHELD` (`usable 0`: V6-only `IM_EXPENSE_RATIO_PCT` & absent GERC/WBERC orders)
  4. `coverage-row-state` — `37/42` `COVERED`; `5/42` `SECTOR_NOT_MEASURED` (`LICI`, `ICICIGI`, `CESC`, `JSWENERGY`, `TORNTPOWER`)
- Forbidden token scan (`IMPUTED`, `HC_RECURRING_REVENUE_PCT`, `HC-003/006/008/009/010/011`, `clinicalQuality`): **`0` hits**
- Bundle re-hash: **`42/42` input digests recomputed, `0` mismatches; `8/8` content files verified**
