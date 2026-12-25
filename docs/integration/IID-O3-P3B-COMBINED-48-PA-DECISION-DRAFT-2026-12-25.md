# IID-O3-P3B-COMBINED-48 — PA Admission Decision Packet (`DRAFT`, Non-Binding)

> **STATUS: `DRAFT` — NOT SIGNED, NOT BINDING, NOT REGISTERED IN `authorizationRecords.ts`.**
> Do not pass this file to `ingest.ts --authorization-record`. It awaits explicit PA review and signature covering the exact `48`-issuer `datasetVersion` below.

## 1. Candidate Identity

| Field | Value |
|---|---|
| Candidate Name | `P3B-COMBINED-48` |
| `datasetSchema` | `IIPS_INVESTMENT_FUNDAMENTALS_V5` |
| `datasetVersion` / `contentDigest` | `sha256:5172ae99ba0fee48a0aefd0adb8744a55eff3d30f05d140ce3b8da08c2ef4b1b` |
| Prior Admitted Baseline | `P3B-COMBINED-42` (`sha256:8972d9e8c74b549debe68bab65c05587ee05a74e93c51aaaace09fc75bc5baa0`, O3 `sha256:47fde334…`, PR #937) |
| Newly Added Bundles | `Telecom` (`BHARTIARTL`, `IDEA`, `TATACOMM` — PR #939 merged) + `Energy` (`ONGC`, `OIL`, `IOC` — PR #940) |
| Issuers / Securities / Listings | `48` / `43` / `45` (`0` cross-bundle collisions) |
| Annual / Quarterly Periods | `133` / `5` (`2022-03-31` → `2026-09-30`) |
| Operating Metrics / Prices / Corp Actions | `192` / `154` / `2` |
| Measured / Outstanding Sectors | **`12/13` measured** (`43/48` `COVERED`) / `1/13` outstanding (`Banking`) |
| `verify-installed-dataset` | `21/25` PASS (`4` expected non-error flags: `16` warnings, `Insurance`/`Utilities` `G3_WITHHELD`, `43/48` `COVERED`) |
| Evidence Directory | `evidence/real-issuer/P3B-COMBINED-48-2026-12-25/` |
| `digests.json` SHA-256 | `sha256:5b50bb0401b712c42d800d320f8abf9096ea27b4b13b619b27145f5983dff173` |

## 2. Explicit PA Rulings Required Before Admission

1. **Accept `16` verbatim non-error warnings (`0` errors):**
   - `7` prior warnings carried forward from `P3B-COMBINED-42` O3 (`2` `CHALET` negative NCI, `1` `SAIL` `-0.01` NCI, `2` `SIEMENS` `STANDALONE` `IN_ORDER_BOOK`, `2` unlisted AMC `CM_AUM`).
   - `9` real audited `IDEA` (`Vodafone Idea Limited`) warnings: negative `TOTAL_EQUITY` & `EQUITY_ATTRIBUTABLE_TO_OWNERS` across `FY23–FY26` (`-74,359.1 / -104,166.8 / -70,320 / -35,758 Cr`) and `FY26` net tax credit (`-4 Cr`).
   - `0` warnings added by `Energy` (`ONGC`, `OIL`, `IOC`).
2. **Confirm `Telecom` (`G1_ENABLED`, `usable 2` / `withheld 0`, `stmt 100%`, `metric 57.7%`):**
   - `10×` unit-mislabel correction applied cleanly from verified `origin/evidence/telecom-intake-raw@fb5afa5a066b` PDFs (`TL-IDEA-FY26`, `TL-TATACOMM-FY23..FY26`).
   - `IDEA` `FY26` one-time AGR reassessment exceptional gain (`₹58,607 Cr`) noted verbatim.
   - `TATACOMM` `FY25–FY26` `TOTAL_ASSETS`/`GOODWILL` left blank pending direct BS face capture (cash, debt, leases, equity, NCI verified from Note 42 & SoCE); consolidated `EBITDA` not fabricated; `TL_ARPU`/`TL_SUBSCRIBERS` honestly omitted (`MISSING`, B2B carrier).
   - `13` V6-only `LEASE_PRINCIPAL_PAID` rows preserved in `evidence/real-issuer/P3B-TELECOM-STAGING-2026-12-25/v6-deferred-metrics.json` (`PA-PH-A-04`).
3. **Confirm `Energy` (`G2_PARTIAL`, `usable 2` / `withheld 1`, `stmt 95.8%`, `metric 27.8%`):**
   - PA D01 standalone-primary scope (`SS16.575`) from `12/12` SHA-256-verified PDFs on `origin/evidence/energy-intake-raw@21ef05dd` (`9` core `raw/` + `3` `sidecar/`).
   - `ONGC` `INR million ÷ 10 → INR crore`; `OIL` FY25 1:2 bonus and FY25 comparative RRR (`0.94`) not promoted; `IOC` CapEx = PPE/intangibles + CWIP expenditure and standalone EPS weighted shares (`13,771,560,699`).
   - `EM_LIFTING_COST_USD_BOE` honestly omitted (`MISSING`, unprinted upstream). `NRG-BRSR-ONG-FY26` remains `UNATTACHED_FAIL_CLOSED` (optional ESG sidecar).
   - `COALINDIA` (`REFUSED_FAIL_CLOSED`), `RELIANCE`, and `GAIL` (`PENDING_PA_DECISION`) remain excluded.
4. **Confirm all `P3B-COMBINED-42` guardrails carry forward unchanged:**
   - `Insurance` (`6` deferred V6 `IM_EXPENSE_RATIO_PCT`) & `Utilities` (`G3_WITHHELD`), `VEDL` FY26 demerger exclusion, `ANGELONE`/`NUVAMA` post-split closes, `HDFCAMC`/`MOTILALOFS` bonus notes, `SIEMENS` 18m FY26, `TM_GROSS_MARGIN_PCT`, `TECHM` `UPPER_BOUND`.
5. **Confirm `PA-W11-VER-01` remains `PENDING_VERIFICATION`** and **`Banking`** stays excluded pending `12` audited `FY24–FY26` annual reports (`HDFCBANK`, `ICICIBANK`, `SBIN`, `AUBANK`).

## 3. Signature Block (`UNSIGNED DRAFT`)

- **Approving Authority:** `PENDING_PA_DECISION`
- **Decision Date:** `PENDING`
- **Signature / Record Binding:** `UNSIGNED — DO NOT REGISTER`
