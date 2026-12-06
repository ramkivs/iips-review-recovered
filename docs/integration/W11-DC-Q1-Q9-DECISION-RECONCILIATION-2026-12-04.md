# W11-DC — `Q1`–`Q9` Decision Reconciliation (owner approval vs recorded behaviour)

**Status: PREPARATION AND VERIFICATION ONLY. Nine questions reconciled, one found partly unexecutable as recorded, zero gates passed, zero rows moved.**

This docket reconciles the owner's `2026-12-04` approval of all eight `W11-DA-B5` recommendations and `Q1`–`Q9` against what `W11-DB` (commit `627b84f`) actually wrote. It exists because "the owner approved `Q1`–`Q9`" and "the record says `Q9` is open" cannot both stand unexamined: one of them is a summary, and summaries are where requirements go missing.

---

## 1. Method

For each question the docket compares three things and records a verdict:

| Layer | Source |
| :--- | :--- |
| **What the owner approved** | The owner grant of `2026-12-04`: the report's stated position on each of `Q1`–`Q9` is binding |
| **What the record says** | `W11-DB-BATCH5-IMPLEMENTATION-2026-12-04.md` §5 and tracker `§16.443` |
| **What the code does** | `mapping.ts` / `resolve.ts` / `operatingMetrics.ts` / the three `v3.0.0` engines, cited by line |

Verdicts:

- **CONSISTENT** — the approved position is implemented and the record says so, with no residue.
- **CONSISTENT — DECLARED DEVIATION** — implemented as approved, and the deviation is written into the contract text rather than left implicit.
- **PARTLY RECONCILED** — the substantive half is implemented and proven; a procedural half of the question has no answer on the record.
- **DEFERRED BY APPROVED POSITION** — the report's own position was to defer, so approval of it does not supply the missing content. Not a defect, but not an implementation either.

---

## 2. The nine rows

| # | Approved position | What the record says | What the code does | Verdict |
| ---: | :--- | :--- | :--- | :--- |
| `Q1` | Eight inputs; `MM-004` / `MM-008` stay in the implementation queue | Eight inputs, tracker `§16.443` | Registry carries exactly eight changed rows; the two materials rows are untouched (`MM-002`, `MM-004`, `MM-007`, `MM-008` all unchanged) | **CONSISTENT** |
| `Q2` | `ROIC_PCT` **refuses** when `PBT ≤ 0`; no statutory-rate fallback; effective rate outside `[0,1]` refused | Recorded in §5 as a declared refusal | `resolve.ts:2729` (zero → `FIELD_ZERO_DENOMINATOR`), `:2730-2736` (negative → `FIELD_NEGATIVE_BASE`, "no statutory-rate fallback is authorised"), `:2737-2744` (rate outside `[0,1]` → `FIELD_OUT_OF_RANGE`) | **CONSISTENT** |
| `Q3` | `CURRENT_INVESTMENTS` **not** deducted from invested capital | Declared deviation | `resolve.ts:2759`: invested capital = equity + gross debt − cash. `mapping.ts:308` states the exclusion and why (`W07` refuses a missing `CURRENT_INVESTMENTS`) | **CONSISTENT — DECLARED DEVIATION** |
| `Q4` | Three-period minimum, five preferred, population deviation | Recorded as implemented | `mapping.ts:311-320`; `MARGIN_RESILIENCE_INDEX` formula text and `deviation` field | **CONSISTENT** |
| `Q5` | `HC-012` scoped `NOT_APPLICABLE` metric, not decommissioned | Recorded | `mapping.ts:1608-1611`: applicable to pharma/API/CDMO/diagnostics, `NOT_APPLICABLE` to hospitals; `HealthcareScoreEngineV3` renormalises when absent | **CONSISTENT** |
| `Q6` | A **negative** price contribution is admissible | Recorded | `operatingMetrics.ts:240`: range `[−100, 100]`, "signed negative preserved", refused only when volume growth is undisclosed or revenue growth `≤ 0` | **CONSISTENT** |
| `Q7` | Band **scores**: none proposed by the report; the question asks *who* approves them and in which ruling | Record says the sector's published 40/60/75/90 ladder was applied and that "certification requires … an owner pin" | Implemented as recorded; the acceptance evidence proves no new score value exists (`v3-acceptance-evidence.json`, AC-05 and the two ladder-identity tests) | **PARTLY RECONCILED** — see §3.3 |
| `Q8` | `v3.0.0` implementation grant for the six engine-dependent rows | Executed: 3 engines, 2 calibrations, 7 A13 additions | `627b84f`, A13 addendum, Stage-1 pin proposal `PA-W11-A13-V3-MANIFEST` Rev 1 | **CONSISTENT** |
| `Q9` | Technology subsegment→multiple table for the non-`it-services` subsegments | Record: "`Q9` open by design" | `mapping.ts:2631-2641`: `it-services` (+3 aliases) resolves `EV_TO_TRAILING_EBITDA_X`; eight subsegments declare `NOT_APPLICABLE` | **DEFERRED BY APPROVED POSITION** — see §3.4 |

Tally: **7 consistent** (one of them by declared deviation), **1 partly reconciled**, **1 deferred by the approved position**.

---

## 3. The four questions that did not close cleanly

### 3.1 `Q2` — the tax convention on a non-positive base

The report proposed refusing rather than inventing a statutory rate, and refusal is what runs. The distinction that matters is *which* refusal: a zero base is a denominator failure (`FIELD_ZERO_DENOMINATOR`), a negative base is a measurement failure (`FIELD_NEGATIVE_BASE`, "NOPAT measured on a loss is not a return on capital"), and an out-of-range implied rate is a data failure (`FIELD_OUT_OF_RANGE`). Three different codes, three different downstream explanations — that is stronger than the single refusal the report asked for, and it does not exceed the grant because no new method is introduced.

**Residue:** none procedural. The empirical residue is real but belongs to `R-QUAL`: no Indian issuer has yet produced a positive-`PBT` dataset that resolves this derivation end to end.

### 3.2 `Q3` — invested capital excludes `CURRENT_INVESTMENTS`

`grep -c CURRENT_INVESTMENTS` inside the `ROIC_PCT` branch is **0**. The exclusion is not an omission; it is written into the derivation's `deviation` field, with the reason the owner needs in order to reverse it later: `W07` already refuses a missing `CURRENT_INVESTMENTS`, so deducting it would make an eight-row valuation tranche depend on a capital-structure field that is itself blocked on 12 rows.

**Residue:** the definition overstates ROIC for companies with material non-cash investments. That is the price of the choice, and it is now recorded in the contract, the calibration and this docket, so a future sector review can find it without re-deriving it.

### 3.3 `Q7` — the score question the approval did not answer

`Q7` was not a proposition; it was a question about **authority**: *who approves band scores, and in which ruling*. Approving it supplies no ratifier. What `W11-DB` did was defensible — it applied score values the programme had already published and added none — and W11-DC now proves that mechanically:

| Check | Result |
| :--- | :--- |
| Hospitality `v3.0.0` band-score value set vs `v1.0.0` | identical — `[30, 35, 40, 55, 60, 75, 90]` |
| Consumer `v3.0.0` band-score value set vs `v1.0.0` | identical — `[30, 40, 55, 60, 75, 90]` |
| Healthcare `v3.0.0` inlined constants vs `v1.0.0` source (`:31-37`) | identical — `[35, 40, 60, 70, 75, 90]` |
| Any emitted pillar outside those ladders | none, across 21 band families and 3 engines |

So the *substance* of `Q7` is satisfied: no band-score inflation occurred, and the count of score values is unchanged. The *procedural* half is not: no ruling names the ratifier, and the calibrations say so in `governance.bandScoreBasis` ("Certification requires the v3.0.0 acceptance suite plus an owner pin").

**Residue:** requirement `R-07` in the readiness report — one ruling that either ratifies the existing ladder for `v3.0.0` or names who does. It is a one-paragraph decision, not a work item.

### 3.4 `Q9` — the table that approval could not conjure

The report's own position on `Q9` was: bind `it-services`, refuse the rest, and leave the subsegment→multiple table to `v3.0.0`. The owner approved that position. Approving a **deferral** does not produce a **table**, so the record's "`Q9` open by design" is consistent with the approval — it is the summary sentence "all of `Q1`–`Q9` approved" that reads more absolute than the decision was.

What the implementation does is therefore correct: `it-services` resolves `EV_TO_TRAILING_EBITDA_X`, eight subsegments declare `NOT_APPLICABLE` with a rationale that says refusal is not irrelevance, and the row reports `SELECTOR_UNRESOLVED` rather than `UNSUPPORTED`.

**Residue:** `R-09`. To close it the owner must supply, for each of `software-saas`, `digital-platforms`, `internet-consumer-tech`, `semiconductors`, `electronics-hardware`, `cybersecurity`, `data-infrastructure`, `tech-enabled-services`: (a) the multiple family — `EV/EBITDA` or `EV/Revenue`; (b) the band source when the frozen `TM-004` `8 / 12 / 16` thresholds do not fit the chosen family; (c) any additional EV-bridge component the family requires. Any subsegment left blank stays refused, which is a stable state, not a broken one.

---

## 4. Discrepancies found in the `W11-DB` record, and what W11-DC did about them

`W11-DB` moved the eight rows and re-published the reconciliation's summary. It did not re-publish every sentence that referenced the old numbers. W11-DC found and corrected six stale cross-references, and added checker coverage so they cannot recur:

| Location | Was | Now |
| :--- | :--- | :--- |
| Reconciliation H1 | "115 Required Engine Inputs" | "Required Engine Inputs … 115 at the 2026-12-05 baseline, 116 in the registry" |
| §3 heading | "how 62 blocked becomes 29" | "how 62 blocked becomes 21" |
| §3.3 heading and prose | "the 29 blocked rows"; "eighteen of the 29 … eleven carry no decision" | "the 21 blocked rows"; "12 + 3 + 6 = 21" |
| §4.4 heading | healthcare 🟢 2 · 🟡 1 · 🔴 2 | 🟢 2 · 🟡 3 · 🔴 0 |
| §4.5 heading | hospitality 🟢 6 · 🟡 1 · 🔴 3 | 🟢 6 · 🟡 3 · 🔴 1 |
| §4.8 heading | consumer 🟢 4 · 🟡 0 · 🔴 6 | 🟢 4 · 🟡 3 · 🔴 3 |
| §4.10 heading | technology 🟢 9 · 🟡 3 · 🔴 2 | 🟢 9 · 🟡 4 · 🔴 1 |
| §7 prose | "The 29 reds" | "The 21 reds" |
| §8 validation row | `87 authorised · 29 blocked … G 58 / A 29 / R 29` | `95 authorised · 21 blocked … G 58 / A 37 / R 21` |

None of these changed a count. Every one of them changed a statement, and a reconciliation whose headings disagree with its own tables is a reconciliation an auditor stops trusting at the first heading.

---

## 5. What W11-DC did not do

No row changed colour. No registry disposition changed. No derivation, metric, dataset schema or engine was edited — the pin proposal asserts, by blob, that all seven `v3.0.0` files are byte-identical to `627b84f`. No gate was passed: `PA-B4-VER-01` remains `PASS` only for Batch 4 `v2.0.0`, and nothing in this docket extends it to `v3.0.0`.

The three engines remain `PENDING_VERIFICATION` in substance, and one of them — healthcare — has no artifact in which even that posture is declared. That gap is recorded as requirement `HC-R3`, not smoothed over.
