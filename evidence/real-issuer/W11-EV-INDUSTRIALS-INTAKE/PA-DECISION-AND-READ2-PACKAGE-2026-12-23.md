# Issuer-2 PA decision & independent READ2 package (2026-12-23)

Work item `W11-EV-INDUSTRIALS-INTAKE` · engine `sector.industrials@3.0.0` (IES-014, E-06).
Custody: evidence branch `evidence/industrials-intake-raw` @ `28bce300` — 26/26 files
recomputed byte+SHA-256 match; intake checker recomputation-only **PASS** (26 verified,
7 dated BhavCopy windows, 0 violations). One administrative binding remains: the custodied
`intake-check-report.json` is stale (24 entries) until the operator reruns the push script
and commits the regenerated report.

**Corpus status: NOT_ASSEMBLED.** Nothing below is scored, frozen, or admitted by this
package. `liveQualificationAllowed:false`, `routingEligible:false` unchanged.

## Decision D-INT-6 — Siemens FY25 stub, FY26 shape, basis rules (PA act required)

Facts: no audited Siemens Ltd annual period ended 2025-09-30 exists. FY2024-26 is one
18-month transitional period (2024-10-01→2026-03-31) with the Energy business demerged
2025-03-25 inside it. In custody for 2025-09-30 is the Nov-2025 board-outcome pack:
**unaudited (limited review)** standalone + consolidated twelve-month results including
assets/liabilities + cash flows, with ₹-exact R-6 window (SIEMENS close ₹3,129.20
@2025-09-30). Pre-extracted stub inputs are in `extraction-read1.json`
(`stubInputsNotAdmitted`).

| Option | Shape | Consequence |
|---|---|---|
| (a) Reject stub | Siemens = 3 annual obs (FY23, FY24, FY26-18m) | Usable obs = 11 < 12 floor → needs +1 graded obs elsewhere (KEC re-cut year(s) under GOV-WAIVER-02 after hardening, or a reserve single-year top-up minuted by PA) |
| (b) Admit stub | Siemens = 4 obs with 2025-09-30 unaudited pack | Floor count met (12). **Precedent cost:** every other frozen obs in the programme is audited annual statements; admitting limited-review results needs an explicit deviation minute (scope, why unavoidable: no audited period exists) |
| (c) Replace Siemens | Reserve issuer (e.g. ABB India, Sep year-end) ×4 | Fresh intake cycle; forfeits completed Siemens READ1 work |

Sub-rulings required under any option:
1. **Basis consistency.** Continuing vs total perimeter must be one rule across
   FY24/FY25-stub/FY26. It is material: stub IM-001 14.84 (band 60) continuing vs
   15.84 (75) total; IM-012 16.64 (75) vs 14.50 (90); FY26 IM-005 22.29 (75) vs 26.90
   (90). Note the LVM wrinkle: the stub pack (Nov-2025) still carries Low Voltage
   Motors in continuing operations; the FY26 AR (Dec-2025 slump-sale decision)
   re-presents it as discontinued — perimeters differ between the two documents.
2. **Duration.** FY26 is 18 months: IM-002 growth vs any 12-month prior is refused
   (READ1: `NOT_COMPARABLE_18M_VS_12M`). IM-010 for FY26 (18m intake ÷ 12m intake)
   likewise needs an explicit PA treatment or refusal. Stub IM-010/IM-007 full-year
   intake is not printed in the pack (Q4-only orders ₹4,800 cr) → MISSING regardless.
3. **Stub growth base.** Stub IM-002 (+7.97) uses the pack's own FY24 continuing
   column (160,817, incl. LVM) — not interchangeable with FY26-AR restated FY24.

## Decision D-INT-4 — Cummins → Thermax swap evaluation

READ1 proof: Cummins' four ARs print **no order-book/intake values** (IM-006/007/010
MISSING ×4) and **no aftermarket %** (single-segment Engines note; narrative only).
Cummins obs therefore cannot complete the 11 scored families without new PA acts, and
the two order families have no waiver precedent. Cummins does contribute strong
single-sided coverage (IM-001 ≥25 band ×3, IM-005 ≥25 ×4 vs KEC's <8 / mid).

| Path | Obs arithmetic | Family completeness |
|---|---|---|
| Keep Cummins + admit stub (D-INT-6b) | 4+4+4 = 12 | IM-006/IM-010 driven by Siemens alone; Cummins cells MISSING → freeze needs PA waiver/ruling acts for scored-family gaps (no precedent) |
| Swap Cummins→Thermax + admit stub | 4+4+4 = 12 | Thermax intake to verify at READ1: MD&A order intake + closing order book values, services/aftermarket share print, contract assets. If Thermax prints orders (expected), all families fill without new acts |
| Swap + reject stub | 4+3+4 = 11 | Still short — requires the +1 top-up in D-INT-6(a) as well |

Recommendation recorded for PA: **swap to Thermax** (reserve already approved in the
intake plan) **and** decide D-INT-6 on (b) vs (a)+top-up. Thermax intake is a fresh
operator download cycle (4 ARs + 4 BhavCopy windows) — schedule it only on PA sign-off.

## D-INT-1 & TCI IM-010 — transportation services rulings

- **D-INT-1 (IM-008 aftermarketShare, TCI):** freight/SCS services model has no
  aftermarket concept (full-text: narrative mentions only). Options: (a) GOV-WAIVER-03
  tuple for TCI (table below), (b) PA taxonomy-analog ruling (e.g. value-added
  services share — requires a printed % with locator; none found in READ1), or
  (c) issuer swap (Delhivery has the same pinch; Jupiter/Titagarh are OEMs and would
  forfeit the genuine backlog-NA path). READ1 recommendation: (a).
- **TCI IM-010 (orderGrowth):** the NA guard currently authorises only backlog (IM-006)
  for transportation. With no order-intake concept, IM-010 is structurally MISSING ×4.
  Options: (a) extend the NA treatment to IM-010 for services-model transportation by
  PA act (mapping/guard change — code outside intake scope, needs its own change
  control), (b) GOV-WAIVER-03-style tuple for IM-010/TCI, (c) accept IM-010 family
  coverage from Siemens/Cummins alone and minute TCI cells as governed-missing.
  IM-007 (bookToBill) is unscored/validated-only — record MISSING, no act needed.

## Standalone-order basis (Siemens IM-006/007/010) — band-insensitivity evidence

Siemens prints orders only in standalone Directors-report highlights; READ1 divides by
consolidated revenue. Recomputed on standalone denominators, **no band changes**:

| Period | Backlog ÷ cons. revenue (READ1) | Backlog ÷ standalone revenue | Band either way |
|---|---:|---:|---|
| FY23 | 455,227/195,538 = 2.33 | /179,651 = 2.53 | 75 |
| FY24 | 482,639/222,397 = 2.17 | /204,966 = 2.35 | 75 |
| FY26 (18m) | 434,298/248,456 = 1.75 | /261,074 total = 1.66 | 60 |
| Stub Sep-25 | 422,530/173,642 = 2.43 | /154,850 = 2.73 | 75 |

IM-010 growth is basis-invariant (same intake series top/bottom). PA options:
(1) admit with caveat (KEC-3 style) — recommended, bands proved insensitive;
(2) refuse → Siemens IM-006/010 become waiver acts or lost families (not recommended);
(3) standalone denominators — conflicts with CONSOLIDATED-scope mapping rules; refuse.

## GOV-WAIVER-03-family tuples (draft for PA act — same form as GOV-WAIVER-02)

All: engine `sector.industrials@3.0.0`, field `aftermarketShare` (IM-008),
`proxyUsed:false`, expiry to be set by PA (GOV-WAIVER-02 precedent: 2027-12-21).

| Tuple | Issuer | Periods | Basis (READ proofs) |
|---|---|---|---|
| GW3-CUM | Cummins India Ltd | 2023-03-31…2026-03-31 (×4) | No aftermarket % in any AR; single-segment Engines disclosure |
| GW3-SIE | Siemens Ltd | 2023-09-30, 2024-09-30 (+2025-09-30 stub if admitted, +2026-03-31) | `aftermarket` 0 hits; spares only as cost line; services nested in segments |
| GW3-TCI | Transport Corporation of India Ltd | 2023-03-31…2026-03-31 (×4) | D-INT-1 confirmed: no aftermarket concept/% printed |

Cummins order-family gaps (IM-006/010) are **not** proposed as waiver tuples — the
D-INT-4 swap is the cleaner cure. If Cummins is kept, those cells need separate PA acts.

## Independent READ2 checklist (different reader, before freeze)

1. Re-verify every RESOLVED locator in `extraction-read1.json` against the custodied
   PDFs at evidence `28bce300` (page + column + scope head: consolidated vs standalone).
2. Exact closing share counts from share-capital notes per period (Cummins 277,200,000
   confirmed p25/p89 FY24; Siemens 356,000,000 assumed — FY26 AR implies 356,120,505;
   TCI per-year counts incl. FY25 buyback) — recompute IM-004/IM-009 on exact counts.
3. Borrowings decomposition vs BS face: Cummins FY23 (₹350.04 cr current) / FY24
   (₹100 cr) / FY25–26 nil-lines; TCI FY23 presentation (NC 395.58 + current 229.64);
   Siemens nil-borrowings lines bound-nil treatment. Leases excluded throughout.
4. Cummins FY25 finance costs ₹15.85 cr (FY26 comparative) vs FY25 AR P&L face.
5. Siemens stub perimeter (LVM in continuing in Nov-2025 pack vs discontinued in
   FY26 AR) and FY24 restatement columns — confirm the D-INT-6 basis arithmetic in §3
   of the finding note.
6. Contract-asset scope: Siemens NC+current sums; Cummins consolidated note values
   (vs standalone snippets located in READ1); TCI notes values per year.
7. R-6 closes: all 7 windows re-read from custodied csvs (Sep-2025 SIEMENS ₹3,129.20
   already read by continuation agent — re-verify independently).
8. Sign-off block: reader name/role, date, extraction-file digest rehashed,
   exceptions list (any value changed → READ1 corrigendum, never silent overwrite).

Until D-INT-6, D-INT-4, D-INT-1/IM-010, the order-basis ruling, GOV-WAIVER-03 tuples,
the regenerated push report, and independent READ2 are complete: **NOT_ASSEMBLED**.
