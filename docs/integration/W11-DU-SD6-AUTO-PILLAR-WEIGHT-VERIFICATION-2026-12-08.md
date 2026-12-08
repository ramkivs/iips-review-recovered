# W11-DU — `SD-6` Auto Row: Verified Pillar Weights and Option A

**Status: `INVESTIGATION + PROPOSAL` → **`Option A` APPROVED 2026-12-08 as `PA-W11-SCORE-03`** (see `W11-DV`). Nothing implemented; **no implementation authority created**.**
**Corrects a factual inconsistency in `W11-DT` §7.2, item 7. The correction is recorded openly at §3.**

> **OUTCOME — 2026-12-08.** The `SD-6` Auto decision instrument proposed in this document (§6 / Appendix A) was
> **approved verbatim by the Program Authority** as **`PA-W11-SCORE-03`**
> (`IRR-W11-SCORE-03-SD6-AUTO-PILLAR-WEIGHTS-2026-12-08`), recorded in
> **`W11-DV-SD6-AUTO-PILLAR-WEIGHT-METHODOLOGY-DECISION-2026-12-08.md`**. The six weights and the
> `profitability = 100% AU-004` composition below are now **binding method for the `SD-6` Auto row**. Every
> exclusion listed in §5.4 and in the Appendix — per-segment maps, `AU-002`, `G-3.Auto` authority, certification —
> **was carried into the approved instrument intact.** `SD-6` Auto is **closed**; nothing was implemented.

| | |
| :--- | :--- |
| **Date** | 2026-12-08 |
| **Baseline** | `aca6fb3` · branch `arena/04f25b84-iips-review-recovered` · PR #699 OPEN, unmerged |
| **Scope** | the `SD-6` **Auto row only** — the six Auto pillar weights |
| **Out of scope** | `AU-007` policy (settled), the `D-8` principle (settled), `AU-002` bands (separate task), all other sectors |
| **GRA / G-3** | unchanged — **61 / 37 / 18** · **3 of 12** |

---

## 1. The exact Auto pillar weights, with source locations

**[OBSERVED]** Six pillars, defined in `AutoPillarsV2` and weighted in the `v2.0.0` calibration.

### 1.1 The effective weight map

| # | Pillar | Weight | Source |
| --: | :--- | ---: | :--- |
| 1 | `quality` | **0.22** | `automobile-calibration-2.0.0.json` → `weights.quality` |
| 2 | `growth` | **0.18** | `automobile-calibration-2.0.0.json` → `weights.growth` |
| 3 | `risk` | **0.20** | `automobile-calibration-2.0.0.json` → `weights.risk` |
| 4 | `profitability` | **0.20** | `automobile-calibration-2.0.0.json` → `weights.profitability` |
| 5 | `capitalEfficiency` | **0.10** | `automobile-calibration-2.0.0.json` → `weights.capitalEfficiency` |
| 6 | `valuation` | **0.10** | `automobile-calibration-2.0.0.json` → `weights.valuation` |
| | **Total** | **1.00** | exact in binary floating point |

**Pillar type declaration:** `AutoScoreEngineV2.ts:27–34` (`AutoPillarsV2`: `quality`, `growth`, `risk`,
`profitability`, `capitalEfficiency: number`, `valuation: number | null`).

**Weight consumption site:** `AutoScoreEngineV2.ts:117` —
`const weights = this.calibration.weights ?? { … }`, where the `??` right-hand side is a **hardcoded duplicate** of
the same six values (`:118–123`). `this.calibration.weights` is populated by
`AutoCalibrationV2.ts` → `weights: p.weights`, so the JSON is the operative source and the hardcoded map is dead
fallback code that happens to agree with it.

### 1.2 Pillar compositions (what each pillar is made of)

| Pillar | Composition (`AutoScoreEngineV2.ts`) | Line | `AU-007` a member? |
| :--- | :--- | :--- | :--- |
| `quality` | `sAu001 * 0.5 + sAu005 * 0.5` | `:162` | **No** |
| `growth` | `sAu002 * 0.5 + sAu003 * 0.5` | `:111` | **No** |
| `risk` | `sAu008 * 0.6 + sAu006 * 0.4` | `:112` | **No** |
| `profitability` | `sAu004 * 0.6 + sAu007 * 0.4` | `:113` | **Yes — the only one** |
| `capitalEfficiency` | `sAu006` | `:114` | **No** |
| `valuation` | `sAu008 * 0.5 + sAu001 * 0.5` | `:163` | **No** |

Verified by script: `AU-007` appears on exactly **two** lines of the engine (`ALL_NUMERIC_FIELDS` at `:52` and the
`band('AU-007', …)` call at `:108`) plus the single `profitability` expression at `:113`.

---

## 2. The five-versus-six discrepancy — resolved

**The correct count is SIX.** `W11-DT` §7.2 item 7 said *"five unnamed weights"* and simultaneously said *"the six v2
pillar weights sum to 1.00"*. Both statements are individually defensible and jointly confusing, because they
count different sets. The resolution:

| Count | What it counts | Correct? |
| ---: | :--- | :--- |
| **6** | **All Auto pillars / all entries in the weight map** | ✅ **the pillar count** |
| **1** | The pillar `PA-PH-A-18` item 2 **names** (`profitability`) | ✅ |
| **5** | The pillars `PA-PH-A-18` **does not name** — `quality`, `growth`, `risk`, `capitalEfficiency`, `valuation` | ✅ — **a subset, not a total** |

`W11-DT` §7.2 item 7 collapsed the two into one sentence — *"five unnamed weights … sum to 1.00"* — which reads as
though there were five pillars whose weights summed to 1.00. **They do not: there are six, and it is the six that
sum to 1.00.** The five unnamed weights sum to **0.80** (0.22 + 0.18 + 0.20 + 0.10 + 0.10), and the sixth
(`profitability`, 0.20) supplies the remaining 0.20.

**Confirmed against the repository, not inferred:** the JSON weight map has **six** keys; `AutoPillarsV2` declares
**six** fields; the engine's fallback literal has **six** entries. There is no reading on which Auto has five
pillars.

### 2.1 The wording that should have been used

> *Six pillar weights. `PA-PH-A-18` names one of them (`profitability`). The other **five** are unnamed and remain
> to be stated under `SD-6`; together with `profitability` they sum to 1.00.*

---

## 3. A second discrepancy found during this verification, and disclosed

`W11-DT` §7.2 item 7 also asserted that *"The `v2.0.0` weights are already uniform across `oem` and `supplier`."*
**That is incorrect, and this document corrects it.**

**[OBSERVED]** `automobile-calibration-2.0.0.json` carries **three** weight maps:

| Map | `quality` | `growth` | `risk` | `profitability` | `capitalEfficiency` | `valuation` | Sum |
| :--- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| top-level `weights` | 0.22 | 0.18 | 0.20 | 0.20 | 0.10 | 0.10 | **1.00** |
| `segments.oem.weights` | 0.22 | 0.18 | 0.20 | 0.20 | 0.10 | 0.10 | **1.00** |
| `segments.supplier.weights` | **0.25** | **0.15** | 0.20 | 0.20 | 0.10 | 0.10 | **1.00** |

**They are not uniform: `supplier` moves 0.03 from `growth` to `quality`.** The engine's own header comment
(*"uniform top-level weights across oem and supplier subsegments"*, `AutoScoreEngineV2.ts:4`) is therefore
**inaccurate as a description of the calibration file**.

**[OBSERVED] But the divergence is inert.** `AutoScoreEngineV2` reads `this.calibration.weights` **only**
(`:117`) and never reads `calibration.segments[…].weights`. Confirmed empirically: scoring an identical input set
with and without `subSegment: 'supplier'` returns the **same composite (62.1)**. The per-segment maps are loaded by
`AutoCalibrationV2.ts` into the profile and then never consumed.

**Why this matters for `SD-6`, and why it is not a blocker:** the decision under `SD-6` concerns the weights that
actually reach the composite — the top-level map. The per-segment maps are dead data in `v2.0.0`. They must
nonetheless be **named explicitly** in any Auto `v3.0.0` decision, because a `v3.0.0` engine that *did* start
reading them would change the composite for every supplier-classified issuer, and that is currently unspecified
territory. **This is the one genuinely unresolved ambiguity in the Auto row, and it is recorded at §5.**

---

## 4. Does removing `AU-007` change any top-level pillar weight?

**No. It changes one pillar's internal composition and nothing else.**

| Question | Answer |
| :--- | :--- |
| Is `AU-007` an entry in the top-level weight map? | **No** — the map is keyed by pillar, not by input. |
| Does removing it alter any of the six weights? | **No.** `profitability` stays 0.20. |
| Does it change the arithmetic total? | **No.** The total is unaffected because the change is inside a pillar. |
| What does change? | `profitability` goes from `sAu004*0.6 + sAu007*0.4` to `sAu004` alone. |
| Is that the `D-8` principle? | **Yes** — `0.6/0.4 → 1.0/0.0` *is* "re-normalise the remaining valid constituents to 100% preserving relative proportions", since `AU-004` is the only remaining constituent and its relative proportion is trivially 100%. |
| Does `PA-PH-A-18` say the same thing independently? | **Yes** — item 2: *"Set Auto profitability = `100% AU-004`."* Two authorities agree. |

**Therefore `SD-6` has no arithmetic work to do for Auto.** The five unnamed weights need stating only because
`SD-6` requires them *stated, not inferred* — not because any sum is broken by the removal.

---

## 5. Option A — for decision (NOT approved)

### 5.1 The question — **ANSWERED: approved as `PA-W11-SCORE-03`**

> On removal of `AU-007`, are the six Auto `v3.0.0` pillar weights confirmed as `quality 0.22`, `growth 0.18`,
> `risk 0.20`, `profitability 0.20`, `capitalEfficiency 0.10`, `valuation 0.10`, with `profitability` composed of
> `100% AU-004`?

### 5.2 What Option A does and does not do — **as approved**

| | |
| :--- | :--- |
| **Does** | state the five weights `PA-PH-A-18` left unnamed |
| **Does** | confirm the sixth (`profitability 0.20`) already implied by that act |
| **Does** | record that the removal is an internal-pillar change requiring no compensating adjustment |
| **Does not** | introduce any new numeric value — all six are already in `automobile-calibration-2.0.0.json` |
| **Does not** | grant implementation authority |
| **Does not** | resolve `AU-002` |
| **Does not** | decide the per-segment maps (§3) |

### 5.3 Consistency check against the two settled authorities

| Authority | Requirement | Option A | Consistent? |
| :--- | :--- | :--- | :--- |
| **`D-8`** principle | re-normalise remaining valid constituents to 100%, preserving relative proportions | `profitability` → 100% `AU-004`; the other five pillars are untouched and keep their proportions | ✅ |
| **`PA-PH-A-18`** item 1 | remove `AU-007` from Auto `v3.0.0` | Option A presumes removal; it does not retain or replace `AU-007` | ✅ |
| **`PA-PH-A-18`** item 2 | `profitability = 100% AU-004` | stated identically | ✅ |
| **`PA-PH-A-18`** item 3 | no retention, no substitute metric, no additional schema requirement | Option A introduces none of the three | ✅ |
| **`PA-PH-A-18`** item 4 | unspecified detail needs a separate authority decision | **Option A *is* that separate decision**, for the weights only | ✅ |

**Verdict: Option A is internally consistent with both authorities and adds no numeric content of its own.**

### 5.4 Unresolved ambiguity that Option A leaves open (disclosed, not hidden)

1. **Per-segment weight maps (§3).** `segments.supplier.weights` differs from the top-level map (0.25/0.15 vs
   0.22/0.18) and is currently unread. `Option A` addresses the top-level map only. A separate statement is needed
   on whether Auto `v3.0.0` reads per-segment maps at all. **This is the only substantive gap Option A leaves.**
2. **The hardcoded fallback (`AutoScoreEngineV2.ts:118–123`).** Duplicates the JSON and can drift from it. Not a
   policy question, but a `v3.0.0` implementation should not replicate the pattern.
3. **`AU-002`.** Its `CONFLICT` status is untouched and out of scope here by instruction. Option A does **not**
   make `sector.auto` policy-clean, and this document claims no such thing.

---

## 6. Proposed decision wording — for review only

The exact text proposed for the PA to accept, amend or reject is reproduced in **Appendix A**. It is written to be
recordable as an instrument (`PA-W11-SCORE-03` or equivalent), and it deliberately **limits itself to the six
weights** and states the per-segment gap as expressly undecided.

---

## 7. Boundaries preserved

- **No implementation.** No Auto `v3.0.0` engine, calibration, mapping change or test. `AU-007` remains `UNMAPPED`.
- **`Option A` not approved.** Recorded as a proposal only.
- **No implementation authority created.** `PA-PH-A-18 §21.2` remains ZERO.
- **`AU-007` policy and the `D-8` principle not revisited.** Neither is restated as a new act.
- **`AU-002` not addressed** beyond naming it as out of scope.
- **No other sector or `G-3` count changed.**
- **Source, tests, mapping, calibration and schema untouched.**
- **PR #699** OPEN, unmerged. No merge, no checkout synchronisation, no destructive git operation.
- **GRA unchanged `61 / 37 / 18`. `G-3` unchanged at 3 of 12.**

---

## Appendix A — Proposed `SD-6` Auto decision wording

> **`SD-6` Auto row — proposed instrument text (NOT APPROVED)**
>
> Whereas `PA-PH-A-18` (2026-12-04) approved the removal of `AU-007` and set Auto `profitability = 100% AU-004`,
> and whereas ruling `D-8` approved the principle of re-normalising the remaining valid constituents to 100%
> preserving relative proportions, and whereas `SD-6` requires that the pillar weights not named by that act be
> **stated rather than inferred**:
>
> **It is decided that, for Auto `v3.0.0`, the six top-level pillar weights are:**
>
> | Pillar | Weight |
> | :--- | ---: |
> | `quality` | `0.22` |
> | `growth` | `0.18` |
> | `risk` | `0.20` |
> | `profitability` | `0.20` |
> | `capitalEfficiency` | `0.10` |
> | `valuation` | `0.10` |
> | **Total** | **`1.00`** |
>
> **and that `profitability` is composed of `100% AU-004`**, applying the `D-8` principle to the only remaining
> valid constituent of that pillar. These six values are the `v2.0.0` values already recorded in
> `automobile-calibration-2.0.0.json`; this decision states them and introduces no new numeric value.
>
> **Expressly not decided by this instrument:**
>
> 1. the per-segment weight maps (`segments.oem`, `segments.supplier`), which are not read by `v2.0.0` and whose
>    treatment in `v3.0.0` remains open;
> 2. `AU-002` scoring bands (`SD-3`), which are out of scope and unaffected;
> 3. any implementation authority — a `G-3.Auto` grant remains separately required;
> 4. certification, registration, routing eligibility or live qualification, none of which is conferred or implied.
>
> **Effect:** the Auto row of `SD-6` is resolved. The Telecom (`TL-007`) and Materials (`MM-007`) rows of `SD-6`
> remain open. No `GRA` colour and no `G-3` count changes, because nothing is implemented.
