# Batch 4 (`v2.0.0`) Part C Authority Review Brief — Narrowly Scoped `A13` Addendum File & Change Manifest (`PA-B4-A13-ADDENDUM-MANIFEST`) and Part D Gate Checklist (`PA-B4-VER-01`, `PA-B4-QUAL-01`)

- **Document ID:** `IRR-W10-BATCH4-PARTC-A13-MANIFEST-BRIEF-2026-12-04` (**Revision 3 — Superseding Clarification; Ratified `2026-12-04` UTC**)
- **Date (UTC):** `2026-12-04`
- **Authorization Status:** **PART C (`PA-B4-A13-ADDENDUM-MANIFEST`): `APPROVED` (`2026-12-04` UTC); PART D (`PA-B4-VER-01`, `PA-B4-QUAL-01`): `CRITERIA APPROVED ONLY` (NEITHER GATE IS `PASS`); `PA-B4-IMPL-AUTH`: `UNAUTHORIZED` (BATCH 4 `v2.0.0` IMPLEMENTATION REMAINS PAUSED)** — documentation-only authority record (**0** source, test, calibration, fixture, schema, API, or `A13` edits made).
- **Target Authority:** **Ramki** — sole owner, sole user, and Principal / Program Authority (`PA`)
- **Parent Docket:** [`docs/integration/W10-BATCH4-V2-PA-ENGINEERING-AUTHORIZATION-AND-A13-DOCKET-2026-12-04.md`](W10-BATCH4-V2-PA-ENGINEERING-AUTHORIZATION-AND-A13-DOCKET-2026-12-04.md) (`IRR-W10-BATCH4-V2-DOCKET-2026-12-04`, `Part C [PA-B4-A13-ADDENDUM-MANIFEST]` **`APPROVED`**, `Part D [PA-B4-VER-01, PA-B4-QUAL-01]` **`CRITERIA APPROVED ONLY`** [gates not passed], `PA-B4-IMPL-AUTH` **`UNAUTHORIZED`**)

### Superseding Clarification & Pre-Ratification Baseline Notice (`2026-12-04` UTC, `§16.407` / `§16.408`)

- **Pre-Ratification Revision 3 Submission Baseline (`2026-12-04` UTC, `§16.407`):** `501b2849486c302a3e56dde800197b4e70b05af3742918ac9c7d0f3d5e0c0e36` (`495` lines, `85,930` bytes) — technical specification (`§§A–D.1`, `Appendix A`) preserved intact; formal PA ratification (`Part C APPROVED`, `Part D CRITERIA APPROVED ONLY`, `PA-B4-IMPL-AUTH: UNAUTHORIZED`) recorded in `§D.2`, `§E`, `§F`, Parent Docket, and Master Register `§16.408`.
- **Superseded Unratified Prior Revisions (Explicitly Marked Superseded, Not Ratified):**
  - **Revision 2 (Superseded, Not Ratified):** `4b21dd4a377f12b2a7f2236d676426f9fa6f92a5b47081b22030ab61da10195c` (`445` lines, `64,509` bytes, recorded as **`PROPOSED / AWAITING PA RATIFICATION`** in Master Tracker `§16.406`; **superseded in full by this Revision 3**).
  - **Revision 1 (Superseded, Not Ratified):** `cb35331163d0f4f39e0d07cf91e284424ac05d47ccca67629f3c735bd0cec937` (`544` lines, `72,420` bytes, recorded as **`PROPOSED / AWAITING PA RATIFICATION`** in Master Tracker `§16.405`; superseded by Revision 2 and this Revision 3).
- **Preserved Prior Ratified Authority Records (Unchanged & Binding — Zero Retrospective Edits):**
  - **`PA-B4-A13-01: APPROVED — OPTION A`** (`§16.396`) — Architecture choice permitting explicitly named additive `v2.0.0` engine artifacts under `iips-platform/src/sector-engines/**` and additive `apiVersion: '2.0'` routing in `iips-platform/src/integration/{EngineRegistry,EngineApiAdapter}.ts` through a formal, narrowly scoped A13 addendum.
  - **`PA-B4-CAL-051: APPROVED`** (`W10-PA051`, `§16.398`) — `sector.telecom::TL-005` (`Candidate 51-A`, uniform `leverageAlert = 5.5×`, `>= 5.5×` comparison, reject negative / non-finite `TL-005`).
  - **`PA-B4-CAL-055: APPROVED`** (`W10-PA055`, `§16.400`) — `sector.auto::AU-002` (`Candidate 55-A`, shift/perimeter rules, `Option 4-A` fail closed `>100%`, `Option 5-A` supplier-applicable / **`PA-B4-NA-09` unused**, `growth = 0.50`, deferred supplier weights / `leverageAlert = 3.0` / `AU-007` still blocked).
  - **`PA-B4-CAL-059: APPROVED`** (`W10-PA059`, `§16.402`) — `sector.materials::MM-002` (`Candidate 59-Scale-A` in `kt`, `Option 59-Div-1` `diversified -> NOT_APPLICABLE`, `Option 59-Pillar-1` `growth` `0.50` / `valuation` `1.00 * MM-008`, `[0, +∞)` + `>500,000 kt` plausibility warning).
  - **Part B (`W10-BATCH4-PARTB-NOT-APPLICABLE-DECISION-BRIEF-2026-12-04.md §5`, `§16.404`):** **`PA-B4-NA-GUARD`**, **`PA-B4-NA-01` (`Candidate AU-A`)**, **`PA-B4-NA-02`**, **`PA-B4-NA-03`**, **`PA-B4-NA-04`**, **`PA-B4-NA-05/06`**, **`PA-B4-NA-07` (`Candidate 24-B`)**, **`PA-B4-NA-08`**, **`PA-B4-NA-09` (intentionally unused)**, **`PA-B4-NA-10`**, plus binding taxonomy, `ALWAYS`, and `CR-7` constraints.
- **What Revision 3 Supersedes & Clarifies Over Revision 2 (`4b21dd4a...`) — Five Consolidated Review Corrections:**
  1. **Explicit Governance-Test Classification of `iips-platform/tests/regression/np12-n4-screen-producer.test.ts` (`100644`, Baseline Blob `6296aa6a2b2037fce7d9f34786b789f0d7c3a0b1`):** Reconciles Section C, the four-class boundary summary, `PA-B4-VER-01` (`§D.2`), Decision Sheet (`§E`), and `Appendix A.3`. Establishes why `np12-n4-screen-producer.test.ts` resides outside `A13_PROTECTED_PATHSPECS` (`iips-platform/tests/regression/`) yet functions as the committed Stage-A A13 policy guard (`§16.63.2`), and therefore classifies it explicitly as a **separately authorized, narrowly scoped `M`-only governance-test modification (`A13_POLICY_TEST_UPDATE`)** with pinned baseline mode/blob, strict scope confined to Section 9 `A13_POLICY` policy tables/checks (`0` edits to `L1–1135` functional `NP-12 N4` tests or `A13_BASELINE`), and Stage-2 `approvedBlob` pinning upon `PA-B4-VER-01: PASS`.
  2. **Industrials `NOT_APPLICABLE` Whitelist Restricted Strictly to `['backlog']` (`aftermarketShare` Removed):** Ratified `PA-B4-NA-04` authorizes `sector.industrials::backlog` (`PA 038`) only. Removes `'aftermarketShare'` from `sector.industrials` `notApplicableFields` in `PA-B4-NA-GUARD` (`v2.0.0`): Batch 3 (`§16.394`) mapped `aftermarketShare` (`PA 039`, `mapping.ts:L1880–1903`) solely for `v1.0.0` (`SAFE_RENORM_OR_IGNORED`), **no** `PA-B4-NA-*` rule was ratified for `aftermarketShare` in Part B (`v2.0.0`), and no `NOT_APPLICABLE` disposition may be inferred from `IndustrialsMetrics.ts`.
  3. **Rule-Specific Classification Selectors, Auto Supplier Classification, Industrials `archetype` vs. Closed 6-Segment Taxonomy & Import Boundaries:** Replaces Revision 2's universal non-null `subSegment` requirement on any `notApplicableFields` declaration with a **per-rule classification selector matrix** (`subSegment` vs `segment` vs `subsegment`), explicitly resolves **`Auto` `supplier` applicability** (`subSegment` governs `AU-001` `PA-B4-NA-01` only while `PA-B4-CAL-055` keeps `AU-002` applicable and preserves top-level `weights` / `leverageAlert = 3.5`), strictly isolates **`Industrials` `archetype` (`5`-enum risk multiplier)** from **`subsegment` (Part B `§5.2` closed `6`-segment taxonomy governing `backlog`)** (likewise isolating `Materials` `archetype` from `G1` `subsegment`), and guarantees pure local normalization matching `resolve.ts:L2229–2237` with **zero `integration -> investment` or `sector-engines -> investment` coupling** and full compliance with `tests/investment/constraints.test.ts`.
  4. **Exact Batch 6 Disposition Distinction (`5` `REJECT CURRENT METRIC` vs. `PA049` & `PA053` `REJECT AS UNIVERSAL REQUIREMENT`):** Explicitly distinguishes the `5` `REJECT CURRENT METRIC` items (`016`, `030`, `042`, `057`, `061`) from `PA049` (`sector.technology::usageGrowth`) and `PA053` (`sector.telecom::TL-007`), which are **`REJECT AS UNIVERSAL REQUIREMENT`** (`docs/integration/W10-62-INPUT-PA-DECISION-RECORD-2026-12-05.md`). Keeps all `7` excluded from current Batch 4 `v2.0.0` implementation scope **without** mischaracterizing `PA049` or `PA053` as unresolved universal requirements or outstanding Batch 4 implementation blockers, while preserving `CR-7` and W05 qualification restrictions unchanged.
  5. **Amended `Option 5a` Execution Status Clarified (`§B.2`, `§B.3`, `§D`, `§E`):** Explicitly locks that opt-in mixed-version `W10/W11` portfolio dispatch (`8` Batch 4 -> `v2.0.0`, `5` non-Batch-4 -> `v1.0.0`) is **initially permitted only for separately authorized implementation verification and test-harness execution**, and **does NOT authorize live `W11` qualification or ordinary issuer execution** while `PA-B4-VER-01`, `PA-B4-QUAL-01`, `CR-7`, and W05 provenance restrictions remain outstanding, while preserving deterministic pre-declared sector routing and the absolute ban on `v2.0.0 -> v1.0.0` retry or fallback.
- **Repository Baseline Verified Directly:**
  - `iips-platform/tests/regression/np12-n4-screen-producer.test.ts` (`100644 6296aa6a2b2037fce7d9f34786b789f0d7c3a0b1`, `L1135–1450`, `A13_POLICY`) & `docs/integration/IIPS_v3.0_STAGE_A_EVIDENCE_SNAPSHOT_REPLAY_PA_ACCEPTANCE_DECISION_2026-10-20.md:L116` (`§16.63.2`)
  - `docs/integration/W10-62-INPUT-PA-DECISION-RECORD-2026-12-05.md` (`CR-1`–`CR-7`; `5` `REJECT CURRENT METRIC` vs `2` `REJECT AS UNIVERSAL REQUIREMENT`)
  - `iips-platform/src/integration/{EngineRegistry,EngineApiAdapter,index}.ts`
  - `iips-platform/tests/integration/{engine-api-integration,replay-e2e,csip-product-e2e}.test.ts`
  - `iips-platform/tests/investment/constraints.test.ts` (`L1–93`) & `iips-platform/src/investment/{qualification/{mapping,resolve,qualify,types},execution/{execute,inputs,types},fundamentals/types}.ts`
  - `iips-platform/src/plugin-loader/{PluginContract,PluginLoader}.ts`, `iips-platform/src/runtime/RuntimeCoordinator.ts`, `iips-platform/src/snapshot/SnapshotService.ts`, `iips-platform/src/replay/ReplayService.ts`, `iips-platform/src/framework/evidence/EvidencePipeline.ts`
  - All `13` sector engine trees under `iips-platform/src/sector-engines/**` (`87` Batch 4 + `54` non-Batch-4 + `22` `cross-sector/**` = `163` tracked files), `*-calibration-1.0.0.json`, `*Metrics.ts`, `*ScoreEngine.ts`, and `ies-*` / `program-v1.1-certification/**` / `iips-cross-sector/**`.

---

## Executive Summary & Purpose of This Brief

`PA-B4-A13-01` selected **`Option A`** as an architectural decision only and explicitly conditioned protected-surface edits on a formal, narrowly scoped A13 addendum enumerating every permitted file and change (`W10-BATCH4-V2` §4.2, §6). This Revision 3 brief defines:

1. **Section A (`PA-B4-A13-ADDENDUM-MANIFEST` — Engine Layer):** Exact existing (`87`) vs. proposed additive `v2.0.0` (`65` core files, zero barrels) across the `8` Batch 4 directories, proving `0` edits to existing `v1.0.0` files and `0` edits/additions to the `5` non-Batch-4 engines (`54` files) or `cross-sector/**` (`22` files).
2. **Section B (`PA-B4-A13-ADDENDUM-MANIFEST` — Integration Layer, Metadata Delivery & Rule-Specific Selectors):** Exact `M`-only routing scope in `EngineRegistry.ts` (`CERTIFIED_ENGINES_V2` with `verificationStatus` lifecycle and amended `5a` verification/harness-only mixed-version dispatch) and `EngineApiAdapter.ts` (`apiVersion: '2.0'` + `PA-B4-NA-GUARD` + `__naGuard` contract proof over unmodified `PluginContract.ts`/`RuntimeCoordinator.ts`), restricting `sector.industrials` NA whitelist strictly to `['backlog']`, establishing rule-specific selector validation (`subSegment` vs `segment` vs `subsegment`, isolating `archetype`), and keeping zero cross-layer imports (`constraints.test.ts` clean).
3. **Section C (`np12-n4-screen-producer.test.ts` — Explicit Governance-Test Classification & `A13_POLICY` Addendum):** Preserves `A13_BASELINE` `5ca181c7564a063a01265efdfdc5996563888d49`, `A13_PROTECTED_PATHSPECS`, `ScreenProducerAdapter.ts`, `RELEASE_NOTES_PROGRAM_v1.2.0.md`, and all `164` zero-delta protected files (`sector-engines/**` + `integration/index.ts`, plus `ies-*`, `iips-cross-sector`, `program-v1.1-certification`); enforces `M`-only on `2` protected integration files (`EngineRegistry.ts`, `EngineApiAdapter.ts`) and `A`-only on `65` `A13_B4_V2_ADDITIONS` paths; and **explicitly classifies `iips-platform/tests/regression/np12-n4-screen-producer.test.ts` (`100644`, baseline `6296aa6a...`) as a separately authorized, narrowly scoped `M`-only governance-test modification outside `A13_PROTECTED_PATHSPECS`**.
4. **Section D (`W10/W11` Mixed-Version Coordination & `Part D` Checklist):** Clarifies amended `5a` verification/harness-only execution status, explicit prohibition on `v2.0.0 -> v1.0.0` fallback/retry, `Part D` acceptance criteria (`PA-B4-VER-01`, `PA-B4-QUAL-01`) whose approval does **not** pass either gate, and exact Batch 6 disposition separation (`5` `REJECT CURRENT METRIC` vs `PA049`/`PA053` `REJECT AS UNIVERSAL REQUIREMENT`).
5. **Section E (`Part C` & `Part D` Decision Sheet) + Appendix A:** Exact sign-off sheet (`1a`, `2a` zero barrels, `3a`, `4a`, amended `5a`, plus separately authorized `np12-n4-screen-producer.test.ts` scope) and zero-ambiguity enumeration of all `87` existing Batch 4 blobs, `65` `A13_B4_V2_ADDITIONS` paths, `2` protected integration baseline pins, and `1` governance-test baseline pin.

---

## Section A. Exact Permitted Additive `v2.0.0` Engine Manifest (8 Batch 4 Engines)

### A.1 Verified Repository Ground Truth (`163` Existing Tracked Files Under `src/sector-engines/`)

1. **Five Non-Batch-4 Sector Engines (`54` Tracked Files — `0` Changes Allowed):**
   - `banking/` (`11`), `consumer/` (`11`), `healthcare/` (`10`, no `index.ts`), `hospitality/` (`11`), `technology/` (`11`), plus `cross-sector/**` (`22`, incl. `ScreenProducerAdapter.ts` @ `2bb7864f930699b16789bbd0ac971a5a342fad67`).
   - **Invariant:** Zero edits, deletions, renames, or additions anywhere in these `5` folders or `cross-sector/**`.
2. **Eight Batch 4 Sector Engines (`87` Existing Tracked Files — `100%` Byte-Identical):**
   - `auto`, `energy`, `industrials`, `insurance`, `materials`, `telecom`, `utilities` (`11` files each) and `capital-markets` (`10` files, no `index.ts`).
   - File prefixes inside each directory: `automobile-`, `capital-markets-`, `energy-`, `industrials-`, `insurance-`, `materials-metals-`, `telecommunications-`, `utilities-`.
3. **Actual JSON Layout (`4` JSONs per Sector, Not `5` — Reconciling Docket `§2`):**
   - Every directory under `src/sector-engines/<sector>/` contains **4** JSON files (`*-calibration-1.0.0.json`, `*-expected-outputs-1.0.0.json`, `*-golden-reference-1.0.0.json`, `*-validation-fixtures-1.0.0.json`) and **no** `*-replay-dataset-*.json` (`replay-e2e.test.ts` uses golden + expected JSONs; `ies-010..015` replay datasets are frozen `ies-*` artifacts). Proposed `Choice 4a` mirrors that exact `4`-JSON layout for `2.0.0` and places any standalone `v2.0.0` replay baseline dataset in `iips-platform/tests/integration/fixtures/` (outside `A13`).
4. **Reused Unchanged Modules vs. Required Additive `*V2.ts` Modules:**
   - **Reused Read-Only (`0` changes):** All `8` `*Metrics.ts` files (`*EngineV2.ts` / `*ScoreEngineV2.ts` define additive `*InputV2` types internally making NA fields optional alongside guard fields without adding NA rules beyond ratified `Part B`) and `7` of `8` `*Decision.ts` files (`auto`, `capital-markets`, `energy`, `industrials`, `insurance`, `materials`, `utilities` retain identical `v1.0.0` override/verdict logic; `CapitalMarketsDecision.ts:L41–43` already skips `severe-aum-outflow` cleanly when `CM-002` is `undefined`, and `AutoDecision.ts` preserves `leverageAlert = 3.5` across `oem` and `supplier` per `PA-B4-CAL-055`).
   - **Telecom Decision Exception:** Only `TelecomDecisionV2.ts` is added (`debtEbitda >= alert` at uniform `5.5×` per ratified `PA-B4-CAL-051` vs `v1.0.0` `>`).
   - **Evidence Modules (`8` required `*EvidenceV2.ts`):** All `8` existing `*Evidence.ts` hardcode `engineVersion: '1.0.0'`, requiring `8` additive `*EvidenceV2.ts` modules emitting `engineVersion: '2.0.0'` and `IES-xxx v2.0` provenance.
5. **`C-BARREL-V2` Zero-Barrel Adoption (`Choice 2a` — Exact `65` Core Files, NOT `73`):**
   - Direct search across `iips-platform/src/`, `iips-platform/tests/`, `iips-cross-sector/`, and `frontend/` confirms **0** files import `sector-engines/<sector>/index.ts` (`EngineRegistry.ts`, `EngineApiAdapter.ts`, `ScreenProducerAdapter.ts`, and integration tests import `*Engine.ts` directly; `capital-markets/` has no `index.ts`).
   - **Binding Manifest Policy (`Choice 2a`, Zero Barrels):** Keep all `7` existing `v1.0.0` `index.ts` files (`auto`, `energy`, `industrials`, `insurance`, `materials`, `telecom`, `utilities`) **100% byte-identical**, and **add zero `indexV2.ts` files**. `EngineApiAdapter.ts` imports each `*EngineV2.ts` directly. **Exact additive manifest count = `65` core files (`32` `.json` + `33` `.ts`), not `73`.**

### A.2 Complete File-by-File Engine Manifest Across the `8` Batch 4 Directories (`65` Core Files Exact)

> **Manifest Count Proof:**
> - **`7` sectors** (`auto`, `capital-markets`, `energy`, `industrials`, `insurance`, `materials`, `utilities`) × (`4` `.json` + `4` `.ts` [`*CalibrationV2`, `*ScoreEngineV2`, `*EvidenceV2`, `*EngineV2`]) = **`56`** files
> - **`1` sector** (`telecom`) × (`4` `.json` + `5` `.ts` [`*CalibrationV2`, `*ScoreEngineV2`, **`TelecomDecisionV2`**, `*EvidenceV2`, `*EngineV2`]) = **`9`** files
> - **Total `A13_B4_V2_ADDITIONS` = `56 + 9 = 65` core files (`32` `.json` + `33` `.ts`), `0` `indexV2.ts` files, `0` edits to the `87` existing files.**

1. **`telecom/` (`IES-016`, `PA-B4-CAL-051`) — `11` Existing Byte-Identical, `9` Additive Core Files:**
   - `telecommunications-{calibration,golden-reference,expected-outputs,validation-fixtures}-2.0.0.json` (`4` JSONs: uniform `leverageAlert: 5.5` across `integrated`/`wireless`/`wireline`, `>= 5.5` boundary, negative/non-finite `TL-005` fail-closed fixtures).
   - `calibration/TelecomCalibrationV2.ts`, `scoring/TelecomScoreEngineV2.ts` (rejects `< 0`/non-finite `TL-005`; enforces `PA-B4-NA-GUARD` with `notApplicableFields` strictly `[]` — zero NA rules exist on Telecom; `PA053` `TL-007` remains excluded as a separate conditional/removable scope item per `§D.2`), `decision/TelecomDecisionV2.ts` (`debtEbitda >= alert`), `evidence/TelecomEvidenceV2.ts`, `TelecomEngineV2.ts` (reuses `TelecomMetricsEvaluator` unchanged).
2. **`auto/` (`IES-017`, `PA-B4-CAL-055`, `PA-B4-NA-01`) — `11` Existing Byte-Identical, `8` Additive Core Files:**
   - `automobile-{calibration,golden-reference,expected-outputs,validation-fixtures}-2.0.0.json` (`4` JSONs: `Candidate 55-A` `AU-002` `[0, 100]`/`>100%` fail-closed `Option 4-A`, supplier `AU-002` required `Option 5-A`, `PA-B4-NA-01 Candidate AU-A` supplier fixtures; top-level `weights` & `growth = 0.50` preserved across `oem` and `supplier`).
   - `calibration/AutoCalibrationV2.ts`, `scoring/AutoScoreEngineV2.ts` (`PA-B4-NA-01 Candidate AU-A` governed by `subSegment`: `quality = 100% AU-005`, omit `valuation` `÷ 0.90`; `PA-B4-NA-GUARD` rejecting `'AU-002'`; preserves uniform top-level `weights` across `oem` and `supplier` per `PA-B4-CAL-055`; **preserves Option-A explicit left-to-right `for`-loop verbatim**), `evidence/AutoEvidenceV2.ts`, `AutoEngineV2.ts` (reuses `AutoMetricsEvaluator` & `AutoDecision` [`leverageAlert = 3.5`] unchanged; omits synthetic `'AU-001': 0` snapshot entry on NA).
3. **`materials/` (`IES-020`, `PA-B4-CAL-059`, `PA-B4-NA-10`) — `11` Existing Byte-Identical, `8` Additive Core Files:**
   - `materials-metals-{calibration,golden-reference,expected-outputs,validation-fixtures}-2.0.0.json` (`4` JSONs: `59-Scale-A` `mm002ByCommodity` in `kt` for `steel`/`cement`/`aluminium`, `59-Div-1` `diversified` NA, `59-Pillar-1` `valuation = 1.00 * MM-008`, `> 500,000 kt` plausibility warning).
   - `calibration/MaterialsCalibrationV2.ts`, `scoring/MaterialsScoreEngineV2.ts` (`59-Scale-A`, `59-Div-1` / `PA-B4-NA-10` governed strictly by `subsegment === 'diversified'` and never by `archetype`, `59-Pillar-1`, plausibility warning, `PA-B4-NA-GUARD`), `evidence/MaterialsEvidenceV2.ts`, `MaterialsEngineV2.ts` (reuses `MaterialsMetricsEvaluator` & `MaterialsDecision` unchanged; emits `warnings` / `notApplicableFields`).
4. **`capital-markets/` (`IES-008`, `PA-B4-NA-02`) — `10` Existing Byte-Identical (no `index.ts`), `8` Additive Core Files:**
   - `capital-markets-{calibration,golden-reference,expected-outputs,validation-fixtures}-2.0.0.json` (`4` JSONs: `version: "2.0.0"`, non-AMC `CM-002` `PA-B4-NA-02` & fail-closed AMC fixtures; `CM-001` `ALWAYS` intact).
   - `calibration/CapitalMarketsCalibrationV2.ts`, `scoring/CapitalMarketsScoreEngineV2.ts` (`PA-B4-NA-02` governed by `subSegment` + `PA-B4-NA-GUARD`: strips neutral `60`/`50` fallbacks; `growth = r2(bandShare(CM-006))` on authorized non-AMC NA; `severe-aum-outflow` skipped cleanly), `evidence/CapitalMarketsEvidenceV2.ts`, `CapitalMarketsEngineV2.ts` (reuses `CapitalMarketsMetrics` & `CapitalMarketsDecision` unchanged).
5. **`energy/` (`IES-011`, `PA-B4-NA-03`) — `11` Existing Byte-Identical, `8` Additive Core Files:**
   - `energy-{calibration,golden-reference,expected-outputs,validation-fixtures}-2.0.0.json` (`4` JSONs: `version: "2.0.0"`, non-upstream `liftingCost` `PA-B4-NA-03` & `upstream` throw fixtures; `reserveReplacement` `ALWAYS` intact).
   - `calibration/EnergyCalibrationV2.ts`, `scoring/EnergyScoreEngineV2.ts` (`PA-B4-NA-03` governed by `segment` + `PA-B4-NA-GUARD`: `quality = r1h2e(sRr)` on authorized non-upstream NA; keeps `upstream` throw), `evidence/EnergyEvidenceV2.ts`, `EnergyEngineV2.ts` (reuses `EnergyMetricsEvaluator` & `EnergyDecision` unchanged).
6. **`industrials/` (`IES-014`, `PA-B4-NA-04`) — `11` Existing Byte-Identical, `8` Additive Core Files:**
   - `industrials-{calibration,golden-reference,expected-outputs,validation-fixtures}-2.0.0.json` (`4` JSONs: `version: "2.0.0"`, **preserves closed `6`-segment enum unchanged** per Part B `§5.2`; `transportation` `backlog` `NA` fixtures).
   - `calibration/IndustrialsCalibrationV2.ts`, `scoring/IndustrialsScoreEngineV2.ts` (`PA-B4-NA-04` + `PA-B4-NA-GUARD` with whitelist **strictly `['backlog']`** — **`aftermarketShare` excluded** unless separately authorized by explicit PA record: governed strictly by `subsegment` [`transportation` NA only; `distributor`/`logistics`/`trading` unresolved per Part B `§5.2`; `archetype` validated independently for `archetypeRisk` and never accepted for `backlog` NA]; passes `metric('IM-006')` `null` on authorized `NA` so `growth` renorms over `IM-010 (0.35/0.60) + IM-002 (0.25/0.60)` without `NaN`), `evidence/IndustrialsEvidenceV2.ts`, `IndustrialsEngineV2.ts` (reuses `IndustrialsMetricsEvaluator` & `IndustrialsDecision` unchanged).
7. **`insurance/` (`IES-007`, `PA-B4-NA-05/06`) — `11` Existing Byte-Identical, `8` Additive Core Files:**
   - `insurance-{calibration,golden-reference,expected-outputs,validation-fixtures}-2.0.0.json` (`4` JSONs: `version: "2.0.0"`, paired non-life `IM-003` + `IM-004` `NA` & partial-declaration rejection fixtures; `IM-005` `ALWAYS` intact).
   - `calibration/InsuranceCalibrationV2.ts`, `scoring/InsuranceScoreEngineV2.ts` (`PA-B4-NA-05/06` governed by `subSegment` + `PA-B4-NA-GUARD`: strips neutral `50` & `apeRaw(0)`; omits `growth` `0.20` and renorms 4 pillars `÷ 0.80` when both `IM-003` & `IM-004` are authorized `NA`; rejects single-metric partial omission), `evidence/InsuranceEvidenceV2.ts`, `InsuranceEngineV2.ts` (reuses `InsuranceMetrics` & `InsuranceDecision` unchanged; clean omitted-pillar metadata).
8. **`utilities/` (`IES-012`, `PA-B4-NA-07`, `PA-B4-NA-08`) — `11` Existing Byte-Identical, `8` Additive Core Files:**
   - `utilities-{calibration,golden-reference,expected-outputs,validation-fixtures}-2.0.0.json` (`4` JSONs: `version: "2.0.0"`, **preserves canonical `5`-segment enum unchanged** per Part B `§5.2`; `ipp-merchant` `NA-07+NA-08` & non-DISCOM `NA-08` fixtures).
   - `calibration/UtilitiesCalibrationV2.ts`, `scoring/UtilitiesScoreEngineV2.ts` (`PA-B4-NA-07 Candidate 24-B` & `PA-B4-NA-08` governed by `segment`: omits `growth` `÷ 0.75` for `ipp-merchant`; renorms `quality = r1h2e((0.40*sOm + 0.30*sFfo)/0.70)` for non-DISCOM segments in the closed `5`-enum; keeps throws for regulated `UM_RAB` & DISCOM `UM_SAIDI` / unresolved `regulated-electric`), `evidence/UtilitiesEvidenceV2.ts`, `UtilitiesEngineV2.ts` (reuses `UtilitiesMetricsEvaluator` & `UtilitiesDecision` unchanged; excludes `NA` `rateBaseGrowth`/`saidi` from snapshot).

---

## Section B. Exact Integration Scope, `CERTIFIED_ENGINES_V2` Lifecycle, Mixed-Version Dispatch, Rule-Specific Selectors & `NA`-Guard Delivery

### B.1 `iips-platform/src/integration/index.ts` (Inspection-Only — `0` Edits)

- Git blob `0544cbbd77782bfee0fe306400fd48518b5fc484` exports `export * from './EngineRegistry'` and `export * from './EngineApiAdapter'`. **Zero edits permitted** (`export *` propagates all additive `EngineRegistry`/`EngineApiAdapter` symbols automatically).

### B.2 `EngineRegistry.ts` (`M`-Only) & `CERTIFIED_ENGINES_V2` Governance Lifecycle

- **Baseline Pin (`5ca181c7`):** `100644 d3202055a78791d7907f3950cbb423fc404990cf`
- **Preserved `v1.0.0` Registry & Behavior (`100%` Invariant):**
  - `EngineRegistryEntry`, `CERTIFIED_ENGINES` (`13` entries in exact IES order `IES-006..017, IES-020`, `engineVersion: '1.0.0'`, `calibrationVersion: '1.0.0'`, `calibrationProfile: '*-calibration-1.0.0'`), `isCertifiedEngine()`, `getEngineEntry()`, `getIesForEngine()`, `getEngineForSector()`, `TAXONOMY_RESOLVED`, and `assertNotTaxonomyResolved()` remain **100% unchanged**.
- **Reconciliation of `CERTIFIED_ENGINES_V2` with Pending `PA-B4-VER-01` & `[E2E-028]` (`implemented/verified/evidenced != certified`):**
  - Existing `EngineRegistry.ts` carries no `status` field on `CERTIFIED_ENGINES`, and `[E2E-028]` (`replay-e2e.test.ts:L221–228`) + `EngineRegistry.ts:L7–12` enforce that **implemented/verified/evidenced ≠ certified** until formal governance certification completes.
  - Additive `EngineRegistryEntryV2` (extending `EngineRegistryEntry` without changing `CERTIFIED_ENGINES` entries) **must** encode an explicit three-stage `verificationStatus` lifecycle:

```ts
export type EngineV2VerificationStatus =
  | 'PENDING_VERIFICATION'
  | 'VERIFIED'
  | 'CERTIFIED';

export interface EngineRegistryEntryV2 extends EngineRegistryEntry {
  readonly engineVersion: '2.0.0';
  readonly calibrationVersion: '2.0.0';
  readonly verificationStatus: EngineV2VerificationStatus;
  readonly verificationGate: 'PA-B4-VER-01';
  readonly frozenBaseline: string; // 'PENDING PA-B4-VER-01' until Stage-2 freeze; 'IES-xxx v2.0.0' upon PA-B4-VER-01 PASS
}
```

| Lifecycle Stage | `verificationStatus` Value in `CERTIFIED_ENGINES_V2` | `freezeManifest` / `readinessCertificate` / `listEngines('2.0')` Freshness | Permitted Usage & Exact Promotion Trigger |
|---|---|---|---|
| **1. Pre-Verification (Initial Authorized Implementation, Before `VER-01` Evidence)** | **`'PENDING_VERIFICATION'`** *(Required initial state — NEVER `'certified'`)* | `freezeManifest: 'PENDING PA-B4-VER-01 — Batch 4 v2.0.0 addendum'`; `readinessCertificate: 'PENDING PA-B4-VER-01 (NP-12 N4 full-history + v2 suites)'`; `listEngines('2.0').provenance.freshness = 'PENDING_VERIFICATION'` | **Permitted strictly for separately authorized implementation verification and test-harness execution only.** Must **never** be reported as `certified` or `FROZEN`, and **does NOT authorize live `W11` qualification or ordinary issuer execution** (`listEngines()` default `'1.0'` remains `13`, `freshness: 'FROZEN'`). |
| **2. Technical Verification Complete (`VERIFIED`)** | **`'VERIFIED'`** | Updated with exact Stage-2 test evidence receipts while preserving `readinessCertificate: 'PENDING PA VER-01 RATIFICATION'` | **Trigger:** All `PA-B4-VER-01` engineering evidence passes (`tsc`, `v1.0.0` `E2E-025/028/029` + Track 3 + investment suites, new `v2.0.0` golden/replay/`NA-GUARD` suites, **and** full-history `NP-12 N4` rerun against `5ca181c7...`). Still **NOT** `'CERTIFIED'` and still does **not** authorize live `W11` / ordinary issuer execution until PA signs off `VER-01: PASS` and qualification/provenance gates clear. |
| **3. Formal Certification Promotion (`CERTIFIED`)** | **`'CERTIFIED'`** | Finalized `freezeManifest`, `readinessCertificate`, `frozenBaseline: 'IES-xxx v2.0.0'`, Stage-2 SHA-1 `approvedBlob` freeze pins (`Choice 3a`), `listEngines('2.0').provenance.freshness = 'FROZEN'` | **Trigger (Sole Permitted Path to `'CERTIFIED'`):** Formal PA ratification event **`PA-B4-VER-01: PASS`** (distinct from approving `VER-01` acceptance criteria!) authorizing Stage-2 `approvedBlob` freeze. Even when `'CERTIFIED'`, **`PA-B4-QUAL-01` / `CR-7`** keeps all affected sectors blocked from live `W11` qualification or ordinary issuer execution until remaining inputs and W05 provenance clear. |

- **Exact Additive Scope in `EngineRegistry.ts`:**
  - Export **`CERTIFIED_ENGINES_V2: readonly EngineRegistryEntryV2[]`** (`8` Batch 4 engines only, initially `verificationStatus: 'PENDING_VERIFICATION'`).
  - Export additive lookups: **`isRegisteredEngineV2(engineId)`**, **`getEngineEntryV2(engineId)`**, **`getEngineForSectorV2(sectorFamily)`**, **`getEngineEntryByVersion(engineId, engineVersion = '1.0.0')`** (and compatibility helper `isCertifiedV2Engine(engineId)` returning `true` **only** if `verificationStatus === 'CERTIFIED'`).
  - **Prohibited:** Zero changes to `CERTIFIED_ENGINES`, zero `v2.0.0` entries for the `5` non-Batch-4 engines, zero relaxation of `assertNotTaxonomyResolved()`, and zero imports from `src/investment/**`.

---

### B.3 `EngineApiAdapter.ts` (`M`-Only) & `C-REG-V2-SCOPE` Mixed-Version Dispatch (Amended `Option 5a`)

- **Baseline Pin (`5ca181c7`):** `100644 99ccf7f27a0febfda5ba09d17b8c678066e39a7e`
- **Invariant `apiVersion: '1.0'` Behavior:** `listEngines()` (no arg / `'1.0'`) returns exact `13 × 1.0.0` entries (`freshness: 'FROZEN'`); `execute({ apiVersion: '1.0', ... })` builds exact LTS runtime (`FixedClock`, `DeterministicIdProvider`, `SnapshotService(..., 'snapshot-1.0')`, `RuntimeCoordinator`, `Transport`), instantiating `ENGINE_FACTORY` (`13 × 1.0.0`); `apiVersion: '1.0'` rejects any `v2.0.0`-only guard properties (`notApplicableFields`, `subSegment`, `archetype`, `__naGuard`) with `422`.

#### Explicit Mixed-Version Dispatch Specification & Execution Scope Limit (Amended `Choice 5a`, `C-REG-V2-SCOPE`)

`CERTIFIED_ENGINES_V2` contains strictly the **`8`** Batch 4 engines (`v2.0.0`). Because `W10/W11` verification harnesses and future portfolios span all `13` sectors (`8` Batch 4 + `5` non-Batch-4), mixed-version routing follows **explicit, pre-declared deterministic dispatch** — strictly separated from both live qualification and prohibited silent fallback:

1. **Execution Status Boundary (Critical Clarification):**
   - Mixed-version routing under amended **`Option 5a`** (`8` Batch 4 sectors -> `v2.0.0`, `5` non-Batch-4 sectors -> `v1.0.0`) is **initially permitted ONLY for separately authorized implementation verification and test-harness execution (`PA-B4-VER-01` verification scope)**.
   - It **does NOT authorize live `W11` qualification or ordinary issuer execution** while `PA-B4-VER-01`, `PA-B4-QUAL-01`, `CR-7` (including W05 provenance, `ALWAYS`-field gaps, and Batches 5–6 exclusions) remain outstanding.
2. **Single-Engine Explicit API Calls (`EngineApiAdapter.execute`):**
   - Caller must declare `apiVersion: '1.0'` or `apiVersion: '2.0'`.
   - If `apiVersion === '2.0'` AND `req.engineId` is one of the **`5` non-Batch-4 `1.0.0`-only engines** (`sector.banking`, `sector.consumer`, `sector.healthcare`, `sector.hospitality`, `sector.technology`), `validateRequest` throws **`ApiValidationError(422, 'unsupported-api-version: 2.0')`** (preserving `E2E-025` `engine-api-integration.test.ts:L100–103` verbatim with `0` test edits under `Choice 1a`).
   - If `req.engineId` is **unknown** (not in `CERTIFIED_ENGINES` and not in `CERTIFIED_ENGINES_V2`, e.g., `'sector.unknown'`), `execute()` returns `state: 'DENIED'`, `reason: 'uncertified-capability'`, `ies: 'UNKNOWN'`, `engineVersion: '0.0.0'` for both `'1.0'` and `'2.0'`.
3. **Pre-Declared Deterministic Mixed-Version Dispatch for Verification/Harness Runs (Batch 4 = `v2.0.0`, Non-Batch-4 = `v1.0.0`):**
   - **Precondition:** Default `W10/W11` behavior stays `100%` `v1.0.0` across all `13` sectors. Mixed-version routing activates **only** when the caller explicitly opts in for verification/test-harness execution (`engineVersionMode: 'BATCH4_V2_MIXED'` / `TRACKED_ENGINE_PROFILES_BATCH4_V2`).
   - **Engine & Version Selection Rule (A Priori by Sector Registry Membership):**
     - W10 selects **one deterministic `EngineQualificationProfile` per `issuer.sector` before execution begins**:
       - If `issuer.sector` belongs to the `8` Batch 4 sectors -> resolved profile is **`engineVersion: '2.0.0'`** (`CERTIFIED_ENGINES_V2`), dispatching with **`apiVersion: '2.0'`**.
       - If `issuer.sector` belongs to the `5` non-Batch-4 sectors -> resolved profile is its existing **`engineVersion: '1.0.0'`** (`CERTIFIED_ENGINES`), dispatching with **`apiVersion: '1.0'`**.
     - W11 `certifiedEngineExecutor` reads the pre-declared `plan.engineVersion` stamped on `EngineExecutionPlan` and sends `apiVersion: '2.0'` exclusively when `plan.engineVersion === '2.0.0'`, and `apiVersion: '1.0'` exclusively when `plan.engineVersion === '1.0.0'`.
   - **Why Declared Routing Is Distinct from Prohibited Silent Fallback:**
     - **Declared routing** binds `(sector -> registry -> targetVersion)` statically in W10 `EngineQualification`, W11 `EngineExecutionPlan`, and `EngineExecutionRecord` *before* any engine executes, strictly because non-Batch-4 sectors have no `v2.0.0` implementation (`CERTIFIED_ENGINES_V2` has 8 entries by governance rule).
     - **Prohibited silent fallback** would be attempting a Batch 4 `v2.0.0` call and falling back to `v1.0.0` when `v2.0.0` fails, throws, or refuses inputs.
   - **Response & Execution Provenance:**
     - Every `EngineApiResponseV2` / `EngineExecutionRecord` records the **actual executed** `apiVersion` (`'2.0'` or `'1.0'`), `engineVersion` (`'2.0.0'` or `'1.0.0'`), `calibrationProfile` (`*-2.0.0` or `*-1.0.0`), `calibrationVersion` (`'2.0.0'` or `'1.0.0'`), `verificationStatus` (`PENDING_VERIFICATION`/`VERIFIED`/`CERTIFIED` for `2.0.0`; `'CERTIFIED'`/`Program v1.1` for `1.0.0`), `notApplicableFields`, `omittedPillars`, and `warnings`. A `1.0.0` holding inside a mixed-version run **always** reports `engineVersion: '1.0.0'` / `apiVersion: '1.0'` in its record — never masquerading as `2.0.0`.
   - **Missing-Engine & Absolute Zero-Retry / Zero-Fallback Invariant:**
     - Sector absent from both registries -> W10/W11 refuses (`NO_ENGINE_FOR_SECTOR` / `ENGINE_NOT_CERTIFIED`); `EngineApiAdapter` returns `state: 'DENIED'` (`reason: 'uncertified-capability'`).
     - Batch 4 `engineId` present in `CERTIFIED_ENGINES_V2` but absent from `ENGINE_FACTORY_V2` -> throws / returns `state: 'FAILED'` (`reason: 'factory-missing'`); **never** resolves via `ENGINE_FACTORY` (`1.0.0`).
     - If a `v2.0.0` Batch 4 engine fails W10 qualification (`NOT_QUALIFIED`), W11 preparation (`ENGINE_INPUT_UNAUTHORIZED`), `PA-B4-NA-GUARD` validation (`400`/`422`), plugin load (`FAILED`), or engine execution (`FAILED`/exception), execution terminates immediately (`state: 'FAILED'` on `EngineApiResponse`, `record: null` on `ExecuteIssuerResult`). **Zero fallback or retry via `v1.0.0` `ENGINE_FACTORY` is permitted under any condition.**

---

### B.4 `PA-B4-NA-GUARD`, Rule-Specific Classification Selectors & Metadata Delivery

#### 1. Contract Proof (`0` Changes to `PluginContract.ts`, `RuntimeCoordinator.ts`, `PluginLoader.ts`, `SnapshotService.ts`, `ReplayService.ts`)

Direct verification of the runtime pipeline proves end-to-end delivery without altering any frozen framework file:

| Pipeline Hop | Verified Code Contract | How `notApplicableFields`, `subSegment`/`segment`/`subsegment`, and `archetype` Travel Safely |
|---|---|---|
| **1. `W11` (`execute.ts`, `types.ts` — non-A13) -> `EngineApiAdapter` (`A13` `M`-only)** | `EngineExecutionPlan` (`inputs.ts`) emits `engineVersion`, `notApplicableFields`, and issuer `subSegment` / `archetype`; `certifiedEngineExecutor` (`execute.ts`, non-A13) passes them on `EngineApiRequestV2` (optional extension preserving `v1.0.0` 3-field stubs). | Explicit typed DTO fields on `EngineApiRequestV2`: `notApplicableFields?: readonly string[]`, `subSegment?: string`, `archetype?: string`. (`apiVersion: '1.0'` rejects all three.) |
| **2. `EngineApiAdapter` -> `RuntimeCoordinator.execute(engineId, req)` (`RuntimeCoordinator.ts:L62–72` — FROZEN)** | `PluginContract.ts:L26–29` defines `ExecutionRequest = { readonly requestId: string; readonly inputs: Readonly<Record<string, unknown>> }`. `RuntimeCoordinator.execute` stores `request` in `this.activeExecution` (`L65`) and forwards `request` unmodified to `PluginLoader.execute(engineId, request)` (`L42–53`) -> `*EngineV2.execute(ctx, request)`. | `EngineApiAdapter` (`apiVersion: '2.0'`) validates & normalizes guard metadata and rule-specific selectors first, rejects caller-supplied `__naGuard` / `__engine_*`, and constructs a shallow-cloned `ExecutionRequest` carrying **`inputs.__naGuard`** (`JSON`-serializable object `{ schemaVersion: 'b4-na-guard/2.0.0', subSegment, archetype, notApplicableFields }`). |
| **3. `*EngineV2.execute` -> `SnapshotService.create` (`SnapshotService.ts:L52–62` — FROZEN)** | All `8` Batch 4 engines call `runtime.recordSnapshot(engineId, metrics, scores, verdict)` (4 args -> uses `activeExecution.request.inputs`). **`SnapshotService.ts:L53` skips any key starting with `'__engine_'` (`!key.startsWith('__engine_')`)!** | **Because `__naGuard` does NOT start with `'__engine_'`**, `SnapshotService` persists `snapshot.provenance['input.__naGuard'] = JSON.stringify(...)` verbatim. Meanwhile, each `*EngineV2` builds `metrics` explicitly with real numeric metrics only, so `__naGuard` and omitted `NA` fields never pollute `snapshot.metrics` or `0`-coalesce. |
| **4. `ReplayService.replay` (`ReplayService.ts:L154–166` — FROZEN) -> `*EngineV2.execute`** | `ReplayService.extractExecutionContext` parses every `provenance['input.<key>']` back into `inputs[key]` and re-invokes `this.plugins.execute(engineId, { requestId, inputs })`. | `inputs.__naGuard` round-trips identically through replay! For direct `RuntimeCoordinator`/`PluginLoader` unit tests (outside `EngineApiAdapter`), `*EngineV2` **defense-in-depth** also runs the exact same rule-specific normalization & contradiction validator directly over `request.inputs`. |

#### 2. Import-Boundary Architecture (`constraints.test.ts` & Zero Reverse Coupling)

- **`iips-platform/tests/investment/constraints.test.ts` (`L76–84`):** Prohibits `src/investment/**/*.ts` from importing `sector-engines|frontend/|reports/|np04|governed-persistence` (`src/investment/**` imports only relative `.` modules or `../../integration/{EngineRegistry,EngineApiAdapter}`).
- **Strict Zero-Coupling Fence (`integration/` & `sector-engines/` -> `investment/` Prohibited):** Neither `EngineRegistry.ts`, `EngineApiAdapter.ts`, nor any `*EngineV2.ts` / `*ScoreEngineV2.ts` may import `resolve.ts` or any file under `iips-platform/src/investment/**` (otherwise `investment/ -> integration/ -> investment/` creates an inverse/circular architectural dependency across the A13 boundary).
- **Deterministic Local Normalization (`0` Cross-Layer Imports):** `EngineApiAdapter.ts` (and pure self-contained validators inside `*ScoreEngineV2.ts` / `*EngineV2.ts`) implements the exact pure normalization helper locally (`raw.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || null`), matching `resolve.ts:L2229–2237` character-for-character while preserving zero `integration -> investment`, zero `sector-engines -> investment`, and zero `investment -> sector-engines` imports.

#### 3. Rule-Specific Classification Selector Matrix & `PA-B4-NA-GUARD` Whitelist (No Inferred NA Rules; No Universal `subSegment` Requirement)

- **`aftermarketShare` Removal (Review Correction #2):** Ratified `PA-B4-NA-04` authorizes `sector.industrials::backlog` (`PA 038`) only. **`aftermarketShare` (`PA 039`, `mapping.ts:L1880–1903`) is EXCLUDED from `sector.industrials` `notApplicableFields` in `PA-B4-NA-GUARD` (`v2.0.0`)** unless a separate explicit PA authority record ratifies it for `v2.0.0` (its Batch 3 `v1.0.0` `SAFE_RENORM_OR_IGNORED` rule remains untouched on `v1.0.0`; no NA rule is inferred from `IndustrialsMetrics.ts`).
- **Rule-Specific Selector Governance (Review Correction #3):** Replacing any blanket rule that every NA declaration universally requires a single `subSegment` field, **validation is rule-specific and engine-specific**: when `notApplicableFields` is empty (`[]` or omitted, e.g. Telecom or fully-populated issuers), NA selector checks are not triggered (while engines requiring scoring selectors like `Energy.segment`, `Utilities.segment`, `Industrials.subsegment`+`archetype`, `Materials.subsegment`+`archetype` still validate their scoring inputs); when any NA rule `r` is triggered, the exact selector governed by `r` (`subSegment` vs `segment` vs `subsegment`) MUST be present, normalized, within Part B's canonical vocabulary, and inside `r.notApplicableSubsectors` — **never** confusing `archetype` with `subsegment` / `subSegment`:

| Engine (`sector.*`) | Approved `PA-B4-NA-GUARD` `notApplicableFields` Whitelist (`v2.0.0`) | Exact Governing Selector & Aliases for Each NA Rule | `archetype` Governance & Special Engine Classification Rules (`v2.0.0`) |
|---|---|---|---|
| **`sector.auto`** (`PA-B4-NA-01`, `PA-B4-CAL-055`) | **`['AU-001']`** *(`'AU-002'` banned per `PA055 Option 5-A`; `PA-B4-NA-09` unused)* | **`subSegment`** (canonical `IssuerRecord.subSegment` via `req.subSegment` or `inputs.subSegment`/`inputs.subsegment`/`inputs.segment` — `AutoMetrics` has no selector input field). **Applicable:** `['oem']`. **NA:** `['supplier', 'auto-component', 'auto-components', 'components', 'tier-1', 'tier-2']`. | **`archetype`:** Not used (`null`/omitted). **Explicit Auto Supplier Resolution:** `subSegment` governs **solely** `AU-001` applicability (`PA-B4-NA-01`). Under ratified `PA-B4-CAL-055`, `AU-002` stays applicable to **both** `oem` and `supplier`, and `AutoScoreEngineV2` / `AutoDecision` **preserve uniform top-level `weights` (`growth: 0.18`) and `leverageAlert = 3.5` across `oem` and `supplier`** (`segments.supplier` weights and leverage-alert plumbing remain deferred!). |
| **`sector.capital-markets`** (`PA-B4-NA-02`) | **`['CM-002']`** | **`subSegment`** (canonical `IssuerRecord.subSegment` via `req.subSegment` or `inputs.subSegment`/`inputs.subsegment`/`inputs.segment` — `CapitalMarketsMetrics` has no selector input field). **Applicable:** `['asset-management', 'amc', 'asset-manager', 'mutual-fund']`. **NA:** `['brokerage', 'broking', 'investment-banking', 'infrastructure', 'exchange', 'depository', 'distribution-wealth', 'wealth-management', 'wealth']`. | **`archetype`:** Not used (`null`/omitted). `CM-001` (`Batch 5 HOLD`) stays `ALWAYS` `REQUIRED` and is not bypassed by `NA-02`. |
| **`sector.energy`** (`PA-B4-NA-03`) | **`['liftingCost']`** | **`segment`** (`EnergyInput.segment`, mapped from `IssuerRecord.subSegment` via `ENERGY_FIELDS::segment`; must match `req.subSegment` if both supplied). **Applicable:** `['upstream']`. **NA:** `['integrated', 'midstream', 'downstream', 'renewables', 'utility']`. | **`archetype`:** Not used (`null`/omitted). `segment` and `commodityExposure` are required on every `Energy` execution (`EnergyScoreEngine` selects `segments[segment]`). `reserveReplacement` stays `ALWAYS` `REQUIRED`. |
| **`sector.industrials`** (`PA-B4-NA-04`, Part B `§5.2`) | **`['backlog']`** *(Strictly `backlog` only — **`aftermarketShare` REMOVED**)* | **`subsegment`** (`IndustrialsInput.subsegment`, mapped from `IssuerRecord.subSegment` via `INDUSTRIALS_FIELDS::subsegment`; must match `req.subSegment` if both supplied). **Part B `§5.2` Closed `6`-Segment Enum ONLY:** `['capital-goods', 'aero-defense', 'transportation', 'eandc', 'electrical-equipment', 'diversified']`. **Resolvable NA:** `['transportation']` only (`'distributor'`, `'logistics'`, `'trading'` remain **`FIELD_SELECTOR_UNRESOLVED` / fail closed** until explicit PA authority!). **Order-book applicable:** `['capital-goods', 'aero-defense', 'eandc', 'electrical-equipment', 'diversified']`. | **Explicit `archetype` vs. `subsegment` Isolation:** `IndustrialsInput.archetype` is an **independent `5`-enum (`oem \| aftermarket \| epc \| distributor \| diversified`)** governing `archetypeRisk[archetype]` ONLY. **`archetype` MUST NEVER govern `PA-B4-NA-04` or override `subsegment`** (e.g., `subsegment: 'electrical-equipment'`, `archetype: 'distributor'` — like `IN-005` — MUST fail closed if declaring `backlog` in `notApplicableFields`!). Both `subsegment` and `archetype` are independently validated against their own closed enums on every `Industrials` call. |
| **`sector.insurance`** (`PA-B4-NA-05/06`) | **`['IM-003', 'IM-004']`** *(Valid ONLY as complete pair)* | **`subSegment`** (canonical `IssuerRecord.subSegment` via `req.subSegment` or `inputs.subSegment`/`inputs.subsegment`/`inputs.segment` — `InsuranceMetrics` has no selector input field). **Applicable:** `['life', 'life-insurance', 'life-insurer']`. **NA (paired only):** `['general', 'general-insurance', 'property-casualty', 'p-c', 'pc', 'health', 'health-insurance', 'reinsurance', 'reinsurer', 'multi-line', 'composite-non-life']`. | **`archetype`:** Not used (`null`/omitted). Single-metric `['IM-003']` or `['IM-004']` without its pair fails closed (`422 paired-na-fields-required`). `IM-005` (`Persistency`) stays `ALWAYS` `REQUIRED`. |
| **`sector.utilities`** (`PA-B4-NA-07`, `PA-B4-NA-08`, Part B `§5.2`) | **`['rateBaseGrowth', 'saidi']`** | **`segment`** (`UtilitiesInput.segment`, mapped from `IssuerRecord.subSegment` via `UTILITIES_FIELDS::segment`; must match `req.subSegment` if both supplied). **Part B `§5.2` Closed `5`-Segment Enum ONLY:** `['regulated-electric', 'gas-distribution', 'water-utilities', 'ipp-merchant', 'multi-utility']`.<br>• **`rateBaseGrowth` (`NA-07`):** Resolvable NA = `['ipp-merchant']`; Applicable = `['regulated-electric', 'gas-distribution', 'water-utilities', 'multi-utility']`.<br>• **`saidi` (`NA-08`):** Resolvable NA = `['gas-distribution', 'water-utilities', 'ipp-merchant', 'multi-utility']`; `'regulated-electric'` remains **`SELECTOR_UNRESOLVED` / fail closed** on `saidi` per Part B `§5.2`; `'discom'`/`'generation'`/`'power-transmission'`/`'merchant'`/`'unregulated'`/`'ipp'` remain unresolved (`FIELD_SELECTOR_UNRESOLVED`). | **`archetype`:** Not used (`null`/omitted). `segment` and `regulatoryPosture` are required on every `Utilities` execution. |
| **`sector.materials`** (`PA-B4-NA-10`, `PA-B4-CAL-059`) | **`['MM-002']`** | **`subsegment`** (`MaterialsInput.subsegment`, mapped from `IssuerRecord.subSegment` via `MATERIALS_FIELDS::subsegment`; must match `req.subSegment` if both supplied). **Closed `4`-Segment `G1` Enum:** `['steel', 'cement', 'aluminium', 'diversified']`. **NA (`59-Div-1`):** `['diversified']` ONLY; **Applicable (`59-Scale-A`):** `['steel', 'cement', 'aluminium']`. | **Explicit `archetype` vs. `subsegment` Isolation:** `MaterialsInput.archetype` (`G2`: `integrated \| producer \| processor \| hybrid`) governs `archetypeRisk[archetype]` ONLY and **MUST NEVER grant `MM-002` `NOT_APPLICABLE`**. `steel`/`cement`/`aluminium` fail closed if `MM-002` is declared `NA`. |
| **`sector.telecom`** (`PA-B4-CAL-051`) | **`[]`** *(Zero NA rules)* | No `NA` rule exists (`subSegment` not required for NA gating; any non-empty `notApplicableFields` fails closed `422 unauthorized-na-field`). Optional `segment` (`integrated \| wireless \| wireline`) if supplied uses uniform `leverageAlert = 5.5` (`PA-B4-CAL-051`). | **`archetype`:** Not used (`null`/omitted). `PA053` (`TL-007`) is `REJECT AS UNIVERSAL REQUIREMENT` (excluded from Batch 4; awaits separate conditional/removable scope, not `PA-B4-NA-*`). |

#### 4. Contradiction Handling Matrix (Fail Closed `400` / `422` at `EngineApiAdapter` AND Re-Checked in `*EngineV2`)

1. **Cross-Key Selector Contradiction (Rule-Specific Aliases):** Collect all provided non-`undefined` values across the rule's subsector aliases (`req.subSegment`, `req.inputs.subSegment`, `req.inputs.subsegment`, `req.inputs.segment`) and separately across archetype aliases (`req.archetype`, `req.inputs.archetype`). Any non-string/non-null or whitespace-empty value -> `400`. Normalize non-null values via the local `normaliseClassification()` helper (`resolve.ts:L2229–2237` behavior); if any two aliases within the subsector group differ, or any two within the archetype group differ -> **fail closed (`422 classification-contradiction`)**. **Never merge or compare `archetype` against `subSegment`/`subsegment`.**
2. **Value + `notApplicableFields` Contradiction:** If any `f ∈ notApplicableFields` has `req.inputs[f] !== undefined` (even `null`, `0`, `NaN`, or `''`) -> **fail closed (`422 na-field-value-contradiction`)**.
3. **Closed-Whitelist, Duplicate & Case Errors in `notApplicableFields`:** Duplicates, empty strings, non-strings -> `400`; unlisted or wrong-case field IDs (e.g., `'au-001'`, `'AU-002'`, `'aftermarketShare'`, `'ebitdaMargin'`, or any entry on `sector.telecom`) -> **fail closed (`422 unauthorized-na-field`)**.
4. **Rule-Specific Selector Validation & Part B `§5.2` Closure:** For each rule `r` declared via `f ∈ notApplicableFields`, **the exact selector required by `r` in the table above** (`subSegment` for `Auto`, `Capital Markets`, `Insurance`; `segment` for `Energy`, `Utilities`; `subsegment` — never `archetype` — for `Industrials`, `Materials`) MUST resolve non-null within `r.notApplicableSubsectors` (and never in `r.applicableSubsectors` or outside the Part B `§5.2` closed enum). Missing rule selector -> `422 selector-missing`; unresolved or applicable classification -> **fail closed (`422 na-field-not-permitted-for-subsector`)**. When `notApplicableFields` is empty (`[]` or omitted), no NA selector check is forced (except each engine's own required scoring inputs such as `segment`/`subsegment`/`archetype`).
5. **Paired Insurance Rule Contradiction (`PA-B4-NA-05/06`):** Declaring only `['IM-003']` or only `['IM-004']` on `sector.insurance` -> **fail closed (`422 paired-na-fields-required`)**.
6. **Version Isolation & Reserved Key Protection:** Any `v2.0.0` guard field on `apiVersion: '1.0'` -> `422 unsupported-v2-guard-on-v1`; caller-supplied `inputs.__naGuard` or `inputs.__engine_*` on `apiVersion: '2.0'` -> `400 reserved-guard-key`.

---

## Section C. Explicit Classification of `np12-n4-screen-producer.test.ts` & Exact `A13_POLICY` Addendum

### C.1 Explicit Status & Classification of `iips-platform/tests/regression/np12-n4-screen-producer.test.ts` (Review Correction #1)

- **Repository Pin & Governance Role Verified:**
  - Tracked Git index entry: **`100644 6296aa6a2b2037fce7d9f34786b789f0d7c3a0b1 0  iips-platform/tests/regression/np12-n4-screen-producer.test.ts`**.
  - **Outside `A13_PROTECTED_PATHSPECS`, Yet Committed Stage-A Governance Guard:** Its path sits under `iips-platform/tests/regression/`, outside the five `A13_PROTECTED_PATHSPECS` directories (`sector-engines`, `integration`, `iips-cross-sector`, `program-v1.1-certification`, `ies-*`). However, `docs/integration/IIPS_v3.0_STAGE_A_EVIDENCE_SNAPSHOT_REPLAY_PA_ACCEPTANCE_DECISION_2026-10-20.md:L116` (`§16.63.2`) designates `iips-platform/tests/regression/np12-n4-screen-producer.test.ts` at committed blob `6296aa6a...` as the **A13 guard file** hosting `A13_POLICY` (`L1135–1450`), `assertA13Policy()`, and `assertA13ProtectedSurface()`. It cannot remain unclassified.
- **Exact Classification & Permitted Scope:**
  - **Classification:** **`Class 3B: Separately Authorized, Narrowly Scoped Governance-Test Modification (`A13_POLICY_TEST_UPDATE`, `status === 'M'` only)`** outside `A13_PROTECTED_PATHSPECS`.
  - **Mandatory Mode & Baseline Pin:** File mode **`100644`** (regular non-executable file), baseline **`referenceBlob: '6296aa6a2b2037fce7d9f34786b789f0d7c3a0b1'`**, Stage-2 **`approvedBlob`** SHA-1 pinned upon **`PA-B4-VER-01: PASS`** (`Choice 3a`).
  - **Permitted Change Scope (Strictly Confined to `L1135–1450` `Section 9` Governance Policy):**
    1. Define `A13_B4_INTEGRATION_UPDATES` (`2` `M`-only protected integration files: `EngineRegistry.ts` @ `d3202055...`, `EngineApiAdapter.ts` @ `99ccf7f2...`) and `A13_B4_V2_ADDITIONS` (exact `65` `A`-only `sector-engines` paths in `Appendix A.2`, `0` `indexV2.ts` barrels).
    2. Extend `assertA13Policy()`, `a13Violations()`, and `assertA13ProtectedSurface()` so the `2` integration files require `status === 'M'` + `100644` parity + Stage-2 `approvedBlob`, the `65` core paths require `git ls-tree A13_BASELINE === ''` + `status === 'A'` + `100644` parity + Stage-2 `approvedBlob`, and all `164` zero-delta `sector-engines`/`integration/index.ts` files plus `ies-*`, `iips-cross-sector`, and `program-v1.1-certification` stay `0`-delta.
    3. Add negative `withA13Repository` self-tests verifying fail-closed rejection on edits to any of the `164` zero-delta files, any additions inside non-Batch-4/`cross-sector`/`integration`/`ies-*` (including unauthorized `indexV2.ts`), symlinks/exec bits, and `--no-renames` renames.
  - **Prohibited Inside `np12-n4-screen-producer.test.ts`:** **0** edits to functional `NP-12 N4` screen-producer tests (`L1–1135`), **0** modification of `A13_BASELINE` (`5ca181c7564a063a01265efdfdc5996563888d49`), `A13_PROTECTED_PATHSPECS`, `A13_DIFF_FLAGS`, `A13_ADAPTER_PATH` (`2bb7864f...`), `A13_RELEASE_NOTES_PATH` (`5446ff70... -> 23594e05...`), or `PROGRAM_v1.1_REPLAY_BASELINE.json` (`83faf4f4...`).

### C.2 `A13_POLICY` Extension & Aligned Four-Class Boundary Summary

1. **`A13_B4_INTEGRATION_UPDATES` (`Class 3A`, `status === 'M'` Only, `2` Protected Files):** `EngineRegistry.ts` (`referenceBlob: 'd3202055a78791d7907f3950cbb423fc404990cf'`) and `EngineApiAdapter.ts` (`referenceBlob: '99ccf7f27a0febfda5ba09d17b8c678066e39a7e'`), enforcing `100644`, `workingFileBlobId === indexedBlob`, `status === 'M'` only, and Stage-2 `approvedBlob` SHA-1 pins upon `PA-B4-VER-01: PASS` (`Choice 3a`).
2. **`A13_B4_V2_ADDITIONS` (`Class 3A`, `status === 'A'` Only, Exact `65` Core Files — `0` Barrels):** Verifies `git ls-tree A13_BASELINE -- <path> === ''`, `status === 'A'` only (rejecting `M`/`D`/`R*`/unlisted untracked protected paths), `100644` working/index parity, and Stage-2 `approvedBlob` pins at `PA-B4-VER-01`.
3. **`A13_POLICY_TEST_UPDATE` (`Class 3B`, `status === 'M'` Only, `1` Non-Pathspec Governance-Test File):** `iips-platform/tests/regression/np12-n4-screen-producer.test.ts` (`100644`, `referenceBlob: '6296aa6a2b2037fce7d9f34786b789f0d7c3a0b1'`), confined strictly to `§C.1` scope and Stage-2 `approvedBlob` pinning on `PA-B4-VER-01: PASS`.

*(Aligned Four-Class Boundary Summary: **`Class 1 — Frozen Baseline & CV-33 Pins`** [`5ca181c7` (tree `d428cdd6`), `ScreenProducerAdapter.ts` @ `2bb7864f`, `RELEASE_NOTES_PROGRAM_v1.2.0.md` `5446ff70 -> 23594e05`, `PROGRAM_v1.1_REPLAY_BASELINE.json` @ `83faf4f4`]; **`Class 2 — Protected Zero-Delta Surface`** [`164` tracked `sector-engines/**` (`87` Batch 4 + `54` non-Batch-4 + `22` `cross-sector/**`) + `integration/index.ts` @ `0544cbbd`, plus all `ies-*`, `iips-cross-sector/**`, and remaining `program-v1.1-certification/**`]; **`Class 3 — Authorized Narrowly Scoped Modifications`** = **Class 3A Protected Surface** [`2` `M`-only integration files (`EngineRegistry.ts`, `EngineApiAdapter.ts`) + `65` `A`-only `A13_B4_V2_ADDITIONS` in `Appendix A.2`] **+ Class 3B Governance-Test File Outside `A13_PROTECTED_PATHSPECS`** [`1` `M`-only `np12-n4-screen-producer.test.ts` @ `100644 6296aa6a2b2037fce7d9f34786b789f0d7c3a0b1`, strictly Section 9 `A13_POLICY` scope]; **`Class 4 — Strictly Prohibited`** [any edit to the `164` zero-delta files, any edit to `L1–1135` of `np12-n4-screen-producer.test.ts`, `indexV2.ts` barrels, `PluginContract.ts`, `RuntimeCoordinator.ts`, `EvidencePipeline.ts`, `SnapshotService.ts`, `ReplayService.ts`, non-Batch-4 additions, or Batch 5/6 unblocking].)*

---

## Section D. `W10/W11` Mixed-Version Coordination & `Part D` Acceptance Checklist (`PA-B4-VER-01`, `PA-B4-QUAL-01`)

### D.1 `W10/W11` Boundary Coordination (`iips-platform/src/investment/**` — Non-A13 Surface)

1. **`constraints.test.ts` Import Fence Preserved:** `src/investment/**` imports **only** `../../integration/EngineRegistry` and `../../integration/EngineApiAdapter` (zero imports from `sector-engines/**`), and `integration/` + `sector-engines/` import **zero** files from `src/investment/**`.
2. **`v1.0.0` Default Invariant:** `QualificationRequest`, `PrepareInput`, `PortfolioExecutionRequest`, and `certifiedEngineExecutor()` default strictly to `v1.0.0` (`TRACKED_ENGINE_PROFILES`, `apiVersion: '1.0'`), leaving `mappingDigest` (`f4cc31fc...`) and all `v1.0.0` `CONFLICT`/`UNSAFE_THROWS_OR_NEUTRAL_DEFAULT` refusals invariant (`aftermarketShare` `PA 039` stays `SAFE_RENORM_OR_IGNORED` on `v1.0.0` only and is absent from `v2.0.0` `PA-B4-NA-GUARD`).
3. **Opt-In Verification/Test-Harness Mixed-Version Execution (`Amended Choice 5a`):** Explicit Batch 4 opt-in (`TRACKED_ENGINE_PROFILES_BATCH4_V2` / `engineVersionMode: 'BATCH4_V2_MIXED'`) pairs the `8` Batch 4 `v2.0.0` qualification profiles (`PA-B4-CAL-051/055/059` + `Part B PA-B4-NA-01..08, 10`) with the `5` unchanged `v1.0.0` non-Batch-4 profiles (`Banking`, `Consumer`, `Healthcare`, `Hospitality`, `Technology`). **This opt-in mixed-version path is initially permitted ONLY for separately authorized implementation verification and test-harness execution (`PA-B4-VER-01` verification scope) and does NOT authorize live `W11` qualification or ordinary issuer execution while `VER-01`/`QUAL-01`, `CR-7`, and W05 restrictions remain outstanding.** `prepareEngineExecution()` emits `notApplicableFields`, governed `subSegment`/`archetype`, and pre-declared `engineVersion` (`'2.0.0'` vs `'1.0.0'`); `certifiedEngineExecutor()` routes strictly per pre-declared `plan.engineVersion` (`apiVersion: '2.0'` vs `'1.0'`) and never retries failed `v2.0.0` runs through `v1.0.0`. Unresolved `Utilities`/`Industrials` selectors remain unresolved per Part B `§5.2`.

### D.2 `Part D` Acceptance Checklist (`PA-B4-VER-01` & `PA-B4-QUAL-01` — **`CRITERIA APPROVED ONLY`** [`2026-12-04` UTC]; Neither Gate Is `PASS`)

> **Explicit Governance Rule (Mandatory):** Approving the acceptance criteria below at Part C/D review approves **only** the definition of the gates. **Approval of `PA-B4-VER-01` or `PA-B4-QUAL-01` criteria does NOT constitute a `PASS` of either gate.** Neither gate can pass until implementation (separately authorized) produces full passing verification evidence and receives explicit subsequent PA sign-off.

| Gate | Required Passing Evidence & Criteria (`CRITERIA APPROVED ONLY` — Gate Not Yet Passed) | Explicit Non-Pass / Exclusion Rules & Batch 6 Disposition Distinction |
|---|---|---|
| **`PA-B4-VER-01`** *(Verification & `v1.0.0` Preservation)* | 1. **`A13` & Governance-Test Boundary Parity vs `5ca181c7`:** `0` delta across `164` zero-delta `sector-engines`/`integration/index.ts` files + `ies-*`/`iips-cross-sector`/`program-v1.1-certification`; exact CV-33 pins (`2bb7864f...`, `23594e05...`, `83faf4f4...`); `M`-only (`100644`) on `2` protected integration files (`EngineRegistry.ts`, `EngineApiAdapter.ts`); `A`-only (`100644`) on exact `65` `A13_B4_V2_ADDITIONS` (`0` `indexV2.ts`); and `M`-only (`100644`, baseline `6296aa6a...`, **`0` edits to `L1–1135` functional `N4` tests**) on `1` separately authorized governance-test file (`np12-n4-screen-producer.test.ts`), all finalized with Stage-2 `approvedBlob` SHA-1 pins; `CERTIFIED_ENGINES_V2` initially `PENDING_VERIFICATION` until formal `VER-01 PASS`.<br>2. **Existing Suites Pass `100%`:** `npx tsc --noEmit` (`0`), `tests/integration/*.test.ts` (`29/29`), `program-v1.1-track3-replay-certification.test.ts` (`11/11`), `constraints.test.ts` (`6/6` — zero `investment -> sector-engines` and zero `integration/sector-engines -> investment` coupling), `investment/*.test.ts`.<br>3. **`NP-12 N4` Full-History Check:** Preserved currently at **`15/45` (`30/45` failing on shallow clone missing `5ca181c7`) pending a full-history rerun**; must pass `45/45` against full Git object history containing `5ca181c7`.<br>4. **New `v2.0.0` Verification Suites (Outside `A13`):** `v2.0.0` golden/replay determinism, Part A (`051/055/059` + `>500,000 kt` plausibility warning), all `9` ratified Part B rules (`PA-B4-NA-09` unused, `aftermarketShare` excluded from `v2.0.0` Industrials guard), rule-specific selector checks (`Auto` `supplier` top-level `weights`/`leverageAlert = 3.5` unchanged; `Industrials`/`Materials` `archetype` isolated from `subsegment`), `__naGuard` round-trip replay (`RuntimeCoordinator`/`PluginContract` unmodified), contradiction refusals, verification/harness mixed-version routing (`amended 5a`) & zero `v2->v1` fallback. | Approving these criteria **≠ `PA-B4-VER-01: PASS`**. In shallow clones, `NP-12 N4` stays `15/45` pending full-history rerun and cannot be claimed passed. Any `v1.0.0` drift, synthetic `0`/neutral fallback, `NaN`, unapproved `aftermarketShare` `v2.0.0` NA rule, unapproved `L1–1135` edit in `np12-n4-screen-producer.test.ts`, cross-layer import, or `v2->v1` fallback fails the gate. |
| **`PA-B4-QUAL-01`** *(`CR-7`, W05 & Batch 5/6 Exclusions)* | 1. **`CR-7` & W05 Strict:** **0** live `W11` issuer qualifications, **0** W05 provenance checks waived, **0** ordinary issuer executions permitted under amended `5a` until formal verification and remaining qualification gates clear.<br>2. **Batch 5 (`25 HOLD`) Excluded:** All `25` `HOLD` inputs remain **100% excluded / blocked** across both `v1.0.0` and `v2.0.0`.<br>3. **Batch 6 (`7` Excluded Items) Preserved With Distinct PA Dispositions (`W10-62-INPUT-PA-DECISION-RECORD-2026-12-05.md`):**<br>   • **`5` `REJECT CURRENT METRIC` items** (`016` `hospitality::demandQualityMix`, `030` `consumer::brandLoyalty`, `042` `industrials::projectRiskExposure`, `057` `auto::AU-007`, `061` `materials::MM-007`) stay blocked/excluded pending replacement or removal authority;<br>   • **`2` `REJECT AS UNIVERSAL REQUIREMENT` items** (**`PA049` `technology::usageGrowth`** & **`PA053` `telecom::TL-007`**) stay **excluded from current Batch 4 `v2.0.0` implementation scope** for separate conditional/removable `v2.0.0` handling — and are **explicitly NOT characterized as unresolved universal requirements or outstanding Batch 4 implementation blockers** (`Telecom` Batch 4 `v2.0.0` covers `PA051` [`TL-005`] only, while live `Telecom` qualification remains gated by `TL-002`/`TL-006` Batch 5 `HOLD`, `CR-7`, and W05 provenance).<br>4. **Part B `§5.2` & `ALWAYS` Invariants:** Utilities/Industrials canonical taxonomy and `ALWAYS` requirements (`CM-001`, `reserveReplacement`, `IM-005`) remain unexpanded/unbypassed. | Approving these criteria **≠ `PA-B4-QUAL-01: PASS`** and grants **0** sector or issuer qualifications; `CR-7` and W05 provenance restrictions remain intact across all sectors (`5` `REJECT CURRENT METRIC` vs `2` `REJECT AS UNIVERSAL REQUIREMENT` distinction strictly preserved). |

---

## Section E. Ratified Part C & Part D Choices & Formal PA Decision Sheet (`2026-12-04` UTC)

| Choice ID | Ratified Option (`APPROVED 2026-12-04 UTC`) | Exact Scope Locked (Implementation Still `UNAUTHORIZED`) |
|---|---|---|
| **`Choice C-API-V2-COMPAT`** | **`Option 1a` (`APPROVED 2026-12-04 UTC`)** | Unified `execute()` / `listEngines(version?)`; `apiVersion: '2.0'` supported for `8` Batch 4 engines in `CERTIFIED_ENGINES_V2` and throws `422 unsupported-api-version` for `1.0.0`-only engines like `sector.banking` (**0 edits** to `E2E-025` `engine-api-integration.test.ts:L100–103`). |
| **`Choice C-BARREL-V2`** | **`Option 2a` with zero barrels (`APPROVED 2026-12-04 UTC`)** | All `7` existing `v1.0.0` `index.ts` files preserved byte-identical; **zero `indexV2.ts` files added**; `EngineApiAdapter.ts` imports `*EngineV2.ts` directly; `A13_B4_V2_ADDITIONS` locked strictly at **`65` core files** (`32` JSON + `33` TS, `A`-only; not `73`). |
| **`Choice C-A13-PIN`** | **`Option 3a` (`APPROVED 2026-12-04 UTC`)** | Two-stage A13 & governance-test pin: Stage 1 locks exact `65` `A`-only `sector-engines` paths (`ls-tree ''` at `5ca181c7`), `2` `M`-only protected integration paths (`EngineRegistry.ts`, `EngineApiAdapter.ts` @ `referenceBlob` + `100644`), and `1` separately authorized `M`-only Class 3B governance-test file (`np12-n4-screen-producer.test.ts` @ `100644 6296aa6a...`, `Section 9` `A13_POLICY` scope only); Stage 2 locks exact post-edit `approvedBlob` SHA-1s across all `68` paths (`65 + 2 + 1`) upon formal `PA-B4-VER-01: PASS`. |
| **`Choice C-CAL2-SCOPE`** | **`Option 4a` (`APPROVED 2026-12-04 UTC`)** | Uniform `8×` `*-calibration-2.0.0.json` + `*CalibrationV2.ts` across all `8` Batch 4 directories keeping the verified `4`-JSON `sector-engines/` layout; any standalone `v2.0.0` replay dataset placed in `tests/integration/fixtures/` outside `A13`. |
| **`Choice C-REG-V2-SCOPE`** | **`Amended Option 5a` (`APPROVED 2026-12-04 UTC`)** | `CERTIFIED_ENGINES_V2` lists strictly the `8` Batch 4 `v2.0.0` engines starting at `verificationStatus: 'PENDING_VERIFICATION'` (promoted to `'CERTIFIED'` **only** upon formal `PA-B4-VER-01: PASS` + Stage-2 freeze). Explicit pre-declared mixed-version `W10/W11` dispatch routes Batch 4 -> `v2.0.0` and non-Batch-4 -> existing `v1.0.0` registrations with accurate per-holding provenance, fail-closed missing-engine refusals, and absolute ban on `v2.0.0 -> v1.0.0` fallback/retry — **initially permitted ONLY for separately authorized verification and test-harness execution (`VER-01`), NOT authorizing live `W11` qualification or ordinary issuer execution while `VER-01`/`QUAL-01`, `CR-7`, and W05 restrictions remain outstanding**. |

### Formal PA Part C & Part D Decision Sheet (Recorded `2026-12-04` UTC — Implementation Remains `UNAUTHORIZED`)

```markdown
- [PA-B4-A13-ADDENDUM-MANIFEST] Narrowly Scoped A13 Addendum & Governance-Test Manifest (Part C):
  - Deciding Authority: Ramki (Principal / Program Authority) — 2026-12-04 UTC
  - Engine Layer (§A, Appendix A.2): 65 core additive files (32 JSON + 33 TS, A-only) across 8 Batch 4 dirs; 0 indexV2.ts barrels; 0 edits to all 164 existing protected files (87 Batch 4 v1.0.0, 54 non-Batch-4, 22 cross-sector/**, integration/index.ts) + ies-*/iips-cross-sector/program-v1.1-certification
  - Integration Layer (§B): M-only EngineRegistry.ts (d3202055..., CERTIFIED_ENGINES_V2 lifecycle: PENDING_VERIFICATION -> VERIFIED -> CERTIFIED) + EngineApiAdapter.ts (99ccf7f2..., apiVersion: '2.0' + PA-B4-NA-GUARD [sector.industrials strictly ['backlog'], aftermarketShare excluded] + rule-specific selector matrix + zero cross-layer imports + __naGuard delivery over unmodified PluginContract.ts/RuntimeCoordinator.ts); integration/index.ts byte-identical (0 edits)
  - Separately Authorized Governance-Test Update (§C, Appendix A.3): M-only iips-platform/tests/regression/np12-n4-screen-producer.test.ts (Class 3B, outside A13_PROTECTED_PATHSPECS; mode 100644; baseline 6296aa6a2b2037fce7d9f34786b789f0d7c3a0b1; strictly confined to Section 9 A13_POLICY extension & Stage-2 approvedBlob freeze; 0 edits to L1–1135 functional N4 tests or A13_BASELINE)
  - Approved Choices:
    - C-API-V2-COMPAT: [x] Approve 1a (422 on 1.0-only engines for '2.0'; 0 E2E-025 edits) | [ ] Reject / Revise
    - C-BARREL-V2:     [x] Approve 2a with zero barrels (0 indexV2.ts, 65 core files exact: 32 JSON + 33 TS, A-only) | [ ] Reject / Revise
    - C-A13-PIN:       [x] Approve 3a (two-stage A13 pinning: Stage-1 manifest + Stage-2 post-VER-01 SHA-1 freeze for 65+2+1 files) | [ ] Reject / Revise
    - C-CAL2-SCOPE:    [x] Approve 4a (uniform 8x calibration-2.0.0 + 4-JSON layout) | [ ] Reject / Revise
    - C-REG-V2-SCOPE:  [x] Approve amended 5a (8-engine v2 registry + declared mixed-version verification/test-harness-only routing [no live W11/ordinary issuer execution] + lifecycle controls + zero v2->v1 fallback) | [ ] Reject / Revise
  - Preserved Invariants: v1.0.0 invariants, lifecycle controls, mixed-version test-only routing, and zero v2-to-v1 fallback strictly preserved.
  - Disposition: APPROVED (2026-12-04 UTC — Batch 4 Implementation Remains UNAUTHORIZED under PA-B4-IMPL-AUTH)

- [PA-B4-VER-01] Verification Gate Acceptance Criteria (Part D):
  - Note: Acceptance criteria APPROVED ONLY (2026-12-04 UTC); DOES NOT constitute a PA-B4-VER-01 PASS.
  - NP-12 N4 remains 15/45 pending full-history 45/45 verification against 5ca181c7... before gate PASS can be signed.
  - Disposition: CRITERIA APPROVED ONLY (2026-12-04 UTC — GATE NOT YET PASSED)

- [PA-B4-QUAL-01] Qualification & Exclusion Gate Acceptance Criteria (Part D):
  - Note: Acceptance criteria APPROVED ONLY (2026-12-04 UTC); DOES NOT constitute a PA-B4-QUAL-01 PASS.
  - CR-7 & W05 restrictions remain strict (0 live qualifications); Batch 5 (25 HOLD) & Batch 6 (7 excluded: 5 REJECT CURRENT METRIC [016/030/042/057/061] + 2 REJECT AS UNIVERSAL REQUIREMENT [PA049/PA053], without framing PA049/PA053 as unresolved universal requirements or Batch 4 blockers) remain EXCLUDED.
  - Disposition: CRITERIA APPROVED ONLY (2026-12-04 UTC — GATE NOT YET PASSED)

- [PA-B4-IMPL-AUTH] Explicit Batch 4 Implementation Authority:
  - Disposition: UNAUTHORIZED (2026-12-04 UTC — Batch 4 v2.0.0 implementation remains paused; do not modify or implement source code, tests, schemas, calibration files, fixtures, or API contracts)
```

---

## Section F. Formal PA Ratification Record, Synchronized Cross-References & 6-Batch Status (`2026-12-04` UTC, `§16.408`)

- **Authority Event ID:** `IRR-W10-BATCH4-PARTC-D-RATIFICATION-2026-12-04`
- **Deciding Authority:** **Ramki** — sole owner, sole user, and Principal / Program Authority (`PA`)
- **Ratification Timestamp (UTC):** `2026-12-04`
- **Preserved Pre-Ratification Revision 3 Submission Baseline:** `501b2849486c302a3e56dde800197b4e70b05af3742918ac9c7d0f3d5e0c0e36` (`495` lines, `85,930` bytes, `§16.407`; preceded by unratified Revision 2 `4b21dd4a377f12b2a7f2236d676426f9fa6f92a5b47081b22030ab61da10195c` @ `§16.406` and unratified Revision 1 `cb35331163d0f4f39e0d07cf91e284424ac05d47ccca67629f3c735bd0cec937` @ `§16.405`)

### F.1 Summary of Recorded PA Decisions (`2026-12-04` UTC)

1. **Part C — `PA-B4-A13-ADDENDUM-MANIFEST`: `APPROVED`**
   - Approved choices: **`1a`**, **`2a` (zero barrels)**, **`3a` (two-stage A13 pinning)**, **`4a`**, and **`amended 5a`**.
   - Approved exact manifest scope: **`65`** new engine files (`32` JSON + `33` TS, **`A`-only**), **`EngineRegistry.ts`** (`d3202055...`) and **`EngineApiAdapter.ts`** (`99ccf7f2...`) (**`M`-only**), **`np12-n4-screen-producer.test.ts`** (**`Class 3B`**, `100644 6296aa6a...`, **`Section 9` [`A13_POLICY`] only**), and **all `164` existing protected files remain untouched** (`0` edits to `L1–1135` functional `N4` tests, `PluginContract.ts`, `RuntimeCoordinator.ts`, `SnapshotService.ts`, `ReplayService.ts`, `EvidencePipeline.ts`, `ies-*`, `iips-cross-sector`, or `program-v1.1-certification`).
   - Preserved invariants: `v1.0.0` byte-identity and `apiVersion: '1.0'` invariants, `CERTIFIED_ENGINES_V2` lifecycle controls (`PENDING_VERIFICATION` -> `VERIFIED` -> `CERTIFIED`), mixed-version **verification/test-harness-only** routing (`amended 5a`), and **zero `v2`-to-`v1` fallback**.
2. **Part D — `PA-B4-VER-01` and `PA-B4-QUAL-01`: `CRITERIA APPROVED ONLY`**
   - Acceptance criteria recorded as approved; **neither gate is `PASS`**.
   - **`NP-12 N4`** remains **`15/45`** pending full-history **`45/45`** verification against `5ca181c7564a063a01265efdfdc5996563888d49`.
   - Preserves `CR-7` and W05 provenance restrictions (`0` live qualifications) plus Batch 5 (`25 HOLD`) and Batch 6 (`7` excluded: `5 REJECT CURRENT METRIC` [`016, 030, 042, 057, 061`] + `2 REJECT AS UNIVERSAL REQUIREMENT` [`PA049, PA053`], without framing `PA049`/`PA053` as unresolved universal requirements or Batch 4 blockers).
3. **`PA-B4-IMPL-AUTH`: `UNAUTHORIZED`**
   - Batch 4 `v2.0.0` implementation remains **paused**.
   - Zero source code, tests, schemas, calibration files, fixtures, or API contracts modified or implemented.

### F.2 Synchronized Cross-References, Preserved Authority Artifacts & 6-Batch Status

- **Related Governance Artifacts (Unchanged Ratified SHA-256s Preserved Verbatim):**
  - `docs/integration/W10-BATCH4-PARTB-NOT-APPLICABLE-DECISION-BRIEF-2026-12-04.md` (`204` lines, `56,136` bytes, SHA-256 `8343a3ccc68315398cbe8dcdeaa5fa68ef7d761cf4f5de37a2ba78a4847935df`)
  - `docs/integration/W10-PA051-TELECOM-TL005-DECISION-BRIEF-2026-12-04.md` (`115` lines, `16,372` bytes, SHA-256 `553385a55f54af324ce18505072170d3079b689da7f2e4bea82ce9156c4147ab`)
  - `docs/integration/W10-PA055-AUTO-AU002-DECISION-BRIEF-2026-12-04.md` (`137` lines, `21,259` bytes, SHA-256 `30102209bd8fa090fdd05e78e1c8a009eb000e56b1621177238e50f22f86e745`)
  - `docs/integration/W10-PA059-MATERIALS-MM002-DECISION-BRIEF-2026-12-04.md` (`139` lines, `25,127` bytes, SHA-256 `97d96c53fb2245fe4ecedd707726d138a36c691b0688cc3d41bbe967567c1bf1`)
  - Parent Docket [`W10-BATCH4-V2-PA-ENGINEERING-AUTHORIZATION-AND-A13-DOCKET-2026-12-04.md`](W10-BATCH4-V2-PA-ENGINEERING-AUTHORIZATION-AND-A13-DOCKET-2026-12-04.md) (pre-ratification Rev 3 baseline `2f66954b92dd32f423cc5afb3c454350aef309af34d0743322acb4e608f395fc`; post-ratification SHA-256 & finalized Part C SHA-256 recorded in Master Register `§16.408`).
- **Standing 6-Batch Register:**
  - **Batch 1 (`1A` + `1B`, `§16.391`–`§16.392`):** **COMPLETE**
  - **Batch 2 (`§16.393`):** **COMPLETE**
  - **Batch 3 (`§16.394`):** **COMPLETE**
  - **Batch 4 (`§16.395`–`§16.408`):** **`PA-B4-A13-01 (Option A)` + `Part A` (`PA 051, 055, 059`) + `Part B` (`PA-B4-NA-GUARD`, `PA-B4-NA-01..08`, `PA-B4-NA-10`, `PA-B4-NA-09` unused) + `Part C` (`PA-B4-A13-ADDENDUM-MANIFEST` Rev 3: `1a`, `2a` zero barrels, `3a`, `4a`, `amended 5a`) `APPROVED`; `Part D` (`PA-B4-VER-01`, `PA-B4-QUAL-01`) `CRITERIA APPROVED ONLY` (neither gate passed; `NP-12 N4` `15/45` pending full-history `45/45`); `PA-B4-IMPL-AUTH: UNAUTHORIZED` (implementation paused)**
  - **Batch 5 (`25 HOLD` items):** **PENDING / EXCLUDED**
  - **Batch 6 (`7` excluded items — `5 REJECT CURRENT METRIC` [`016, 030, 042, 057, 061`] + `2 REJECT AS UNIVERSAL REQUIREMENT` [`PA049, PA053`]):** **PENDING / EXCLUDED**

---

## Appendix A. Exact Literal Path & Baseline Blob Enumeration (Zero-Ambiguity Manifest)

### A.1 Existing Protected `v1.0.0` Files Across the `8` Batch 4 Directories (`87` Files — Keep `100%` Byte-Identical)

```text
100644 7b31d60bacf912931cad47a44f8042a34bab7297  iips-platform/src/sector-engines/telecom/TelecomEngine.ts
100644 2725bcfa386bb79ea414b449ee4960d788a5d89a  iips-platform/src/sector-engines/telecom/calibration/TelecomCalibration.ts
100644 7999d3084faa5092008a3d8d8046fe476dc4d486  iips-platform/src/sector-engines/telecom/decision/TelecomDecision.ts
100644 6a1c36d72a82b040d1f765a0bbbcc0d7101a199b  iips-platform/src/sector-engines/telecom/evidence/TelecomEvidence.ts
100644 26a06a2997615a40bbb9f256a4eeff2fa62748b1  iips-platform/src/sector-engines/telecom/index.ts
100644 50e0bbe548f92028251fb43ad81b245f72fdd7f5  iips-platform/src/sector-engines/telecom/metrics/TelecomMetrics.ts
100644 1793cf0727ee745a36e8af4f209222e59eb6551b  iips-platform/src/sector-engines/telecom/scoring/TelecomScoreEngine.ts
100644 6267121f98384874c5a1482b14e4f61bdc34118b  iips-platform/src/sector-engines/telecom/telecommunications-calibration-1.0.0.json
100644 83ab034241924e204a70d07dcd4cf5edab5e0c94  iips-platform/src/sector-engines/telecom/telecommunications-expected-outputs-1.0.0.json
100644 6406e9da52cfd52dcbdbef0fc09831390f23518d  iips-platform/src/sector-engines/telecom/telecommunications-golden-reference-1.0.0.json
100644 cf60132a330ed8bde563baf3e7392d72234c5273  iips-platform/src/sector-engines/telecom/telecommunications-validation-fixtures-1.0.0.json
100644 676b483208f5537d7a62ae1f854918fdb0a10760  iips-platform/src/sector-engines/auto/AutoEngine.ts
100644 ea6ef55d139dc988348e5d31a17f4e8dd52b115d  iips-platform/src/sector-engines/auto/automobile-calibration-1.0.0.json
100644 78124b2bedf024941e788d472aa6bdb7f1b17d61  iips-platform/src/sector-engines/auto/automobile-expected-outputs-1.0.0.json
100644 a79577a41e98543fa586ce2caefc4046c9d1ab9e  iips-platform/src/sector-engines/auto/automobile-golden-reference-1.0.0.json
100644 b69c204ccd76fee54eb412923f290fd0d698e6ed  iips-platform/src/sector-engines/auto/automobile-validation-fixtures-1.0.0.json
100644 d380c1d1237e61bd151c14ab3c7cc33faebe2b9a  iips-platform/src/sector-engines/auto/calibration/AutoCalibration.ts
100644 347779d6a13c60356b85c70e5c2770472af5f39e  iips-platform/src/sector-engines/auto/decision/AutoDecision.ts
100644 b9e176115e6626aa59c66286f16be905e27f2fd6  iips-platform/src/sector-engines/auto/evidence/AutoEvidence.ts
100644 4f8c1a2e56bacfe4ee87d43c12d0d0dbdc50a9e1  iips-platform/src/sector-engines/auto/index.ts
100644 9b003479aecab84c04b8a16cb24bb6608147cb49  iips-platform/src/sector-engines/auto/metrics/AutoMetrics.ts
100644 46d2d90eb0e36e182cdb0eb9cd149a775e108d6b  iips-platform/src/sector-engines/auto/scoring/AutoScoreEngine.ts
100644 1446deb1a79775b6f7bda93a03844a2f0f48bf35  iips-platform/src/sector-engines/materials/MaterialsEngine.ts
100644 5209f454ab15cc2e0c64b1b8c2222eae4236b873  iips-platform/src/sector-engines/materials/calibration/MaterialsCalibration.ts
100644 e7a7d4a26211677d41799a517a1ad09d75888074  iips-platform/src/sector-engines/materials/decision/MaterialsDecision.ts
100644 b90a659a9cdf5fdb2d7f68c371038f0a5f27017d  iips-platform/src/sector-engines/materials/evidence/MaterialsEvidence.ts
100644 2a7270c388d2f372747a468278afdd47e0821cdc  iips-platform/src/sector-engines/materials/index.ts
100644 21f8e5d7d28b89cdf61d667a340f0e34a93cc995  iips-platform/src/sector-engines/materials/materials-metals-calibration-1.0.0.json
100644 53bcc52a0950acf85db8e3947d413d1194e81d38  iips-platform/src/sector-engines/materials/materials-metals-expected-outputs-1.0.0.json
100644 4f68b4abf9965ddbcf7b4cef1abfff93978fcab9  iips-platform/src/sector-engines/materials/materials-metals-golden-reference-1.0.0.json
100644 4df109262e7f1e099bfff78e510df3eb092e6045  iips-platform/src/sector-engines/materials/materials-metals-validation-fixtures-1.0.0.json
100644 7d0d065c674f8211cd8dd0bec93de3f42984a5eb  iips-platform/src/sector-engines/materials/metrics/MaterialsMetrics.ts
100644 8ba965b41e17e7ade6e850af98ba12566e0a4ab1  iips-platform/src/sector-engines/materials/scoring/MaterialsScoreEngine.ts
100644 9826ed2a45bc36b2b36322b70f0c77fb07a6eb43  iips-platform/src/sector-engines/capital-markets/CapitalMarketsEngine.ts
100644 0449ce69fcb4161ef2d8ac9c7de62f19ad63290a  iips-platform/src/sector-engines/capital-markets/calibration/CapitalMarketsCalibration.ts
100644 072e6767ae3ec9c4d43a5ab92c1de40721b25f4b  iips-platform/src/sector-engines/capital-markets/capital-markets-calibration-1.0.0.json
100644 354d02028578b64dff0a076be95aeef602ca3161  iips-platform/src/sector-engines/capital-markets/capital-markets-expected-outputs-1.0.0.json
100644 ec5a0379b2e1d8cf39ae0f725b6610dfbf5678d5  iips-platform/src/sector-engines/capital-markets/capital-markets-golden-reference-1.0.0.json
100644 3ccebaa653020ad7a3f008a39ad263959a77cd87  iips-platform/src/sector-engines/capital-markets/capital-markets-validation-fixtures-1.0.0.json
100644 78b231be50fafde0be9d42bbf39ea58b5757ab35  iips-platform/src/sector-engines/capital-markets/decision/CapitalMarketsDecision.ts
100644 471fd55977157ed765d1fedc75224038b2fb7559  iips-platform/src/sector-engines/capital-markets/evidence/CapitalMarketsEvidence.ts
100644 790786c9af0a865c581d29eecdc54b16f473420b  iips-platform/src/sector-engines/capital-markets/metrics/CapitalMarketsMetrics.ts
100644 c05f33b5fe3dd1286d67b1428418a8c7c2284548  iips-platform/src/sector-engines/capital-markets/scoring/CapitalMarketsScoreEngine.ts
100644 c3c3d40d845c04ac925339a31779a4f9eb365145  iips-platform/src/sector-engines/energy/EnergyEngine.ts
100644 8b0882f126ffb28b4acd26b79497115bc5bbd0ef  iips-platform/src/sector-engines/energy/calibration/EnergyCalibration.ts
100644 6843c6f2064047622b8b060b7c324ae47ad8aabb  iips-platform/src/sector-engines/energy/decision/EnergyDecision.ts
100644 d045bb8aa5ccaf7b139a420fc6d905a5ba0f918c  iips-platform/src/sector-engines/energy/energy-calibration-1.0.0.json
100644 be22ae30904e9e2326bdc2b7086d3435f0b4f077  iips-platform/src/sector-engines/energy/energy-expected-outputs-1.0.0.json
100644 94371f09ea5653ab9d7b77bf6fcec6e5e7212baf  iips-platform/src/sector-engines/energy/energy-golden-reference-1.0.0.json
100644 87491448de29a73da1d12a8ffb86bb4774cd0354  iips-platform/src/sector-engines/energy/energy-validation-fixtures-1.0.0.json
100644 f99fda4035faf16e0b3b36a65623e34dcfa7ccd3  iips-platform/src/sector-engines/energy/evidence/EnergyEvidence.ts
100644 5277ad827ec9c2af2caa751d450802387bf1bedf  iips-platform/src/sector-engines/energy/index.ts
100644 08187d72697efd32e8df13f54022bebc8f67a54b  iips-platform/src/sector-engines/energy/metrics/EnergyMetrics.ts
100644 90a13792fec5a0dd2d3775e625833a2c7ee743d5  iips-platform/src/sector-engines/energy/scoring/EnergyScoreEngine.ts
100644 3c527c98ed4c21588069804072d4846aaa393e4c  iips-platform/src/sector-engines/industrials/IndustrialsEngine.ts
100644 1ebf24393bbb59049d68d70c81ab9b7b844252af  iips-platform/src/sector-engines/industrials/calibration/IndustrialsCalibration.ts
100644 b5e654d8c7957b6a1ee8c567af5b583ebf01a131  iips-platform/src/sector-engines/industrials/decision/IndustrialsDecision.ts
100644 7972a814a6b41f0861f4415d287bb7ee18145307  iips-platform/src/sector-engines/industrials/evidence/IndustrialsEvidence.ts
100644 9188d3caf128195f56e00ddf5bd1d551541bb9e7  iips-platform/src/sector-engines/industrials/index.ts
100644 a24a7843e0cabb5d650a50f3e8e4fddcf9f05b24  iips-platform/src/sector-engines/industrials/industrials-calibration-1.0.0.json
100644 d85ae658db50c20bea97774582f90103c3790192  iips-platform/src/sector-engines/industrials/industrials-expected-outputs-1.0.0.json
100644 38dc4de65d1e5ec4f589f7428c2d3c23c00d3ba3  iips-platform/src/sector-engines/industrials/industrials-golden-reference-1.0.0.json
100644 20c553ce730c9a1b056af6cfc1aa6a5c24000792  iips-platform/src/sector-engines/industrials/industrials-validation-fixtures-1.0.0.json
100644 3702f6c97a3eadb255f3859f3eb885d6ede7ea73  iips-platform/src/sector-engines/industrials/metrics/IndustrialsMetrics.ts
100644 d6c064ec8bbdd3f9b0b45e3e502b8e3a089db35b  iips-platform/src/sector-engines/industrials/scoring/IndustrialsScoreEngine.ts
100644 3af2cba64af9204fdb56c2d9a0dfcf1405984cfa  iips-platform/src/sector-engines/insurance/InsuranceEngine.ts
100644 98d9357451ad4aa77c17796c4a81aac4645d2a92  iips-platform/src/sector-engines/insurance/calibration/InsuranceCalibration.ts
100644 a43b96377230613ad1cacd6e8c2072915c8d1fbd  iips-platform/src/sector-engines/insurance/decision/InsuranceDecision.ts
100644 afea9b309877c9aea32bc678240257808db50281  iips-platform/src/sector-engines/insurance/evidence/InsuranceEvidence.ts
100644 a95f0da533127076e7c387d250789a988215b275  iips-platform/src/sector-engines/insurance/index.ts
100644 bca5fadda52ba3ca298083256a905014c3a36946  iips-platform/src/sector-engines/insurance/insurance-calibration-1.0.0.json
100644 4d3fcd96df6151fca99707773d26ba22babe6a7c  iips-platform/src/sector-engines/insurance/insurance-expected-outputs-1.0.0.json
100644 51933d86c38a82321cecfa5b9d5f4f750aea7ba4  iips-platform/src/sector-engines/insurance/insurance-golden-reference-1.0.0.json
100644 7a0744a1135f515ecedfae9b730c1fb13fb50ef9  iips-platform/src/sector-engines/insurance/insurance-validation-fixtures-1.0.0.json
100644 624cab7c58f4563939ca2a65b7591206c62380d1  iips-platform/src/sector-engines/insurance/metrics/InsuranceMetrics.ts
100644 89ef338336244939a820400aa7f1fa4b881412cc  iips-platform/src/sector-engines/insurance/scoring/InsuranceScoreEngine.ts
100644 de8f2267f22af91958a2c2938b916b4ed96075da  iips-platform/src/sector-engines/utilities/UtilitiesEngine.ts
100644 2d07e081c103929708618fcd9d2100a0ecb9fa53  iips-platform/src/sector-engines/utilities/calibration/UtilitiesCalibration.ts
100644 93ab7cb8c6a2ad2ee20d98bf17fd88ad8e8377f1  iips-platform/src/sector-engines/utilities/decision/UtilitiesDecision.ts
100644 e89e81310ba24999150cc0bb4b2118fc776b038f  iips-platform/src/sector-engines/utilities/evidence/UtilitiesEvidence.ts
100644 c9d2d07a76b5392e03325c1b2e6105415444ba40  iips-platform/src/sector-engines/utilities/index.ts
100644 f4813e5d0450cead60968528549ccf3ed802b80f  iips-platform/src/sector-engines/utilities/metrics/UtilitiesMetrics.ts
100644 c2cd7e054d00f7293f45518f3fb29a2e0aa1670a  iips-platform/src/sector-engines/utilities/scoring/UtilitiesScoreEngine.ts
100644 165efabfed70d8c65996d244be0f9092dba419fb  iips-platform/src/sector-engines/utilities/utilities-calibration-1.0.0.json
100644 b59566a99dc9a68cc9dd8f7505a06034a07a2f40  iips-platform/src/sector-engines/utilities/utilities-expected-outputs-1.0.0.json
100644 122956ab5b9cafa1d886e35e2f20ccbde172aaa6  iips-platform/src/sector-engines/utilities/utilities-golden-reference-1.0.0.json
100644 ccc9c8fbfbd03256516730c30e9fdbeff596ac66  iips-platform/src/sector-engines/utilities/utilities-validation-fixtures-1.0.0.json
```

### A.2 Exact Literal Paths for `A13_B4_V2_ADDITIONS` (`65` Core Files Exact, `status === 'A'` Only, Zero Barrels)

```ts
const A13_B4_V2_ADDITIONS = Object.freeze([
  'iips-platform/src/sector-engines/telecom/telecommunications-calibration-2.0.0.json',
  'iips-platform/src/sector-engines/telecom/telecommunications-golden-reference-2.0.0.json',
  'iips-platform/src/sector-engines/telecom/telecommunications-expected-outputs-2.0.0.json',
  'iips-platform/src/sector-engines/telecom/telecommunications-validation-fixtures-2.0.0.json',
  'iips-platform/src/sector-engines/telecom/calibration/TelecomCalibrationV2.ts',
  'iips-platform/src/sector-engines/telecom/scoring/TelecomScoreEngineV2.ts',
  'iips-platform/src/sector-engines/telecom/decision/TelecomDecisionV2.ts',
  'iips-platform/src/sector-engines/telecom/evidence/TelecomEvidenceV2.ts',
  'iips-platform/src/sector-engines/telecom/TelecomEngineV2.ts',
  'iips-platform/src/sector-engines/auto/automobile-calibration-2.0.0.json',
  'iips-platform/src/sector-engines/auto/automobile-golden-reference-2.0.0.json',
  'iips-platform/src/sector-engines/auto/automobile-expected-outputs-2.0.0.json',
  'iips-platform/src/sector-engines/auto/automobile-validation-fixtures-2.0.0.json',
  'iips-platform/src/sector-engines/auto/calibration/AutoCalibrationV2.ts',
  'iips-platform/src/sector-engines/auto/scoring/AutoScoreEngineV2.ts',
  'iips-platform/src/sector-engines/auto/evidence/AutoEvidenceV2.ts',
  'iips-platform/src/sector-engines/auto/AutoEngineV2.ts',
  'iips-platform/src/sector-engines/materials/materials-metals-calibration-2.0.0.json',
  'iips-platform/src/sector-engines/materials/materials-metals-golden-reference-2.0.0.json',
  'iips-platform/src/sector-engines/materials/materials-metals-expected-outputs-2.0.0.json',
  'iips-platform/src/sector-engines/materials/materials-metals-validation-fixtures-2.0.0.json',
  'iips-platform/src/sector-engines/materials/calibration/MaterialsCalibrationV2.ts',
  'iips-platform/src/sector-engines/materials/scoring/MaterialsScoreEngineV2.ts',
  'iips-platform/src/sector-engines/materials/evidence/MaterialsEvidenceV2.ts',
  'iips-platform/src/sector-engines/materials/MaterialsEngineV2.ts',
  'iips-platform/src/sector-engines/capital-markets/capital-markets-calibration-2.0.0.json',
  'iips-platform/src/sector-engines/capital-markets/capital-markets-golden-reference-2.0.0.json',
  'iips-platform/src/sector-engines/capital-markets/capital-markets-expected-outputs-2.0.0.json',
  'iips-platform/src/sector-engines/capital-markets/capital-markets-validation-fixtures-2.0.0.json',
  'iips-platform/src/sector-engines/capital-markets/calibration/CapitalMarketsCalibrationV2.ts',
  'iips-platform/src/sector-engines/capital-markets/scoring/CapitalMarketsScoreEngineV2.ts',
  'iips-platform/src/sector-engines/capital-markets/evidence/CapitalMarketsEvidenceV2.ts',
  'iips-platform/src/sector-engines/capital-markets/CapitalMarketsEngineV2.ts',
  'iips-platform/src/sector-engines/energy/energy-calibration-2.0.0.json',
  'iips-platform/src/sector-engines/energy/energy-golden-reference-2.0.0.json',
  'iips-platform/src/sector-engines/energy/energy-expected-outputs-2.0.0.json',
  'iips-platform/src/sector-engines/energy/energy-validation-fixtures-2.0.0.json',
  'iips-platform/src/sector-engines/energy/calibration/EnergyCalibrationV2.ts',
  'iips-platform/src/sector-engines/energy/scoring/EnergyScoreEngineV2.ts',
  'iips-platform/src/sector-engines/energy/evidence/EnergyEvidenceV2.ts',
  'iips-platform/src/sector-engines/energy/EnergyEngineV2.ts',
  'iips-platform/src/sector-engines/industrials/industrials-calibration-2.0.0.json',
  'iips-platform/src/sector-engines/industrials/industrials-golden-reference-2.0.0.json',
  'iips-platform/src/sector-engines/industrials/industrials-expected-outputs-2.0.0.json',
  'iips-platform/src/sector-engines/industrials/industrials-validation-fixtures-2.0.0.json',
  'iips-platform/src/sector-engines/industrials/calibration/IndustrialsCalibrationV2.ts',
  'iips-platform/src/sector-engines/industrials/scoring/IndustrialsScoreEngineV2.ts',
  'iips-platform/src/sector-engines/industrials/evidence/IndustrialsEvidenceV2.ts',
  'iips-platform/src/sector-engines/industrials/IndustrialsEngineV2.ts',
  'iips-platform/src/sector-engines/insurance/insurance-calibration-2.0.0.json',
  'iips-platform/src/sector-engines/insurance/insurance-golden-reference-2.0.0.json',
  'iips-platform/src/sector-engines/insurance/insurance-expected-outputs-2.0.0.json',
  'iips-platform/src/sector-engines/insurance/insurance-validation-fixtures-2.0.0.json',
  'iips-platform/src/sector-engines/insurance/calibration/InsuranceCalibrationV2.ts',
  'iips-platform/src/sector-engines/insurance/scoring/InsuranceScoreEngineV2.ts',
  'iips-platform/src/sector-engines/insurance/evidence/InsuranceEvidenceV2.ts',
  'iips-platform/src/sector-engines/insurance/InsuranceEngineV2.ts',
  'iips-platform/src/sector-engines/utilities/utilities-calibration-2.0.0.json',
  'iips-platform/src/sector-engines/utilities/utilities-golden-reference-2.0.0.json',
  'iips-platform/src/sector-engines/utilities/utilities-expected-outputs-2.0.0.json',
  'iips-platform/src/sector-engines/utilities/utilities-validation-fixtures-2.0.0.json',
  'iips-platform/src/sector-engines/utilities/calibration/UtilitiesCalibrationV2.ts',
  'iips-platform/src/sector-engines/utilities/scoring/UtilitiesScoreEngineV2.ts',
  'iips-platform/src/sector-engines/utilities/evidence/UtilitiesEvidenceV2.ts',
  'iips-platform/src/sector-engines/utilities/UtilitiesEngineV2.ts',
]);
```

### A.3 Exact Permitted `M`-Only Baseline Pins & Protected Zero-Delta Summary

```text
# Class 3A — Authorized M-Only Protected Integration Updates (2 Files Inside A13_PROTECTED_PATHSPECS):
100644 d3202055a78791d7907f3950cbb423fc404990cf  iips-platform/src/integration/EngineRegistry.ts
100644 99ccf7f27a0febfda5ba09d17b8c678066e39a7e  iips-platform/src/integration/EngineApiAdapter.ts

# Class 3B — Separately Authorized M-Only Governance-Test Update (1 File Outside A13_PROTECTED_PATHSPECS, Section 9 Only):
100644 6296aa6a2b2037fce7d9f34786b789f0d7c3a0b1  iips-platform/tests/regression/np12-n4-screen-producer.test.ts

# Class 2 Anchor — Zero-Delta Integration Barrel Inside A13_PROTECTED_PATHSPECS (Keep 100% Byte-Identical):
100644 0544cbbd77782bfee0fe306400fd48518b5fc484  iips-platform/src/integration/index.ts

# Class 2 Zero-Delta Protected Surface Total Under sector-engines/ + integration/index.ts:
#   87 (Batch 4 v1.0.0) + 54 (5 non-Batch-4 engines) + 22 (cross-sector/** incl. 2bb7864f...) + 1 (integration/index.ts) = 164 files (0 edits)
#   Plus 0 edits across ies-*/, iips-cross-sector/**, and program-v1.1-certification/** (incl. 23594e05... & 83faf4f4...).
```

---

## Section G. Pre-Implementation Full-History Baseline Evidence Note (`PA-B4-VER-01` Prerequisite, `2026-12-04` UTC, `§16.409`)

- **Evidence Classification:** **PRE-IMPLEMENTATION BASELINE EVIDENCE ONLY** — this record documents the pre-implementation full-history verification of the untouched repository baseline. It is **NOT** post-implementation `v2.0.0` verification (`PA-B4-VER-01`) and **NOT** live qualification (`PA-B4-QUAL-01` / `CR-7` / `W05`).
- **Preserved Prior Records (`§§A–F` & `Appendix A` Unmodified):**
  - Pre-ratification Revision 3 baseline (`§16.407`): `501b2849486c302a3e56dde800197b4e70b05af3742918ac9c7d0f3d5e0c0e36` (`495` lines, `85,930` bytes)
  - Ratified Revision 3 baseline (`§16.408`): `e5fac689e13bb237a53930f330e320885a17e08a0c756dc98e90ff58e0f212eb` (`537` lines, `92,266` bytes) — **100% preserved verbatim above this section**.
- **Full-History Restoration & Exact Baseline Commit:**
  - Restored complete Git object history in `/home/user/iips-review-recovered/.git` via `git fetch --unshallow --no-tags origin` (`git rev-parse --is-shallow-repository` = **`false`**; zero working-tree, index, branch, or protected-path mutations).
  - Exact baseline commit verified: **`5ca181c7564a063a01265efdfdc5996563888d49`** (`Merge pull request #27 from ramkivs/arena/n4-a12-authority-publication`, tree **`d428cdd6afa7f91ccf8f8301a312b35540ec2ca3`**, direct ancestor of `4bc99741bfa9eee37fc830f27e85a2e1c8bdc72c`).
  - Baseline `RELEASE_NOTES_PROGRAM_v1.2.0.md` at `5ca181c7`: `100644 blob 5446ff70ca44f323c41208afae0c2fbcf12e20df` → current `100644 blob 23594e0545b9eea3b2daa51a0920382dcf42fda8`; `ScreenProducerAdapter.ts` absent at `5ca181c7` → current `100644 blob 2bb7864f930699b16789bbd0ac971a5a342fad67`; `np12-n4-screen-producer.test.ts` unmodified at `100644 blob 6296aa6a2b2037fce7d9f34786b789f0d7c3a0b1`.
- **Full-History `NP-12 N4` Suite Execution (`npx tsx --test --test-reporter=spec tests/regression/np12-n4-screen-producer.test.ts`):**
  - **Result:** **`45 / 45 PASS`** (`45` tests, `0` fail, `0` skipped, `0` cancelled, `duration_ms: 5974.324896`).
  - Resolves the shallow-clone `15/45` (`30` Git-control missing-history failures) prerequisite noted in `§D.2`, `§E`, `§F`, and `§16.408` for the pre-implementation baseline (`assertA13ProtectedSurface` returned `0` violations against `5ca181c7`).
- **Unchanged Gate & Authority Posture:**
  - **`PA-B4-VER-01`:** **`CRITERIA APPROVED ONLY`** (**NOT `PASS`** — still requires separately authorized Batch 4 `v2.0.0` implementation, Stage-2 `approvedBlob` SHA-1 pins across `65 + 2 + 1` paths, post-implementation `tsc`/integration/Track-3/investment/`v2.0.0`/full-history `NP-12 N4` suites, and explicit PA sign-off).
  - **`PA-B4-QUAL-01`:** **`CRITERIA APPROVED ONLY`** (**NOT `PASS`** — `CR-7` and `W05` provenance restrictions remain strict; **0** live `W11` qualifications or ordinary issuer executions; Batch 5 `25 HOLD` and Batch 6 `7` excluded [`5 REJECT CURRENT METRIC` + `2 REJECT AS UNIVERSAL REQUIREMENT` `PA049`/`PA053`] remain excluded).
  - **`PA-B4-IMPL-AUTH`:** **`UNAUTHORIZED`** — Batch 4 `v2.0.0` implementation remains **paused** (`0` source, test, schema, calibration, fixture, API, or `A13` edits made).
- **Synchronized Cross-References:** Parent Docket [`W10-BATCH4-V2-PA-ENGINEERING-AUTHORIZATION-AND-A13-DOCKET-2026-12-04.md`](W10-BATCH4-V2-PA-ENGINEERING-AUTHORIZATION-AND-A13-DOCKET-2026-12-04.md) (`§7`) and Master Register `IIPS_V3_E2E_MASTER_TRACKER_AND_IRR_IPD_DECISION_REGISTER_2026-10-13.md` (`§16.409`, carrying finalized post-note SHA-256 hashes of both documents).

## Section H. Formal Implementation Authorization Record (`PA-B4-IMPL-AUTH: APPROVED`, `2026-12-04` UTC, `§16.410`)

- **Authorization Decision:** **`PA-B4-IMPL-AUTH: APPROVED`** — issued explicitly by **Ramki** (`Principal / Program Authority`, `2026-12-04` UTC) under the formally approved Part C Revision 3 manifest (`§§1–F`, `Appendix A`, pre-baseline `e5fac689...`, pre-auth `§G` baseline `b2524860b0da399605e11efadba0b986f34258134f890fc47ebe150756cd7151` preserved **100% verbatim** above).
- **Strict Scope Limitation (Implementation Authority Only):**
  - Grants **implementation authority ONLY** to execute the exact Part C Revision 3 manifest (`65` `A`-only `v2.0.0` engine files [`32` JSON + `33` TS] across the `8` approved Batch 4 sectors, `M`-only `EngineRegistry.ts` and `EngineApiAdapter.ts`, `M`-only Section 9 `A13_POLICY` update in `np12-n4-screen-producer.test.ts` [`Class 3B`], `0` `indexV2.ts` barrels, all `164` protected existing files untouched, plus additive `v2.0.0` verification suites/fixtures outside `A13`).
  - Does **NOT** grant engine certification, production promotion, or live-execution authority (`PA-B4-VER-01` and `PA-B4-QUAL-01` remain **`CRITERIA APPROVED ONLY`** / **NOT `PASS`** pending complete post-implementation acceptance evidence, Stage-2 `approvedBlob` SHA-1 pins across all `68` paths, and subsequent explicit PA sign-off).
- **Mandatory Preserved Invariants & Stop Conditions:**
  - `v1.0.0` files and behavior preserved byte-identically (`apiVersion: '1.0'`, all `13` existing certified engines unchanged); every `v2.0.0` registry entry initialized as **`PENDING_VERIFICATION`** under strict lifecycle `PENDING_VERIFICATION` → `VERIFIED` → `CERTIFIED`.
  - Mixed-version routing strictly limited to verification/test-harness-only paths (**no live `W11` qualification or ordinary issuer execution**; `CR-7` and `W05` provenance restrictions remain strict; **zero** `v2`-to-`v1` fallback or retry).
  - Industrials NA whitelist **`['backlog']`** only (`aftermarketShare` excluded), rule-specific selector matrix (`subSegment` vs `segment` vs `subsegment`, isolated from `archetype`), zero cross-layer imports, `__naGuard` delivery without modifying `PluginContract.ts` or `RuntimeCoordinator.ts`, and all approved calibration (`PA-B4-CAL-051/055/059`), NA (`PA-B4-NA-01..08, 10`, `PA-B4-NA-09` unused), provenance, and Batch 5 (`25 HOLD`) / Batch 6 (`5 REJECT CURRENT METRIC` + `2 REJECT AS UNIVERSAL REQUIREMENT` `PA049, PA053`) exclusions remain intact.
  - **Stop Condition:** Implementation must halt immediately if completing it requires modifying any file outside the approved manifest or violates any protected invariant.
- **Synchronized Cross-References:** Parent Docket [`W10-BATCH4-V2-PA-ENGINEERING-AUTHORIZATION-AND-A13-DOCKET-2026-12-04.md`](W10-BATCH4-V2-PA-ENGINEERING-AUTHORIZATION-AND-A13-DOCKET-2026-12-04.md) (`§8`) and Master Register `IIPS_V3_E2E_MASTER_TRACKER_AND_IRR_IPD_DECISION_REGISTER_2026-10-13.md` (`§16.410`).

---

## Section I. Post-Implementation Stage-2 Pinning & Verification Ledger (`PA-B4-VER-01` Evidence Submission, `2026-12-04` UTC, `§16.411`)

- **Ledger Classification:** **POST-IMPLEMENTATION STAGE-2 VERIFICATION EVIDENCE SUBMISSION** under granted `PA-B4-IMPL-AUTH: APPROVED` (`§H` / `§8` / `§16.410`). **Gate Status Boundary:** `PA-B4-VER-01` and `PA-B4-QUAL-01` remain **`CRITERIA APPROVED ONLY`** (**NOT `PASS`**) pending explicit Principal / Program Authority (`PA`) sign-off; all `8` `CERTIFIED_ENGINES_V2` entries remain at **`PENDING_VERIFICATION`** (`liveQualificationAllowed: false`).
- **Preserved Prior Records (`§§A–H` & `Appendix A` Unmodified):** Pre-execution Part C Rev 3 (`§H`) SHA-256 **`a6932198868eb6d6e8c3b3362838dbe00cea1c3e4ee962f2b6bb68b75caf48d7`** (`571` lines, `98,911` bytes) preserved **100% verbatim** above this section.
- **Stage-2 Immutable Git Blob Pins (`68 / 68` Authorized Manifest Paths — Staged `100644` in `.git/index`):**
  - **Class 3A (`2` `M`-only Integration Files Inside `A13_PROTECTED_PATHSPECS`, `referenceBlob -> approvedBlob` vs `5ca181c7564a063a01265efdfdc5996563888d49`):**
    1. `iips-platform/src/integration/EngineRegistry.ts`: `d3202055a78791d7907f3950cbb423fc404990cf` → **`39829c2797de7dd05757ce1238950f38ab4a13db`** (`100644`)
    2. `iips-platform/src/integration/EngineApiAdapter.ts`: `99ccf7f27a0febfda5ba09d17b8c678066e39a7e` → **`d1a5f2b2599669a0e0b8bd1aa720a1272204506a`** (`100644`)
  - **Class 3B (`1` `M`-only Governance-Test Update Outside `A13_PROTECTED_PATHSPECS`, Section 9 Only; `L1–1156` Zero Edits vs `4bc99741`):**
    - `iips-platform/tests/regression/np12-n4-screen-producer.test.ts`: `6296aa6a2b2037fce7d9f34786b789f0d7c3a0b1` → **`9467df27baae12c1e9f723c4628c7a0b458c0365`** (`100644`)
  - **Class 1 (`65` `A`-only Batch 4 `v2.0.0` Core Sector-Engine Files, `0` `indexV2.ts` Barrels, Absent at `5ca181c7`):**

```text
# Telecom (9/9):
100644 8023dd764bf8695951b6d71066ce19eda9d45cfa  iips-platform/src/sector-engines/telecom/telecommunications-calibration-2.0.0.json
100644 fd7242271967158347dc104968f58f3159673db0  iips-platform/src/sector-engines/telecom/telecommunications-golden-reference-2.0.0.json
100644 525797adb05db25720660f830b561667684e6232  iips-platform/src/sector-engines/telecom/telecommunications-expected-outputs-2.0.0.json
100644 405141d7099e2f6587d07b29a6da3afba8f33de2  iips-platform/src/sector-engines/telecom/telecommunications-validation-fixtures-2.0.0.json
100644 12081aa0e7bc56a66db72458e5a425d838ed63b0  iips-platform/src/sector-engines/telecom/calibration/TelecomCalibrationV2.ts
100644 969a2a8a9575b7644e650bfbfed652adbdec66ef  iips-platform/src/sector-engines/telecom/scoring/TelecomScoreEngineV2.ts
100644 2e6dcd57c873cc1699d46069e496fa1c47682c3b  iips-platform/src/sector-engines/telecom/decision/TelecomDecisionV2.ts
100644 ddeab3194dcd1c6a56bf14a7a59813c472eccfd8  iips-platform/src/sector-engines/telecom/evidence/TelecomEvidenceV2.ts
100644 03a2fe1ce5768dba9b0a9936195215dc6bae8ba6  iips-platform/src/sector-engines/telecom/TelecomEngineV2.ts

# Auto (8/8):
100644 0e01708139a6ebdcaf9daa0274d7ceba73ecd27e  iips-platform/src/sector-engines/auto/automobile-calibration-2.0.0.json
100644 72e9e4ec89d67e274112ee92df2132462ffb00ea  iips-platform/src/sector-engines/auto/automobile-golden-reference-2.0.0.json
100644 69a45aed37ac0359a019316c9ff0e34491c7a26b  iips-platform/src/sector-engines/auto/automobile-expected-outputs-2.0.0.json
100644 2defa97c38f711484ff3e8c1bebf3e490f09fe0a  iips-platform/src/sector-engines/auto/automobile-validation-fixtures-2.0.0.json
100644 d4c1e372284f8a9109d6870920c4c307f7ccfe2a  iips-platform/src/sector-engines/auto/calibration/AutoCalibrationV2.ts
100644 b85fd26183eadb87b3f5318c26fcf7663f7a0b0a  iips-platform/src/sector-engines/auto/scoring/AutoScoreEngineV2.ts
100644 04d91cb7b481bff062e8d2c6ff57bdf84c0d2036  iips-platform/src/sector-engines/auto/evidence/AutoEvidenceV2.ts
100644 35c840a8c8b969d07f61f545753d80f1dfb97fad  iips-platform/src/sector-engines/auto/AutoEngineV2.ts

# Materials & Metals (8/8):
100644 b9a923e05c0f7326254a0956590b0dea7d992384  iips-platform/src/sector-engines/materials/materials-metals-calibration-2.0.0.json
100644 0762ad27abbefb03c4cf40eac083d5a7c074c801  iips-platform/src/sector-engines/materials/materials-metals-golden-reference-2.0.0.json
100644 4d4a11c2274e1d1e8ed2bdf53354bfdb24391590  iips-platform/src/sector-engines/materials/materials-metals-expected-outputs-2.0.0.json
100644 e19c7af087152929b5fb363a2ed445f33d2cb7e4  iips-platform/src/sector-engines/materials/materials-metals-validation-fixtures-2.0.0.json
100644 1389c846e1fec65045e8e69aa97dfc90675367b9  iips-platform/src/sector-engines/materials/calibration/MaterialsCalibrationV2.ts
100644 4c3a649cbb8657dd4042ddffe5d2e9bc646ffdbd  iips-platform/src/sector-engines/materials/scoring/MaterialsScoreEngineV2.ts
100644 71c109f917937570b9cd780162c4592efcdf741f  iips-platform/src/sector-engines/materials/evidence/MaterialsEvidenceV2.ts
100644 26a513038f89a5041e6d1d1c5525e976896e6370  iips-platform/src/sector-engines/materials/MaterialsEngineV2.ts

# Capital Markets (8/8):
100644 115d5586e251d1040b75ee32da3ca6eaa6d2032f  iips-platform/src/sector-engines/capital-markets/capital-markets-calibration-2.0.0.json
100644 5168658421469aacc7a8e0f608f3c323cfcede36  iips-platform/src/sector-engines/capital-markets/capital-markets-golden-reference-2.0.0.json
100644 4e19366ac73f861811414c1b6103ec09d35cb882  iips-platform/src/sector-engines/capital-markets/capital-markets-expected-outputs-2.0.0.json
100644 27d389a0faca60e1078393519f0c522e1b059988  iips-platform/src/sector-engines/capital-markets/capital-markets-validation-fixtures-2.0.0.json
100644 efcc798ccbeb20574d7ece62640ddb9677c1abf5  iips-platform/src/sector-engines/capital-markets/calibration/CapitalMarketsCalibrationV2.ts
100644 0d6d6bb0bca9697b73c0b2ecafee1bfc5b84e50a  iips-platform/src/sector-engines/capital-markets/scoring/CapitalMarketsScoreEngineV2.ts
100644 5291c6164e184d94a56795ebdb83229d88c13079  iips-platform/src/sector-engines/capital-markets/evidence/CapitalMarketsEvidenceV2.ts
100644 fd3ae74c2f6da9e22622f1ed2034b577f4c39dbe  iips-platform/src/sector-engines/capital-markets/CapitalMarketsEngineV2.ts

# Energy (8/8):
100644 2ef73153d8af3e6cbb8e7bdcf932fea1e0d18044  iips-platform/src/sector-engines/energy/energy-calibration-2.0.0.json
100644 3e7bb56a1db74b3a9ba57e77ab6b4bebdcb9b9ac  iips-platform/src/sector-engines/energy/energy-golden-reference-2.0.0.json
100644 c2c3dc28afeb2a0907a46778b50c42f0cb4802f6  iips-platform/src/sector-engines/energy/energy-expected-outputs-2.0.0.json
100644 e33fb4e56e7f209a3acc6130d36881ec62b885bd  iips-platform/src/sector-engines/energy/energy-validation-fixtures-2.0.0.json
100644 383bbcde54eedba3c2c5519c4b41737c445dbe17  iips-platform/src/sector-engines/energy/calibration/EnergyCalibrationV2.ts
100644 3fa8507e2d64927ec2777f32f4c4a923fe1b73d1  iips-platform/src/sector-engines/energy/scoring/EnergyScoreEngineV2.ts
100644 b60d4622a1ff72b746e7c20520b27af136f502ad  iips-platform/src/sector-engines/energy/evidence/EnergyEvidenceV2.ts
100644 79b156b8bd99360213bbda534e7634210fc85cc3  iips-platform/src/sector-engines/energy/EnergyEngineV2.ts

# Industrials (8/8):
100644 df717037dab6f379042ff0ac8712c50fe0a9405e  iips-platform/src/sector-engines/industrials/industrials-calibration-2.0.0.json
100644 a51b1aac25d593be3cb8ea47f1207b9c6becfbba  iips-platform/src/sector-engines/industrials/industrials-golden-reference-2.0.0.json
100644 44f7dc972ae0beec548cb7fbef8b1a0c9c34c857  iips-platform/src/sector-engines/industrials/industrials-expected-outputs-2.0.0.json
100644 7087adb1c8567cedde8b9b65d73c48a801767302  iips-platform/src/sector-engines/industrials/industrials-validation-fixtures-2.0.0.json
100644 30659741556857f7e21e4b8cb82386576f3963d2  iips-platform/src/sector-engines/industrials/calibration/IndustrialsCalibrationV2.ts
100644 fd228cb85276a080605aebb080f017e2d8e828de  iips-platform/src/sector-engines/industrials/scoring/IndustrialsScoreEngineV2.ts
100644 48f92aa4ae22c774638593b30f72cc9a43b8ba0b  iips-platform/src/sector-engines/industrials/evidence/IndustrialsEvidenceV2.ts
100644 8576a276416576ed3e98638c20e81dac1ca6f644  iips-platform/src/sector-engines/industrials/IndustrialsEngineV2.ts

# Insurance (8/8):
100644 d36cd5010c5e7f00ffdfc824b9e45092f6d7055d  iips-platform/src/sector-engines/insurance/insurance-calibration-2.0.0.json
100644 afb17dc55c8b5f80d02877476e3552a475d9e65e  iips-platform/src/sector-engines/insurance/insurance-golden-reference-2.0.0.json
100644 a57aba648d858f1ca0ea29bffcb38ec138b19f88  iips-platform/src/sector-engines/insurance/insurance-expected-outputs-2.0.0.json
100644 7256dc998740ee194265f2f6035eccbfdc9a2eb7  iips-platform/src/sector-engines/insurance/insurance-validation-fixtures-2.0.0.json
100644 8bfa25cd8da1308adc6212e2c744951db0c09710  iips-platform/src/sector-engines/insurance/calibration/InsuranceCalibrationV2.ts
100644 c244847e92dd409b892020cdda4d8eb82fa40094  iips-platform/src/sector-engines/insurance/scoring/InsuranceScoreEngineV2.ts
100644 93cd549c10bbb11ba561eded97d5712aac17d58f  iips-platform/src/sector-engines/insurance/evidence/InsuranceEvidenceV2.ts
100644 f396f11db10b0dd379f9aae8f61352a181fffa0c  iips-platform/src/sector-engines/insurance/InsuranceEngineV2.ts

# Utilities (8/8):
100644 238d45e683f5852492d867775e80fda9b139996d  iips-platform/src/sector-engines/utilities/utilities-calibration-2.0.0.json
100644 ec6b65019bbf5393f497a11462ac0cede1bd61dd  iips-platform/src/sector-engines/utilities/utilities-golden-reference-2.0.0.json
100644 a9e593d155652c54cc324409e2051988092f66aa  iips-platform/src/sector-engines/utilities/utilities-expected-outputs-2.0.0.json
100644 ed2c2509b97a9b839e5d040e70ee8500f1dbfac4  iips-platform/src/sector-engines/utilities/utilities-validation-fixtures-2.0.0.json
100644 3a62aa9a9ed8ab612d672fef90cbb3a058c8d295  iips-platform/src/sector-engines/utilities/calibration/UtilitiesCalibrationV2.ts
100644 b290cd55bd4893a3ef6ca4c9639198ba2b897bfa  iips-platform/src/sector-engines/utilities/scoring/UtilitiesScoreEngineV2.ts
100644 3b16336437cf26b73630eb76067eca7938cb2ac9  iips-platform/src/sector-engines/utilities/evidence/UtilitiesEvidenceV2.ts
100644 17cb0f3be793c656e78de45f5df2b2e88fa9104a  iips-platform/src/sector-engines/utilities/UtilitiesEngineV2.ts
```

  - **Additive Verification Artifacts Outside `A13_PROTECTED_PATHSPECS` (`2` Files):**
    - `iips-platform/tests/integration/fixtures/batch4-v2-replay-baseline.json`: Git blob **`12f60a3287ebc11ebc1d78bd3037ea9fb62b71aa`**
    - `iips-platform/tests/integration/batch4-v2-engines-and-na-guard.test.ts`: Git blob **`51b43ecac95593f19f216a40127e75294e890abe`**
- **Protected Surface Verification (`git diff --no-renames --name-status 5ca181c7` Across All 5 `A13_PROTECTED_PATHSPECS`):**
  - Total baseline protected files at `5ca181c7`: **`219`** (`162` `sector-engines` + `3` `integration` + `29` `iips-cross-sector` + `25` `program-v1.1-certification` + `0` `ies-*`).
  - Observed diff vs `5ca181c7`: exact **`3 M`** (`RELEASE_NOTES_PROGRAM_v1.2.0.md` `23594e05...` + `EngineRegistry.ts` `39829c27...` + `EngineApiAdapter.ts` `d1a5f2b2...`) + exact **`66 A`** (`ScreenProducerAdapter.ts` `2bb7864f...` + `65` `v2.0.0` core files); **`216`** baseline protected files untouched at `0`-delta vs `5ca181c7` (`162` `sector-engines` + `1` `integration/index.ts` + `29` `iips-cross-sector` + `24` remaining `program-v1.1-certification` files; plus `ScreenProducerAdapter.ts` `2bb7864f...` & `RELEASE_NOTES` `23594e05...` unmodified vs `4bc99741`, yielding `164` `0`-delta files under `sector-engines/** + integration/index.ts` vs `4bc99741`), **`0 D`**, **`0 R`**, **`0 T`**, **`0` unstaged protected edits**.
- **Post-Implementation Test & Compliance Ledger (`Node v22.22.3`, `2026-12-04` UTC):**
  - `npm run typecheck` (`tsc --noEmit`): **`PASS`** (`0` errors, exit `0`)
  - `npm run lint:rosters` (`tsx scripts/lint-roster-sectors.ts`): **`PASS`** (`19 / 19` rosters checked, `0` failed, exit `0`)
  - `npm test` (`tsx --test src/**/*.test.ts tests/regression/*.test.ts`): **`684 / 684 PASS`** (`0` fail, `0` skipped, exit `0`, `53,014.7 ms`)
  - `npx tsx --test tests/regression/np12-n4-screen-producer.test.ts`: **`51 / 51 PASS`** (`0` fail, full-history `A13ProtectedSurface` + Stage-2 `68`-pin + `indexV2.ts`/symlink/exec/zero-delta/`--no-renames` negative controls)
  - `npx tsx --test tests/regression/program-v1.1-track3-replay-certification.test.ts`: **`11 / 11 PASS`** (`0` fail)
  - `npx tsx --test tests/integration/*.test.ts` (all 5 suites — `batch4-v2-engines-and-na-guard`, `csip-product-e2e`, `engine-api-integration`, `evidence-provenance-integration`, `replay-e2e`): **`37 / 37 PASS`** (`0` fail, `8 / 8 PASS` on `[B4-V2-*]`)
  - Core `tests/investment/` (`constraints`, `w10IssuerEngineMapping`, `w10IssuerEngineQualification`, `w11IssuerEngineExecution`, `dataset-schema-v2`, `dataset-schema-v4`, `dataset-schema-v5`, `s4r6-operating-metric-gating`): **`177 / 177 PASS`** across `38` suites (`0` fail; pre-existing base failure at `w05Step1Capture.test.ts:217` on untouched `tools/windows/w05` scripts vs `4bc99741` preserved cleanly with `0` edits to `src/investment/**` or `tests/investment/**`).
- **Synchronized Cross-References:** Parent Docket [`W10-BATCH4-V2-PA-ENGINEERING-AUTHORIZATION-AND-A13-DOCKET-2026-12-04.md`](W10-BATCH4-V2-PA-ENGINEERING-AUTHORIZATION-AND-A13-DOCKET-2026-12-04.md) (`§9`) and Master Register `IIPS_V3_E2E_MASTER_TRACKER_AND_IRR_IPD_DECISION_REGISTER_2026-10-13.md` (`§16.411`).

---

## §J. Recorded PA Sign-Off for `PA-B4-VER-01` & Submission of `PA-B4-QUAL-01` Decision Packet (`2026-12-04` UTC)

- **Recorded Verification Gate Status:** **`PA-B4-VER-01: PASS` (`PA SIGNED OFF 2026-12-04 UTC` by Ramki — Principal / Program Authority)**
- **Pre-`§J` Engineering & Stage-2 Pin Anchor Preserved Verbatim:** `§§A–I` and `Appendix A` above remain unmodified byte-for-byte (pre-`§J` anchor SHA-256 **`3c5e273d8c56a13734eee0ae0e69a3208243ca1ff784e06670c212a9d6d2e733`**, `685` lines, `112,507` bytes; `68 / 68` Stage-2 pins + `2` additive integration artifacts = **`70 / 70` exact SHA-1 parity** verified against `.git/index` and working tree).
- **`CERTIFIED_ENGINES_V2` Registry Posture Held Unchanged:** All `8` `CERTIFIED_ENGINES_V2` entries in `iips-platform/src/integration/EngineRegistry.ts` (`39829c2797de7dd05757ce1238950f38ab4a13db`) remain strictly at **`verificationStatus: 'PENDING_VERIFICATION'`** with **`liveQualificationAllowed: false`** pending explicit PA decision on `PA-B4-QUAL-01`.
- **`PA-B4-QUAL-01` Qualification Gate Status & Decision Packet:** **`CRITERIA APPROVED ONLY` (`NOT PASS` — awaiting explicit PA decision)**. Final PA Decision Packet published at [`W10-BATCH4-PA-QUAL-01-DECISION-PACKET-2026-12-04.md`](W10-BATCH4-PA-QUAL-01-DECISION-PACKET-2026-12-04.md) (`121` lines, `27,705` bytes, SHA-256 **`f09fe195b95002664534556d72af2af4c96cef20c03051e5f501f2d0f6a7bb2e`**).
- **Synchronized Cross-References:** Parent Docket [`W10-BATCH4-V2-PA-ENGINEERING-AUTHORIZATION-AND-A13-DOCKET-2026-12-04.md`](W10-BATCH4-V2-PA-ENGINEERING-AUTHORIZATION-AND-A13-DOCKET-2026-12-04.md) (`§10`) and Master Register `IIPS_V3_E2E_MASTER_TRACKER_AND_IRR_IPD_DECISION_REGISTER_2026-10-13.md` (`§16.412`).

---

## §K. Recorded PA Ruling on `PA-B4-QUAL-01` — Option Q-1 Approved (`2026-12-04` UTC)

- **Recorded Qualification Gate Ruling (`Option Q-1`):** **`PA-B4-QUAL-01: NOT PASSED (QUALIFICATION LOCK RETAINED / BOUNDARY CRITERIA ENFORCED)`** (`PA APPROVED 2026-12-04 UTC` by Ramki — Principal / Program Authority).
- **Pre-`§K` Engineering, `70`-Pin & `PA-B4-VER-01` Ledger Preserved Verbatim:** `§§A–J` and `Appendix A` above remain unmodified byte-for-byte (pre-`§K` anchor SHA-256 **`9933acab97259691895a8cabd7c6b74af64e0b4c2ff7ed50cecb4ea1fe4eecc2`**, `696` lines, `114,257` bytes; all `68 / 68` Stage-2 SHA-1 pins + `2` additive integration artifacts = **`70 / 70` exact SHA-1 parity** preserved).
- **`CERTIFIED_ENGINES_V2` & Gap Posture Locked Without Stage-3 Transition:**
  - All `8 / 8` `CERTIFIED_ENGINES_V2` entries in `iips-platform/src/integration/EngineRegistry.ts` (`39829c2797de7dd05757ce1238950f38ab4a13db`) remain strictly at **`verificationStatus: 'PENDING_VERIFICATION'`** and **`liveQualificationAllowed: false`**.
  - All `6` qualification gaps **`Q-GAP-1` through `Q-GAP-6`** (`§2.2` & `§6` of Decision Packet) remain open; zero Stage-3 registry transitions, zero `src/investment/**` edits, and zero live `W11` executions are authorized.
- **Synchronized Cross-References:**
  - Qualification Decision Packet (`§6` Option Q-1 Recorded): [`W10-BATCH4-PA-QUAL-01-DECISION-PACKET-2026-12-04.md`](W10-BATCH4-PA-QUAL-01-DECISION-PACKET-2026-12-04.md) (`147` lines, `32,502` bytes, SHA-256 **`9c3b229187341a6675c7aeb6cf8a57c384d3de130dda064ced4e91e7ab1ef2a0`**).
  - Parent Docket [`W10-BATCH4-V2-PA-ENGINEERING-AUTHORIZATION-AND-A13-DOCKET-2026-12-04.md`](W10-BATCH4-V2-PA-ENGINEERING-AUTHORIZATION-AND-A13-DOCKET-2026-12-04.md) (`§11`) and Master Register `IIPS_V3_E2E_MASTER_TRACKER_AND_IRR_IPD_DECISION_REGISTER_2026-10-13.md` (`§16.413`).



