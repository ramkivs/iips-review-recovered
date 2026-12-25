# PR-3B — `Energy` (`E-06`) V5 Staging Bundles (`3` Issuers, `9` Annual Periods) — `2026-12-25`

Data-staged V5 bundles extracted directly from the **12/12 SHA-256-verified audited annual reports** on `origin/evidence/energy-intake-raw@21ef05dd` (`9` core `raw/` ARs + `3` `sidecar/` PDFs confirmed byte-identical to the operator's 2026-12-21 local download; zero raw PDFs committed to `main`), applying PA D01 standalone-primary scope (`SS16.575`).

> **Status:** `DATA_STAGED_NOT_O3_ADMITTED`. Prior O3 admission (`P3B-COMBINED-42`, `sha256:8972d9e8…`, **PR #937**), `P3B-TELECOM-STAGING-2026-12-25` (**PR #939**, merged), sealed `W11-EV-ENERGY-INTAKE/`, `authorizationRecords.ts`, `PA-W11-VER-01`, and `IIPS_G3_DATABASE_PATH` are **unmodified**.

## Staged Issuers (`3` bundles, `9` annual periods, `5` `EM_RESERVE_REPLACEMENT` metrics, `15` prices)

| Bundle | Issuer ID (`CIN`) | ISIN | Archetype | Periods | `opMetrics` | Prices | Input Digest |
|---|---|---|---|---|---|---|---|
| `ongc` | `IN:CIN:L74899DL1993GOI054155` | `INE213A01029` | `upstream` | `3` (`FY24–FY26`) | `3` (`EM_RESERVE_REPLACEMENT`: `1.15 / 1.01 / 1.17`) | `5` (`2024-03-28` → `2026-12-24`) | `sha256:4b8597cf5afe48669f5db09516d4c813e5797f3ab5a476c3e8a08107979a17d1` |
| `oil` | `IN:CIN:L11101AS1959GOI001148` | `INE274J01014` | `upstream` | `3` (`FY24–FY26`) | `2` (`EM_RESERVE_REPLACEMENT`: `0.97 / 1.02`; FY25 comparative `0.94` not promoted) | `5` (`2024-03-28` → `2026-12-24`) | `sha256:b4f7833fc6787f56d789599545c86769e1b2279704f13c2c5594dedf3b290c80` |
| `ioc` | `IN:CIN:L23201MH1959GOI011388` | `INE242A01010` | `downstream` | `3` (`FY24–FY26`) | `0` (downstream archetype; upstream metrics N/A) | `5` (`2024-03-28` → `2026-12-24`) | `sha256:df50a6efd93b38540bb02568c6b0ce1318115902c58c8f72118a53a7e6cee798` |

## Isolated V5 Dry-Build Verification

- **Standalone `Energy` (3 bundles, `/tmp/p3b-energy-v5`):**
  - `datasetVersion`: `sha256:a257f0ba1c71ee33f12cfd6c9c3cd934e33acfc2ec66123e78b27e2d2c6b6636`
  - `Energy`: **`G2_PARTIAL`**, `usable 2`, `withheld 1`, **`stmt 95.8%`**, `metric 27.8%`, **`0` errors, `0` warnings**.
- **Combined `48`-issuer preview (`42` admitted + `3` Telecom + `3` Energy, `/tmp/p3b-combined-48-v5`):**
  - `datasetVersion`: `sha256:5172ae99ba0fee48a0aefd0adb8744a55eff3d30f05d140ce3b8da08c2ef4b1b`
  - **`12/13` sectors measured** (`0` errors, `16` prior warnings — `0` added by `Energy`).
  - Outstanding: **`Banking`** (`1` remaining sector; blocked pending `12` FY24–FY26 annual reports).

## Custody & Scope Notes

- **Audit correction (sidecar verification):** `NRG-BRSR-ONG-FY25.pdf` (`sha256:23b22b87…`), `NRG-AGM-ONG-FY25.pdf` (`sha256:966862ac…`), and `NRG-AGM-ONG-FY26.pdf` (`sha256:1868c435…`) are all present and SHA-256 verified under `sidecar/` on `origin/evidence/energy-intake-raw@21ef05dd` (**`12/12` attached PDFs verified**). The 2 LFS stubs (`67184500312.pdf`, `NRG-L1-ONG-FY21.pdf`) and 4 zero-byte OCR page `.txt` files belong to older `FY21` probes, not `FY24–FY26`.
- **Unattached optional sidecar:** `NRG-BRSR-ONG-FY26` remains `UNATTACHED_FAIL_CLOSED` (ESG sidecar, non-blocking for financial statements).
- **Quarantined/excluded peers:** `COALINDIA` (`REFUSED_FAIL_CLOSED`), `RELIANCE` & `GAIL` (`PENDING_PA_DECISION`) remain excluded.
- **Issuer notes:** `ONGC` `INR million ÷ 10 → INR crore`. `OIL` FY25 1:2 bonus (`1,084.41M → 1,626.61M` shares); FY24 exceptional expense `₹2,362.72 Cr`. `IOC` CapEx = PPE/intangibles purchase + CWIP expenditure; FY25 exceptional gain `₹1,838.02 Cr`; `SHARES_OUTSTANDING` uses standalone EPS weighted shares (`13,771,560,699` excl. treasury). `EM_LIFTING_COST_USD_BOE` omitted (`MISSING`, unprinted upstream).
