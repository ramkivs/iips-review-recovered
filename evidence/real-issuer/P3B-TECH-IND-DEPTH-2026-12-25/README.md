# PR-3B — Deeper `Technology` & `Industrials` Identity Resolution & Data Staging (`2026-12-25`)

Upgrades the `6` depth bundles (`hcltech`, `persistent`, `techm`, `cummins`, `siemens`, `tci`) from skeleton placeholders to **identity-resolved, CRORE-normalized, SHA-256-cited `ingest-input/` bundles** — **no V5 build executed yet**.

- **Base `main` commit (after PR #930 merge):** `afbc2cbfd571f8b3c2b352ae2448cc987079d26f`
- **Guardrails held:** Active V5 baseline (`sha256:295ae099…`), `authorizationRecords.ts`, prior O3 records, `PA-W11-VER-01`, `IIPS_G3_DATABASE_PATH`, `main`, and raw PDFs/CSVs/ZIPs/HTML are untouched.

## Verified Identity Matrix (`6/6` CINs from PDFs + `6/6` ISINs from 5/5 NSE Bhavcopies)

| Bundle | Ticker | Verified MCA CIN (PDF streams) | Verified ISIN (5/5 Bhavcopy) | `periods.csv` | `operating-metrics.csv` | `prices.json` |
|---|---|---|---|---:|---:|---:|
| `hcltech` | `HCLTECH` | `L74140DL1991PLC046369` | `INE860A01027` | `3` (FY24–FY26) | `6` (`3` GM + `3` Top-10) | `4` closes |
| `persistent` | `PERSISTENT` | `L72300PN1990PLC056696` | `INE262H01021` | `3` (FY24–FY26) | `6` (`3` GM + `3` Top-10) | `4` closes |
| `techm` | `TECHM` | `L64200MH1986PLC041370` | `INE669C01036` | `3` (FY24–FY26) | `4` (`3` GM + `1` Top-10 FY24) | `4` closes |
| `cummins` | `CUMMINSIND` | `L29112PN1962PLC012276` | **`INE298A01020`** *(conflict resolved)* | `3` (FY24–FY26) | `0` | `4` closes |
| `siemens` | `SIEMENS` | `L28920MH1957PLC010839` | `INE003A01024` | **`2` (FY24, FY26 18m)** | `2` (`IN_ORDER_BOOK` standalone) | `4` closes |
| `tci` | `TCI` | `L70109TG1995PLC019116` | `INE688A01022` | `3` (FY24–FY26) | `0` | `4` closes |

**Totals:** **`17` annual periods**, **`18` operating-metric rows**, **`24` NSE Bhavcopy EOD price observations** (`2024-03-28`, `2025-03-28`, `2026-03-30`, Sep-end for `SIEMENS`, and `2026-12-24` closes).

## Critical Integrity Flags Resolved / Preserved

1. **`CUMMINSIND` ISIN conflict RESOLVED:** All `5/5` official NSE Bhavcopy files (`2024-03-28`, `2025-03-28`, `2026-03-30`, `2026-12-21`, `2026-12-24`) plus `extraction-read1.json` confirm **`INE298A01020`** — superseding the typo `INE049A01027` in `industrials-intake-worksheet.json`.
2. **`IND-SIEMENS-FY25.pdf` WRONG ENTITY EXCLUDED:** Custody file `IND-SIEMENS-FY25.pdf` is the **Siemens AG** parent group report (EUR), not Siemens Limited India — **`FY25` (`2025-09-30`) is omitted fail-closed** from `ingest-input/siemens/periods.csv`.
3. **`SIEMENS` 18-month FY26 transition:** `period_start=2024-10-01`, `period_end=2026-03-31` (continuing operations).
4. **`TECHM` FY25/FY26 `topTenCustomersPct`:** Marked `UPPER_BOUND` only in `technology-extraction.json` — omitted from `TM_TOP10_CUSTOMER_PCT` rows rather than misrepresented as exact annual disclosures.
5. **Skipped `3` `TechM` HTML press releases & deduplicated `7/7` Industrials `.csv`/`.csv.zip` pairs** remain pinned in `technology-provenance.json`, `industrials-provenance.json`, and `shared-bhavcopy-index.json`.

6. **`TM_GROSS_MARGIN_PCT` `costOfSales` disclosure nuance (for downstream PA 046 review):** All `9` `costOfSales` lines in `technology-extraction.json` come from company results releases/fact sheets and **exclude depreciation**. One-time labour-code charges: `HCLTECH` FY26 excludes `INR 956 Cr`, `TECHM` FY26 excludes `INR 2,724 Mn`, `PERSISTENT` FY26 includes it. `TECHM` `costOfSales` sources are the 3 skipped HTML press releases (`TechM_Q4_FY{24,25,26}_Press_Release.html`).

See `identity-resolution.json` and `digests.json` for exact evidence references and SHA-256 digests of every file.
