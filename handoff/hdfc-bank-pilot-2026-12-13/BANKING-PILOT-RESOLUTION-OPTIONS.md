# Banking pilot — decisions and implementation path

## Proposed coherent pilot contract (not live policy)

The user has agreed to **135 days for quarterly period-age design and testing only**. To make that workable, recommend an explicitly versioned **standalone-bank diagnostic** for HDFC Bank; this assesses the bank's own business, not the entire consolidated group. Display the bank's subsidiaries/consolidated results separately as context, without mixing scopes in the bank score. If the intended product is instead a whole-group assessment, it needs a distinct model with compatible group data; do not silently combine the two. Standalone selection is a proposed methodology change, not already approved or operational.

- **GNPA, NNPA, CET1, CAR and CASA:** use the disclosed bank-only period-end ratios for the same latest eligible quarter, validated and source-pinned; do not substitute ex-agriculture GNPA, average CASA for period-end CASA, or subsidiary figures. Preserve issuer precision, report scope and period.
- **NIM:** use the bank's disclosed interest-earning-assets basis for the same quarter only when the denominator and annualisation convention are verified and the mapping is approved. Do not substitute the bank's total-assets NIM.
- **ROA/ROE:** start with the bank's own published ratios when their precise scope, period and annualisation/averaging definitions can be verified; otherwise WITHHOLD. Compare source convention and frozen thresholds and document a versioned decision before scoring. Do not multiply rounded quarterly figures by four or assume closing balances approximate averages. Derive trailing returns only under a separately specified/tested numerator and denominator policy with complete comparable periods.
- The six ratios and return measures should have individual source reference, publication timestamp, source class, scope, period end, unit and freshness, with coherent clock and required-field completeness. No mixing conflicting report versions, future information, stale sources or invented zeros. Keep the existing W10/Banking v1 path and frozen artifacts unchanged until formal implementation authority.
- User-facing explanation must disclose fixed neutral growth/operating-efficiency/valuation components and that no price feeds Banking v1. Show consolidated results separately with their own basis, and absence of governance flags as unsupported, not clean.

## New primary-source lead on returns

HDFC's [Q2 FY27 presentation](https://www.hdfc.bank.in/content/dam/hdfcbankpws/in/en/pdf/about-us/financial-results/2026-2027/quarter-2/q2fy27-earnings-presentation.pdf) identifies standalone results and reports RoA 1.78% and RoE 13.5%; its [results filing](https://www.bseindia.com/xml-data/corpfiling/AttachLive/f5d5fb37-aa66-401c-85d6-58ccd3982828.pdf) reports 0.45% **not annualised** for the quarter's average-assets ROA. These are source leads, not verified inputs; issuer presentation's exact ratio method/annualisation, original bytes, dissemination time, terms, extraction and calibration remain to be verified. The contrast explains why blindly feeding an unannualised 0.45% into an annual-calibrated ROA ladder would be misleading. No HDFC score or recommendation has been calculated.

## Newly reproduced implementation blocker

Current `selectSeries()` selects consolidated whenever any consolidated annual exists **before** W10 filters for the requested scope. `p2-scope-policy-probe.ts` runs the real current W10 resolver on synthetic data with test-only standalone scope and closing-balance opt-in:

- standalone-only fixture → `QUALIFIED`;
- same fixture plus a consolidated series → `NOT_QUALIFIED`, `ENGINE_NO_CONSOLIDATED_PERIOD` and `ENGINE_REQUIRED_INPUT_UNRESOLVED`, with no standalone period selected.

Thus simply setting `requiredStatementScope: 'STANDALONE'` is **not a reliable implementation** when both scopes exist. The code is unchanged; correct scope selection must be versioned, tested with both scopes, requested pinned periods, and regression-tested for all sectors before a governed path uses it. Quarterly selection is also absent in current W10 and requires explicit per-field design; a scope-only fix is insufficient. The misleading code name `ENGINE_NO_CONSOLIDATED_PERIOD` is a diagnostic of this current code path, not evidence that HDFC lacks consolidated results.

## What remains before an actual assessment

1. Validate preferred scope and ROA/ROE definitions/calibration with the applicable policy owner; this recommendation does not assume approval.
2. Secure permitted use and handling of disclosures/data feeds and source availability timestamps. The presentation and filing above were read as parsed pages only, not downloaded and hash-pinned, and automatic extraction may misread tables.
3. Build separately versioned quarterly qualification and appropriate standalone selector (including the discovered cross-scope case), preserve frozen engine and existing sectors, test chronology, ambiguous revisions, scope, ranges, no-lookahead, missing metrics and expiration. Define whether a missing complete assessment withholds the whole score.
4. Resolve effective-dated HDFC identity against the actual holding, connect permitted financial data and UI, and independently verify a real case. No private holdings, credentials or upload requested for preliminary development.

P2 is still BLOCKED on these uncompleted dependencies; the recommendation is not an activated or certified rule.
