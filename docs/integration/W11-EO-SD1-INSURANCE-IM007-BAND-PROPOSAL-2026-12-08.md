# W11-EO — `SD-1` Methodology Proposal: Insurance `IM-007` Expense-Ratio Bands

**Status: `PROPOSAL — NOT AUTHORITY` — SUPERSEDED BY DECISIONS `PA-W11-SCORE-07` (this document's §4) AND
`W11-EP` (Q1/Q2 resolutions).** Retained unchanged as the provenance record of what was proposed; it
authorises nothing. See `W11-EP-INSURANCE-IM007-SCORE-DECISION-2026-12-08.md` for the approved record.

**Status statement as originally published (retained verbatim):** This document is an
evidence-supported recommendation addressed to the Program Authority. It **does not approve, adopt or activate any band value.** No calibration artefact
exists, no mapping row has moved, and `IM-007` remains `UNMAPPED`. Only a recorded PA decision can convert
§4 below into authority.

**Date:** 2026-12-08 · **Baseline:** `f55b2ca` · branch `arena/04f25b84-iips-review-recovered` · PR #699 OPEN, unmerged
**Proposed decision ID (on approval):** `PA-W11-SCORE-07`
**Proposed authority action ID:** `IRR-W11-INSURANCE-IM007-SCORES-2026-12-08`
**Governing policy (already approved, unchanged):** `PA-PH-A-07` §13.1
**Resolves:** the `SD-1` gap for `IM-007` only — the numeric curve that `PA-PH-A-07` expressly withheld.
**Does not resolve:** the `IM_EXPENSE_RATIO_PCT` range bound (`Q1`), `IM-007` source admission at
qualification (`Q2`), or any other Insurance input.

---

## 1. What this proposal is, and what it is not

This is a **separate score-methodology proposal**. `PA-PH-A-07 §13.1` approved the formula and the
reporting basis and then explicitly withheld the numbers:

> **4. Scoring Curve:** Formalize the **`IM-007`** scoring curve in **`insurance-calibration-3.0.0.json`**.
>
> **Numeric Scope Limit:** no calibration thresholds or numeric scores beyond those explicitly contained in
> the approved proposal are created by this ruling. Any curve detail not specified in the approved text —
> including band boundaries and band scores — **remains unspecified and requires supporting evidence or a
> separate authority decision**; nothing may be inferred, defaulted, or back-filled.

**`PA-PH-A-07` approved no boundaries and no scores.** This is structurally unlike `PA-PH-A-05`, which
approved `UM-PE-RATIO` boundaries and withheld only the scores — and unlike `PA-PH-A-03` §9.1(7), which
enumerated Energy's four values outright. `IM-007` is the **third** instrument shape: **both** boundaries
and scores are missing, and §13.2 fixes implementation authority at **ZERO** regardless.

Consequently this proposal offers **both**, and both require the PA's decision. Nothing here is authorised
by `PA-PH-A-07`, and no record may say it was.

**Provenance of every number below.** No value is imported from another sector's calibration or from a
pending recommendation. Each is either (a) transcribed from an approved instrument, (b) a score already
used by a **frozen Insurance** band function, or (c) derived arithmetically from the frozen
insurance band functions. §4 labels each one with its class. Anything not in those classes is marked
`PA DECISION REQUIRED`.

## 2. The defect being corrected

The frozen v1.0.0 and v2.0.0 engines score `IM-007` with a **hardcoded continuous transform, not a band
family** (`InsuranceScoreEngine.ts:68`, `InsuranceScoreEngineV2.ts:126`):

```ts
const expense = 100 - Math.min(100, im007 * 2);   // weight 0.40 of `underwriting`
```

Verified live. Three defects, in order of severity:

| # | Defect | Evidence |
| :-- | :--- | :--- |
| 1 | **Saturates at 50 %.** Every EoM ≥ 50 % scores `0`. An insurer deteriorating from 50 % to 100 % is **invisible**. | `x=50 → 0`, `x=75 → 0`, `x=100 → 0` |
| 2 | **No band semantics at all.** Score moves 2 points per 1 point of EoM, without limit — the opposite of a calibrated ladder, and unreconcilable with the sector convention. | `x=10 → 80`, `x=25 → 50`, `x=40 → 20` |
| 3 | **`IM-007` has no calibration family anywhere.** `IM-007` is `null` in *both* `insurance-calibration-1.0.0.json` and `-2.0.0.json` — the only Insurance input scored entirely in code. | `bandScores['IM-007'] === null` (v1, v2) |

`PA-PH-A-07 §13.1(4)` orders the curve **formalised in `insurance-calibration-3.0.0.json`**. This proposal
supplies what that formalisation needs.

**Composite exposure is bounded and modest.** `expense` is `0.40` of `underwriting`, which is `0.30` of the
composite — so `IM-007` carries **`0.12`** of the composite. The maximum composite movement this decision
can cause is `0.12 × (90 − 40) = 6.0` points. This is a correctness repair, not a re-weighting.

## 3. The evidence base — five real `IM-007` values, already in the repository

The golden reference and validation fixtures contain actual `IM-007` observations. They are the only real
EoM data the repository holds, and they are used here unchanged.

| insurer | `IM-007` (EoM %) | reading |
| :--- | ---: | :--- |
| `IN-004` HighGrowth-Insurer-Delta | **14** | strongest expense discipline |
| `IN-001` Life-Insurer-Alpha | **16** | strong |
| `IN-003` Health-Insurer-Gamma | **20** | adequate |
| `IN-002` General-Insurer-Beta | **28** | weak |
| `IN-005` Distressed-Insurer-Epsilon | **34** | distressed |

Source: `insurance-golden-reference-1.0.0.json` (identical in `-2.0.0`). Validation fixtures add
`14/15/16/17/18/19/20/30`, spanning the same range.

**Every observed value lies in `14–34 %`.** The proposed boundaries below are placed on those observations
and on the frozen Insurance ladder — not on an external benchmark this repository does not hold.

## 4. Proposed bands and scores

### 4.1 The ladder

| band | EoM % | score | class |
| :--- | :--- | ---: | :--- |
| `<15` | below 15 | **90** | score: frozen Insurance ladder; boundary: **PA DECISION** |
| `15 – <20` | 15 to under 20 | **75** | score: frozen Insurance ladder; boundary: **PA DECISION** |
| `20 – <30` | 20 to under 30 | **60** | score: frozen Insurance ladder; boundary: **PA DECISION** |
| `>=30` | 30 and above | **40** | score: frozen Insurance ladder; boundary: **PA DECISION** |

**Why these four scores and not others.** `90/75/60/40` is **Insurance's own four-band ladder**, used
unchanged by two frozen Insurance band functions:

- `bandSolvency` — `>=2.0 → 90`, `>=1.5 → 75`, `>=1.25 → 60`, else **40**
- `bandPersist` — `>90 → 90`, `>=80 → 75`, `>=70 → 60`, else **40**

The other two frozen ladders (`bandCombined` `90/75/65/45/15`, `bandApe`/`bandRoe` `90/75/60/45/30`) were
**considered and declined** for this family: `bandCombined` carries a `15` floor and a `65` step that do not
match the four-band shape, and `bandApe`/`bandRoe` are five-band. Using `90/75/60/40` also happens to equal
the cross-sector convention ladder (`CM-002`, `CM-006`, `EM-ROCE`, `EM-FCF-YIELD`), so the proposal is
consistent from both directions.

**Why four bands.** All four frozen Insurance ladders are 4- or 5-band, so four is consistent with the
sector's own shape. The ratified v3 ladder set (`W11-DD` §`CM-R4`, in force for `sector.consumer`) is
`[30, 40, 55, 60, 75, 90]`; `90/75/60/40` is a subset, and `60` and `40` are members, so the proposal
introduces **no score value that is not already ratified somewhere in the v3 track**. Four bands also cover
all five observed insurers with no unoccupied band.

### 4.2 Proposed encoding

Descending ladder, top band first, mirroring the approved `UM-PE-RATIO` encoding
(`[["gt",25,30],["gte",18,55],["gte",12,75],["lt",12,90]]`) exactly:

```json
"IM-007": [["gte", 30, 40], ["gte", 20, 60], ["gte", 15, 75], ["lt", 15, 90]]
```

Verified read-only against the existing v3 band evaluator. **Equality cases:**

| input | score | band |
| ---: | ---: | :--- |
| `14.99` | 90 | `<15` |
| **`15`** | **75** | `15–<20` opens **on** 15 |
| `19.99` | 75 | |
| **`20`** | **60** | `20–<30` opens **on** 20 |
| `29.99` | 60 | |
| **`30`** | **40** | `>=30` opens **on** 30 |

The encoding is **exhaustive over its domain** — no input falls through — because `<15` and `>=30` are
complementary. All five golden insurers score without a throw.

### 4.3 The same five insurers: frozen versus proposed

| insurer | EoM % | frozen `100−2x` | proposed | Δ |
| :--- | ---: | ---: | ---: | ---: |
| `IN-004` | 14 | 72 | **90** | +18 |
| `IN-001` | 16 | 68 | **75** | +7 |
| `IN-003` | 20 | 60 | **60** | 0 |
| `IN-002` | 28 | 44 | **60** | +16 |
| `IN-005` | 34 | 32 | **40** | +8 |

**Frozen spread across the five: 40 points. Proposed spread: 50 points.** The proposal preserves the
ordering exactly (no rank inversion), widens discrimination among real insurers, and removes the
saturation cliff. Composite effect is `+0.00` to `+2.16` points on the five — largest for the
highest-quality insurer, which the frozen transform was under-rewarding.

**This is a favourable-direction change and the PA should see that plainly:** it raises scores for four of
five observed insurers. It is recommended because the frozen transform is defensibly wrong (it saturates),
not because it is harsh.

## 5. Boundary and direction semantics

- **Direction: descending.** A lower expense ratio scores higher. Correct for a cost-efficiency measure, and
  consistent with every frozen Insurance ladder (`bandCombined`, `bandSolvency`, `bandPersist` all
  descending) and with `UM-PE-RATIO`.
- **Interval convention: half-open, `lo <= x < hi`.** This matches every v3 band family
  (`W11-EC` §2), so `15` → 75, `20` → 60, `30` → 40.
- **Equality is specified, not emergent.** The three boundary values `15`, `20`, `30` are each asserted in
  §4.2 and must be pinned in the implementation suite at `14.99 / 15 / 19.99 / 20 / 29.99 / 30`.

## 6. Fail-closed conditions

Carried forward unchanged from `PA-PH-A-07` and the frozen engines; **this proposal weakens none of them.**

| condition | behaviour | provenance |
| :--- | :--- | :--- |
| `IM-007` absent / non-finite | **refuse** — no band, no neutral default | v2 `requireFinite` throws; v1's `50` default **must not** be carried into v3 |
| `IM-007 < 0` | **refuse** (`invalid-negative`) | v2 L121 |
| EoM ≥ 100 % | **scores 40** — a real, worsening observation, not an error | band `>=30` |
| GWP = 0 | **refuse** — denominator undefined; never substitute 0 % | formula §13.1(3) |
| basis ≠ IRDAI `L-22`/`NL-30` Total EoM | **refuse** | §13.1(2) |
| statement scope ≠ `CONSOLIDATED` | **refuse** | `qualification/types.ts` |

The v1.0.0 neutral default of `50` on a missing `IM-007` is named explicitly because v3 must **not**
inherit it: `W11-DB` established that a missing input is `NOT_APPLICABLE` with renormalisation, never a
neutral score.

## 7. Compatibility — v1.0.0 and v2.0.0 must remain byte-identical

- **`InsuranceScoreEngine.ts` and `InsuranceScoreEngineV2.ts` are NOT modified.** The `100 - min(100, x·2)`
  transform stays in force for those generations and for their golden-reference and fixture suites.
- The curve is added **only** as a new family in a **new** `insurance-calibration-3.0.0.json`, consumed
  only by a **new** `InsuranceScoreEngineV3`. Additive, `PENDING_VERIFICATION`,
  `liveQualificationAllowed: false`, `certified: false` — the `W11-ED`/`W11-EL` pattern.
- `IM-007` remains in the `underwriting` pillar at weight `0.40` and `underwriting` at `0.30` of the
  composite, so no other pillar, weight, selector or taxonomy moves.
- The `IM-007` **mapping row** stays `REQUIRED`/`UNMAPPED` until an implementation grant flips it. A score
  decision alone does not move it (`PA-PH-A-07 §13.2`).

## 8. Unresolved questions — these need your ruling, and I am not answering them

| id | question | why it blocks | recommendation |
| :-- | :--- | :--- | :--- |
| **`Q1`** | `IM_EXPENSE_RATIO_PCT` declares `range = (null, null)`, unlike every comparable `PERCENT` metric (`BM_GNPA`, `BM_CASA` = `0,100`). Should the bound be `0, 100`, or `0, null` (unbounded above)? | An unbounded metric admits values > 100 %, which the band `>=30` absorbs harmlessly — but it also admits nonsense. §13.1(1) says "add the schema item" while it **already exists** at `operatingMetrics.ts:236`, so this needs a correction either way. | `0, null` — EoM legitimately exceeds 100 % for some insurers; the band floors it at 40 regardless. **Not my call.** |
| **`Q2`** | `IM-007` has **no admitting source**, so the row is `UNMAPPED` rather than `DERIVED`. Does the L-22/NL-30 Total EoM basis become an `OPERATOR_ENTERED` observation, or a closed derivation from line items? | Determines whether the eventual mapping flip is `→ MAPPED` (operator metric) or `→ DERIVED` (computed), and hence whether `FUNDAMENTALS_V6` needs new line items. | **`OPERATOR_ENTERED`** — matches `CM_AUM` and `TL_SUBSCRIBERS` precedent, and §13.1(2) fixes a *basis*, not a computation. **Not my call.** |
| **`Q3`** | Are the boundaries `15 / 20 / 30` accepted? They are placed on five observed values, not on an external benchmark. | This is the substantive numeric decision. | Accept, or substitute your own; the **scores** `90/75/60/40` are independent of them. |

**No other question is open.** `IM-007` has no policy gaps of the kind that block Telecom's `EV-1`
(`G1`–`G8`), no evidence corpus to assemble, and no signed disposition to reverse.

## 9. Consequences if approved

- Authorises exactly the four integers and three boundaries in §4, for one new calibration file, in one
  additive `v3.0.0` generation.
- Grants **no** implementation authority: `PA-PH-A-07 §13.2` fixes it at `ZERO`, so a **separate
  implementation grant** is still required — the `W11-ED`/`W11-EL` pattern.
- Grants **no** certification, registration, live qualification or routing.
- Moves **no** GRA row and **no** `G-3` count until implementation lands. `G-3` remains **7 of 12**;
  `IM-007` counts only when the mapping row flips.
- Leaves `IM-007` `UNMAPPED` and Insurance with **1** blocked `REQUIRED` row until implementation.
- Does not touch `PA-PH-A-07`, which stays byte-identical and is not reopened.

## 10. The approval statement required

Approval must be an explicit recorded decision. The precise text I am asking for:

> **`PA-W11-SCORE-07` — Insurance `IM-007` (`IM_EXPENSE_RATIO_PCT`) band scores — APPROVED.**
> I approve the `IM-007` scoring curve in `insurance-calibration-3.0.0.json` as:
> **`<15 → 90`, `15–<20 → 75`, `20–<30 → 60`, `>=30 → 40`**, descending, half-open `lo <= x < hi`, with
> equality at `15`, `20` and `30` resolving to the higher-expense band (`75`, `60`, `40` respectively).
> This decision fixes **boundaries and scores only**. It grants **no** implementation authority, which
> remains `ZERO` under `PA-PH-A-07 §13.2`, and requires a separate implementation grant.
> `Q1` and `Q2` are ruled as: `___` / `___`.

If you would prefer to accept the scores but set your own boundaries, the scores `90/75/60/40` are
independent of the boundaries and can be approved alone — but the curve then cannot be encoded, so
boundaries are the minimum required for a valid decision.
