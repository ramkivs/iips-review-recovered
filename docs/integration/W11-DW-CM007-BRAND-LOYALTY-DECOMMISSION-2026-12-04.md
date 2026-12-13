# `PA-W11-DW-01` — `CM-007-brand-loyalty` decommissioned from Consumer `v3.0.0`

**Work item:** `W11-DW`
**Date:** 2026-12-04
**Instrument:** `PA-W11-DW-01`
**Ratifier:** Principal / Program Authority (Ramki)
**Scope:** Consumer `v3.0.0` only. `v1.0.0` is frozen and untouched.

---

## 1. The decision

`CM-007-brand-loyalty` is **removed from the Consumer `v3.0.0` scoring path** and from the `bandScores`
calibration it was banded through. It is **decommissioned, not bounded**.

## 2. Why the metric could not stay

The metric is not unimportant. It is **unsourceable in a governed, comparable form**, and the repository
had already been told so twice:

| Finding | Where it is recorded |
| :--- | :--- |
| Registry: `UNMAPPED`, `REQUIREMENT = REQUIRED`, colour `R`, no reproducible authorised source | `mapping.ts`, field-reconciliation CSV row 57 |
| No Companies Act, Ind AS or SEBI LODR disclosure carries a brand-loyalty measure | `CR-3`; no governed source exists in the executing registry |
| Syndicated survey houses (Kantar / NielsenIQ / Euromonitor) are barred | `CR-3` |
| PA 030 refused the metric as it stood and forbade procuring proprietary consumer research | PA decision record `030`; docket `W11-P1-030` |

That left exactly two states and no third:

1. **Supply a value.** It can only come from an ungoverned source. `CR-3` and PA 030 bar that. The gate
   accepts `BOUNDED` only where a *supplied* and an *absent* path are both proven on real data — and the
   supplied path is the one that is barred. A bound on a path that may never lawfully be taken is not a
   bound.
2. **Omit the value.** The family stays unpopulated, so Consumer can never exceed **7 of 8** band families
   and the `E-06` floor of 8 was **unreachable by any lawful route**.

The second state is the one that matters: it made a *structural* impossibility look like an *evidence*
shortfall. Consumer has no real observations today; when it acquires them, a lawful 8/8 was still not
reachable. That is a defect in the specification, not a gap in the data.

## 3. Why decommissioning is the smallest defensible resolution

Removing a metric is a larger act than bounding one, so it needs a reason that bounding cannot supply.
Here it is precise:

- **A bound measures a limitation that remains.** Bounding `brandLoyalty` at 5.2 points would have recorded
  "this ungoverned input can move the composite by at most 5.2" — while the input stayed a **required**
  scored field. Certification would then have rested on a metric the programme had already refused to source.
- **The gate's own threshold is "provably out of the scored path".** `CM-R3` accepted `CLOSED` for exactly
  that condition, and `CM-R1` (`fcfYield`) was closed on exactly that basis under `PA-W11-DK-01` D-3:
  remove the binding, keep the absence visible, record a **structural zero**. `CM-R3` is the same shape and
  is closed the same way.
- **The alternative was worse.** Keeping the family and lowering nothing would have left a floor that cannot
  be met, which is indistinguishable from an engine that cannot be verified.

## 4. What changed

| Surface | Before | After |
| :--- | :--- | :--- |
| `ConsumerScoreEngineV3.ts` band call | `band('CM-007-brand-loyalty', value('brandLoyalty'))` | **removed** |
| `consumer-calibration-3.0.0.json` `bandScores` | 8 families | **7** |
| `quality` pillar | `sPp 0.4`, `sBl 0.3`, `sMr 0.3` | **`sPp 0.4`, `sMr 0.3`** |
| `CONSUMER_FAMILIES` (evidence matrix) | 8 rows | **7 rows** |
| `minimumBandFamiliesExercised` (`sector.consumer`) | **8** | **7** |
| Band-family definition text | consumer 8, total 20 | consumer **7**, total **19** |
| `CM-R3` | `OPEN`, `BOUNDED` proposed 5.2, unsigned | **`CLOSED`**, `bound: 0`, signed |
| Live acceptance basis | `rev6` | **`rev7`** |
| Live pin manifest | Revision 11 | **Revision 12** |
| Live validation evidence | `rev6` | **`rev7`** |
| Gate specification digest | `1c4d3be5…` | **`68ea41ff…`** |
| Revision-2 waiver digest | `f3e9c9cc…` | **`f413f992…`** (re-bound to the new parent) |
| E-06 `datasetDigest` | `9c8d3610…` | **`a5c222f6…`** (same 12 sealed observations) |

## 5. The quality-pillar weights, computed from the actual formula

`renorm` in `ConsumerScoreEngineV3.ts` is:

```ts
function renorm(...items: readonly Pair[]): number | null {
  const available = items.filter((item): item is readonly [number, number] => item !== null);
  if (available.length === 0) return null;
  const weight = available.reduce((sum, [, w]) => sum + w, 0);
  return available.reduce((sum, [score, w]) => sum + score * w, 0) / weight;
}
```

It divides by the sum of the weights **present**, so the lawful `v3.0.0` behaviour for any input set that
omitted `brandLoyalty` was already `(0.4·sPp + 0.3·sMr) / 0.7`. After removal the pillar is exactly that
expression with nothing conditional about it:

| Input | Authored weight | Effective weight |
| :--- | ---: | ---: |
| `CM-006-pricing-power` (`priceContribution`) | 0.4 | **4/7 ≈ 0.571429** |
| `CM-008-margin-resilience` (`marginResilience`) | 0.3 | **3/7 ≈ 0.428571** |
| `CM-007-brand-loyalty` (`brandLoyalty`) | ~~0.3~~ | **0** — decommissioned |

The authored `0.4` / `0.3` are left in place rather than rescaled, because `renorm` already normalises and
because rescaling would restate the provenance as `0.5714` and hide where the numbers came from.

**Measured neutrality.** On the staples/branded reference input:

```
composite WITH brandLoyalty supplied : 76.7
composite WITHOUT brandLoyalty       : 76.7
quality pillar (both)                : 75 / 75
notApplicable                        : ["capital-efficiency"]
```

Supplying `brandLoyalty` no longer changes any output. That is the test of a decommissioning that removes a
*requirement* rather than a *calculation*: no lawful input set moved.

## 6. The floor amendment, and why it is not the waiver

`e06Shortfalls` rejects `families < floor` **before** it can reject `families > declared`. A declared count
and its floor are one fact stated twice, so removing a family while leaving the floor at 8 would have made a
lawful seven fail as a **shortfall**, not as an over-claim. The two moved together.

This is a **real floor amendment**, not a waiver:

- The Revision-2 waiver carries `scope.engineId: 'sector.hospitality'` and `scope.waivedBandFamily:
  'HM-008-gop'`.
- Its `prohibited` list includes *"Applying the waiver to any other band family, engine or sector."*
- It is not used, extended or reinterpreted here.

## 7. Revision-policy disclosure

The gate document's revision policy says a floor or residual-treatment change requires **Revision 2**. This
amendment changes both, and is issued at **Revision 1**.

That follows the mechanism this gate has actually used for every prior in-place amendment: `W11-DM` changed
entry criteria, roles and the `E-07` treatment, and `W11-EV` narrowed the hashing scope and entered `E-06`
— both at Revision 1, each with a written amendment section. The Revision-2 apparatus is the hospitality
waiver and cannot carry a Consumer floor. Nothing revised silently: the predecessor digest stays archived and
reproduces byte for byte, every changed value is tabulated in the gate amendment, the `entryCriteria` change
is pinned to `E-02` alone, and the `observationRules` change is pinned to the single band-family sentence.
**If the Gate Owner prefers a numbered gate revision, this record is the one to convert.**

## 8. What was deliberately not touched

- **`v1.0.0` is frozen.** Its six-family calibration, `ConsumerScoreEngine` (which still scores
  `brandLoyalty` at weight 0.3) and the `mapping.ts` declaration describing it are unchanged. Decommissioning
  a metric from `v3.0.0` does not rewrite the frozen basis of a certified `v1.0.0` engine, and the field-level
  mapping registry is scoped to those certified engines. See §10 for the residual tension this leaves.
- **The 116-`REQUIRED` registry.** Decommissioning a *scored metric* in `v3.0.0` does not delete a *declared
  input* from the certified `v1.0.0` matrix. GRA stays `116 REQUIRED · 104 authorised · 12 blocked` and
  `G 67 / A 37 / R 12`. `w10-reconciliation-check` passes unchanged.
- **Other residuals.** `CM-R1` and `CM-R2` stay `CLOSED` exactly as `W11-DK-01` left them. `HM-R2`, `HC-R1`
  and `HC-R2` stay `OPEN` with computed proposals. `CM-R4` stays closed under `W11-DD` and is not reused.
- **Other engines.** Hospitality remains `ENTERED` 8/8. Healthcare is untouched.
- **No acceptance criterion was weakened.** Every re-pinned assertion is an exact-posture assertion; the
  count-style assertions were replaced by deeper ones, not looser ones (§9).

## 9. Test and assertion changes — all stricter, none deleted

| Test | Before | After |
| :--- | :--- | :--- |
| `w11-de-check` dispositions | "exactly two signed" | "exactly **three** signed"; plus a new check that the decommissioned residual carries a structural-zero bound |
| `w11-de-check` proposals | "the **four** BOUNDED proposals" | "the **three** BOUNDED proposals" (`CM-R3` is no longer a proposal) |
| `w11-de-verification-gate` state posture | signed `[CM-R1, CM-R2]`, 4 unsigned | signed `[CM-R1, CM-R2, CM-R3]`, 3 unsigned, `CM-R3.bound === 0` |
| `w11-de-verification-gate` archived-floor invariants | "no floor may be relaxed" | one **named** authorised amendment (`sector.consumer` 8→7); every other floor still asserted byte-equal, and the moved set must be exactly `['sector.consumer']` |
| `w11-de-verification-gate` archived-spec invariants | `basis`/`entryCriteria`/`observationRules` asserted unchanged | `basis` assertion replaced by naming the new generations; `entryCriteria` must differ **only** at `E-02`; `observationRules` must differ **only** at the band-family sentence |
| `g3-consumer-peratio` EU-15 | "exactly eight families" | "exactly seven families **and** `CM-007-brand-loyalty` absent" — a re-tuned replacement table would now fail |
| `np12-n4` A13 pins | two approved blobs | re-pinned to the reviewed bytes |
| `w11-dc-v3-engine-acceptance` live pointers | rev6 / Revision 11 | rev7 / Revision 12; the supersession assertion now derives the predecessor revision instead of hardcoding 10 |

## 10. Remaining Consumer gaps and the one residual tension

1. **Evidence, not structure.** Consumer now blocks `E-06` **alone** — `0 of 12` real issuer observations, 0
   fiscal years. No authorisation creates an observation. This is unchanged by the decision and is the
   binding constraint.
2. **`mapping.ts` still declares `brandLoyalty` as `REQUIRED`/`UNMAPPED`.** This is deliberate and is the one
   residual tension. The mapping registry is scoped to the **certified `v1.x`** engine set, and `v1.0.0`'s
   `ConsumerScoreEngine` still scores the field at weight 0.3. Marking it `DECOMMISSIONED` there would assert
   something false about a live certified engine, and `DECOMMISSIONED` is not a member of either the
   `MappingStatus` or `FieldRequirement` union. The decommissioning is therefore recorded where it is true —
   engine, calibration, family matrix, pin manifest, residual register and gate treatment — and the mapping row
   is escalated to PA rather than silently rewritten. If PA wants the row retired, the lawful route is a
   version-scoped mapping status, which is a schema change and a separate decision.
3. **`CM-R1`/`CM-R2`** remain closed on their `W11-DK-01` terms and are unaffected.

## 11. Verification performed

| Check | Result |
| :--- | :--- |
| `tsc --noEmit` | **clean** |
| `npm test` | **961 / 961**, 0 fail |
| `npm run test:iid` | **2499 / 2499**, 0 fail |
| `w11-de-check` | **PASS** 106 checks |
| `w11-dc-check` | **PASS** 96 checks |
| `w11-dd-check` | **PASS** 179 checks |
| `w10-reconciliation-check` | **PASS** |
| `np12-n4-screen-producer` (A13 protected surface) | **51 / 51** |
| Gate / waiver / dataset reproduce from own bytes | **MATCH** `68ea41ff…` / `f413f992…` / `a5c222f6…` |

**Not claimed.** No engine is certified, verified, registered, qualified, routable or released.
`gateOutcome` is `IN PROGRESS` only because hospitality is entered; Consumer and Healthcare remain
`NOT ENTERED`. Every exit criterion remains `NOT ADJUDICATED`. The 12 sealed hospitality observations were
re-frozen against the same seals and the same `sha256` values — the dataset digest moved because its
`basis` block cites the waiver and gate digests, not because any observation changed.
