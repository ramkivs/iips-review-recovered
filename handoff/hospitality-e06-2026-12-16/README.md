# Hospitality (`sector.hospitality` / `IES-010`) — Spec/Metadata Reconciliation, `V-08`–`V-12` Dispositions & Verification Transcript

- **Date (UTC):** 2026-12-16
- **Repository baseline:** `main` @ `d0c9b4ed4fe151684fc3777572a3fb67a7267883` (PR `#842` merge commit, `2026-12-16T20:15:36Z`; follows PR `#841` merge commit `46897a741515bfe993d1a6b56c5b41df7dede852`)
- **Gate:** `PA-W11-VER-01` Revision 3 (`5d151a220f39fe1857a642b0d7d6c351a77ce385226fe55b4b4129cdb477b27a`)
- **Status of record:** **`NOT VERIFIED`** · `registryEligible: false` · `certified: false` · `routingEligible: false` · `liveQualificationAllowed: false`

> **Strict non-claim & non-mutation boundary.** This handoff package is **strictly additive**. It does **not** certify, qualify, route, register, or waive `sector.hospitality`, does **not** supersede `docs/integration/artifacts/w11-de-2026-12-04/verification-record-hospitality-2026-12-16.json`, and does **not** mutate any frozen Hospitality or Consumer dataset, `verification-state.json`, `verification-gate.json`, `EngineRegistry.ts`, `w11deGate.ts`, `mapping.ts`, or `sector.healthcare` artifact. All 13 protected files were SHA-256-verified before and after this pass (`13/13 OK`).
>
> **2026-12-17 follow-on note (`PA-W11-VER-01` Rev 4 / Manifest Rev 13):** The exact `2026-12-16` snapshot of this directory and `iips-platform/scripts/hospitality-verification-replay.ts` (`sha256=79696dd643ae4546649d9f29538106d595cdea441b3ce9e0796729edaec7f1fb`) is preserved verbatim in commit `d0f87d267fbec0d72cb40d573304655918e64bfd`. In the subsequent PA-directed Class B Gate Rev 4 / Manifest Rev 13 commit (`cc895e26…` / `4e34de0a…`, resolving `SM-01`, `SM-02`, `SM-09`, and `SM-15` while leaving `V-08`–`V-12` `RD-01`–`RD-05` unwaived and `SM-14` `HospitalityScoreEngineV3.ts` untouched), the three `2026-12-16` audit evidence files (`HOSPITALITY-SPEC-METADATA-AND-V08-V12-DISPOSITIONS-2026-12-16.md`, `VERIFICATION-TRANSCRIPT-2026-12-16.txt`, `hospitality-verification-replay-2026-12-16.json`) remain byte-identical historical records of the `d0c9b4ed` baseline; `iips-platform/scripts/hospitality-verification-replay.ts` was updated to track `buildPinManifestCurrentV13`, Acceptance Rev 8, Manifest Rev 13, and the re-pinned `EngineRegistry.ts` blob (`8bdf67b712834f3c17c203546d68d3447ca8fff1`), and `SHA256SUMS.txt` was refreshed accordingly.

---

## Package contents

| File | Purpose | Notes |
| :--- | :--- | :--- |
| [`HOSPITALITY-SPEC-METADATA-AND-V08-V12-DISPOSITIONS-2026-12-16.md`](HOSPITALITY-SPEC-METADATA-AND-V08-V12-DISPOSITIONS-2026-12-16.md) | Formal spec/metadata reconciliation, `V-01`–`V-13` delta matrix, and `V-08`–`V-12` dispositions | Strictly separates **(A)** closed/contract-scope resolutions & Tier A `A1`–`A3` closures, **(B)** spec/metadata/pin-manifest reconciliations (requiring a separate authorized mutation pass), and **(C)** open, unwaived real-data & cohort coverage items |
| [`VERIFICATION-TRANSCRIPT-2026-12-16.txt`](VERIFICATION-TRANSCRIPT-2026-12-16.txt) | Reproducible verbatim verification transcript (`2026-12-16T20:30:34Z`) | Exact commands, two-process determinism checks, `HM-R2` replay, `w11-ev-na-machinery-check.ts`, `w11-de-rev2-check.ts`, W10/W11 gate scripts, `tsc` baseline, `lint:rosters`, 163/163 targeted tests, source PDF/identity/A13 hashes, and 13/13 protected-file SHA-256 check |
| [`hospitality-verification-replay-2026-12-16.json`](hospitality-verification-replay-2026-12-16.json) | Deterministic machine-readable replay output (`93,012` bytes) | Generated from [`../../iips-platform/scripts/hospitality-verification-replay.ts`](../../iips-platform/scripts/hospitality-verification-replay.ts); contains no wall-clock timestamp; byte-identical across two separate Node processes (`f696be8a99…`) |
| [`SHA256SUMS.txt`](SHA256SUMS.txt) | Raw SHA-256 checksums for all artifacts in this package plus the replay script | Verify with `sha256sum -c handoff/hospitality-e06-2026-12-16/SHA256SUMS.txt` from the repository root |

---

## Executive summary

| Dimension | Measured state on `main@d0c9b4ed` | Posture |
| :--- | :--- | :--- |
| Entry criteria (`E-01`–`E-08`) | `8 / 8` `true` (`E-06` frozen dataset `9c8d3610…`, 12 obs, Rev-2 waiver `f3e9c9cc…`; `E-07` `HM-R2` `CLOSED @ 0`) | **Entered** |
| Exit criteria in committed VR (`22ddf9a8`) | `5` `SATISFIED` (`V-02, V-03, V-04, V-06, V-07`), `7` `PARTIAL / BLOCKED` (`V-01, V-05, V-08, V-09, V-11, V-12, V-13`), `1` `INSUFFICIENT_DATA` (`V-10`) | **`NOT VERIFIED`** |
| Tier A mechanical fixes (`A1`–`A3`) | Merged via PR `#842` (`d0c9b4ed`, CI `49894630692` `success`); verified live in this pass | **Closed** |
| Frozen integrity & provenance | `7/7` canonical digests match; `25/25` A13 Rev 12 pins match; `12/12` PDFs match SHA-256 & byte length; `12/12` `observation.json` digests & frozen-dataset rows match; `0` `stateViolations` | **Verified** |
| Two-process determinism (`V-01`) | Byte-identical across 2 separate Node processes (`--determinism-only`: `499351738f…`; full JSON: `f696be8a99…`); `12/12` match sealed outputs and `3.0.0` calibration (`0` diff) | **Transcript archived** (candidate SHA refresh still awaits VR v2) |
| Boundary & defect checks (`V-02, V-03, V-07`) | `72/72` boundary probes (`24` cuts) pass; PA 014 (`ebitdaMargin × 2`) drops `3/12` real records (`90 → 75`, `0` inflated); PA 017 (`roic × 2`) drops `10/12` real records (`0` inflated) | **Verified** |
| `V-08` (ladder conformance) | `66/66` emitted cells inside `[30, 35, 40, 55, 60, 75, 90]` (`0` out-of-ladder; calibration-wide reachability `7/7`), but only **`5/7`** rungs emitted on real data — missing **`30`** (`debtEbitda > 5`, max `3.5339`) and **`35`** (`occupancy < 60`, min `67.2`) | **Open — unwaived** |
| `V-09` (observation audit & coverage) | `6/8` families strictly two-sided; **`HM-010-fee-mix`** single-sided (`7/12`, `3.02%–9.47%`, all `< 15%`, all score `40`); **`HM-008-gop`** `0/12` (Rev-2 waiver covers `E-06` entry only, not `V-09`); plus `eih-fy2025` Note 31 locator delta (`+0.0468 pp` ROIC, band unchanged `75`), IHCL empty `issuerLei` (`2` rows), `3` duplicate `workItem` labels, and `ihcl-fy2025` stale `perimeter.note` | **Open — unwaived** |
| `V-10` (refusal & NIL behaviour) | Synthetic `resolve.ts` machinery verified (`FIELD_ZERO_DENOMINATOR`, `FIELD_NEGATIVE_BASE`, `FIELD_OUT_OF_RANGE`, `FIELD_NIL_NOT_ZERO`, bound `NIL_BY_DISCLOSURE → 0`, `w11-ev-na-machinery-check.ts` 4/4, `executeMixed` `422`), plus real `MISSING` (`28`) & genuine `NOT_APPLICABLE` (`2`). On real data: **`0/12`** `PBT ≤ 0` (ROIC `3.68%–15.63%`) and **`0/12`** structured `NIL_BY_DISCLOSURE` inputs | **Open — unwaived** |
| `V-11` (residual `HM-R2`) | `HM-R2` is `CLOSED @ bound: 0` (structural zero under `PA-W11-VER-02` Option C); verified `0.000` max delta across all `5` models (`3.0.0` & `3.1.0`) and `12/12` real records. Open **spec-text** mismatch: `verification-gate.json` Rev 3 still carries pre-retirement two-path & countersignature wording (requires Gate Rev 4) | **Code closed; spec Rev 4 open** |
| `V-12` (no inflation vs `v1.0.0`) | `v1.0.0` score set equals ratified ladder (`7/7`); `66/66` populated real band cells satisfy `v3 ≤ v1` (`13` lower, `53` equal, `0` inflated); `12/12` real composites match exact-rational `r1h2e`. Raw paired `v1.0.0` composite throws **`12/12`** (missing `gopMargin` `12/12`, `occupancy` `4/12`, `demandQualityMix` retired). Diagnostic note on synthetic golden fixtures: `HP-003` (`+0.5`, Option C `demandQualityMix` retirement) and `HP-008` (`+0.1`, IEEE-754 `weightSum` `73.05 → 73.1` tie-break, `0/12` impact on real records) | **Open — unwaived** |
| W10 GRA / Consumer / Healthcare | W10 `116 REQUIRED` (`67 G / 37 A / 12 R`); `consumer-e06-frozen-dataset.json` unchanged (`c6189de0…`); `sector.healthcare` unchanged (`0` obs, not entered) | **Unchanged** |

---

## Reproducing from scratch

Run from the repository root (`/home/user/iips-review-recovered`) on a clean checkout of `d0c9b4ed`:

```bash
# 1. Two-process determinism & replay JSON verification
(cd iips-platform && npx tsx scripts/hospitality-verification-replay.ts --determinism-only) > /tmp/p1.json
(cd iips-platform && npx tsx scripts/hospitality-verification-replay.ts --determinism-only) > /tmp/p2.json
cmp /tmp/p1.json /tmp/p2.json && sha256sum /tmp/p1.json
(cd iips-platform && npx tsx scripts/hospitality-verification-replay.ts) | sha256sum
sha256sum handoff/hospitality-e06-2026-12-16/hospitality-verification-replay-2026-12-16.json

# 2. Gate & machinery scripts
(cd iips-platform && npx tsx scripts/w11-ev-na-machinery-check.ts)
(cd iips-platform && npx tsx scripts/w11-de-rev2-check.ts)
(cd iips-platform && npx tsx scripts/w10-reconciliation-check.ts)
(cd iips-platform && npx tsx scripts/w11-dc-check.ts)
(cd iips-platform && npx tsx scripts/w11-dd-check.ts)
(cd iips-platform && npx tsx scripts/w11-de-check.ts)

# 3. Package checksums
sha256sum -c handoff/hospitality-e06-2026-12-16/SHA256SUMS.txt
```
