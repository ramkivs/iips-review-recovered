# W11-DD — Consolidated Governance Ratification of the `v3.0.0` Track

**Status: FIVE DECISIONS RATIFIED AND RECORDED — `W-R3`, `W-R6`, `HM-R1`, `CM-R4`, `HC-R3`. Nothing is certified, qualified, registered or released. No `G-3` work is included.**

This document is the single governance record for the `v3.0.0` ratification tranche. It replaces nothing historical: `W11-DC`'s evidence (`a6d3a307…`) and Stage-1 pin proposal (`efac5e83…`) remain on disk and remain the record of what was true before this tranche. Their successor artifacts sit beside them, under a new directory, and the supersession is stated explicitly in §5.

Evidence of record — `docs/integration/artifacts/w11-dd-2026-12-04/`:

| Artifact | Digest (SHA-256) | What it is |
| :--- | :--- | :--- |
| `v3-acceptance-evidence.json` | `41fedd6f678a510c7c3903153c4e2aab51bae95bfea9ef1761a01fda026bf447` | Revision 2: 33 acceptance criteria across 3 engines, the ratification block, the consistency proof |
| `v3-a13-pin-manifest-rev2.json` | `78b83cdb31d3d30116bcf4b3371524811f1f538c8bdedeccf2c768ac692c2807` | `PA-W11-A13-V3-MANIFEST` Revision 2, 9 entries, Stage 2 recorded |
| `ratified-score-ladder.json` | `ff00abf254dcf3aab11b8cfd594c9d73d809e7f5b4ac381fe9f51786917fc8d3` | The ratified ladders and every threshold that produces them, per engine |
| `validation-evidence.json` | `32e79cef9943bdb6cfc170bd3320da7a87d25fa0bc16a3cfcdae6a91c880b656` | The re-derivable measurements: acceptance counts, consistency, manifest shape, postures, identity grid |

Rebuild with `npx tsx scripts/w11-dd-evidence.ts`; enforced by `tests/regression/w11-dc-v3-engine-acceptance.test.ts` and `scripts/w11-dd-check.ts`. All four digests are reproducible from the working tree — none is hand-written.

---

## 1. The authority trail (`W-R6`)

`W11-DC` found the one thing the programme had never written down: **no ruling named who ratifies a score** (`R-06` / `W-R6`, question `Q7`). That gap is now closed, and the closure is the precondition for the other four decisions — a band cannot be "ratified" by nobody.

| Question | Answer of record |
| :--- | :--- |
| **Who ratifies?** | **`Principal / Program Authority (Ramki)`** — the programme's owner of record. Not a committee, not the implementer, not a sector reviewer. |
| **Under what instrument?** | **`PA-W11-SCORE-01`** — a single score-ratification instrument covering all three engines. One instrument, one ratifier, three annexes. |
| **When?** | `2026-12-04`, the date of the owner's work order for this tranche. |
| **What does the ratification attach to?** | To *values*: the `ratifiedScores` ladder and the `thresholdRulings` per metric family, recorded inside each calibration artifact and independently restated in `ratified-score-ladder.json`. |
| **What carries the authority in the repository?** | The owner's written work order recorded in the tracker (`§16.445` and the `W11-DD` work item), plus the `ratification` block in each of the three calibrations. **No signature image, wet signature or cryptographic attestation is held, and none is claimed.** The record is an attributed written instruction plus a deterministic machine-checkable restatement of it. |
| **Does it reach backwards?** | No. `PA-W11-SCORE-01` is effective `2026-12-04` and prospective. It ratifies the scores the engine emits today; it does not bless any earlier figure, any `v1.0.0` output, or any score that has not been produced by the ratified code. |
| **Does it certify?** | **No.** Ratification of a score says "this number is the approved number for this band". Certification says "this engine may be used for a live decision". They are different acts, held by different evidence, and this tranche performs only the first. |

The `ratification ≠ certification` distinction is not rhetorical — it is enforced. `AC-08` (governance posture) refuses any calibration whose `governance.status` is not `PENDING_VERIFICATION`, whose `liveQualificationAllowed` is not `false`, or whose `certified` is not `false`. A ratified score cannot be turned into a certified engine by editing a JSON field; that would fail three tests and the A13 manifest.

---

## 2. The five decisions

| # | Decision | Instrument | Ratification recorded in | Status |
| :--- | :--- | :--- | :--- | :--- |
| 1 | **`W-R3`** — A13 Stage 2: ratify the `v3.0.0` pin manifest | `PA-W11-A13-V3-MANIFEST` **Revision 2** | `v3-a13-pin-manifest-rev2.json`, A13 guard pins | **RATIFIED — STAGE 2 RECORDED** |
| 2 | **`W-R6`** — identify the score ratifier and approve the instrument | `PA-W11-SCORE-01` | §1 above; `ratification` block in all three calibrations | **CLOSED** |
| 3 | **`HM-R1`** — ratify the hospitality score bands | `PA-W11-SCORE-01` (annex A) | `hospitality-calibration-3.0.0.json` | **RATIFIED** |
| 4 | **`CM-R4`** — ratify the consumer score bands, including the `MARGIN_RESILIENCE_INDEX` derivation | `PA-W11-SCORE-01` (annex B) | `consumer-calibration-3.0.0.json` | **RATIFIED** |
| 5 | **`HC-R3`** — declare the healthcare `v3.0.0` calibration | `PA-W11-HC-CAL-01` (on `PA-W11-SCORE-01`) | `healthcare-calibration-3.0.0.json` + `HealthcareCalibrationV3.ts` | **CLOSED — `AC-08` now `PASS`** |

### 2.1 `W-R3` — A13 Stage 2 pin ratification

**Decision.** The nine `A`-added files that constitute the `v3.0.0` track are ratified at their recorded blobs. Stage 1 (proposal, `W11-DC`) proposed seven; Stage 2 ratifies nine, because `HC-R3` added the healthcare calibration JSON and its loader.

**Implementation.** `buildPinManifest()` in `scripts/lib/w11dcEvidence.ts` produces Revision 2 with `stage {stage1Proposed: true, stage2Approved: true}`, `status: 'RATIFIED — STAGE 2 RECORDED'`, nine entries, zero barrels, baseline `5ca181c7` (tree `d428cdd6`). Each entry carries byte count and `sha256`; the acceptance suite re-hashes every file on disk and fails on drift. The A13 regression guard (`tests/regression/np12-n4-screen-producer.test.ts`, 51/51) pins the same nine blobs from the git index under the renamed `A13_W11_A13_V3_MANIFEST_PINS`.

| Path (under `iips-platform/src/sector-engines/`) | Bytes | Blob | Change |
| :--- | ---: | :--- | :--- |
| `hospitality/scoring/HospitalityScoreEngineV3.ts` | 6,803 | `ac117cd4` | blob changed by `W11-DD` (ratification block read) |
| `hospitality/calibration/HospitalityCalibrationV3.ts` | 2,201 | `43c9e35d` | blob changed by `W11-DD` (ratification type) |
| `hospitality/hospitality-calibration-3.0.0.json` | 5,928 | `f7f2a508` | blob changed by `W11-DD` (ratification block) |
| `consumer/scoring/ConsumerScoreEngineV3.ts` | 5,511 | `1808f67c` | blob changed by `W11-DD` (ratification block read) |
| `consumer/calibration/ConsumerCalibrationV3.ts` | 2,104 | `ba1c04e2` | blob changed by `W11-DD` (ratification type) |
| `consumer/consumer-calibration-3.0.0.json` | 5,827 | `58cb7e99` | blob changed by `W11-DD` (ratification block) |
| `healthcare/scoring/HealthcareScoreEngineV3.ts` | 6,374 | `5961f832` | **new at Revision 2** (data-driven rewrite) |
| `healthcare/calibration/HealthcareCalibrationV3.ts` | 3,056 | `8cf45da8` | **new at Revision 2** (loader) |
| `healthcare/healthcare-calibration-3.0.0.json` | 3,327 | `b71f4db8` | **new at Revision 2** (the `HC-R3` artifact) |

Nine files, 41,184 bytes, no `indexV3.ts` barrel.

**Does not do.** Ratifying a pin says "these bytes are the approved bytes". It does not make them better, does not freeze them against future governed change (a future revision is possible and should be expected), and does not convert the pin into a certification gate.

### 2.2 `W-R6` — score-ratifier identification

**Decision.** `PA-W11-SCORE-01`, ratified by `Principal / Program Authority (Ramki)`, is the single instrument under which all three engines' scores are approved. See §1 for the full authority trail and for the two limits (prospective only; ratification is not certification).

**Implementation.** Every calibration now carries a typed `ratification` block (`instrument`, `ratifier`, `ratifiedAt`, `workItem`, `ratifiedScores`, `thresholdRulings`), every loader exposes it as a frozen `readonly` field, and `AC-11` fails an engine whose block is missing, whose instrument differs from `PA-W11-SCORE-01`, whose ratifier differs, or whose `ratifiedScores` is not exactly the set the engine can emit.

**Does not do.** It does not certify, and it does not resolve `W-R1` (the `v3.0.0` verification gate) or `W-R2` (the registry event) — those remain open and are named in §6.

### 2.3 `HM-R1` — hospitality score bands

**Decision.** The hospitality bands are ratified as implemented, at the values `v1.0.0` already used. `HM-011` (`demandQualityMix`) → `15 / 25 / 35`; `HM-012` (`ebitdaMargin`) → `6 / 10 / 15`. Ratified ladder `[30, 35, 40, 55, 60, 75, 90]`.

**Implementation.** `hospitality-calibration-3.0.0.json` carries the `ratification` block; `ratified-score-ladder.json` restates every threshold that produces each rung, and `laddersMatchEmitted: true` proves the ladder is exactly the set the engine can emit for the 8 band families — no rung is unreachable and no emitted score is unratified.

**Does not do.** `HM-R2` (`demandQualityMix` remains a `RED` metric with no governed source) is untouched. Ratifying the band that consumes a missing input does not supply the input.

### 2.4 `CM-R4` — consumer score bands and the new derivation

**Decision.** The consumer bands are ratified as implemented: `CM-005` (`roicSpread`) → `8 / 14 / 22`; `CM-008` (`MARGIN_RESILIENCE_INDEX`) → `0.4 / 0.6 / 0.8`. Ratified ladder `[30, 40, 55, 60, 75, 90]`.

The `CM-008` decision deliberately pairs the band with the derivation: the index is a *derived* metric (margin level blended with margin stability), so ratifying thresholds without ratifying the derivation would ratify a number whose meaning could change underneath it. The derivation is fixed by the `W11-DB` implementation (`627b84f`) and the bands are ratified against it as it stands.

**Implementation.** `consumer-calibration-3.0.0.json` carries the `ratification` block with `ruling: CM-R4`; the ladder artifact proves the six rungs equal the emitted set across 9 band families.

**Does not do.** `CM-R1` (`fcfYield` band family), `CM-R2` (`peRatio` — a P/E below 1.5× scoring 90, a known distortion under review) and `CM-R3` (`brandLoyalty`, `RED` with no governed source) remain open. Ratifying the ladder does not ratify those three as *good*; it ratifies them as *current*, which is a weaker and honest claim.

### 2.5 `HC-R3` — healthcare `v3.0.0` calibration declaration

**Decision.** Healthcare stops being the one engine whose bands live in code. `healthcare-calibration-3.0.0.json` is declared as the `v3.0.0` calibration, and the engine reads it.

**Implementation — this is the decisive change of the tranche.** Before `W11-DD`, `HealthcareScoreEngineV3` inlined its bands, its clinical-quality scores and its pillar weights. An engine whose bands live in code cannot be ratified by a document, because there is no document to ratify — and `AC-08` (governance posture) had nothing to read, which is why healthcare sat at 9/10 with one declared `OPEN`.

Now:

- `healthcare-calibration-3.0.0.json` declares `bandScores` for 4 families, `clinicalQuality {pass: 90, fail: 0}`, the five pillar `weights`, `governance` and `ratification`;
- `HealthcareCalibrationV3.ts` loads, validates and `deepFreeze`s it (the loader throws on a malformed or missing block rather than defaulting);
- `HealthcareScoreEngineV3.ts` reads bands, clinical-quality scores and weights from the calibration, keeps its no-argument constructor defaulting to the loader (so every existing caller compiles unchanged), and refuses to score a family the calibration does not declare instead of silently awarding zero.

The engine is therefore *data-driven but behaviourally frozen*, and that is proven rather than asserted: the pre-`W11-DD` implementation is preserved verbatim in `scripts/lib/w11dcEvidence.ts` as `legacyHealthcareScore()`, and `healthcareIdentityGrid()` compares the two across **24,192 combinations** — 24 values per metric chosen at every threshold ±0.001, across 8 × 7 × 6 level combinations and all three clinical-quality standings (`PASS`, `FAIL`, absent) — including every input-absent case. **Divergences: 0. First divergence: none.**

**Does not do.** `HC-R1` (governed clinical-standing source, tri-state `qualityFail` caller migration) and `HC-R2` (closing-receivables dataset dependence) remain open. The calibration declares the *current* clinical-quality mapping (90/0) — it does not make that mapping authoritative for real issuers.

---

## 3. One authority, three engines — the consistency proof

The requirement was "consistent score-ratification authority and governance records". Consistency is machine-checked, not claimed:

| Property | Result | Proven by |
| :--- | :--- | :--- |
| Instruments across the three calibrations | exactly one — `PA-W11-SCORE-01` | `AC-11` × 3; `consistency.instruments` |
| Ratifiers across the three calibrations | exactly one — `Principal / Program Authority (Ramki)` | `AC-11` × 3; `consistency.ratifiers` |
| Ratification dates | `2026-12-04` on all three | `AC-11` |
| Work item | `W11-DD` on all three | `AC-11` |
| Ratified ladder equals the emitted set | `laddersMatchEmitted: true`, all three | `buildScoreLadder()` |
| Threshold rulings | `HM-R1`, `CM-R4`, `HC-R3` — one per engine, no ruling shared across engines | `consistency.thresholdRulings` |
| Posture | all three `PENDING_VERIFICATION`, `liveQualificationAllowed: false`, `certified: false` | `AC-08` × 3 |

Ratified ladders:

| Engine | Ratified ladder | Band families | Emitted set matches |
| :--- | :--- | ---: | :--- |
| `sector.hospitality` | `[30, 35, 40, 55, 60, 75, 90]` | 8 | ✅ |
| `sector.consumer` | `[30, 40, 55, 60, 75, 90]` | 9 | ✅ |
| `sector.healthcare` | `[35, 40, 60, 70, 75, 90]` | 4 | ✅ |

Each ladder is **identical to the `v1.0.0` value set**, which is the no-inflation evidence `Q7` asked for: ratification adds authority, not points. Total: **21 band families, 17 `NOT_APPLICABLE` paths.**

---

## 4. Acceptance evidence — Revision 2

**33 criteria: 33 `PASS`, 0 `OPEN`, 0 `FAIL`** (3 engines × 11 criteria). The tenth criterion is new — `AC-11` (score ratification) — and the only movement in the existing ten is healthcare's `AC-08`, which flipped from the single declared `OPEN` to `PASS` because `HC-R3` published the artifact it was waiting for.

| ID | Criterion | How it is proven |
| :--- | :--- | :--- |
| `AC-01` | Engine contract | composite and pillars finite and inside `[0, 100]` |
| `AC-02` | Band agreement | thresholds **discovered by bisection on the running engine**, not re-implemented in the test |
| `AC-03` | Reachability | every rung is emitted by some input |
| `AC-04` | Monotonicity | direction of the metric and direction of the score agree at every switch point |
| `AC-05` | Score provenance | the score traces to declared thresholds, not to a constant |
| `AC-06` | `NOT_APPLICABLE` + renormalisation | absent inputs are excluded and remaining weights renormalise to 1 |
| `AC-07` | Determinism / immutability | repeated scoring is byte-identical; the calibration is frozen |
| `AC-08` | Governance posture | `PENDING_VERIFICATION`, `liveQualificationAllowed: false`, `certified: false` |
| `AC-09` | Weight tables | every profile sums to 1 within `1e-9` |
| `AC-10` | Defect closure | the `W11-DA`/`W11-DB` defects still measure closed |
| `AC-11` | **Score ratification** | typed block present, one instrument, one ratifier, ladder equals emitted set |

---

## 5. Supersession

`W11-DC`'s artifacts are **not rewritten** and not deleted. They are frozen as the record of the Stage-1 world, and the frozen digests are asserted by `scripts/w11-dc-check.ts` so an accidental regeneration is caught:

| Superseded | Digest | Superseded by |
| :--- | :--- | :--- |
| `artifacts/w11-dc-2026-12-04/v3-acceptance-evidence.json` | `a6d3a307…` | `artifacts/w11-dd-2026-12-04/v3-acceptance-evidence.json` (`41fedd6f…`) |
| `artifacts/w11-dc-2026-12-04/v3-a13-pin-manifest.json` | `efac5e83…` | `artifacts/w11-dd-2026-12-04/v3-a13-pin-manifest-rev2.json` (`78b83cdb…`) |

Why re-issue rather than amend: the Stage-1 manifest pinned seven blobs that `W11-DD` themselves changed. A manifest whose pins no longer match the tree is worse than useless — it is a false statement of record. Re-issuing at Revision 2 keeps both statements honest and dated. The `W11-DC` decision documents (`Q1`–`Q9` reconciliation, certification readiness, pin proposal) remain as written; their conclusions are superseded in §2.1 and §4 of this document, not edited in place.

---

## 6. What is still open

Ratification closed three requirements and one gap. It did not move the programme's readiness verdict, and it is important that the record says so plainly.

| Requirement | State | What it needs |
| :--- | :--- | :--- |
| `W-R1` | **OPEN** | A `v3.0.0` verification gate (`PA-W11-VER-01`) with pass/fail criteria separate from acceptance evidence |
| `W-R2` | **OPEN** | The registry event: `EngineRegistryEntryV3` + `CERTIFIED_ENGINES_V3`, which `EngineRegistry.ts` calls "a governance event, never a coding shortcut" |
| `W-R4` | **OPEN** | Real-issuer qualification — `operatingMetricRecords: 0`. No acceptance criterion can substitute for one real observation |
| `W-R5` | **OPEN** | Opt-in routing with no silent `v3 → v1` fallback |
| `HM-R2` | **OPEN** | Governed source for `demandQualityMix` (`RED`) |
| `CM-R1` | **OPEN** | `fcfYield` band family (signed negative yield preserved as-is) |
| `CM-R2` | **OPEN** | `peRatio` band family; the P/E < 1.5× → 90 distortion is ratified-as-current, not fixed |
| `CM-R3` | **OPEN** | `brandLoyalty` (`RED`) |
| `HC-R1` | **OPEN** | Governed clinical-standing source + tri-state `qualityFail` caller migration |
| `HC-R2` | **OPEN** | Closing-receivables dataset dependence |

**The gate that would answer these questions now exists** — `PA-W11-VER-01` (`docs/integration/PA-W11-VER-01-V3-VERIFICATION-GATE-2026-12-04.md`, authoring work item `W11-DE`, tracker `§16.446`). It is published and **not entered**: `4 / 8` entry criteria satisfied on each engine.

**Readiness verdict, unchanged: all three engines are NOT READY FOR CERTIFICATION.** Ratification removed the "who approved these numbers" objection and the "where is healthcare's calibration" objection. It did not touch the gate, the registry, or the absence of a single real-issuer observation — and those are the ones that matter for a live decision.

---

## 7. Validation evidence

Every figure below was produced by running the command in the second column; none is transcribed from an earlier document.

| Check | Command | Result |
| :--- | :--- | :--- |
| Type safety | `npm run typecheck` | clean |
| Full suite | `npm test` | **729 / 729** |
| IID suite | `npm run test:iid` | **1850 / 1850** |
| Acceptance suite | `npx tsx --test tests/regression/w11-dc-v3-engine-acceptance.test.ts` | **45 / 45** |
| A13 guard | `npx tsx --test tests/regression/np12-n4-screen-producer.test.ts` | **51 / 51** |
| Batch 5 implementation | `npx tsx --test tests/investment/w11-db-batch5-implementation.test.ts` | **33 / 33** |
| Evidence freshness | `npx tsx scripts/w11-dd-evidence.ts` | 4 artifacts, **33 PASS / 0 OPEN / 0 FAIL**, digests reproduce |
| Acceptance/governance checker | `npx tsx scripts/w11-dd-check.ts` | **PASS** |
| W11-C snapshot checker | `npx tsx scripts/w11-dc-check.ts` | **PASS** (frozen digests hold) |
| Reconciliation | `npx tsx scripts/w10-reconciliation-check.ts` | **PASS** — 116 / 95 / 21, 58 G / 37 A / 21 R |
| Batch 5 matrix | `npx tsx scripts/w11-da-b5-check.ts` | **PASS** (122) |
| Roster lint | `npm run lint:rosters` | **PASS** |
| Whitespace | `git diff --check` | clean |

Known and unchanged: CI run `47672051912` fails only on the **pre-existing** six EOF blank lines (`PA-B4-QUAL-01: NOT PASSED (Option Q-1)`). That condition is neither fixed nor waived here, as instructed.

---

## 8. What did not change

- **Posture:** `PENDING_VERIFICATION`, `liveQualificationAllowed: false`, `certified: false` on all three calibrations. No `CERTIFIED_ENGINES_V3`, no `EngineRegistryEntryV3`; `EngineRegistry.ts` contains no `V3`.
- **Reconciliation:** `116` REQUIRED · **`95` authorised** · **`21` blocked** (`9 UNMAPPED + 12 CONFLICT`) · **`58 G / 37 A / 21 R`**.
- **Pins and posture counts:** `70 / 70` Stage-2 pins; `8 / 8` `PENDING_VERIFICATION` with `liveQualificationAllowed: false`.
- **Schema and reservations:** `CURRENT_DATASET_SCHEMA = V5`; `PA-PH-A-12` and `PA-PH-A-13..15` untouched (`RESERVED`).
- **`v1.0.0`:** every `v1.0.0` engine, calibration and mapping is byte-identical to `5ca181c7`.
- **Boundaries:** no `G-3`, no Telecom, no Energy, no Materials archetype work, no `MM-002`/`MM-004`/`MM-007`/`MM-008` change, no certification, no live qualification, no release, no mapping edit, no numeric score inflation.

---

## 9. Standing instruction

PR **#699** remains **OPEN** and **unmerged**. This tranche adds decisions, manifests and evidence to that pull request; it does not merge, close, certify, qualify or release anything.
