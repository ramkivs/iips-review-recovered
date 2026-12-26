# IID-O3 — P3B-COMBINED-52-SUPP-REFRESH PA Decision Record (**DRAFT — UNSIGNED**)

> **DO NOT TREAT AS SIGNED.** This draft prepares the exact verified hashes and deltas over signed baseline `docs/integration/IID-O3-P3B-COMBINED-52-PA-DECISION-2026-12-25.md` (`recordSha256: 0f4e3877…`, pinning `sha256:6e2e8452…`). `iips-platform/src/investment/fundamentals/authorizationRecords.ts` has **not** been modified and remains pinned to `sha256:6e2e8452…` until human PA signature & admission.

## Candidate Dataset Summary
- **Pack:** `evidence/real-issuer/P3B-COMBINED-52-SUPP-REFRESH-2026-12-26/`
- **Schema:** `IIPS_INVESTMENT_FUNDAMENTALS_V5`
- **Candidate `datasetVersion`:** `sha256:7d560595535872fd905ac76b40dad7a6d891462523a0d7d5d7d56a44ca8c66ad`
- **Prior Baseline (signed O3):** `sha256:6e2e8452…` (`P3B-COMBINED-52-2026-12-25/`)
- **Intermediate PR #945 Packs:** `sha256:f19c340d…` (PR #944 merged) → `sha256:2929135e…` (`OIL` FY25 RRR) → `sha256:56a80a6e…` (`MAXHEALTH` FY25 AR row) → **`sha256:7d560595…`** (`OIL` FY24 lifting cost + `VEDL` FY24 cost position + `EV_EBITDAX` alignment)
- **Counts:** `52` issuers, `150` annual periods, `5` quarterly periods, `280` operating metric records, `174` prices, `2` corporate actions, `0` errors, `19` warnings
- **Stages:** **`10 G1_ENABLED / 3 G2_PARTIAL / 0 G3_WITHHELD`** | **`35/38` usable methods** (`92.1%`)
  - Remaining `3` `G2_PARTIAL` sectors: `Materials` (`NAV_RESERVES` withheld per `OD-3`), `Technology` (`EV_REVENUE` withheld per `CR-5`), `Utilities` (`REGULATED_ASSET_BASE` withheld — `TORNTPOWER` FY25/26 single-licence RoE noted, `UM_RAB` still missing)
- **Verification:** `verify-installed-dataset.ts` `25/27 PASS` (`0` errors, `19` pre-existing warnings); `314/314` investment tests PASS; `tsc --noEmit` EXIT `0`

## Custody Inputs Added Since Signed O3 Baseline (`6e2e8452…`)
- `evidence/consumer-invcov-raw` @ `93ebe536`
- `evidence/healthcare-invcov-raw` @ `54629a4c` (note: standalone `MAXHEALTH_FY25_AR` truncated; superseded by FY26 AR comparative pp. 267–268 in `evidence/materials-intake-raw` / `max_healthcare_institute_fy202526_ar_v2.pdf`, `sha256:4899fa0c…`)
- `evidence/technology-invcov-raw` @ `98b29ea1`
- `evidence/utilities-invcov-raw` @ `91f5ff4d`
- `evidence/energy-supplemental-raw` @ `80b64b99` (`10/10` blobs, `27.31 MB`, `0` LFS)
- `evidence/materials-supplemental-raw` @ `fb8da6b7` (`31/31` blobs, `91.37 MB`, `0` LFS)
- `evidence/technology-supplemental-raw` @ `5dce7e61` (`26/26` blobs, `66.24 MB`, `0` LFS)

## Human PA Sign-Off Checklist
- [ ] Confirm acceptance of `OIL` FY24 `EM_LIFTING_COST_USD_BOE = 40` caveat (chart-rounded `~40 USD/bbl` crude-only, `ONGC` still absent)
- [ ] Confirm `OD-3` (Materials `NAV_RESERVES` stays withheld on `"25+ years"`) and `CR-5` (Technology `3/4` methods for IT services)
- [ ] Confirm whether to promote `datasetVersion = sha256:7d560595535872fd905ac76b40dad7a6d891462523a0d7d5d7d56a44ca8c66ad` to signed O3 record
- [ ] Signed record filename: `docs/integration/IID-O3-P3B-COMBINED-52-SUPP-REFRESH-PA-DECISION-2026-12-26.md`
- [ ] **Signed by (PA):** `<PENDING_HUMAN_PA_SIGNATURE>`
- [ ] **Signed at (UTC):** `<PENDING>`
- [ ] **Then:** record `sha256sum` as `recordSha256` and update `authorizationRecords.ts` + `authorizationRecords.test.ts` in a dedicated O3 admission PR.
