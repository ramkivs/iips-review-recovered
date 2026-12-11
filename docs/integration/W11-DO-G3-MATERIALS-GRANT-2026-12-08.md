# W11-DO — `G-3.Materials` Implementation Authority Grant

**Grant ID:** `PHASEA-IMPL-G3-MATERIALS-V3`
**Authority Action ID:** `IRR-W11-G3-MATERIALS-2026-12-08`
**Deciding Authority:** Ramki — sole owner, sole user, Principal / Program Authority
**Date (UTC):** 2026-12-08
**Baseline:** `cd53099` · branch `arena/04f25b84-iips-review-recovered` · PR #699 OPEN, unmerged
**Governing authorisation:** the user's explicit instruction of 2026-12-08, read together with
`W11-DN` §7 (*"Recommended next action"*) and `PA-PH-A-06` (the approved policy this grant implements).

---

## 1. What is granted

`G-3.Materials` is granted for **exactly two mapping rows**:

| input | engine | field | approved bound metric | approved band ladder |
| :--- | :--- | :--- | :--- | :--- |
| `060` | `sector.materials` | `MM-004` (ROCE) | `ROCE_CLOSING_PCT` | `<8 → 40` · `8–14 → 60` · `14–20 → 75` · `≥20 → 90` |
| `062` | `sector.materials` | `MM-008` (Valuation) | `EV_TO_TRAILING_EBITDA_X` | per subsegment — see §3 |

Both ladders are transcribed verbatim from `W10-PHASEA-QGAP2-QGAP3-PA-DECISION-PACKET-2026-12-04.md`
lines 107 and 109. **No numeric value in this grant was inferred, interpolated, defaulted or back-filled.**

> **Governance attribution corrected 2026-12-08 (`PA-W11-SCORE-06`, `W11-EK`).** As first written this
> paragraph described lines 107–109 as "the approved policy table" and attributed the numbers to
> `PA-PH-A-06 §12.1`. Both were wrong: those lines sit in **§2, the *"Recommended Per-Input Treatment"*
> table**, and `PA-PH-A-06 §12.1` approves the **metric bindings**, not the band values — `§12.1(5)`
> expressly forbids inferring them. The correct position is:
>
> - **`MM-004` boundaries** (`<8 / 8–14 / 14–20 / ≥20 %`) are **approved** in the operative ruling
>   `PA-PH-A-06 §12.1(2)`; its **scores** are ratified by `PA-W11-SCORE-01`. That attribution was always sound.
> - **`MM-008` subsegment ladders** were **recommended** at §2 lines 107–109 and were **approved by the PA's
>   explicit instruction of 2026-12-08** to implement `G-3.Materials` covering `MM-004` and `MM-008`. They are
>   ratified by **`PA-W11-SCORE-06`**. They were **not** approved by `PA-PH-A-06`, and no record may say so.
>
> **No calibration value, score, engine behaviour or test changed.** The tranche is not reopened.

## 2. What is explicitly NOT granted

This grant is narrow. It does **not** authorise:

- any other sector — Energy `roce`/`evEbitda`, Utilities `peRatio`, Insurance `IM-007`,
  Capital-Markets `CM-001`, Telecom `TL-002`/`TL-006`, or the two consumer rows all remain untouched;
- any other Materials row — `MM-002` (`APPROVE WITH RESTRICTIONS`, Batch 3), `MM-007`
  (`REJECT CURRENT METRIC`, Batch 6), and `MM-005`/`MM-006` (already `DERIVED`/`MAPPED`) are unchanged;
- any change to `CERTIFIED_ENGINES*`, the registry, `PA-B4-QUAL-01`, `CURRENT_DATASET_SCHEMA`, or any pin;
- certification, registration, routing, live qualification or release of `sector.materials`;
- a change to the `allowClosingBalanceRatioDerivations` **default**. `PA-PH-A-06 §12.1(3)` requires a
  *policy acknowledgment* of the closing-balance denominator, **not** a flag flip. The global default
  stays `false` (`qualification/types.ts:321`); the derivation's `CLOSING_BALANCE_DENOMINATOR` gate is
  honoured as-is, exactly as the Energy `roce` precedent already does.

The **3 APPROVE and 6 REJECT partitions of the 21 RED inputs are preserved unchanged**, as are all ten
other `HOLD` rows.

## 3. The approved MM-008 subsegment ladders

Transcribed from `PA-PH-A-06 §12.1(1)` (*"dedicated `v3.0.0` calibration bands appropriate to the
`steel/aluminium`, `cement`, and `diversified` materials subsegments"*) as enumerated in the approved
policy table:

| subsegment | bands (descending score) |
| :--- | :--- |
| `steel` | `<5 → 90` · `5–7.5 → 75` · `7.5–10 → 55` · `≥10 → 35` |
| `aluminium` | `<5 → 90` · `5–7.5 → 75` · `7.5–10 → 55` · `≥10 → 35` |
| `cement` | `<8 → 90` · `8–12 → 75` · `12–16 → 55` · `≥16 → 35` |
| `diversified` | `<5 → 90` · `5–8 → 75` · `8–11 → 55` · `≥11 → 35` |

`steel` and `aluminium` share one ladder, as the approved text groups them ("`steel` & `aluminium`").
They are declared separately in the calibration so a future divergence is a visible edit rather than a
silent inheritance.

## 4. Why the grant is sufficient (and `PA-PH-A-06` alone was not)

`PA-PH-A-06 §12.2` is explicit: it is *"a **policy approval only**. **Implementation authority remains
ZERO.**"* This grant supplies the missing half — the authority to write the files — for one sector and two
rows. The policy supplies the *values*; the grant supplies the *permission*. Neither substitutes for the
other, which is why the rows sat in the queue for four days after the policy was approved.

## 5. Files this grant authorises

| file | change |
| :--- | :--- |
| `src/investment/qualification/mapping.ts` | `MM-004`, `MM-008` rows: `UNMAPPED` → `DERIVED` |
| `src/sector-engines/materials/materials-metals-calibration-3.0.0.json` | **new** — v3.0.0 calibration |
| `src/sector-engines/materials/calibration/MaterialsCalibrationV3.ts` | **new** — typed loader |
| `src/sector-engines/materials/scoring/MaterialsScoreEngineV3.ts` | **new** — v3.0.0 engine |
| `tests/investment/g3-materials-mm004-mm008.test.ts` | **new** — targeted tests |
| `docs/integration/W10-ISSUER-TO-ENGINE-MAPPING-2026-11-12.md` | regenerated from the registry |
| `docs/integration/artifacts/w10-reconciliation-2026-12-04/field-reconciliation.csv` | the two rows |
| `docs/integration/W10-REQUIRED-INPUT-RECONCILIATION-GREEN-AMBER-RED-2026-12-04.md` | regenerated counts |

Nothing else. `v1.0.0` and `v2.0.0` Materials artifacts are **not modified** — the v3.0.0 generation is
additive, following the pattern the consumer, healthcare and hospitality v3.0.0 engines already set.

## 6. Effect on the published tallies

Two rows move `R → G`. Required inputs stay `116`. Authorised rises `95 → 97`; blocked falls `21 → 19`
(`9 UNMAPPED + 10 CONFLICT`). GRA becomes **`58 / 37 / 21` → `60 / 37 / 19`**.

The `G-3` completion count moves **0 of 12 → 2 of 12**.

## 7. Boundaries preserved

No certification · no registration · no routing · no live qualification · no release · `PA-B4-QUAL-01`
still `NOT PASSED` · `CERTIFIED_ENGINES_V3` unchanged at 3 `PENDING_VERIFICATION` · `70/70` Stage-2 pins ·
`CURRENT_DATASET_SCHEMA` still `V5` · IPD untouched · no real-issuer observation claimed.
