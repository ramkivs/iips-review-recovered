# PR-3B — `P3B-COMBINED-52` V5 Candidate & Unsigned O3 Draft (`13/13` Sectors Measured) — `2026-12-25`

Combines the **`48` admitted `P3B-COMBINED-48` issuers** (**PR #941**, `sha256:5172ae99…`, binding O3 `sha256:b6b984c2…`) with the **`4` staged `Banking` issuers** (`HDFCBANK`, `ICICIBANK`, `SBIN`, `AUBANK` — `P3B-BANKING-STAGING-2026-12-25/`), yielding **`52` issuers** (`47/52` `COVERED`) and **`13 / 13` measured sectors (`100%`, `outstanding: none`)** with **`0` errors** and **`0` new warnings**.

> **Status:** `CANDIDATE_READY_AWAITING_PA_SIGNATURE` (unsigned `DRAFT` packet at `docs/integration/IID-O3-P3B-COMBINED-52-PA-DECISION-DRAFT-2026-12-25.md`). Prior signed O3 admission **`P3B-COMBINED-48`** (`sha256:b6b984c2…`), `authorizationRecords.ts`, `PA-W11-VER-01`, and `IIPS_G3_DATABASE_PATH` remain **unmodified**.

## Candidate Identity

| Field | Value |
|---|---|
| `datasetSchema` | `IIPS_INVESTMENT_FUNDAMENTALS_V5` |
| `datasetVersion` / `contentDigest` | `sha256:6e2e845246173355e769a07adc17422edb672e56ad64445276cd6b185133843e` |
| Issuers / Securities / Listings | `52` / `47` / `49` (`0` collisions) |
| Annual / Quarterly Periods | `145` / `5` (`2022-03-31` → `2026-09-30`) |
| Operating Metrics / Prices / Corp Actions | `264` / `174` / `2` |
| Measured / Outstanding Sectors | **`13 / 13`** measured (`47/52` `COVERED`) / **`0 / 13`** outstanding (`none`) |
| Usable Methods Across 13 Sectors | **`26` / `38`** |
| Errors / Warnings | **`0`** errors / **`16`** warnings (all pre-existing from `P3B-COMBINED-48`; **`0`** added by `Banking`) |
| `verify-installed-dataset` | **`22/26` PASS** (`4` expected non-error flags: `16` pre-existing warnings, `Insurance`/`Utilities` `G3_WITHHELD`, and `47/52` `COVERED`) |

## Sector Coverage (`13 / 13` Measured — `outstanding: none`)

| Sector | Stage | Usable | Withheld | Stmt % | Metric % |
|---|---|---|---|---|---|
| `Auto` | `G1_ENABLED` | `3` | `0` | `95%` | `100%` |
| `Banking` | `G1_ENABLED` | `3` | `0` | `100%` | `100%` |
| `Capital Markets` | `G2_PARTIAL` | `1` | `2` | `24.2%` | `80.4%` |
| `Consumer` | `G1_ENABLED` | `3` | `0` | `92.5%` | `100%` |
| `Energy` | `G2_PARTIAL` | `2` | `1` | `95.8%` | `27.8%` |
| `Healthcare` | `G1_ENABLED` | `3` | `0` | `85.7%` | `21.4%` |
| `Hospitality` | `G1_ENABLED` | `3` | `0` | `90.2%` | `57.1%` |
| `Industrials` | `G2_PARTIAL` | `2` | `1` | `79.2%` | `0%` |
| `Insurance` | `G3_WITHHELD` | `0` | `2` | `33.3%` | `66.7%` |
| `Materials` | `G2_PARTIAL` | `1` | `2` | `47.8%` | `0%` |
| `Technology` | `G2_PARTIAL` | `3` | `1` | `67.9%` | `0%` |
| `Telecom` | `G1_ENABLED` | `2` | `0` | `100%` | `57.7%` |
| `Utilities` | `G3_WITHHELD` | `0` | `3` | `37.5%` | `5.6%` |

## Deferred Follow-Up Items (Non-Blocking for `13/13` Admission)

- `6` `IM_EXPENSE_RATIO_PCT` rows (`Insurance`) & `13` `LEASE_PRINCIPAL_PAID` rows (`Telecom`) deferred to V6 schema.
- `Insurance` (`2` issuers) & `Utilities` (`3` issuers) remain `G3_WITHHELD` pending additional issuer/metric depth.
