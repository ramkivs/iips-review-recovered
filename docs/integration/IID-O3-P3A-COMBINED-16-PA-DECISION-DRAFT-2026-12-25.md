# IID O3 — P3A Combined 16-Issuer V5 Candidate: DRAFT PA Decision Packet

> **STATUS: DRAFT — NOT ADMITTED — NON-BINDING.**
> This packet is a **draft** prepared for owner review only. It confers **NO** admission, authorization, or installation authority. It is **NOT** referenced by `authorizationRecords.ts`, modifies **NO** prior O3 decision record, and touches **NO** live or protected store (`IIPS_G3_DATABASE_PATH`).

**Decision identifier (reserved):** `O3` (existing identifier preserved; no new identifier is invented)
**Decision status:** **DRAFT / PENDING OWNER SIGNATURE — NOT ADMITTED**
**Proposed instrument:** Additive successor-scope re-admission under §8.4 of `docs/integration/IID-O3-DATASET-ADMISSION-PA-DECISION-2026-11-13.md`
**Decision owner / operator:** Ramki (sole decision owner — signature pending)
**Application:** IIPS v3.0 (Local / Single User / Personal Use; Production **OUT OF SCOPE**)
**Draft date:** `2026-12-25`
**Repository / Branch:** `ramkivs/iips-review-recovered` / `arena/1ade3677-iips-review-recovered`
**Base `main` merge commit:** `591311da086abcec09ef9a2083146d39268923b6` (PR #928)
**Open prerequisite PR (not merged):** PR #929 (`3b3ebc20608d0ca0805d6429b7f21458f5f8d1b6`, PR-3A-4 Banking preflight)

---

## 1. Prior O3 Records (Unmodified / Byte-Identical)

| Record | SHA-256 | Modified |
|---|---|---|
| `docs/integration/IID-O3-DATASET-ADMISSION-PA-DECISION-2026-11-13.md` | `25d8ba88248c138ca41f82874dca10db4e8605cba19c690a7a8a3740b7ee55ca` | **NO** |
| `docs/integration/IID-O3-S4-R3-READMISSION-PA-DECISION-2026-11-14.md` | `ab476ecb195b6081296c85f0fe4b34670ee1857b2c6fb8d8bd66d82be2e4daed` | **NO** |
| `docs/integration/IID-O3-P2-THREE-ISSUER-REFRESH-PA-DECISION-2026-12-25.md` | `ae04584e…` (PR #927 active V5 baseline `sha256:295ae099…`) | **NO** |

## 2. Candidate Identity & Exact Digests (For Owner Review)

| Field | Value |
|---|---|
| `datasetSchema` | `IIPS_INVESTMENT_FUNDAMENTALS_V5` |
| `datasetVersion` / `contentDigest` | **`sha256:56c7b714f08177bb4bc9f2efe86c692170602dc1a85514bfa294907dafb1bcf9`** |
| `dataAsOf` / `knownAsOf` | `2026-09-30` / `2026-12-25T10:00:00Z` |
| Staged build path (isolated) | `/tmp/p3a-combined-v5/investment/dataset` |
| Evidence bundle | `evidence/real-issuer/P3A-COMBINED-16-2026-12-25/{README.md,digests.json}` |
| Component candidates merged | P2 (`sha256:295ae099…`, 3 issuers) + PR-3A-2 (`sha256:9370685c…`, 8 issuers) + PR-3A-3 (`sha256:56702abd…`, 5 issuers) |
| Cross-bundle collisions | `0` (`16` distinct issuers, `16` distinct securities, `18` distinct listings) |
| Coverage | `39` annual / `5` quarterly periods, `2` corporate actions, `40` operating metrics, `41` prices |
| Presence / Basis counts | `PRESENT: 1,275`, `MISSING: 437`, `NIL_BY_DISCLOSURE: 12`, **`IMPUTED: 0`**; `AS_FILED: 1,287`, `DERIVED_PRESENT: 207`, `DERIVED_MISSING: 0` |
| Measured sectors | `6/13` (`Auto`, `Consumer`, `Healthcare`, `Hospitality` `G1_ENABLED`; `Industrials`, `Technology` `G2_PARTIAL`) |
| Outstanding sectors | `7/13` (`Banking`, `Capital Markets`, `Energy`, `Insurance`, `Materials`, `Telecom`, `Utilities`) |

### Declared Dataset File Digests (`manifest.files`)

| File | SHA-256 |
|---|---|
| `corporateActions.json` | `f118919b04d2d4217df8b02193916850d52020920d6fedae28ae414343142320` |
| `issuers.json` | `0572a5b45ac9689c18837b7b2d794f1277452bc9e76bc57e24a06294f1f8acfa` |
| `issues.json` | `49ead262b0e284ce2ef08e540702e728ee7170f1bb408435303ab97e122e6633` |
| `listings.json` | `2320f1c846459de1491a5c68c00b8eb87a428792e29b1680a4355e729f9ad940` |
| `operatingMetrics.json` | `6d42c426e1fbdd3fa1c1bf67a4fafc3d10d539269bb8158efc9e25d4d93bf56f` |
| `periods.json` | `06e949bab7907c9ded2af8d8f159a57e79157bb871e2e0cfda6e74344ed4d305` |
| `prices.json` | `a74db07ecbeb9eca112bcb1265bb503e7c0fdb25d65a75a8284044d3ef9fd03e` |
| `securities.json` | `9a286abfa9154b8cde0464b99af07de8ebc9c00a3a12d18fec4633d2b5155552` |

All `16` per-bundle `inputDigest` values are recorded in `evidence/real-issuer/P3A-COMBINED-16-2026-12-25/digests.json` and recomputed `16/16` with `0` mismatches by `verify-installed-dataset.ts`.

## 3. Verbatim Known Warnings & Required Owner Acknowledgements

Before any future O3 admission of `sha256:56c7b714f08177bb4bc9f2efe86c692170602dc1a85514bfa294907dafb1bcf9`, the owner must explicitly accept or remediate:

1. **`CHALET` negative-NCI warnings (verbatim — the sole `2` failures in `verify-installed-dataset.ts`):**
   ```text
   WARNING SIGN_RULE_VIOLATION IN:CIN:L55101MH1986PLC038538#2  "NON_CONTROLLING_INTEREST" declared POSITIVE_MAGNITUDE but is -6.37
   WARNING SIGN_RULE_VIOLATION IN:CIN:L55101MH1986PLC038538#3  "NON_CONTROLLING_INTEREST" declared POSITIVE_MAGNITUDE but is -5.45
   ```
   *(Genuine negative NCI as filed on Chalet Hotels' consolidated balance sheets.)*
2. **Healthcare fail-closed gaps (verbatim):**
   - `MAXHEALTH FY25 unpopulated (max_healthcare_institute_fy202425_ar download failed).`
   - `APOLLOHOSP FY25 unpopulated (apollo_hospitals_enterprise_fy202425_ar.html is an HTML landing page).`
   - `APOLLOHOSP FY26 unprinted Schedule III fields left blank (apollo_hospitals_enterprise_fy202526_ar.pdf is an Integrated Annual Summary without statutory BS/PL/CF; pdf-lib fails at object ref 591 0 R, parsed via raw zlib). HC_ARPOB omitted (only ARPP Rs 178,434 disclosed, not ARPOB).`
   - `LALPATHLAB FY26 unpopulated (dr_lal_pathlabs_fy202526_ar.pdf is a 48-page BRSR report with no financial statements; dr_lal_pathlabs_fy202526_sup.pdf is a 3-page non-financial filing).`
   - `DRREDDY` Ind AS vs `FY25` Form 20-F IFRS reconciliation gaps left `NOT_REPORTED`; byte-identical `extra1`/`extra2` deduplicated (`sha256:eea9e760…`).
3. **Auto / Hospitality fail-closed gaps:** `demandQualityMix`, `debtEbitda`, and `MARUTI` `FY25–FY26` `AU_MARKET_SHARE` remain `NOT_REPORTED`; `HYUNDAI` uses listed CIN `L29309TN1996PLC035377` (not pre-IPO `U29309TN1996PLC035377`).
4. **Schema & forbidden-field boundary:** Stays on `IIPS_INVESTMENT_FUNDAMENTALS_V5` (`HC_RECURRING_REVENUE_PCT`, `HC-003`, `HC-006`, `HC-008`, `HC-009`, `HC-010`, `HC-011`, `clinicalQuality`, and `IMPUTED` all verified `count=0`).
5. **Identity & source-rights disclosure:** `identitySourcesAvailable: false` (`IDENTITY_SOURCE_MISSING` disclosed by `verify-installed-dataset.ts`); source rights remain `OPERATOR_ASSERTED`.
6. **Banking excluded:** Quarterly Banking remains `WITHHELD` / `BLOCKED_PENDING_AUDITED_FY24_FY26_ANNUAL_REPORTS` (PR #929).

## 4. Verification Snapshot (Pre-Admission)

- `verifyManifest`: **PASS** (`ok: true`, `digestOk: true`, `mismatches: []`)
- `verify-installed-dataset.ts` (isolated root, throwaway SQLite): **19/21 PASS, 2 FAILED** (`CHALET` negative-NCI warnings only)
- `npm run lint:rosters`: **42/42 PASS, 0 failed**
- `npm run typecheck`: **PASS (0 errors)**
- Targeted tests (`coverage*.test.ts`, `manifest*.test.ts`, `ingest*.test.ts`, `operating*.test.ts`, `dataset*.test.ts`): **117/117 PASS, 0 failed**

## 5. Required Actions Before Admission (NOT Performed by This Draft)

- [ ] Owner decides whether to accept the `2` verbatim `CHALET` negative-NCI warnings or adjust sign-rule metadata in a separate PR.
- [ ] Owner signs and finalizes this O3 packet (replacing `DRAFT / NOT ADMITTED`).
- [ ] Separate admission PR adds the signed record hash to `authorizationRecords.ts` and re-runs `ingest.ts --authorization-record ...`.
- [ ] No live-store install until explicitly authorized.

*Draft prepared `2026-12-25` — NOT SIGNED — NOT ADMITTED — NON-BINDING.*
