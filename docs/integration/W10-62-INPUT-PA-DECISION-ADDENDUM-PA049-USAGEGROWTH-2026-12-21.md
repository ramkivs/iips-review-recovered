# W10-62 Input PA Decision — Addendum: PA 049 `usageGrowth` final disposition (de-universalisation) — 2026-12-21

**Status:** PHASE-0 GOVERNANCE ONLY. Decision recorded; **no code change, no v3 design, no corpus work** in this act.
**Parent record:** [W10-62-INPUT-PA-DECISION-RECORD-2026-12-05.md](W10-62-INPUT-PA-DECISION-RECORD-2026-12-05.md) §4.9 item `049` · docket [W10-62-INPUT-PA-DECISION-DOCKET-2026-12-04.md](W10-62-INPUT-PA-DECISION-DOCKET-2026-12-04.md) Section 4.9 · reconciliation row `sector.technology::usageGrowth` in [`field-reconciliation.csv`](artifacts/w10-reconciliation-2026-12-04/field-reconciliation.csv).
**Operator sign-off:** 2026-12-21 — **Decision 1, Option A** of the Phase-0 governance memo for `sector.technology` (`IES-015`).

## 1. Shorthand confirmation (recorded with the decision)

The Wave-3 tracker shorthand **`PA-W11-DE/15`** maps to **PA 049 / PA-PH-A-21** (operator-confirmed 2026-12-21). No `PA-W11-DE` identifier exists in the repository's `PA-W11-*` namespace (which contains `A13-V3-MANIFEST`, `DK-01`, `DW-01`, `EH-01`, `SCORE-01…07/0N`, `VER-01`, `VER-02`); `W11-DE` exists only as the verification-gate workstream name (e.g. `w11-de-check`).

## 2. Decision — Option A: drop from universal `REQUIRED`

- **PA 049 verbatim (2026-12-05):** *"Usage growth is conditional only where meaningful and disclosed. It must not block ordinary IT-services companies."*
- **Disposition (2026-12-21):** `sector.technology::usageGrowth` becomes **`OPTIONAL`** — governance-effective on this date. The qualification denominator for `sector.technology` moves **14 → 13** once the contract flip lands.
  - The *"must not block ordinary IT-services companies"* limb is fully satisfied by Option A: an absent `usageGrowth` can no longer fail qualification.
  - The *"conditional only where meaningful and disclosed"* limb becomes operative **only if** a canonical source is later authorised (§4, Option B reopen condition).
- **Implementation vehicle (deferred to a post-Phase-0 engineering act):** governed mapping/qualification-contract revision under **`CR-5`** (explicit `NOT_APPLICABLE` treatment rather than an artificial score) and **`CR-6`** (version governance — no silent modification of frozen formulas; `FROZEN_CALIBRATION_CHANGE_POLICY.md`) — exactly the vehicle named in the parent record §4.9. Concretely: `iips-platform/src/investment/qualification/mapping.ts` (`usageGrowth`, currently line 2729) `requirement: 'REQUIRED' → 'OPTIONAL'`.
- **Scoring safety (already true — cited, not changed here):** `TechnologyScoreEngine.ts:81-82` computes the growth pillar as `renorm(pair(TM-002, 0.40), pair(TM-012, 0.35), pair(TM-009, 0.25))` — a missing `TM-012` already drops out via `renorm()`, so the demotion cannot distort scoring. `TM-012` band family and `technology-calibration-1.0.0` remain untouched (`CR-6`).
- **Reconciliation effect:** `field-reconciliation.csv` row `sector.technology::usageGrowth` moves **`R → A`** (decision final, contract flip pending) — deliberately **not `G`**, because `G` requires `implemented · tested`.

## 3. What this addendum does NOT do

No `mapping.ts` / `qualify.ts` edit · no calibration or scoring change · no v3.0.0 design · no corpus/intake work · no change to the frozen `W10-62-INPUT-PA-DECISION-RECORD-2026-12-05.md` (dated records are preserved verbatim per the `W11-DA` precedent; this addendum sits alongside it).

## 4. Option B — reopen condition (not approved now)

Conditional scope under **`PA-PH-A-21`** (additive `V6` schema) may be reconsidered **only when both** hold:

1. a canonical, reproducible usage-growth source is authorised — the W10 matrix currently records *"none established — no canonical usage-growth metric; none — no mapping authorized"*; **and**
2. `PA-PH-A-21`'s scope (*"Additive `V6` schema typing only `PA-PH-A-01..20` items"*, [W10-PHASEA-IMPL-AUTHORITY-DECISION-PACKET-2026-12-04.md](W10-PHASEA-IMPL-AUTHORITY-DECISION-PACKET-2026-12-04.md) L137) is amended to admit a `PA 049` item.

Until then, `usageGrowth` is governed as **non-blocking absent**, and any future conditional-`REQUIRED` scope is a fresh PA decision.

## 5. Implementation landing (2026-12-22) — executed, with one gate-driven deviation

The contract flip landed in the same governed revision as the D3 wave: `mapping.ts` now carries
`requirement: 'OPTIONAL'` for `usageGrowth` (with `FieldRequirement` gaining `'OPTIONAL'`,
a requirement-aware resolver message, and the renderer label `OPTIONAL (never blocks)`), the W10 matrix
doc was regenerated, and the technology denominator is **13** — structurally-unblocked engines moved
**7 → 8**.

**Deviation (gate-enforced):** the addendum's §2 predicted the reconciliation row would move
`R → A`. The reconciliation gate binds its CSV rows 1:1 to the registry's **REQUIRED** set, so an
optional input has no row there to colour: the `sector.technology::usageGrowth` row was **removed**
from `field-reconciliation.csv` (116 → 115 rows; blocked 12 → 11 = `5 UNMAPPED + 6 CONFLICT`;
R 12 → 11), the document's field tables, rosters, totals, §3.3 and §4.10 were updated to match, and
the gate's constants and negative-control suite were re-baselined. The colour `R → A` is therefore
recorded as a **scope-exit from the required register**, which is the same governance outcome the
colour change was standing in for — the row can never be `G`, and it is no longer `R`.

Verified by `w10-reconciliation-check` PASS, `w10-reconciliation-negative-control` 8/8, and the
18/18 qualification harness record at
`evidence/real-issuer/A1-INFOSYS-SUBSEGMENT-2026-12-22/runs/06-verification.txt`.
Option B remains closed exactly as §4 states.
