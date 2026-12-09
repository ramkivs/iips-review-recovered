# W11-EJ — Separate Score-Methodology Decision: `EM-ROCE` and `EM-EV-EBITDA` Band Scores

**Decision ID:** `PA-W11-SCORE-05`
**Authority Action ID:** `IRR-W11-G3-ENERGY-SCORES-2026-12-08`
**Deciding Authority:** Ramki — sole owner, sole user, Principal / Program Authority
**Date (UTC):** 2026-12-08
**Baseline:** `7803eab` · branch `arena/04f25b84-iips-review-recovered` · PR #699 OPEN, unmerged
**Requested by:** `W11-EI-G3-ENERGY-GRANT-PACKAGE-2026-12-08.md` §8.2, Option **A**

---

## 1. What this decision is, and what it is not

This is a **separate score-methodology decision**. It fixes the band **boundaries and scores** for the two
Energy v3 band families, `EM-ROCE` and `EM-EV-EBITDA`.

**It is not `PA-PH-A-06`.** `PA-PH-A-06 §12.1(1)–(2)` approved the **metric bindings** and named the
`EM-ROCE` calibration, but enumerated **no Energy band value**, and `§12.1(5)` closed with:

> **Numeric Scope Limit:** **no numeric calibration scores are inferred beyond those already explicitly
> specified in this approved policy**; any other band scores require separate authorization.

**This decision is that separate authorisation, and nothing more.** These numbers were **not** approved by
`PA-PH-A-06`, and no record in this repository may say they were. `PA-PH-A-06` is left **byte-identical** and
is not reopened, reinterpreted or expanded — exactly as `PA-PH-A-05` was left byte-identical when
`PA-W11-SCORE-04` supplied the Utilities scores.

### 1.1 Provenance of the values, stated precisely

The numbers below are the values **already on record** in
`W10-PHASEA-QGAP2-QGAP3-PA-DECISION-PACKET-2026-12-04.md` §2 (the *"Recommended Per-Input Treatment"*
table), at the `020` and `023` rows. They were **recommendations, not enactments** — which is precisely why
`W11-EI` declined to implement them and raised this decision instead.

This decision **enacts** those recommendations. It does **not** retrofit them onto `PA-PH-A-06`. The
distinction matters: an enactment is a new act by the PA, dated and identified; a retrofit would be a false
attribution. This record exists so the former is on file and the latter never has to be implied.

---

## 2. The authorised scores

### 2.1 `EM-ROCE` — Energy return on capital employed (ascending)

Bound to `ROCE_CLOSING_PCT` per `PA-PH-A-06 §12.1(2)`.

| band | score |
| :--- | ---: |
| `<8 %` | **40** |
| `8–<12 %` | **60** |
| `12–<18 %` | **75** |
| `>18 %` | **90** |

**Direction: ascending.** A higher ROCE scores higher. This is the only direction consistent with the
recorded ladder and with the Materials `MM-004` cyclical ladder (`<8 → 40 … ≥20 → 90`), which shares the
same metric and the same `<8 % → 40` origin.

**Boundary semantics — preserved exactly.** Intervals are **half-open on the upper bound**, matching every
existing v3 band family where `["range", lo, hi, score]` means `lo ≤ x < hi`. Encoded the way
`UM-PE-RATIO` already is — **descending, `gt` on the open top, `gte` below it** — because the resolver
evaluates bands in order and a `gt` placed *last* would leave the boundary value in no band at all:

```
["gt",   18,         90]     x > 18
["gte",  12,         75]     x ≥ 12   (12 ≤ x)
["gte",   8,         60]     x ≥ 8
["lt",    8,         40]     x < 8
```

> **A verified encoding hazard, recorded so it is not rediscovered at implementation time.** Writing the
> ladder as `[lt 8][range 8 12][range 12 18][gt 18]` looks equivalent and is **not**: at exactly `18.00`
> every predicate fails (`lt 8` no, `range 8 12` no, `range 12 18` requires `x < 18` no, `gt 18` requires
> `x > 18` no) and the resolver **throws**. This was reproduced against the live `MaterialsScoreEngineV3`
> band resolver on 2026-12-08. The `gte`-descending form has no such hole. **The implementation must use the
> `gte` form.**

Worked boundary values, which the implementation must satisfy:

| value | band | score |
| ---: | :--- | ---: |
| `7.99` | `<8` | 40 |
| `8.00` | `8–<12` | 60 |
| `11.99` | `8–<12` | 60 |
| `12.00` | `12–<18` | 75 |
| `17.99` | `12–<18` | 75 |
| `18.00` | `12–<18` | 75 |
| `18.01` | `>18` | 90 |

> **Note on `18.00`.** The approved boundary text is `12–18` then `>18`. Under the platform's universal
> half-open convention, `18.00` falls in `12–<18` and scores **75**; only a value strictly greater than
> `18` scores 90. `18.01` is the first value scoring 90. **This is a deliberate boundary reading, not an
> accident**, and it is the same reading `PA-W11-SCORE-04` fixed for `18x` in `UM-PE-RATIO` (where `18x`
> scores 55 because the band is `18 ≤ x < 25`). It is recorded here so the implementation cannot silently
> choose `≥18 → 90` instead. If the PA intended `≥18 → 90`, that is a different ladder and requires a
> correction to this record before implementation.

### 2.2 `EM-EV-EBITDA` — Energy EV / trailing EBITDA (descending)

Bound to `EV_TO_TRAILING_EBITDA_X` per `PA-PH-A-06 §12.1(1)`.

| band | score |
| :--- | ---: |
| `<5 x` | **90** |
| `5–<8 x` | **75** |
| `8–<12 x` | **55** |
| `>12 x` | **30** |

**Direction: descending.** A cheaper multiple scores higher — matching `MM-008` and every existing v3
valuation family.

**Boundary semantics — preserved exactly**, same convention and the same encoding hazard:

```
["gt",   12,         30]     x > 12
["gte",   8,         55]     x ≥ 8    (8 ≤ x)
["gte",   5,         75]     x ≥ 5
["lt",    5,         90]     x < 5
```

Worked boundary values:

| value | band | score |
| ---: | :--- | ---: |
| `4.99` | `<5` | 90 |
| `5.00` | `5–<8` | 75 |
| `7.99` | `5–<8` | 75 |
| `8.00` | `8–<12` | 55 |
| `11.99` | `8–<12` | 55 |
| `12.00` | `8–<12` | 55 |
| `12.01` | `>12` | 30 |

> **Note on `12.00`.** The approved boundary text is `8–12` then `>12`. Under the half-open convention
> `12.00` scores **55**; only a value strictly greater than `12` scores 30. Recorded so the implementation
> cannot silently choose `≥12 → 30`. If the PA intended `≥12 → 30`, that requires a correction here first.

---

## 3. What is unchanged

- **Metrics and formulae.** `ROCE_CLOSING_PCT` = `100 × EBIT ÷ (TOTAL_EQUITY + GROSS_DEBT)`;
  `EV_TO_TRAILING_EBITDA_X` = `EV ÷ trailing consolidated EBITDA`. Both already implemented, both unchanged
  (`PA-PH-A-06 §12.1(1)–(2)`; no new derivation).
- **Refusal rules, unchanged and not weakened.** `ROCE_CLOSING_PCT` keeps its
  `CLOSING_BALANCE_DENOMINATOR` gate; `capitalEmployed ≤ 0` refuses; `allowClosingBalanceRatioDerivations`
  stays `false` — a policy **acknowledgement** per `§12.1(3)`, never a flag flip. `EV_TO_TRAILING_EBITDA_X`
  keeps every W07/R-6 refusal: non-positive `EBITDA`, incomplete `netDebt`/minority/preference, missing
  closing `SHARES_OUTSTANDING`, unadjusted corporate-action boundary. **No absolute value, no sign flip, no
  neutral fallback, no leverage or production-growth substitution.**
- **Scope.** `sector.energy::roce` (`020`) and `sector.energy::evEbitda` (`023`) only. Every other Energy
  row — `fcfYield` (`022`), `transitionMix`, `liftingCost`, `reserveReplacement`, … — is untouched.
  `EM-FCF-YIELD` is **not** approved by this decision and remains unenumerated.
- **No other band, sector, selector, taxonomy, registry, certification or routing change.**
- **`PA-PH-A-06` byte-identical**, as required.

## 4. Consequences recorded

- Authorises exactly the **eight integers** above: four for `EM-ROCE`, four for `EM-EV-EBITDA`, for one
  additive `v3.0.0` energy calibration file.
- Grants **no** implementation authority by itself. Per `W11-EI`, implementation authority is a **separate
  grant** (`PHASEA-IMPL-G3-ENERGY-V3`). This decision supplies the *values*; the grant supplies the
  *permission*. Neither substitutes for the other.
- Grants **no** certification, registration, live qualification or routing. The Energy v3 generation will
  ship `PENDING_VERIFICATION`, `liveQualificationAllowed: false`, `certified: false`.
- Does not move `AU-002` (`CONFLICT`), `AU-007` (`UNMAPPED`), the 2 blocked Auto inputs, any GRA row, or the
  `PA-B4-QUAL-01` Option `Q-1` `NOT PASSED` lock.
- Does **not** touch `MM-004`, `MM-008` or any Materials artefact. `PA-W11-SCORE-06` is a separate record.

## 5. Independence of decision IDs — preserved

| ID | Instrument | Scope | Status |
| :--- | :--- | :--- | :--- |
| `PA-PH-A-05` | policy | Utilities `UM-PE-RATIO` **boundaries** | unchanged, byte-identical |
| `PA-W11-SCORE-04` | score decision | Utilities `UM-PE-RATIO` **scores** | unchanged |
| `PA-PH-A-06` | policy | Energy + Materials **metric bindings** | **unchanged, byte-identical** |
| **`PA-W11-SCORE-05`** | **score decision** | **Energy `EM-ROCE` + `EM-EV-EBITDA` scores** | **this record** |
| `PA-W11-SCORE-06` | governance regularisation | Materials `MM-008` attribution | separate record |

No ID is merged, renamed, superseded or absorbed. `PA-W11-SCORE-05` does not extend to Utilities, Materials,
Auto or any other sector, and `PA-W11-SCORE-04` does not extend here.

## 6. Mapping status — `CONFLICT → DERIVED`, and why not `MAPPED`

On implementation, both rows transition `CONFLICT → DERIVED`, not `MAPPED`. `MAPPED` is not a lawful state
for a derivation-sourced row: `tests/investment/w10IssuerEngineMapping.test.ts` asserts that a `MAPPED` row's
source must be an `OPERATING_METRIC` and must be an enum selector kind (`ISSUER_SUBSECTOR`,
`ISSUER_ARCHETYPE`, …) carrying `engineUnit: 'ENUM'`. A row sourced from a `DERIVATIONS` entry would fail that
assertion. Materials (`MM-004`, `MM-008`) and Utilities (`peRatio`) both used `DERIVED`.

**Metric classifications are not changed to make an implementation pass.** The `DERIVED` status is the
correct statement of what these rows are; it is not a workaround.
