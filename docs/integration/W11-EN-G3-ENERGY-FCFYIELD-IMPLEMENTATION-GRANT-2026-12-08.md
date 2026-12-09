# W11-EN — `G-3.Energy::fcfYield` Implementation Authority Grant

**Grant ID:** `PHASEA-IMPL-G3-ENERGY-FCFYIELD-V3`
**Authority Action ID:** `IRR-W11-G3-ENERGY-FCFYIELD-2026-12-08`
**Deciding Authority:** Ramki — sole owner, sole user, Principal / Program Authority
**Date (UTC):** 2026-12-08
**Baseline:** `9be1e03` · branch `arena/04f25b84-iips-review-recovered` · PR #699 OPEN, unmerged
**Queue position:** `G-3` item **#4** of 12 (`W11-DN` §2.1)
**Prepared by:** `W11-EM-G3-NEXT-ITEM-RECONCILIATION` (tracker §16.490)

> **Status: EXECUTABLE under the user's standing global implementation authorisation.**
> Scope is exactly one row. Nothing outside §2 may be touched.

---

## 0. What this grant relies on, and what it does not

The `EM-FCF-YIELD` band scores are **already approved**. This grant does not approve them, restate them as a new
decision, or invent them. It supplies the one thing that was genuinely missing: **permission to write the files.**

| Instrument | Supplies | State |
| :--- | :--- | :--- |
| `PA-PH-A-03` §9.1(1)–(7) | the **derivation formula** and the **four band scores** | approved 2026-12-04 |
| `PA-PH-A-03` §9.2 | *withholds* implementation authority — "`0` edits to `src/**`, `tests/**`, … `mapping.ts`" | binding |
| **this grant** | the **permission to write the files** | prepared 2026-12-08 |

**Score approval is not implementation authority.** `PA-PH-A-03` §9.2 says so in terms. This grant is the
separate act. It does not reopen, reinterpret or extend the ruling, and it authorises no value not already fixed
by it.

### 0.1 Why `§9.1(7)` is an approval, and the documents that say otherwise are stale

`PA-PH-A-03` §9.1 point 7 is headed **"Energy Calibration Bands (`energy-calibration-3.0.0.json`): Add dedicated
`EM-FCF-YIELD` calibration bands"** and enumerates four scores. It is not a bare derivation approval.

The distinction from its sibling instrument is decisive:

| Instrument | On the numbers |
| :--- | :--- |
| `PA-PH-A-03` (energy, §9.1(7)) | **enumerates** `<0:40 · 0–3:60 · 3–6:75 · >6:90` |
| `PA-PH-A-04` (telecom, §10.1(6)) | *"fixes the band structure and boundaries only; it does not itself fix numeric band scores"* |

Four documents still record `EM-FCF-YIELD` as not approved: `W10-PHASEA-IMPL-AUTHORITY-DECISION-PACKET` §6.2,
`W11-EA` Part B1, `W11-EJ` §3, `W11-EL` §2. The cause is that the Impl-Authority packet is marked
**`PROPOSED — NO AUTHORITY GRANTED`** and its §6.2 band-provenance table reflects **no** Phase A methodology
approval at all — it predates `PA-PH-A-03`/`04`/`05`/`06` and contains zero occurrences of any
`PA-PH-A-0N: APPROVED`. It was accurate on 2026-12-04 and was never updated.

Following `W11-EK` §4.2, those records are **superseded prospectively and left byte-identical**. Rewriting a
historical record to make an old statement look prescient is worse than the original defect. The correction of
record is tracker **§16.490**.

---

## 1. What is granted

`G-3.Energy` is granted for **exactly one mapping row**:

| input | engine | field | bound metric | approved ladder |
| :--- | :--- | :--- | :--- | :--- |
| `022` | `sector.energy` | `fcfYield` | `FCF_YIELD_MCAP_PCT` | `<0 → 40` · `0–3 → 60` · `3–6 → 75` · `>6 → 90` |

The ladder is transcribed from `PA-PH-A-03` §9.1(7). **No numeric value in this grant was inferred,
interpolated, defaulted or back-filled.**

### 1.1 Boundary encoding — exact

Ascending family (a richer yield scores higher), encoded descending with `gt` on the open top and `gte` below it,
per the platform's universal convention and the `W11-EL` precedent — the form `UM-PE-RATIO` already uses:

```
EM-FCF-YIELD = [["gt",6,90], ["gte",3,75], ["gte",0,60], ["lt",0,40]]
```

`>6` is **strictly** greater, so `6.00` falls in the approved `3–6` band and scores **75**; `6.01` scores 90.
The same care as `18.00 → 75` in `W11-EL`: a naive encoding that put `gte 6 → 90` first would silently promote
`6.00` into the top band.

| `EM-FCF-YIELD` input | score |
| ---: | ---: |
| `-0.01` | 40 |
| `0.00` | 60 |
| `2.99` | 60 |
| `3.00` | 75 |
| `5.99` | 75 |
| `6.00` | **75** |
| `6.01` | **90** |
| `12.00` | 90 |

## 2. What is explicitly NOT granted

- **Any other Energy row.** `transitionMix`, `liftingCost`, `debtEbitda`, `reserveReplacement`, `ebitdaMargin`,
  `productionGrowth`, `segment` — and `roce`/`evEbitda`, which are complete under `W11-EL` — are untouched.
  `EM-006-production-growth` **stays in force** for `productionGrowth`; it is re-pointed away from, not deleted.
- **Any other sector.** Materials, Utilities, Capital Markets, Telecom, Consumer, Insurance, Auto — none.
  In particular `sector.consumer::fcfYield` (input `032`) is governed by the *same* `PA-PH-A-03` ruling but is
  **not** in this grant; it stays `CONFLICT`.
- **`MM-008` / the Materials registry regeneration.** Out of scope; see `W11-EK` §4.1a.
- **`PA-W11-SCORE-05`, `PA-PH-A-06`, `PA-W11-SCORE-06`** — unchanged and not superseded.
- **`CERTIFIED_ENGINES*`, the registry, `PA-B4-QUAL-01`, `CURRENT_DATASET_SCHEMA`, or any pin.**
- **Certification, registration, routing, live qualification or release of `sector.energy`.**
- **A change to the `allowClosingBalanceRatioDerivations` default.** `FCF_YIELD_MCAP_PCT` carries
  `policyGate: 'NONE'`, so this row does **not** touch that gate at all.
- **Any new derivation.** `FCF_YIELD_MCAP_PCT` already exists (`mapping.ts:211`).

## 3. Files this grant authorises

| File | Change |
| :--- | :--- |
| `src/sector-engines/energy/energy-calibration-3.0.0.json` | **modified** — add the `EM-FCF-YIELD` family of §1.1 |
| `src/sector-engines/energy/calibration/EnergyCalibrationV3.ts` | **modified** — require the family; refuse collapse onto `EM-006` |
| `src/sector-engines/energy/scoring/EnergyScoreEngineV3.ts` | **modified** — route `fcfYield` → `EM-FCF-YIELD` |
| `src/investment/qualification/mapping.ts` | one row `CONFLICT → DERIVED`, `source: none(...)` → `derived(...)` |
| `tests/investment/g3-energy-fcfyield.test.ts` | **new** — targeted suite (§5) |
| `scripts/lib/w11dcEvidence.ts` (`PIN_ROLES`) | additive — A13 manifest **Rev 8** (**no new path**: one role string changes) |
| `docs/integration/artifacts/w11-en-2026-12-08/` | **new** — Rev 8 manifest |
| generated evidence | `W10-ISSUER-TO-ENGINE-MAPPING`, W10 reconciliation doc + CSV, gate spec |
| tracker | new §16.491 entry |

`energy-calibration-1.0.0.json` and `-2.0.0.json` and every `*V1*`/`*V2*` engine file are **read-only**.

## 4. Refusal and no-fallback behaviour (unchanged, not weakened)

- `FCF_YIELD_MCAP_PCT` requires `OPERATING_CASH_FLOW`, `CAPITAL_EXPENDITURE`, `SHARES_OUTSTANDING`.
- Closing `SHARES_OUTSTANDING` only — **never `DILUTED_SHARES`**.
- `CAPITAL_EXPENDITURE` is subtracted and must be non-negative; the sign discipline is not inverted.
- A negative numerator is **preserved** into the `<0` band, never floored at zero, never absolute-valued.
- Absent observation is `MISSING`, never zero; `NIL_BY_DISCLOSURE` is not a value.
- R-6 `INR` price and corporate-action alignment guards apply.
- **No production-growth fallback.** The `EM-006` wiring at `EnergyScoreEngineV3:139` is removed from the path,
  not shadowed.

## 5. Targeted tests (minimum)

1. **Boundary values** — every value in the §1.1 table, including `6.00 → 75` and `6.01 → 90`.
2. **Direction** — `EM-FCF-YIELD` ascending; a richer yield scores higher.
3. **Loader** — refuses when the family is absent; refuses if it collapses onto `EM-006`.
4. **Routing** — an `fcfYield` value never reaches `EM-006-production-growth`; `productionGrowth` still does.
5. **Refusals** — absent / non-finite / null; negative FCF preserved.
6. **Mapping** — `DERIVED` on `FCF_YIELD_MCAP_PCT`, and **not `MAPPED`**; `sector.consumer::fcfYield` still
   `CONFLICT`.
7. **No-fallback** — an absent `fcfYield` never produces a score.
8. **Isolation** — the eight prior families byte-identical; `roce`/`evEbitda` unchanged; other sectors unchanged.
9. **Governance** — `PENDING_VERIFICATION`, uncertified, non-routable, `policyGate: NONE`.

## 6. Required checks before commit

`w10-reconciliation` PASS · `w11-dc` 91 · `w11-dd` · `w11-de` 104 · `g3-energy-fcfyield` (new) ·
`g3-energy-roce-evebitda` 40/40 · `g3-materials-mm004-mm008` 32/32 · `g3-utilities-peratio` 53/53 ·
`g3-capital-markets-cm001` 22/22 · `w10IssuerEngineMapping` 16/16 · four `tests/regression/energy-*` suites ·
A13 guard · `tsc --noEmit` (only the known `W11-ED` `TS2552`).

## 7. Manifest and tracker

A13 `PIN_ROLES` — the three energy v3 paths are **already pinned** by Rev 7; only the `role` string and the file
contents change. The manifest therefore moves to **Revision 8** with **21 entries unchanged**, regenerated
through `scripts/w11-em-evidence.ts` + `stableStringify` (**never hand-edited**) in a **new** directory
`w11-en-2026-12-08/` so **Rev 7 stays frozen**. `PA-W11-VER-01` is reissued on the new basis.
Outcome remains **`NOT PASSED — GATE NOT ENTERED`**.

Tracker `§16.491`; GRA `64/37/15 → 65/37/14`; `G-3` `6 of 12 → 7 of 12`.

## 8. Projected consequence

One row `R → G`. Authorised **`101 → 102`**, blocked **`15 → 14`**, registry `116` unchanged. `sector.energy`
becomes **structurally clean** — `fcfYield` was its last blocked REQUIRED row, so
`enginesWithNoStructuralBlocker` rises **5 → 6**, for the first time since this queue was quantified.
**No engine becomes certifiable, qualified or routable** — the v3 generation ships `PENDING_VERIFICATION`,
`liveQualificationAllowed: false`, `certified: false`, and `PA-B4-QUAL-01` Option Q-1 stays `NOT PASSED`.
