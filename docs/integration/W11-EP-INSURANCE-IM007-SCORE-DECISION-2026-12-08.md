# W11-EP — Separate Score-Methodology Decision: `IM-007` Band Boundaries and Scores

**Decision ID:** `PA-W11-SCORE-07`
**Authority Action ID:** `IRR-W11-INSURANCE-IM007-SCORES-2026-12-08`
**Deciding Authority:** Ramki — sole owner, sole user, Principal / Program Authority
**Date (UTC):** 2026-12-08
**Baseline:** `b786beb` · branch `arena/04f25b84-iips-review-recovered` · PR #699 OPEN, unmerged
**Prepared by:** `W11-EO-SD1-INSURANCE-IM007-BAND-PROPOSAL-2026-12-08.md`

> **Status: APPROVED — boundaries and scores only. Implementation authority remains ZERO.**

---

## 1. What this decision is, and what it is not

This is a **separate score-methodology decision**. It fixes the four numeric band scores **and** the three
band boundaries for the `IM-007` family.

**It is not `PA-PH-A-07`.** That ruling approved the formula and reporting basis and expressly withheld the
numbers:

> **Numeric Scope Limit:** no calibration thresholds or numeric scores beyond those explicitly contained in
> the approved proposal are created by this ruling. Any curve detail not specified in the approved text —
> including band boundaries and band scores — **remains unspecified and requires supporting evidence or a
> separate authority decision**; nothing may be inferred, defaulted, or back-filled.

`§13.2` then fixed implementation authority at **ZERO**. **This decision supplies the numbers. It does not
supply the write permission.** `PA-PH-A-07` is left byte-identical and is not reopened, reinterpreted or
expanded.

**Instrument shape — recorded because it differs from its siblings.** `IM-007` is the third shape:

| instrument | boundaries | scores |
| :--- | :--- | :--- |
| `PA-PH-A-05` (`UM-PE-RATIO`) | approved | withheld → `PA-W11-SCORE-04` |
| `PA-PH-A-03 §9.1(7)` (`EM-FCF-YIELD`) | approved | **enumerated in the policy** |
| **`PA-PH-A-07` (`IM-007`)** | **withheld** | **withheld → this decision** |

So this decision authorises **seven numbers, not four** — three boundaries and four scores. No prior
Insurance score instrument exists against which to check them; this is the first.

## 2. The authorised curve

Descending. Intervals half-open on the upper bound, `lo ≤ x < hi`.

| condition | score |
| :--- | ---: |
| `x < 15` | **90** |
| `15 ≤ x < 20` | **75** |
| `20 ≤ x < 30` | **60** |
| `x ≥ 30` | **40** |

`x` is `IM-007` in `PERCENT` — the `IM_EXPENSE_RATIO_PCT` value on the IRDAI `L-22` / `NL-30` Total EoM
basis, computed by the `PA-PH-A-07 §13.1(3)` formula
`(Operating Expenses + Commission) ÷ Gross Written Premium × 100`.

### 2.1 Boundary equality — fixed, not emergent

| input | score |
| ---: | ---: |
| `14.99` | 90 |
| **`15.00`** | **75** |
| `19.99` | 75 |
| **`20.00`** | **60** |
| `29.99` | 60 |
| **`30.00`** | **40** |
| `34.00` | 40 |
| `100.00` | 40 |

`15.00 → 75`, `20.00 → 60`, `30.00 → 40` follow from the half-open convention and are **fixed here** so the
implementation cannot silently use `≥30 → 40` while treating `15` and `20` as closed.

### 2.2 Mandatory encoding

```json
"IM-007": [["gte", 30, 40], ["gte", 20, 60], ["gte", 15, 75], ["lt", 15, 90]]
```

Descending, `gte` ladder closing downward on `lt`, mirroring the approved `UM-PE-RATIO` form. This encoding is
**exhaustive over its domain** — `<15` and `≥30` are complementary, so no input falls through and the
resolver cannot throw on a finite value. Any implementation that cannot satisfy §2.1 with a non-throwing
ladder must **stop and report**, not adjust this table.

## 3. Provenance of every value

**No number was inferred, interpolated, defaulted or back-filled from another sector.**

| value | class | source |
| :--- | :--- | :--- |
| scores `90 / 75 / 60 / 40` | **frozen Insurance ladder** | used unchanged by `bandSolvency` and `bandPersist` in `InsuranceScoreEngine.ts` |
| boundaries `15 / 20 / 30` | **observed data** | placed on the five real `IM-007` values in `insurance-golden-reference-1.0.0.json` (`14 / 16 / 20 / 28 / 34`) |
| direction (descending) | **frozen Insurance convention** | `bandCombined`, `bandSolvency`, `bandPersist` all descend; matches `UM-PE-RATIO` |

`bandCombined` (`90/75/65/45/15`) and `bandApe`/`bandRoe` (`90/75/60/45/30`) were considered and declined —
neither matches the four-band shape.

The four scores are each already in use somewhere in the v3 track (the ratified ladder
`[30, 40, 55, 60, 75, 90]`), so this decision introduces **no novel score value**.

## 4. Effect on the observed evidence base

| insurer | `IM-007` % | frozen `100 − 2x` | authorised | Δ |
| :--- | ---: | ---: | ---: | ---: |
| `IN-004` HighGrowth-Delta | 14 | 72 | **90** | +18 |
| `IN-001` Life-Alpha | 16 | 68 | **75** | +7 |
| `IN-003` Health-Gamma | 20 | 60 | **60** | 0 |
| `IN-002` General-Beta | 28 | 44 | **60** | +16 |
| `IN-005` Distressed-Epsilon | 34 | 32 | **40** | +8 |

Ordering is preserved with no rank inversion. Discrimination widens from 40 to 50 points across the five.
The composite effect is bounded at `0.12 × (90 − 40) = 6.0` points, and is `+0.00` to `+2.16` on these five.

**This is recorded plainly because it is favourable to four of the five observed insurers.** The change is
authorised because the frozen transform is defective — it saturates at 50 %, making every EoM ≥ 50 % score
`0` and rendering a deterioration from 50 % to 100 % invisible — not because it is lenient.

## 5. What is unchanged

- **Formula and basis** (`PA-PH-A-07 §13.1(2)–(3)`): IRDAI `L-22` / `NL-30` Total EoM;
  `(Operating Expenses + Commission) ÷ GWP × 100`.
- **Unit:** `PERCENT`. No scaling, no doubling, no inversion. The `100 − min(100, 2x)` transform is **not**
  carried into `v3.0.0`.
- **Pillar composition:** `IM-007` stays at weight `0.40` of `underwriting`; `underwriting` stays at `0.30`
  of the composite. No other pillar, weight, selector or taxonomy moves.
- **Refusal conditions**, not weakened: absent/non-finite → refuse (no neutral default; the v1.0.0 `50`
  default is **not** inherited); `IM-007 < 0` → refuse; `GWP = 0` → refuse; non-`L-22`/`NL-30` basis →
  refuse; non-`CONSOLIDATED` scope → refuse.
- **`IM-007` mapping row:** remains `REQUIRED` / `UNMAPPED`. **A score decision does not move it.**
- **`PA-PH-A-07`, `PA-PH-A-06`, `PA-W11-SCORE-04/05/06`:** unchanged, byte-identical.

## 6. Q1 — `IM_EXPENSE_RATIO_PCT` already exists: resolved, and the `null` range is CORRECT

`W11-EO` §8 raised `Q1` on the grounds that `IM_EXPENSE_RATIO_PCT` declares `range = (null, null)` unlike
`BM_GNPA` / `BM_CASA` (`0, 100`). **Investigation shows the proposal's framing was wrong on both counts.**

**(a) The metric is not a duplicate.** `PA-PH-A-07 §13.1(1)` says "add `IM_EXPENSE_RATIO_PCT` to
`IIPS_INVESTMENT_FUNDAMENTALS_V6`". It was added under grant **`G-1`** (commit `24b4154`,
2026-12-06) together with **eight V6-gated metrics, all with `null` ranges**, under ruling **`D-9`**:

> **`D-9`** — Decide `SD-3` outstanding band values — **evidence-first, field by field; no band may be
> invented or implemented**. Unapproved band sets stay `null` / `UNMAPPED`.

**The `null` range is deliberate policy, not a defective declaration.** It is the machine-readable record of
"no band approved". Changing it to `0, 100` would have misrepresented an unapproved band set as approved —
exactly what `D-9` forbids. **No correction is required and none is made.**

The eight metrics sharing this treatment are `FCF_YIELD_MCAP_PCT`, `TELECOM_FCF_YIELD_MCAP_PCT`,
`PE_RATIO_X`, `FFO_TO_GROSS_DEBT_PCT`, `UM_OM_EFFICIENCY_PCT`, `IN_ORDER_GROWTH_YOY_PCT`,
`PROJECT_RISK_EXPOSURE_PCT` and `IM_EXPENSE_RATIO_PCT`. `IM-007` is not anomalous.

**(b) The documentary inconsistency is real but lies elsewhere.** The `IM-007` **mapping row** states
*"no canonical expense-ratio metric exists for Insurance"* (`mapping.ts` `calibration` text). That statement
was true when written and is now **false**: the metric exists, is `OPERATOR_ENTERED`, and carries the
`PA-PH-A-07` formula in its own definition. This is the inconsistency to correct — in the implementation
grant's row rewrite, not by inventing a metric or editing the contract.

**`Q1` is therefore closed with no contract change.**

## 7. Q2 — operator-entered or derived: resolved by evidence as OPERATOR_ENTERED

The metric record itself already answers this. `IM_EXPENSE_RATIO_PCT` is declared with
`minimumSourceClass = 'OPERATOR_ENTERED'` (`operatingMetrics.ts:236`, added by `G-1`). The source-class
domain is `COMPUTED_FROM_STATEMENTS | OPERATOR_ENTERED | VENDOR`, and `OPERATOR_ENTERED` is enforced as a
floor by `resolve.ts:445`.

The direct precedent is `umOefficiency` → `UM_OM_EFFICIENCY_PCT`: **same unit (`PERCENT`), same `null` range,
same `OPERATOR_ENTERED` class**, implemented as `status: 'MAPPED'`, `source: metric('UM_OM_EFFICIENCY_PCT')`,
with `dataQuality` requiring *"sourceClass at or above OPERATOR_ENTERED"*.

**Why this is evidence and not a preference.** `MAPPED` is the lawful state for a row sourced from an
`OPERATING_METRIC`; `DERIVED` is the lawful state for a row sourced from a `DERIVATIONS` entry. No derivation
exists or is authorised for `IM_EXPENSE_RATIO_PCT`, and `PA-PH-A-07 §13.1(2)` fixes a *reporting basis*, not
a computation. Creating a derivation would require new `V6` line items that no instrument authorises.

**`Q2` is closed: `OPERATOR_ENTERED`, and on implementation the row transitions `UNMAPPED → MAPPED` via
`metric('IM_EXPENSE_RATIO_PCT')`.** No admitting source is invented; the metric contract supplies it.

## 8. Consequences recorded

- Authorises exactly **seven integers** (§2, §2.1) for **one** calibration file, in **one** additive `v3.0.0`
  generation.
- Grants **no** implementation authority. A separate grant is required — see `W11-EQ`.
- Grants **no** certification, registration, live qualification or routing. The Insurance v3 generation ships
  `PENDING_VERIFICATION`, `liveQualificationAllowed: false`, `certified: false`.
- Moves **no** GRA row and **no** `G-3` count. `G-3` remains **7 of 12**; `IM-007` counts only when the
  mapping row flips, which this decision does not do.
- Leaves `IM-007` `UNMAPPED` and Insurance at **1** blocked `REQUIRED` row.
- Does not touch `AU-002`, `AU-007`, the 2 blocked Auto inputs, `PA-B4-QUAL-01` Option `Q-1`
  (`NOT PASSED`), or any other sector.

## 9. Instrument register

| ID | kind | covers | state |
| :--- | :--- | :--- | :--- |
| `PA-PH-A-07` | policy | Insurance `IM-007` formula + IRDAI basis | **unchanged, byte-identical** |
| `PA-W11-SCORE-04` | score decision | Utilities `UM-PE-RATIO` scores | unchanged |
| `PA-W11-SCORE-05` | score decision | Energy `EM-ROCE` + `EM-EV-EBITDA` | unchanged |
| `PA-W11-SCORE-06` | governance | Materials `MM-008` attribution | unchanged |
| **`PA-W11-SCORE-07`** | **score decision** | **Insurance `IM-007` boundaries + scores** | **this record** |

No ID is merged, renamed, superseded or absorbed. `PA-W11-SCORE-07` does not extend to any other sector, and
no earlier instrument extends here.
