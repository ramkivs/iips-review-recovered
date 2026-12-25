# PR-3B — `Telecom` (`IES-016`) V5 Staging Bundles (`3` Issuers, `13` Annual Periods) — `2026-12-25`

Data-staged V5 bundles extracted directly from the **SHA-256-verified audited consolidated annual reports** on `origin/evidence/telecom-intake-raw@fb5afa5a066bd4c88d89fbe332da46a6c9cc7503` (zero raw PDFs/ZIPs committed to `main`), applying the `10x` unit-correction findings from `evidence/real-issuer/P3B-GATED-REMEDIATION-AUDIT-2026-12-25/`.

> **Status:** `DATA_STAGED_NOT_O3_ADMITTED`. Prior O3 admission (`P3B-COMBINED-42`, `sha256:8972d9e8…`, **PR #937**), sealed `W11-EV-TELECOM-INTAKE/`, `authorizationRecords.ts`, `PA-W11-VER-01`, and `IIPS_G3_DATABASE_PATH` are **unmodified**.

## Staged Issuers (`3` bundles, `13` annual periods, `15` operating metrics, `18` prices)

| Bundle | Issuer ID (`CIN`) | ISIN | Periods | `opMetrics` | Prices | Unit Basis | Input Digest |
|---|---|---|---|---|---|---|---|
| `bhartiartl` | `IN:CIN:L74899HR1995PLC095967` | `INE397D01024` | `5` (`FY22–FY26`) | `10` (`TL_ARPU`, `TL_SUBSCRIBERS`) | `6` (`2022-03-31` → `2026-12-24`) | Audited `INR million ÷ 10 = INR crore` | `sha256:8bd22833067702456847c185c20d526c19137fa1d7dd74844f2eebcae4f199e7` |
| `idea` | `IN:CIN:L32100GJ1996PLC030976` | `INE669E01016` | `4` (`FY23–FY26`) | `5` (`TL_SUBSCRIBERS` ×4, `TL_ARPU` FY26) | `6` (`2022-03-31` → `2026-12-24`) | `FY23–FY25` `INR Mn ÷ 10`; `FY26` `INR crore` (`10x` mislabel corrected) | `sha256:a1a0d80c5e03fdf2d5bf76fa57a1d1a2eaf096c57518e8764a3e25fdf4588c56` |
| `tatacomm` | `IN:CIN:L64200MH1986PLC039266` | `INE151A01013` | `4` (`FY23–FY26`) | `0` (`MISSING`; B2B carrier) | `6` (`2022-03-31` → `2026-12-24`) | Audited `INR crore` (`10x` mislabel corrected) | `sha256:b3d771e751ae4fc31f4729142a6ee492b5cb377009800dd036d0724c14caf70e` |

## Isolated V5 Dry-Build Verification

- **Standalone `Telecom` (3 bundles, `/tmp/p3b-telecom-v5`):**
  - `datasetVersion`: `sha256:db27ae21047430decf60eadbe3fbc4d827ec82856dbc73f9538a318162d6482d`
  - `Telecom`: **`G1_ENABLED`**, `usable 2`, `withheld 0` (`EV_SUBSCRIBER`, `DCF_FCFF`), **`stmt 100%`**, `metric 57.7%`, **`0` errors**, `9` honest Vodafone Idea warnings (negative equity FY23–FY26: `-74,359.1 / -104,166.8 / -70,320 / -35,758 Cr`; FY26 net tax credit `-4 Cr`).
- **Combined `45`-issuer preview (`42` admitted + `3` Telecom, `/tmp/p3b-combined-45-v5`):**
  - `datasetVersion`: `sha256:c9fb180eebcf9fbccabd34c2076a4ecc1b691d33f73fb2dcfa79e0ec711affbe`
  - **`11/13` sectors measured** (`0` errors, `16` warnings = `7` prior + `9` Vodafone Idea).
  - Outstanding (hard-gated): **`Banking`, `Energy`** (`2` remaining sectors).

## Deferred V6 Line Items & Caveats

- **`v6-deferred-metrics.json`:** preserves all `13` V6-only `LEASE_PRINCIPAL_PAID` values (`PA-PH-A-04`) in exact `INR crore` for V6 cutover (`TELECOM_FCF_YIELD_MCAP_PCT`).
- **`IDEA` FY26 AGR exceptional item:** one-time `₹58,607 Cr` AGR reassessment gain lifted PBT to `+₹34,548 Cr` and reduced equity deficit from `-₹70,320 Cr` to `-₹35,758 Cr`.
- **`TATACOMM`:** consolidated `EBITDA` is not separately printed on the face P&L (kept unfabricated); `TOTAL_ASSETS` & `GOODWILL` left blank on `FY25–FY26` (pending direct face-BS capture; Note 42/SoCE verified cash, debt, leases, equity, NCI). `TL_ARPU` & `TL_SUBSCRIBERS` honestly omitted (`MISSING`, zero `NOT_APPLICABLE`).
