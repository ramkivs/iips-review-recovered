# W11-DP — `G-3.Capital-Markets` / `CM-001` Readiness Assessment

**Date:** 2026-12-08
**Baseline:** `9a61d67` · branch `arena/04f25b84-iips-review-recovered` · PR #699 OPEN, unmerged
**Requested:** the user authorised the `G-3.Capital-Markets` tranche for **`CM-001` only**, *subject to
verification that its approved methodology, band definitions, dependencies and implementation requirements are
complete.*

**Outcome: `BLOCKED` — readiness verification FAILS. No grant was recorded and nothing was implemented.**

The authorisation was conditional, and the condition is not met. The blocker is narrow and specific: the
**numeric band boundaries and band scores do not exist in any approved instrument.** Everything else about
`CM-001` is approved and ready.

---

## 1. Readiness verdict

| # | Readiness condition | Verdict | Evidence |
| :-- | :--- | :--- | :--- |
| 1 | `CM-001` identity and exact metric | **PASS** | `sector.capital-markets::CM-001` "Assets under management"; canonical `CM_AUM`, `INR_CRORE`, `[0, ∞)`, `OPERATOR_ENTERED` (`contracts/operatingMetrics.ts:188`) |
| 2 | Approved policy act | **PASS** | `PA-PH-A-08` — `APPROVED 2026-12-04`, authority action `IRR-W10-PHASEA-PA08-CAPITAL-MARKETS-AUM-2026-12-04` (packet §14) |
| 3 | **Approved band definitions with numeric scores** | **FAIL** | See §2 — no boundaries, no scores, in any instrument |
| 4 | v3 engine exists / architecture precedent | **PASS (precedent) / absent (engine)** | No `capital-markets` `v3.0.0` file exists; the Materials v3 precedent is valid and directly reusable (§4) |
| 5 | Required derivations / guards | **PASS** | `CM_AUM` needs no derivation (direct operating metric); no closing-balance, zero-denominator or freshness change required; `§5.2(3)` override already approved |
| 6 | Dependencies / exclusions | **PARTIAL** | `EV-3` (evidence corpus) not assembled; non-AMC subsegment enumeration explicitly **not** approved (§5) |
| 7 | Covered by an existing grant? | **NO** | `G-3.CapitalMarkets` is ungranted; `PA-PH-A-08` is policy-only with **implementation authority ZERO** |

---

## 2. The blocker, stated precisely

`PA-PH-A-08 §14.1` approves the **method** and explicitly **withholds the numbers**:

> **Numeric Scope Limit:** no AUM band boundaries or band scores are invented by this ruling. Band boundaries
> and band scores are **not specified** in the approved text and therefore **require supporting evidence or a
> separate authority decision**; the illustrative figures discussed earlier in this packet (`§4`, `§6.1`) are
> **illustrative only** and are not approved values.

`§14.2` closes the second door:

> **Policy-Only Approval (`0` Implementation Authority):** ... **Implementation authority remains ZERO.** No
> source, test, schema, or calibration change — in particular **no** `bandShare` replacement or INR-crore band
> values in `capital-markets-calibration-3.0.0.yaml`/`.json`, **no** `CM-001` `NOT_APPLICABLE` mapping/`renorm`
> implementation ... is authorized by this ruling alone.

The input itself remains `HOLD` on exactly this point. `W10-62-INPUT-PA-DECISION-RECORD-2026-12-05` (`004`):

> **`HOLD`** — "AUM scoring bands are defective. Require corrected, versioned calibration."

And the dependency table names the missing artefact directly
(`W10-PHASEA-IMPL-AUTHORITY-DECISION-PACKET-2026-12-04` step 10):

> `G-3.CapitalMarkets` ← requires **`SD-3` AUM bands decided (`EV-3`)**

`SD-3` is the programme's standing constraint: *"Band values that were never approved ... Bands are scoring
policy; inventing them violates every Phase A scope limit — per-field PA decision after evidence (`EV-*`)."*

### 2.1 What this means for the requested work

`CM-001`'s defect is **not** a missing metric, a missing engine, or a missing mapping. It is that the frozen
`v1.0.0` path applies percentage `bandShare` thresholds (`<5 / 5–10 / 10–15 / ≥15`, scoring `40 / 60 / 75 / 90`)
to a rupee-crore amount. Replacing it requires INR-crore boundaries and their scores. **Those numbers are the
entire deliverable, and they are precisely what is not approved.** A `v3.0.0` calibration file for capital
markets would consist of almost nothing else.

Implementing `CM-001` today would therefore mean choosing the AUM thresholds and their scores myself and
writing them into a file named `capital-markets-calibration-3.0.0.json`. That file **is** `G-3.Capital-Markets`.
It would be an invented scoring policy wearing the label of an approved one — the exact failure the user's
instruction guards against (*"Do not infer scores or treat approval of a metric definition as approval of
scoring use"*).

**Therefore no grant was recorded.** Recording `G-3.Capital-Markets` in the register would have created a
tranche whose scope could not be executed, and the register is the authority other records read.

---

## 3. Contrast with `G-3.Materials` — why that tranche was executable and this one is not

This is the controlling distinction, and it is not a judgement call:

| | `G-3.Materials` (`W11-DO`, completed) | `G-3.Capital-Markets` (this assessment) |
| :--- | :--- | :--- |
| Policy act approved the method | `PA-PH-A-06 §12.1` | `PA-PH-A-08 §14.1` |
| **Approved numeric bands?** | **YES** — `MM-004` `<8 / 8–14 / 14–20 / ≥20 %`; `MM-008` subsegment EV/EBITDA ladders, written into the approved text | **NO** — explicitly withheld, "not specified ... require ... a separate authority decision" |
| Band scores specified? | YES — `40 / 60 / 75 / 90` | **NO** |
| Implementation authority | Granted by `W11-DO` | **ZERO** (`§14.2`) |
| Executable | **Yes** | **No** |

The Materials tranche was executable because `§12.1(2)` and `§12.1(1)` put the actual thresholds into the
approved text. `§12.1(5)` then barred inferring anything *beyond* those. `PA-PH-A-08` has the inverse structure:
items 1–6 approve a method and a source discipline, and the Numeric Scope Limit then bars **all** band values.

**The architectural precedent still holds.** `W11-DO`'s engine/calibration/pin/Revision-4 process is valid and
reusable for capital markets the moment the numbers exist. The blocker is authority, not architecture.

---

## 4. What is already ready (so the tranche is cheap once unblocked)

Verified against the repository, not assumed:

- **Metric:** `CM_AUM` exists, `INR_CRORE`, non-negative, `OPERATOR_ENTERED` — no new contract needed.
- **Derivations:** none required. `CM-001` is a direct operating-metric read; there is no formula, no
  two-period series, and no denominator. `CM_AUM_GROWTH_YOY_PCT` already exists for the *separate* `CM-002` row
  and is out of this scope.
- **Guards:** no `CLOSING_BALANCE_DENOMINATOR` gate (that is a ratio-of-balances concern, not an AUM level);
  zero is admissible where the bands admit it; the existing `NOT_APPLICABLE` / renormalise path in
  `MaterialsScoreEngineV3` is directly reusable.
- **`§5.2(3)` override:** already approved (`PA-PH-A-08` item 6) — the only outstanding textual precondition is
  satisfied.
- **Source discipline:** FY-end Q4 `QAAuM` from AMC SEBI filings, `amfiindia.com` prohibited — decided.
- **Engine skeleton:** the generic `band()` support (`lt`/`gte`/`gt`/`range`/`range_inc`) in
  `MaterialsScoreEngineV3` can be carried forward.

**So `CM-001` needs exactly two things, both authority, neither implementation:** the AUM band boundaries and
their scores.

---

## 5. Open dependencies

| Dependency | Status | Consequence |
| :--- | :--- | :--- |
| **`SD-3` — AUM band boundaries + scores** | **NOT DECIDED** | **Hard blocker.** The deliverable itself. |
| **`EV-3` — AMC `QAAuM` evidence corpus** | **Not assembled** — no collection package exists (contrast `EV-1` for telecom, `W10-PHASEA-EV-1-...-2026-12-04.md`) | Bands must be evidence-based; without the corpus there is nothing to calibrate against |
| **Non-AMC subsegment enumeration** | **NOT APPROVED** — `§14.1` bounds it by `franchise = 100% CM-006` only and states any subsegment list "requires evidence-based confirmation under a separate decision" | A second, independent gap: even with bands, the `NA` rule cannot be implemented for a named list |
| `§5.2(3)` override | **APPROVED** | Not a blocker |

---

## 6. What would unblock it

The tranche becomes executable under **one** further authority decision, recorded against `CM-001` only:

1. **AUM band boundaries** in `INR_CRORE` — explicitly a *level* scale, not `bandShare` percentages; and
2. **a score for each band**; and
3. **the non-AMC subsegment list** on which `CM-001` is `NOT_APPLICABLE`, bounded by `franchise = 100% CM-006`.

With (1)–(3) recorded, `CM-001` is a single-row tranche on the proven `W11-DO` pattern: one calibration file,
one engine, one mapping flip, one targeted suite, one Revision bump. **Items (1) and (2) are the ones that
cannot be substituted.**

Note that `EV-3` matters for *calibrating* the bands on real AMC disclosures, but the authority may decide the
bands as a policy matter directly — as `PA-PH-A-06` did for materials. **That decision is the authority's, not
mine to infer.** Either route unblocks the tranche; neither is available today.

---

## 7. Boundaries preserved

- **No grant recorded.** The `G-3` register §2.1 `CM-001` row is unchanged and `G-3` remains **2 of 12**.
- **Nothing implemented.** No capital-markets `v3.0.0` engine, calibration, or file of any kind was created.
  `src/sector-engines/capital-markets/` contains no `*3.0.0*` file.
- **No mapping row touched.** `CM-001` remains `CONFLICT`; `CM-002`, `CM-005`, `CM-006` untouched.
- **No other sector touched.** Materials `v3.0.0` and its Revision 4 pins are unchanged.
- **No score invented.** No number in this document is a proposed band value; §6 lists the *categories* of
  decision required, not their contents.
- **No certification, registration, routing, or release claimed.**
- **IRR/IPD write boundary preserved:** this assessment reads the `IRR-W10-PHASEA-PA08-...` policy act and the
  `W10-62` decision record; it writes only to the `iips-review-recovered` integration record set. No IPD
  repository was touched.

**GRA unchanged: `60 / 37 / 19`. `G-3`: 2 of 12.** Nothing changed colour, because nothing was implemented.
