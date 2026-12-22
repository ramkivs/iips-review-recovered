# W11-Q9 — Technology subsegment→multiple table: family decision for the eight non-`it-services` subsegments (R-09 decision-level input) — 2026-12-21

**Status:** PHASE-0 GOVERNANCE ONLY. Families decided; **no code change, no calibration edit, no v3 design, no corpus work** in this act. The numeric band table lands with the future `technology-calibration-3.0.0` act (`CR-6`).
**Parents:** [W11-DC-Q1-Q9-DECISION-RECONCILIATION-2026-12-04.md](W11-DC-Q1-Q9-DECISION-RECONCILIATION-2026-12-04.md) §3.4 residue **`R-09`** · PA 044 (`HOLD`, verbatim 2026-12-05: *"Specify the applicable EV/revenue multiple by subsector."*) in [W10-62-INPUT-PA-DECISION-RECORD-2026-12-05.md](W10-62-INPUT-PA-DECISION-RECORD-2026-12-05.md) §4.9 · `W11-DB` implementation record ([W11-DB-BATCH5-IMPLEMENTATION-2026-12-04.md](W11-DB-BATCH5-IMPLEMENTATION-2026-12-04.md), tracker §16.443; PR #699 merged 2026-12-09) · reconciliation row `sector.technology::evRevenue`.
**Operator sign-off:** 2026-12-21 — **Decision 2, Option A (family-by-economics), bundled with the `tech-enabled-services` selector-vocabulary fix.**

## 1. R-09 input spec (quoted from W11-DC §3.4)

For each subsegment the owner must supply: *(a)* the multiple family — `EV/EBITDA` or `EV/Revenue`; *(b)* the band source when the frozen `TM-004` `8 / 12 / 16` thresholds do not fit the chosen family; *(c)* any additional EV-bridge component the family requires. *"Any subsegment left blank stays refused, which is a stable state, not a broken one."*

## 2. Decision — the family table (all eight supplied; none left blank)

| Subsegment | Multiple family | Band source | EV bridge |
|---|---|---|---|
| `software-saas` | **`EV/Revenue`** | new revenue-multiple band table — **to be ratified in the future `technology-calibration-3.0.0` act** | see §3 |
| `digital-platforms` | **`EV/Revenue`** | same new table | see §3 |
| `internet-consumer-tech` | **`EV/Revenue`** | same new table | see §3 |
| `cybersecurity` | **`EV/Revenue`** | same new table | see §3 |
| `semiconductors` | **`EV/EBITDA`** | frozen `TM-004` as-is (`technology-calibration-1.0.0.json`: `lt 8 → 90 / 8–12 → 75 / 12–16 → 60 / gte 16 → 40`) | see §3 |
| `electronics-hardware` | **`EV/EBITDA`** | frozen `TM-004` as-is | see §3 |
| `data-infrastructure` | **`EV/EBITDA`** | frozen `TM-004` as-is | see §3 |
| `tech-enabled-services` | **`EV/EBITDA`** | frozen `TM-004` as-is | see §3 |

Rationale: margin-carrying / asset-carrying subsegments (semis, hardware, data infrastructure, tech-enabled services) carry meaningful EBITDA, so the existing EBITDA-scale table applies without a new band source; growth/margin-light subsegments (SaaS, digital platforms, internet consumer tech, cybersecurity) are conventionally valued on revenue, and applying `TM-004`'s EBITDA-scale turns to them would be a unit mismatch — exactly the misapplication `mapping.ts` evRevenue `calibration` note refuses today.

`it-services` (+ aliases `it-services-export`, `software-services`, `technology-services`) is unchanged: `EV/EBITDA` via `EV_TO_TRAILING_EBITDA_X` (PA 044 / W11-DB Option A).

## 3. R-09 item (c) — EV bridge

No new components are required by either family. The bridge stays the approved `W11-DA-B5` Option-A build: **R-6 price × `SHARES_OUTSTANDING`** (no diluted fallback, `PA-PH-A-05`) **+ W07 net debt + minority interest + preference capital**, refusing `EBITDA ≤ 0` for the `EV/EBITDA` family. Any family-specific addition discovered at the calibration act must be declared there before ratification.

## 4. R-09 item (b) — band-source governance

`technology-calibration-1.0.0` is **frozen** — the revenue-multiple band numbers are **not** decided in this act. They are an explicit input to the future `technology-calibration-3.0.0` act, governed by `CR-6` / `FROZEN_CALIBRATION_CHANGE_POLICY.md`, and must be ratified there before any `EV/Revenue` row resolves. Until ratification, the four `EV/Revenue` subsegments stay refused — the stable state.

## 5. Bundled fix — `tech-enabled-services` selector vocabulary

**Defect recorded:** the qualification closed-vocabulary at `mapping.ts:2532-2541` (`subsector([...])`) carries **8 literals and omits `tech-enabled-services`**, while `technology-calibration-1.0.0.json` segments (9, incl. `tech-enabled-services` with weights `[0.25, 0.15, 0.20, 0.25, 0.10, 0.05]`), the golden-reference fixtures, and the evRevenue `notApplicableSubsectors` list all carry it. An issuer classified `tech-enabled-services` therefore fails exact-membership at qualification although the engine can score it.

**Decision:** authorise adding `tech-enabled-services` to the `subsector([...])` enum and aligning the field's `meaning` text — **implemented with the future wave alongside the calibration act** (a `mapping.ts` edit is code; not performed in this act).

## 6. Status of `R-09` and boundaries

- **Decision-level input: SUPPLIED** (all eight families named; band source named; bridge confirmed). **Implementation: DEFERRED** to `technology-calibration-3.0.0` + the v3 wave (`mapping.ts` `applicableSubsectors`/`notApplicableSubsectors`/aliases extension).
- Reconciliation row `sector.technology::evRevenue` keeps colour **`A`** (implemented only for `it-services`); its `reason` is corrected from the stale *"five other subsegments"* to the current **eight** (W11-DC §3.4), and its `remaining_action` now cites this decision.
- **Not done here:** no code, no calibration edit, no v3 design, no corpus, no change to the frozen `W10-62` decision record.
