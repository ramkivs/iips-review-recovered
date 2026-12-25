# PR-3B — Wave 3B `Insurance` Data Staging (`LICI` & `ICICIGI`, `2026-12-25`)

Upgrades the `2` `Insurance` bundles (`lici`, `icicigi`) from skeleton placeholders to **identity-verified, SHA-256-cited, `IRDAI_STATUTORY`-scoped `ingest-input/` bundles** sourced directly from `lici-extraction.json`, `insnl-extraction.json`, remote custody PDFs, and official NSE Bhavcopies — **no V5 build executed yet**.

- **Base `main` commit (post-PR #935 merge):** `b0fb71fa2af50e723f879afdc58aacb5dc089b52`
- **Guardrails held:** Active baselines, `authorizationRecords.ts`, prior O3 records, `PA-W11-VER-01`, `IIPS_G3_DATABASE_PATH`, `main`, and raw PDFs/CSVs/ZIPs are untouched.

## Verified Matrix (`2/2` Issuers, `6` Annual Periods, `21` V5 Operating Metrics (+ `6` V6-deferred `IM_EXPENSE_RATIO_PCT`), `8` Prices)

| Bundle | Legal Name | Verified `issuerId` | Verified `ISIN` | Sub-segment | `periods.csv` (`STANDALONE`, `IRDAI_STATUTORY`) | `operating-metrics.csv` | `prices.json` |
|---|---|---|---|---|---:|---:|---:|
| `lici` | Life Insurance Corporation of India | `IN:EQISIN:INE0J1Y01017` *(statutory corporation, LIC Act 1956)* | `INE0J1Y01017` | `life` | `3` (FY24–FY26) | `15` (`SOLVENCY`, `APE`, `VNB`, `VNB_MARGIN`, `EMBEDDED_VALUE` × 3; `3` `IM_EXPENSE_RATIO_PCT` in `v6-deferred-metrics.json`) | `4` closes |
| `icicigi` | ICICI Lombard General Insurance Company Limited | `IN:CIN:L67200MH2000PLC129408` *(2 PDF hits)* | `INE765G01017` | `general` | `3` (FY24–FY26) | `6` (`COMBINED_RATIO` `1/n`, `SOLVENCY` × 3; `3` `IM_EXPENSE_RATIO_PCT` in `v6-deferred-metrics.json`) | `4` closes |

## Fail-Closed Calibration & Custody Flags (Preserved for PA Freeze)

1. **`LICI` `IM_PERSISTENCY` held back (both bases preserved in `lici-extraction.json`):** Premium basis (`13th`: `77.66`/`74.84`/`74.64%`; `61st`: `60.88`/`63.12`/`59.31%`) vs Policy basis (`13th`: `66.99`/`64.12`/`64.87%`; `61st`: `48.59`/`50.31`/`46.88%`) — neither silently promoted pending PA calibration ruling.
2. **`LICI` `IM_COMBINED_RATIO` omitted:** Zero hits across `2,570` pages (non-life metric; never fabricated for life insurer).
3. **`LICI` `FY26` accounting-policy change (Note 35/36):** Investment discount amortisation (`₹10,958.97 Cr` revenue account, `₹51.84 Cr` P&L) recorded for non-blended comparability.
4. **`LICI` `FY26_dhan_lodr_candidate.pdf`** candidate filename retained verbatim; `ASM` accretion transfer printed FY24 only (`₹29,518.75 Cr`).
5. **`ICICIGI` `IM_COMBINED_RATIO` basis:** `1/n` headline from FY25 (`102.8%` / `103.4%`); `n`-basis sensitivities (`102.6%` / `102.4%`) preserved in `insnl-extraction.json`.
6. **`ICICIGI` `IM_EXPENSE_RATIO_PCT` vintage discipline:** FY24 printed `30.0%` retained (FY25-book comparative `29.8%` NOT promoted).
7. **`ICICIGI` `NL-30` standalone return absent** from ARs and not pushed; `IM_APE`/`IM_VNB`/`IM_PERSISTENCY`/`IM_EMBEDDED_VALUE` omitted fail-closed.
8. **`STANDALONE` regulatory basis & `IRDAI_STATUTORY` taxonomy:** Disclosed honestly rather than mislabeled as `CONSOLIDATED` / `INDAS`.

9. **V6 metric boundary (`IM_EXPENSE_RATIO_PCT`):** Verified by `buildDatasetContent` — `IM_EXPENSE_RATIO_PCT` is introduced by dataset schema `V6` (`METRIC_REQUIRES_DATASET_SCHEMA_V6`). All `6` verified rows (`LICI`: `15.57`/`12.42`/`11.91%`; `ICICIGI`: `30.0`/`30.8`/`32.0%`) are preserved in `v6-deferred-metrics.json` so `operating-metrics.csv` stays `100%` V5-clean (`0` errors, `0` warnings).
