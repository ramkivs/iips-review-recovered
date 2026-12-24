# Issuer-2 PA rulings — STAGED TEMPLATES (not signed, not applied)

Status: **D-INT-6 / D-INT-4 / D-INT-1+IM-010 / order-basis / GOV-WAIVER-03 remain PROPOSED (options unmarked in the 2026-12-24 PA form — see `PA-DECISION-SIGNOFF-2026-12-24.md`). READ2 independence exception (item 6) WAIVED by PA for local non-prod scope; PR #902 Rev 19+ renumber prep AUTHORIZED (item 7, prep staged in `PR902-RENUMBER-PREP-2026-12-24.md`).**
Nothing in this file changes code, waivers, mapping, or corpus status.
Evidence basis: custody 26/26 at `81eb71d7` (checker PASS report-bound);
`extraction-read1.json` as corrected by READ2 (`READ2-SIGNOFF-2026-12-23.md`).

## D-INT-6 — Siemens shape / stub admission / basis rules

Facts: no audited Siemens Ltd period ended 2025-09-30 exists (18-month FY2024-26
transition; Energy demerged 2025-03-25 inside it). Custodied stub = unaudited
limited-review 12M pack ended 2025-09-30 (R-6 ₹3,129.20).

Options (PA to pick one and minute it):
- **(a) Reject stub:** Siemens = FY23/FY24/FY26-18m (3 obs) → corpus 11 obs;
  PA minutes a +1-observation top-up (KEC re-cut year under GOV-WAIVER-02 after
  hardening, or reserve single-year) to restore the 12 floor.
- **(b) Admit stub:** Siemens = 4 obs incl. unaudited 2025-09-30 pack → 12 obs;
  deviation minute required (all other frozen obs programme-wide are audited).
- **(c) Replace Siemens** with a reserve issuer ×4 (fresh intake cycle).

Sub-rulings required either way:
1. **Continuing vs total basis (one rule, all Siemens periods).** Sensitivity
   (continuing → total): stub IM-001 14.84→15.84 (60→75), IM-012 16.64→14.50
   (75→90); FY26 IM-005 22.29→26.90 (75→90). LVM perimeter differs between the
   Nov-2025 stub pack (LVM in continuing) and the FY26 AR (LVM discontinued) —
   the rule must state which document's perimeter governs the stub.
2. **Duration:** FY26 IM-002 refused (18m vs 12m) — confirm. FY26 IM-010
   (18m intake ÷ 12m) — refuse or admit with caveat (PA to minute).
3. **Stub IM-010/IM-007:** full-year intake not printed in pack → MISSING
   (Q4-only orders ₹4,800 cr) under any option.

## D-INT-4 — Cummins → Thermax swap

- **If approved:** follow-up evidence commit required — operator downloads
  Thermax ARs FY23–FY26 + BhavCopy windows (2023/2024/2025/2026-03-31), manifest
  rows added, push script rerun on `evidence/industrials-intake-raw`; worksheet
  primaryIssuers/expectedFiles re-cut; READ1 for Thermax (order prints +
  aftermarket/services share verification is the first-read gate).
- **If Cummins retained:** GW3-CUM tuple (below) + separate PA acts needed for
  IM-006/IM-010 scored-family gaps (no waiver precedent) — not recommended.
- Arithmetic: swap+stub-admitted = 12; swap+stub-rejected = 11 (still needs
  D-INT-6(a) top-up).

## D-INT-1 & TCI IM-010

- **D-INT-1 (TCI IM-008):** route (a) GW3-TCI tuple recommended (see draft JSON).
- **TCI IM-010 (orderGrowth):** PA to choose — (a) extend NA treatment to IM-010
  for services-model transportation (mapping/guard change under its own change
  control), (b) waiver-style tuple for IM-010/TCI, or (c) minute TCI IM-010 cells
  governed-missing with family coverage from other issuers.
- TCI IM-006 backlog NA (transportation) already governed — no act needed.
  IM-007 unscored: record MISSING.

## Standalone-order basis (Siemens IM-006/007/010)

Proposed rule (band-insensitivity proved in PA package §4): standalone
intake/backlog prints admissible against consolidated revenue denominators with
the caveat carried on the frozen record (KEC-3 style). PA signature adopts the
Four-period sensitivity table (no band changes FY23/FY24/FY26/stub).

## GOV-WAIVER-03-family tuples

Draft records staged in `gov-waiver-03-draft-tuples.json` (GW3-CUM, GW3-SIE,
GW3-TCI; field `IN_AFTERMARKET_SHARE_PCT`, `proxyUsed:false`, modelled on
GOV-WAIVER-02). **Not applied** — `waivers.ts` untouched. PA to sign per tuple,
set expiries, and confirm scored-treatment mechanics; GW3-SIE stub period and
GW3-CUM existence are conditional on D-INT-6(b) / D-INT-4 respectively.

## Recorded guardrails

Corpus `NOT_ASSEMBLED`; `liveQualificationAllowed:false`;
`routingEligible:false`; v1/v2 paths and GOV-WAIVER-01/02 untouched;
PR #902 sequencing (below) unresolved. Signature lines intentionally blank:
PA ____________  Date ________  (per decision: D-INT-6 / D-INT-4 / D-INT-1+IM-010 / order-basis / GW3 ×3)
