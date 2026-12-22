# A1 — Infosys subsegment identity amendment, with the C1 debt re-run, D1 freshness census and B1 rulings verified on the qualification path (2026-12-22)

**Acts covered:** Phase-0 Technology wave steps 2–4 as authorised by
`W10-62-PA-W11-D3-2026-12-21.md` (D3 sequence A1 → B1 → C1 → D1, approved 2026-12-21) and the PA 049
Option A addendum `W10-62-INPUT-PA-DECISION-ADDENDUM-PA049-USAGEGROWTH-2026-12-21.md`. The S4-R ticket
number for this bundle is not derivable from the repository, so the bundle is act-coded (`A1-…`); rename
only if the operator assigns an S4-R number.

**What this bundle is.** The amended **identity input** (roster with `subSegment: 'it-services'`), the
**refreshed statement input** (five annual periods with the S4-R2 borrowings transcription), and the four
qualification runs plus the verification record produced by
`iips-platform/scripts/w11-phase0-it-services-qualification.ts` (re-run with `npx tsx` from
`iips-platform/`; the harness writes only inside this bundle).

## 1. Authority and boundaries

- **A1 (identity):** `subSegment` moves `null → 'it-services'` for Infosys Limited
  (`IN:CIN:L85110KA1981PLC013115`). This is a **new input file in this bundle**. `REL-1` is untouched:
  its `ingest-input/roster.json` still hashes to `426e8478bca1ffc3fd47a6a24995230cfbfc05ccd1df4b92fa774ba15c60f8b4`
  and its `ingest-input/periods.csv` to `e2cdba2042a55fc3352e85b8384e014f669e1472deb9011e7be2babd4fbc745c`
  (re-hashed at generation; recorded in `digests.json`). No historical evidence bundle is modified.
- **C1 (debt):** bound-nil borrowings are the `NIL[section=BS;class=BORROWINGS;scope=CONSOLIDATED_GROUP]`
  markers transcribed by `S4-R2-INFOSYS-BORROWINGS-2026-11-17`; the FY25/FY26 rows of the refreshed input
  carry **no** borrowings transcription because none exists in any committed input (the S4-R3 operator
  payload contains no borrowings text) — those cells parse as `NOT_REPORTED` and are **owed** (§4).
- **D1 (freshness):** executed as a census plus an explicit no-backdating statement (§3). Freshness in
  this path reads `periodEnd` (`resolve.ts` `stalenessRefusal`), not `observed_at`, and the dataset
  carries **no** `observed_at`-bearing records at all (`operatingMetrics` and `prices` are empty lists),
  so there is nothing to re-stamp; the refresh that *was* available in-repo has already landed as the
  S4-R3 successor rows (FY2025/FY2026), which this input carries.
- **B1 / CR-5 NA:** implemented as a closed subsector-applicability rule with `naOnlyWhenAbsent: true`
  on `nrr` and `recurringRevenuePct` (`mapping.ts`), resolved through the existing
  `resolveSubsectorApplicability` fail-closed machinery (`resolve.ts`). A disclosed value still resolves
  (populate-where-disclosed); an absent one on the it-services family (`it-services`, `it-services-export`,
  `software-services`, `technology-services`) is `NOT_APPLICABLE` with `FIELD_SUBSECTOR_NOT_APPLICABLE`;
  a null subsegment fails closed at the selector first (identity before metric), and subsegments outside
  both lists fail closed too. `engineOmissionSafety: SAFE_RENORM_OR_IGNORED` (v1.0.0 renorms the growth
  and profitability pillars on absence).
- **PA 049 Option A flip:** `usageGrowth` `REQUIRED → OPTIONAL` in the registry; it is evaluated and
  published (`UNSUPPORTED`, no canonical source) but never blocks, and the technology denominator is
  13. No engine formula, band, weight or calibration file was touched (`technology-calibration-*`
  untouched; no v3 work in this wave).
- **PA 046 guard:** `grossMargin` stays `MISSING` (`FIELD_METRIC_ABSENT`) at every fresh clock — never
  derived, never defaulted, no Schedule III substitution (§5).
- No freshness policy, assessment clock basis, valuation policy or ingestion-contract rule was changed.
  Nothing was installed on any host. No corpus or calibration staging.

## 2. Inputs

| File | Provenance |
| :--- | :--- |
| `ingest-input/roster.json` | `S4-R3-INFOSYS-REFRESH-2026-11-19/ingest-input/infosys/roster.json` with `subSegment: null → 'it-services'` (A1). Same identity, securities and listings. |
| `ingest-input/periods.csv` | Five annual rows (FY2022–FY2026) from `S4-R3-INFOSYS-REFRESH-2026-11-19`, plus the four borrowings columns from `S4-R2-INFOSYS-BORROWINGS-2026-11-17` for FY2022–FY2024 (nil markers preserved byte-for-byte) and empty cells for FY2025/FY2026 (owed, §4). 48 columns, header identical to S4-R2's. |

Exact SHA-256s of these files and of every source they were derived from are in `digests.json`.

## 3. Runs and what each proves (`runs/`)

Produced by `npx tsx scripts/w11-phase0-it-services-qualification.ts`; `runs/06-verification.txt` is the
18-check PASS/FAIL record (18/18 PASS at generation).

| Run | Clock | Input | Result on `sector.technology` |
| :--- | :--- | :--- | :--- |
| `01-before-rel1-2024-06-30` | 2024-06-30 (REL-1 native) | REL-1 (null subsegment, no borrowings) | 13 required, 3 resolved, 10 blocking — the pre-act data state under today's code (subsegment `SELECTOR_UNRESOLVED`, nrr/recurring `SELECTOR_UNRESOLVED`, debtEbitda `DERIVATION_BLOCKED`). |
| `02-after-a1-c1-fy24-2024-06-30` | 2024-06-30, FY24 pinned | A1 roster + merged input | **The four-verification run:** subsegment `RESOLVED=it-services` (A1); nrr + recurringRevenuePct `NOT_APPLICABLE` (B1); debtEbitda `RESOLVED` on the bound-nil borrowings (C1); usageGrowth `OPTIONAL`/non-blocking with denominator 13 (PA 049). 6 blockers remain: archetype, evRevenue, fcfYield, grossMargin, rdIntensity, customerConcentration. |
| `03-after-refresh-fy26-2026-06-30` | 2026-06-30 (FY26 fresh, 91 d) | A1 + merged | Refreshed world: B1 NA holds, flip holds; FY2026's partial payload rows leave ebitdaMargin/debtEbitda/capexIntensity blocked (component and borrowings gaps, §4), grossMargin still `MISSING`. |
| `04-s4r6-clock-2026-11-18` | 2026-11-18 (S4-R6 clock) | A1 + merged | **D1 census:** 0 resolved of 13; 13 fields `STALE` (FY26 periodEnd is 232 days old — over the 200-day P&L window; the classification and metric fields refuse at freshness before any source is probed); debtEbitda is balance-sheet-fresh (232 < 250) but `DERIVATION_BLOCKED` on the missing FY2026 borrowings transcription. |
| `05-c1-probe-s4r2-input-2024-06-30` | 2024-06-30, FY24 pinned | A1 roster + **S4-R2 input verbatim** | C1 against the exact S4-R2 bundle: debtEbitda `RESOLVED` — the closed-rule bound-nil path works on the qualification path too, so **C1 does not escalate to C2**. |

Readiness only — none of these runs scores, ranks or recommends, and no engine was executed.

## 4. Owed inputs (nothing repo-side can fabricate these)

1. **FY2025/FY2026 borrowings transcription** — the filer's own nil/positive statement for each period,
   in the S4-R2 marker form, from an operator-supplied source. Until then debtEbitda at any FY2025/FY2026
   selected period refuses with `FIELD_DERIVATION_INPUT_MISSING` (run 04).
2. **A statement with `periodEnd ≥ 2026-05-02`** (e.g. Q1 FY2027) to clear the 200-day P&L window at the
   S4-R6 clock, plus an **in-window R-6 price** for the market-price derivations (fcfYield, evRevenue,
   peRatio). The S4-R3 successor rows cleared the 963-day lag; they do not make Infosys fresh at the
   2026-11-18 clock — that bundle says so itself.
3. **`archetype`** (V5 roster attribute), **`TM_GROSS_MARGIN_PCT`** (PA 046 proof — see the Persistent
   bundle), **`RD_EXPENSE`-derived `rdIntensity`** (PA 047), **`TM_TOP10_CUSTOMER_PCT`** (PA 048;
   Infosys does not disclose top-10 concentration — the field stays `MISSING` by design), and the
   `SHARES_OUTSTANDING`/price inputs behind evRevenue/fcfYield.

No backdating and no `observed_at` re-stamping was performed: the S4-R6 adoption rule forbids it, and
freshness here reads `periodEnd`, so a re-stamped observation date would change nothing and would
misstate provenance.

## 5. PA 046 guard, verified

`grossMargin` maps to canonical `TM_GROSS_MARGIN_PCT` (`mapping.ts`: unit `PERCENT`, range −100…100,
`validation=VALID`, `sourceClass at or above OPERATOR_ENTERED`, "undisclosed issuers remain `MISSING`
(`FIELD_METRIC_ABSENT`) rather than approximated"). Every run above shows `MISSING` (fresh clocks) or
`STALE` (the S4-R6 clock, freshness-first) with `value=null` and no derivation code — Infosys is never
given a derived gross margin, and no Schedule III inference exists anywhere in this path. The
value-path proof itself (Persistent Systems Ltd) is staged separately at
`evidence/real-issuer/PA046-PERSISTENT-GROSSMARGIN-2026-12-22/`.

## 6. Regeneration

```bash
cd iips-platform
npx tsx scripts/w11-phase0-it-services-qualification.ts   # rewrites runs/ (18 checks, exit 1 on FAIL)
npx tsx scripts/w10-reconciliation-check.ts               # registry ↔ CSV ↔ doc gate (PASS)
npx tsx --test tests/investment/w10-reconciliation-negative-control.test.ts
```
