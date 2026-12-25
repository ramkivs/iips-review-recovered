# W10 — Telecom Acceptance-Suite Gap Note (`sector.telecom`, IES-016) — 2026-12-24

> **Status: CLOSED (2026-12-24; doc-hygiene reconciled 2026-12-25).** The gap recorded in §§1–6
> below is **historical** and was discharged the same day in §7: `iips-platform/tests/regression/telecom-acceptance.test.ts`
> exists on `main` and passes **`26/26` tests (`7` `describe` suites + `1` top-level `test`, `0` failed)**.
> The five interim AMBER rows (`TL-001`, `TL-003`, `TL-004`, `TL-006`, `TL-008`) moved **AMBER → GREEN**;
> `TL-002` (`EV-1` admitted `9/9`) and `TL-005` (`PA-B4-QUAL-01` versioned `v2.0.0`/`v3.0.0` `51-A`)
> moved **RED → GREEN** in the reconciliation ledger (`docs/integration/W10-REQUIRED-INPUT-RECONCILIATION-GREEN-AMBER-RED-2026-12-04.md`);
> `TL-007` is `DECLARED_UNUSED` on `v3.0.0` (`v1.0.0` retains its frozen read). Raw `E-06` corpus
> custody lives on `origin/evidence/telecom-intake-raw` (`fb5afa5a066bd4c88d89fbe332da46a6c9cc7503`,
> `18` raw blobs); see `evidence/real-issuer/P3B-GATED-REMEDIATION-2026-12-25/ledger.json` for
> remaining non-doc admission gates (`TL-005` opt-in config, `IDEA` W07 gross-debt extraction, zero-NA guard).

**Original note header (retained verbatim for audit trail):** GAP NOTE (interim sufficiency record). Owner decision batch of 2026-12-24; single-user release
gates — passing tests, fail-closed missing-metric handling, clean versioned contracts. No committee
sign-off is required or implied.**

## 1. The gap, stated exactly

`sector.telecom` is the only registered sector engine with **no sector-specific acceptance suite**:
`iips-platform/tests/regression/` contains `auto-`, `materials-` and `hospitality-` acceptance suites
(auto added 2026-12-23, materials 2026-12-22, hospitality earlier) but **no `telecom-acceptance.test.ts`**.
Every AMBER telecom row therefore carries the acceptance note *"structural tests only — W10/W11 suites plus
the pinned Batch 4 v2 test"*, and reconciliation gap **DF** sizes itself at **5 AMBER rows**.

This note records (a) what the missing suite must assert to protect those five rows, (b) the interim
sufficiency basis while it does not exist, and (c) the exact EV-1 admission gaps that keep `TL-002` RED.

## 2. Current colour state (post-PA 032, 2026-12-24)

| Colour | Rows | Inputs |
| :--- | ---: | :--- |
| 🟢 GREEN | 0 | — |
| 🟡 AMBER | 5 | `TL-001`, `TL-003`, `TL-004`, `TL-006`, `TL-008` |
| 🔴 RED | 3 | `TL-002`, `TL-005`, `TL-007` |
| Required | 8 | |

Live programme totals after the PA 032 consumer-`fcfYield` move: **80 GREEN / 26 AMBER / 9 RED**;
Telecom's own 0/5/3 is unchanged by that move.

## 3. Exact assertions a telecom acceptance suite must add (protecting the 5 AMBER rows)

| Row | Colour now | What the suite must pin (the gap) | Highest-risk clause |
| :--- | :---: | :--- | :--- |
| `TL-001` ARPU (MAPPED) | 🟡 | `TL_ARPU` unit/scale guards, missing-input fail-closed, v1 `TL-001` family boundaries, and the v3.0.0 `TL-001` family as ratified under VR telecom-2026-12-23 (bound 4.8 carried) | a band nudge would move every composite silently |
| `TL-003` revenue growth (DERIVED) | 🟡 | `REVENUE_GROWTH_YOY_PCT` derivation guards (zero/negative base refusal, period matching) and the v3 growth-pillar read | derivation drift changes growth without a status flip |
| `TL-004` EBITDA margin (DERIVED) | 🟡 | `EBITDA_MARGIN_PCT` guards (sign, range, period) and the v3 profitability read | same |
| `TL-006` FCF yield (DERIVED, moved 2026-12-23) | 🟡 | `TELECOM_FCF_YIELD_MCAP_PCT` formula — lease-principal deducted once, spectrum/licence stays in capex, **signed negative FCF carried into the lowest band** — plus the v3.0.0 `TL-006` family `<0 / 0–3 / 3–6 / ≥6 → 40 / 60 / 75 / 90` at every boundary | **highest flip risk**: newest AMBER row, derivation + band pair covered only by `g3-telecom-v3` / `v3-telecom-api` structural tests; it is the first row a suite would move 🟡 → 🟢 (materials and auto precedent) and the first a silent regression would corrupt |
| `TL-008` capex intensity (DERIVED) | 🟡 | `CAPEX_TO_REVENUE_PCT` guards (denominator > 0, range) and the v3 read | same |

The suite must also keep the RED rows' dispositions pinned so they cannot drift while RED:

- `TL-002` — stays `CONFLICT` in the certified v1 contract; `laterVersions[0]` = `3.0.0 / SCORED`
  (v3 bands `TL-002`); admission gated by EV-1 (§4 below).
- `TL-005` — stays `CONFLICT` in v1 (frozen inverted bands); `laterVersions[0]` = `2.0.0 / SCORED`
  under **PA-B4-CAL-051** (`<2.0 → 90, 2.0–3.5 → 75, 3.5–5.5 → 55, ≥5.5 → 30`, `leverageAlert` 5.5x,
  `>=`, fail-closed `invalid-negative-debt-ebitda`) — Batch 4 **RELEASED** for the local v2.0.0 build
  (Decision 1, 2026-12-24); currently pinned by `g3-telecom-v3` and `batch4-v2-engines-and-na-guard`.
- `TL-007` — v3.0.0 **DECOMMISSIONED** (PA-PH-A-17 Option A; `quality = 100% TL-001`); v1.0.0 still
  reads it, so the v1 row stays `UNMAPPED`. Removal test pinned in `g3-telecom-v3`.

## 4. EV-1 / `TL-002` — the exact admission gaps

`EV-1` remains **0 of 9** observations (`admissionState: NOT_ASSEMBLED`, `ev1Admitted: false`).
The collection template and manifest template exist at `docs/integration/artifacts/ev-1-telecom/`.
Policy-gap dispositions recorded in `manifest-template.json` on 2026-12-24:

| Gap | Status | Disposition |
| :--- | :--- | :--- |
| `G1` VLR not issuer-reported | **DECIDED** | Owner decision 2026-12-24: capture India-only active subscribers on the VLR basis (D3); the filing's VLR disclosure is the accepted measure. |
| `G5` India-only vs `CONSOLIDATED` | **PROPOSED** (default) | Admit the India-only VLR scope of D3 as a **declared deviation** from `requiredStatementScope 'CONSOLIDATED'`, recorded per observation in `checks.indiaOnlyScope`; the statement policy itself is not restated. |
| `G8` no admission schema | **PROPOSED** (default) | Admit **`iips-ev-1-telecom-subscriber-manifest/1` itself** as the admission schema: nine required observations, each `FOUND` row carrying value, page/table reference, filing date, and document + page-text digests. |

`TL-002` cannot leave RED until those nine observations assemble and the all-nine gate (D7) passes;
no suite can substitute for the corpus.

## 5. Interim sufficiency basis (until the suite exists)

Verification of the five AMBER rows today rests on, and only on:

1. `tests/investment/g3-telecom-v3.test.ts` — v3 family boundaries, TL-007 removal, TL-005 v2 bands;
2. `tests/integration/batch4-v2-engines-and-na-guard.test.ts` (+ fixtures replay baseline) —
   PA-B4-CAL-051 behaviour, NA guards (`invalid-negative-debt-ebitda`, TL-007 NA refusal);
3. `tests/integration/v3-telecom-api.test.ts` — v3 dispatch end to end;
4. the W10/W11 registry suites (`w10IssuerEngineMapping`, `w11IssuerEngineExecution`,
   `w10-reconciliation-check`) — status, counts and fail-closed execution.

That basis is **sufficient for the 2026-12-24 batch** (passing tests + fail-closed + clean contracts are
the release gates), and is exactly the "record the sufficiency basis" option the reconciliation rows
offer. It is **not** a substitute for `telecom-acceptance.test.ts`: nothing in the list above would fail
if a telecom band threshold moved by one point. The suite (or a later re-record of this basis) remains
gap **DF**.

## 6. Immediate escalations (max 3)

1. **`TL-006` is the unguarded newest AMBER row** — build `telecom-acceptance.test.ts` boundary tests
   for `TELECOM_FCF_YIELD_MCAP_PCT` + the `<0 / 0–3 / 3–6 / ≥6` family before any further telecom
   calibration change.
2. **EV-1 stays 0/9** — `TL-002` cannot move without the nine VLR observations; `G5`/`G8` defaults
   above need the owner's yes when the first filing is captured.
3. **`TL-005` v2 bands are live under Batch 4 release** — keep `g3-telecom-v3` +
   `batch4-v2-engines-and-na-guard` green as the standing pin until a sector suite exists.

## 7. Outcome (2026-12-24, same act)

- **Suite written:** `iips-platform/tests/regression/telecom-acceptance.test.ts` — `7` `describe` suites + `1` top-level `test` (`8` TAP entries) /
  `26` tests, **26/26 green** (re-verified `2026-12-25`), wired automatically by the `tests/regression/*.test.ts` runner glob. §3's
  assertion list is implemented (TL-006 first), plus the §4 v1 replay pins (68.4 / Accumulate,
  TL-007 band moves) and the §5 RED/AMBER contract pins.
- **Gap `DF` closed:** every engine now has a sector acceptance suite (materials 2026-12-22,
  auto 2026-12-23, telecom 2026-12-24). Escalations 1 and 3 above are discharged; escalation 2
  (EV-1) stands.
- **Colours moved:** the five rows this note called AMBER (`TL-001`, `TL-003`, `TL-004`,
  `TL-006`, `TL-008`) had only the §0 "no sector-specific acceptance suite" clause open; the
  suite discharges it and, following the materials/auto precedent, all five move **AMBER →
  GREEN**. Reconciliation: 110 = **85 G / 21 A / 4 R**, blocked `0 UNMAPPED + 4 CONFLICT`.
- **Same act:** the Batch-6 cut-over moved `TL-007` (and `AU-007`, `MM-007`, `brandLoyalty`,
  `demandQualityMix`) to `DECLARED_UNUSED`; this suite pins `TL-007`'s removal disposition
  (`requirement === 'DECLARED_UNUSED'`) alongside the frozen v1 read.
