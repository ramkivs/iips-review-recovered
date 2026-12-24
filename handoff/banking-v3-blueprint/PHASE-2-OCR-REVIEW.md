# Phase 2 OCR and extraction follow-up — incomplete

This note supersedes the earlier inventory's counts and scanned-page limitation, not its source inventory. The 43 verified PDF blobs are from commit `abec96933a66b2c4733e9710a98313e8393620ca`; hash verification establishes integrity against the supplied manifest, not filing authenticity. CSV paths refer to that commit's tree, not necessarily to PDFs present in this checkout.

## OCR performed

RapidOCR 1.4.4, page render at 1.6×, was run on all 16 low-text HDFC Q1 FY27 Results pages and 29 low-text Q4 FY26 Results pages (the other three pages had extractable text). The 45 JSON files under `ocr-evidence/` retain line text, pixel bounding boxes and model confidence, indexed by physical page. Q1 produced 1,653 lines (154 below 0.9 confidence); Q4 produced 2,473 (176 below 0.9). Confidence is line-level, not digit verification; some table cells and column assignments require visual review. No OCR-only numeric value was promoted to AVAILABLE. For example, Q1 Results physical p1 contains NPA ratios but its numerical cell/column alignment is not independently checked; NNPA remains AMBIGUOUS.

## Coverage and remaining work

| State | Before | After |
|---|---:|---:|
| AVAILABLE | 17 | 25 |
| AMBIGUOUS | 159 | 151 |
| MISSING | 16 | 16 |
| Total | 192 | 192 |

The eight added AVAILABLE entries are directly reported ICICI standalone CET1 and total capital ratios, four quarters each. The eight HDFC capital entries were returned to AMBIGUOUS after the user supplied the Phase 1 specification: the cited pages do not establish all required basis and profit-inclusion details. AVAILABLE means a direct, scoped filing value was identified, **not** that cross-bank comparability, as-of eligibility or calibration is approved. Profit/dividend treatment of ICICI capital differs across periods. Many HDFC and ICICI profitability, growth, cost, NIM and CASA candidate rows now include period, physical page, unit and observed basis while remaining ambiguous pending a field specification. HDFC Q3 core cost excludes estimated labour-code employee benefit impact. ICICI's Q4 ratio table explicitly separates Q4 from FY; SBI's Q4 presentation financial indicators include FY figures and must not be represented as discrete Q4 without further checking.

The requested row-by-row re-review is **not complete**: 86 rows still carry the earlier `Machine-identified keyword occurrence` marker (40 SBI, 40 AU, six HDFC). These are not confirmed extractions. Other ambiguous rows also need their precise metric definitions and full review resolved. AU Results explicitly state consolidation is not applicable because the bank has no subsidiary/associate/joint venture (Q3 p8, Q4 p9, Q1 p7, Q2 p7); this does not by itself prove every presentation chart's definition or comparability. Do not treat the older inventory's broader statement that AU scope was not established as the final finding.

| Bank | Q3 FY26 A / U / M | Q4 FY26 | Q1 FY27 | Q2 FY27 |
|---|---|---|---|---|
| HDFC | 3 / 8 / 1 | 3 / 8 / 1 | 0 / 11 / 1 | 3 / 8 / 1 |
| ICICI | 4 / 7 / 1 | 4 / 7 / 1 | 4 / 7 / 1 | 4 / 7 / 1 |
| SBI | 0 / 11 / 1 | 0 / 11 / 1 | 0 / 11 / 1 | 0 / 11 / 1 |
| AU SFB | 0 / 11 / 1 | 0 / 11 / 1 | 0 / 11 / 1 | 0 / 11 / 1 |

A = AVAILABLE, U = AMBIGUOUS, M = MISSING; each quarter has 12 rows. None is complete and no four-quarter cross-bank comparable set is established. All 16 MISSING entries are date-aligned market closes; no manual portfolio prices were substituted.

## Specific comparability blockers

- The user supplied the Phase 1 specification in conversation. No repository path or original commit has been established: `PHASE-1-SPEC.md` was absent from this worktree, `origin/main`, and the fetched session-branch tree; 542 remote branch heads were not exhaustively inspected. Apply the supplied definitions and prove each field's source eligibility and reporting/as-of rules; the earlier Phase 1 implementation files are not present in this checkout. These inventory labels are not the candidate's structural AVAILABLE state: source hash claim, publication/observation dates, pinned issuer/scope/period, and other structural checks have not been completed.
- Complete manual value, physical-page, reporting-period, unit, scope and basis verification for every remaining ambiguous row, especially SBI and AU, and visually verify OCR table cells where required. HDFC Q1 press release is not in this intake.
- Align discrete quarterly and FY/YTD figures, annualisation and quarter-end versus average balance measures. Align HDFC total-asset versus interest-earning-asset NIM, AU's daily average IEA including off-book, SBI domestic versus whole-bank NIM, and ICICI tax-refund interest; do not silently combine them. Align HDFC core cost/income with AU's differently adjusted Q4 cost variants and other banks' definitions.
- Preserve ICICI Results p2 gross/net **advances** NPA ratios separately from customer-assets ratios that include credit substitutes. Validate analogous denominators and scope for all banks; review capital profit/dividend treatments, BVPS/share count and corporate actions.
- Obtain auditable, issuer- and date-aligned market closes for all 16 observations, with as-of and corporate-action checks. No market close is inferred from a portfolio or a filing.
- Validate authenticity/source provenance (manifest `SourceUrl` and `ContentChecked` were blank), demonstrate four complete comparable quarters for at least three distinct archetypes, and obtain review before proceeding. No threshold, weight, score, calibration or routing decision is made here.

## Supplied Phase 1 specification — follow-up

The supplied specification requires, among other things, disclosed quarterly annualisation and average conventions for ROA/ROE; NIM on average interest-earning assets, not total assets; quarter-end CASA; advances-based NPAs; disclosed CAR profit treatment; reported gross-advances growth; matching-period operating expense / operating income for efficiency; and per-ordinary-share BVPS. HDFC total-assets NIM remains a non-qualifying candidate for the required IEA field. ICICI Q4 capital profit inclusion is supported by the Q1 FY27 presentation p31, a later publication whose as-of eligibility remains to be checked. No candidate structural checks or scoring have been executed. Prior comments in the older inventory that the specification was unavailable are superseded by the user-supplied text.
