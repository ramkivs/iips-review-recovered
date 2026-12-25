# P3B-COMBINED-22 — Staged 22-Issuer V5 Candidate (`2026-12-25`)

Staged, **un-admitted** unified `IIPS_INVESTMENT_FUNDAMENTALS_V5` candidate merging the **`16` O3-admitted `P3A-COMBINED-16` issuers** (PR #934, `fe7641d`) with the **`6` identity-resolved `Technology`/`Industrials` depth issuers** (PR #932, `6c83b17`) into one isolated build (`/tmp/p3b-combined-22-v5`).

**Status:** **STAGED CANDIDATE — NOT ADMITTED.** Non-binding `DRAFT` O3 PA decision packet is at `docs/integration/IID-O3-P3B-COMBINED-22-PA-DECISION-DRAFT-2026-12-25.md`. Neither `authorizationRecords.ts`, prior O3 records, `IIPS_G3_DATABASE_PATH`, `main`, nor raw artifacts were modified.

## Candidate Summary

| Field | Value |
|---|---|
| `datasetSchema` | `IIPS_INVESTMENT_FUNDAMENTALS_V5` |
| `datasetVersion` / `contentDigest` | **`sha256:662f4f1fd1571ee7b8bf4fedcb2048ee6351db515efab8918345ae2470be3c93`** |
| Base `main` commit (post-PR #934 merge) | `fe7641dc54cfbb1bbe71552cfe01c3dab3316875` |
| Cross-bundle collisions (`issuerId` / `securityId` / `listingId` / `symbol`) | **`0` / `0` / `0` / `0`** |
| Issuers / Securities / Listings | **`22` / `22` / `24`** |
| Annual / Quarterly periods | **`56` / `5`** (`2022-03-31` → `2026-09-30`) |
| Corporate actions / Operating metrics / Prices | **`2` / `58` / `65`** |
| Presence counts (line items) |  |
| Basis counts (line items) |  |
| Measured sectors | **`6/13`** (**`Technology` upgraded: `2→3` usable methods, `EV_EBITDA` unlocked!**) |
| Outstanding sectors | **`7/13`** (`Banking, Capital Markets, Energy, Insurance, Materials, Telecom, Utilities`) |
| Forbidden / V6 / `IMPUTED` tokens | **`0`** |

## Measured Sector Coverage (`6/13`)

| Sector | Stage | Issuers | Annual Periods | Usable Methods | Withheld Methods | Statement % | Metric % |
|---|---|---:|---:|---|---|---:|---:|
| `Auto` | `G1_ENABLED` | `2` | `5` | `PE_RELATIVE, EV_EBITDA, EV_REVENUE` | `—` | `95%` | `100%` |
| `Consumer` | `G1_ENABLED` | `1` | `5` | `DCF_FCFF, PE_RELATIVE, EV_EBITDA` | `—` | `92.5%` | `100%` |
| `Healthcare` | `G1_ENABLED` | `5` | `7` | `DCF_FCFF, EV_EBITDA, PE_RELATIVE` | `—` | `85.7%` | `21.4%` |
| `Hospitality` | `G1_ENABLED` | `6` | `14` | `DCF_FCFF, EV_EBITDA, PE_RELATIVE` | `—` | `90.2%` | `57.1%` |
| `Industrials` | `G2_PARTIAL` | `4` | `11` | `DCF_FCFF, EV_EBITDA` | `EV_REVENUE` | `79.2%` | `0%` |
| `Technology` | `G2_PARTIAL` | `4` | `14` | `DCF_FCFF, PE_RELATIVE, EV_EBITDA` | `EV_REVENUE` | `67.9%` | `0%` |

## Verbatim Warnings (`4` Total — Sole `2` Failures in `verify-installed-dataset.ts`)

```text
WARNING METRIC_PERIOD_NOT_IN_DATASET IN:CIN:L28920MH1957PLC010839/IN_ORDER_BOOK  no period for 2024-09-30 (STANDALONE)
WARNING METRIC_PERIOD_NOT_IN_DATASET IN:CIN:L28920MH1957PLC010839/IN_ORDER_BOOK  no period for 2026-03-31 (STANDALONE)
WARNING SIGN_RULE_VIOLATION IN:CIN:L55101MH1986PLC038538#2  "NON_CONTROLLING_INTEREST" declared POSITIVE_MAGNITUDE but is -6.37
WARNING SIGN_RULE_VIOLATION IN:CIN:L55101MH1986PLC038538#3  "NON_CONTROLLING_INTEREST" declared POSITIVE_MAGNITUDE but is -5.45
```

- `2` `CHALET` negative-NCI warnings (`-6.37`, `-5.45`) — genuine as-filed negative NCI, already acknowledged under O3 `2026-12-25` (`P3A-COMBINED-16`).
- `2` `SIEMENS` `METRIC_PERIOD_NOT_IN_DATASET` warnings — `IN_ORDER_BOOK` is honestly scoped `STANDALONE` while `periods.csv` carries `CONSOLIDATED` rows only.

## Verification

- `verify-installed-dataset.ts` (isolated `/tmp/p3b-combined-22-target`, throwaway SQLite): **`23/25 PASS, 2 FAILED`** (the `4` verbatim warnings above only)
- Forbidden token scan (`IMPUTED`, `HC_RECURRING_REVENUE_PCT`, `HC-003/006/008/009/010/011`, `clinicalQuality`): **`0` hits**
- Full `22/22` bundle `inputDigest` values, `manifest.files` hashes, and run artifact digests live in `digests.json` and `runs/`.
