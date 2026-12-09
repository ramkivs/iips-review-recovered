# W11-DC — Certification Readiness of the Three `v3.0.0` Engines

**Status: EVIDENCE COMPLETE, CERTIFICATION NOT READY. Nothing here is certified, registered, qualified or released.**

**Revision note (2026-12-07): this document is Revision 1, written before `W11-DD` and `W11-DE`. §8 records the later state and governs where the two disagree. The body of §1–§7 is preserved as written, because a readiness report that is quietly edited to match what was subsequently achieved is not evidence of what was missing.** Read §8 first for current status; read §2–§6 for the reasoning that produced the requirements.

This report answers one question per engine: *what exactly is missing between "implemented and tested" and "certified"*. The answer is deliberately a list of named requirements with named owners, not a percentage.

Evidence of record at Revision 1: `docs/integration/artifacts/w11-dc-2026-12-04/v3-acceptance-evidence.json` (digest `a6d3a307…`), produced by `iips-platform/scripts/w11-dc-evidence.ts` and enforced by `iips-platform/tests/regression/w11-dc-v3-engine-acceptance.test.ts`. **Superseded by Revision 2 under `W11-DD` — see §8.**

---

## 1. What "ready" would have to mean

The programme has four layers and the `v3.0.0` track is at the third:

| Layer | `v3.0.0` state | Evidence |
| :--- | :--- | :--- |
| **Approved** | Yes — eight recommendations, `Q1`–`Q9`, implementation grant, `2026-12-04` | Report + tracker `§16.443` |
| **Implemented** | Yes — 3 engines, 2 calibrations, 3 derivations, 2 `V6` metrics | `627b84f` |
| **Tested** | Yes — 30 acceptance criteria, 34 tests, 21 band families, 17 NA paths | This evidence |
| **Accepted / certified** | **No** — no gate, no registry entry, no real-issuer value | `CERTIFIED_ENGINES*` untouched; `operatingMetricRecords: 0` |

A `CERTIFIED` transition is a governance event, not a status flag: `EngineRegistry.ts` states that adding an engine requires "a new freeze manifest and certification — it is a governance event, never a coding shortcut". That rule is why this tranche stops where it does.

---

## 2. Readiness summary

> **Superseded by §8.2.** This table is the *Revision 1* state, taken before `W11-DD` added `AC-11`, ratified `W-R3`/`W-R6`/`HM-R1`/`CM-R4` and closed `HC-R3`. Current state is **33 criteria, 33 `PASS`, 0 `OPEN`, 0 `FAIL`** on all three engines. It is left unaltered so the before/after is legible.

| Engine | Acceptance criteria | Band families | NA paths | Weight tables | Readiness verdict |
| :--- | :--- | ---: | ---: | :--- | :--- |
| `sector.hospitality` — `HospitalityScoreEngineV3` | **10 / 10 PASS** | 8 | 6 | 5 business models, all sum to 1 | **EVIDENCE COMPLETE — NOT READY FOR CERTIFICATION** |
| `sector.consumer` — `ConsumerScoreEngineV3` | **10 / 10 PASS** | 9 | 6 | 6 segments, all sum to 1 | **EVIDENCE COMPLETE — NOT READY FOR CERTIFICATION** |
| `sector.healthcare` — `HealthcareScoreEngineV3` | **9 / 10 PASS, 1 OPEN** | 4 | 5 | 1 table, sums to 1 | **EVIDENCE INCOMPLETE (HC-R3) — NOT READY** |

Total: **30 criteria** (29 `PASS`, 1 declared `OPEN`, 0 `FAIL`) — *Revision 1 count; the checker `w11-dc-check.ts` asserts this figure is still stated, and §8.2 records the supersession to 33.* The single `OPEN` was not a failure being hidden: it was the absence of an artifact, and it is pinned by a test that fails if someone marks it `PASS` without publishing one. `HC-R3` closed on those terms — the artifact was published, not the criterion reinterpreted.

### 2.1 What the ten criteria measure

> Revision 1 listed ten. `W11-DD` added `AC-11`; the eleven now in force are listed in §8.2. `AC-01`–`AC-10` below are unchanged.

| ID | Criterion | How it is proven |
| :--- | :--- | :--- |
| `AC-01` | Engine contract | composite and pillars finite, inside `[0,100]` |
| `AC-02` | Band agreement | thresholds **discovered by bisection** on the running engine equal the calibration's declared thresholds (tolerance `1e-3`) |
| `AC-03` | Band reachability | distinct pillar values per family equal the number of declared bands — no dead band |
| `AC-04` | Monotonicity | 600-point sweep, direction declared per family (leverage and receivable days are `LOWER_BETTER`) |
| `AC-05` | Score provenance | every emitted value belongs to the frozen `v1.0.0` ladder; the `v3.0.0` value sets are byte-identical to `v1.0.0` |
| `AC-06` | `NOT_APPLICABLE` + renormalisation | each pillar-removal path drops the pillar and the composite recomputes from the returned pillars against the declared weights |
| `AC-07` | Determinism / immutability | repeated scoring is identical; calibrations are deep-frozen and a mutation attempt has no effect |
| `AC-08` | Governance posture | `PENDING_VERIFICATION`, `liveQualificationAllowed: false`, `certified: false` — **declared in an artifact** |
| `AC-09` | Weight tables | every business model / segment sums to 1 within `1e-9` |
| `AC-10` | Defect closure | the specific `v1.0.0` defect is re-measured as absent |

### 2.2 The measured corrections

| Input | `v1.0.0` | `v3.0.0` | Direction |
| :--- | :--- | :--- | :--- |
| hospitality `ebitdaMargin` (20 %) | profitability **81** | **69** | down |
| hospitality `roic` (9 %) | capitalRisk **79.5** | **70.5** | down |
| consumer `roic` (12 % vs 45 %) | **79.5 / 79.5** — indistinguishable | **70.5 / 79.5** | separated, 12 % down |
| healthcare `HC-012` (absent, `HC-007` = 60 days) | revenue-quality **70** (days substituted) | **`NOT_APPLICABLE`** | refusal, not a score |
| healthcare all-inputs-missing | composite from neutral defaults | composite `0` with every pillar `NOT_APPLICABLE` | refusal, not a score |

Not one correction raises a score. That is the concrete meaning of "no band-score inflation": three of the four changes lower a published number, and the fourth replaces a substituted number with a refusal.

---

## 3. Requirements common to all three engines

> **Superseded by §8.3 for `W-R3` and `W-R6`** (both ratified under `W11-DD`) and **by §8.4 for `W-R1`** (gate authored under `W11-DE`, not entered). `W-R2`, `W-R4` and `W-R5` are unchanged and remain OPEN. The rows are left as written.

| ID | Requirement | Why it blocks certification | Owner action |
| :--- | :--- | :--- | :--- |
| `W-R1` | **A verification gate for `v3.0.0`** — proposed identifier `PA-W11-VER-01`, criteria = the ten `AC` per engine plus explicit PA sign-off (the Batch 4 `PA-B4-VER-01` precedent) | No gate currently covers `v3.0.0`; `PA-B4-VER-01` is `PASS` for Batch 4 `v2.0.0` only and cannot be stretched | Approve the gate and its criteria |
| `W-R2` | **A registry event** — `EngineRegistryEntryV3`, a `CERTIFIED_ENGINES_V3` list and `getEngineEntryByVersion('3.0.0')` | Today no engine version above `2.0.0` exists in `EngineRegistry.ts`, so no routing, listing or provenance lookup can name a `v3.0.0` engine | Authorise the registry change as a governance event with its own manifest |
| `W-R3` | **A13 ratification** — `PA-W11-A13-V3-MANIFEST` Revision 1, Stage-2 `approvedBlob` for all seven paths | The seven additions are currently permitted by a test-local allowance; a ratified manifest is what makes them a controlled surface | Sign the pin proposal (see `W11-DC-V3-A13-PIN-PROPOSAL-2026-12-04.md`) |
| `W-R4` | **Real-issuer qualification** — `CR-7` / `W05` | `operatingMetricRecords: 0`; no admitted issuer dataset has produced a resolved value for any of the eight inputs. Every path in this evidence is synthetic | Admit an issuer dataset, or record that certification precedes qualification |
| `W-R5` | **Opt-in routing with no fallback** — declared mixed-version routing for verification only, zero `v3 → v1` retry (the Batch 4 amended `5a` precedent) | Without a declared routing rule a `v3.0.0` engine cannot be exercised in the platform without ambiguous version dispatch | Approve the routing rule alongside `W-R1` |
| `W-R6` | **Score ratification (`Q7`)** | The ladder is applied and proven unchanged, but no ruling names who ratifies scores — the calibrations say so in `bandScoreBasis` | One ruling: ratify the existing 30/35/40/55/60/75/90 and 30/40/55/60/75/90 ladders for `v3.0.0`, or name the ratifier |

---

## 4. `sector.hospitality` — `HospitalityScoreEngineV3`

> **`HM-R1` CLOSED under `W11-DD`** (`HM-011` `15/25/35`, `HM-012` `6/10/15` ratified). **`HM-R2` remains OPEN** — ratifying a band does not supply the missing input. `HM-R3` was already `CLOSED (no action)`.

**Evidence:** 10/10 `PASS` — *Revision 1; 11/11 after `AC-11`.* 8 band families, all thresholds discovered and agreeing; `HM-011-ebitda-margin` and `HM-012-roic` both present with `15/25/35` and `6/10/15`; 6 NA paths; 5 business-model weight tables sum to 1.

| ID | Requirement | Status |
| :--- | :--- | :--- |
| `HM-R1` | Ratify the two new band families (`HM-011`, `HM-012`) under `W-R6` — the thresholds are new structure even though the *scores* are not new values | OPEN |
| `HM-R2` | The `demandQualityMix` row is **still RED**: no approved method, and it is 0.3 of the demand/RevPAR pillar. The engine renormalises around it, which is correct behaviour but not a qualification of that pillar | OPEN — `G-3` queue |
| `HM-R3` | `HM-003-leverage` keeps its pre-existing `55` band value; that value is in the `v1.0.0` ladder, so it is provenance-clean and needs no action — recorded so a reviewer does not mistake it for a `v3.0.0` innovation | CLOSED (no action) |

## 5. `sector.consumer` — `ConsumerScoreEngineV3`

> **`CM-R4` CLOSED under `W11-DD`** (`CM-005` `8/14/22`, `CM-008` `0.4/0.6/0.8`, ratified with the `MARGIN_RESILIENCE_INDEX` derivation they consume). **`CM-R1`, `CM-R2`, `CM-R3` remain OPEN** — a band ratification does not adjudicate a scope ruling or a missing input.

**Evidence:** 10/10 `PASS` — *Revision 1; 11/11 after `AC-11`.* 9 band families; `CM-005-roic` present with `8/14/22`; 6 NA paths; 6 segment weight tables sum to 1; the 12 % / 45 % collapse is measurably gone.

| ID | Requirement | Status |
| :--- | :--- | :--- |
| `CM-R1` | `fcfYield` is banded with `CM-002-revenue-growth` — a yield read through a growth table. Out of `W11-DB` scope (`PA 032` / `A-03`), still RED. Certification of the engine as a whole needs either a scope ruling that excludes the field or a `G-3` fix | OPEN — scope ruling |
| `CM-R2` | `peRatio` is banded with `CM-003-leverage`, so a P/E below `1.5×` scores **90**. Same treatment as `CM-R1` (`A-05`). This is the most visible wrong-direction reading left in any `v3.0.0` engine | OPEN — scope ruling |
| `CM-R3` | `brandLoyalty` remains RED (0.3 of the quality pillar) | OPEN — `G-3` queue |
| `CM-R4` | `CM-008-margin-resilience` keeps its `0.4 / 0.6 / 0.8` thresholds while its **input definition** is new (`MARGIN_RESILIENCE_INDEX`). The pair must be ratified together, or the bands will be read as approved for a derivation that never existed | OPEN — `W-R6` annex |

`CM-R1` and `CM-R2` are the reason consumer readiness is materially further away than hospitality readiness, even though both score 10/10 on the criteria: the criteria prove the `v3.0.0` *changes* are correct, not that the engine has no inherited defects.

## 6. `sector.healthcare` — `HealthcareScoreEngineV3`

> **`HC-R3` CLOSED under `W11-DD`.** `healthcare-calibration-3.0.0.json` was published, `HealthcareScoreEngineV3` became data-driven, and the inlined implementation was retained as a reference and compared over **24,192 boundary combinations with 0 divergences**. `AC-08` moved `OPEN` → `PASS` on the artifact, not on a reinterpretation. **`HC-R1` and `HC-R2` remain OPEN** and are unchanged by it.

**Evidence:** 9/10 `PASS`, **1 `OPEN` (`AC-08`)** — *Revision 1; 11/11 after `AC-11` and the `HC-R3` artifact.* 4 band families discovered against the frozen constants; 5 NA paths; single-read `HC-007` proven; ungoverned clinical standing proven to be a refusal rather than an implied pass.

| ID | Requirement | Status |
| :--- | :--- | :--- |
| `HC-R1` | **Governed clinical-standing source and caller migration.** `v1.0.0` takes `qualityFail: boolean`; `v3.0.0` takes `'PASS' \| 'FAIL' \| null`. A caller that keeps passing `false` for "unknown" would silently convert an unknown into a pass — the exact defect `PA 009` removed. The platform needs one governed source for the standing before the engine can be routed | OPEN |
| `HC-R2` | The efficiency pillar depends on a **closing** receivables balance and revenue (`RECEIVABLE_DAYS`, policy gate `CLOSING_BALANCE_DENOMINATOR`); a dataset without closing receivables refuses. This is by design, but it narrows which admitted datasets can qualify the engine | OPEN — accepted, needs a dataset check at qualification |
| `HC-R3` | **No `healthcare-calibration-3.0.0.json`.** The bands are the frozen `v1.0.0` constants inlined in the engine, so no artifact declares `PENDING_VERIFICATION` / `liveQualificationAllowed: false` / `certified: false`. Either publish an additive calibration (a new A13 addition, out of this tranche) or ratify the inlining explicitly | **OPEN — the one criterion that is not `PASS`** |

`HC-R3` is stated plainly because it is the kind of gap that is easy to close by accident: the engine *behaves* correctly, the tests *pass*, and the only thing missing is the declaration. A calibration artifact is also the only place a future reviewer would look for the postmortem of the `HC-007` double read.

---

## 7. The shortest path to a certification review

> **Steps 1–3 closed under `W11-DD`; step 5 half-closed under `W11-DE` (gate authored, `NOT ENTERED`).** Step 4 (`CM-R1`/`CM-R2`) and steps 6–7 (`W-R2`, `W-R4`) are unchanged. Current per-step status is in §8.5.

| Step | Requirement closed | Prerequisite |
| :---: | :--- | :--- |
| 1 | `W-R3` — ratify `PA-W11-A13-V3-MANIFEST` Rev 1 | Owner signature on the pin proposal |
| 2 | `W-R6` / `HM-R1` / `CM-R4` — one score-ratification ruling with an annex | Step 1 |
| 3 | `HC-R3` — publish `healthcare-calibration-3.0.0.json` or ratify inlining | Step 2 (it must carry the same ratified ladder) |
| 4 | `CM-R1` / `CM-R2` — scope ruling or `G-3` fix for the two consumer rows | Independent of steps 1–3 |
| 5 | `W-R1` / `W-R5` — approve the `v3.0.0` verification gate and routing rule | Steps 1–3 |
| 6 | `W-R2` — the registry event | Steps 1–5 |
| 7 | `W-R4` — qualification evidence | An admitted issuer dataset |

Steps 1–3 are documentation and rulings; step 4 is the only one that is engineering. Steps 5–6 are the governance events that make any of it reachable from the platform. Step 7 is the one step no amount of code can substitute for.

**Recommendation:** steps 1–3 in one tranche (`W11-DD`), because they share one ruling; step 4 is already correctly queued as `G-3` work. Certifying before step 7 is legitimate only if the owner records that certification precedes qualification — otherwise `CR-7` is doing its job and the eight AMBER rows stay AMBER, which is what they are.

---

## 8. Revision 2 — state after `W11-DD` and `W11-DE`

**Added 2026-12-07. Where this section and §1–§7 disagree, this section governs; §1–§7 is preserved as the Revision 1 record of what was missing.** Every figure below was re-read from the artifacts named, not carried forward from a tracker entry.

### 8.1 What changed after Revision 1

| Requirement | Revision 1 | Now | Instrument |
| :--- | :--- | :--- | :--- |
| `W-R3` A13 manifest | `Revision 1`, `stage2Approved: false` | **`Revision 2`, `RATIFIED — STAGE 2 RECORDED`**, digest `78b83cdb31d3d30116bcf4b3371524811f1f538c8bdedeccf2c768ac692c2807`, 9 `A`-only files, 41,184 B, 0 barrels | `W11-DD` |
| `W-R6` score ratifier | unnamed (`Q7` partly reconciled) | **`Principal / Program Authority (Ramki)`**, instrument `PA-W11-SCORE-01`, effective `2026-12-04` | `W11-DD` |
| `HM-R1` hospitality bands | OPEN | **CLOSED** — `HM-011` `15/25/35`, `HM-012` `6/10/15` | `W11-DD` |
| `CM-R4` consumer bands | OPEN | **CLOSED** — `CM-005` `8/14/22`, `CM-008` `0.4/0.6/0.8` with `MARGIN_RESILIENCE_INDEX` | `W11-DD` |
| `HC-R3` healthcare calibration | **the one criterion not `PASS`** | **CLOSED** — `healthcare-calibration-3.0.0.json` published, engine data-driven, 24,192 boundary combinations, 0 divergences | `W11-DD` |
| `W-R1` verification gate | not authored | **AUTHORED — `PA-W11-VER-01` Rev 1 published; gate `NOT ENTERED`** | `W11-DE` |

### 8.2 Acceptance criteria now in force — 33 criteria, 33 `PASS`, 0 `OPEN`, 0 `FAIL`

Evidence: `docs/integration/artifacts/w11-dd-2026-12-04/v3-acceptance-evidence.json`, digest **`41fedd6f678a510c7c3903153c4e2aab51bae95bfea9ef1761a01fda026bf447`**, Revision 2, 3 engines × 11 criteria. Re-verified this revision by `w11-dd-check` (**111 checks, PASS**) and `tests/regression/w11-dc-v3-engine-acceptance.test.ts` (**45 / 45**), not by trusting the recorded count.

`AC-11` is new: **"Score-ratification authority (one instrument, ladder exactly as ratified)"** — the engine must cite the same instrument and ratifier as its siblings, and its ratified ladder must equal the set it can emit. It exists because `Q7` proved the *substance* (the `v3.0.0` value sets are byte-identical to `v1.0.0`, so no score was inflated) while leaving *authority* unnamed. `AC-01`–`AC-10` are unchanged from §2.1.

| Engine | Criteria | Revision 1 | Now |
| :--- | ---: | :--- | :--- |
| `sector.hospitality` | 11 | 10/10 `PASS` | **11/11 `PASS`** |
| `sector.consumer` | 11 | 10/10 `PASS` | **11/11 `PASS`** |
| `sector.healthcare` | 11 | 9/10 `PASS` + 1 `OPEN` | **11/11 `PASS`** |
| **Total** | **33** | 29 `PASS`, 1 `OPEN` | **33 `PASS`, 0 `OPEN`, 0 `FAIL`** |

**33/33 `PASS` is a statement about conformance to a calibration the implementer also wrote.** It is not verification, not certification, and not qualification. That distinction is the entire reason §8.4 exists.

### 8.3 Requirements still open — unchanged by any ratification

| ID | State | What would close it |
| :--- | :--- | :--- |
| `W-R2` | **OPEN** | Registry event: `EngineRegistryEntryV3`, `CERTIFIED_ENGINES_V3`, `getEngineEntryByVersion('3.0.0')`. No engine above `2.0.0` exists in `EngineRegistry.ts`. |
| `W-R4` | **OPEN** | Real-issuer qualification. `operatingMetricRecords: 0` on the installed dataset; `W11-DF`, `W11-DG`, `W11-DH`, `W11-DI` all returned **0 admissible** observations. |
| `W-R5` | **OPEN** | Opt-in routing with **no `v3 → v1` fallback**. |
| `HM-R2` | **OPEN** | `demandQualityMix` row still RED — no approved method, 0.3 of the demand/RevPAR pillar. |
| `CM-R1` | **OPEN** | `fcfYield` scope ruling (banded with `CM-002-revenue-growth`) or a `G-3` fix. |
| `CM-R2` | **OPEN** | `peRatio` scope ruling — P/E below `1.5×` scores **90**; "cheap because broken" scores best. |
| `CM-R3` | **OPEN** | `brandLoyalty` remains RED (0.3 of the quality pillar). |
| `HC-R1` | **OPEN** | Governed clinical-standing source and tri-state caller. The v3 engine already accepts `'PASS'｜'FAIL'｜null`; what is missing is a v3 caller (none exists) and a governed source. **Not implemented in this revision — see §8.6.** |
| `HC-R2` | **OPEN** | Closing receivables required by `RECEIVABLE_DAYS`; needs a dataset check at qualification. |

### 8.4 `PA-W11-VER-01` is authored but NOT ENTERED — 4 of 8 entry criteria

Re-derived this revision by `scripts/w11-de-gate.ts`; enforced by `scripts/w11-de-check.ts` (**94 checks, PASS**).

| Entry criterion | State |
| :--- | :--- |
| `E-01` acceptance evidence reproduces at digest | **SATISFIED** — `41fedd6f…`, 33/33, 0 OPEN, 0 FAIL |
| `E-02` A13 manifest reproduces at digest | **SATISFIED** — `78b83cdb…`, 9 entries, 0 barrels |
| `E-03` `PA-W11-SCORE-01` recorded, ladder equals emitted set | **SATISFIED** |
| `E-08` gate document, spec and template published | **SATISFIED** |
| `E-04` candidate frozen by the verifier (SHA + four digests, signed `R-VERIFY`) | **NOT SATISFIED** — `candidate.frozen: false`, no verifier |
| `E-05` all four roles filled, independence attested | **NOT SATISFIED** — 1 of 4 slots holding, 0 attested |
| `E-06` `W-R4` observation floor met | **NOT SATISFIED** — floor is hospitality 12 / consumer 12 / healthcare 8 issuers over 2 fiscal years with every band family exercised both sides; **actual: 0 / 0 / 0** |
| `E-07` every residual requirement has a signed disposition | **NOT SATISFIED** — 0 of 6 signed |

Outcome: **`NOT PASSED — GATE NOT ENTERED`**; engines entered **0 of 3**; verified **0**; registry-eligible **0**; routable **0**.

> **Amendment — `W11-DM`, 2026-12-08 (supersedes the `E-04`/`E-05`/`E-07` rows above).**
> This table records the posture as it stood at `W11-DC` and is preserved unedited as history. Three of the
> four "NOT SATISFIED" rows were organisational and have since been retired by the application-scope
> ruling (`docs/integration/W11-DM-APPLICATION-SCOPE-DECISION-2026-12-08.md`):
>
> | Criterion | Now | Why |
> | :--- | :--- | :--- |
> | `E-04` candidate frozen by the verifier | **SATISFIED** (redefined) | The candidate is `ec76ff6` and its four artifact digests reproduce. The verifier's signature is retired: in a single-user application it attested nothing. |
> | `E-05` all four roles filled and independent | **SATISFIED** (replaced) | Replaced by *the version union resolves safely and fails loudly*, which probes the live registry (29 resolutions, unknown versions throw). The role-occupancy test was unsatisfiable and never caught a defect. |
> | `E-07` every residual has a signed disposition | **SATISFIED** (redefined) | Six of six residuals carry computed, reproducible bounds. The countersignature is retired; the bound is retained and strengthened. |
>
>  Current posture: **7 of 8** entry criteria per engine. **`E-06` remains NOT SATISFIED and is unchanged
>  by the ruling** — 0 of 12 / 12 / 8 real-issuer observations. The gate is still `NOT PASSED` and
>  still `NOT ENTERED`, now for a purely evidentiary reason.

### 8.5 Seven-step path, current position

| Step | Requirement | Status |
| :---: | :--- | :--- |
| 1 | `W-R3` — ratify `PA-W11-A13-V3-MANIFEST` | **CLOSED** (`W11-DD`, Rev 2) |
| 2 | `W-R6` / `HM-R1` / `CM-R4` | **CLOSED** (`W11-DD`) |
| 3 | `HC-R3` — healthcare calibration | **CLOSED** (`W11-DD`) |
| 4 | `CM-R1` / `CM-R2` — consumer scope rulings | **OPEN** |
| 5 | `W-R1` / `W-R5` | **HALF** — `W-R1` authored but `NOT ENTERED`; `W-R5` OPEN |
| 6 | `W-R2` — registry event | **OPEN** |
| 7 | `W-R4` — qualification evidence | **OPEN** — `operatingMetricRecords: 0` |

### 8.6 `HC-R1` — why it is recorded open rather than implemented

`HC-R1` has a code dimension, so it was examined for closure rather than deferred. Two findings, both recorded rather than acted on:

1. **The v3 engine already refuses correctly.** `HealthcareScoreEngineV3.score(metrics, quality: ClinicalQualityStanding)` accepts `'PASS' | 'FAIL' | null`, and `null` means the flag is not governed and the pillar is dropped with renormalisation. The `PA 009` defect — unknown silently becoming a pass — is therefore **already removed inside the engine**. Independent measurement in §2.2 and `W11-DD` confirms the refusal path.
2. **What remains is a caller requirement, and both files it would touch are protected.** Measured, not assumed: **`HealthcareScoreEngineV3` has no platform caller at all.** The only wired caller is `HealthcareEngine.ts` (`v1.0.0`), which runs `input.qualityFlag === 'FAIL'` and therefore maps "not `FAIL`" — including an absent flag — to `false`. So `HC-R1` is not "migrate one call site"; it is "wire a `v3.0.0` caller and give it a governed standing". Both available edit paths are blocked:
   - `HealthcareScoreEngineV3.ts` (6,374 B) is one of the nine blobs pinned by `PA-W11-A13-V3-MANIFEST` Revision 2 (`78b83cdb…`) and by `A13_W11_A13_V3_MANIFEST_PINS` (**51 / 51**). Any edit moves the manifest digest and requires a **Revision 3** manifest and a fresh Stage-2 ratification.
   - `HealthcareEngine.ts` is **byte-identical to the protected baseline `5ca181c7`**, which every `v3.0.0` tranche is required to preserve. Migrating it in place would break that invariant for a `v1.0.0` file.

   Wiring a new `v3.0.0` healthcare caller is registry-and-routing work (`W-R2`/`W-R5`), not readiness work, and it is frozen behind a `Revision 3` manifest either way.

A governed clinical-standing **source** cannot be authored from repository evidence — no primary issuer record here supplies a clinical/regulatory standing, and inventing one would violate the no-fabrication rule. `W11-DF`/`W11-DG`/`W11-DH`/`W11-DI` returned 0 admissible observations for exactly this reason.

**Disposition: `HC-R1` stays OPEN. It is discharged by `W-R4` qualification data plus a Revision 3 manifest — not by a code edit made under certification-readiness scope.** Implementing it now would (a) invalidate the ratified `W-R3` evidence that `E-02` depends on, and (b) manufacture a data source that does not exist.

### 8.7 Verdict — unchanged

| Engine | Certified | Gate | Real-issuer observations | Verdict |
| :--- | :--- | :--- | ---: | :--- |
| `sector.hospitality` | `false` | `NOT ENTERED` | 0 (floor 12) | **NOT READY FOR CERTIFICATION** |
| `sector.consumer` | `false` | `NOT ENTERED` | 0 (floor 12) | **NOT READY FOR CERTIFICATION** |
| `sector.healthcare` | `false` | `NOT ENTERED` | 0 (floor 8) | **NOT READY FOR CERTIFICATION** |

`certified: false` on all three calibrations · no `EngineRegistryEntryV3` · no `CERTIFIED_ENGINES_V3` · `PA-B4-QUAL-01: NOT PASSED` · gate `NOT PASSED — GATE NOT ENTERED` · `CURRENT_DATASET_SCHEMA = V5` · 70/70 Stage-2 pins · PR **#699** OPEN and unmerged.

**The distance to certification is not acceptance criteria — those are 33/33. It is a verifier, a frozen candidate, 32 real-issuer observations across three engines, six signed residual dispositions, a registry event and a routing rule.** None of those is code that this repository can write for itself.

### 8.8 `W-R5` — opt-in routing: verified state, and the one real defect

`W-R5` was examined for implementable scope. **It was not closed, and deliberately so**; one genuine defect was found and is recorded here rather than fixed, because fixing it is `W-R2` work and is blocked by the ratified A13 surface.

**What already satisfies `W-R5`'s requirement.** The Batch 4 precedent (`Amended Choice 5a`, `C-REG-V2-SCOPE`) is implemented and enforced:

- `MixedVersionMode = 'V1_ONLY' | 'BATCH4_V2_MIXED'`, with `V1_ONLY` the default. Mixed-version dispatch is **opt-in only**.
- `adapter.executeMixed()` **throws** `ApiValidationError(422, 'live-qualification-blocked: …')` unless `executionScope === 'TEST_HARNESS_VERIFICATION'`. Verification-only scope is enforced by refusal, not convention.
- The `BATCH4_V2_MIXED` pairing is **declared**, not inferred: the eight Batch 4 profiles resolve to `2.0.0`, and the five unchanged non-Batch-4 profiles — including `Consumer`, `Healthcare` and `Hospitality` — resolve to `1.0.0`. For those five, `v1.0.0` is the *declared target*, not a fallback.
- `tests/integration/batch4-v2-engines-and-na-guard.test.ts` asserts the pairing, the `LIVE_QUALIFICATION` refusal, and the ban on `v2 → v1` retry.

So the *prohibition* `W-R5` describes — no silent downgrade on a failed or unavailable route — is satisfied for the v1/v2 surface it was written against.

**The defect — `getEngineEntryByVersion` downgrades `v3 → v1` silently.** Measured on the running code, not inferred:

```
getEngineEntryByVersion('sector.hospitality', '3.0.0')  ->  engineVersion 1.0.0
```

The signature is typed `'1.0.0' | '2.0.0'`, so TypeScript callers cannot reach it; but the body's final statement is `return getEngineEntry(engineId)`, which answers **any** unrecognised version with the `v1.0.0` entry. An untyped caller — a JSON-driven route, a JavaScript consumer, a `as any` cast — asking for `v3.0.0` receives a v1.0.0 engine and no refusal. That is precisely the "quieter answer from `v1`" rule 4 prohibits, and it sits inside the very function `W-R2` is specified to extend. **It is a latent trap, not an active misroute**: no `v3.0.0` caller exists (§8.6), and the `'3.0.0'` union member does not exist, so nothing in the platform can currently reach it.

**Why it was not fixed in this revision.** Three constraints, each verified:

1. **`EngineRegistry.ts` is a ratified Stage-2 artifact.** Its blob is `39829c2797de7dd05757ce1238950f38ab4a13db`, pinned as `approvedBlob` in `A13_B4_INTEGRATION_UPDATES` and enforced against the working tree by the A13 guard (`np12-n4`, **51 / 51**). Any edit fails the guard until a new `approvedBlob` is ratified.
2. **The registry may not name `v3` at all.** `scripts/w11-de-check.ts` asserts `!/V3/.test(registry)` and "all eight v2.0.0 entries remain `PENDING_VERIFICATION`" — the gate's proof that the posture did not move. Adding a `'3.0.0'` branch, or even a comment containing `V3`, breaks the gate checker (**94 checks**).
3. **It is `W-R2`, not `W-R5`.** The correct fix is the same union member `W-R2` will add, and both need one governance event with its own manifest. Fixing it now would edit a pinned blob to add a branch that has no v3 entry to return, trading a ratified pin for a slightly better error message.

**Disposition: `W-R5` remains OPEN, and its residue is narrower than recorded.** The routing *policy* is implemented and tested; the `v1`/`v2` no-fallback boundary is enforced. What remains is (a) this defect, discharged by the `W-R2` governance event, and (b) the absence of any `v3` route, which is correct while no engine is certified. The defect is recorded so `W-R2` cannot be implemented without noticing it.
