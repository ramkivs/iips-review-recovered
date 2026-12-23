# Issuer-2 READ2 head-check + Siemens FY25 period finding (2026-12-23)

Scope: `W11-EV-INDUSTRIALS-INTAKE` (IES-014, `sector.industrials@3.0.0` E-06 intake).
Companion: `extraction-read1.json` (READ1) and the fail-closed intake checker
`iips-platform/scripts/w11-ev-industrials-intake-check.ts` (commit `5da0b21`).
Status of the corpus remains **NOT_ASSEMBLED**. Nothing is scored or frozen by this note.

This is a *head-check by the continuation agent*, not the independent second read required
at freeze. A different reader must still re-verify every locator and numeric parse.

## 1. Siemens consolidated P&L heads — confirmed

| Period | Consolidated P&L locator | Revenue (₹m) | PBT (₹m) | Finance | Depreciation |
|---|---|---:|---:|---:|---:|
| FY23 (2023-09-30) | FY23 AR PDF p198 | 195,538 | 26,397 | 228 | 3,208 |
| FY24 (2024-09-30) | FY24 AR PDF p226 | 222,397 | 36,392 | 605 | 3,296 |
| FY26 (2026-03-31, 18m) | FY26 AR PDF p242 | 248,456 continuing | 30,540 cont. + 6,302 disc. = 36,842 | 338 cont. / 413 total | 4,151 cont. / 4,422 total |

Standalone contrasts (do not use): FY23 PDF p118 revenue 179,651 / PBT 25,451;
FY24 PDF p130 revenue 204,966 / PBT 35,177; FY26 PDF p134 continuing revenue 220,254.
The consolidated identification is corroborated by the balance sheets (FY23 PDF
pp196–197 total equity 130,957 incl. NCI 86 and subsidiary goodwill; FY24 PDF p224).

## 2. Siemens FY25 period does not exist — custody PDF is the wrong entity

- The file in custody as `IND-SIEMENS-FY25.pdf` (6,199,134 bytes,
  SHA-256 `a702335f…b27`) is the **Siemens AG (Germany) fiscal-2025 group report**
  (EUR; Digital Industries / Smart Infrastructure / Mobility segments). It is not
  Siemens Limited (India) evidence and must never be used as such.
- Siemens Limited changed its financial year from October–September to April–March.
  **FY2024-26 is a single 18-month transitional period (2024-10-01 to 2026-03-31)**
  (FY26 AR, Chairman's Statement PDF p7; Directors' Report PDF p38). There is no
  Siemens Ltd annual report for a year ended 2025-09-30: the company's annual-reports
  index lists Annual Report 2026 followed by Annual Report 2024.
- Therefore the READ1 instruction "download the correct Siemens Ltd AR 2025" is
  **withdrawn**. Re-downloading cannot cure a non-existent period. The intake
  worksheet expectation `IND-SIEMENS-FY25.pdf @2025-09-30` is an intake-plan error,
  discovered only at extraction. Custody hashes still verify the bytes that were
  pushed; they never verified entity correctness.

## 3. Perimeter break inside FY26 (demerger)

The Energy business was demerged into Siemens Energy India Limited effective
2025-03-25 (appointed date 2025-03-01; FY26 AR consolidated note 58, PDF pp329–333),
and Low Voltage Motors was classified held-for-sale. Consequences for READ1:

- READ1 FY26 statement-core inputs use **continuing** operations, while FY23/FY24
  inputs use **total pre-demerger consolidated** figures. That mix is inconsistent.
- Total-basis FY26 alternative: revenue 289,276 (= 248,456 + Energy discontinued
  25,608 + LVM 15,212), PBT 36,842, finance 413, depreciation 4,422. IM-005 ROCE
  moves 22.29 (band 75) → 26.90 (band 90); IM-001/IM-011/IM-004 bands unchanged.
- The FY26 AR re-presents FY24 comparatively as continuing (revenue 151,457;
  PBT 26,192; finance 431; depreciation 2,464). On a consistent continuing basis,
  FY24 IM-012 becomes 19.51 (band 75) instead of READ1's 13.86 (band 90), and
  IM-006 becomes 3.19 (band 90) instead of 2.17 (band 75) — but the Sep-2024
  backlog numerator then contains Energy orders that left the perimeter.
- Duration: FY26 is 18 months. READ1 now records IM-002 as
  `NOT_COMPARABLE_18M_VS_12M`; the READ1 IM-010 value (+43.73) divides 18-month
  intake by 12-month intake and is flagged not freeze-ready.

## 4. Ruling required (D-INT-6, PA)

Choose and minute one governed path before any freeze:

1. **Three-observation Siemens** (FY23, FY24, FY26-18m) with a reserve top-up
   elsewhere to restore the 12-observation floor; or
2. **Stub-period admission**: Siemens Ltd's exchange-filed audited results for the
   quarter/year ended 2025-09-30 (standalone + consolidated with assets/liabilities
   and cash-flow statements, if published) accepted as a governed stub observation.
   Operator then downloads that filing (replacing the Siemens AG bytes via the
   manifest/push flow) **and** the NSE window
   `BhavCopy_NSE_CM_0_0_0_20250930_F_0000.csv.zip` (+ extracted csv), reruns the
   push script, and the intake checker must pass with 0 violations; or
3. Another governed re-cut recorded as a PA act.

In all paths the PA must also rule: continuing-vs-total basis applied consistently,
18-month IM-002/IM-010 treatment, and the standalone-basis order prints
(IM-006/IM-007/IM-010) against consolidated denominators.

## 5. READ1 state after this check

- Usable statement core: 11 of 12 planned observations (Cummins ×4, Siemens ×3,
  TCI ×4). Siemens FY25 = `MISSING_NO_ANNUAL_PERIOD` (wrong-entity PDF in custody).
- Cummins still prints no order-book/intake values and no aftermarket %;
  TCI still has the D-INT-1 IM-008 disposition and the IM-010 no-order-concept
  question open. Freeze remains blocked on D-INT-1, D-INT-4, D-INT-5, D-INT-6,
  the Siemens order-basis ruling, TCI IM-010, and GOV-WAIVER-03-family tuples.
- `liveQualificationAllowed: false` / `routingEligible: false` unchanged.
  PR #902 sequencing vs `main` (Gate Rev 17 / Manifest Rev 21) still pending.

## 6. Operator submission 2026-12-23 — hashes verified, file identity corrected

- Attached `IND-SIEMENS-FY25.pdf`: 9,030,702 bytes, SHA-256
  `d118d32fc1c22dfc67fa410f5bd595300a95a2f4a082f81047b1b42eb1e3fd9d` — matches the
  operator-reported hash exactly. Identity (13 pp.): Siemens Limited board-meeting
  outcome dated 2025-08-08 enclosing **Q3 FY2025 unaudited** standalone + consolidated
  results for the quarter/nine months ended **2025-06-30**. It contains no
  year-ended 2025-09-30 statements and must not be custodied as `IND-SIEMENS-FY25.pdf`.
- BhavCopy (operator-reported, files not attached — unverified in sandbox):
  zip 175,937 bytes `74106e28…2c64f9`; csv 539,800 bytes `4d583ed2…8066632`.
  The attached manifest snapshot still has 23 rows with neither of these rows nor a
  Siemens FY25 row; the operator must add all three rows (PDF + zip + csv) and rerun
  `push-industrials-intake.ps1` (26 rows total).
- Correct stub filing identified at Siemens' primary asset host (board outcome
  2025-11-14, unaudited/limited-review twelve months ended 2025-09-30 with
  consolidated assets/liabilities + cash flows). Pre-extracted consolidated
  twelve-month figures (₹m): continuing revenue 173,642; PBT continuing 22,819 /
  discontinued 5,585; total equity 132,381; cash 21,504 + other bank 45,242;
  contract assets 2,761 + 26,125; OpsCF 3,747; capex 3,804; backlog ₹42,253 cr.
  Recorded in `extraction-read1.json` as NOT_ADMITTED pending D-INT-6(b).

## 7. Custody 26 confirmed at evidence `28bce300` (2026-12-23)

- Bundle recomputed in sandbox from evidence tip `28bce300ffff00fb900a8e94c035601b6e7f2898`:
  **26/26 files byte+SHA-256 match** (12 PDFs + 14 BhavCopy). `IND-SIEMENS-FY25.pdf`
  is now the Nov-2025 twelve-month pack: 6,821,647 bytes,
  `5e89ac711678147518a4bb2133cda50279ba1c82451dc4eb17f919f787d969a1` (17 pp.).
  Sep-2025 BhavCopy zip `74106e28…c64f9` / csv `4d583ed2…06632` both match; the
  attached csv was independently hashed (match) and read: **SIEMENS close ₹3,129.20
  @2025-09-30**.
- Intake checker: recomputation-only **PASS 26/26, 0 violations, 7 dated windows**
  (2025-09-30 R-6 failure cleared, exact-date hit). With the custodied
  `intake-check-report.json` it FAILs 5 **report-binding** violations only — that
  report is stale (24 entries, superseded Siemens AG hash, no Sep-2025 rows).
  Operator to rerun the push script and commit the regenerated 26-entry report.
- Worksheet custody bound to `28bce300` (FY25 hash/bytes, Sep-2025 verifiedFiles,
  corpusStatus `INTAKE_VERIFIED_26`). Stub inputs pre-extracted in
  `extraction-read1.json` (`stubInputsNotAdmitted`, continuing + total bases) —
  admissibility unchanged: **D-INT-6(b) PA ruling required**.
