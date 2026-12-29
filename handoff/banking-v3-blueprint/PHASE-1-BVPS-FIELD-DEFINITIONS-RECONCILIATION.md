> **Update:** FY26 annual reports were subsequently read from the evidence branch and indexed, including SBI’s ₹512.31 and ICICI’s ₹471.18 and glossary. The FY26 source-evidence status below is superseded by `PHASE-1-BANKING-FY26-ANNUAL-REVIEW.md`; both banks remain WITHHELD.

# Banking V3 — BVPS and field-definitions reconciliation

**Review-only, read-only pass.** No store, draft, original PDF, frozen V1 engine, qualification gate, adapter, routing, scoring or Phase 2 policy was changed. The accompanying `PHASE-1-BVPS-FIELD-CONTRACT-REVIEW.json` locks the **review specification**, not an engine or an approval decision. All four Banking V3 BVPS results in this pass are **WITHHELD**.

## Draft readback — historical report, not a fresh drive read

The current `G:` drive is not mounted in this environment, so a fresh read of `G:\iips-research\claims-drafts\bvps-q2fy27-drafts.json` was **not possible**. However, a previously supplied operator readback report, `iips-bvps-review-20261228-161519.json`, contains the full parsed draft keys and values. The report claims `READ`, source size **4,482 bytes**, and source SHA-256 **`8547fb911077ef63d096fa56caa73f0aab2d27781743f55bfcada3553cb8ae48`**. Its claimed generation timestamp is `2026-12-28T10:45:45.997456+00:00`; the clock claim is not independently authenticated and is after the 2026-12-13 historical review date. The separately supplied `iips-claim-review.json` repeats the same source-hash claim and parsed records; it is not an independent direct source read.

All keys and parsed values from that historical readback are preserved verbatim semantically in `PHASE-1-BVPS-HISTORICAL-DRAFT-READBACK.json`, including nested source, caveats and the out-of-scope entry. The SHA-256 of the supplied readback report itself is `77718b44df11cc859ba6fe0e5d2fb01a2a44069244b8d48ba651e62441c7a6a3`; the second supplied report is `3620418def313eacab7e64575a7db34d701105740e8036e8dbbbc0a33c5e9e33`. These identify the reports actually read, **not** the missing original draft bytes. We cannot independently recompute the claimed source hash, establish JSON's original byte formatting or assert that the file has not since changed. This historical readback refines the earlier statement that the draft was unavailable for independent readback: the *report* is available; a live source read remains unavailable.

| Draft subject | Exact value | Draft basis/status as recorded | Banking treatment |
|---|---:|---|---|
| HDFC_Bank | 395 | `standalone_presentation_reported`; `provisional_visual_verify_columns` | **WITHHELD:** conflicts with local chart's labelled series. |
| AU_SFB | 290 | `presentation_reported_confirm_basis`; `provisional_confirm_standalone` | **WITHHELD:** scope and denominator not established. |
| JSWENERGY | 138.02 | `standalone_annual_report_reported`; `visually_confirmed` | **Excluded/quarantined from this Banking review only**; original record retained unchanged. |

No ICICI_Bank or SBI entry appears in the three recorded draft records. That does not establish that no other claim, source, filing or record exists. The source report's complete values include provisional caveats and computational assertions; those are preserved as claims, not adopted as inputs or proofs.

## Locked review contract: BVPS and period handling

1. **Standalone primary**: require the issuer-reported standalone BVPS per ordinary share for the specified quarter end. Consolidated is separately labelled contextual evidence and must never silently substitute for standalone. A different scope, date, unit or share class is not comparable.
2. **Capital and reserves**: require an authenticated, explicit methodology identifying equity attributable to ordinary shareholders and the actual end-of-period ordinary share denominator. Verify treatment of share capital, reserves, options, preference instruments, minority interests and intangibles; their inclusion or exclusion is **not presumed**. Balance-sheet totals, equity capital/face value, PAT or EPS average shares are not accepted as automatic proxies. No derived BVPS is calculated here.
3. **Bonus/split treatment**: retain the issuer's reported as-published adjustment basis. Require verified action type, effective date, share identity, affected period and consistency with the as-of price. Never infer an action, assume no action from missing records, convert a series or use a retrospective adjusted figure as contemporaneous without documented justification. HDFC's Q4/Q2 charts state pre-Q2 Sep 2025 values are bonus-adjusted; that statement does not prove complete corporate-action coverage or price alignment.
4. **Quarter-to-period rules**: BVPS is a point-in-time balance-sheet measure: do **not annualise**, add quarters, average shares as a substitute denominator, interpolate or carry forward. For ROA, ROE and NIM retain the reported period and explicitly disclosed annualisation and averaging basis; do not annualise or deannualise an undocumented number. Incompatible or unidentified periods remain **WITHHELD**.
5. **Other banking fields**: reported GNPA and NNPA require consistent gross/net-advances definitions and same scope (do not mix customer-assets ratios); CET1/CAR require compatible regulatory scope and profit/dividend treatment; growth must identify advances versus portfolio and comparable YoY basis; efficiency must specify reported expense/income definitions and exclusions. CASA and NIM require their reported numerator/denominator and scope. No calculated replacement is created when a definition or value is missing.

## Bank-specific reconciliation

| Bank | Findings | Review state |
|---|---|---|
| HDFC_Bank | Q4 FY26 deck p30 reports **₹366 standalone / ₹381 consolidated**. The historical draft claims Q2 FY27 ₹395 **standalone**, but the visually reviewed Q2 deck p31 labels **₹379 standalone / ₹395 consolidated**. The draft also reverses the comparative labels in its caveat. This is a real scope/series conflict, not evidence to overwrite the original claim or automatically use ₹379. Draft ₹395 is +₹29 versus Q4 standalone and +₹14 versus Q4 consolidated; these are different-quarter, potentially different-scope arithmetic comparisons, not a correction or performance measure. Q4 pp4/5/20/27 separately report PAT, equity and average shares; none proves the BVPS formula. | **WITHHELD** pending draft correction/adjudication, source and chronology, numerator/denominator and action reconciliation. |
| AU_SFB | Historical draft claims ₹290 and asks to confirm standalone basis. Local Q2 presentation p10 reports `BVPS / EPS ₹290 / ₹11`, with additional 290 on pp16 and 35. Local-byte/content agreement supports a reported lead; it does not establish standalone, the exact ordinary-share denominator, capital inclusions, authenticated origin or capture. | **WITHHELD.** |
| ICICI_Bank | Earlier presentation “Book value” leads exist, but a per-ordinary-share definition and primary statutory filing methodology have not been indexed **for this BVPS admission gate**. Local financial filings may exist; this is not a claim of global filing absence. | **WITHHELD.** |
| SBI | No admitted reported BVPS or indexed primary statutory basis for this gate; do not manufacture a value from equity or shares. Existing local financial filings are not declared absent. | **WITHHELD.** |

HDFC source files: Q4 intake PDF SHA-256 `d5d998e80f1210a082f717f0a7b3e128c60089cb94fe106d32d98300054905a6`, Q2 intake PDF `bf5034a3346e06aef0cdd9cbc944437b04247cf0d4b4ed105d3a88a93ef48b21`. AU Q2 intake PDF `db2152a53a5221df7576c2924a40878ce58a48de7856cbd96dd4e4a9c298a188`. These hashes identify reviewed local bytes, not authenticated issuer publication or historical capture.

## Market and qualification boundaries

- `corporate_actions_coverage`: **not_evidenced**.
- `calendar_open_record`: **not_evidenced**.

Neither a known bonus event nor an exchange price file establishes complete corporate-action coverage or a verified market-open calendar record. No eligibility gate has been relaxed, no missing value was set to zero, and no provisional draft value is admitted.

**Remaining access limitation:** if a current rather than historical readback is required, the original JSON or a newly generated read-only report from the Windows store is needed. The prior report cannot prove the file's present contents or current hash.
