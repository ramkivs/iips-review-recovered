# PR-3B — `P3B-COMBINED-48` V5 Candidate & Unsigned O3 Draft (`12/13` Sectors Measured) — `2026-12-25`

Combines the **`42` admitted `P3B-COMBINED-42` issuers** (**PR #937**, `sha256:8972d9e8…`) with the **`3` staged `Telecom` issuers** (`BHARTIARTL`, `IDEA`, `TATACOMM` — **PR #939**, merged `01d66bb5`) and the **`3` staged `Energy` issuers** (`ONGC`, `OIL`, `IOC` — **PR #940**), yielding **`48` issuers** (`43/48` `COVERED`) and **`12 / 13` measured sectors** with **`0` errors** and **`0` cross-bundle collisions**.

> **Status:** `CANDIDATE_READY_AWAITING_PA_SIGNATURE` (unsigned `DRAFT` packet at `docs/integration/IID-O3-P3B-COMBINED-48-PA-DECISION-DRAFT-2026-12-25.md`). Prior signed O3 admission **`P3B-COMBINED-42`** (`sha256:47fde334…`), `authorizationRecords.ts`, `PA-W11-VER-01`, and `IIPS_G3_DATABASE_PATH` remain **unmodified**.

## Candidate Identity

| Field | Value |
|---|---|
| `datasetSchema` | `IIPS_INVESTMENT_FUNDAMENTALS_V5` |
| `datasetVersion` / `contentDigest` | `sha256:5172ae99ba0fee48a0aefd0adb8744a55eff3d30f05d140ce3b8da08c2ef4b1b` |
| Issuers / Securities / Listings | `48` / `43` / `45` (`0` collisions) |
| Annual / Quarterly Periods | `133` / `5` (`2022-03-31` → `2026-09-30`) |
| Operating Metrics / Prices / Corp Actions | `192` / `154` / `2` |
| Measured / Outstanding Sectors | **`12 / 13`** measured (`43/48` `COVERED`) / **`1 / 13`** outstanding (`Banking`) |
| Errors / Warnings | **`0`** errors / **`16`** warnings (`7` prior + `9` Vodafone Idea; **`0`** added by `Energy`) |
| `verify-installed-dataset` | **`21/25` PASS** (the `4` flagged checks are the exact expected non-error warnings, `Insurance`/`Utilities` `G3_WITHHELD`, and `43/48` `COVERED`) |

## Sector Coverage (`12 / 13` Measured)

| Sector | Stage | Usable | Withheld | Stmt % | Metric % |
|---|---|---|---|---|---|
| `Auto` | `G1_ENABLED` | `3` | `0` | `95%` | `100%` |
| `Banking` | `UNMEASURED` | `0` | `3` | `0%` | `0%` |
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
| `Banking` | `UNMEASURED` | `0` | `3` | `0%` | `0%` |

## What Remains for `13 / 13`

- **Final outstanding sector:** **`Banking`** (`HDFCBANK`, `ICICIBANK`, `SBIN`, `AUBANK` × `FY24–FY26` audited annual reports — `12` PDFs required; current intake holds quarterly PDFs only).
- **Deferred V6 items:** `6` `IM_EXPENSE_RATIO_PCT` rows (`Insurance`) + `13` `LEASE_PRINCIPAL_PAID` rows (`Telecom`, `P3B-TELECOM-STAGING-2026-12-25/v6-deferred-metrics.json`).
