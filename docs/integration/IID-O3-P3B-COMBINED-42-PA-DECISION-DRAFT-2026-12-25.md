# IID-O3-P3B-COMBINED-42 — PA Admission Decision Packet (`DRAFT`, Non-Binding)

> **STATUS: `DRAFT` — NOT SIGNED, NOT BINDING, NOT REGISTERED IN `authorizationRecords.ts`.**
> Do not pass this file to `ingest.ts --authorization-record`. It awaits explicit PA review and signature covering the exact `42`-issuer `datasetVersion` below.

## 1. Candidate Identity

| Field | Value |
|---|---|
| Candidate Name | `P3B-COMBINED-42` |
| `datasetSchema` | `IIPS_INVESTMENT_FUNDAMENTALS_V5` |
| `datasetVersion` / `contentDigest` | `sha256:8972d9e8c74b549debe68bab65c05587ee05a74e93c51aaaace09fc75bc5baa0` |
| Base `main` Commit | `01a0e0fe753b0a88cdfb4490adb25ac557b0a178` (post-PR #936 merge) |
| Issuers / Securities / Listings | `42` / `37` / `39` (`0` cross-bundle collisions) |
| Annual / Quarterly Periods | `111` / `5` (`2022-03-31` → `2026-09-30`) |
| Operating Metrics / Prices / Corp Actions | `172` / `121` / `2` |
| Measured / Outstanding Sectors | `10/13` measured (`37/42` `COVERED`) / `3/13` hard-gated (`Banking`, `Energy`, `Telecom`) |
| Evidence Directory | `evidence/real-issuer/P3B-COMBINED-42-2026-12-25/` |
| `digests.json` SHA-256 | `sha256:9914809a5033c38abce0aaa8f5e89686f6579aa2d981ac2ea1076580431b5687` |

## 2. Explicit PA Rulings Required Before Admission

1. **Accept `7` verbatim non-error warnings:**
   - `2` `CHALET` negative NCI (`-6.37`, `-5.45 Cr`) — previously accepted under `P3A-COMBINED-16` O3 (`2026-12-25`).
   - `1` `SAIL` FY25 negative NCI (`-0.01 Cr`) — genuine audited consolidated figure.
   - `2` `SIEMENS` `STANDALONE` `IN_ORDER_BOOK` (`2024-09-30`, `2026-03-31`) — `periods.csv` carries `CONSOLIDATED` only.
   - `2` unlisted AMC `CM_AUM` (`BARODABNP` `2024-03-31`, `AXISAMC` `2026-03-31`) — verified AUM present; P&L components absent in `ev3-topup-extraction.json`.
2. **Confirm `G3_WITHHELD` fail-closed posture for `Insurance` (`2`) & `Utilities` (`3`):**
   - `Insurance`: `6` V6-only `IM_EXPENSE_RATIO_PCT` rows remain deferred in `P3B-INSURANCE-STAGING-2026-12-25/v6-deferred-metrics.json`.
   - `Utilities`: `UM_SAIDI`, `RAB`, `UM_OM_EFFICIENCY_PCT` remain omitted pending GERC/WBERC tariff orders; `TORNTPOWER` FY24 GERC `14%` only (CERC `15.50%` not substituted).
3. **Confirm corporate-action / demerger guardrails:**
   - `VEDL` (`Materials`): FY26 excluded (`2026-05-01` four-way demerger); `2026-12-24` close (`222.00`) is post-demerger vs `2026-03-30` (`654.80`).
   - `ANGELONE` (`INE732I01013` → `INE732I01021`) & `NUVAMA` (`INE531F01015` → `INE531F01023`): only post-split closes admitted; pre-split closes preserved in `capital-markets-data-staging.json`.
   - `HDFCAMC` & `MOTILALOFS`: bonus-issue price discontinuity notes preserved prior to any historical total-return calculation.
4. **Confirm `P3B-COMBINED-22` rulings (`SIEMENS` 18m FY26, `TM_GROSS_MARGIN_PCT`, `TECHM` `UPPER_BOUND`)** carry forward unchanged, and `sector.materials` `v3.0.0` vs `v1.0.0` runtime drift is acknowledged.
5. **Confirm `PA-W11-VER-01` remains `PENDING_VERIFICATION`** (not closed by this admission) and hard-gated sectors (`Banking`, `Energy`, `Telecom`) stay excluded.

## 3. Signature Block (`UNSIGNED DRAFT`)

- **Approving Authority:** `PENDING_PA_DECISION`
- **Decision Date:** `PENDING`
- **Signature / Record Binding:** `UNSIGNED — DO NOT REGISTER`
