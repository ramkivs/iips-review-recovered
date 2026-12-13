# W11-DN — G-3 Scope Establishment and Disposition Register

**Date:** 2026-12-08
**Baseline:** `a74e7ad` · branch `arena/04f25b84-iips-review-recovered` · PR #699 OPEN, unmerged
**Scope of this document:** establish the authoritative `G-3` scope from repository evidence, reconcile the
12-item count, classify every item, and record the disposition. **No `G-3` content is implemented by this
register**, for the reason recorded in §5.

> **Update — `W11-ED` (2026-12-08).** **Row #6 is complete.** `G-3.Utilities::peRatio` moved
> **`CONFLICT → DERIVED`** on `PE_RATIO_X`: the descending ladder `<12→90 / 12–18→75 / 18–25→55 / >25→30`
> is implemented in `UtilitiesScoreEngineV3` + `utilities-calibration-3.0.0.json`, pinned as A13 **Revision 6**.
> Boundaries are `PA-PH-A-05 §11.1(5)`; the four **scores** are the separate decision **`PA-W11-SCORE-04`**
> — `PA-PH-A-05` withheld them and did not approve them. `DERIVED` rather than `MAPPED` because a
> derivation-sourced row cannot lawfully be `MAPPED` (asserted in `w10IssuerEngineMapping`). **`G-3` is now
> 4 of 12.** Engine remains `PENDING_VERIFICATION`; nothing is certified or routable. See `W11-ED`.
>
> **Update — `W11-EB` (2026-12-08).** `G-3.Utilities` was **granted** for row #6 only
> (`PHASEA-IMPL-G3-UTILITIES-PERATIO-V3`), but implementation **stopped before any scoring artefact**:
> the grant's band scores **ascend** (`>25× → 90`) while this register's item and every v3 valuation
> family **descend** (cheap = best), and the row exists to remove the "normal utility scores the floor"
> defect. **Row 6 stays `CONFLICT`; `G-3` remains 3 of 12.** Only the four score integers are open —
> boundaries, formula and refusal behaviour are approved. Selector dependency was investigated and
> does **not** block this row. See `W11-EB`.
>
> **Update — `W11-EA` (2026-12-08).** **Next `G-3` tranche ranked: #6 `sector.utilities::peRatio`**, the smallest
> remaining item — bands **already approved** (`PA-PH-A-05`, `UM-PE-RATIO`), no evidence corpus needed, one blocking
> row. **Telecom `TL-006` is second** only because its sector partner `TL-002` needs `EV-1` (0 of 9). **No
> `UtilitiesEngineV3` exists**, so the tranche needs a **grant** — **requested only, not granted, not assumed.** Also
> recorded: the governed operator-intake path is **hospitality-only** and fixes its archive under
> `evidence/real-issuer/`, which conflicts with the no-commit rule — see `W11-EA` Part A. **`AU-002` still
> `CONFLICT`; no `G-3` or GRA movement.**
>
> **Update — `W11-DZ` (2026-12-08).** The Auto `AU_CAPACITY_UTILISATION` evidence attempt **did not produce an
> admitted dataset**. Disclosures exist (Eicher FY26: capacity ~1.46 mn, production 12,41,256, apparent ~90%
> utilisation), but **W05 admissibility fails closed** on two counts: the closed `ACQUISITION_METHODS` set forbids
> claiming `MANUAL_PERSONAL_LOCAL` for automated retrieval, and no ADMITTED source-rights declaration exists
> (`status: UNKNOWN`). **`Q-GAP-4` NOT reduced.** Next action is a human-operator capture.
> **`AU-002` still `CONFLICT`. No `G-3` or GRA movement.** See
> `W11-DZ-AUTO-AU002-EVIDENCE-ACQUISITION-BLOCKER-2026-12-08.md`.
>
> **Update — `W11-DY` (2026-12-08).** The `AU-002` qualification prerequisites were investigated. **Both gates are
> already closed:** `PA-B4-VER-01` is **`PASS`** (2026-12-04) and `PA-B4-QUAL-01` was **decided Option Q-1
> `NOT PASSED`** (`§16.521`) — so Instrument B is blocked by a **decided refusal**, not a pending queue. All `8`
> `CERTIFIED_ENGINES_V2` entries remain `PENDING_VERIFICATION` with `liveQualificationAllowed: false`.
> **Next executable step is evidence work:** one filing-backed `AU_CAPACITY_UTILISATION` dataset (Phase C,
> Auto-scoped). **`AU-002` still `CONFLICT`; no `G-3` or GRA movement.** See
> `W11-DY-AU002-QUAL-VER-GATE-INVESTIGATION-2026-12-08.md`.
>
> **Update — `W11-DX` (2026-12-08).** **`AU-002` bands CONFIRMED** as **`PA-W11-SCORE-04`**
> (`IRR-W11-SCORE-04-AU002-BAND-CONFIRMATION-2026-12-08`) — the `PA-B4-CAL-055` ladder
> `<60/60–<75/75–<85/≥85 → 40/60/75/90` stands as the method of record, on **six realised ICRA annual
> observations** (FY2017–FY2022). The three projected values are **excluded** from the historical count, and
> **issuer-level and supplier-level validation remain OUTSTANDING**. **`AU-002` remains `CONFLICT`; `AU-007`
> remains `UNMAPPED`; two blocked REQUIRED rows; no `G-3` or GRA movement.** See
> `W11-DX-AU002-CAPACITY-UTILISATION-METHODOLOGY-CONFIRMATION-2026-12-08.md`.
>
> **Update — `W11-DW` (2026-12-08).** `AU-002` was investigated. **Its bands were already approved** by
> `PA-B4-CAL-055` and are already shipped in `automobile-calibration-2.0.0.json`; it reads `CONFLICT` only because
> `mapping.ts` is pinned to frozen `v1.0.0`. **`SD-3` is the wrong instrument** — `AU-002` is absent from the
> packet §6.2 unapproved-bands table. The real blocker is the governed **`v2.0.0` activation + mapping transition**
> (`PA-B4-QUAL-01`/`PA-B4-VER-01`). **Nothing implemented; `AU-002` still `CONFLICT`, `AU-007` still `UNMAPPED`;
> two blocked REQUIRED rows remain.** See `W11-DW-SD3-AUTO-AU002-CAPACITY-UTILISATION-BAND-PROPOSAL-2026-12-08.md`.
>
> **Update — `W11-DV` (2026-12-08).** **The `SD-6` Auto row is DECIDED.** `PA-W11-SCORE-03`
> (`IRR-W11-SCORE-03-SD6-AUTO-PILLAR-WEIGHTS-2026-12-08`) approved the six Auto `v3.0.0` top-level pillar weights —
> `quality 0.22 · growth 0.18 · risk 0.20 · profitability 0.20 · capitalEfficiency 0.10 · valuation 0.10 = 1.00`,
> with `profitability = 100% AU-004`. **This closes a methodology row only.** It grants **no** `G-3.Auto`
> implementation authority, does **not** decide the per-segment weight maps, does **not** touch `AU-002` (still
> `CONFLICT`), and leaves Telecom/Materials `SD-6` rows open. **`sector.auto` is still not policy-clean.**
> See `W11-DV-SD6-AUTO-PILLAR-WEIGHT-METHODOLOGY-DECISION-2026-12-08.md`.
>
> **Update — `W11-DU` (2026-12-08).** The `SD-6` Auto row was verified in detail and `W11-DT` was **corrected** on two
> points: Auto has **six** pillars (not five), and the `oem`/`supplier` weight maps are **not** uniform
> (`supplier` moves 0.03 from `growth` to `quality`, though the engine never reads them). Verified weights:
> `0.22 / 0.18 / 0.20 / 0.20 / 0.10 / 0.10 = 1.00`. **Option A is proposed, not approved; no implementation
> authority created.** See `W11-DU-SD6-AUTO-PILLAR-WEIGHT-VERIFICATION-2026-12-08.md`.
>
> **Update — `W11-DT` (2026-12-08).** `G-3.Auto` / `SD-6` / `AU-007` was investigated. **`sector.auto` is **not**
> one of the twelve below** — it carries no `HOLD` row. `AU-007` is a Batch 6 **rejection** (`REJECT CURRENT
> METRIC`) and `AU-002` a Batch 4 **approval** (`APPROVE CORRECTION IN A VERSIONED RELEASE`); both are `RED` but
> neither is in the `G-3` queue. `SD-6`'s Auto row was **open at the time of writing** — since **DECIDED** by
> `PA-W11-SCORE-03` (`W11-DV`, 2026-12-08) — and **`AU-002` is a second, unanticipated blocker** that survives that
> decision: no grant for `AU-007` can make `sector.auto` policy-clean.
> See `W11-DT-SD6-AUTO-AU007-READINESS-ASSESSMENT-2026-12-08.md`. **Nothing implemented; counts unchanged.**
>
> **Update — `W11-DS` (2026-12-08).** `G-3.Capital-Markets` / `CM-001` is **COMPLETE**. `PA-W11-SCORE-02`
> (`IRR-W11-SCORE-02-CM001-AUM-BANDS-2026-12-08`) approved the `INR_CRORE` AUM ladder, and it is implemented:
> `CM-001` is `MAPPED`, the `v3.0.0` engine and calibration ship `PENDING_VERIFICATION`, and 22 targeted tests
> pass. **`G-3` is 3 of 12.** Recorded in §2.6. `EV-3` is **not** certified by this — see that section.
>
> **Update — `W11-DQ` (2026-12-08).** The `SD-3` gap for `CM-001` now has a **reviewable proposal**:
> `W11-DQ-SD3-CAPITAL-MARKETS-AUM-BAND-PROPOSAL-2026-12-08.md` recommends `INR_CRORE` bands
> `<50,000:40 / 50,000–2,00,000:60 / 2,00,000–5,00,000:75 / ≥5,00,000:90` on a 46-AMC Q4 FY25 `QAAuM` corpus.
> **It is a proposal, not authority** — no band is active, `CM-001` remains `CONFLICT`, and `G-3` remains 2 of 12.
> One PA decision (§10 of that document) makes the row implementable.
>
> **Update — `W11-DP` (2026-12-08).** `G-3.Capital-Markets` / `CM-001` was **requested and assessed, and found
> `BLOCKED`** — `PA-PH-A-08` approves the method but explicitly withholds every AUM band boundary and score
> (`§14.1` Numeric Scope Limit; `§14.2` implementation authority ZERO). **No grant was recorded.** See
> `W11-DP-G3-CAPITAL-MARKETS-READINESS-ASSESSMENT-2026-12-08.md` and §2.4 below.
>
> **Update — `W11-DO` (2026-12-08).** The `G-3.Materials` tranche has since been granted and implemented:
> `MM-004` and `MM-008` (items 11 and 12 below) are **complete**. `G-3` status is **2 of 12**. The grant and its
> evidence are recorded in `W11-DO-G3-MATERIALS-GRANT-2026-12-08.md`; §2.1 carries a per-item status column and
> §2.3 records the completion. The analysis below is preserved unchanged as the state at `a74e7ad`.

---

## 1. Result

| # | Question | Answer |
| :-- | :--- | :--- |
| 1 | Is the 12-item count correct? | **Yes** — 12 `HOLD` rows of the 21 RED inputs; `12 + 3 + 6 = 21` reconciles |
| 2 | Is `G-3` authorised? | **No.** Three independent records agree: `G-3` was never granted |
| 3 | Can any of the 12 be implemented today? | **No** — every one requires an ungranted `G-3.<sector>` authority |
| 4 | Is the Telecom assessment the same scope? | **No** — separate, and itself ungranted; see §6 |
| 5 | Is the earlier `G3` (Gate 3, IPD) the same scope? | **No** — different repository, different gate, different subsystem; see §6 |
| 6 | Were any items completed? | At `a74e7ad`: **0 of 12** — see §5. After `W11-DO` (2026-12-08): **2 of 12** (`MM-004`, `MM-008`) |
| 7 | What did this pass produce? | An authoritative register, one documentation defect corrected, one blocker-precision fix |

**At `a74e7ad`, 0 of 12 implemented; the binding constraint was missing authority, not missing work.** §5 sets
out why implementing any of them from that position would have fabricated the very evidence the record exists
to protect. **The constraint has since been relieved for one sector:** the `G-3.Materials` grant (`W11-DO`,
2026-12-08) authorised exactly `MM-004` and `MM-008`, and both are now implemented and evidenced — **2 of 12**.
The remaining 10 are unchanged and still blocked on their own ungranted authority, including the two other
Materials `HOLD` rows (`MM-002`, `MM-007`), which the grant deliberately excluded.

---

## 2. The authoritative 12

Source of truth: `docs/integration/artifacts/w10-reconciliation-2026-12-04/field-reconciliation.csv`
(the registry `scripts/w10-reconciliation-check.ts` validates against the published document).
Filter: the 21 `colour = R` rows, partitioned by the `PA nnn` status in the `authority` column.

| PA status | count | disposition bucket | complete |
| :--- | ---: | :--- | ---: |
| `HOLD` | **12** | **`G-3` implementation queue** | **2** |
| `APPROVE CORRECTION IN A VERSIONED RELEASE` / `APPROVE WITH RESTRICTIONS` | 3 | Batch 4 / Batch 3 approved-not-implemented | 0 |
| `REJECT CURRENT METRIC` / `REJECT AS UNIVERSAL REQUIREMENT` | 6 | Batch 6 rejections pending enactment | 0 |
| **total** | **21** | published baseline `58 / 37 / 21`; live `60 / 37 / 19` after `W11-DO` | **2** |

This matches `W11-DB` §7 verbatim: *"The remaining 21 split as **12** approved-but-unimplemented (`G-3`
territory), **3** Batch 4 approved-not-implemented, **6** Batch 6 rejections pending enactment."*

### 2.1 Item register

`policy` = the PA act that approved the **method**. `authority` = the PA status of the **input**.
Every row is `HOLD` on the input; the method is approved where noted. That combination is exactly what
"approved but unimplemented" means here.

| # | engine | input | status | approved method (`policy`) | what implementation needs | `W11-DO` |
| --: | :--- | :--- | :--- | :--- | :--- | :--- |
| 1 | `sector.insurance` | `IM-007` Expense ratio | UNMAPPED | `PA-PH-A-07` → `IM_EXPENSE_RATIO_PCT` | v3 insurance engine + v3 bands (frozen transform is an unauthorised `100 − 2x`) | | — |
| 2 | `sector.capital-markets` | `CM-001` AUM | **MAPPED** (was CONFLICT) | `PA-PH-A-08` → `CM_AUM`, values by **`PA-W11-SCORE-02`** | **done** — v3.0.0 engine + approved `INR_CRORE` ladder `<50,000:40 / 50,000–2,00,000:60 / 2,00,000–5,00,000:75 / ≥5,00,000:90` | **✅ complete** | — |
| 3 | `sector.energy` | `roce` | CONFLICT | `PA-PH-A-06` → `ROCE_CLOSING_PCT` | v3 energy engine + `EM-ROCE` bands | | — |
| 4 | `sector.energy` | `fcfYield` | CONFLICT | `PA-PH-A-03` → `FCF_YIELD_MCAP_PCT` | v3 engine; `EM-FCF-YIELD` bands unimplemented | | — |
| 5 | `sector.energy` | `evEbitda` | CONFLICT | `PA-PH-A-06` → `EV_TO_TRAILING_EBITDA_X` | v3 engine + energy bands | | — |
| 6 | `sector.utilities` | `peRatio` | **DERIVED** | `PA-PH-A-05` (boundaries) + `PA-W11-SCORE-04` (scores) → `PE_RATIO_X` | **COMPLETE** `PHASEA-IMPL-G3-UTILITIES-PERATIO-V3` (`W11-ED`): `UM-PE-RATIO` `<12→90 / 12–18→75 / 18–25→55 / >25→30`, `UtilitiesScoreEngineV3`, A13 Rev 6 | `g3-utilities-peratio` 53/53 | ✅ |
| 7 | `sector.consumer` | `fcfYield` | CONFLICT (v1.0.0 mapping row, unchanged) | `PA-PH-A-03` | **closed by removal** — `PA-W11-DK-01` D-3 removed it from the `v3.0.0` scored path (a yield read through a growth table is not a band); `capitalEfficiency` reports `NOT_APPLICABLE` and `CM-R1` is `CLOSED` at a structural zero. No v3 band family exists or is claimed | `g3-consumer-fcfyield-disposition` | ✅ disposition closed; no band family created |
| 8 | `sector.consumer` | `peRatio` | **DERIVED** (was CONFLICT) | `PA-PH-A-05` + `PA-W11-DK-01` D-4 → `PE_RATIO_X` | **done** — `CM-009-valuation` `<12→90 / 12–20→75 / 20–32→60 / >32→40`, replacing the withdrawn `CM-003-leverage` cross-wiring that scored a P/E of 1.0 as 90. `CM-R2` `CLOSED` | `g3-consumer-peratio` 15/15 | ✅ |
| 9 | `sector.telecom` | `TL-002` Subscribers | CONFLICT | `PA-PH-A-12` | v3 engine + **`EV-1` nine observations (0 of 9 assembled)** | | — |
| 10 | `sector.telecom` | `TL-006` FCF yield | UNMAPPED | `PA-PH-A-04` → `TELECOM_FCF_YIELD_MCAP_PCT` | v3 engine + telecom v3 bands | | — |
| 11 | `sector.materials` | `MM-004` ROCE | **DERIVED** (was UNMAPPED) | `PA-PH-A-06 §12.1(4)` → `ROCE_CLOSING_PCT` | **done** — v3.0.0 engine + `MM-004` bands `<8 / 8–14 / 14–20 / ≥20 %` | **✅ complete** |
| 12 | `sector.materials` | `MM-008` Valuation | **DERIVED** (was UNMAPPED) | `PA-PH-A-06 §12.1(4)` → `EV_TO_TRAILING_EBITDA_X` | **done** — v3.0.0 engine + subsegment bands (`steel`/`aluminium` vs `cement` vs `diversified`) | **✅ complete** |

### 2.3 `W11-DO` completion record — `G-3.Materials`, 2 of 12

Grant: `W11-DO-G3-MATERIALS-GRANT-2026-12-08.md`, authority `PA-PH-A-06 §12.1`, scope **exactly**
`MM-004` + `MM-008`. Tracker §16.469.

| item | implementation | evidence |
| :--- | :--- | :--- |
| `MM-004` | `MaterialsScoreEngineV3` + `materials-metals-calibration-3.0.0.json`; ladder `<8:40 / 8–14:60 / 14–20:75 / ≥20:90` bound to `ROCE_CLOSING_PCT` under the closing-balance gate | 32 targeted tests · A13 pin `bd4e1a78…` (engine), `b5d0b779…` (calibration) · Rev 4 manifest `d55d7faf…` |
| `MM-008` | subsegment ladders: steel & aluminium `<5:90 / 5–7.5:75 / 7.5–10:55 / ≥10:35`; cement `<8:90 / 8–12:75 / 12–16:55 / ≥16:35`; diversified `<5:90 / 5–8:75 / 8–11:55 / ≥11:35` | same suite · `MM-008` refuses without a declared subsegment |

**Not granted, not touched:** the other 10 items, and specifically the two remaining Materials `HOLD` rows —
`MM-002` (Batch 3) stays `CONFLICT` and `MM-007` (Batch 6, rejected inverted-quartile) stays `CONFLICT`. The
seven sector engines not named in the grant were not modified. No calibration or band for telecom, energy or
utilities was created. Certification is **not** claimed: both rows are implemented and evidenced, the engine is
`PENDING_VERIFICATION`, `routingEligible:false`, and the verification gate remains `NOT PASSED — GATE NOT
ENTERED` with `E-06` blocking.

### 2.4 `W11-DP` assessment record — `CM-001` requested, BLOCKED

On 2026-12-08 the user authorised the `G-3.Capital-Markets` tranche for **`CM-001` only**, expressly conditioned
on verification that "approved methodology, band definitions, dependencies and implementation requirements are
complete."

**That verification failed, and no grant was recorded.** The precise gap:

| Requirement | Status | Authority |
| :--- | :--- | :--- |
| Metric definition (`CM_AUM`, `INR_CRORE`) | **approved** | `PA-PH-A-08` item 1 |
| Source discipline (FY-end Q4 `QAAuM`, AMC SEBI filings; no `amfiindia.com`) | **approved** | `PA-PH-A-08` items 2–3 |
| `§5.2(3)` override for non-AMC `NA` | **approved** | `PA-PH-A-08` item 6 |
| **AUM band boundaries (INR crore)** | **NOT APPROVED** | `§14.1` Numeric Scope Limit — "not specified ... require supporting evidence or a separate authority decision" |
| **AUM band scores** | **NOT APPROVED** | as above |
| **Non-AMC subsegment enumeration** | **NOT APPROVED** | `§14.1` — bounded by `franchise = 100% CM-006` only; "requires evidence-based confirmation under a separate decision" |

`PA-PH-A-08 §14.2` states implementation authority is **ZERO** for exactly these items. The input's own decision
record (`W10-62-...-2026-12-05`, `004`) keeps `CM-001` on **`HOLD`**: *"AUM scoring bands are defective. Require
corrected, versioned calibration."* The Phase A dependency table names the same gap: `G-3.CapitalMarkets` requires
**`SD-3` AUM bands decided (`EV-3`)**.

**Consequence, and why no grant was written:** the band numbers *are* the deliverable — a
`capital-markets-calibration-3.0.0.json` would contain almost nothing else. Recording the grant without them
would have produced a tranche that could not be executed, and inferring them would have manufactured scoring
policy. The register therefore records the blocker rather than a grant.

**Unblock condition:** one further authority decision fixing (a) INR-crore band boundaries, (b) their scores, and
(c) the non-AMC subsegment list. Then `CM-001` executes on the proven `W11-DO` pattern. Full evidence:
`W11-DP-G3-CAPITAL-MARKETS-READINESS-ASSESSMENT-2026-12-08.md`.

### 2.6 `W11-DS` completion record — `G-3.Capital-Markets`, 3 of 12

Authority: **`PA-W11-SCORE-02`** / `IRR-W11-SCORE-02-CM001-AUM-BANDS-2026-12-08` (2026-12-08), recorded in
`W11-DR-CM001-AUM-BAND-METHODOLOGY-DECISION-2026-12-08.md`. Scope: **`CM-001` only**.

| Dimension | Status |
| :--- | :--- |
| **Methodology** | ✅ **APPROVED** — `PA-W11-SCORE-02`, exact thresholds and scores preserved from the user decision |
| **Implementation** | ✅ **COMPLETE** — `capital-markets-calibration-3.0.0.json`, `CapitalMarketsCalibrationV3.ts`, `CapitalMarketsScoreEngineV3.ts`; `CM-001` `CONFLICT → MAPPED`; A13 Revision 5, 15 pins |
| **Tests** | ✅ 22 targeted (`g3-capital-markets-cm001`), including the six mandated boundary values |
| **`EV-3` corpus** | ❌ **NOT COMPLETE** — one quarter, AMFI-aggregated. Five boundary-adjacent issuers (Kotak, Axis, Tata, Sundaram, Baroda BNP) still require primary SEBI filings over three years |
| **Qualification / certification** | ❌ **NONE** — engine is `PENDING_VERIFICATION`, `liveQualificationAllowed: false`, not routable; gate remains `NOT PASSED — GATE NOT ENTERED`, `E-06` blocking, 0 of 3 engines entered |

**These four rows must not be conflated.** The methodology decision authorises the *numbers*; implementation
applies them; neither certifies the evidence corpus nor qualifies the engine.

**Not granted, not touched:** `CM-002`, `CM-003`, `CM-004`, `CM-005`, `CM-006`, `CM-007`, `CM-008` keep their
existing status and bands; `CM-002`'s `PA-B4-NA-02` treatment is unchanged. No other sector moved. The non-AMC
enumeration is the already-approved `PA-B4-NA-02` list extended to `CM-001` — no subsegment added or removed.

### 2.5 `W11-DQ` proposal record — `SD-3` resolved to *proposal*, not to authority

`W11-DP` found `CM-001` blocked because `PA-PH-A-08 §14.1` withholds every band boundary and score. `W11-DQ`
closes the **evidence** half of that requirement and drafts the **decision** half. It does **not** close the
authority half, and nothing in it is in force.

| `SD-3` requirement | Status after `W11-DQ` |
| :--- | :--- |
| Supporting evidence for band boundaries | **SUPPLIED** — 46-AMC `QAAuM` corpus, Q4 FY25, reproducing the ₹67,42,673 cr industry total; every figure in the proposal recomputes from its Appendix A |
| Reproducible derivation rule | **SUPPLIED** — boundaries anchored on observed discontinuities (1.71× at rank 8→9, 1.44× at 21→22) and tier structure (top-4 = 48.7% of assets) |
| Numeric band scores | **RECOMMENDED** — `40/60/75/90`, re-used from the existing house ladder; **no new score value introduced** |
| Non-AMC `NA` treatment | **RECOMMENDED** — extend the already-approved `PA-B4-NA-02` enumeration to `CM-001` |
| **Formal authority** | **STILL ABSENT** — requires a recorded PA decision; the proposal is addressed to the PA |
| `EV-3` sealed corpus | **STILL INCOMPLETE** — one period, AMFI-aggregated; five boundary-adjacent issuers need primary filings (§7) |

**Net effect on `G-3`:** none. `CM-001` moves from *blocked on evidence and authority* to *blocked on authority
alone*, which is a real reduction in the remaining work but not a completion. The register therefore records
`CM-001` as **proposal ready**, not done.

### 2.7 Why `sector.auto` is outside the twelve (`W11-DT`, 2026-12-08)

A standing W11 request described `G-3.Auto` as one of "the remaining `SD-6` dependencies". **It is not one of the
twelve, and the distinction is load-bearing.**

`W11-DN` §2 defines the queue as the **`HOLD`** rows among the 21 RED inputs — `12 HOLD + 3 APPROVE + 6 REJECT`.
`sector.auto` contributes to the *other two* buckets and to neither of the queue's:

| Row | PA category | Bucket | In the twelve? |
| :--- | :--- | :--- | :--- |
| `AU-007` Capacity / utilisation proxy | `REJECT CURRENT METRIC` (PA 057, Batch 6) | the **6 rejections** — pending *enactment* | **No** |
| `AU-002` Capacity utilisation | `APPROVE CORRECTION IN A VERSIONED RELEASE` (PA 055, Batch 4) | the **3 approvals** — approved-not-implemented | **No** |

Both are RED and both are real outstanding work, but **neither is a `G-3` tranche row**. Enacting the six
rejections and completing the three Batch 4 approvals is tracked separately from the twelve `HOLD` items.
`sector.auto` is nonetheless reachable — `PA-PH-A-18` is a recorded policy act, `PA-W11-SCORE-03` has since
decided the `SD-6` Auto pillar weights, and `G-3.Auto` appears as a roadmap step in
`W10-PHASEA-IMPL-AUTHORITY-DECISION-PACKET` §9 step 5 — which is why the label is used in both senses in the record.
**Working from this register, the `G-3` count of 3 of 12 is unaffected by anything Auto does**, and the `SD-6` Auto
decision changes it by exactly nothing.

### 2.2 Dependency order

The 12 are **not independent**, but the dependency is the same for all of them and it is at the top:

```
G-3.<sector> grant  (ungranted, one per sector)
        │
        ├── v3.0.0 engine + calibration for that sector
        │        └── v3 band family for the approved canonical metric
        │                 └── mapping row flip  (UNMAPPED/CONFLICT → DERIVED/MAPPED)
        │                          └── input turns GREEN
        └── (telecom only) EV-1 nine subscriber observations
```

No item sits at a different level. There is nothing to sequence, because **level 1 is absent for every
one of the eight sectors involved.**

---

## 3. Why the canonical metrics existing is not sufficient

The metrics are already built and specified — this is the part that makes the queue look closable:

| metric | contract record | state |
| :--- | :--- | :--- |
| `IM_EXPENSE_RATIO_PCT` | `operatingMetrics.ts:236` — IRDAI total EoM basis (L-22 / NL-30) | present |
| `CM_AUM` | `operatingMetrics.ts:188` — `INR_CRORE`, `OPERATOR_ENTERED` | present |
| `ROCE_CLOSING_PCT` | present, used by energy + materials | present |
| `EV_TO_TRAILING_EBITDA_X` | present, 6 references | present |
| `PE_RATIO_X` | `operatingMetrics.ts:231` — `× SHARES_OUTSTANDING ÷ NET_PROFIT`, non-positive refused (`PA-PH-A-05`) | present |
| `TELECOM_FCF_YIELD_MCAP_PCT` | 7 references | present |
| `EM-FCF-YIELD` | — | **absent** (energy fcfYield) |

What does **not** exist is the engine that would read them:

```
src/sector-engines/{insurance, capital-markets, energy, utilities, telecom, materials}/scoring/*V3*  →  0 files
```

Six of the eight sectors have **no `v3.0.0` engine at all**, and both remaining sectors (consumer) have
one whose calibration still bands the field to the wrong family. `G-2a` — the grant that flipped the three
band-free rows in `§ 12.8` — authorises *mapping rows and derivations only*, and explicitly **not** "any
band value, any `v3.0.0` file, any engine".

**The `§ 12.8` precedent does not extend to any of the 12.** Those three rows (`industrials::fcfYield`,
`technology::fcfYield`, `utilities::omEfficiency`) were closable because their frozen bands were already
the correct family, so a source could be attached with **no band change**. Every one of the 12 fails that
test:

| input | frozen band family | correct family for the canonical metric | closable under `G-2a`? |
| :--- | :--- | :--- | :--- |
| consumer `fcfYield` | `CM-002-revenue-growth` (2/5/10) | `FCF_YIELD_MCAP_PCT` | **no** — wrong family |
| consumer `peRatio` | `CM-003-leverage` (1.5/2.5/3.5) | `PE_RATIO_X` | **no** — wrong family |
| insurance `IM-007` | `100 − min(100, 2×value)` | `IM_EXPENSE_RATIO_PCT` | **no** — undeclared transform |
| capital-markets `CM-001` | market-share % bands on a ₹cr amount | `CM_AUM` | **no** — magnitude mismatch |
| telecom `TL-002` | 1,000/3,000/6,000 unscaled | canonical is an unscaled count | **no** — scale undeclared |
| materials `MM-004` | `<25 / 25–35 / 35–50 / ≥50` | approved `<8 / 8–14 / 14–20 / ≥20` | **no** — bands differ |

Every remaining item needs a **band or engine change**, which is `G-3.<sector>` and nothing else.

---

## 4. Is any of the 12 implementable without `G-3`?

Checked directly, per item, against the granted authorities (`G-1`, `G-2a`, `G-2b`):

- `G-1` — `V6` contract + guards. **Touches no mapping row, no calibration, no engine.** Excluded by its own text.
- `G-2b` — materials `archetype` row only. **Excluded by its own text** ("any materials engine/calibration edit").
- `G-2a` — mapping rows and derivations, "per PA text". Requires the frozen band family already to be correct. **Fails for all 12** (§3).

**Conclusion: 0 of 12 are implementable under existing authority.** This is not an interpretation — it is
each grant's own exclusion clause applied to each item.

---

## 5. Why not implement anyway

The user's instruction was to implement the approved items. Twelve rows carry an approved *method* and sit
in a queue whose name is "approved but unimplemented". It is worth stating plainly why that still does not
authorise a write here.

**A `HOLD` on the input is not an approval of the change.** Each row reads `PA nnn `HOLD``. The policy act
approved a *metric definition*; the PA status withheld permission to *use it in scoring*. Applying the
policy without the grant means writing a score band that no act authorises — which is precisely the class
of change the whole `PA-PH-A-*` chain exists to prevent, and the reason `PA-PH-A-06` had to be issued
four times over.

Concretely, implementing `MM-004` would require inventing the `<8 / 8–14 / 14–20 / ≥20 %` band values in a
`materials-…-3.0.0.json` that does not exist. Those values *are* approved (`PA-PH-A-06 §12.1(4)`), but the
file that would hold them is a `v3.0.0` calibration artifact, and creating one is `G-3.Materials`. The
distinction is not clerical: a calibration file is what the engine reads to produce a score, and a score
band that was never granted is an unauthorised scoring change wearing an approved metric's name.

**The disciplined outcome is a register that says so**, not twelve writes that make the counts greener
than the evidence supports. §7 records what would make them implementable.

---

## 6. Two other things called `G-3` — neither is this scope

The instruction asked specifically whether the Telecom assessment belongs to this scope. It does not, and
there is a third collision worth recording so the identifier is never ambiguous again.

| identifier | what it is | repository | relation to this queue |
| :--- | :--- | :--- | :--- |
| **`G-3` / `G-3.<sector>`** | per-sector `v3.0.0` implementation grant (`PHASEA-IMPL-G3-<SECTOR>-V3`) | IRR (`iips-platform`) | **the scope** — ungranted, 12 rows waiting |
| **`EV-1` Telecom** | `W10 Phase A` collection of nine subscriber observations for `TL-002` (`PA-PH-A-12`) | IRR | **separate and downstream** — a prerequisite of **one** item (#9), not the scope itself |
| **`G3` / `Gate 3`** | IPD persistence/IPC implementation act (`G3-D2`…`G3-D7`) | **IPD** (read-only) | **unrelated** — different subsystem, different gate, `NOT GRANTED` independently |

### 6.1 Telecom is one row, not a tranche

`EV-1` supports `TL-002` alone. `TL-006` (#10) does not depend on it. And `EV-1` is itself unassembled —
**0 of 9 observations**, with nine policy gaps open, one flagged potentially fatal (`G1`) in the collection
package. So Telecom is *not* "the first tranche ready to go": it is one of the two rows with the **longest**
dependency chain, because it needs a grant, an engine, bands *and* hand-collected evidence from NSE on the
owner's own host.

The packet's `D-5` says Telecom was "selected as the first tranche *in principle*" — a naming decision, not
a readiness finding. Reading it as readiness inverts it.

### 6.2 The IPD `G3` is a different gate entirely

`IIPS-V3-G3-IMPLEMENTATION-AUTHORITY-ACT-2026-10-19-02` authorises IPD `src/persistence/*` and `src/ipc/*`
files. It has no bearing on scoring bands. The IPD repository is **read-only** for this work and is not
checked out in this environment; the boundary is preserved by not attempting to touch it.

---

## 7. What would make the 12 implementable

In dependency order — this is the roadmap, and it is short:

1. **The PA issues one `G-3.<sector>` grant.** The packet fixes the shape: new `*V3*` engine files plus a
   `*-3.0.0.json` calibration for exactly one sector, its approved removals, its **approved bands only**.
   Recommended first sector is **Materials**, not Telecom, for one reason: Materials is the only sector
   where the bands are already approved (`PA-PH-A-06 §12.1(4)`), so the grant is sufficient on its own.
   Telecom additionally needs `EV-1` collected first, and Energy/Utilities/Capital-Markets/Insurance have
   no approved bands at all yet.
2. On grant, implement that sector: engine + calibration + band family + mapping flip, in one tranche.
3. Repeat per sector.

**Items unlockable in the first tranche: 2** (`MM-004`, `MM-008`) — both Materials, both with bands already
approved. That is the cheapest real movement available, and it is the recommended next action.

---

## 8. Defects found and corrected this pass

### 8.1 `MM-004` / `MM-008` said "Batch 5 ruling required" — the ruling exists

`field-reconciliation.csv` `remaining_action` read:

> `MM-004` → "PA 060 HOLD. ROCE contract/bands for materials unimplemented; **Batch 5 ruling required**."
> `MM-008` → "PA 062 HOLD. Valuation binding is v2.0.0-only and not accepted; **Batch 5 ruling required**."

Both are wrong. `PA-PH-A-06 §12.1(4)` states its own scope as *"the four Batch 5 `HOLD` inputs — `020`,
`023`, `060`, `062`"* — so `060`/`062` were ruled, and `W11-DA-B5` already corrected the same misconception
in the methodology report (§29) and the reconciliation document (§156). The CSV was never updated, so it
has been telling the reader that a decision is outstanding when it is not.

This matters beyond tidiness: it is the **only reason** `MM-004`/`MM-008` looked like they had a methodology
dependency. They do not. They have exactly one blocker — the `G-3.Materials` grant — which makes Materials
the cheapest tranche, and the CSV was hiding that.

**Corrected**, with the authority cited inline so it cannot drift back.

### 8.2 `G-3` scope had no single authoritative register

The 12 were referenced in five places (`W11-DB` §7/§8, `W11-DA-B5` §278, tracker §16.443, the
reconciliation §3.3, and the gate's exclusion list) but **enumerated in none of them**. Every reference
re-derived the count from the CSV, and none recorded which 12 rows they were, which policy act approved
each, or what each needs. §2.1 of this document is that register.

---

## 9. Verification

The registry and the published document are reconciled by `scripts/w10-reconciliation-check.ts`, which
asserts the counts agree across all three sources. Adding this register does not touch any registry row,
any mapping file, any calibration, any engine or any test — see §10.

## 10. Boundaries

No `G-3` grant issued or implied. No engine, calibration, band, mapping row, registry entry, dataset or
pin was touched. No certification, registration, routing, live qualification or release. No real-issuer
observation claimed — `EV-1` remains **0 of 9**. The IPD repository was not accessed or modified.
`v1.0.0` engines and calibrations untouched; `70/70` Stage-2 pins hold. **GRA counts unchanged at
`58 / 37 / 21` because no input changed colour** — and no input may change colour without a grant.
