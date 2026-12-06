# W11-DC — Certification Readiness of the Three `v3.0.0` Engines

**Status: EVIDENCE COMPLETE, CERTIFICATION NOT READY. Nothing here is certified, registered, qualified or released.**

This report answers one question per engine: *what exactly is missing between "implemented and tested" and "certified"*. The answer is deliberately a list of named requirements with named owners, not a percentage.

Evidence of record: `docs/integration/artifacts/w11-dc-2026-12-04/v3-acceptance-evidence.json` (digest `a6d3a307…`), produced by `iips-platform/scripts/w11-dc-evidence.ts` and enforced by `iips-platform/tests/regression/w11-dc-v3-engine-acceptance.test.ts` (34 tests).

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

| Engine | Acceptance criteria | Band families | NA paths | Weight tables | Readiness verdict |
| :--- | :--- | ---: | ---: | :--- | :--- |
| `sector.hospitality` — `HospitalityScoreEngineV3` | **10 / 10 PASS** | 8 | 6 | 5 business models, all sum to 1 | **EVIDENCE COMPLETE — NOT READY FOR CERTIFICATION** |
| `sector.consumer` — `ConsumerScoreEngineV3` | **10 / 10 PASS** | 9 | 6 | 6 segments, all sum to 1 | **EVIDENCE COMPLETE — NOT READY FOR CERTIFICATION** |
| `sector.healthcare` — `HealthcareScoreEngineV3` | **9 / 10 PASS, 1 OPEN** | 4 | 5 | 1 table, sums to 1 | **EVIDENCE INCOMPLETE (HC-R3) — NOT READY** |

Total: **30 criteria** (29 `PASS`, 1 declared `OPEN`, 0 `FAIL`). The single `OPEN` is not a failure being hidden: it is the absence of an artifact, and it is pinned by a test that fails if someone marks it `PASS` without publishing one.

### 2.1 What the ten criteria measure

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

**Evidence:** 10/10 `PASS`. 8 band families, all thresholds discovered and agreeing; `HM-011-ebitda-margin` and `HM-012-roic` both present with `15/25/35` and `6/10/15`; 6 NA paths; 5 business-model weight tables sum to 1.

| ID | Requirement | Status |
| :--- | :--- | :--- |
| `HM-R1` | Ratify the two new band families (`HM-011`, `HM-012`) under `W-R6` — the thresholds are new structure even though the *scores* are not new values | OPEN |
| `HM-R2` | The `demandQualityMix` row is **still RED**: no approved method, and it is 0.3 of the demand/RevPAR pillar. The engine renormalises around it, which is correct behaviour but not a qualification of that pillar | OPEN — `G-3` queue |
| `HM-R3` | `HM-003-leverage` keeps its pre-existing `55` band value; that value is in the `v1.0.0` ladder, so it is provenance-clean and needs no action — recorded so a reviewer does not mistake it for a `v3.0.0` innovation | CLOSED (no action) |

## 5. `sector.consumer` — `ConsumerScoreEngineV3`

**Evidence:** 10/10 `PASS`. 9 band families; `CM-005-roic` present with `8/14/22`; 6 NA paths; 6 segment weight tables sum to 1; the 12 % / 45 % collapse is measurably gone.

| ID | Requirement | Status |
| :--- | :--- | :--- |
| `CM-R1` | `fcfYield` is banded with `CM-002-revenue-growth` — a yield read through a growth table. Out of `W11-DB` scope (`PA 032` / `A-03`), still RED. Certification of the engine as a whole needs either a scope ruling that excludes the field or a `G-3` fix | OPEN — scope ruling |
| `CM-R2` | `peRatio` is banded with `CM-003-leverage`, so a P/E below `1.5×` scores **90**. Same treatment as `CM-R1` (`A-05`). This is the most visible wrong-direction reading left in any `v3.0.0` engine | OPEN — scope ruling |
| `CM-R3` | `brandLoyalty` remains RED (0.3 of the quality pillar) | OPEN — `G-3` queue |
| `CM-R4` | `CM-008-margin-resilience` keeps its `0.4 / 0.6 / 0.8` thresholds while its **input definition** is new (`MARGIN_RESILIENCE_INDEX`). The pair must be ratified together, or the bands will be read as approved for a derivation that never existed | OPEN — `W-R6` annex |

`CM-R1` and `CM-R2` are the reason consumer readiness is materially further away than hospitality readiness, even though both score 10/10 on the criteria: the criteria prove the `v3.0.0` *changes* are correct, not that the engine has no inherited defects.

## 6. `sector.healthcare` — `HealthcareScoreEngineV3`

**Evidence:** 9/10 `PASS`, **1 `OPEN` (`AC-08`)**. 4 band families discovered against the frozen constants; 5 NA paths; single-read `HC-007` proven; ungoverned clinical standing proven to be a refusal rather than an implied pass.

| ID | Requirement | Status |
| :--- | :--- | :--- |
| `HC-R1` | **Governed clinical-standing source and caller migration.** `v1.0.0` takes `qualityFail: boolean`; `v3.0.0` takes `'PASS' \| 'FAIL' \| null`. A caller that keeps passing `false` for "unknown" would silently convert an unknown into a pass — the exact defect `PA 009` removed. The platform needs one governed source for the standing before the engine can be routed | OPEN |
| `HC-R2` | The efficiency pillar depends on a **closing** receivables balance and revenue (`RECEIVABLE_DAYS`, policy gate `CLOSING_BALANCE_DENOMINATOR`); a dataset without closing receivables refuses. This is by design, but it narrows which admitted datasets can qualify the engine | OPEN — accepted, needs a dataset check at qualification |
| `HC-R3` | **No `healthcare-calibration-3.0.0.json`.** The bands are the frozen `v1.0.0` constants inlined in the engine, so no artifact declares `PENDING_VERIFICATION` / `liveQualificationAllowed: false` / `certified: false`. Either publish an additive calibration (a new A13 addition, out of this tranche) or ratify the inlining explicitly | **OPEN — the one criterion that is not `PASS`** |

`HC-R3` is stated plainly because it is the kind of gap that is easy to close by accident: the engine *behaves* correctly, the tests *pass*, and the only thing missing is the declaration. A calibration artifact is also the only place a future reviewer would look for the postmortem of the `HC-007` double read.

---

## 7. The shortest path to a certification review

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
