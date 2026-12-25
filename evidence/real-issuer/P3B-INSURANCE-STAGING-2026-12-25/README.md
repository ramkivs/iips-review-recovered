# PR-3B — Wave 3B `Insurance` Cleanup & Additive Staging (`2026-12-25`)

Additive, SHA-256-pinned staging package for **`sector.insurance` (`IES-007`)** covering **Life (`LICI`)** and **Non-Life (`ICICIGI`)** (`FY24–FY26`).

- **Base commit:** `7316d54450109351ac1099619b4a9b9f8ec3b83e` (`main` after merging PR #929)
- **Mode:** **SKELETON STAGING ONLY — NO V5 BUILD**, no synthetic backfills, no raw PDFs/CSVs/ZIPs merged to `main`, no changes to `authorizationRecords.ts`, prior O3 records, active V5 baseline (`sha256:295ae099…`), or `IIPS_G3_DATABASE_PATH`.
- **Registry status:** `sector.insurance` remains `PENDING_VERIFICATION` (`PA-W11-VER-01` untouched, `liveQualificationAllowed: false`).

## Custody Provenance (Re-Hashed Directly from Origin Git Blobs)

All **7** remote objects (6 PDFs + 1 `download_manifest.json`) verified **exact match** on bytes, SHA-256, `%PDF-` header, and zero Git LFS pointer stubs.

### Life Leg — `origin/evidence/insurance-life-intake-raw` (`9b577559285125db523c09e03fd8ffccaf02b934`)

| Slot | File | Bytes | Pages | SHA-256 | Flag / Custody Note |
|---|---|---:|---:|---|---|
| `INSL-L1-LICI-FY24` | `LICI_FY24_NSE.pdf` | `10,640,975` | `792` | `sha256:a5f8cfa836723cf1c89b1c0b19af9f9ef1324dc5a877d3aa30cde77c5de9b5fd` | `PDF-1.6`, verified |
| `INSL-L1-LICI-FY25` | `Annual Report of the Corporation for FY 2024-25.pdf` | `8,835,857` | `804` | `sha256:445e21f81223a3060db781df09fe0435abb1fd082a1e852ab24c18df01800e8f` | `PDF-1.6`, reconciles `download_manifest.json` FY25 discovery-only gap |
| `INSL-L1-LICI-FY26` | **`FY26_dhan_lodr_candidate.pdf`** | `11,549,718` | `974` | `sha256:73502dca6af887cf9d97beda68381c230177f959462090e8f2de2e6daec2e058` | **`PDF-1.7` — FLAG: candidate filename; LODR wrapper (AR starts PDF p.39, pp.971–974 excluded); sealed manifest literal `SEALED_INTAKE_AWAITING_PA_FREEZE_DECISION`** *(freeze sign-off act `§16.569` recorded `2026-12-21`, fp `042493c8…`)* |

- `download_manifest.json`: `1,423` B, `sha256:42342e45156bc97ad7e808787da54effc559e4eaf313edbde246e5a747a8a4ca` (verified).
- Locked life caveats: `IM-001` locked `NOT_DISCLOSED / N_A_LIFE_INSURER`; `IM-005` premium-basis 13th month canonical; `FY26` Note 35/36 discount amortisation bridge (`10,958.97 cr` Rev Acct / `51.84 cr` P&L, no blended FY24–FY26 series); `FY25/FY26` ASM-accretion transfer amounts unlocated in-bundle.

### Non-Life Leg — `origin/evidence/insurance-nonlife-intake-raw` (`99b26c2c8abbd2c5ae489be210e1a693c34eb33d`)

| Slot | File | Bytes | Pages | SHA-256 | Flag / Custody Note |
|---|---|---:|---:|---|---|
| `INSNL-L1-ICICIGI-FY24` | `AR_24071_ICICIGI_2023_2024_0106202423499.pdf` | `12,384,288` | `351` | `sha256:cbbe69000e84150ab17b1c6e6f9e81141c9aeafc18bc3b51b2a270460aca5866` | `PDF`, verified |
| `INSNL-L1-ICICIGI-FY25` | `annual-report-fy2025.pdf` | `12,030,687` | `360` | `sha256:1717da0ca60e4eecc6f3946ec7cfac815718e31e79bc03f27da2ff9672568757` | `PDF`, `1/n` IRDAI basis eff. `2024-10-01` |
| `INSNL-L1-ICICIGI-FY26` | `ICICIGI_27052026025216_Annual_Report_FY2026.pdf` | `27,611,504` | `366` | `sha256:17696b4cc398ea210cbf2c11dcb3d20cff3faae5b9b5bcdbf3e10a55f0657255` | `PDF`, `1/n` IRDAI basis |

- **`NL-30` standalone return ABSENT & NOT pushed** (zero literal hits in ARs; EV-2 interim-rests on AR `FORM B-RA` + analytical-ratio annexures; fail-closed gap carried).
- **`NIACL` (`The New India Assurance Company Ltd`):** `BACKUP_INACTIVE_SS16580` (`0` slots created, not pushed).
- **`STARHEALTH` (health) & `GICRE` (reinsurance):** `QUARANTINED_PENDING_PA_DECISION` (`0` slots created).
- Sealed manifest literal `SEALED_COMPLETE_ATTACHMENT_AWAITING_PA_FREEZE_DECISION` *(freeze sign-off act `SS16.584` recorded `2026-12-21`, fp `3c4d4f10…`)*.
- `IM-003`/`IM-004` `NOT_APPLICABLE` (PA 001/002 archetype lock); `IM-005`/`IM-006` `NOT_DISCLOSED`; `FY24` OpEx regroup delta `Rs 8.12 cr` (own-vintage governs); `E-06` consolidated-vs-entity regulatory scope flag carried.

## Staged Skeleton Layout (`ingest-input/`)

- `ingest-input/lici/{roster.json,periods.csv,operating-metrics.csv,prices.json}` — `18` disclosed operating-metric rows (`FY24–FY26`, `IM_SOLVENCY`, `IM_APE`, `IM_VNB`, `IM_PERSISTENCY` 13m-premium canonical, `IM_EMBEDDED_VALUE`, `IM_EXPENSE_RATIO_PCT`); `periods.csv` header-only (no forced IndAS rows / no synthetic backfill); `prices.json` empty (`PENDING_BHAVCOPY_EOD_BINDING`).
- `ingest-input/icicigi/{roster.json,periods.csv,operating-metrics.csv,prices.json}` — `9` disclosed operating-metric rows (`FY24–FY26`, `IM_COMBINED_RATIO`, `IM_SOLVENCY`, `IM_EXPENSE_RATIO_PCT`); `IM-003/004` omitted (`NOT_APPLICABLE`, zero fabricated values); `IM-005/006` omitted (`NOT_DISCLOSED`); `periods.csv` header-only; `prices.json` empty (`PENDING_BHAVCOPY_EOD_BINDING`).
- **Pre-ingestion identity gaps (explicit, zero fabricated IDs):**
  - `LICI`: `IN:ISIN:INE0J1Y01017` verified from source URL; statutory corporation (LIC Act, 1956) — canonical `issuerId` marked `PENDING_ISSUER_KEY:LICI`.
  - `ICICIGI`: `issuerId` marked `PENDING_ISSUER_KEY:ICICIGI`, `securityId` marked `PENDING_ISIN:ICICIGI` (neither appears in custody manifests).

## Files & Digests

See `digests.json` for SHA-256 digests of every file under `evidence/real-issuer/P3B-INSURANCE-STAGING-2026-12-25/`.
