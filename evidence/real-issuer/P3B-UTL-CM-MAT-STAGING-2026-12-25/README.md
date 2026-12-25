# PR-3B — Wave 3B `Utilities`, `Capital Markets`, and `Materials` Data Staging (`2026-12-25`)

> **ALL `18/18` BUNDLES DATA-STAGED & V5-CLEAN (`0` ERRORS; NO V5 BUILD EXECUTED):**
> - **`Utilities` (`3` issuers):** `9` annual periods FY24–FY26, `1` V5 `UM_ALLOWED_ROE` row, `12` NSE CM `EQ` closes — V5 **`3/3` `0` errors, `0` warnings**. See `utilities-data-staging.json` (`UTL-BRSR-TOR-FY25.pdf` excluded, `CESC` regulatory income inside PBT, `JSWENERGY` pre-exceptional FY26 PBT / acquisition-driven growth, `TORNTPOWER` FY24 GERC `14%` only, `UM_SAIDI`/`RAB`/`UM_OM_EFFICIENCY_PCT` omitted fail-closed).
> - **`Materials` (`6` issuers):** `17` annual periods FY24–FY26 (`VEDL` FY26 excluded due to `2026-05-01` demerger), `32` V5 op-metrics (`17` `MM_COMMODITY_PRICE_INDEX` + `15` production kt), `24` NSE CM `EQ` closes — V5 **`6/6` `0` errors**, `1` genuine source warning (`SAIL` FY25 `NON_CONTROLLING_INTEREST = -0.01 Cr`). See `materials-data-staging.json` (`VEDL` post-demerger `2026-12-24` close warning, `MM_RESERVE_LIFE` omitted fail-closed, post-exceptional PBT disclosures, `v3.0.0` vs `v1.0.0` runtime drift).
> - **`Capital Markets` (`9` issuers: `4` listed + `5` unlisted boundary AMCs):** `23` annual periods FY24–FY26, `60` V5 op-metrics (`CM_AUM`, `CM_COST_TO_INCOME`, `CM_RECURRING_REVENUE_PCT`, `CM_MARKET_SHARE`), `12` post-split-consistent NSE CM `EQ` closes — V5 **`9/9` `0` errors**, `2` expected `METRIC_PERIOD_NOT_IN_DATASET` warnings (`AXISAMC` FY26, `BARODABNP` FY24 — `CM_AUM` present without P&L components in `ev3-topup-extraction.json`). See `capital-markets-data-staging.json` (`ANGELONE` & `NUVAMA` pre-split ISIN closes excluded from `prices.json`, `HDFCAMC`/`MOTILALOFS` bonus flags, `KOTAKAMC_FY26.pdf` superseded, `360ONE`/`GROWW` excluded, `PA-W11-VER-01` untouched).

Additive, SHA-256-pinned cleanup and no-V5-build skeleton staging for **`Utilities`**, **`Capital Markets`**, and **`Materials`**, stacked on PR #930 (`arena/1ade3677-iips-review-recovered`, base `56220d22b15ea685d0890a560ec21d53af2cc84c`).

- **Mode:** **SKELETON STAGING ONLY — NO V5 BUILD**, no synthetic backfills, no fabricated CINs/ISINs, no raw PDFs/CSVs/ZIPs/XLS/XLSX added to `main` or this branch.
- **Guardrails held:** PR #930 NOT merged; `PA-W11-VER-01`, `authorizationRecords.ts`, prior O3 records, active V5 baseline (`sha256:295ae099…`), `main`, and `IIPS_G3_DATABASE_PATH` untouched.

## Summary of Remote Custody Re-Hash (`61/61` Objects, `0` LFS Pointers)

| Sector / Leg | Remote Branch & Tip SHA | Objects | Key Cleanup / Pinning Actions |
|---|---|---:|---|
| `Utilities` | `evidence/utilities-intake-raw` (`24e2d4504421`) | `10` PDFs (`0` LFS) | **`UTL-BRSR-TOR-FY25.pdf` excluded** from financial statement slots (BRSR only); `UT-001` SAIDI / GERC `404_NOT_FOUND` & `UT-003` RAB gaps preserved; `TATAPOWER` refused |
| `Capital Markets` (AMC) | `evidence/capital-markets-amc-raw` (`c30f7475e3e1`) | `3` (`2` PDF + `manifest.json`, `0` LFS) | `HDFCAMC` (`AMC-3 §16.565`, fp `bfa80c02…`) pinned |
| `Capital Markets` (E06) | `evidence/capital-markets-e06-raw` (`f9448fac5b3e`) | `9` PDFs (`0` LFS) | Unnormalized names recorded: `Nuvama-Annual-Report-FY-24-25-1.pdf` (`FY25`), `SEAnnualReport.pdf` (`FY26`); **`360ONE` quarantined**, **`GROWW` inactive** |
| `Capital Markets` (EV3) | `evidence/capital-markets-ev3-raw` (`771f14e85c78`) | `16` PDFs (`0` LFS) | **Authoritative `KOTAKAMC` FY26 pinned:** `KOTAKAMC_FY 2025-26.pdf` (`992,866` B, `105 pp`, `AMC_ENTITY_AR`); `KOTAKAMC_FY26.pdf` (`11,729,303` B, `260 pp`, `MF_ABRIDGED_AR`) flagged alternate (do not double-count) |
| `Materials` | `evidence/materials-intake-raw` (`bbb402215db2`) | `23` (`17` PDF, `3` ZIP, `3` XLS/XLSX, `0` LFS) | **UTF-8 BOM `materials-operator-manifest.json` reconciled:** `15/17` exact match; `MAT-TATASTEEL-FY26.html` & `MAT-NATIONALUM-FY26.pdf` (`FAILED`, `0` B) superseded by remote patched PDFs; **`8` unlisted remote files** cataloged (incl. `MAT-SERIES-WPI.xls` canonical vs `MAT-SERIES-WPI.xlsx` unused); **`VEDL FY26` excluded** (demerger `2026-05-01`); **`MM-006` `MISSING` ×17**; **`v3.0.0` vs `v1.0.0` app drift** noted |

## Shared Bhavcopy ZIP Deduplication (`shared-bhavcopy-index.json`)

The **4** cross-branch byte-identical NSE Bhavcopy ZIPs are pinned **once** in `shared-bhavcopy-index.json` (not duplicated inside per-sector manifests):
- `2023-03-31` (`89,736` B, `sha256:adfaa4e4804d205e…`, `blob:199cd202c681`): `Telecom`, `Industrials`
- `2024-03-28` (`102,751` B, `sha256:dbe875a7a1667b44…`, `blob:5794b463895c`): `Materials`, `Telecom`, `Technology`, `Industrials`
- `2025-03-28` (`170,152` B, `sha256:410d265f4a8deaf4…`, `blob:b1521871886f`): `Materials`, `Telecom`, `Technology`, `Industrials`
- `2026-03-30` (`192,223` B, `sha256:8dc55f1ff96817c4…`, `blob:cb288b5cf041`): `Materials`, `Telecom`, `Technology`, `Industrials`

## Staged Skeleton Rosters (`ingest-input/`, `18` issuers total)

- `utilities/` (`3`): `torntpower`, `cesc`, `jswenergy`
- `capital-markets/` (`9`): `hdfcamc`, `angelone`, `motilalofs`, `nuvama`, `axisamc`, `barodabnp`, `kotakamc`, `sundaramamc`, `tataamc`
- `materials/` (`6`): `tatasteel`, `sail`, `ultracemco`, `shreecem`, `nationalum`, `vedl`

Each skeleton carries `roster.json` (canonical sector name, `PENDING_ISSUER_KEY:*` / `PENDING_ISIN:*` or `UNLISTED_SUBSIDIARY:*`), header-only `periods.csv` and `operating-metrics.csv`, and empty `prices.json` (`PENDING_BHAVCOPY_EOD_BINDING`). See `digests.json` for every file's SHA-256 digest.
