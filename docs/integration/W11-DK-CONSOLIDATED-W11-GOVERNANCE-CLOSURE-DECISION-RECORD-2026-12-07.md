# W11-DK — Consolidated Closure of the `v3.0.0` Governance Queue

**Status: DECISION PACKAGE COMPLETE — NINE DECISIONS PENDING. Nothing authorised, implemented, certified, registered, routed, qualified or released.**

This is the single document from which every outstanding W11 governance decision can be taken in one pass. Every technical fact below was **measured on the running code or read from the artifact named**, not carried forward from a tracker entry. Recommendations are analysis and create no authority.

Authority: `Principal / Program Authority (Ramki)`, the sole ratifier of record under `PA-W11-SCORE-01`.

---

## 0. Why one document

Nine items were previously tracked separately (`W-R1`–`W-R5`, `HM-R2`, `CM-R1`–`CM-R3`, `HC-R1`/`HC-R2`) across four documents. They are not independent: `W-R2` re-pins the registry that `W-R5` needs, four residuals can only be discharged as BOUNDED at `E-07`, and `E-07` blocks the same gate entry as `E-04`–`E-06`. Deciding them separately forces four review cycles over one interlocking graph. This package closes that.

**Nothing here has been applied.** Ratification-dependent changes are specified to the assertion, and remain pending.

---

## 1. Current verified state

| Fact | Value | Verified by |
| :--- | :--- | :--- |
| HEAD at preparation | `b431555` | `git rev-parse` |
| Working tree | clean before and after preparation | `git status --porcelain` |
| Acceptance criteria | **33 / 33 `PASS`**, 0 `OPEN`, 0 `FAIL` | `w11-dd-check` (111) |
| Gate entry criteria | **4 / 8** per engine | `w11-de-gate` |
| Gate outcome | **NOT PASSED — GATE NOT ENTERED** | `w11-de-gate` |
| Engines entered / verified / registry-eligible / routable | **0 / 0 / 0 / 0** | `w11-de-gate` |
| Real-issuer observations | **0** vs floors **12 / 12 / 8** | `verification-state.json` |
| Residual dispositions signed | **0 of 6** | `verification-state.json` |
| Roles filled / attested | **1 of 4** / 0 | `verification-state.json` |
| `certified` on all three calibrations | `false` | calibration JSON |
| Counts | **GREEN 58 / AMBER 37 / RED 21** | `w10-reconciliation-check` |

---

## 2. Decision D-1 — `W-R5` / unrecognised-version fallback

**Exact decision required.** Authorise a change to `getEngineEntryByVersion` so that an unrecognised engine version **refuses** (throws or returns `undefined`) instead of returning the `v1.0.0` entry. Confirm whether this is taken alone (Option C) or bundled into D-2 (Option A).

**Evidence.** `EngineRegistry.ts:511` declares `engineVersion: '1.0.0' | '2.0.0'`. The body at `:516` is `return getEngineEntry(engineId);` — a bare fall-through. Measured: `getEngineEntryByVersion('sector.hospitality','3.0.0')` returns `engineVersion 1.0.0`. `PA-W11-VER-01` §8 rule 4: *"a quieter answer from `v1` is a silent downgrade and is prohibited."*

**Recommended disposition — ACCOMPANY D-2 (bundle), not separate.** The fix *is* the `'3.0.0'` union member that D-2 adds; doing it alone still edits a pinned blob for a branch with nothing to return.

**Affected.** `src/integration/EngineRegistry.ts` (**M**); its `approvedBlob`; `A13_B4_INTEGRATION_UPDATES`. If bundled: no additional count change.

**If approved.** The prohibition is enforced; a future untyped `v3` request fails loudly. **If deferred.** The defect stays latent — no `v3` caller exists, so nothing misroutes today; `W-R5` stays OPEN.

---

## 3. Decision D-2 — `W-R2` Revision 3 registry event

**Exact decision required.** Ratify `PA-W11-A13-V3-MANIFEST` **Revision 3**, which (a) adds `EngineRegistryEntryV3`, `CERTIFIED_ENGINES_V3` and `getEngineEntryByVersion('3.0.0')` in `PENDING_VERIFICATION` / non-certified / **non-routable** state; (b) closes D-1; (c) replaces `w11-de-check:152`'s absence assertion with a **strictly stronger** presence-and-posture assertion; (d) re-pins the registry `approvedBlob` and re-numbers the guard.

**Evidence.** All three symbols must land in `EngineRegistry.ts`, blob `39829c2797de7dd05757ce1238950f38ab4a13db` — an **approved Stage-2 `approvedBlob`**. Revision 2 (`78b83cdb…`) is **absolute, not additive**: 9 entries, no `change` field, and its `notProposed` already excludes this work verbatim — *"no integration-registry edit: no `EngineRegistryEntryV3` and no `CERTIFIED_ENGINES_V3` until certification (`W-R2`)"*. Revision 3 must **re-issue**.

**Nine assertions collide across six files** (each read back and confirmed):

| Assertion | Location | New value under Rev 3 |
| :--- | :--- | :--- |
| `A13_B4_INTEGRATION_UPDATES.length === 2` | `np12-n4:1308` | 2 (unchanged — registry already an M entry) |
| `A13_W11_A13_V3_MANIFEST_REVISION === 2` | `np12-n4:1312` | **3** |
| `A13_W11_A13_V3_MANIFEST.length === 9` | `np12-n4:1313` | 9 (unchanged; registry is M, not A) |
| `manifest.revision === 2` | `w11-dd-check:118` | **3** |
| `manifest.entries.length === 9` | `w11-dd-check:121` | 9 |
| `Object.keys(a13Pins).length === 9` | `w11-dd-check:135` | 9 |
| `!/V3/.test(registry)` | `w11-de-check:152` | **inverted — must assert presence + posture** |
| `PENDING_VERIFICATION` count `=== 8` | `w11-de-check:153` | **11** (8 v2 + 3 v3) |
| `committed.manifest.paths === 9` | `w11-acceptance:248` | 9 |

**Critical constraint on (c).** `w11-de-check:152` is not an arbitrary gate — it is the gate's proof the posture did not move. It may **only** be replaced by a strictly stronger assertion: the v3 entry exists, is `PENDING_VERIFICATION`, `certified: false`, `liveQualificationAllowed: false`, and `routingEligible === false`. Deleting it would be a regression dressed as a ratification, and should be refused.

**Recommended disposition — APPROVE (Revision 3).** A registry entry that is explicitly `PENDING_VERIFICATION` is not a "slot with an occupant"; deferral leaves a prohibited fallback in place for no measurable benefit, and the registry must be re-pinned whenever D-1 is taken anyway.

**Affected.** `EngineRegistry.ts` (M) + `approvedBlob`; `np12-n4` (×2 constants); `w11-dd-check` (×3); `w11-de-check` (×2); `w11-acceptance` (×1); new artifact `v3-a13-pin-manifest-rev3.json` (A).

**If approved.** `W-R2` closes structurally; the registry can *name* a v3 engine. **No engine is certified, routable or qualified** — `certified: false` and `liveQualificationAllowed: false` still bind, and `AC-08` fails any calibration that changes them. **If deferred.** `W-R2` stays OPEN; `v3` remains unnameable; D-1 stays latent.

---

## 4. Decision D-3 — `CM-R1` `fcfYield` scope ruling

**Exact decision required.** Choose one: **(i)** ratify a dedicated band family for `fcfYield` (Revision 3 domain change); **(ii)** rule it out of the scored path and authorise the code change that removes it; **(iii)** confirm the field remains scored through the growth table and accept `BOUNDED`.

**Evidence — decisive, and it limits the options.** `ConsumerScoreEngineV3.ts:71` is `band('CM-002-revenue-growth', value('fcfYield'))`, and `:90` maps it to the `capitalEfficiency` pillar which carries **non-zero weight in all six segments**. `fcfYield` therefore **does enter the scored path today**. The gate's two acceptable dispositions are `CLOSED` (ratified band family) or `BOUNDED` (**provably out of the scored path**). Because the metric *is* currently scored, **`BOUNDED` is not available on the current code** — a bound only becomes available once the metric is removed from the scored path. Measured movement: `fcfYield` 12 vs 3 moves the composite **3.0 points** in every segment.

**Recommended disposition — (ii) remove from the scored path, then record BOUNDED (provably out of the scored path).** A yield read through a *growth* table is a wrong-direction reading: higher yield scores higher purely because the growth band rewards `>10`. Removal is a smaller, more honest change than inventing a band family for a metric whose governance (`PA 032` / `A-03`) is unresolved. The gate prohibits *"deleting the metric from the validation matrix while leaving it reachable in code"*; removing it from the code as well is the opposite of that evasion, and is what converts the disposition from unavailable to available.

**Note on the alternative.** Option (i) — a ratified band family — would produce `CLOSED` and is a legitimate choice, but it requires inventing thresholds for a metric whose *concept* is unratified. Option (ii) reaches a defensible disposition without inventing anything.

**Affected.** `ConsumerScoreEngineV3.ts` (M — removes one `band()` call and one pillar feed); `consumer-calibration-3.0.0.json` (M — segment weights must renormalise if `capitalEfficiency` becomes empty); the `AC-09` weight-sum test; `AC-03` band reachability for `CM-002`; `approvedBlob` chain; and the `E-06` floor, which counts field→family **bindings** (see the note closing §5) and would drop **9 → 8** if the `fcfYield` binding is removed. **This is a Revision 3 domain change and cannot be made under readiness scope.**

**If approved.** `CM-R1` CLOSES at the gate. **If deferred.** `CM-R1` stays OPEN and `E-07` cannot be signed for consumer; the engine remains uncertifiable.

---

## 5. Decision D-4 — `CM-R2` `peRatio` distortion

**Exact decision required.** Choose one: **(i)** revise the `CM-003-leverage` banding for `peRatio` and re-ratify; **(ii)** split valuation into its own band family; **(iii)** accept `BOUNDED` with the distortion reproduced and the bound accepted.

**Evidence.** `ConsumerScoreEngineV3.ts:68` is `band('CM-003-leverage', value('peRatio'))`. The `CM-003-leverage` ladder is `lt 1.5 → 90`, `1.5–2.5 → 75`, `2.5–3.5 → 55`, `gt 3.5 → 30` — so a P/E below **1.5×** scores **90**. Measured: P/E `1.0` → composite **67.5**; P/E `40` → **62.7**; **Δ 3.0 points**, identically in all six segments.

**This is the one residual the gate refuses to let be waved away.** `PA-W11-VER-01` §4: *"a P/E below 1.5× scoring 90 is a real distortion and the record must say so in those words."* BOUNDED **is** available here (unlike `CM-R1`), but it requires the distortion reproduced on ≥ 1 real observation, the bound computed, and Gate Owner acceptance.

**Recommended disposition — (ii) separate valuation family, ratified in Revision 3.** Leverage and valuation are different economic questions; binding a price multiple to a debt multiple is the root defect, and a split fixes it once rather than bounding it forever. Note this is **not** a score-inflation change: it moves `peRatio` off a ladder belonging to another metric.

**Affected.** `ConsumerScoreEngineV3.ts` (M); `consumer-calibration-3.0.0.json` (M — a new `CM-0xx-valuation` family, `AC-09` weight sums); `w11-acceptance` family assertions; `approvedBlob` chain; and the `E-06` floor.

**A terminology correction that matters for the floor.** The consumer calibration declares **7 distinct** `bandScores` families, but the evidence records **9 field→family bindings** (9 scored fields over 7 families: `debtEbitda` and `peRatio` both bind `CM-003-leverage`; `revenueGrowth` and `fcfYield` both bind `CM-002-revenue-growth`). The gate floor `minimumBandFamiliesExercised: 9` counts **bindings**, not distinct families. Splitting valuation out would make `peRatio` a distinct binding and move that floor **9 → 10**, so the floor is not a constant a Revision 3 can leave alone.

**If approved.** `CM-R2` CLOSES. **If deferred.** BOUNDED is still possible at the gate, but the distortion must be reproduced on real data — which `W-R4` has not supplied.

---

## 6. Decision D-5 — `CM-R3` `brandLoyalty` status

**Exact status established: OPEN, ungoverned input, BOUNDED-eligible.** It is **not** blocked on code — the engine handles absence correctly.

**Evidence.** `brandLoyalty` feeds `CM-007-brand-loyalty` into the `quality` pillar (weight 0.25–0.35 by segment). Bands: `gt 80 → 90`, `60–80 → 75`, `40–60 → 60`, `lt 40 → 40`. Measured maximum movement (absent vs best-vs-worst presented): **3.7 – 5.2 points**. Absence renormalises within `quality` rather than scoring 0 — verified by execution.

**Exact decision required.** Choose: **(i)** admit a governed `brandLoyalty` source (CLOSED); or **(ii)** accept `BOUNDED` — NA path proven on real data, bound computed, Gate Owner countersigns.

**Recommended disposition — (ii) BOUNDED, bound recorded as 5.2 points.** No admissible primary source for brand loyalty exists in this repository and none can be manufactured; the engine's NA behaviour is already correct, so the only missing ingredient is real-data proof plus a signature.

**Affected.** No code. `residualDispositions` block of `verification-state.json`; `V-11` evidence bundle; `W-R2` entry carries the bound forward.

**If approved.** One of six `E-07` dispositions signed. **If deferred.** `E-07` cannot be signed; gate cannot be entered.

---

## 7. Decision D-6 — `HM-R2` `demandQualityMix`

**Exact decision required.** As D-5: **(i)** governed source (CLOSED) or **(ii)** `BOUNDED`.

**Evidence.** `HospitalityScoreEngineV3.ts:75–76` and `:81–84`: `demandQualityMix` feeds `demand-revpar` at **0.3** against RevPAR at 0.7, renormalising to 1.0 when absent — verified by execution. Measured maximum movement across all five business models: **owned/leased/asset-light 10.0**, **franchised 10.0**, **managed 12.5** points. This is the **largest bound in the queue** and must be stated as such.

**Recommended disposition — (ii) BOUNDED at 12.5 points, with the magnitude disclosed.** `W11-DB` found no approved method for `demandQualityMix`; approximating it would fabricate a governance decision. The bound is material and should be accepted for a stated intended use, not silently.

**Affected.** No code. `residualDispositions`; `V-11`; carried into the `W-R2` entry.

---

## 8. Decision D-7 — `HC-R1` clinical standing

**Exact decision required.** Choose: **(i)** identify and ratify a governed clinical/regulatory standing source (CLOSED); or **(ii)** accept `BOUNDED` on the tri-state proof.

**Evidence — the engine half is already correct, and this is the significant finding.** `HealthcareScoreEngineV3.ts:94` is `quality === null ? 0 : quality === 'FAIL' ? fail : pass`, and `:95` pushes `clinical-quality` to `notApplicable` **only** when `quality === null`. Measured on the running engine:

| Standing | `clinical-quality` pillar | Composite |
| :--- | ---: | ---: |
| `'PASS'` | 90 | **72.0** |
| `'FAIL'` | 0 (scored) | **54.0** |
| `null` | 0 (dropped, renormalised) | **67.5** |

So `null` **never silently becomes a pass** — it is dropped and the composite renormalises upward to 67.5, not down to 54. The `PA 009` defect is removed inside the engine.

**One residual imprecision, recorded rather than fixed.** The `pillars` object still reports `clinical-quality: 0` for the `null` case even though the pillar is excluded from the composite. The composite is correct; the *reporting* could mislead a reader into thinking absence scored zero. This is a presentation defect, not a scoring defect, and it sits in an A13-pinned blob (`HealthcareScoreEngineV3.ts`, 6,374 B, `5961f832…`) — so fixing it requires a manifest revision.

**What actually blocks `HC-R1`.** Not the engine: the **caller**. `grep` finds **no platform caller of `HealthcareScoreEngineV3`**. The only wired path is `v1.0.0` `HealthcareEngine.ts:54`, `input.qualityFlag === 'FAIL'`, which maps an absent flag to `false` — i.e. to a pass. That file is **byte-identical to protected baseline `5ca181c7`**.

**Recommended disposition — (ii) BOUNDED, with the caller migration explicitly deferred to `W-R2`/`W-R5` wiring.** A governed clinical-standing source cannot be authored from repository evidence: no primary document supplies one, and `W11-DF`/`DG`/`DH`/`DI` all returned **0 admissible**. The tri-state behaviour that `HC-R1` actually requires is proven; what remains is a caller that does not yet exist.

**Affected.** No code under this decision. `residualDispositions`; `V-11`. Deferred: a v3 healthcare caller + Revision 3 manifest.

---

## 9. Decision D-8 — `HC-R2` closing receivables

**Exact decision required.** Choose: **(i)** confirm closing receivables for every counted observation; or **(ii)** `BOUNDED` with the NA path proven and the usable set capped.

**Evidence.** `resolve.ts:1252` enforces policy gate `CLOSING_BALANCE_DENOMINATOR`; `:2683` implements `RECEIVABLE_DAYS`. Measured: with `HC-007` absent, the engine drops `efficiency` and renormalises — composite **78.5** vs **72.0** with it present. Absence is handled correctly and **loudly** (`notApplicable: ["efficiency"]`), never silently.

**Recommended disposition — (ii) BOUNDED, cap recorded at qualification.** Closing balances are a dataset property, not an engine property; no admitted dataset currently supplies them, so (i) cannot be asserted truthfully.

**Affected.** No code. `residualDispositions`; `V-11`.

---

## 10. Decision D-9 — `W-R1` gate entry and the certification path

**Exact decision required.** Name the three unfilled roles (`R-VERIFY` verifier, `R-DATA` data custodian, `R-SECTOR` sector reviewer) with independence attested (satisfies `E-05`); authorise the verifier to freeze the candidate (`E-04`); authorise signature of the six `E-07` dispositions in D-3, D-5, D-6, D-7, D-8 (and D-4 if BOUNDED); and authorise `W-R4` observation acquisition.

**Evidence.** `verification-gate.json`: **8 entry criteria, 13 exit criteria**, floors **12 / 12 / 8** issuers over **2 fiscal years**, band families **8 / 9 / 4**. Current: roles **1 of 4**, dispositions **0 of 6**, observations **0 / 0 / 0**, gate **NOT PASSED — GATE NOT ENTERED**.

**Recommended disposition — sequence, not a single act.** `E-04`/`E-05`/`E-07` are signable now; `E-06` is not, and cannot be, until real documents are acquired.

**The complete remaining path, in dependency order:**

| # | Step | Blocking authority | Can start now? |
| :---: | :--- | :--- | :--- |
| 1 | D-3 `CM-R1` ruling; D-4 `CM-R2` ruling | PA | **yes** |
| 2 | D-2 Revision 3 + D-1 bundled fix | PA (ratification) | after 1 (same manifest) |
| 3 | D-5/D-6/D-7/D-8 BOUNDED dispositions signed | PA + Gate Owner countersignature | after 1, needs real-data proof |
| 4 | D-9 `E-05` roles named, `E-04` candidate frozen | PA | **yes** |
| 5 | `W-R4` observations: 12 / 12 / 8 issuers, 2 FY, all band families | **external documents** | **blocked — no admissible source** |
| 6 | Verifier adjudicates 13 exit criteria per engine | `R-VERIFY` | after 3 + 5 |
| 7 | Gate outcome; then `W-R2` entries flip to `CERTIFIED` | Gate Owner, then PA | after 6 |
| 8 | `W-R5` routing activation | PA | after 7 |

**Step 5 is the irreducible blocker.** Everything else is a decision; step 5 is data that no amount of authorisation can synthesise. Certification is therefore **not reachable** from this repository's current evidence, and any plan claiming otherwise would be relying on fabricated observations.

---

## 11. Consequences of the two paths

| | **Approve D-1, D-2, D-3, D-4** | **Defer all** |
| :--- | :--- | :--- |
| `W-R2` | CLOSED structurally | OPEN |
| `W-R5` defect | fixed | latent |
| `CM-R1` | CLOSED, or BOUNDED once removed from the scored path | OPEN, and not BOUNDED while it is scored |
| `CM-R2` | CLOSED (if split) | OPEN, BOUNDED only with real data |
| Gate entry | still blocked on `E-06` | still blocked on `E-06` |
| Engines certified | **0** | **0** |
| Cost | 6 files, 1 manifest revision, 9 assertions | none |

**Neither path certifies an engine.** The difference is whether the governance debt is cleared while `W-R4` remains unavailable, or carried alongside it.

---

## 12. What this package does not do

- It applies **no** change: no registry edit, no calibration edit, no band change, no `approvedBlob` update, no `E-07` signature.
- It does not treat any recommendation as approved.
- It does not certify, qualify, route or release.
- It does not claim a real-issuer observation exists.
- `W-R2`, `W-R5`, `CM-R1`, `CM-R2`, `CM-R3`, `HM-R2`, `HC-R1`, `HC-R2` and `W-R1` all remain **OPEN** as of this record.

---

## 13. Evidence index

| Item | Reference |
| :--- | :--- |
| Acceptance evidence Rev 2 | `41fedd6f…` (`w11-dd-2026-12-04/`) |
| A13 manifest Rev 2 | `78b83cdb…` |
| Gate specification | `d80fb8d4…` (`w11-de-2026-12-04/`) |
| `EngineRegistry.ts` blob | `39829c2797de7dd05757ce1238950f38ab4a13db` |
| `EngineApiAdapter.ts` blob | `d1a5f2b2599669a0e0b8bd1aa720a1272204506a` |
| `HealthcareScoreEngineV3.ts` blob | `5961f832ffd26c5a44d9bceaaf9c3166826b2cda` |
| A13 baseline | `5ca181c7…` (tree `d428cdd6…`) |
| Measured composite movements | this document §§4, 6, 7, 9 — reproduced by execution on the running engines |

---

## 14. Executable change plan for the ratification-dependent items

Specified to the assertion so that approval can be executed without a further investigation cycle. **None of this is applied.**

### 14.1 `EngineRegistry.ts` (M) — D-1 + D-2

| # | Change | Exact form |
| :---: | :--- | :--- |
| 1 | Extend the union | `engineVersion: '1.0.0' \| '2.0.0' \| '3.0.0'` |
| 2 | Close the fall-through | replace `return getEngineEntry(engineId);` with a branch on `'1.0.0'` and a final `throw new Error(\`unrecognised engine version: ${engineVersion}\`)` |
| 3 | Add `EngineRegistryEntryV3` | mirrors `EngineRegistryEntryV2` plus `verificationStatus: 'PENDING_VERIFICATION'`, `certified: false`, `liveQualificationAllowed: false` |
| 4 | Add `CERTIFIED_ENGINES_V3` | exactly **3** entries — `sector.hospitality`, `sector.consumer`, `sector.healthcare`, all `engineVersion: '3.0.0'`, all `PENDING_VERIFICATION` |
| 5 | Add `getEngineEntryV3` + `isRegisteredEngineV3` | same shape as the V2 pair |
| 6 | Route `'3.0.0'` | `if (engineVersion === '3.0.0') return getEngineEntryV3(engineId);` **before** the throw |

**Order matters:** item 6 must precede the item-2 throw, or a legitimate v3 lookup refuses.

### 14.2 Assertion edits required in the same commit

| File | Line | From | To |
| :--- | :--- | :--- | :--- |
| `np12-n4` | 1170 | `approvedBlob: '39829c27…'` | the **new** registry blob (computed after the edit) |
| `np12-n4` | 1312 | `A13_W11_A13_V3_MANIFEST_REVISION = 2` / `assert.equal(…, 2)` | `3` |
| `w11-dd-check` | 118 | `manifest.revision === 2` | `=== 3` |
| `w11-de-check` | 152 | `!/V3/.test(registry)` | **positive** assertion: `EngineRegistryEntryV3` present **and** `routingEligible`-equivalent posture false for all three |
| `w11-de-check` | 153 | `PENDING_VERIFICATION` count `=== 8` | `=== 11` |

**Unchanged and must stay unchanged:** `A13_B4_INTEGRATION_UPDATES.length === 2` (the registry is already an M entry — only its `approvedBlob` moves); `A13_W11_A13_V3_MANIFEST.length === 9`; `manifest.entries.length === 9`; `a13Pins` keys `=== 9`; `committed.manifest.paths === 9`. **Any plan that adds a v3 file to the A-only manifest set has misread the change**: the registry is a pre-existing modified file, not a new addition.

### 14.3 New artifact — `v3-a13-pin-manifest-rev3.json` (A)

Revision 3, `stage1Proposed: true`, `stage2Approved: true`, `baseline` `5ca181c7…`, `entries` still **9**, `barrels: 0`, `supersedes` `78b83cdb…`. Its `notProposed` must **drop** the integration-registry exclusion and **retain** every other exclusion (no `indexV3.ts` barrel; no `v1.0.0` edit; no `mapping.ts`/derivation/schema change; no `G-3` work). New digest to be recorded after generation.

### 14.4 D-3 / D-4 consumer changes (only if approved)

`ConsumerScoreEngineV3.ts`: delete the `sFcf` binding at `:71` and the `capital-efficiency` feed; or introduce `band('CM-0xx-valuation', value('peRatio'))` at `:68`. Either way `consumer-calibration-3.0.0.json` must be re-ratified, `AC-09` weight sums re-proved per segment, and the `E-06` binding floor recomputed (9 → 8 if `fcfYield` is dropped; 9 → 10 if valuation is split).

### 14.5 Regression set to run after any of 14.1–14.4

`tsc --noEmit` · `npm test` (882) · `npm run test:iid` (1850) · `np12-n4` (51) · `w11-dc-v3-engine-acceptance` (45) · `w11-de-verification-gate` (18) · `w11-dc-check` (89) · `w11-dd-check` (111) · `w11-de-check` (94) · `w10-reconciliation-check` · `batch4-v2-engines-and-na-guard` (8). **All ten must pass unchanged except the specific assertions named in 14.2.**

### 14.6 What is verifiable without ratification

Nothing in 14.1–14.4. Everything else — the six `E-07` dispositions, `E-04`, `E-05` — is a **signature in `verification-state.json`**, not a code change, and requires only the named authority's act, not a manifest revision.

---

## 15. Single-package summary

| Decision | Item | Type | Recommendation | Blocks |
| :--- | :--- | :--- | :--- | :--- |
| D-1 | `W-R5` fallback | code (pinned) | bundle into D-2 | `W-R2` |
| D-2 | `W-R2` Revision 3 | ratification | **APPROVE** | `W-R2`, `W-R5` |
| D-3 | `CM-R1` `fcfYield` | ruling + Revision 3 | remove from scored path | consumer `E-07` |
| D-4 | `CM-R2` `peRatio` | ruling + Revision 3 | separate valuation family | consumer `E-07` |
| D-5 | `CM-R3` `brandLoyalty` | signature | BOUNDED @ 5.2 pts | consumer `E-07` |
| D-6 | `HM-R2` `demandQualityMix` | signature | BOUNDED @ 12.5 pts | hospitality `E-07` |
| D-7 | `HC-R1` clinical standing | signature | BOUNDED; caller deferred | healthcare `E-07` |
| D-8 | `HC-R2` closing receivables | signature | BOUNDED; cap at qualification | healthcare `E-07` |
| D-9 | `W-R1` gate entry | roles + sequence | name 3 roles; accept `E-06` blocked | certification |

**Nine decisions. Four are code-adjacent (D-1–D-4), five are signatures (D-5–D-9).** All nine can be taken in one sitting from this document. After D-5–D-8 are signed, `E-07` is satisfied and the gate's remaining blockers are `E-04`, `E-05` (both signatures) and `E-06` (real documents).
