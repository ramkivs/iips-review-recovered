# P3A-COMBINED-16 — Unified 16-Issuer V5 Candidate (`2026-12-25`)

Staged, **un-admitted** unified `IIPS_INVESTMENT_FUNDAMENTALS_V5` candidate merging the 3 existing verified Wave 2/3A input sets into **one** isolated dataset (`/tmp/p3a-combined-v5/investment/dataset`):

- `P2-THREE-ISSUER-REFRESH-2026-12-25` (`3` issuers; standalone active V5 baseline unchanged: `sha256:295ae099d9a541c84f392c2c24dfd7fe0215850795ad6e8521b452e8d0a72cf6`)
- `P3A-HOSPITALITY-AUTO-2026-12-25` (`8` issuers; standalone staged V5: `sha256:9370685c712cd3f1eb9cf9c68692cd578a764c82391d129348595f90f201be49`)
- `P3A-HEALTHCARE-2026-12-25` (`5` issuers; standalone staged V5: `sha256:56702abdce723d134befa1a87b2e2a54991213ec501bcea3dba4597f48391ead`)

**Status:** **O3 ADMITTED (Option A, `2026-12-25`) — additive record registered in `authorizationRecords.ts`; promotion PR OPEN (no live-store install yet).**
- **Additive O3 decision record:** `docs/integration/IID-O3-P3A-COMBINED-16-PA-DECISION-2026-12-25.md` (`sha256:7b7e9532dd5d98efcbaf6ab4b06c4457f598b00a83f7aefb4fae6304d79578f6`)
- **Authorization-cited run evidence:** `runs/candidate-manifest.json` (`sha256:ba5d2d145625b0fca8b4fa0ddfe8cdc26e07166823c23d06cb6d4e95969c889c`), `runs/candidate-coverage.json`, `runs/verify-installed-dataset.json` (**`24/26 PASS, 2 FAILED`** — solely the `2` acknowledged `CHALET` negative-NCI warnings; `authorizationReferences: 1` citing all `16/16` input digests).
- **Superseded non-binding draft (preserved unmodified):** `docs/integration/IID-O3-P3A-COMBINED-16-PA-DECISION-DRAFT-2026-12-25.md`. Prior O3 records (`2026-11-13`, `2026-11-14`, `2026-12-25` P2) and `IIPS_G3_DATABASE_PATH` remain untouched.

## Combined Candidate Summary

| Field | Value |
|---|---|
| `datasetSchema` | `IIPS_INVESTMENT_FUNDAMENTALS_V5` |
| `datasetVersion` / `contentDigest` | `sha256:56c7b714f08177bb4bc9f2efe86c692170602dc1a85514bfa294907dafb1bcf9` |
| `dataAsOf` / `knownAsOf` | `2026-09-30` / `2026-12-25T10:00:00Z` |
| Cross-bundle collisions (`issuerId` / `securityId` / `listingId` / `symbol`) | **`0` / `0` / `0` / `0`** |
| Issuers / Securities / Listings | `16` / `16` / `18` |
| Annual / Quarterly periods | `39` / `5` (`2022-03-31` → `2026-09-30`) |
| Corporate actions / Operating metrics / Prices | `2` / `40` / `41` |
| Presence counts | `PRESENT: 1,275`, `MISSING: 437`, `NIL_BY_DISCLOSURE: 12`, **`IMPUTED: 0`** |
| Basis / Derived counts | `AS_FILED: 1,287`, `DERIVED_PRESENT: 207`, `DERIVED_MISSING: 0`, **`IMPUTED: 0`** |
| Measured sectors | **`6/13`** (`Auto`, `Consumer`, `Healthcare`, `Hospitality` `G1_ENABLED`; `Industrials`, `Technology` `G2_PARTIAL`) |
| Outstanding sectors | `7/13` (`Banking`, `Capital Markets`, `Energy`, `Insurance`, `Materials`, `Telecom`, `Utilities`) |
| Forbidden / V6 / unmapped content tokens | **`0`** (`IMPUTED`, `HC_RECURRING_REVENUE_PCT`, `HC-003`, `HC-006`, `HC-008`, `HC-009`, `HC-010`, `HC-011`, `clinicalQuality`) |

## Measured Sector Coverage (`6/13`)

| Sector | Stage | Issuers | Annual Periods | Usable Methods | Withheld Methods | Statement % | Metric % |
|---|---|---:|---:|---|---|---:|---:|
| `Auto` | `G1_ENABLED` | `2` | `5` | `PE_RELATIVE`, `EV_EBITDA`, `EV_REVENUE` | — | `95.0%` | `100.0%` |
| `Consumer` | `G1_ENABLED` | `1` | `5` | `DCF_FCFF`, `PE_RELATIVE`, `EV_EBITDA` | — | `92.5%` | `100.0%` |
| `Healthcare` | `G1_ENABLED` | `5` | `7` | `DCF_FCFF`, `EV_EBITDA`, `PE_RELATIVE` | — | `85.7%` | `21.4%` |
| `Hospitality` | `G1_ENABLED` | `6` | `14` | `DCF_FCFF`, `EV_EBITDA`, `PE_RELATIVE` | — | `90.2%` | `57.1%` |
| `Industrials` | `G2_PARTIAL` | `1` | `3` | `DCF_FCFF`, `EV_EBITDA` | `EV_REVENUE` | `100.0%` | `0.0%` |
| `Technology` | `G2_PARTIAL` | `1` | `5` | `DCF_FCFF`, `PE_RELATIVE` | `EV_EBITDA`, `EV_REVENUE` | `82.5%` | `0.0%` |

## Verbatim Warnings & Fail-Closed Gaps

### `CHALET` Negative-NCI Warnings (Verbatim from `issues.json` / `verify-installed-dataset.ts`)

```text
WARNING SIGN_RULE_VIOLATION IN:CIN:L55101MH1986PLC038538#2  "NON_CONTROLLING_INTEREST" declared POSITIVE_MAGNITUDE but is -6.37
WARNING SIGN_RULE_VIOLATION IN:CIN:L55101MH1986PLC038538#3  "NON_CONTROLLING_INTEREST" declared POSITIVE_MAGNITUDE but is -5.45
```

These are the **only** 2 checks that fail in `verify-installed-dataset.ts` (`ingestion-issues`, `coverage-issues`); they reflect genuine negative non-controlling interest as filed in Chalet Hotels' consolidated balance sheets, not ingestion defects.

### Healthcare & Auto/Hospitality Fail-Closed Gaps (Verbatim)

- `MAXHEALTH FY25 unpopulated (max_healthcare_institute_fy202425_ar download failed).`
- `APOLLOHOSP FY25 unpopulated (apollo_hospitals_enterprise_fy202425_ar.html is an HTML landing page).`
- `APOLLOHOSP FY26 unprinted Schedule III fields left blank (apollo_hospitals_enterprise_fy202526_ar.pdf is an Integrated Annual Summary without statutory BS/PL/CF; pdf-lib fails at object ref 591 0 R, parsed via raw zlib). HC_ARPOB omitted (only ARPP Rs 178,434 disclosed, not ARPOB).`
- `LALPATHLAB FY26 unpopulated (dr_lal_pathlabs_fy202526_ar.pdf is a 48-page BRSR report with no financial statements; dr_lal_pathlabs_fy202526_sup.pdf is a 3-page non-financial filing).`
- `CIPLA` HTML landing page and unpatched `extra1` failure ignored; `FY25` staged from `cipla_fy202425_ar_v2.pdf`.
- `DRREDDY` byte-identical `extra1.pdf`/`extra2.pdf` (`sha256:eea9e760…`) deduplicated; Ind AS vs `FY25` Form 20-F IFRS reconciliation gaps left `NOT_REPORTED`.
- `demandQualityMix`, `debtEbitda`, and `MARUTI` `FY25–FY26` `AU_MARKET_SHARE` remain strictly fail-closed (`NOT_REPORTED`).
- `HYUNDAI` uses listed CIN `L29309TN1996PLC035377` (not pre-IPO `U29309TN1996PLC035377`).

## Verification Results

- `verifyManifest`: **PASS** (`ok: true`, `digestOk: true`, `mismatches: []`)
- `verify-installed-dataset.ts` (isolated `/tmp/p3a-combined-isolated-target`, throwaway `/tmp/p3a-isolated-store/g3.sqlite`): **19/21 PASS, 2 FAILED** (solely the 2 verbatim `CHALET` negative-NCI warnings above; `16/16` provenance input digests verified, `16/16` bundles re-hashed with `0` mismatches, `16/16` issuers `COVERED`)
- `npm run lint:rosters`: **42/42 PASS, 0 failed**
- `npm run typecheck`: **PASS (0 errors)**
- Targeted tests (`coverage*.test.ts`, `manifest*.test.ts`, `ingest*.test.ts`, `operating*.test.ts`, `dataset*.test.ts`): **117/117 PASS, 0 failed**
- Full manifest file SHA-256s and all 16 bundle input digests are recorded in `digests.json`.
