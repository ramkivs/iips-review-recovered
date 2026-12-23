# W11 — Order 13 / Wave 5: Telecom (IES-016) `v3.0.0` — Audit and Phase / Wave Plan

| Field | Value |
| :--- | :--- |
| Work item | Order `13`, Wave `5` — `sector.telecom` (`IES-016`) → `v3.0.0` (from `v2`) |
| Baseline audited | `main@bdecf7a` (2026-12-23) |
| Attached evidence | One screenshot row, `5422 × 41 px` (single spreadsheet row, 7 populated columns; trailing columns blank). Transcribed verbatim in §1. |
| Status of this document | **PLAN ONLY — no code built yet.** Phase 1 decisions (§7) are the only inputs needed before building. |
| Operating context (binding) | **Local, single-user, non-production application. Zero external distribution, no production deployment.** This overrides the governance flow in earlier drafts: no signed grants, no `PA` sign-off instruments, no independent/third-party review, no enrolment/entry/VR/promotion ceremony, no human-only evidence-capture bottleneck where direct verification works. Only real engineering and data-integrity guardrails apply (§8). |
| Companion register | `docs/integration/W11-TELECOM-ORDER13-WAVE5-PHASE-PLAN-2026-12-23.csv` (one row per Phase 1–3 task) |

---

## 0. Executive verdict

The attached row is **directionally right about the work, and over-built about the process**.

* **The work is real and small:** Telecom is `0 GREEN / 4 AMBER / 4 RED` on 8 required inputs; there are no `v3` files; `TL-002` has no declared scale, `TL-006` has no V3 scores, `TL-007` has no source. A one-sector V3 build (scorer + calibration + host) is a few files.
* **Two claims were stale, and this plan stops re-litigating them:** `TL-005`'s `51-A` fix is already built and wired in `v2.0.0` (8/8 fence tests pass); `TL-006`'s derivation (`TELECOM_FCF_YIELD_MCAP_PCT`) already exists in contracts/resolver — only the score decision and mapping flip remain.
* **What the previous draft got wrong:** it gated a local build behind EV-1 evidence capture, a `G-3.Telecom` grant, score instruments, A13 pinning, an `E-06` corpus, and VR/promotion waves. None of that is needed to build and verify a local engine safely. The binding constraints are the ones in §8: don't fabricate data or thresholds, don't break V1/V2, and fix the real unit mismatches.
* **Recommendation:** answer the 4 inputs in §7 (defaults are proposed so a single "defaults OK" starts the build), then execute Phases 1→3 in order. Phase 2 is one focused commit set; Phase 3 wires and proves it.

---

## 1. Transcription of the attached row (verbatim)

| Column | Cell |
| :--- | :--- |
| Order | `**13**` |
| Wave | `**Wave 5** *(Red W10 blockers — fix design/code first)*` |
| Sector Engine | `**Telecom**` (`IES-016`) |
| Target E2E Version | `v3.0.0` *(from `v2`)* |
| Why This Position | `0G/4A/4R` — **half** the contract is red (`4/8`), plus `4` structural-tests-only. No `v3` files yet. |
| Remaining Work to Go End-to-End | Assemble `EV-1` (`9` subscriber obs for `TL-002`; `0/9` today), resolve `TL-005` (`CONFLICT`), finalize/implement `TL-006` FCF yield `v3` bands/scores, implement `TL-007` removal (`PA-PH-A-17`) → build `v3` → E-06 → verify, wrap, promote, wire. |
| Main Dependency / Blocker | `4` red rows (`TL-002/005/006/007`), EV-1 `0/9` assembled, no `v3` files. |
| *(trailing columns in image)* | *(blank — no status, owner, date or evidence link is visible in the attachment)* |

> The attachment is one row, not the Wave-5 register. This plan covers only `IES-016`.

---

## 2. Audit verdict by claim

| # | Claim in the row | Verdict | Evidence at baseline `bdecf7a` |
| :--- | :--- | :--- | :--- |
| A1 | `0G/4A/4R`; half the contract red (`4/8`) | ✅ **Confirmed** | `W10-REQUIRED-INPUT-RECONCILIATION-…-2026-12-04.md` §4.11, rows 90–97: `TL-001/003/004/008` AMBER, `TL-002/005/006/007` RED. |
| A2 | `4` structural-tests-only | ✅ **Confirmed** | All 4 AMBER rows: *"authorized · implemented · structural tests only"* — no telecom sector acceptance suite. Phase 3 adds targeted V3 tests; no separate acceptance ceremony. |
| A3 | No `v3` files yet | ✅ **Confirmed** | No `*V3*` file under `sector-engines/telecom/`; no `TelecomEngineV3` host; no `sector.telecom` entry in `CERTIFIED_ENGINES_V3`. Only v1/v2 classes + `telecommunications-calibration-{1,2}.0.0.json` exist. |
| A4 | `EV-1`: `0/9` assembled | ✅ **Fact confirmed; ❌ not a blocker** | `artifacts/ev-1-telecom/manifest-template.json`: `0/9`, all `MISSING EVIDENCE` (checker passes). Under the local constraint, `TL-002` bands are set by a Phase-1 design decision from issuer-reported subscriber data — no 9-observation capture gate. If a value is unavailable, it is recorded as missing, never invented (§8). |
| A5 | Resolve `TL-005` (`CONFLICT`) | ⚠️ **Stale — already resolved in `v2.0.0`** | Mapping row still `CONFLICT` (`mapping.ts:3121`, v1 profile). Fix implemented: `TelecomScoreEngineV2`/`CalibrationV2`/`EngineV2`, `<2.0:90 / 2.0–<3.5:75 / 3.5–<5.5:55 / ≥5.5:30`, `leverageAlert 5.5`, `>=`, reject non-finite / `< 0`; `batch4-v2-…` 8/8 pass. V3 = carry forward verbatim. |
| A6 | Finalize/implement `TL-006` `v3` bands/scores | ⚠️ **Half-stale** | Derivation exists (`operatingMetrics.ts:230`, `DERIVATIONS` `mapping.ts:225`, `resolve.ts:2468`, V6 `LEASE_PRINCIPAL_PAID`); boundaries `<0 / 0–3 / 3–6 / ≥6` fixed. Missing only: 4 numeric scores + mapping flip (`UNMAPPED`, `mapping.ts:3137`). |
| A7 | Implement `TL-007` removal | ✅ **Removal is the right call; unimplemented** | No canonical source exists (commercial panels / TRAI has no scalar index). Still `REQUIRED` at weight `0.4` of `quality` in V1/V2. Phase 1 confirms; Phase 2 removes. |
| A8 | Build `v3` → E-06 → verify, wrap, promote, wire | ❌ **Superseded by this plan** | No `E-06` corpus, VR, or promotion waves for a local app. Replacement flow: decide → build → test → wire (§5). |
| A9 | Target `v3.0.0` *(from `v2`)* | ⚠️ **Imprecise** | "From `v2`" = carry forward V2 semantics (`51-A`, segment pillar weights), not upgrade a certified base. V1/V2 stay byte-identical. |
| A10 | `ies-016-telecom/` holds only the freeze manifest | ℹ️ **Not a defect** | V3 artifacts live in `iips-platform/`, as for every peer sector. |

---

## 3. Per-field audit — `TL-001` … `TL-008`

| Field | Meaning | Mapping state | Code / calibration state | `v3.0.0` change |
| :--- | :--- | :--- | :--- | :--- |
| `TL-001` | ARPU | `MAPPED` | Frozen bands; scored in V1/V2 | Carry forward. |
| `TL-002` | Subscribers | `CONFLICT` | Bands `1,000 / 3,000 / 6,000` — *"COUNT in an unspecified scale"* (`mapping.ts:3082`); also `50%` of `valuation` in V1/V2 | **Phase-1 decision:** explicit unit + bands. Then `valuation = 100% TL-008`. |
| `TL-003` | Revenue growth | `DERIVED` | `REVENUE_GROWTH_YOY_PCT` | Carry forward. |
| `TL-004` | EBITDA margin | `DERIVED` | `EBITDA_MARGIN_PCT` | Carry forward. |
| `TL-005` | Debt / EBITDA | `CONFLICT` (v1 profile) | **Correct `51-A` in V2**; V1 bands inverted | Carry `51-A` into V3 verbatim. No decision needed. |
| `TL-006` | FCF yield | `UNMAPPED` | Derivation wired; frozen bands `<2/2–4/4–15/≥15` superseded | **Phase-1 decision:** 4 scores for `<0 / 0–3 / 3–6 / ≥6`. Flip to `DERIVED` on `TELECOM_FCF_YIELD_MCAP_PCT`. |
| `TL-007` | Network quality | `UNMAPPED` | `REQUIRED`, `0.4` of `quality` in V1/V2; no source | **Phase-1 confirm:** remove from V3; `quality = 100% TL-001`. |
| `TL-008` | Capex intensity | `DERIVED` | `CAPEX_TO_REVENUE_PCT` | Carry forward; becomes sole `valuation` input. |

**Pillar deltas V2 → V3 (the whole design change):**

| Pillar | V1/V2 | V3 | Source |
| :--- | :--- | :--- | :--- |
| `quality` | `TL-001` 0.6 + `TL-007` 0.4 | `TL-001` 1.0 | Phase-1 decision (§7 #3) |
| `valuation` | `TL-008` 0.5 + `TL-002` 0.5 | `TL-008` 1.0 | Phase-1 decision (§7 #1) |
| `growth` / `risk` / `profitability` / `capitalEfficiency` | unchanged constituents | unchanged | Carry forward |
| Top-level pillar weights | segment maps (integrated / wireless / wireline) | unchanged, byte-compared | Carry forward |

---

## 4. Cross-cutting findings (engineering only)

* **F-01 — `TL-002` scale is undefined.** The frozen `1,000 / 3,000 / 6,000` thresholds only make sense in an undeclared multiple. No band decision is valid until the input unit is fixed (Phase 1 #1). A whole count of `6,000` subscribers is not a plausible Indian telecom base.
* **F-02 — `TL-006` mapping row is stale text.** The derivation exists and is `policyGate: 'NONE'`, but the row still reads `source: none('no canonical FCF-yield metric')`. The flip is a one-row edit plus test-count/digest update — not new derivation work.
* **F-03 — `TL-005` must be copied, not redesigned.** V1 scores higher leverage higher (`<2:40 … ≥9:90`); V2 `51-A` is the fix. V3 copies V2's bands, `>= 5.5` alert and validation exactly; any "improvement" here is scope creep.
* **F-04 — Wiring has two test-visible touchpoints.** `makeRegisteredEngineV3()` requires both a `CERTIFIED_ENGINES_V3` entry and an `ENGINE_FACTORY_V3` entry. Two tests assert `CERTIFIED_ENGINES_V3.length === 8` (`v3-hospitality-api.test.ts:69`, `v3-wave3-api.test.ts:94`) — bump to `9` in the same commit set as the telecom entry.
* **F-05 — Screen surface is already safe, but re-verify.** `ScreenProducerAdapter.ts:193` pins telecom screening to `['TL-002', 'TL-003']` (no `TL-007`). Phase 3 re-runs `np12-n4-screen-producer` after the `TL-002` unit change.
* **F-06 — V1/V2 are pinned.** `batch4-v2-engines-and-na-guard.test.ts` (8/8) and the V2 replay baseline must stay green; any edit to a V1/V2 file, calibration or golden set is a defect.
* **F-07 — A13 pin: update only if a check enforces it.** No unit test in `tests/` hashes `*V3*` files for A13; pin/manifest checks live in `scripts/w11-*`. Phase 3 runs the relevant check and regenerates the pin in the same commit set only if it fails — no pre-emptive ceremony.
* **F-08 — Count/digest churn is part of Phase 2.** Flipping `TL-006` changes `mappingDigest` and `w10IssuerEngineMapping` expected counts (26 tests currently pass). Update them in the mapping commit, not as an afterthought.

---

## 5. Phase plan (3 phases)

### Phase 1 — Quick Design Calls (decisions made inline, recorded in this doc)

No formal instruments. Decisions land as comments/notes in the calibration JSON and mapping row, next to the numbers they govern.

1. **1.1 `TL-002` definition & source.** Pick: issuer-reported total vs active subscribers; India-only vs as-reported scope; input unit and the 3 band thresholds. Record the chosen definition in `mapping.ts` (meaning/unit/scale) so a future reader knows exactly what a `TL-002` value is. Missing/invalid input → fail closed (`missing-or-invalid required field`), never defaulted to `0`.
2. **1.2 `TL-006` scores.** Pick the 4 numeric scores for `<0 / 0–3 / 3–6 / ≥6`. Boundaries are already fixed; only the scores are open. Signed-negative yield goes to the lowest band (not floored).
3. **1.3 `TL-007` removal.** Confirm: `TL-007` dropped from V3 `REQUIRED_FIELDS` and calibration; `quality = 100% TL-001`; `valuation = 100% TL-008`; top-level pillar weights unchanged. If a caller still supplies `TL-007`, it is ignored (not scored, not required) — record that assumption in code.

**Exit:** the 4 inputs in §7 answered. Nothing is built before this — but nothing else gates it either.

### Phase 2 — Mapping & Build `v3.0.0` (one focused commit set)

1. **2.1 Mapping.** Flip `TL-006` `UNMAPPED → DERIVED` on `TELECOM_FCF_YIELD_MCAP_PCT` (correct the stale `source: none` text); record `TL-007` as removed in `v3.0.0` only; record the `TL-002` unit from Phase 1. Update `mappingTotals()` / `mappingDigest` and `w10IssuerEngineMapping` counts in the same commit. V1/V2 rows and files untouched.
2. **2.2 New files** (peer V3 pattern: scorer + calibration loader + host — no `DecisionV3`/`EvidenceV3`, no `*-3.0.0` golden sets; V3 peers ship none):
   * `sector-engines/telecom/scoring/TelecomScoreEngineV3.ts` — `REQUIRED_FIELDS` drops `TL-007`; `quality = s(TL-001)`; `valuation = s(TL-008)`; `TL-005` `51-A` verbatim (descending bands, `>= 5.5` alert, reject non-finite / `< 0`, `debtEbitda` cross-check as in V2); zero-NA guard carried from V2.
   * `sector-engines/telecom/calibration/TelecomCalibrationV3.ts` + `telecommunications-calibration-3.0.0.json` — `TL-002` bands in the Phase-1 unit; `TL-006` family `<0 / 0–3 / 3–6 / ≥6` with Phase-1 scores; no `TL-007` family; segment pillar weights byte-compared to V2.
3. **2.3 Wiring.** Add `TelecomEngineV3` host (in `EngineApiAdapter.ts`, alongside `UtilitiesEngineV3`/`MaterialsEngineV3`), register it in `ENGINE_FACTORY_V3`, and add the `sector.telecom` entry to `CERTIFIED_ENGINES_V3` — dispatchable via `apiVersion: '3.0'` in the same commit set. Keep `liveQualificationAllowed: false` / `routingEligible: false` on the entry as an honesty flag; there is no separate registry/promotion wave.

### Phase 3 — Verify & Wire

1. **3.1 Targeted tests** (`tests/investment/g3-telecom-v3.test.ts` + `tests/integration/v3-telecom-api.test.ts`): all 7 retained fields scored; `valuation === s(TL-008)`; `quality === s(TL-001)`; `TL-007` absent from required fields and calibration, ignored if supplied; `TL-005` boundaries at `2.0 / 3.5 / 5.5` (alert engages *at* `5.5`); `TL-006` negative yield → lowest band; `TL-002` scale (no undeclared rescaling); missing/non-finite input fails closed; monotonicity of every V3 family; `apiVersion '3.0'` dispatch + `listEngines('3.0')` includes telecom.
2. **3.2 Regression.** `npm run typecheck` (`tsc --noEmit`); V3 suites; `batch4-v2-engines-and-na-guard.test.ts` (**8/8**); V2 replay byte-identical; `w10IssuerEngineMapping` + qualification suite; `np12-n4-screen-producer`; `npm run lint:rosters`. Bump the two `CERTIFIED_ENGINES_V3.length === 8` assertions to `9`. Run the relevant `scripts/w11-*` pin check; regenerate the A13 pin only if it fails (F-07).
3. **3.3 Wire.** Confirm the local runner dispatches `sector.telecom` under `apiVersion: '3.0'` and returns V3 scores end-to-end. Done.

---

## 6. Critical path

```
§7 inputs (4 decisions) ──► Phase 2 (mapping + build, one commit set) ──► Phase 3 (tests + wire)
```

`TL-006` scores and `TL-002` bands are independent of each other — both are one-line answers in §7. There is no evidence-capture task on the path: if a subscriber value is not available locally, the engine records it as missing and the test asserts that behaviour. The only serial dependency is Phase 1 → Phase 2 (the calibration JSON cannot be written before the unit and scores exist).

---

## 7. Inputs needed from you (4 — reply with defaults or overrides)

Answer in one message, e.g. *"1 defaults, 2 40/60/75/90, 3 yes, 4 minimal"*. Defaults are proposed, not silently used — Phase 2 waits for your confirmation.

1. **`TL-002` — metric definition, source, unit, bands.** *Default:* issuer-reported subscriber base as filed (active where the filing states active, else total subscriber base; scope as filed, recorded in the mapping note). Input unit: **millions** (e.g. `400.0` = 400M). Bands: `<100 → 40`, `100–<200 → 60`, `200–<350 → 75`, `≥350 → 90`. *Override if you prefer:* whole counts (thresholds ×1e6, scorer unchanged), India-only only, or different thresholds.
2. **`TL-006` — 4 scores.** Boundaries fixed: `<0 / 0–3 / 3–6 / ≥6`. *Default:* `40 / 60 / 75 / 90` (same ascending ladder already used for the identical Energy `EM-FCF-YIELD` boundaries in `mapping.ts`).
3. **`TL-007` removal — confirm.** Drop `TL-007` from V3; `quality = 100% TL-001`; `valuation = 100% TL-008`; top-level pillar weights unchanged; a supplied `TL-007` value is ignored. *Default:* yes.
4. **Scope — confirm minimal V3.** Scorer + calibration loader + `telecommunications-calibration-3.0.0.json` + `TelecomEngineV3` host + registry entry + targeted tests only (no `DecisionV3`/`EvidenceV3`, no golden-`3.0.0` datasets, no acceptance-suite ceremony); bump `CERTIFIED_ENGINES_V3.length` assertions `8 → 9`; regenerate the A13 pin only if a `w11-*` check fails. *Default:* yes.

---

## 8. Guardrails (only these)

1. **No fabrication.** Missing data is recorded as missing (fail closed, `missing-or-invalid required field`); no placeholder thresholds, neutral defaults, or invented band values. Every assumption (units, `TL-007` ignored-if-supplied, score rationale) is written next to the code/config it governs.
2. **Don't break V1/V2.** No edits to V1/V2 engine, calibration, golden or replay files. `batch4-v2-engines-and-na-guard.test.ts` stays **8/8**; V2 replay stays byte-identical.
3. **Fix the real mismatches.** `TL-002` gets an explicit unit before any banding; `TL-005` carries `51-A` verbatim from V2; `TL-006` uses `<0 / 0–3 / 3–6 / ≥6` with the §7 scores and signed-negative → lowest band; `TL-007` is removed, not redefined.
4. **Don't weaken existing fail-closed behaviour.** `TL-006` derivation still refuses missing/imputed `LEASE_PRINCIPAL_PAID` etc. through `resolve.ts`; `TL-005` still rejects negative/non-finite values. Sources are issuer filings only — no vendor panels, no regulator scraping needed for a local build.

---

## 9. Corrected tracker row (proposed replacement)

| Column | Corrected cell |
| :--- | :--- |
| Order | `**13**` |
| Wave | `**Wave 5** *(Red W10 blockers — design calls, then build)*` |
| Sector Engine | `**Telecom**` (`IES-016`) |
| Target E2E Version | `v3.0.0` *(from `v2` — `51-A` carry-forward)* |
| Why This Position | `0G/4A/4R` — **half** the contract is red (`4/8`): `TL-002` `CONFLICT` (undeclared scale), `TL-005` `CONFLICT` in v1 profile (fixed in V2), `TL-006` `UNMAPPED` (scores open), `TL-007` `UNMAPPED` (removal unimplemented). `4` AMBER = structural-tests-only. No `v3` files yet. |
| Remaining Work to Go End-to-End | **Phase 1:** 4 design calls (§7): `TL-002` definition/unit/bands, `TL-006` scores, `TL-007` removal confirm, minimal-V3 scope. **Phase 2:** flip `TL-006 → DERIVED`, record `TL-007` removal + `TL-002` unit, build `TelecomScoreEngineV3` + `telecommunications-calibration-3.0.0.json` + `TelecomEngineV3` host (`apiVersion: '3.0'`). **Phase 3:** targeted V3 tests, `tsc`, `batch4-v2` 8/8, `np12-n4`, `lint:rosters`; wire into local registry. |
| Main Dependency / Blocker | 4 design decisions (§7) only. `TL-005` is **not** a blocker (V2 `51-A` built, 8/8 tests); `TL-006` derivation exists; no evidence-capture or promotion gate applies. |

---

## Appendix A — Evidence index (baseline `bdecf7a`)

* Row state: `docs/integration/W10-REQUIRED-INPUT-RECONCILIATION-GREEN-AMBER-RED-2026-12-04.md` §4.11 (rows 90–97).
* `TL-005`: `iips-platform/src/sector-engines/telecom/{TelecomEngineV2,scoring/TelecomScoreEngineV2,calibration/TelecomCalibrationV2}.ts`; `telecommunications-calibration-2.0.0.json` (`<2.0:90 … ≥5.5:30`, `leverageAlert 5.5`).
* `TL-006`: `iips-platform/src/investment/contracts/operatingMetrics.ts:230`; `qualification/mapping.ts:225` (derivation), `:3137` (stale row); `qualification/resolve.ts:2468`. Energy precedent for identical boundaries: `mapping.ts:1456`.
* `TL-002`: `mapping.ts:3082` (undeclared scale); `docs/integration/artifacts/ev-1-telecom/manifest-template.json` (`0/9` — historical record only, not a Phase-1 gate).
* V3 peer pattern: `iips-platform/src/integration/EngineApiAdapter.ts` (`UtilitiesEngineV3` :395, `MaterialsEngineV3` :815, `ENGINE_FACTORY_V3` :897); `EngineRegistry.ts` (`CERTIFIED_ENGINES_V3`, materials entry as template).
* Screen surface: `src/sector-engines/cross-sector/screen/ScreenProducerAdapter.ts:193`.

## Appendix B — Checks run at baseline

```text
npx tsx scripts/ev1-telecom-package-check.ts
  → PASS — 9 rows / blank, FOUND 0, MISSING EVIDENCE 9, gate 0/9 (historical record)

npx tsx --test tests/integration/batch4-v2-engines-and-na-guard.test.ts
  → 8/8 pass

npx tsx --test tests/investment/w10IssuerEngineMapping.test.ts \
                    tests/investment/phase-a-band-free-mappings.test.ts
  → 26/26 pass

find . -iname '*V3*' (iips-platform) → 9 sectors; none under sector-engines/telecom/
```

No files were modified by this audit.
