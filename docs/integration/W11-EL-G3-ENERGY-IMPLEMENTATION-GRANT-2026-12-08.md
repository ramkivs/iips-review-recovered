# W11-EL — `G-3.Energy` Implementation Authority Grant

**Grant ID:** `PHASEA-IMPL-G3-ENERGY-V3`
**Authority Action ID:** `IRR-W11-G3-ENERGY-2026-12-08`
**Deciding Authority:** Ramki — sole owner, sole user, Principal / Program Authority
**Date (UTC):** 2026-12-08
**Baseline:** `7803eab` · branch `arena/04f25b84-iips-review-recovered` · PR #699 OPEN, unmerged
**Prepared by:** `W11-EI-G3-ENERGY-GRANT-PACKAGE-2026-12-08.md` §4–§6

> **Status: EXECUTABLE under the user's standing global implementation authorisation.**
> Scope is exactly two rows. Nothing outside §2 may be touched.

---

## 0. The authority this grant does *not* rely on

`W11-EI` reserved implementation authority explicitly, and this grant respects that. Two separate instruments
are needed and only now are both in place:

| Instrument | Supplies | State |
| :--- | :--- | :--- |
| `PA-PH-A-06 §12.1` | the **metric bindings** (`roce` → `ROCE_CLOSING_PCT`, `evEbitda` → `EV_TO_TRAILING_EBITDA_X`) | approved 2026-12-04, **byte-identical** |
| `PA-W11-SCORE-05` (`W11-EJ`) | the **band boundaries and scores** — eight integers | approved 2026-12-08 |
| **this grant** | the **permission to write the files** | prepared 2026-12-08 |

**Score approval is not implementation authority.** `PA-W11-SCORE-05` §4 says so in terms: *"Grants **no**
implementation authority by itself."* This grant is the separate act. It does not reopen, reinterpret or
extend either score decision, and it authorises no value not already fixed by them.

---

## 1. What is granted

`G-3.Energy` is granted for **exactly two mapping rows**:

| input | engine | field | bound metric | approved ladder |
| :--- | :--- | :--- | :--- | :--- |
| `020` | `sector.energy` | `roce` | `ROCE_CLOSING_PCT` | `<8 → 40` · `8–12 → 60` · `12–18 → 75` · `>18 → 90` |
| `023` | `sector.energy` | `evEbitda` | `EV_TO_TRAILING_EBITDA_X` | `<5 → 90` · `5–8 → 75` · `8–12 → 55` · `>12 → 30` |

Both ladders are transcribed from `PA-W11-SCORE-05` §2. **No numeric value in this grant was inferred,
interpolated, defaulted or back-filled.**

### 1.1 Boundary encoding — exact, and not negotiable

Half-open on the upper bound; `["range", lo, hi, s]` means `lo ≤ x < hi`. Array order resolves the open top
band by first match.

```
EM-ROCE      = [["gt",18,90], ["gte",12,75], ["gte",8,60], ["lt",8,40]]
EM-EV-EBITDA = [["gt",12,30], ["gte",8,55],  ["gte",5,75], ["lt",5,90]]
```

**This encoding is mandatory, not stylistic.** It is descending with `gt` on the open top band and `gte`
below it — the form `UM-PE-RATIO` already uses. The superficially similar
`[lt 8][range 8 12][range 12 18][gt 18]` **leaves `18.00` in no band and the resolver throws**; that was
reproduced against the live `MaterialsScoreEngineV3` band resolver on 2026-12-08. Any implementation that
cannot satisfy the §1.1 table with a non-throwing ladder must stop and report, not adjust the table.

| `EM-ROCE` input | score | | `EM-EV-EBITDA` input | score |
| ---: | ---: | --- | ---: | ---: |
| `7.99` | 40 | | `4.99` | 90 |
| `8.00` | 60 | | `5.00` | 75 |
| `11.99` | 60 | | `7.99` | 75 |
| `12.00` | 75 | | `8.00` | 55 |
| `17.99` | 75 | | `11.99` | 55 |
| `18.00` | **75** | | `12.00` | **55** |
| `18.01` | **90** | | `12.01` | **30** |
| `25.00` | 90 | | `20.00` | 30 |

`18.00 → 75` and `12.00 → 55` follow from the approved `>18` and `>12` text under the platform's universal
half-open convention, and match `PA-W11-SCORE-04`'s resolution of `18x` in `UM-PE-RATIO`. They are fixed
here so the implementation cannot silently use `≥18 → 90` or `≥12 → 30`.

## 2. What is explicitly NOT granted

- **Any other Energy row.** `fcfYield` (`022`, `EM-FCF-YIELD` — still unenumerated and **not** approved),
  `transitionMix`, `liftingCost`, `debtEbitda`, `reserveReplacement`, and every remaining Energy input stay
  untouched and stay `CONFLICT`/`UNMAPPED` as they are.
- **Any other sector.** Materials, Utilities, Capital Markets, Telecom, Consumer, Insurance, Auto — none.
- **`PA-W11-SCORE-06` / Materials.** No `MM-004`, `MM-008`, Materials calibration, or `W11-DO` artefact.
- **`CERTIFIED_ENGINES*`, the registry, `PA-B4-QUAL-01`, `CURRENT_DATASET_SCHEMA`, or any pin.**
- **Certification, registration, routing, live qualification or release of `sector.energy`.**
- **A change to the `allowClosingBalanceRatioDerivations` default.** `PA-PH-A-06 §12.1(3)` requires a *policy
  acknowledgement*, not a flag flip. The default stays `false` (`qualification/types.ts:321`); the
  `CLOSING_BALANCE_DENOMINATOR` gate is honoured as-is.
- **Any new derivation.** Both already exist; `PA-PH-A-06` says "existing" and the code confirms it.
- **Any change to `PA-PH-A-06`, `PA-W11-SCORE-04`, `PA-W11-SCORE-05` or `PA-W11-SCORE-06`.**

## 3. Files this grant authorises

| File | Change |
| :--- | :--- |
| `src/sector-engines/energy/energy-calibration-3.0.0.json` | **new** — the two band families of §1.1 |
| `src/sector-engines/energy/calibration/EnergyCalibrationV3.ts` | **new** — typed loader; fails if a family is absent or if the two collapse into one |
| `src/sector-engines/energy/scoring/EnergyScoreEngineV3.ts` | **new** — routes `roce` → `EM-ROCE`, `evEbitda` → `EM-EV-EBITDA` |
| `src/investment/qualification/mapping.ts` | two rows `CONFLICT → DERIVED`, `source: none(...)` → `derived(...)` |
| `tests/investment/g3-energy-roce-evebitda.test.ts` | **new** — targeted suite (§5) |
| `scripts/lib/w11dcEvidence.ts` (`PIN_ROLES`) | additive — A13 manifest **Rev 7** |
| `scripts/w11-em-evidence.ts` | **new** — Rev 7 pin-manifest regeneration |
| tracker | new §16.489 entry |

`energy-calibration-1.0.0.json` and `-2.0.0.json` and every `*V1*`/`*V2*` engine file are **read-only**.

## 4. Refusal and no-fallback behaviour (unchanged, not weakened)

**`roce` (`ROCE_CLOSING_PCT`):**
- `CLOSING_BALANCE_DENOMINATOR` gate honoured; `capitalEmployed ≤ 0` refuses — never divided into a silent zero.
- `allowClosingBalanceRatioDerivations` stays `false` → the row **refuses** until that policy is enabled. This
  is the Materials precedent, deliberately preserved: the row ships correct and gated, not ungated.
- Absent observation is `MISSING`, never zero; `NIL_BY_DISCLOSURE` is not a value.
- **No production-growth fallback.** The v2 defect (`EM-006-production-growth` at L113) must be *removed from
  the path*, not shadowed.

**`evEbitda` (`EV_TO_TRAILING_EBITDA_X`):**
- Non-positive `EBITDA` refuses; incomplete `netDebt`/minority/preference refuses; missing closing
  `SHARES_OUTSTANDING` refuses; unadjusted corporate-action boundary refuses.
- `SHARES_OUTSTANDING` closing only — **never `DILUTED_SHARES`**.
- **No leverage fallback.** The v2 defect (`EM-003-leverage` at L115) must be removed from the path.
- No absolute value, no sign flip, no neutral default, no floor substitution.

## 5. Targeted tests (minimum)

1. **Boundary values** — every value in the §1.1 tables, on both ladders.
2. **Direction** — `EM-ROCE` ascending, `EM-EV-EBITDA` descending.
3. **Loader** — refuses when either family is absent; refuses if the two collapse into one ladder.
4. **Routing** — a `roce` value never reaches `EM-006-production-growth`; an `evEbitda` value never reaches
   `EM-003-leverage`.
5. **Refusals** — `capitalEmployed ≤ 0`; `EBITDA ≤ 0`; each W07/R-6 refusal.
6. **Policy gate** — `roce` refuses while `allowClosingBalanceRatioDerivations` is `false`, and the default
   is still `false` after the change.
7. **Mapping** — both rows are `DERIVED` with the correct derivation id, and **are not `MAPPED`**.
8. **No-fallback** — an absent observation never produces a score.
9. **Isolation** — `MM-004`/`MM-008` and every other sector's suite still pass unchanged.

## 6. Required checks before commit

`w10-reconciliation` (PASS, 116 · 62/37/17) · `w11-dc` 91 · `w11-dd` 153 · `w11-de` 104 ·
`g3-energy-roce-evebitda` (new) · `g3-materials-mm004-mm008` 32/32 · `g3-utilities-peratio` 53/53 ·
`g3-capital-markets-cm001` 22/22 · `w10IssuerEngineMapping` 16/16 · four `tests/regression/energy-*` suites ·
`tsc --noEmit` (only the known `W11-ED` `TS2552`).

## 7. Manifest and tracker

A13 `PIN_ROLES` gains the three energy v3 paths → manifest **Revision 7**, regenerated through
`scripts/w11-em-evidence.ts` and `stableStringify` (**never hand-edited**), superseding Rev 6 in a **new
directory** (`w11-em-2026-12-08/`) so Rev 6 stays frozen. The `PA-W11-VER-01` gate specification is
**reissued** on the new basis (Utilities precedent: Rev 6 → the gate spec digest moves). Outcome remains
**`NOT PASSED — GATE NOT ENTERED`**.

Tracker `§16.489`; GRA `62/37/17 → 64/37/15`; `G-3` `4 of 12 → 6 of 12`.

## 8. Projected consequence

Two rows `R → G`. Authorised **`99 → 101`**, blocked **`17 → 15`**, registry `116` unchanged. `sector.energy`
joins the structurally-unblocked set. **No engine becomes certifiable, qualified or routable** — the v3
generation ships `PENDING_VERIFICATION`, and `PA-B4-QUAL-01` Option `Q-1` stays `NOT PASSED`.

## 9. Entry condition

Execution may begin on this grant alone. It does **not** reopen `PA-W11-SCORE-05` or `PA-W11-SCORE-06`, does
**not** require a further PA round-trip for routine work inside §3, and **stops** only if a boundary reading in
§1.1 is disputed, a refusal rule in §4 cannot be preserved, or a file outside §3 must be touched.
