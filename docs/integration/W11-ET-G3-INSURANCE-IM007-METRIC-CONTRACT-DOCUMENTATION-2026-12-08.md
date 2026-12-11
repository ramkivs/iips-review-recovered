# W11-ET — `IM-007` Metric-Contract Documentation and Denominator-Limitation Instrument

**Instrument ID:** `PHASEA-IMPL-G3-INSURANCE-IM007-CONTRACT-DOC`
**Authority Action ID:** `IRR-W11-G3-INSURANCE-IM007-CONTRACT-2026-12-08`
**Implements:** `W11-ES` §10.3 decision **D-1** — *"a separate metric-contract instrument, scoped to one `definition` string plus a test"*
**Supersedes / amends:** **nothing.** `W11-EQ` is preserved unaltered. `W11-ES` is preserved unaltered. Neither `W11-EQ` §4 nor decision **D-3** is reopened.

| | `W11-ES` | `W11-ET` (this instrument) |
| :--- | :--- | :--- |
| Grant ID | `PHASEA-IMPL-G3-INSURANCE-IM007-V3-SUPP` | `PHASEA-IMPL-G3-INSURANCE-IM007-CONTRACT-DOC` |
| Action ID | `IRR-W11-G3-INSURANCE-IM007-SUPP-2026-12-08` | `IRR-W11-G3-INSURANCE-IM007-CONTRACT-2026-12-08` |
| Relationship | recorded **D-1** as requiring this separate instrument | **implements D-1**; does not inherit `W11-ES` §8 authority |
| Effect on the other | **Preserved unaltered** | Supplements; reopens neither `W11-EQ` §4 nor `D-3` |
| Status | Executed | **Executed** |
**Deciding Authority:** Ramki — sole owner, sole user, Principal / Program Authority
**Date (UTC):** 2026-12-08
**Investigated at:** remote `3e605f0768894cfb7e4508995a85bdd84907a9a3` (read-only)
**Branch:** `arena/04f25b84-iips-review-recovered` · **PR #699 OPEN, unmerged**

> ## Status: **EXECUTED**
> Executed under explicit Authority instruction on 2026-12-08. This record is the authority for the changes
> committed alongside it. `W11-EQ` and `W11-ES` are preserved unaltered.

---

## 1. Scope, in one sentence

This instrument **adds one clause of prose** to the `IM_EXPENSE_RATIO_PCT` metric definition and **adds tests that pin it as prose**, so that the one denominator condition the platform *cannot* enforce is stated explicitly and cannot silently disappear.

**It changes no behaviour. It creates no control. It asserts that prose is prose.**

### 1.1 What it explicitly does NOT do

| Not done | Why |
| :--- | :--- |
| Add a `GWP` field to `OperatingMetricRecord` | Would invent a record field. `W11-ES` §14.1 forbids it. |
| Add a `basis` field | Same. Basis ≠ IRDAI is **not representable** at this layer (§4.3). |
| Add a `GWP = 0` refusal to the resolver | GWP is never a record value; there is nothing to test. Would require inventing an input. |
| Add a resolver cross-field rule for this metric | No second observable exists to compare against. |
| Change the `range` from `(null, null)` | That range is **`D-9` policy**, not a defect. An unapproved band set stays `null`. |
| Change any score, band, boundary or engine input | Outside this instrument's authority. |
| Touch v1.0.0 / v2.0.0 | Frozen. |
| Reopen `W11-EQ` §4 or D-3 | Reserved to the Authority. |
| Fix the three pre-existing exceptions (§7) | Not in scope; not silently repaired. |

---

## 2. Investigation findings — the enforcement ledger

Everything below was established by execution against `3e605f07`, not by reading.

### 2.1 The declared contract

```
IM_EXPENSE_RATIO_PCT: def(
  'IM_EXPENSE_RATIO_PCT', 'Insurance expense ratio', 'Insurance', 'PERCENT',
  null, null,                       // range: no bound claimed
  'OPERATOR_ENTERED',               // minimum source class
  '(Operating expenses + commission) ÷ gross written premium × 100
   on the IRDAI Total EoM basis (L-22 life / NL-30 non-life) (PA-PH-A-07)'
)
```

`MetricDefinition` has exactly seven fields: `id`, `label`, `sector`, `unit`, `range`, `minimumSourceClass`, `definition`. **There is no denominator field, and no place to put one** without changing the interface.

### 2.2 What `OperatingMetricRecord` can and cannot carry

| Field | Type | Present? |
| :--- | :--- | :--- |
| `issuerId`, `metricId`, `observation`, `periodEnd` | — | ✅ |
| `statementScope` | `'CONSOLIDATED' \| 'STANDALONE'` | ✅ |
| `sourceClass`, `unit`, `sourceRef`, `observedAt`, `enteredAt`, `validation`, `issues` | — | ✅ |
| **`GWP`** (the denominator) | — | ❌ **absent** — `grep -rn "GWP" src/` returns nothing outside prose |
| **`basis`** (IRDAI vs other) | — | ❌ **absent** |

**The decisive fact:** the record carries the *ratio*, not its numerator and denominator. `(Operating expenses + commission) ÷ gross written premium` is evaluated **by the operator, before entry**. The platform receives one `PERCENT` number. **No code path can observe `GWP`, so no code path can refuse `GWP = 0`.**

### 2.3 Condition-by-condition — enforced vs prose

| # | Condition | Enforced in code? | Mechanism | Evidence |
| ---: | :--- | :--- | :--- | :--- |
| **A** | Absent / non-finite value | ✅ **YES** | `validateMetricValue` → `MISSING_VALUE`; engine `requireFinite('IM-007')` | `NaN`, `Infinity` → `MISSING_VALUE` (executed) |
| **B** | Negative value | ✅ **YES — at the engine, not the record** | `if (im007 < 0) throw 'invalid-negative IM-007'` | Record layer **accepts** `-5`; the v3 engine refuses it (executed) |
| **C** | Unit mismatch | ✅ **YES** | `validateMetricValue` → `UNIT_MISMATCH` | `42` with `INR` → `UNIT_MISMATCH` (executed) |
| **D** | Scope ≠ `CONSOLIDATED` | ✅ **YES** | `resolve.ts` filters `statementScope`; zero matches → `SCOPE_MISMATCH` / `FIELD_SCOPE_MISMATCH`, *"a standalone figure is not substituted"* | resolver source + existing suite |
| **E** | **`GWP = 0`** | ❌ **NO — not representable** | No field exists; nothing to test | §2.2 |
| **F** | **Basis ≠ IRDAI** | ❌ **NO — not representable** | No field exists; nothing to test | §2.2 |

**A, C and D are enforced. B is enforced downstream of the record. E and F cannot be enforced at any current layer.**

### 2.4 The `range` question — corrected

An earlier working note claimed *"`resolve.ts` never reads `range`"*. **That was wrong.** `resolve.ts:458` calls `validateMetricValue(metricId, observation.value, record.unit)`, which enforces `unit` and `range`.

But for this metric the **range is `(null, null)`**, so the range check is vacuous. Executed proof:

| Value | Result |
| ---: | :--- |
| `-5` | **ACCEPTED** (no lower bound) |
| `0` | ACCEPTED |
| `42` | ACCEPTED |
| `1e9` | ACCEPTED |
| `Infinity` | `MISSING_VALUE` |
| `NaN` | `MISSING_VALUE` |

**Set the range, and you would enforce a plausibility window — not a denominator condition.** A range constrains the *ratio*, whereas `GWP = 0` is a statement about an input that is never supplied. The two are not substitutable, and this instrument does not pretend they are.

### 2.5 The `(null, null)` range is `D-9` policy, not a defect

`PA-PH-A-07 §13.1` approved the formula and the L-22/NL-30 basis but **expressly withheld boundaries**. An unapproved band set stays `null`, per `D-9`. The declaration records *the contract's state*, not this generation's, so the existence of an approved `IM-007` score ladder does **not** license editing the range. **This instrument does not touch it.**

### 2.6 Is `definition` enforced anywhere? No.

| Consumer | Reads `definition`? |
| :--- | :--- |
| `resolve.ts` (qualification) | ❌ never |
| `generate-w10-mapping-doc.ts` | ❌ never — the mapping document is built from `FieldDeclaration`, not from the metric contract |
| `InsuranceScoreEngineV3` | ❌ never — it receives a number |
| Tests | ✅ only as **text assertions** (e.g. `phase-a-band-free-mappings.test.ts` matches prose substrings on another metric) |

**Therefore: editing `definition` changes documentation only. It cannot change a score.** This is exactly why it is the correct — and only — instrument for E and F.

### 2.7 The sibling precedent

Two metrics already state a denominator refusal they do **not** enforce:

| Metric | Stated refusal | Range | Enforced? |
| :--- | :--- | :--- | :--- |
| `PE_RATIO_X` | *"non-positive earnings are refused (PA-PH-A-05)"* | `(null, null)` | ❌ prose only |
| `FFO_TO_GROSS_DEBT_PCT` | *"GROSS_DEBT ≤ 0 refused (PA-PH-A-09)"* | `(null, null)` | ❌ prose only |
| `CM_PRICE_CONTRIBUTION_PCT` | *"refused when … revenue growth ≤ 0"* | `(-100, 100)` | ❌ prose only; the range catches implausible magnitudes, not the condition |

**`IM_EXPENSE_RATIO_PCT` is the outlier that omits the sentence** — not the only unguarded metric. Stating the clause brings it into line with three siblings; it does **not** fix the general prose-versus-enforcement gap, and this instrument does not claim to.

---

## 3. The GWP-zero limitation, stated accurately

### 3.1 The three states, distinguished

The Authority requires these be kept distinct, because conflating them is what makes the limitation sound like a defect:

| # | State | Meaning | Correct platform handling |
| ---: | :--- | :--- | :--- |
| **1** | **Zero gross written premium** | The denominator is `0`. The ratio `(Operating expenses + commission) ÷ 0` is **mathematically undefined** — it is not `0`, not `∞`, and not a large number. There is no true value to report. | Cannot be represented. The ratio must not be computed. |
| **2** | **Inability to calculate a valid ratio** | The operator knows the ratio cannot be formed — because GWP is zero, because GWP is unavailable, or because the numerator is not on the approved basis. | The record must be **omitted**, which surfaces as `MISSING` and **blocks** the input. |
| **3** | **The operator's required submission** | What the operator must actually do in states 1 and 2: **submit nothing** for `IM_EXPENSE_RATIO_PCT` — never substitute `0`, never substitute a neutral midpoint, never carry a figure over from another period or basis. | Absence is the correct submission. `InsuranceMetrics` and the v3 engine both refuse absence rather than defaulting it. |

**States 1 and 2 are conditions of the data; state 3 is the required behaviour.** The platform observes only the *result* of state 3 — a record present or absent. It never sees states 1 or 2.

### 3.2 What exactly is unguarded

> `IM_EXPENSE_RATIO_PCT` is `(Operating expenses + commission) ÷ gross written premium × 100`. **If gross written premium is zero, the ratio is undefined** — and the platform has no way to know, because it never receives gross written premium. It receives the quotient.

| Situation | Platform behaviour | Correct? |
| :--- | :--- | :--- |
| Operator correctly omits the figure (state 3) | `MISSING`; the input **blocks** | ✅ intended and enforced |
| Operator wrongly enters `0` | **Accorded `PERCENT` valid, scores band 1 (`<15 → 90`)** | ❌ **a perfect expense score from an undefined ratio** |
| Operator enters a huge ratio | Scored `≥30 → 40` | ✅ plausibly correct, but unbounded by contract |

**The one materially dangerous outcome is a substituted `0`.** It reaches the *best* band. Nothing in the pipeline can distinguish "expenses are genuinely near zero" from "GWP was zero and someone entered 0", because the record carries only the quotient.

### 3.3 What *is* protected

`InsuranceMetrics` / the mapping row already state that an absent record is `MISSING` and never zero, and the v3 engine **refuses** absence rather than substituting v1.0.0's neutral `50`. **The absence path is guarded. The malformed-entry path is not.**

### 3.4 Why documentation is the honest response at this layer

Enforcing `GWP = 0` would require the platform to receive GWP. That is:

1. **a new record field** — forbidden by `W11-ES` §14.1;
2. **a new engine input** — forbidden by `W11-EQ` §2;
3. **a change to the frozen v1/v2 contract** — forbidden outright;
4. and, critically, **a change to how issuers enter data** — a data-acquisition decision, not a mapping decision.

So the instrument records the limitation, states the correct operator behaviour, and **declares it unenforced in the code that publishes it.** That is a weaker claim than a control, and it is made deliberately.

---

## 4. Proposed change — the narrowest sufficient intervention

### 4.1 The single `definition` string (the whole behavioural surface: none)

**File:** `iips-platform/src/investment/contracts/operatingMetrics.ts` · **line 236**

**Before:**

```ts
IM_EXPENSE_RATIO_PCT: def('IM_EXPENSE_RATIO_PCT', 'Insurance expense ratio', 'Insurance', 'PERCENT', null, null, 'OPERATOR_ENTERED', '(Operating expenses + commission) ÷ gross written premium × 100 on the IRDAI Total EoM basis (L-22 life / NL-30 non-life) (PA-PH-A-07)'),
```

**After:**

```ts
IM_EXPENSE_RATIO_PCT: def('IM_EXPENSE_RATIO_PCT', 'Insurance expense ratio', 'Insurance', 'PERCENT', null, null, 'OPERATOR_ENTERED', '(Operating expenses + commission) ÷ gross written premium × 100 on the IRDAI Total EoM basis (L-22 life / NL-30 non-life) (PA-PH-A-07). A zero gross written premium leaves the ratio undefined and must be entered as MISSING, never as 0: the denominator is evaluated before entry and is not a field on this record, so this contract cannot observe it and cannot refuse it. This clause documents a limitation; it is not an enforced control.'),
```

| Property | Change |
| :--- | :--- |
| `range` | **unchanged** `(null, null)` |
| `unit`, `sector`, `label`, `minimumSourceClass` | **unchanged** |
| `definition` | **one string appended** — 1 line modified |
| Any executable behaviour | **none** |

**The added text states three things and stops:** the undefined case; the required entry behaviour (`MISSING`, never `0`); and an explicit disclaimer that the clause is documentation, not control.

### 4.2 The tests — pinning prose *as prose*

**File:** `iips-platform/tests/investment/contracts.test.ts` (add-only)

| # | Assertion | Purpose |
| ---: | :--- | :--- |
| 1 | `OPERATING_METRICS.IM_EXPENSE_RATIO_PCT.definition` matches `/zero gross written premium/i` | the limitation is stated |
| 2 | … matches `/must be entered as MISSING, never as 0/i` | the required operator behaviour is stated |
| 3 | … matches `/cannot observe it and cannot refuse it/i` | the unenforceability is stated |
| 4 | … matches `/not an enforced control/i` | **the disclaimer cannot be quietly deleted** |
| 5 | `range` is still `{ min: null, max: null }` | the `D-9` policy is not drifted by this work |
| 6 | `validateMetricValue('IM_EXPENSE_RATIO_PCT', 0, 'PERCENT')` returns `[]` | **LIMITATION REGRESSION TEST** — documents that `0` is technically accepted; **does not approve `0` as a valid business input** |
| 7 | `validateMetricValue('IM_EXPENSE_RATIO_PCT', -5, 'PERCENT')` returns `[]` | the record layer has no lower bound (the v3 engine refuses negatives separately) |

**Assertion 6 is the important one, and its meaning must not be misread.** It pins the *current technical limitation*: the record layer accepts `0` because no lower bound is claimed.

> **Assertion 6 documents the limitation. It does NOT approve `0` as a valid business input.**
>
> A zero expense ratio produced by a zero GWP is **undefined, not zero** (§3.1 state 1). The correct submission remains *nothing* (§3.1 state 3). The assertion exists so that the permissiveness is **visible and regression-protected** — if someone later adds a range that rejects `0`, this test fails and forces that change to be reviewed as a **contract change**, not slipped in.
>
> It is a **limitation regression test**. It is not, and must never be cited as, evidence that `0` is an acceptable answer.

### 4.3 Why `basis ≠ IRDAI` gets no string clause

There is no denominator to point at — `basis` is a *provenance* claim about the input. The existing text already names *"the IRDAI Total EoM basis (L-22 life / NL-30 non-life) (PA-PH-A-07)"*. Adding a refusal sentence would imply an enforcement that is doubly impossible (no field, and no way to distinguish a mis-basis entry from a correctly-basis entry). **Recorded as a limitation (§5), not prose-patched.**

---

## 5. Recorded limitations after this instrument

| # | Limitation | Enforceable at this layer? | Disposition |
| ---: | :--- | :--- | :--- |
| 1 | `GWP = 0` produces an undefined ratio | ❌ No | **Documented** in `definition`; `0` acceptance pinned by test |
| 2 | Basis ≠ IRDAI | ❌ No | **Recorded here only** |
| 3 | `range` bounds nothing | ❌ By policy (`D-9`) | Unchanged; pinned by test |
| 4 | `dataQuality` on the mapping row is prose | ❌ No | Already documented by `W11-ES` §7.3 |
| 5 | `freshness` on the mapping row is inert | ❌ No | Already documented by `W11-ES` §9.5 |
| 6 | Sibling metrics carry the same prose-only pattern | ❌ No | **Out of scope** — would need its own instrument |

**This instrument reduces limitation 1 from *unstated* to *stated-and-unenforceable*. It does not make it enforced, and does not claim to.**

---

## 6. File-level change schedule

| # | Path | Operation | Lines | Limit |
| ---: | :--- | :--- | ---: | :--- |
| 1 | `iips-platform/src/investment/contracts/operatingMetrics.ts` | append one clause to the `definition` **string literal** | **1 modified** | No other field of this or any other metric |
| 2 | `iips-platform/tests/investment/contracts.test.ts` | add assertions 1–7 (§4.2) | **add-only** | No existing assertion removed, renamed or weakened |
| 3 | `IIPS_V3_E2E_MASTER_TRACKER_AND_IRR_IPD_DECISION_REGISTER_2026-10-13.md` | one new §-entry (§16.496) | **add-only** | Appended at EOF; earlier entries never rewritten |

**Total: 3 paths. One line of production code, one string, no executable change.**

### 6.1 Files that must NOT change

| Path | Reason |
| :--- | :--- |
| `mapping.ts` | `W11-ES` corrected it; this instrument does not reopen it |
| Three v3 Insurance files | `W11-ES` §14.3 preservation |
| `InsuranceScoreEngine.ts`, `InsuranceScoreEngineV2.ts` | Frozen |
| `insurance-calibration-1.0.0.json`, `-2.0.0.json` | Frozen |
| `resolve.ts` | No resolver behaviour changes are authorised |
| `w11dcEvidence.ts`, any manifest | **No pin moves** — `contracts/` is unpinned (§8) |
| `W11-EQ` grant | Preserved unaltered |
| `W11-ES` grant | Preserved unaltered |

---

## 7. Pre-existing verification exceptions — recorded, not repaired

These are recorded **exactly** as `W11-ES` §16.6 found them. **None is caused by `W11-ES` or by this instrument. None is fixed by it.** The baseline is **not** fully green and this instrument does not describe it as such.

| # | Exception | Source | Reproduces at | In scope? |
| ---: | :--- | :--- | :--- | :--- |
| **1** | `tsc --noEmit` reports **1** error: `src/sector-engines/utilities/scoring/UtilitiesScoreEngineV3.ts(56,48)` — `TS2552: Cannot find name 'UtilitiesInput'`. The type is exported from `utilities/metrics/UtilitiesMetrics.ts` but never imported into that file. | introduced by `W11-ED` (`45c032a4`), untouched by `ec8e47cb` | `3e605f07` (measured) | ❌ **No** — a different sector; `W11-ES` §14.1 forbids it |
| **2** | `w11-dc-v3-engine-acceptance.test.ts` — **5** failing assertions that pin Revision **5** / **15** paths while the live manifest is Revision **9** / **24**. | stale legacy W11-DD/W11-DS expectations | reproduces identically at parent `e2be764` — i.e. **before** `ec8e47cb` existed | ❌ **No** — would require rewriting a legacy suite's expectations |
| **3** | `s4R3CandidateBuild.test.ts` — **1** failing assertion; the emitted candidate embeds the absolute path `/home/user/iips-review-recovered/…`, so it fails when executed from any other checkout. | hard-coded host path in the fixture | only when run outside that exact path — an **environmental** artefact of running in an isolated clone | ❌ **No** — not a code defect |

### 7.1 What the baseline actually is

| Gate | State | Note |
| :--- | :--- | :--- |
| `tsc --noEmit` | **1 error** | exception 1 |
| Investment suite (`test:iid`) | **2150 tests · 2149 pass · 1 fail** | the failure is exception 3 |
| `w11-dc-check` | **PASS — 91** | green |
| `w11-dd-check` | **PASS — 174** | green |
| `w11-de-check` | **PASS — 104** | green |
| `w10-reconciliation-check` | **PASS** — 116 · G 66 / A 37 / R 13 | green |
| `np12-n4` | **51 / 51** | green |
| `g3-insurance-im007` | **15 / 15** | green |
| Negative control | **8 / 8** | green |
| `w11-dc-v3-engine-acceptance` | **40 pass · 5 fail** | exception 2 |

**Statement of record:** the baseline carries **three known exceptions**, of which **two are pre-existing defects** (1, 2) and **one is environmental** (3). This instrument neither introduces nor repairs any of them.

---

## 8. Authority and A13 position

### 8.1 Why no new authority is needed for the *implementation*, but is needed for the *change*

`D-1` was recorded by executed `W11-ES` §10.3 as **requiring a separate instrument**. This is that instrument. It does **not** inherit authority from `W11-ES` §8 — that authority was spent on the mapping correction.

| Requirement | Status |
| :--- | :--- |
| Separate instrument | ✅ this document |
| Explicit Authority execution instruction | ⬜ **required before execution** |
| `W11-EQ` preserved | ✅ untouched |
| `W11-ES` preserved | ✅ untouched |
| `D-3` not reopened | ✅ `W11-EQ` §4 untouched |

### 8.2 A13 — no pin can move

| # | Evidence | Verified at `3e605f07` |
| ---: | :--- | :--- |
| 1 | A13 pathspecs are five: `src/sector-engines`, `src/integration`, `iips-cross-sector`, `program-v1.1-certification`, `ies-*` | ✅ |
| 2 | `src/investment/contracts/operatingMetrics.ts` matches **none** of the five | ✅ |
| 3 | `PIN_ROLES` holds **0** `src/investment` entries (24/24 are `src/sector-engines`) | ✅ |
| 4 | Rev 9 = 24 entries, all `src/sector-engines`, digest `20c1240f…` | ✅ |
| 5 | The change is confined to `src/investment/contracts/` and `tests/investment/` | ✅ |

**Conclusion: Rev 9 is unaffected; no Revision 10 is required.** §11.4's comparison must still be re-run at execution time rather than assumed.

---

## 9. Verification plan

### 9.1 Targeted

| Gate | Expected |
| :--- | :--- |
| `contracts.test.ts` | existing assertions **plus** 7 new; zero removed |
| `g3-insurance-im007.test.ts` | **15 / 15** unchanged |
| `w10IssuerEngineMapping.test.ts` | **17 / 17** unchanged |
| `np12-n4` | **51 / 51** unchanged |

### 9.2 Regression — must be *unchanged*, not merely green

| Gate | Required relation to §7.1 baseline |
| :--- | :--- |
| Investment suite | **2150 + 7 tests**, failures **exactly 1** (exception 3) |
| `tsc --noEmit` | **exactly 1 error** (exception 1) — must not become 0 *or* 2 |
| `w11-dc` / `w11-dd` / `w11-de` | **91 / 174 / 104**, unchanged |
| `w10-reconciliation-check` | PASS, 116 · G 66 / A 37 / R 13, unchanged |
| `w11-dc-v3-engine-acceptance` | **40 / 5**, unchanged (exception 2) |

### 9.3 Behavioural proof that nothing moved

| Claim | Test |
| :--- | :--- |
| No score changed | Re-run the band probe: `0 → 90`, `14.99 → 90`, `15 → 75`, `19.99 → 75`, `20 → 60`, `29.99 → 60`, `30 → 40`, `50 → 40` |
| v1/v2 frozen | v1 and v2 composites identical across all probes |
| `range` untouched | assertion 5 |
| `0` still accepted at the record layer | assertion 6 — **the limitation is preserved, not "fixed"** |
| No pin moved | §11.4 V9 comparison = `20c1240f…` |

### 9.4 Refusal conditions — stop and report rather than widen

1. Any change to a score, boundary or band.
2. Any change to `range`, `unit`, `minimumSourceClass` or `sector`.
3. Any new field on `MetricDefinition` or `OperatingMetricRecord`.
4. Any change to `resolve.ts`, an engine, or a calibration.
5. Any change to `mapping.ts`, `W11-EQ` or `W11-ES`.
6. Any pin movement.
7. An attempt to describe the clause as an enforced control.

---

## 10. Honest assessment of what this instrument achieves

**Achieved:** the one denominator condition that cannot be enforced is now **stated in the contract that publishes the metric**, with the correct operator behaviour (`MISSING`, never `0`) and an explicit disclaimer. **Seven assertions** make the clause and the limitation regression-protected — including one that pins the limitation *as* a limitation.

**Not achieved:** `GWP = 0` remains **unenforceable**. A malformed `0` entry still reaches the best band. **Nothing in the codebase stops it, and this instrument does not pretend otherwise.**

**Why documentation is nonetheless the right scope:** enforcement would require inventing a record field and an engine input, changing how data is acquired, and touching frozen generations — all forbidden, and all beyond a mapping decision. The honest options were *state it* or *leave it unstated*. This instrument chooses *state it*, and says exactly how weak a remedy that is.

---

## 11. Sufficiency

**Sufficient to:** state the `GWP = 0` limitation in the publishing contract; pin the required entry behaviour; pin the unenforceability and the disclaimer; record the `basis` limitation; leave `D-9`, `D-3`, `W11-EQ` and `W11-ES` untouched.

**Not sufficient to:** enforce `GWP = 0`; enforce basis; add record or engine fields; change the `range`; close limitations 3–6; repair the three pre-existing exceptions; authorise any `G-3` tranche; merge PR #699.
