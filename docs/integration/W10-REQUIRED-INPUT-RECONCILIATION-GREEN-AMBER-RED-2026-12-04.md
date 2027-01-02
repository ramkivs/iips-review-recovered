# W10 — Required Engine Inputs: Field-by-Field Reconciliation (GREEN / AMBER / RED)

**115 REQUIRED inputs at the 2026-12-05 decision record; 116 in the registry from `G-2c` (materials archetype row) until PA 049 Option A's usageGrowth contract flip on 2026-12-22 returned it to 115; the Batch-6 cut-over of 2026-12-24 moved five removal-dispositioned rows to `DECLARED_UNUSED` and the register now stands at 110. The field-by-field table below covers all 110.**

**Status: RECONCILIATION, RE-BASELINED AT `W11-DB` (2026-12-04). The eight Batch 5 rows this document published as RED are now implemented, so their colour moved RED → AMBER in place; nothing else moved.**

Re-baselined at branch `arena/04f25b84-iips-review-recovered` after the `W11-DB` implementation commit (tracker §16.443). The colour scale and its meaning are unchanged: AMBER now also covers rows whose behaviour is carried by an uncertified `v3.0.0` engine, which is exactly why they are not GREEN.

**`W11-DC` (tracker §16.444) added acceptance evidence for the three `v3.0.0` engines and moved no row.** The eight AMBER rows stay AMBER: evidence that an engine scores correctly is not a certificate, and `CR-7` still separates implementation from qualification. See `W11-DC-ENGINE-CERTIFICATION-READINESS-2026-12-04.md` for what each engine still needs.

**`W11-DO` (tracker §16.469, 2026-12-08) moved `MM-004` and `MM-008` from RED to GREEN.** The `G-3.Materials`
grant authorised exactly those two rows; they are now `DERIVED` against the `v3.0.0` materials engine and carry
32 targeted tests. **Live GRA: `60 / 37 / 19`.** The `58 / 37 / 21` figures recorded in this document's own
history (the `W11-DB` re-baseline, the progression table and §3.x) are the state at those dates and are preserved
as written — they are not restated here, because a reconciliation that silently rewrote its own history would be
worth less than one that shows how it moved. The per-input table below and the summary table carry the live
colours; `w10-reconciliation-check` validates them against the registry.

**`W11-DS` (tracker §16.473, 2026-12-08) moved `CM-001` from RED to GREEN.** `PA-W11-SCORE-02` approved the
`INR_CRORE` AUM ladder; `CM-001` is now `MAPPED` against `CapitalMarketsScoreEngineV3` and carries 22 targeted
tests. **Live GRA: `61 / 37 / 18`.** The `58 / 37 / 21` and `60 / 37 / 19` figures elsewhere in this document are
the state at their dates and are preserved as written.

**Materials Phase 1a (2026-12-22) moved `MM-003`, `MM-005`, `MM-006` and `subsegment` from AMBER to GREEN.** The
sector suite `tests/regression/materials-acceptance.test.ts` removes the only reason those four rows carried.
`MM-001` (`APPROVE IN PRINCIPLE`) and `archetype` (consumer not accepted) stay AMBER, `MM-002` and `MM-007` stay
RED, and no mapping, engine or calibration changed. **Live GRA: `75 / 29 / 11`.** Earlier figures in this document
are the state at their dates and are preserved as written.

**Auto Wave 1 (2026-12-23) moved `AU-003`, `AU-004`, `AU-005`, `AU-006` and `AU-008` from AMBER to GREEN.** The
sector suite `tests/regression/auto-acceptance.test.ts` removes the only reason four of them carried;
`PA-W11-SCORE-09` (D11) makes the `AU-006` approval final. `AU-001` stays AMBER until it is proved on a real
issuer. `AU-002` and `AU-007` stay RED because `v1.0.0` is unchanged: they are resolved only in the unverified
`v3.0.0` engine. **Live GRA: `80 / 24 / 11`.**

**PA 032 / `PA-PH-A-03` §9.1 (owner decision 2026-12-24) moved consumer `fcfYield` from RED to AMBER.** The row is
now `DERIVED` on the common `FCF_YIELD_MCAP_PCT` derivation; `v3.0.0` scores it through its own `CM-010-fcf-yield`
family (>6 → 90, 3–6 → 75, 0–3 → 60, <0 → 40), superseding the W11-DL D-3 removal, while `v1.0.0` keeps its
mis-anchored `CM-002-revenue-growth` read until certification. `brandLoyalty` stays RED (PA 030), so Consumer is
still not clean. **Live GRA: `80 / 26 / 9`.**

**Batch-6 cut-over and the telecom acceptance suite (2026-12-24) — the register moves to `110`.** Five rows whose
`laterVersions` rulings already said DECOMMISSIONED / REMOVE were moved `REQUIRED → DECLARED_UNUSED` in the
executing registry: `TL-007` (PA-PH-A-17 Option A), `AU-007` (PA-PH-A-18), `MM-007` (PA-PH-A-19 Option B),
`brandLoyalty` (PA 030 Option A) and `demandQualityMix` (PA 016 Option A). They leave the required register and
the blocked set — **`9 → 4` (`0 UNMAPPED + 4 CONFLICT`: `TL-002`, `TL-005`, `AU-002`, `MM-002`)** — while the
certified v1 engines keep their frozen reads behind the disposition (`inputs.ts` strips the field before
dispatch). In the same act `tests/regression/telecom-acceptance.test.ts` (26 tests, built from
`W10-TELECOM-ACCEPTANCE-SUITE-GAP-NOTE-2026-12-24.md` §3) gave `sector.telecom` its sector acceptance suite,
discharging §0's "no sector-specific acceptance suite" AMBER clause for `TL-001`, `TL-003`, `TL-004`, `TL-006`
and `TL-008` — the materials (2026-12-22) and auto (2026-12-23) precedent applies and all five move
**AMBER → GREEN**. **Live GRA: `85 / 21 / 4` of `110`.** Consumer and Hospitality are now structurally clean.

**PA-B4-QUAL-01 promotion (2026-12-24) — the register stays `110`, the blocked set falls to `1`.** The three
Batch 4 rows whose corrections were approved but unimplemented — `TL-005` (PA 051 / `PA-B4-CAL-051`), `AU-002`
(PA 055 / `PA-B4-CAL-055` Option 5-A) and `MM-002` (PA 059 / `PA-B4-CAL-059` + `PA-B4-NA-10`) — moved out of
active CONFLICT in the executing registry: `TL-005` → `DERIVED` on `GROSS_DEBT_TO_EBITDA_X`, `AU-002` → `MAPPED`
on `AU_CAPACITY_UTILISATION`, `MM-002` → `MAPPED` on the subsegment's own V5 kt metric. The certified v1 engines
keep their frozen bands byte-identical (the corrected ladders are version-keyed in `laterVersions`), and the v2
registry entries for `sector.telecom`, `sector.auto` and `sector.materials` were certified with
`liveQualificationAllowed: true` in the same act. The blocked set — **`4 → 1` (`0 UNMAPPED + 1 CONFLICT`:
`TL-002` only)** — and the structurally clean engines — **`10 → 12`** (auto and materials join). **Live GRA:
`88 / 21 / 1` of `110`.** Telecom, Auto and Materials are RED-free.

**EV-1 TL-002 admission (2026-12-24) — the register stays `110`, the blocked set falls to `0`.** The
nine-observation EV-1 issuer corpus (Bharti Airtel, Reliance Jio, Vodafone Idea; FY2023-24 through FY2025-26)
was extracted from the evidence-branch filings, spot-checked by the owner and admitted 9/9
(`ev1-telecom-package-check --mode=filled` PASS; manifest gate `ADMITTED`, `ev1Admitted: true`).
`TL-002` moved `CONFLICT → MAPPED` on `metric('TL_SUBSCRIBERS')` — the A-12 subscriber-scale hold is closed,
with the certified v1/v2 frozen bands byte-identical and the v3.0.0 millions ladder still version-keyed. The
blocked set — **`1 → 0` (`0 UNMAPPED + 0 CONFLICT`)** — and the structurally clean engines — **`12 → 13`**
(telecom joins). **Live GRA: `89 / 21 / 0` of `110`.** Every engine is now structurally clean.

**Operator ruling `rdIntensity` OPTIONAL (2026-12-31) — the register falls `110 → 109`, blocked stays `0`.** Technology `rdIntensity` moved `REQUIRED → OPTIONAL` (PA 049 Option A shape): the recognised-expense term is filed at CONSOLIDATED scope (AR 2025-26 Note 2.4.2, printed p.337: ₹1,832 cr FY26), but no governed CONSOLIDATED nil exists for `RD_DEVELOPMENT_CAPITALISED` — the 2.4.2 rollforward covers acquired intangibles only, and the cash-flow statement combines PPE and intangibles in one line — and a cross-scope standalone-nil acceptance (L-035 `acceptedBy`) was declined rather than invented. The input is still evaluated and published when both PA 047 terms are filed; it no longer blocks qualification. **Live GRA: `93 / 16 / 0` of `109`.**


**Lean v3.0.0 certification (2026-12-24) — the register stays `110`; five scoring AMBERs move `AMBER → GREEN`.**
The owner act promoted `sector.hospitality`, `sector.healthcare` and `sector.consumer` in `CERTIFIED_ENGINES_V3`
(`liveQualificationAllowed` + `routingEligible` → `true`; `verificationStatus` stays `VERIFIED`; flags only) and
confirmed the five rows' parameters as-is with no band or rule edit: `HM-011` (`Q7`: 15 / 25 / 35 → 40 / 60 / 75 /
90), `HM-012` (`Q2`/`Q3`: 6 / 10 / 15 → 40 / 60 / 75 / 90), the `HC-007` DSO bands (<30 / <40 / <50 / ≥50 → 90 /
75 / 60 / 35), the `HC-012` subsector / `NOT_APPLICABLE` rules, and `CM-010-fcf-yield` (>6 / 3–6 / 0–3 / <0 →
90 / 75 / 60 / 40). No manifest-rev25-pinned engine or calibration file, no acceptance evidence rev17, no gate
rev21 and no v1.0.0 byte moved; VR seal `a0afa3a1…` unchanged (**CONSISTENT**). The AMBERs that stay in those
engines are approval-not-final (`qualityFlag`, `businessModel`) or missing-proof (`priceContribution`,
`marginResilience`). **Live GRA: `94 / 16 / 0` of `110`.**

Reconciled at branch `arena/04f25b84-iips-review-recovered`, head **`2b94fcbe`** (the EV-1 collection package). The head the request names, `b4031d72`, is that commit's parent; nothing in this reconciliation depends on the difference between them. PR **#699** is **OPEN** and **unmerged**.

---

## 0. What a colour means, and what it does not

The programme distinguishes four different things, and the colours below keep them apart:

| Layer | Question | Where it is answered |
| :--- | :--- | :--- |
| **Approved** | Did the Principal Authority decide the input's methodology, source and treatment? | `W10-62-INPUT-PA-DECISION-RECORD-2026-12-05.md` (PA `001`–`062`), Phase A rulings `PA-PH-A-00..21`, Batch 4 Parts A/B |
| **Implemented** | Does the executing registry carry a reproducible source, derivation or selector for the input? | `qualification/mapping.ts` row + `resolve.ts` / `operatingMetrics.ts` / `fundamentals/types.ts` |
| **Tested** | Does a passing suite assert that behaviour? | `tests/investment/w10*`, `w11*`, `tests/regression/<sector>-acceptance` |
| **Accepted result** | Has an admitted real issuer produced a resolved value that qualified? | **Nowhere yet.** `operatingMetricRecords: 0`; no real issuer qualifies; W11 executes one engine on synthetic fixtures |

**Therefore: GREEN does not mean qualified.** GREEN means the input is closed at the contract/registry layer — authorised, implemented, tested, no open blocker on that row. Not one input has an accepted real-issuer result. The colour scale is a *readiness* scale, not a performance statement.

| Colour | Definition |
| :--- | :--- |
| **GREEN** | Authorised (final `APPROVE` or the certified v1.0.0 mapping), implemented with a reproducible source, and covered by a passing sector/contract suite. No open blocker on the row. |
| **AMBER** | Implemented, but not fully closed: the approval is `IN PRINCIPLE` / `WITH RESTRICTIONS`, or the row's consumer is not yet accepted, or the engine has no sector-specific acceptance suite. |
| **RED** | No reproducible authorised source in the executing registry (`UNMAPPED` / `CONFLICT`). The row cannot resolve at all, whether or not a policy decision exists. |

---

## 1. Summary

| Colour | Count | Share |
| :--- | ---: | ---: |
| 🟢 GREEN | **93** | 85% |
| 🟡 AMBER | **16** | 15% |
| 🔴 RED | **0** | 0% |
| **Total** | **109** | 100% |

**Blocked inputs:** 0 — matching the registry (`0 UNMAPPED + 0 CONFLICT`) and the regenerated W10 matrix. *(EV-1 TL-002 admission on 2026-12-24 promoted the last blocked row, `TL-002` (A-12 subscriber scale), from CONFLICT to MAPPED after the nine-observation issuer corpus was admitted 9/9, so it left the required-blocked set and this count.)* *(PA-B4-QUAL-01 on 2026-12-24 promoted `TL-005` to DERIVED and `AU-002` / `MM-002` to MAPPED, so they left the required-blocked set and this count.)* *(The Batch-6 cut-over on 2026-12-24 moved `TL-007`, `AU-007`, `MM-007`, `brandLoyalty` and `demandQualityMix` to `DECLARED_UNUSED`, so they left both the required-blocked set and this count; the telecom acceptance suite of the same date moved the five telecom AMBER rows to GREEN.)* *(PA 032 / `PA-PH-A-03` §9.1, owner decision 2026-12-24, moved consumer `fcfYield` from CONFLICT to DERIVED on `FCF_YIELD_MCAP_PCT`, so it left the required-blocked set and this count.)* *(Telecom v3.0.0 local build on 2026-12-23 moved `TL-006` from UNMAPPED to DERIVED on `TELECOM_FCF_YIELD_MCAP_PCT`, so it left both the required-blocked set and this count.)* *(PA 049 Option A's contract flip on 2026-12-22 moved `usageGrowth` to OPTIONAL, so it left both the required set and this count.)* *(Operator ruling 2026-12-31 moved technology `rdIntensity` REQUIRED -> OPTIONAL (PA 049 Option A shape; no governed CONSOLIDATED nil for `RD_DEVELOPMENT_CAPITALISED`), so it left the required set: 110 -> 109; blocked stays 0.)* *(`W11-DO` / `G-3.Materials` moved `MM-004` and `MM-008` from RED to GREEN on 2026-12-08; the `58 / 37 / 21` figures below are the `W11-DB` state of record and are preserved as history — see §3.4.)* The eight rows `W11-DB` closed are listed in §1.2 and §3.2; the arithmetic of the move is `58 + 37 + 21 = 116`.

### 1.1 RED inputs (blocked — cannot resolve)

| Engine | RED input IDs |
| :--- | :--- |

No REQUIRED row is blocked. PA-B4-QUAL-01 (2026-12-24) promoted `TL-005`, `AU-002` and `MM-002` out of this table; the EV-1 TL-002 admission of the same date then promoted `TL-002` (A-12 subscriber scale) to MAPPED once the nine-observation issuer corpus was admitted 9/9 (see §3.3).

### 1.2 AMBER inputs (implemented, not fully closed)

| Engine | AMBER input IDs |
| :--- | :--- |
| Capital Markets (`IES-008`) | `CM-005` |
| Healthcare (`IES-009`) | `qualityFlag` |
| Hospitality (`IES-010`) | `businessModel` |
| Consumer (`IES-013`) | `priceContribution`, `marginResilience` |
| Energy (`IES-011`) | `productionGrowth`, `transitionMix` |
| Utilities (`IES-012`) | `saidi` |
| Industrials (`IES-014`) | `archetype`, `evEbitda`, `roce`, `aftermarketShare` |
| Technology (`IES-015`) | `evRevenue` |
| Auto (`IES-017`) | `AU-001` |
| Materials (`IES-020`) | `MM-001`, `archetype` |

### 1.3 GREEN inputs (closed at the contract layer)

| Engine | GREEN input IDs |
| :--- | :--- |
| Banking (`IES-006`) | `BM-001`, `BM-002`, `BM-003`, `BM-004`, `BM-005`, `BM-006`, `BM-014`, `BM-015` |
| Insurance (`IES-007`) | `IM-001`, `IM-002`, `IM-003`, `IM-004`, `IM-005`, `IM-007` |
| Capital Markets (`IES-008`) | `CM-001`, `CM-002`, `CM-004`, `CM-006` |
| Healthcare (`IES-009`) | `HC-001`, `HC-004`, `HC-007`, `HC-012` |
| Hospitality (`IES-010`) | `occupancy`, `revpar`, `revparGrowth`, `gopMargin`, `feeMix`, `debtEbitda`, `ebitdaMargin`, `roic` |
| Energy (`IES-011`) | `segment`, `liftingCost`, `reserveReplacement`, `ebitdaMargin`, `debtEbitda`, `roce`, `evEbitda`, `fcfYield` |
| Utilities (`IES-012`) | `segment`, `rateBaseGrowth`, `ffoDebt`, `omEfficiency`, `ebitdaMargin`, `debtEbitda`, `peRatio` |
| Consumer (`IES-013`) | `segment`, `revenueGrowth`, `ebitdaMargin`, `debtEbitda`, `peRatio`, `roic`, `fcfYield` |
| Industrials (`IES-014`) | `subsegment`, `ebitdaMargin`, `revenueGrowth`, `debtEbitda`, `backlog`, `bookToBill`, `fcfYield`, `orderGrowth`, `operatingMargin`, `projectRiskExposure` |
| Technology (`IES-015`) | `subsegment`, `archetype`, `ebitdaMargin`, `revenueGrowth`, `debtEbitda`, `fcfYield`, `recurringRevenuePct`, `nrr`, `customerConcentration`, `capexIntensity`, `grossMargin` |
| Telecom (`IES-016`) | `TL-001`, `TL-002`, `TL-003`, `TL-004`, `TL-005`, `TL-006`, `TL-008` |
| Auto (`IES-017`) | `AU-002`, `AU-003`, `AU-004`, `AU-005`, `AU-006`, `AU-008` |
| Materials (`IES-020`) | `MM-002`, `MM-003`, `MM-004`, `MM-005`, `MM-006`, `MM-008`, `subsegment` |

---

## 2. Sector-wise totals

| Engine | IES | Required | 🟢 | 🟡 | 🔴 | Structural blockers |
| :--- | :--- | ---: | ---: | ---: | ---: | ---: |
| `sector.banking` | `IES-006` | 8 | 8 | 0 | 0 | 0 |
| `sector.insurance` | `IES-007` | 6 | 6 | 0 | 0 | 0 |
| `sector.capital-markets` | `IES-008` | 5 | 4 | 1 | 0 | 0 |
| `sector.healthcare` | `IES-009` | 5 | 4 | 1 | 0 | 0 |
| `sector.hospitality` | `IES-010` | 9 | 8 | 1 | 0 | 0 |
| `sector.energy` | `IES-011` | 10 | 8 | 2 | 0 | 0 |
| `sector.utilities` | `IES-012` | 8 | 7 | 1 | 0 | 0 |
| `sector.consumer` | `IES-013` | 9 | 7 | 2 | 0 | 0 |
| `sector.industrials` | `IES-014` | 14 | 10 | 4 | 0 | 0 |
| `sector.technology` | `IES-015` | 12 | 11 | 1 | 0 | 0 |
| `sector.telecom` | `IES-016` | 7 | 7 | 0 | 0 | 0 |
| `sector.auto` | `IES-017` | 7 | 6 | 1 | 0 | 0 |
| `sector.materials` | `IES-020` | 9 | 7 | 2 | 0 | 0 |
| **Total** | | **109** | **93** | **16** | **0** | **0** |

Thirteen engines have no structural blocker: **`sector.banking`** (8/8), **`sector.insurance`** (6/6), **`sector.capital-markets`** (5/5), **`sector.utilities`** (8/8), **`sector.energy`** (10/10), **`sector.healthcare`** (5/5, after `HC-007`/`HC-012`), **`sector.industrials`** (14/14), **`sector.technology`** (12/12, after the PA 049 usageGrowth flip and the 2026-12-31 `rdIntensity` OPTIONAL ruling), **`sector.consumer`** (9/9, after the Batch-6 `brandLoyalty` removal), **`sector.hospitality`** (9/9, after the Batch-6 `demandQualityMix` removal), **`sector.auto`** (7/7, after the PA-B4-QUAL-01 `AU-002` promotion), **`sector.materials`** (9/9, after the PA-B4-QUAL-01 `MM-002` promotion) and **`sector.telecom`** (7/7, after the EV-1 `TL-002` admission). Banking, insurance and telecom are all GREEN; the others are GREEN or AMBER.

---

## 3. How 115 becomes 116, how 62 blocked becomes 21, and how PA 049 returned the registry to 115

### 3.1 The count moved by one, and the reason is on record

The 2026-12-05 decision record counts **115** REQUIRED inputs. The registry at head counts **116**. The difference is one row, and it is not drift:

| Movement | Row | Authority | Commit |
| :--- | :--- | :--- | :--- |
| `CONDITIONAL` / `UNMAPPED` → **`REQUIRED` / `MAPPED`** | `sector.materials::archetype` | `PA-PH-A-20(a)`: "mark `sector.materials::archetype` `REQUIRED` in `v2.0.0`/`v3.0.0` `mapping.ts`" | `b4031d72` (`G-2c`) |

So the request's figure of **115** is the 2026-12-05 baseline; **116** is today's registry. Every row of the 115 is covered below, plus this one, which is reported separately rather than folded in silently.

### 3.2 Closure accounting

| Stage | Commit / record | Required | Authorised | Blocked |
| :--- | :--- | ---: | ---: | ---: |
| PA decision record, 2026-12-05 | `W10-62-INPUT-PA-DECISION-RECORD-2026-12-05.md` | 115 | 53 | 62 |
| + **Batch 1A** (PA 005, 038) | tracker §16.499 | 115 | 55 | 60 |
| + **Batch 1B** (PA 037, `ROCE_CLOSING_PCT`) | tracker §16.500 | 115 | 56 | 59 |
| + **Batch 2** (9 `APPROVE`: 001, 002, 007, 012, 013, 015, 019, 024, 048) | tracker §16.501 | 115 | 65 | 50 |
| + **Batch 3** (16 items; 059 held at `CONFLICT`) | tracker §16.502 | 115 | 80 | 35 |
| + **Phase A `G-1`/`G-2b`** (ffoDebt, orderGrowth, projectRiskExposure) | `24b41547` | 115 | 83 | 32 |
| + **`G-2a`** band-free trio (fcfYield ×2, omEfficiency) | `3d0131e2` | 115 | 86 | 29 |
| + **`G-2c`** materials archetype (new REQUIRED row) | `b4031d72` | **116** | **87** | **29** |
| + **`W11-DB`** Batch 5 implementation (8 rows) | tracker §16.443 | **116** | **95** | **21** |
| + **`W11-DC`** acceptance evidence (0 rows move) | tracker §16.444 | **116** | **95** | **21** |
| + **`W11-DO`** `G-3.Materials` (`MM-004`, `MM-008` → `DERIVED`) | tracker §16.469 | **116** | **97** | **19** |
| + **`W11-DS`** `CM-001` → `MAPPED CM_AUM` | tracker §16.473 | **116** | **98** | **18** |
| + **`W11-ED`** utilities `peRatio` → `DERIVED` | tracker §16.481 | **116** | **99** | **17** |
| + **`W11-EL`** energy `roce`, `evEbitda` → `DERIVED` | tracker §16.489 | **116** | **101** | **15** |
| + **`W11-EN`** energy `fcfYield` → `DERIVED` | tracker §16.491 | **116** | **102** | **14** |
| + **`W11-EQ`** insurance `IM-007` → `MAPPED` | tracker §16.494 | **116** | **103** | **13** |
| + **`W11-EU`** consumer `peRatio` → `DERIVED` | tracker §16.497 | **116** | **104** | **12** |
| − **PA 049 Option A** technology `usageGrowth` REQUIRED → OPTIONAL (contract flip) | `W10-62-INPUT-PA-DECISION-ADDENDUM-PA049-USAGEGROWTH-2026-12-21.md` | **115** | **104** | **11** |
| + **Telecom v3.0.0** `TL-006` → `DERIVED` (local build 2026-12-23) | Telecom v3.0.0 local build record (header note) | **115** | **105** | **10** |
| + **PA 032** consumer `fcfYield` → `DERIVED` (owner decision 2026-12-24) | this reconciliation (header note) | **115** | **106** | **9** |
| − **Batch-6 cut-over** `TL-007`, `AU-007`, `MM-007`, `brandLoyalty`, `demandQualityMix` REQUIRED → `DECLARED_UNUSED` (2026-12-24) | this reconciliation (header note) | **110** | **106** | **4** |
| + **PA-B4-QUAL-01** `TL-005` → `DERIVED`, `AU-002` / `MM-002` → `MAPPED` (2026-12-24) | this reconciliation (header note) | **110** | **109** | **1** |

### 3.3 What the blocked rows were waiting on

| Blocker | Rows | Inputs |
| :--- | ---: | :--- |
| **Method approved in Phase A, implementation not granted** (`G-3` territory) | 0 | — |
| **Total** | **0** | |

PA-B4-QUAL-01 (2026-12-24) released the three rows this table previously also listed — `TL-005` (051), `AU-002` (055) and `MM-002` (059) — by promoting their staged Batch 4 corrections into the executing registry. The EV-1 TL-002 admission (2026-12-24) then released the last row: the nine-observation issuer corpus was spot-checked and admitted 9/9, `TL-002` moved CONFLICT → MAPPED, and the blocked set reached zero.

The Batch 5 `HOLD` bucket is empty: `W11-DB` implemented all eight rows. The nine rows released since the
`W11-DB` baseline were exactly the `G-3` tranches: `MM-004` and `MM-008` (`W11-DO`), `CM-001` (`W11-DS`),
utilities `peRatio` (`W11-ED`), energy `roce` and `evEbitda` (`W11-EL`), energy `fcfYield` (`W11-EN`),
`IM-007` (`W11-EQ`) and consumer `peRatio` (`W11-EU`).

**Correction recorded 2026-12-12.** This table previously totalled **21** and partitioned `12 + 3 + 6`, and
its closing sentence claimed *"No blocked row is blocked for want of a method."* Both were stale: the nine
rows listed above had since been released, and **six of the twelve remaining rows are Batch 6 `REJECT`s —
exactly the methodology question the sentence denied.** The partition above is the corrected one, and the
sentence that contradicted its own table has been removed rather than restated.

**Correction recorded 2026-12-04 (`W11-DA-B5`).** As first published this table said `9` / `11` and put consumer `roic` under `PA-PH-A-06` while leaving `MM-004` and `MM-008` in the no-method group. `PA-PH-A-06 §12.1(4)` states its own scope: *"this ruling addresses the four Batch 5 `HOLD` inputs — `020`, `023`, `060`, `062`"*, so `060`/`062` are approved-and-unimplemented, and consumer `roic` (`034`) is outside it. The partition above is the corrected one; the colour counts (`58/29/29`) are unaffected.

---

## 4. Field-by-field reconciliation

Legend — **Orig → Now**: mapping status at the 2026-12-05 baseline → at head. **C**: 🟢 GREEN / 🟡 AMBER / 🔴 RED. Test abbreviations: `w10map` = `tests/investment/w10IssuerEngineMapping.test.ts`; `w10qual` = `tests/investment/w10IssuerEngineQualification.test.ts`; `w11exec` = `tests/investment/w11IssuerEngineExecution.test.ts`; `<sector>-acceptance` = `tests/regression/<sector>-acceptance.test.ts`; `batch4-v2-na-guard` = `tests/integration/batch4-v2-engines-and-na-guard.test.ts` (pinned `51b43eca…`); `phase-a-band-free` = `tests/investment/phase-a-band-free-mappings.test.ts`; `phase-a-materials-archetype` = `tests/investment/phase-a-materials-archetype.test.ts`.

### 4.1 `sector.banking` — Banking (`IES-006`): 8 required · 🟢 8 · 🟡 0 · 🔴 0

| # | Input | Field | Orig → Now | Authority | Implementation | Evidence | Acceptance | C | Reason | Remaining action |
| ---: | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :---: | :--- | :--- |
| 1 | `BM-001` | Return on assets | DERIVED → DERIVED | Certified v1.0.0 mapping (W10, 2026-11-12) | `mapping.ts:672` · `DERIVATIONS:NET_PROFIT_TO_ASSETS_PCT` (L82) · `resolve.ts` | w10map · w10qual · w11exec · banking-acceptance | authorized · implemented · tested | 🟢 G | Authorised, implemented and covered by a passing sector suite; the row itself has no open blocker. | None at the contract layer; awaits an admitted issuer dataset. |
| 2 | `BM-002` | Return on equity | DERIVED → DERIVED | Certified v1.0.0 mapping (W10, 2026-11-12) | `mapping.ts:690` · `DERIVATIONS:NET_PROFIT_TO_EQUITY_PCT` (L92) · `resolve.ts` | w10map · w10qual · w11exec · banking-acceptance | authorized · implemented · tested | 🟢 G | Authorised, implemented and covered by a passing sector suite; the row itself has no open blocker. | None at the contract layer; awaits an admitted issuer dataset. |
| 3 | `BM-003` | Net interest margin | MAPPED → MAPPED | Certified v1.0.0 mapping (W10, 2026-11-12) | `mapping.ts:708` · `operatingMetrics.ts:BM_NIM` · `resolve.ts` | w10map · w10qual · w11exec · banking-acceptance | authorized · implemented · tested | 🟢 G | Authorised, implemented and covered by a passing sector suite; the row itself has no open blocker. | None at the contract layer; awaits an admitted issuer dataset. |
| 4 | `BM-004` | CASA ratio | MAPPED → MAPPED | Certified v1.0.0 mapping (W10, 2026-11-12) | `mapping.ts:723` · `operatingMetrics.ts:BM_CASA` · `resolve.ts` | w10map · w10qual · w11exec · banking-acceptance | authorized · implemented · tested | 🟢 G | Authorised, implemented and covered by a passing sector suite; the row itself has no open blocker. | None at the contract layer; awaits an admitted issuer dataset. |
| 5 | `BM-005` | Gross NPA ratio | MAPPED → MAPPED | Certified v1.0.0 mapping (W10, 2026-11-12) | `mapping.ts:738` · `operatingMetrics.ts:BM_GNPA` · `resolve.ts` | w10map · w10qual · w11exec · banking-acceptance | authorized · implemented · tested | 🟢 G | Authorised, implemented and covered by a passing sector suite; the row itself has no open blocker. | None at the contract layer; awaits an admitted issuer dataset. |
| 6 | `BM-006` | Net NPA ratio | MAPPED → MAPPED | Certified v1.0.0 mapping (W10, 2026-11-12) | `mapping.ts:754` · `operatingMetrics.ts:BM_NNPA` · `resolve.ts` | w10map · w10qual · w11exec · banking-acceptance | authorized · implemented · tested | 🟢 G | Authorised, implemented and covered by a passing sector suite; the row itself has no open blocker. | None at the contract layer; awaits an admitted issuer dataset. |
| 7 | `BM-014` | CET-1 ratio | MAPPED → MAPPED | Certified v1.0.0 mapping (W10, 2026-11-12) | `mapping.ts:769` · `operatingMetrics.ts:BM_CET1` · `resolve.ts` | w10map · w10qual · w11exec · banking-acceptance | authorized · implemented · tested | 🟢 G | Authorised, implemented and covered by a passing sector suite; the row itself has no open blocker. | None at the contract layer; awaits an admitted issuer dataset. |
| 8 | `BM-015` | Capital adequacy ratio | MAPPED → MAPPED | Certified v1.0.0 mapping (W10, 2026-11-12) | `mapping.ts:784` · `operatingMetrics.ts:BM_CAR` · `resolve.ts` | w10map · w10qual · w11exec · banking-acceptance | authorized · implemented · tested | 🟢 G | Authorised, implemented and covered by a passing sector suite; the row itself has no open blocker. | None at the contract layer; awaits an admitted issuer dataset. |

### 4.2 `sector.insurance` — Insurance (`IES-007`): 6 required · 🟢 6 · 🟡 0 · 🔴 0

| # | Input | Field | Orig → Now | Authority | Implementation | Evidence | Acceptance | C | Reason | Remaining action |
| ---: | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :---: | :--- | :--- |
| 9 | `IM-001` | Combined ratio | MAPPED → MAPPED | Certified v1.0.0 mapping (W10, 2026-11-12) | `mapping.ts:2098` · `operatingMetrics.ts:IM_COMBINED_RATIO` · `resolve.ts` | w10map · w10qual · w11exec · insurance-acceptance | authorized · implemented · tested | 🟢 G | Authorised, implemented and covered by a passing sector suite; the row itself has no open blocker. | None at the contract layer; awaits an admitted issuer dataset. |
| 10 | `IM-002` | Solvency ratio | MAPPED → MAPPED | Certified v1.0.0 mapping (W10, 2026-11-12) | `mapping.ts:2113` · `operatingMetrics.ts:IM_SOLVENCY` · `resolve.ts` | w10map · w10qual · w11exec · insurance-acceptance | authorized · implemented · tested | 🟢 G | Authorised, implemented and covered by a passing sector suite; the row itself has no open blocker. | None at the contract layer; awaits an admitted issuer dataset. |
| 11 | `IM-003` | Annualised premium equivalent | UNMAPPED → MAPPED | PA 001 `APPROVE`; Batch 2 | `mapping.ts:2128` · `operatingMetrics.ts:IM_APE` · `resolve.ts` | w10map · w10qual · w11exec · insurance-acceptance | authorized · implemented · tested | 🟢 G | Authorised, implemented and covered by a passing sector suite; the row itself has no open blocker. | None at the contract layer; awaits an admitted issuer dataset. |
| 12 | `IM-004` | Value of new business | CONFLICT → MAPPED | PA 002 `APPROVE`; Batch 2 | `mapping.ts:2156` · `operatingMetrics.ts:IM_VNB` · `resolve.ts` | w10map · w10qual · w11exec · insurance-acceptance | authorized · implemented · tested | 🟢 G | Authorised, implemented and covered by a passing sector suite; the row itself has no open blocker. | None at the contract layer; awaits an admitted issuer dataset. |
| 13 | `IM-005` | Persistency | MAPPED → MAPPED | Certified v1.0.0 mapping (W10, 2026-11-12) | `mapping.ts:2184` · `operatingMetrics.ts:IM_PERSISTENCY` · `resolve.ts` | w10map · w10qual · w11exec · insurance-acceptance | authorized · implemented · tested | 🟢 G | Authorised, implemented and covered by a passing sector suite; the row itself has no open blocker. | None at the contract layer; awaits an admitted issuer dataset. |
| 14 | `IM-007` | Expense ratio | UNMAPPED → MAPPED | G-3.Insurance `PHASEA-IMPL-G3-INSURANCE-IM007-V3` (bands enumerated by `PA-W11-SCORE-07`) | `mapping.ts:2260` · `operatingMetrics.ts:IM_EXPENSE_RATIO_PCT` · `InsuranceScoreEngineV3` + `insurance-calibration-3.0.0.json` | w10map · w10qual · w11exec · insurance-acceptance · g3-insurance-im007 | authorized · implemented · tested | 🟢 G | Authorised, implemented and covered by a passing targeted suite; the row itself has no open blocker. | None at the contract layer. Engine is `PENDING_VERIFICATION` and uncertified; awaits an admitted issuer dataset. |

### 4.3 `sector.capital-markets` — Capital Markets (`IES-008`): 5 required · 🟢 4 · 🟡 1 · 🔴 0

| # | Input | Field | Orig → Now | Authority | Implementation | Evidence | Acceptance | C | Reason | Remaining action |
| ---: | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :---: | :--- | :--- |
| 15 | `CM-001` | Assets under management | CONFLICT → MAPPED | `W11-DS` / `PA-W11-SCORE-02` (2026-12-08) implementing `PA-PH-A-08` for input 004 | `mapping.ts` `CM-001` → `MAPPED CM_AUM`; `CapitalMarketsScoreEngineV3` band `CM-001` | g3-capital-markets-cm001 (22 tests, pinned) | implemented · v3.0.0 calibration · PENDING_VERIFICATION | 🟢 G | Approved INR-crore level ladder `<50,000:40 / 50,000–2,00,000:60 / 2,00,000–5,00,000:75 / ≥5,00,000:90` on FY-end Q4 `QAAuM`; non-AMC `NOT_APPLICABLE` renormalises `franchise = 100% CM-006`. | None at the contract layer. Engine not routable; `EV-3` sealed corpus (5 boundary-adjacent issuers, 3 years) still outstanding. |
| 16 | `CM-002` | AUM growth | UNMAPPED → DERIVED | PA 005 `APPROVE`; Batch 1A | `mapping.ts:821` · `DERIVATIONS:CM_AUM_GROWTH_YOY_PCT` (L122) · `resolve.ts` | w10map · w10qual · w11exec · capital-markets-acceptance | authorized · implemented · tested | 🟢 G | Authorised, implemented and covered by a passing sector suite; the row itself has no open blocker. | None at the contract layer; awaits an admitted issuer dataset. |
| 17 | `CM-004` | Cost-to-income | MAPPED → MAPPED | Certified v1.0.0 mapping (W10, 2026-11-12) | `mapping.ts:872` · `operatingMetrics.ts:CM_COST_TO_INCOME` · `resolve.ts` | w10map · w10qual · w11exec · capital-markets-acceptance | authorized · implemented · tested | 🟢 G | Authorised, implemented and covered by a passing sector suite; the row itself has no open blocker. | None at the contract layer; awaits an admitted issuer dataset. |
| 18 | `CM-005` | Recurring revenue share | UNMAPPED → MAPPED | PA 006 `APPROVE IN PRINCIPLE`; Batch 3 | `mapping.ts:887` · `operatingMetrics.ts:CM_RECURRING_REVENUE_PCT` · `resolve.ts` | w10map · w10qual · w11exec · capital-markets-acceptance | conditional approval · implemented · tested | 🟡 A | APPROVE IN PRINCIPLE — implementation complete, approval not final (or restriction unproven). | Conditions discharged in the batch implementation; final approval not restated — no code change required. |
| 19 | `CM-006` | Market share | UNMAPPED → MAPPED | PA 007 `APPROVE`; Batch 2 | `mapping.ts:905` · `operatingMetrics.ts:CM_MARKET_SHARE` · `resolve.ts` | w10map · w10qual · w11exec · capital-markets-acceptance | authorized · implemented · tested | 🟢 G | Authorised, implemented and covered by a passing sector suite; the row itself has no open blocker. | None at the contract layer; awaits an admitted issuer dataset. |

### 4.4 `sector.healthcare` — Healthcare (`IES-009`): 5 required · 🟢 4 · 🟡 1 · 🔴 0

| # | Input | Field | Orig → Now | Authority | Implementation | Evidence | Acceptance | C | Reason | Remaining action |
| ---: | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :---: | :--- | :--- |
| 20 | `HC-001` | Bed occupancy | MAPPED → MAPPED | Certified v1.0.0 mapping (W10, 2026-11-12) | `mapping.ts:1401` · `operatingMetrics.ts:HC_OCCUPANCY` · `resolve.ts` | w10map · w10qual · w11exec · healthcare-acceptance | authorized · implemented · tested | 🟢 G | Authorised, implemented and covered by a passing sector suite; the row itself has no open blocker. | None at the contract layer; awaits an admitted issuer dataset. |
| 21 | `HC-004` | EBITDA margin | DERIVED → DERIVED | Certified v1.0.0 mapping (W10, 2026-11-12) | `mapping.ts:1444` · `DERIVATIONS:EBITDA_MARGIN_PCT` (L52) · `resolve.ts` | w10map · w10qual · w11exec · healthcare-acceptance | authorized · implemented · tested | 🟢 G | Authorised, implemented and covered by a passing sector suite; the row itself has no open blocker. | None at the contract layer; awaits an admitted issuer dataset. |
| 22 | `HC-007` | Working capital / receivables (payer-mix proxy) | CONFLICT → DERIVED | `W11-DB` (PA 008; owner approval 2026-12-04) | `mapping.ts:1525` · `DERIVATIONS:RECEIVABLE_DAYS` (L286) · `resolve.ts` · `HealthcareScoreEngineV3.ts` | w10map · w11db · healthcare-acceptance | decided · implemented · tested · certified (v3.0.0) | 🟢 G | Certified: lean v3.0.0 certification (2026-12-24) promoted sector.healthcare (liveQualificationAllowed/routingEligible true); DSO bands confirmed as-is (<30 / <40 / <50 / ≥50 days → 90 / 75 / 60 / 35) with no band edit. The one-directional read (no HC-012 substitution) is the certified generation; v1.0.0 keeps its byte-frozen double read for 1.0.0 callers. | None — certified as-is (flags only; no manifest-rev25-pinned file, acceptance evidence rev17 or gate rev21 moved). |
| 23 | `HC-012` | Recurring revenue share | UNMAPPED → MAPPED | `W11-DB` (PA 009; owner approval 2026-12-04) | `mapping.ts:1596` · `operatingMetrics.ts:HC_RECURRING_REVENUE_PCT` (V6) · subsector applicability · `HealthcareScoreEngineV3.ts` | w10map · w11db · healthcare-acceptance | decided · implemented · tested · certified (v3.0.0) | 🟢 G | Certified: lean v3.0.0 certification (2026-12-24) promoted sector.healthcare; subsector vocabulary and NOT_APPLICABLE renormalisation rules confirmed as-is (pharma family applicable, acute-care hospitals NA; PA 009 / CR-3) with no rule edit. The closed-rule renormalisation is the certified generation; v1.0.0 keeps its byte-frozen HC-007 substitution for 1.0.0 callers. | None — certified as-is (flags only; no manifest-rev25-pinned file, acceptance evidence rev17 or gate rev21 moved). |
| 24 | `qualityFlag` | Clinical quality flag | UNMAPPED → MAPPED | PA 010 `APPROVE IN PRINCIPLE`; Batch 3 | `mapping.ts:1576` · `fundamentals/types.ts` (clinicalQuality) | w10map · w10qual · w11exec · healthcare-acceptance | conditional approval · implemented · tested | 🟡 A | APPROVE IN PRINCIPLE — implementation complete, approval not final (or restriction unproven). | Conditions discharged in the batch implementation; final approval not restated — no code change required. |

### 4.5 `sector.hospitality` — Hospitality (`IES-010`): 9 required · 🟢 8 · 🟡 1 · 🔴 0

| # | Input | Field | Orig → Now | Authority | Implementation | Evidence | Acceptance | C | Reason | Remaining action |
| ---: | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :---: | :--- | :--- |
| 25 | `businessModel` | Hospitality business model | UNMAPPED → MAPPED | PA 011 `APPROVE IN PRINCIPLE`; Batch 3 | `mapping.ts:1605` · `fundamentals/types.ts` (businessModel) | w10map · w10qual · w11exec · hospitality-acceptance | conditional approval · implemented · tested | 🟡 A | APPROVE IN PRINCIPLE — implementation complete, approval not final (or restriction unproven). | Conditions discharged in the batch implementation; final approval not restated — no code change required. |
| 26 | `occupancy` | Occupancy | MAPPED → MAPPED | Certified v1.0.0 mapping (W10, 2026-11-12) | `mapping.ts:1623` · `operatingMetrics.ts:HM_OCCUPANCY` · `resolve.ts` | w10map · w10qual · w11exec · hospitality-acceptance | authorized · implemented · tested | 🟢 G | Authorised, implemented and covered by a passing sector suite; the row itself has no open blocker. | None at the contract layer; awaits an admitted issuer dataset. |
| 27 | `revpar` | RevPAR | MAPPED → MAPPED | Certified v1.0.0 mapping (W10, 2026-11-12) | `mapping.ts:1654` · `operatingMetrics.ts:HM_REVPAR` · `resolve.ts` | w10map · w10qual · w11exec · hospitality-acceptance | authorized · implemented · tested | 🟢 G | Authorised, implemented and covered by a passing sector suite; the row itself has no open blocker. | None at the contract layer; awaits an admitted issuer dataset. |
| 28 | `revparGrowth` | RevPAR growth | UNMAPPED → MAPPED | PA 012 `APPROVE`; Batch 2 | `mapping.ts:1669` · `operatingMetrics.ts:HM_LFL_REVPAR_GROWTH_PCT` · `resolve.ts` | w10map · w10qual · w11exec · hospitality-acceptance | authorized · implemented · tested | 🟢 G | Authorised, implemented and covered by a passing sector suite; the row itself has no open blocker. | None at the contract layer; awaits an admitted issuer dataset. |
| 29 | `gopMargin` | GOP margin | UNMAPPED → MAPPED | PA 013 `APPROVE`; Batch 2 | `mapping.ts:1687` · `operatingMetrics.ts:HM_GOP_MARGIN_PCT` · `resolve.ts` | w10map · w10qual · w11exec · hospitality-acceptance | authorized · implemented · tested | 🟢 G | Authorised, implemented and covered by a passing sector suite; the row itself has no open blocker. | None at the contract layer; awaits an admitted issuer dataset. |
| 30 | `ebitdaMargin` | EBITDA margin | CONFLICT → DERIVED | `W11-DB` (PA 014; owner approval 2026-12-04) | `mapping.ts:1747` · `DERIVATIONS:EBITDA_MARGIN_PCT` (L52) · `HospitalityScoreEngineV3.ts` · `hospitality-calibration-3.0.0.json` (`HM-011`) | w10map · w11db · hospitality-acceptance | decided · implemented · tested · certified (v3.0.0) | 🟢 G | Certified: lean v3.0.0 certification (2026-12-24) promoted sector.hospitality; HM-011 thresholds confirmed as-is (Q7: 15 / 25 / 35 % → 40 / 60 / 75 / 90) with no band edit. The undoubled read is the certified generation; v1.0.0 keeps its byte-frozen × 2 behaviour for 1.0.0 callers. | None — certified as-is (flags only; no manifest-rev25-pinned file, acceptance evidence rev17 or gate rev21 moved). |
| 31 | `feeMix` | Fee-income mix | UNMAPPED → DERIVED | PA 015 `APPROVE`; Batch 2 | `mapping.ts:1721` · `DERIVATIONS:FEE_MIX_PCT` (L160) · `resolve.ts` | w10map · w10qual · w11exec · hospitality-acceptance | authorized · implemented · tested | 🟢 G | Authorised, implemented and covered by a passing sector suite; the row itself has no open blocker. | None at the contract layer; awaits an admitted issuer dataset. |
| 32 | `debtEbitda` | Debt / EBITDA | DERIVED → DERIVED | Certified v1.0.0 mapping (W10, 2026-11-12) | `mapping.ts:1758` · `DERIVATIONS:GROSS_DEBT_TO_EBITDA_X` (L72) · `resolve.ts` | w10map · w10qual · w11exec · hospitality-acceptance | authorized · implemented · tested | 🟢 G | Authorised, implemented and covered by a passing sector suite; the row itself has no open blocker. | None at the contract layer; awaits an admitted issuer dataset. |
| 33 | `roic` | Return on invested capital | CONFLICT → DERIVED | `W11-DB` (PA 017; owner approval 2026-12-04) | `mapping.ts:1815` · `DERIVATIONS:ROIC_PCT` (L298) · `resolve.ts` · `HospitalityScoreEngineV3.ts` (`HM-012`) | w10map · w11db · hospitality-acceptance | decided · implemented · tested · certified (v3.0.0) | 🟢 G | Certified: lean v3.0.0 certification (2026-12-24) promoted sector.hospitality; HM-012 thresholds confirmed as-is (Q2 / Q3: 6 / 10 / 15 % → 40 / 60 / 75 / 90) with no band edit. The corrected band family is the certified generation; v1.0.0 keeps its byte-frozen × 2 / RevPAR-growth read for 1.0.0 callers. | None — certified as-is (flags only; no manifest-rev25-pinned file, acceptance evidence rev17 or gate rev21 moved). |

### 4.6 `sector.energy` — Energy (`IES-011`): 10 required · 🟢 8 · 🟡 2 · 🔴 0

| # | Input | Field | Orig → Now | Authority | Implementation | Evidence | Acceptance | C | Reason | Remaining action |
| ---: | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :---: | :--- | :--- |
| 34 | `segment` | Energy segment | MAPPED → MAPPED | Certified v1.0.0 mapping (W10, 2026-11-12) | `mapping.ts:1187` · `fundamentals/types.ts` (subsector) | w10map · w10qual · w11exec · energy-acceptance | authorized · implemented · tested | 🟢 G | Authorised, implemented and covered by a passing sector suite; the row itself has no open blocker. | None at the contract layer; awaits an admitted issuer dataset. |
| 35 | `productionGrowth` | Production growth | UNMAPPED → MAPPED | PA 018 `APPROVE IN PRINCIPLE`; Batch 3 | `mapping.ts:1219` · `operatingMetrics.ts:EM_PRODUCTION_GROWTH_PCT` · `resolve.ts` | w10map · w10qual · w11exec · energy-acceptance | conditional approval · implemented · tested | 🟡 A | APPROVE IN PRINCIPLE — implementation complete, approval not final (or restriction unproven). | Conditions discharged in the batch implementation; final approval not restated — no code change required. |
| 36 | `liftingCost` | Lifting cost | CONFLICT → MAPPED | PA 019 `APPROVE`; Batch 2 | `mapping.ts:1237` · `operatingMetrics.ts:EM_LIFTING_COST_USD_BOE` · `resolve.ts` | w10map · w10qual · w11exec · energy-acceptance | authorized · implemented · tested | 🟢 G | Authorised, implemented and covered by a passing sector suite; the row itself has no open blocker. | None at the contract layer; awaits an admitted issuer dataset. |
| 37 | `reserveReplacement` | Reserve replacement ratio | MAPPED → MAPPED | Certified v1.0.0 mapping (W10, 2026-11-12) | `mapping.ts:1265` · `operatingMetrics.ts:EM_RESERVE_REPLACEMENT` · `resolve.ts` | w10map · w10qual · w11exec · energy-acceptance | authorized · implemented · tested | 🟢 G | Authorised, implemented and covered by a passing sector suite; the row itself has no open blocker. | None at the contract layer; awaits an admitted issuer dataset. |
| 38 | `ebitdaMargin` | EBITDA margin | DERIVED → DERIVED | Certified v1.0.0 mapping (W10, 2026-11-12) | `mapping.ts:1280` · `DERIVATIONS:EBITDA_MARGIN_PCT` (L52) · `resolve.ts` | w10map · w10qual · w11exec · energy-acceptance | authorized · implemented · tested | 🟢 G | Authorised, implemented and covered by a passing sector suite; the row itself has no open blocker. | None at the contract layer; awaits an admitted issuer dataset. |
| 39 | `debtEbitda` | Debt / EBITDA | DERIVED → DERIVED | Certified v1.0.0 mapping (W10, 2026-11-12) | `mapping.ts:1309` · `DERIVATIONS:GROSS_DEBT_TO_EBITDA_X` (L72) · `resolve.ts` | w10map · w10qual · w11exec · energy-acceptance | authorized · implemented · tested | 🟢 G | Authorised, implemented and covered by a passing sector suite; the row itself has no open blocker. | None at the contract layer; awaits an admitted issuer dataset. |
| 40 | `roce` | Return on capital employed | CONFLICT → DERIVED | G-3.Energy `PHASEA-IMPL-G3-ENERGY-V3`; bindings `PA-PH-A-06` §12.1(1), scores `PA-W11-SCORE-05` | `mapping.ts` `DERIVATIONS:ROCE_CLOSING_PCT` · `EnergyScoreEngineV3` · `energy-calibration-3.0.0.json` | w10map · w10qual · w11exec · energy-acceptance · g3-energy-roce-evebitda | authorized · implemented · tested | 🟢 G | Authorised, implemented and covered by a passing sector suite; the row itself has no open blocker. | None at the contract layer; the v3 engine is `PENDING_VERIFICATION` and uncertified. `allowClosingBalanceRatioDerivations` stays false, so this row refuses until that policy is enabled. |
| 41 | `transitionMix` | Energy-transition mix | UNMAPPED → MAPPED | PA 021 `APPROVE IN PRINCIPLE`; Batch 3 | `mapping.ts:1341` · `operatingMetrics.ts:EM_TRANSITION_MIX_PCT` · `resolve.ts` | w10map · w10qual · w11exec · energy-acceptance | conditional approval · implemented · tested | 🟡 A | APPROVE IN PRINCIPLE — implementation complete, approval not final (or restriction unproven). | Conditions discharged in the batch implementation; final approval not restated — no code change required. |
| 42 | `fcfYield` | Free-cash-flow yield | CONFLICT → DERIVED | G-3.Energy `PHASEA-IMPL-G3-ENERGY-FCFYIELD-V3`; derivation + band values `PA-PH-A-03` §9.1(1)–(7) | `mapping.ts` `DERIVATIONS:FCF_YIELD_MCAP_PCT` · `EnergyScoreEngineV3` · `energy-calibration-3.0.0.json` | w10map · w10qual · w11exec · energy-acceptance · g3-energy-fcfyield | authorized · implemented · tested | 🟢 G | Authorised, implemented and covered by a passing sector suite; the row itself has no open blocker. | None at the contract layer; the v3 engine is `PENDING_VERIFICATION` and uncertified. `FCF_YIELD_MCAP_PCT` carries policyGate NONE, so the closing-balance gate is not involved. |
| 43 | `evEbitda` | EV / EBITDA | CONFLICT → DERIVED | G-3.Energy `PHASEA-IMPL-G3-ENERGY-V3`; bindings `PA-PH-A-06` §12.1(2), scores `PA-W11-SCORE-05` | `mapping.ts` `DERIVATIONS:EV_TO_TRAILING_EBITDA_X` · `EnergyScoreEngineV3` · `energy-calibration-3.0.0.json` | w10map · w10qual · w11exec · energy-acceptance · g3-energy-roce-evebitda | authorized · implemented · tested | 🟢 G | Authorised, implemented and covered by a passing sector suite; the row itself has no open blocker. | None at the contract layer; the v3 engine is `PENDING_VERIFICATION` and uncertified and awaits an admitted issuer dataset. |

### 4.7 `sector.utilities` — Utilities (`IES-012`): 8 required · 🟢 7 · 🟡 1 · 🔴 0

| # | Input | Field | Orig → Now | Authority | Implementation | Evidence | Acceptance | C | Reason | Remaining action |
| ---: | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :---: | :--- | :--- |
| 44 | `segment` | Utilities segment | MAPPED → MAPPED | Certified v1.0.0 mapping (W10, 2026-11-12) | `mapping.ts:2885` · `fundamentals/types.ts` (subsector) | w10map · w10qual · w11exec · utilities-acceptance | authorized · implemented · tested | 🟢 G | Authorised, implemented and covered by a passing sector suite; the row itself has no open blocker. | None at the contract layer; awaits an admitted issuer dataset. |
| 45 | `rateBaseGrowth` | Rate-base growth | UNMAPPED → DERIVED | PA 024 `APPROVE`; Batch 2 | `mapping.ts:2917` · `DERIVATIONS:RAB_GROWTH_YOY_PCT` (L172) · `resolve.ts` | w10map · w10qual · w11exec · utilities-acceptance | authorized · implemented · tested | 🟢 G | Authorised, implemented and covered by a passing sector suite; the row itself has no open blocker. | None at the contract layer; awaits an admitted issuer dataset. |
| 46 | `ffoDebt` | FFO / debt | UNMAPPED → DERIVED | PA 025 `HOLD`; Batch 5 (HOLD); PA-PH-A-09 (method, policy only) · G-1/G-2 executed | `mapping.ts:2959` · `DERIVATIONS:FFO_TO_GROSS_DEBT_PCT` (L248) · `resolve.ts` | w10map · w10qual · w11exec · utilities-acceptance | authorized · implemented · tested | 🟢 G | Authorised, implemented and covered by a passing sector suite; the row itself has no open blocker. | None at the contract layer; awaits an admitted issuer dataset. |
| 47 | `omEfficiency` | O&M efficiency | UNMAPPED → MAPPED | PA 026 `HOLD`; Batch 5 (HOLD); PA-PH-A-10 (method) · G-2a executed | `mapping.ts:2979` · `operatingMetrics.ts:UM_OM_EFFICIENCY_PCT` · `resolve.ts` | w10map · w10qual · w11exec · utilities-acceptance · phase-a-band-free | authorized · implemented · tested | 🟢 G | Authorised, implemented and covered by a passing sector suite; the row itself has no open blocker. | None at the contract layer; awaits an admitted issuer dataset. |
| 48 | `saidi` | SAIDI | UNMAPPED → MAPPED | PA 027 `APPROVE WITH RESTRICTIONS`; Batch 3 | `mapping.ts:3012` · `operatingMetrics.ts:UM_SAIDI` · `resolve.ts` | w10map · w10qual · w11exec · utilities-acceptance | conditional approval · implemented · tested | 🟡 A | APPROVE WITH RESTRICTIONS — implementation complete, approval not final (or restriction unproven). | Restriction is encoded (unit/NA/provenance); it must be proved on a real issuer before acceptance. |
| 49 | `ebitdaMargin` | EBITDA margin | DERIVED → DERIVED | Certified v1.0.0 mapping (W10, 2026-11-12) | `mapping.ts:3064` · `DERIVATIONS:EBITDA_MARGIN_PCT` (L52) · `resolve.ts` | w10map · w10qual · w11exec · utilities-acceptance | authorized · implemented · tested | 🟢 G | Authorised, implemented and covered by a passing sector suite; the row itself has no open blocker. | None at the contract layer; awaits an admitted issuer dataset. |
| 50 | `debtEbitda` | Debt / EBITDA | DERIVED → DERIVED | Certified v1.0.0 mapping (W10, 2026-11-12) | `mapping.ts:3093` · `DERIVATIONS:GROSS_DEBT_TO_EBITDA_X` (L72) · `resolve.ts` | w10map · w10qual · w11exec · utilities-acceptance | authorized · implemented · tested | 🟢 G | Authorised, implemented and covered by a passing sector suite; the row itself has no open blocker. | None at the contract layer; awaits an admitted issuer dataset. |
| 51 | `peRatio` | Price / earnings | CONFLICT → DERIVED | G-3.Utilities `PHASEA-IMPL-G3-UTILITIES-PERATIO-V3`; boundaries `PA-PH-A-05` §11.1(5), scores `PA-W11-SCORE-04` | `mapping.ts` `DERIVATIONS:PE_RATIO_X` · `UtilitiesScoreEngineV3` · `utilities-calibration-3.0.0.json` | w10map · w10qual · w11exec · utilities-acceptance · g3-utilities-peratio | authorized · implemented · tested | 🟢 G | Authorised, implemented and covered by a passing sector suite; the row itself has no open blocker. | None at the contract layer; the v3 engine is `PENDING_VERIFICATION` and uncertified, and awaits an admitted issuer dataset. |

### 4.8 `sector.consumer` — Consumer (`IES-013`): 9 required · 🟢 7 · 🟡 2 · 🔴 0

| # | Input | Field | Orig → Now | Authority | Implementation | Evidence | Acceptance | C | Reason | Remaining action |
| ---: | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :---: | :--- | :--- |
| 52 | `segment` | Consumer segment | MAPPED → MAPPED | Certified v1.0.0 mapping (W10, 2026-11-12) | `mapping.ts:960` · `fundamentals/types.ts` (subsector) | w10map · w10qual · w11exec · consumer-acceptance | authorized · implemented · tested | 🟢 G | Authorised, implemented and covered by a passing sector suite; the row itself has no open blocker. | None at the contract layer; awaits an admitted issuer dataset. |
| 53 | `revenueGrowth` | Revenue growth | DERIVED → DERIVED | Certified v1.0.0 mapping (W10, 2026-11-12) | `mapping.ts:993` · `DERIVATIONS:REVENUE_GROWTH_YOY_PCT` (L62) · `resolve.ts` | w10map · w10qual · w11exec · consumer-acceptance | authorized · implemented · tested | 🟢 G | Authorised, implemented and covered by a passing sector suite; the row itself has no open blocker. | None at the contract layer; awaits an admitted issuer dataset. |
| 54 | `priceContribution` | Price contribution | UNMAPPED → MAPPED | `W11-DB` (PA 029; owner approval 2026-12-04) | `mapping.ts:1048` · `operatingMetrics.ts:CM_PRICE_CONTRIBUTION_PCT` (V6) | w10map · w11db · consumer-acceptance | decided · implemented · tested | 🟡 A | Implemented as a governed operator-entered metric; no accepted real-issuer disclosure yet. | Admit a real issuer disclosure of volume growth; no engine change needed. |
| 55 | `marginResilience` | Margin resilience | UNMAPPED → DERIVED | `W11-DB` (PA 031; owner approval 2026-12-04) | `mapping.ts:1078` · `DERIVATIONS:MARGIN_RESILIENCE_INDEX` (L311) · `resolve.ts` | w10map · w11db · consumer-acceptance | decided · implemented · tested | 🟡 A | Implemented; the three-period minimum and the multi-period resolver are new machinery. | Confirm `Q4` (3 vs 5 years) and run against a real issuer with five years of filings. |
| 56 | `fcfYield` | Free-cash-flow yield | CONFLICT → DERIVED | PA 032 (owner decision 2026-12-24); boundaries `PA-PH-A-03` §9.1(7) | `mapping.ts` `DERIVATIONS:FCF_YIELD_MCAP_PCT` · `ConsumerScoreEngineV3` · `consumer-calibration-3.0.0.json` (`CM-010-fcf-yield`) | w10map · w10qual · w11exec · consumer-acceptance · g3-consumer-fcfyield-disposition | decided · implemented · tested · certified (v3.0.0) | 🟢 G | Certified: lean v3.0.0 certification (2026-12-24) promoted sector.consumer; CM-010-fcf-yield ladder confirmed as-is (>6 → 90, 3–6 → 75, 0–3 → 60, <0 → 40) with no band edit. The corrected family is the certified generation; v1.0.0 keeps its byte-frozen mis-anchored CM-002-revenue-growth read for 1.0.0 callers. | None — certified as-is; the Batch-6 cut-over already left Consumer structurally clean. |
| 57 | `ebitdaMargin` | EBITDA margin | DERIVED → DERIVED | Certified v1.0.0 mapping (W10, 2026-11-12) | `mapping.ts:1113` · `DERIVATIONS:EBITDA_MARGIN_PCT` (L52) · `resolve.ts` | w10map · w10qual · w11exec · consumer-acceptance | authorized · implemented · tested | 🟢 G | Authorised, implemented and covered by a passing sector suite; the row itself has no open blocker. | None at the contract layer; awaits an admitted issuer dataset. |
| 58 | `debtEbitda` | Debt / EBITDA | DERIVED → DERIVED | Certified v1.0.0 mapping (W10, 2026-11-12) | `mapping.ts:1128` · `DERIVATIONS:GROSS_DEBT_TO_EBITDA_X` (L72) · `resolve.ts` | w10map · w10qual · w11exec · consumer-acceptance | authorized · implemented · tested | 🟢 G | Authorised, implemented and covered by a passing sector suite; the row itself has no open blocker. | None at the contract layer; awaits an admitted issuer dataset. |
| 59 | `peRatio` | Price / earnings | CONFLICT → DERIVED | G-3.Consumer `PHASEA-IMPL-G3-CONSUMER-PERATIO-V3`; boundaries `PA-PH-A-05` §11.1(5), scores `PA-W11-DK-01` D-4 | `mapping.ts` `DERIVATIONS:PE_RATIO_X` · `ConsumerScoreEngineV3` · `consumer-calibration-3.0.0.json` | w10map · w10qual · w11exec · consumer-acceptance · g3-consumer-peratio | authorized · implemented · tested | 🟢 G | Authorised, implemented and covered by a passing sector suite; the row itself has no open blocker. | None at the contract layer; the v3 engine is `VERIFIED` under PA-W11-VER-01 VR v2 (still uncertified and not routable), and awaits an admitted issuer dataset. |
| 60 | `roic` | Return on invested capital | CONFLICT → DERIVED | `W11-DB` (PA 034; owner approval 2026-12-04) | `mapping.ts:1199` · `DERIVATIONS:ROIC_PCT` (L298) · `ConsumerScoreEngineV3.ts` (`CM-005-roic`) | w10map · w11db · consumer-acceptance | decided · implemented · tested (v3.0.0) | 🟢 G | Authorised, implemented and covered by a passing sector suite; the row itself has no open blocker (band family `CM-005-roic` verified under PA-W11-VER-01 VR v2). | None at the contract layer; the v3 engine is `VERIFIED` under PA-W11-VER-01 VR v2 (still uncertified and not routable), and awaits an admitted issuer dataset. |

### 4.9 `sector.industrials` — Industrials (`IES-014`): 14 required · 🟢 10 · 🟡 4 · 🔴 0

| # | Input | Field | Orig → Now | Authority | Implementation | Evidence | Acceptance | C | Reason | Remaining action |
| ---: | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :---: | :--- | :--- |
| 61 | `subsegment` | Industrials subsegment | MAPPED → MAPPED | Certified v1.0.0 mapping (W10, 2026-11-12) | `mapping.ts:1799` · `fundamentals/types.ts` (subsector) | w10map · w10qual · w11exec · industrials-acceptance | authorized · implemented · tested | 🟢 G | Authorised, implemented and covered by a passing sector suite; the row itself has no open blocker. | None at the contract layer; awaits an admitted issuer dataset. |
| 62 | `archetype` | Industrials archetype | UNMAPPED → MAPPED | PA 035 `APPROVE IN PRINCIPLE`; Batch 3 | `mapping.ts:1817` · `fundamentals/types.ts` (archetype) | w10map · w10qual · w11exec · industrials-acceptance | conditional approval · implemented · tested | 🟡 A | APPROVE IN PRINCIPLE — implementation complete, approval not final (or restriction unproven). | Conditions discharged in the batch implementation; final approval not restated — no code change required. |
| 63 | `ebitdaMargin` | EBITDA margin | DERIVED → DERIVED | Certified v1.0.0 mapping (W10, 2026-11-12) | `mapping.ts:1835` · `DERIVATIONS:EBITDA_MARGIN_PCT` (L52) · `resolve.ts` | w10map · w10qual · w11exec · industrials-acceptance | authorized · implemented · tested | 🟢 G | Authorised, implemented and covered by a passing sector suite; the row itself has no open blocker. | None at the contract layer; awaits an admitted issuer dataset. |
| 64 | `revenueGrowth` | Revenue growth | DERIVED → DERIVED | Certified v1.0.0 mapping (W10, 2026-11-12) | `mapping.ts:1850` · `DERIVATIONS:REVENUE_GROWTH_YOY_PCT` (L62) · `resolve.ts` | w10map · w10qual · w11exec · industrials-acceptance | authorized · implemented · tested | 🟢 G | Authorised, implemented and covered by a passing sector suite; the row itself has no open blocker. | None at the contract layer; awaits an admitted issuer dataset. |
| 65 | `debtEbitda` | Debt / EBITDA | DERIVED → DERIVED | Certified v1.0.0 mapping (W10, 2026-11-12) | `mapping.ts:1865` · `DERIVATIONS:GROSS_DEBT_TO_EBITDA_X` (L72) · `resolve.ts` | w10map · w10qual · w11exec · industrials-acceptance | authorized · implemented · tested | 🟢 G | Authorised, implemented and covered by a passing sector suite; the row itself has no open blocker. | None at the contract layer; awaits an admitted issuer dataset. |
| 66 | `evEbitda` | EV / EBITDA (mid-cycle) | UNMAPPED → DERIVED | PA 036 `APPROVE IN PRINCIPLE`; Batch 3 | `mapping.ts:1882` · `DERIVATIONS:EV_TO_TRAILING_EBITDA_X` (L185) · `resolve.ts` | w10map · w10qual · w11exec · industrials-acceptance | conditional approval · implemented · tested | 🟡 A | APPROVE IN PRINCIPLE — implementation complete, approval not final (or restriction unproven). | Conditions discharged in the batch implementation; final approval not restated — no code change required. |
| 67 | `roce` | Return on capital employed | UNMAPPED → DERIVED | PA 037 `APPROVE IN PRINCIPLE`; Batch 1B | `mapping.ts:1902` · `DERIVATIONS:ROCE_CLOSING_PCT` (L148) · `resolve.ts` | w10map · w10qual · w11exec · industrials-acceptance | conditional approval · implemented · tested | 🟡 A | APPROVE IN PRINCIPLE — implementation complete, approval not final (or restriction unproven). | Conditions discharged in the batch implementation; final approval not restated — no code change required. |
| 68 | `backlog` | Order backlog | CONFLICT → DERIVED | PA 038 `APPROVE`; Batch 1A | `mapping.ts:1922` · `DERIVATIONS:BACKLOG_TO_REVENUE_X` (L135) · `resolve.ts` | w10map · w10qual · w11exec · industrials-acceptance | authorized · implemented · tested | 🟢 G | Authorised, implemented and covered by a passing sector suite; the row itself has no open blocker. | None at the contract layer; awaits an admitted issuer dataset. |
| 69 | `bookToBill` | Book-to-bill | MAPPED → MAPPED | Certified v1.0.0 mapping (W10, 2026-11-12) | `mapping.ts:1949` · `operatingMetrics.ts:IN_BOOK_TO_BILL` · `resolve.ts` | w10map · w10qual · w11exec · industrials-acceptance | authorized · implemented · tested | 🟢 G | Authorised, implemented and covered by a passing sector suite; the row itself has no open blocker. | None at the contract layer; awaits an admitted issuer dataset. |
| 70 | `aftermarketShare` | Aftermarket share | UNMAPPED → MAPPED | PA 039 `APPROVE WITH RESTRICTIONS`; Batch 3 | `mapping.ts:1964` · `operatingMetrics.ts:IN_AFTERMARKET_SHARE_PCT` · `resolve.ts` | w10map · w10qual · w11exec · industrials-acceptance | conditional approval · implemented · tested | 🟡 A | APPROVE WITH RESTRICTIONS — implementation complete, approval not final (or restriction unproven). | Restriction is encoded (unit/NA/provenance); it must be proved on a real issuer before acceptance. |
| 71 | `fcfYield` | Free-cash-flow yield | UNMAPPED → DERIVED | PA 040 `HOLD`; Batch 5 (HOLD); PA-PH-A-03 (common FCF yield) · G-2a band-free wiring | `mapping.ts:1991` · `DERIVATIONS:FCF_YIELD_MCAP_PCT` (L211) · `resolve.ts` | w10map · w10qual · w11exec · industrials-acceptance · phase-a-band-free | authorized · implemented · tested | 🟢 G | Authorised, implemented and covered by a passing sector suite; the row itself has no open blocker. | None at the contract layer; awaits an admitted issuer dataset. |
| 72 | `orderGrowth` | Order growth | UNMAPPED → DERIVED | PA 041 `HOLD`; Batch 5 (HOLD); PA-PH-A-11 (method) · G-1/G-2 executed | `mapping.ts:2013` · `DERIVATIONS:IN_ORDER_GROWTH_YOY_PCT` (L260) · `resolve.ts` | w10map · w10qual · w11exec · industrials-acceptance | authorized · implemented · tested | 🟢 G | Authorised, implemented and covered by a passing sector suite; the row itself has no open blocker. | None at the contract layer; awaits an admitted issuer dataset. |
| 73 | `operatingMargin` | Operating margin | DERIVED → DERIVED | Certified v1.0.0 mapping (W10, 2026-11-12) | `mapping.ts:2033` · `DERIVATIONS:OPERATING_MARGIN_PCT` (L102) · `resolve.ts` | w10map · w10qual · w11exec · industrials-acceptance | authorized · implemented · tested | 🟢 G | Authorised, implemented and covered by a passing sector suite; the row itself has no open blocker. | None at the contract layer; awaits an admitted issuer dataset. |
| 74 | `projectRiskExposure` | Project risk exposure | UNMAPPED → DERIVED | PA 042 `REJECT CURRENT METRIC`; Batch 6 (REJECT); PA-PH-A-16 Option A (replacement) · G-1/G-2 executed | `mapping.ts:2049` · `DERIVATIONS:PROJECT_RISK_EXPOSURE_PCT` (L272) · `resolve.ts` | w10map · w10qual · w11exec · industrials-acceptance | authorized · implemented · tested | 🟢 G | Authorised, implemented and covered by a passing sector suite; the row itself has no open blocker. | None at the contract layer; awaits an admitted issuer dataset. |

### 4.10 `sector.technology` — Technology (`IES-015`): 12 required · 🟢 11 · 🟡 1 · 🔴 0

| # | Input | Field | Orig → Now | Authority | Implementation | Evidence | Acceptance | C | Reason | Remaining action |
| ---: | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :---: | :--- | :--- |
| 75 | `subsegment` | Technology subsegment | MAPPED → MAPPED | Certified v1.0.0 mapping (W10, 2026-11-12) | `mapping.ts:2426` · `fundamentals/types.ts` (subsector) | w10map · w10qual · w11exec · technology-acceptance | authorized · implemented · tested | 🟢 G | Contract green: all 8 technology subsegments resolve to stable taxonomy via the closed `subsegment([...])` selector. The PA 049 conflict is governed separately (usageGrowth row) and does not affect selector integrity. | None at the contract layer; implementation of the `tech-enabled-services` selector-vocabulary fix (enum literal + meaning text |
| 76 | `archetype` | Technology archetype | UNMAPPED → MAPPED | PA 043 `APPROVE IN PRINCIPLE`; Batch 3 | `mapping.ts:2487` · `fundamentals/types.ts` (archetype) | w10map · w10qual · w11exec · technology-acceptance | authorized · implemented · tested | 🟢 G | Final approval restated 2026-12-21 (W10-62-TECHNOLOGY-FINAL-APPROVALS): PA 043 APPROVE — `archetype` implemented via `IssuerRecord.archetype` (Batch 3) with `hybridDominantSource` composition guard refusing `FIELD_SELECTOR_UNRESOLVED` instead of a silent risk fallback; covered by the technology suites. | None — PA 043 acceptance closed. |
| 77 | `ebitdaMargin` | EBITDA margin | DERIVED → DERIVED | Certified v1.0.0 mapping (W10, 2026-11-12) | `mapping.ts:2544` · `DERIVATIONS:EBITDA_MARGIN_PCT` (L52) · `resolve.ts` | w10map · w10qual · w11exec · technology-acceptance | authorized · implemented · tested | 🟢 G | Authorised, implemented and covered by a passing sector suite; the row itself has no open blocker. | None at the contract layer; awaits an admitted issuer dataset. |
| 78 | `revenueGrowth` | Revenue growth | DERIVED → DERIVED | Certified v1.0.0 mapping (W10, 2026-11-12) | `mapping.ts:2559` · `DERIVATIONS:REVENUE_GROWTH_YOY_PCT` (L62) · `resolve.ts` | w10map · w10qual · w11exec · technology-acceptance | authorized · implemented · tested | 🟢 G | Authorised, implemented and covered by a passing sector suite; the row itself has no open blocker. | None at the contract layer; awaits an admitted issuer dataset. |
| 79 | `debtEbitda` | Debt / EBITDA | DERIVED → DERIVED | Certified v1.0.0 mapping (W10, 2026-11-12) | `mapping.ts:2574` · `DERIVATIONS:GROSS_DEBT_TO_EBITDA_X` (L72) · `resolve.ts` | w10map · w10qual · w11exec · technology-acceptance | authorized · implemented · tested | 🟢 G | Authorised, implemented and covered by a passing sector suite; the row itself has no open blocker. | None at the contract layer; awaits an admitted issuer dataset. |
| 80 | `evRevenue` | EV / revenue | UNMAPPED → DERIVED | `W11-DB` (PA 044; owner approval 2026-12-04) | `mapping.ts:2631` · `DERIVATIONS:EV_TO_TRAILING_EBITDA_X` (L185) · subsegment applicability | w10map · w11db · technology-acceptance | partial · implemented for `it-services` only · EV/Revenue subsegments refused (stable) | 🟡 A | W11-DB Option A implemented `it-services` + aliases (PR #699, 2026-12-09); PA 044 remains HOLD for the other eight subsegments (reason corrected from the stale 'five' — W11-DC §3.4 specifies eight) now with a decision-level family table (W11-Q9, 2026-12-21): EV/Revenue for software-saas · digital-platforms · internet-consumer-tech · cybersecurity; EV/EBITDA for semiconductors · electronics-hardware · data-infrastructure · tech-enabled-services. | Subsegment-level bands land with the technology-calibration-3.0.0 act (CR-6) — frozen `technology-calibration-1.0.0` `TM-004` 8/12/16 used as-is for the EV/EBITDA family; the EV/Revenue band table is its explicit input |
| 81 | `fcfYield` | Free-cash-flow yield | UNMAPPED → DERIVED | PA 045 `HOLD`; Batch 5 (HOLD); PA-PH-A-03 (common FCF yield) · G-2a band-free wiring | `mapping.ts:2607` · `DERIVATIONS:FCF_YIELD_MCAP_PCT` (L211) · `resolve.ts` | w10map · w10qual · w11exec · technology-acceptance · phase-a-band-free | authorized · implemented · tested | 🟢 G | Authorised, implemented and covered by a passing sector suite; the row itself has no open blocker. | None at the contract layer; awaits an admitted issuer dataset. |
| 82 | `recurringRevenuePct` | Recurring revenue share | MAPPED → MAPPED | Certified v1.0.0 mapping (W10, 2026-11-12) | `mapping.ts:2629` · `operatingMetrics.ts:TM_RECURRING_REVENUE_PCT` · `resolve.ts` | w10map · w10qual · w11exec · technology-acceptance | authorized · implemented · tested | 🟢 G | Authorised, implemented and covered by a passing sector suite; the row itself has no open blocker. | B1 ruling (W11-TECHNOLOGY-INTAKE-IT-PHASE0-AUTHORITY-DECISION |
| 83 | `nrr` | Net revenue retention | MAPPED → MAPPED | Certified v1.0.0 mapping (W10, 2026-11-12) | `mapping.ts:2644` · `operatingMetrics.ts:TM_NRR` · `resolve.ts` | w10map · w10qual · w11exec · technology-acceptance | authorized · implemented · tested | 🟢 G | Authorised, implemented and covered by a passing sector suite; the row itself has no open blocker. | B1 ruling (W11-TECHNOLOGY-INTAKE-IT-PHASE0-AUTHORITY-DECISION |
| 84 | `grossMargin` | Gross margin | UNMAPPED → MAPPED | PA 046 `APPROVE WITH RESTRICTIONS`; Batch 3 | `mapping.ts:2659` · `operatingMetrics.ts:TM_GROSS_MARGIN_PCT` · `resolve.ts` | w10map · w10qual · w11exec · technology-acceptance | accepted (PA 046 · Batch 3 · 2026-12-05) — closed (PA 046 Option A proof check satisfied 2026-12-22) | 🟢 G | PA 046 Option A (operator ruling 2026-12-22): by-nature filers with no disclosed grossProfit/COST_OF_REVENUE/COST_OF_SERVICES resolve NOT_APPLICABLE (FIELD_METRIC_NOT_REPORTED) via the METRIC_ABSENT applicability rule — no Schedule III substitution, no zero, never a value; a disclosed value resolves with the PERCENT unit, provenance and range guards unchanged (w10-pa046-grossmargin.test.ts; w11-phase0 harness 32/32). `LINE_ITEMS` still lacks COST_OF_REVENUE/COST_OF_SERVICES, and an INR-issuer USD-20F must not receive this mapping until currency and presentation-basis differences are handled. | Closed: A → G. Proof check (unit PERCENT guard · NA/withheld rationale · source_class/source_ref/observed_at chain · never a Schedule III derivation) satisfied by the METRIC_ABSENT rule plus disclosed-value tests on 2026-12-22. |
| 85 | `customerConcentration` | Customer concentration | UNMAPPED → MAPPED | PA 048 `APPROVE`; Batch 2 | `mapping.ts:2696` · `operatingMetrics.ts:TM_TOP10_CUSTOMER_PCT` · `resolve.ts` | w10map · w10qual · w11exec · technology-acceptance | authorized · implemented · tested | 🟢 G | Authorised, implemented and covered by a passing sector suite; the row itself has no open blocker. | None at the contract layer; awaits an admitted issuer dataset. |
| 86 | `capexIntensity` | Capex intensity | DERIVED → DERIVED | Certified v1.0.0 mapping (W10, 2026-11-12) | `mapping.ts:2714` · `DERIVATIONS:CAPEX_TO_REVENUE_PCT` (L112) · `resolve.ts` | w10map · w10qual · w11exec · technology-acceptance | authorized · implemented · tested | 🟢 G | Authorised, implemented and covered by a passing sector suite; the row itself has no open blocker. | None at the contract layer; awaits an admitted issuer dataset. |

### 4.11 `sector.telecom` — Telecom (`IES-016`): 7 required · 🟢 7 · 🟡 0 · 🔴 0

| # | Input | Field | Orig → Now | Authority | Implementation | Evidence | Acceptance | C | Reason | Remaining action |
| ---: | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :---: | :--- | :--- |
| 87 | `TL-001` | ARPU | MAPPED → MAPPED | Certified v1.0.0 mapping (W10, 2026-11-12) | `mapping.ts:2755` · `operatingMetrics.ts:TL_ARPU` · `resolve.ts` | w10map · w10qual · w11exec · batch4-v2-na-guard (pinned) · telecom-acceptance | authorized · implemented · tested | 🟢 G | Authorised, implemented and covered by a passing sector suite; the row itself has no open blocker. | None at the contract layer; awaits an admitted issuer dataset. |
| 88 | `TL-002` | Subscribers | CONFLICT → MAPPED | PA 050 `HOLD`; Batch 5 (HOLD); `EV-1` admitted 2026-12-24 (9/9) | `mapping.ts:2770` · `operatingMetrics.ts:TL_SUBSCRIBERS` · `resolve.ts` | w10map · w10qual · w11exec · batch4-v2-na-guard (pinned) · telecom-acceptance | authorized · implemented · tested | 🟢 G | Authorised, implemented and covered by a passing sector suite; the row itself has no open blocker. | None at the contract layer; EV-1 admitted 2026-12-24 (nine observations, 9/9 FOUND). |
| 89 | `TL-003` | Revenue growth | DERIVED → DERIVED | Certified v1.0.0 mapping (W10, 2026-11-12) | `mapping.ts:2786` · `DERIVATIONS:REVENUE_GROWTH_YOY_PCT` (L62) · `resolve.ts` | w10map · w10qual · w11exec · batch4-v2-na-guard (pinned) · telecom-acceptance | authorized · implemented · tested | 🟢 G | Authorised, implemented and covered by a passing sector suite; the row itself has no open blocker. | None at the contract layer; awaits an admitted issuer dataset. |
| 90 | `TL-004` | EBITDA margin | DERIVED → DERIVED | Certified v1.0.0 mapping (W10, 2026-11-12) | `mapping.ts:2801` · `DERIVATIONS:EBITDA_MARGIN_PCT` (L52) · `resolve.ts` | w10map · w10qual · w11exec · batch4-v2-na-guard (pinned) · telecom-acceptance | authorized · implemented · tested | 🟢 G | Authorised, implemented and covered by a passing sector suite; the row itself has no open blocker. | None at the contract layer; awaits an admitted issuer dataset. |
| 91 | `TL-005` | Debt / EBITDA | CONFLICT → DERIVED | PA 051 `APPROVE CORRECTION IN A VERSIONED RELEASE`; Batch 4 Part A; `PA-B4-QUAL-01` (2026-12-24) | `mapping.ts:2816` · `DERIVATIONS:GROSS_DEBT_TO_EBITDA_X` (L72) · `resolve.ts` | w10map · w10qual · w11exec · batch4-v2-na-guard (pinned) · telecom-acceptance | authorized · implemented · tested | 🟢 G | Authorised, implemented and covered by a passing sector suite; the row itself has no open blocker. | None at the contract layer; awaits an admitted issuer dataset. The certified v1.0.0 engine keeps its inverted bands byte-identical; the corrected descending ladder (`<2→90 / 2–3.5→75 / 3.5–5.5→55 / ≥5.5→30`) is version-keyed in `laterVersions` and live on v2.0.0/v3.0.0. |
| 92 | `TL-006` | Free-cash-flow yield | UNMAPPED → DERIVED | User decision — defaults approved 2026-12-23 (Telecom v3.0.0 local build); PA 052 `HOLD` superseded for the v3.0.0 generation | `mapping.ts:3154` · `DERIVATIONS:TELECOM_FCF_YIELD_MCAP_PCT` · `resolve.ts` | w10map · w10qual · w11exec · g3-telecom-v3 · v3-telecom-api · telecom-acceptance | authorized · implemented · tested | 🟢 G | Authorised, implemented and covered by a passing sector suite; the row itself has no open blocker. | None at the contract layer; awaits an admitted issuer dataset. (v3.0.0 scores TL-006 on its own <0 / 0–3 / 3–6 / ≥6 family (40 / 60 / 75 / 90).) |
| 93 | `TL-008` | Capex intensity | DERIVED → DERIVED | Certified v1.0.0 mapping (W10, 2026-11-12) | `mapping.ts:2862` · `DERIVATIONS:CAPEX_TO_REVENUE_PCT` (L112) · `resolve.ts` | w10map · w10qual · w11exec · batch4-v2-na-guard (pinned) · telecom-acceptance | authorized · implemented · tested | 🟢 G | Authorised, implemented and covered by a passing sector suite; the row itself has no open blocker. | None at the contract layer; awaits an admitted issuer dataset. |

### 4.12 `sector.auto` — Auto (`IES-017`): 7 required · 🟢 6 · 🟡 1 · 🔴 0

| # | Input | Field | Orig → Now | Authority | Implementation | Evidence | Acceptance | C | Reason | Remaining action |
| ---: | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :---: | :--- | :--- |
| 94 | `AU-001` | Production volume | UNMAPPED → MAPPED | PA 054 `APPROVE WITH RESTRICTIONS`; Batch 3 | `mapping.ts:523` · `operatingMetrics.ts:AU_PRODUCTION_VOLUME` · `resolve.ts` | w10map · w10qual · w11exec · batch4-v2-na-guard (pinned) · auto-acceptance | conditional approval · implemented · tested | 🟡 A | APPROVE WITH RESTRICTIONS — implementation complete, approval not final (or restriction unproven). | Restriction is encoded (unit/NA/provenance); it must be proved on a real issuer before acceptance. |
| 95 | `AU-002` | Capacity utilisation | CONFLICT → MAPPED | PA 055 `APPROVE CORRECTION IN A VERSIONED RELEASE`; Batch 4 Part A; `PA-B4-QUAL-01` (2026-12-24) | `mapping.ts:550` · `operatingMetrics.ts:AU_CAPACITY_UTILISATION` · `resolve.ts` | w10map · w10qual · w11exec · batch4-v2-na-guard (pinned) · auto-acceptance | authorized · implemented · tested | 🟢 G | Authorised, implemented and covered by a passing sector suite; the row itself has no open blocker. | None at the contract layer; awaits an admitted issuer dataset. The certified v1.0.0 engine keeps its frozen bands byte-identical; `PA-B4-CAL-055` Option 5-A (`<60→40 / 60–<75→60 / 75–<85→75 / ≥85→90`) is version-keyed in `laterVersions` and live on v2.0.0/v3.0.0. |
| 96 | `AU-003` | Revenue growth | DERIVED → DERIVED | Certified v1.0.0 mapping (W10, 2026-11-12) | `mapping.ts:566` · `DERIVATIONS:REVENUE_GROWTH_YOY_PCT` (L62) · `resolve.ts` | w10map · w10qual · w11exec · batch4-v2-na-guard (pinned) · auto-acceptance | authorized · implemented · tested | 🟢 G | Authorised, implemented and covered by a passing sector suite; the row itself has no open blocker. | None at the contract layer; awaits an admitted issuer dataset. |
| 97 | `AU-004` | EBITDA margin | DERIVED → DERIVED | Certified v1.0.0 mapping (W10, 2026-11-12) | `mapping.ts:582` · `DERIVATIONS:EBITDA_MARGIN_PCT` (L52) · `resolve.ts` | w10map · w10qual · w11exec · batch4-v2-na-guard (pinned) · auto-acceptance | authorized · implemented · tested | 🟢 G | Authorised, implemented and covered by a passing sector suite; the row itself has no open blocker. | None at the contract layer; awaits an admitted issuer dataset. |
| 98 | `AU-005` | Market share | MAPPED → MAPPED | Certified v1.0.0 mapping (W10, 2026-11-12) | `mapping.ts:597` · `operatingMetrics.ts:AU_MARKET_SHARE` · `resolve.ts` | w10map · w10qual · w11exec · batch4-v2-na-guard (pinned) · auto-acceptance | authorized · implemented · tested | 🟢 G | Authorised, implemented and covered by a passing sector suite; the row itself has no open blocker. | None at the contract layer; awaits an admitted issuer dataset. |
| 99 | `AU-006` | R&D intensity | UNMAPPED → DERIVED | PA 056 `APPROVE IN PRINCIPLE`; Batch 3; final approval `PA-W11-SCORE-09` (D11) | `mapping.ts:612` · `DERIVATIONS:RD_INTENSITY_PCT` (L198) · `resolve.ts` | w10map · w10qual · w11exec · batch4-v2-na-guard (pinned) · auto-acceptance | authorized · implemented · tested | 🟢 G | Authorised, implemented and covered by a passing sector suite; the row itself has no open blocker. | None at the contract layer; awaits an admitted issuer dataset. |
| 100 | `AU-008` | Debt / EBITDA | DERIVED → DERIVED | Certified v1.0.0 mapping (W10, 2026-11-12) | `mapping.ts:647` · `DERIVATIONS:GROSS_DEBT_TO_EBITDA_X` (L72) · `resolve.ts` | w10map · w10qual · w11exec · batch4-v2-na-guard (pinned) · auto-acceptance | authorized · implemented · tested | 🟢 G | Authorised, implemented and covered by a passing sector suite; the row itself has no open blocker. | None at the contract layer; awaits an admitted issuer dataset. |

### 4.13 `sector.materials` — Materials (`IES-020`): 9 required · 🟢 7 · 🟡 2 · 🔴 0

| # | Input | Field | Orig → Now | Authority | Implementation | Evidence | Acceptance | C | Reason | Remaining action |
| ---: | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :---: | :--- | :--- |
| 101 | `MM-001` | Commodity price trend | UNMAPPED → MAPPED | PA 058 `APPROVE IN PRINCIPLE`; Batch 3 | `mapping.ts:2250` · `operatingMetrics.ts:MM_COMMODITY_PRICE_INDEX` · `resolve.ts` | w10map · w10qual · w11exec · batch4-v2-na-guard (pinned) | conditional approval · implemented · tested | 🟡 A | APPROVE IN PRINCIPLE — implementation complete, approval not final (or restriction unproven). | Conditions discharged in the batch implementation; final approval not restated — no code change required. |
| 102 | `MM-002` | Production volume | UNMAPPED → MAPPED | PA 059 `APPROVE WITH RESTRICTIONS`; Batch 3; `PA-B4-QUAL-01` (2026-12-24) | `mapping.ts:2268` · `operatingMetrics.ts:MM_STEEL/MM_CEMENT/MM_ALUMINIUM_PRODUCTION_KT` · `resolve.ts` | w10map · w10qual · w11exec · batch4-v2-na-guard (pinned) · phase-a-materials-archetype | authorized · implemented · tested | 🟢 G | Authorised, implemented and tested; the row itself has no open blocker — the source routes to the subsegment's own V5 kt metric. | None at the contract layer; awaits an admitted issuer dataset. The certified v1.0.0 engine keeps its frozen unnormalised bands byte-identical; `PA-B4-CAL-059` commodity scales and the `PA-B4-NA-10` diversified `NOT_APPLICABLE` renormalisation are version-keyed in `laterVersions` and live on v2.0.0 (a diversified issuer still fails closed on v1.0.0). |
| 103 | `MM-003` | EBITDA margin | DERIVED → DERIVED | Certified v1.0.0 mapping (W10, 2026-11-12) | `mapping.ts:2286` · `DERIVATIONS:EBITDA_MARGIN_PCT` (L52) · `resolve.ts` | w10map · w10qual · w11exec · batch4-v2-na-guard (pinned) · materials-acceptance | authorized · implemented · tested | 🟢 G | Authorised, implemented and covered by a passing sector suite; the row itself has no open blocker. | None at the contract layer; awaits an admitted issuer dataset. |
| 104 | `MM-004` | ROCE | UNMAPPED → DERIVED | `G-3.Materials` / `PHASEA-IMPL-G3-MATERIALS-V3` (2026-12-08) implementing `PA-PH-A-06 §12.1(2)` | `mapping.ts` `MM-004` → `DERIVED ROCE_CLOSING_PCT`; `MaterialsScoreEngineV3.ts` band `MM-004` | g3-materials-mm004-mm008 (32 tests, pinned) | implemented · v3.0.0 calibration · PENDING_VERIFICATION | 🟢 G | Approved cyclical ladder `<8:40 / 8–14:60 / 14–20:75 / ≥20:90` bound to `ROCE_CLOSING_PCT` under the granted tranche. | None at the contract layer. Engine not routable; refuses until `allowClosingBalanceRatioDerivations=true`. |
| 105 | `MM-005` | Debt / EBITDA | DERIVED → DERIVED | Certified v1.0.0 mapping (W10, 2026-11-12) | `mapping.ts:2317` · `DERIVATIONS:GROSS_DEBT_TO_EBITDA_X` (L72) · `resolve.ts` | w10map · w10qual · w11exec · batch4-v2-na-guard (pinned) · materials-acceptance | authorized · implemented · tested | 🟢 G | Authorised, implemented and covered by a passing sector suite; the row itself has no open blocker. | None at the contract layer; awaits an admitted issuer dataset. |
| 106 | `MM-006` | Reserve life | MAPPED → MAPPED | Certified v1.0.0 mapping (W10, 2026-11-12) | `mapping.ts:2334` · `operatingMetrics.ts:MM_RESERVE_LIFE` · `resolve.ts` | w10map · w10qual · w11exec · batch4-v2-na-guard (pinned) · materials-acceptance | authorized · implemented · tested | 🟢 G | Authorised, implemented and covered by a passing sector suite; the row itself has no open blocker. | None at the contract layer; awaits an admitted issuer dataset. |
| 107 | `MM-008` | Valuation | UNMAPPED → DERIVED | `G-3.Materials` / `PHASEA-IMPL-G3-MATERIALS-V3` (2026-12-08) implementing `PA-PH-A-06 §12.1(1)` | `mapping.ts` `MM-008` → `DERIVED EV_TO_TRAILING_EBITDA_X`; `MaterialsScoreEngineV3.ts` subsegment bands | g3-materials-mm004-mm008 (32 tests, pinned) | implemented · v3.0.0 calibration · PENDING_VERIFICATION | 🟢 G | Undeclared single multiple replaced by subsegment EV/EBITDA ladders (steel/aluminium, cement, diversified). | None at the contract layer. Engine not routable; `MM-008` refuses without a declared subsegment. |
| 108 | `subsegment` | Materials subsegment | MAPPED → MAPPED | Certified v1.0.0 mapping (W10, 2026-11-12) | `mapping.ts:2381` · `fundamentals/types.ts` (subsector) | w10map · w10qual · w11exec · batch4-v2-na-guard (pinned) · materials-acceptance | authorized · implemented · tested | 🟢 G | Authorised, implemented and covered by a passing sector suite; the row itself has no open blocker. | None at the contract layer; awaits an admitted issuer dataset. |
| 109 | `archetype` | Materials archetype | CONDITIONAL/UNMAPPED → MAPPED | `PA-PH-A-20(a)` (marks the row REQUIRED) + `G-2c` execution grant | `mapping.ts:2400` · `fundamentals/types.ts` (archetype) | w10map · w10qual · w11exec · batch4-v2-na-guard (pinned) · phase-a-materials-archetype | grant-scoped · implemented · tested | 🟡 A | Authorised by `PA-PH-A-20(a)` and executed under `G-2c`; the resolver is tested, but its consumer (the v2.0.0 Materials engine) is `PENDING_VERIFICATION` and the engine still carries MM-002/004/007/008. | Fold into the v2.0.0/v3.0.0 acceptance step; no separate resolver work remains. |

---

## 5. Blocks 1A, 1B, 2, 3 and Batch 4 — what each one actually delivered

| Block / Batch | Scope | PA items | Status | Record |
| :--- | :--- | :--- | :--- | :--- |
| **1A** | Field-level `NOT_APPLICABLE` machinery (`FieldOutcome`, `FIELD_SUBSECTOR_NOT_APPLICABLE`), W11 `v1.0.0` omission safety, `CM-002` derivation, `backlog` derivation | 005, 038 | **COMPLETE** — 55/115 authorised | tracker §16.499 |
| **1B** | `ROCE_CLOSING_PCT` closed derivation with closing-balance policy gate | 037 | **COMPLETE** — 56/115 | tracker §16.500 |
| **2** | Additive `IIPS_INVESTMENT_FUNDAMENTALS_V4` schema + nine `APPROVE` inputs | 001, 002, 007, 012, 013, 015, 019, 024, 048 | **COMPLETE** — 65/115 | tracker §16.501 |
| **3** | Additive `V5` schema + sixteen `IN PRINCIPLE` / `WITH RESTRICTIONS` inputs (`MINUTES` unit, optional classification attributes) | 006, 010, 011, 018, 021, 027, 035, 036, 039, 043, 046, 047, 054, 056, 058, 059 | **COMPLETE** — 80/115 (`059` held at `CONFLICT`) | tracker §16.502 |
| **4 Part A** | `v2.0.0` calibration corrections: `PA-B4-CAL-051`, `PA-B4-CAL-055` (Option 5-A), `PA-B4-CAL-059` | 051, 055, 059 | **APPROVED — implementation unauthorised** | §16.506–§16.510 |
| **4 Part B** | `NOT_APPLICABLE` architecture: `PA-B4-NA-GUARD`, `PA-B4-NA-01..08`, `PA-B4-NA-10` (`NA-09` intentionally unused) | non-PA rows (NA rules) | **APPROVED — implementation unauthorised** | §16.512 |
| **4 Part C** | `PA-B4-A13-ADDENDUM-MANIFEST` Revision 3 (zero barrels `1a`/`2a`, `3a`, `4a`, amended `5a`) | A13 surface | **APPROVED** | §16.515 |
| **4 Part D** | `PA-B4-VER-01`, `PA-B4-QUAL-01` | verification gates | **criteria approved only**; `VER-01` PASS recorded, **`PA-B4-QUAL-01: NOT PASSED (Option Q-1)`** | §16.517 |
| **5** | 25 `HOLD` items | — | **PENDING / EXCLUDED** (policy partly given by `PA-PH-A-06..12`) | register |
| **6** | 7 excluded items | 016, 030, 042, 049, 053, 057, 061 | **4 policy-approved** (`A-16`..`A-19`), **3 pending** (016, 030, 049) | register |

### 5.1 The approved A13 Option A architecture

`PA-B4-A13-01: APPROVED — OPTION A` is the architecture decision that lets `v2.0.0` exist **beside** `v1.0.0` without touching a single pinned file. It is realised, and it is not accepted:

| Element | Approved scope | Present at head | Accepted? |
| :--- | :--- | :--- | :--- |
| Existing tracked files byte-identical | 87 (8 Batch 4 engines) + 54 (5 non-Batch-4 engines) + 22 (`cross-sector/**`) = **163** | yes — no existing `*Engine.ts`, `*Metrics.ts`, `*Decision.ts`, `*-1.0.0.json` modified | yes — `70/70` Stage-2 pins hold by value |
| Additive `v2.0.0` paths | **65** = 32 `*-2.0.0.json` + 33 `*V2.ts` | **32 + 33 present** | **no** — `8/8 CERTIFIED_ENGINES_V2` are `PENDING_VERIFICATION`, `liveQualificationAllowed: false` |
| Optional `indexV2.ts` barrels (Choice C-BARREL-V2-A) | 8 optional | 0 present | n/a (optional) |
| Registry binding | `CERTIFIED_ENGINES` continues to bind `v1.0.0` | unchanged | yes — v2 is not addressable, so no qualification can reach it |

So the architecture is **approved and physically realised, and deliberately unreachable**. That is why every green row above is green against `v1.0.0` only: the qualification path still resolves `v1.0.0`, and `certified()` returns `v1.0.0` for every engine.

---

## 6. Main remaining gaps and next actions

| # | Gap | Size | What would close it | Owner action |
| ---: | :--- | :--- | :--- | :--- |
| 1 | **No approved method** — none remain: every blocked row now carries an approved method awaiting implementation | 0 rows | — | **DA** (closed 2026-12-24) |
| 2 | **Method approved, implementation not granted** — contracts and `v3.0.0` calibration bands absent | 11 rows | A `G-3` implementation grant (contracts + `v3.0.0` calibration) | **DB** |
| 3 | **Batch 4 corrections** — promoted by `PA-B4-QUAL-01` (2026-12-24): `TL-005`, `AU-002`, `MM-002` left the blocked set | 0 rows | — | **DC** (closed 2026-12-24) |
| 4 | **Batch 6 replacements/removals** — the five removals were enacted 2026-12-24 (rows left the required register); replacement sourcing stays ruled out (CR-3) | 5 rows enacted | — | **DD** (enacted 2026-12-24) |
| 5 | **No accepted real-issuer result anywhere** | all 110 | EV corpora + issuer qualification; `EV-1` admitted 2026-12-24 (9/9) — issuer qualification still to run | **DE** (EV-1 capture closed 2026-12-24) |
| 6 | **Sector acceptance-suite gap closed** — `telecom` gained `tests/regression/telecom-acceptance.test.ts` (2026-12-24), the last engine without one | 0 rows | — | **DF** (closed 2026-12-24) |
| 7 | **`v2.0.0` qualification** — `PA-B4-QUAL-01` passed for 3 of 8 (telecom, auto, materials `CERTIFIED`, live-qualifiable); 5 remain `PENDING_VERIFICATION` | 5 engines | Remaining Part D qualification | **DG** |

**Sequencing.** `DA` and `DD` are methodology; `DB`/`DC`/`DG` are implementation-and-acceptance; `DE` is evidence. Only `DE` touches the numeric problem the whole exercise exists to solve, and it is the one item that cannot be done inside this repository.

---

## 7. Approved, implemented, tested, accepted — the four layers, counted

| Layer | Count | Evidence |
| :--- | :--- | :--- |
| **Approved** | 62 PA items (`001`–`062`) + 19 Phase A rulings (`PA-PH-A-00..12`, `16..21`; `13..15` reserved) + Batch 4 Parts A/B/C | decision record 2026-12-05; Phase A packet §§7–24; tracker §16.503–§16.519 |
| **Implemented** | **110 of 110** inputs have a reproducible source; 65 additive `v2.0.0` paths and 7 additive `v3.0.0` paths exist | `mapping.ts`, `resolve.ts`, `operatingMetrics.ts`, `fundamentals/types.ts`; `src/sector-engines/**/*V2.ts` |
| **Tested** | `684` tests pass, including W10 mapping/qualification, W11 execution, 10 sector acceptance suites, the pinned Batch 4 `v2` suite and the Phase A suites | `npm test` `718/718`, `test:iid` `1850/1850`, `np12-n4` `51/51`, W11-DC acceptance `34/34`, `tests/validation` `34/34` |
| **Accepted** | **0 inputs** with an accepted real-issuer result. `1` engine (`sector.banking`) is qualified on **synthetic certified fixtures**; `0` real issuers qualify; `operatingMetricRecords: 0` | W11 execution record; S4-R6 census; Stage-4 readiness 3/13 sectors |

**Reading the greens.** A green row is a row whose *plumbing* is finished. It says nothing about whether any Indian company has ever produced a qualifying figure for it. No row is red: the last one (`TL-002`) closed with the EV-1 admission of 2026-12-24; the acceptance gap is programme-wide and is not visible in the colour at all.

---

## 8. Validation performed

| # | Check | Command | Result |
| ---: | :--- | :--- | :--- |
| 1 | Registry ↔ CSV ↔ document agreement (110 rows, colour counts, per-sector counts, blocked set) | `npx tsx scripts/w10-reconciliation-check.ts` | **PASS** — 110 required · 110 authorised · 0 blocked (0 `UNMAPPED` + 0 `CONFLICT`) · G 89 / A 21 / R 0 in both artefacts |
| 2 | Negative control on the same checker | a copy of the CSV with one colour flipped and one row dropped | **FAIL as intended** — colour-set mismatch and row-count mismatch |
| 3 | TypeScript | `npm run typecheck` | clean |
| 4 | Roster lint | `npm run lint:rosters` | **PASS** — 19 rosters, 0 failed |
| 5 | Suite | `npm test` | **718 / 718 pass** |
| 6 | Batch 5 package consistency | `npx tsx scripts/w11-da-b5-check.ts` | **PASS** — 122 checks |
| 7 | Evidence ↔ engines ↔ pin proposal (`v3.0.0`) | `npx tsx scripts/w11-dc-check.ts` | **PASS** — reconciliation, evidence, pin manifest and tracker agree |
| 8 | Acceptance suite (`v3.0.0`) | `npx tsx --test tests/regression/w11-dc-v3-engine-acceptance.test.ts` | **34 / 34 pass** |

The checker is deliberately blind to *why* a row has its colour. It proves only that the registry, the CSV and the document publish the same numbers; the colour rules are §0 and the governance record is §3 and §5.

---

## 9. Status

- **Read-only reconciliation, one recorded promotion.** The only registry change since publication is the EV-1 TL-002 promotion (2026-12-24, `CONFLICT → MAPPED` in `mapping.ts`); no engine, calibration, contract, pin or certification state was changed.
- **Head:** `ea9c99c` (the `W11-DB` record; `2b94fcbe` — the `b4031d72` named in the request is its parent — was the head when this reconciliation was first published). Re-published by the `W11-DC` documentation commit, which changes no count. Branch `arena/04f25b84-iips-review-recovered`; PR **#699** OPEN, unmerged.
- **Totals:** 110 REQUIRED — **94 GREEN**, **16 AMBER**, **0 RED**. 110 authorised, 0 blocked (`0 UNMAPPED + 0 CONFLICT`), 13 engines with no structural blocker. (The `116 / 58 / 37 / 21` figures first published here are preserved as history in §3.4.)
- **The honest caveat, repeated once:** not one input has an accepted real-issuer result. GREEN is plumbing, not proof.
