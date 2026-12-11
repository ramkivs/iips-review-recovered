# W11-EQ — `G-3.Insurance` Implementation Authority Grant

**Grant ID:** `PHASEA-IMPL-G3-INSURANCE-IM007-V3`
**Authority Action ID:** `IRR-W11-G3-INSURANCE-IM007-2026-12-08`
**Deciding Authority:** Ramki — sole owner, sole user, Principal / Program Authority
**Date (UTC):** 2026-12-08
**Baseline:** `b786beb` · branch `arena/04f25b84-iips-review-recovered` · PR #699 OPEN, unmerged
**Prepared by:** `W11-EO-SD1-INSURANCE-IM007-BAND-PROPOSAL-2026-12-08.md`

> **Status: NOT YET EXECUTED.** This grant is prepared and scoped. It authorises nothing until it is
> recorded as executed. Scope is exactly **one row**. Nothing outside §2 may be touched.

---

## 0. The authority this grant does *not* rely on

Two separate instruments are required and both are now in place:

| Instrument | Supplies | State |
| :--- | :--- | :--- |
| `PA-PH-A-07 §13.1(2)–(3)` | the **formula**, IRDAI `L-22`/`NL-30` Total EoM basis, `PERCENT` | approved 2026-12-04, **byte-identical** |
| `PA-W11-SCORE-07` (`W11-EP`) | the **three boundaries and four scores** — seven integers | approved 2026-12-08 |
| **this grant** | the **permission to write the files** | prepared 2026-12-08 |

**Score approval is not implementation authority.** `PA-W11-SCORE-07` §8 says so in terms, and
`PA-PH-A-07 §13.2` fixes implementation authority at **ZERO**. This grant is the separate act. It does not
reopen, reinterpret or extend either instrument, and it authorises no value not already fixed by them.

`PA-PH-A-07 §13.1(4)` also orders the curve formalised in `insurance-calibration-3.0.0.json` **by name**,
so the target file is named by the policy rather than chosen here.

---

## 1. What is granted

`G-3.Insurance` is granted for **exactly one mapping row**:

| input | engine | field | bound metric | approved ladder |
| :--- | :--- | :--- | :--- | :--- |
| `003` | `sector.insurance` | `IM-007` | `IM_EXPENSE_RATIO_PCT` | `<15 → 90` · `15–<20 → 75` · `20–<30 → 60` · `≥30 → 40` |

The ladder is transcribed from `PA-W11-SCORE-07` §2. **No numeric value in this grant was inferred,
interpolated, defaulted or back-filled.**

### 1.1 Boundary encoding — exact, and not negotiable

Half-open on the upper bound; `lo ≤ x < hi`. Array order resolves the open top band by first match.

```
IM-007 = [["gte",30,40], ["gte",20,60], ["gte",15,75], ["lt",15,90]]
```

**This encoding is mandatory, not stylistic.** It is descending with an `gte` ladder closing downward on
`lt` — the form `UM-PE-RATIO` already uses. The superficially simpler
`[["lt",15,90],["range",15,20,75],["range",20,30,60],["gte",30,40]]` is **not** authorised, because under
this platform's evaluator `range` closes on its upper bound and that form's boundary behaviour at
`15`/`20`/`30` must be proven rather than assumed.

The encoding is **exhaustive over its domain**: `<15` and `≥30` are complementary, so no finite input falls
through and the resolver cannot throw.

| `IM-007` input | score |
| ---: | ---: |
| `0.00` | 90 |
| `14.99` | 90 |
| **`15.00`** | **75** |
| `19.99` | 75 |
| **`20.00`** | **60** |
| `29.99` | 60 |
| **`30.00`** | **40** |
| `34.00` | 40 |
| `100.00` | 40 |

`15.00 → 75`, `20.00 → 60` and `30.00 → 40` are fixed by `PA-W11-SCORE-07` §2.1. Any implementation that
cannot satisfy this table with a non-throwing ladder must **stop and report**, not adjust the table.

## 2. What is explicitly NOT granted

- **Any other Insurance row.** `IM-001`…`IM-006`, `IM-008`, and the decision flags `governanceFlag` /
  `catastropheFlag` stay exactly as they are. No other Insurance mapping row moves.
- **Any other sector.** Energy, Materials, Utilities, Capital Markets, Telecom, Consumer, Auto, Banking,
  Healthcare, Hospitality, Technology — none.
- **`PA-PH-A-07` itself.** Not reopened, not amended, not reinterpreted. Byte-identical.
- **`PA-W11-SCORE-04/05/06` or any completed `G-3` tranche.** No reopening of Energy, Materials, Utilities or
  Capital Markets.
- **`IM_EXPENSE_RATIO_PCT`'s declaration.** The metric contract stays byte-identical, including its
  `(null, null)` range — that is `D-9` policy recording "no band approved", and it must **not** be edited to
  look approved now that a band exists. See §3.3.
- **`CERTIFIED_ENGINES*`, `EngineRegistry.ts`, `PA-B4-QUAL-01`, `CURRENT_DATASET_SCHEMA`, or any pin.**
- **Certification, registration, routing, live qualification or release of `sector.insurance`.**
- **Any new derivation, line item, or dataset schema.** `IM_EXPENSE_RATIO_PCT` exists; `Q2` is resolved as
  `OPERATOR_ENTERED` (`W11-EP` §7). No admitting source is invented.
- **Any change to `qualification/types.ts` policy floors** or the `allowClosingBalanceRatioDerivations` default.

## 3. Files this grant authorises

| File | Change |
| :--- | :--- |
| `src/sector-engines/insurance/insurance-calibration-3.0.0.json` | **new** — the `IM-007` family of §1.1 |
| `src/sector-engines/insurance/calibration/InsuranceCalibrationV3.ts` | **new** — typed loader; fails if the family is absent |
| `src/sector-engines/insurance/scoring/InsuranceScoreEngineV3.ts` | **new** — routes `IM-007` through the family |
| `src/investment/qualification/mapping.ts` | **one row** `UNMAPPED → MAPPED`, `source: none(...)` → `metric('IM_EXPENSE_RATIO_PCT')` |
| `tests/investment/g3-insurance-im007.test.ts` | **new** — targeted suite (§5) |
| `scripts/lib/w11dcEvidence.ts` (`PIN_ROLES`) | additive — A13 manifest **Rev 9** (see §3.2) |
| `scripts/w11-er-evidence.ts` | **new** — Rev 9 pin-manifest regeneration |
| tracker | new tracker entry |

`insurance-calibration-1.0.0.json`, `-2.0.0.json` and every `*V1*`/`*V2*` engine file are **read-only**.

### 3.1 Mapping transition — `UNMAPPED → MAPPED`, and why not `DERIVED`

`MAPPED` is the lawful state for a row sourced from an `OPERATING_METRIC`; `DERIVED` is the lawful state for
a row sourced from a `DERIVATIONS` entry. `IM_EXPENSE_RATIO_PCT` is an operating metric with
`minimumSourceClass = 'OPERATOR_ENTERED'`, and no derivation exists or is authorised for it. The direct
precedent is `umOefficiency` → `UM_OM_EFFICIENCY_PCT`: same unit, same `null` range, same source class,
`status: 'MAPPED'`, `source: metric(...)`.

The row must **also** drop its stale claim that *"no canonical expense-ratio metric exists for Insurance"*
(the text is now false — see `W11-EP` §6(b)), and must stop describing the engine unit as
`PERCENT, transformed as 100 − min(100, 2 × value)`, which is v1.0.0/v2.0.0 behaviour and is **not** v3.0.0
behaviour.

### 3.2 A13 Revision 9 is a MEMBERSHIP change, not content-only

Verified at `b786beb`: the current manifest is **Rev 8, 21 entries, and carries zero Insurance paths**.
Revision 8 superseded Rev 7 as a *content-only* revision (Energy files were already pinned). This one is
**different in kind**: rev 9 must **add three new paths** — `insurance-calibration-3.0.0.json`,
`InsuranceCalibrationV3.ts`, `InsuranceScoreEngineV3.ts` — so the manifest grows **21 → 24 entries** and a new
directory `docs/integration/artifacts/w11-eq-2026-12-08/` is created.

Consequence for the implementation: `PA-W11-VER-01` binds the manifest digest and must be **reissued again**,
and the A13 guard (`tests/regression/np12-n4-screen-producer.test.ts`) must be advanced to Revision 9 and to
24 paths. Rev 8 stays **frozen** in its own directory; it is never rewritten.

## 4. Refusal and no-fallback behaviour (unchanged, not weakened)

- **Absent or non-finite `IM-007` → refuse.** No neutral default. The v1.0.0 `50` default is explicitly
  **not** inherited into `v3.0.0`.
- **`IM-007 < 0` → refuse** (`invalid-negative`).
- **`GWP = 0` → refuse**; never substitute `0 %`.
- **Basis ≠ IRDAI `L-22` / `NL-30` Total EoM → refuse.**
- **Statement scope ≠ `CONSOLIDATED` → refuse.**
- **No silent fallback to the frozen `100 − 2x` transform.** A missing band family is a load failure, not a
  degraded path.

## 5. Required verification

`tests/investment/g3-insurance-im007.test.ts` must assert, at minimum:

1. **All four bands reached**, including `0`, `14.99`, `19.99`, `29.99`, `100`.
2. **Boundary equality** at `15 → 75`, `20 → 60`, `30 → 40` (§1.1 table, no exceptions).
3. **Direction is descending**, monotone non-increasing in `x` across `0…100`.
4. **Exhaustiveness**: no finite input throws.
5. **Refusals**: absent, non-finite, negative each refuse; no `50` default.
6. **v1.0.0 and v2.0.0 unchanged**: their suites and golden references still pass, and the `100 − 2x`
   transform still holds for `IM-007` at `14/16/20/28/34`.
7. **No other Insurance row moved.**
8. **The mapping row** is `MAPPED`, sources `IM_EXPENSE_RATIO_PCT`, and its `calibration` text no longer
   claims no metric exists.
9. **`PA-W11-SCORE-07` citation** present in the calibration `governance.authority`.

## 6. Sequencing — why this grant is prepared but not executed

This grant is a **new instrument requiring its own recording**. `W11-EO` described `IM-007` as needing a
score decision **plus** a grant; both are now documented, and implementation authorises exactly one row.

**Execution remains gated on the user's explicit instruction to implement.** Until then:

- `IM-007` stays `REQUIRED` / `UNMAPPED`; Insurance stays at **1** blocked `REQUIRED` row.
- No engine, calibration, mapping, manifest, test or tracker change is made.
- `G-3` remains **7 of 12**; GRA **65 / 37 / 14**.
