# Licensed-source feasibility leads (not procurement or admission)

No API account was created, no credentials accessed, no vendor contacted and no dataset consumed. The public vendor descriptions are claims, not verification of service quality, coverage, provenance, rights, price or entitlement. Public web content can be updated later than this session's 2026-12-13 as-of date; it is a lead for current due diligence, **not** evidence of what any vendor offered historically at that date. Do not incorporate future-dated vendor updates into a historical backtest.

| Candidate | What vendor documentation claims | Pilot-specific unresolved limitation |
|---|---|---|
| [DalalOS financials](https://dalalos.in/data-api/company-financials) | Quarterly/annual financials from exchange filings with period-level `filed_at`, source document URL and definitions; half-yearly/annual balance sheets. | The documented financials choose **consolidated when available**, otherwise standalone. That is incompatible with the proposed standalone bank basis unless a separate permitted standalone route is verified. No evidence all eight Banking ratios or their exact definitions are provided. No claim of original-version as-of values is established by the generic filing timestamp. |
| [BharatStock API reference](https://bharatstockapi.com/reference) | Describes quarterly/annual bank-format financials, and an `as_of` filter under eligible plans. | Its documentation expressly says historical values are what it holds today, **including later corrections**, not original point-in-time snapshots; therefore `as_of` alone cannot prevent restatement lookahead. Verify standalone choice, field-level evidence, ROA/ROE/NIM definitions and exact eight-field coverage. Claimed usage rights and plan/contract must be checked against this product's internal/owner display and exchange-data needs. |
| [TrueData API](https://www.truedata.in/products/marketdataapi) | Describes corporate data and quarterly financial results alongside other market data. | Its published terms describe single-subscriber personal/proprietary use and say redistribution, commercial display, enterprise or third-party use requires applicable approvals/licensing. Product-specific terms, eight-field coverage, source version and availability timestamps remain unverified. |

The [DalalOS licensing description](https://dalalos.in/data-api) distinguishes filing figures from exchange data and places conditions on product display; do not assume a general entitlement from a marketing summary. The BharatStock documentation likewise distinguishes internal/user display from prohibited redistribution and exchange-derived data. Neither statement substitutes for a signed contract or exchange permission. We do not select a provider or incur cost.

## Candidate acceptance checks

1. Test an actual permitted, hash-pinned HDFC standalone quarter and its source/denominator/unit definitions for **all eight fields**; do not infer missing metrics from generic statements.
2. Require separately evidenced release/dissemination time and original vs revised versions, effective-dated issuer/security mappings and corporate-action records. A cache time or `as_of` date is not proof that a revised value existed historically.
3. Confirm product-specific rights for automated collection, calculation, storage/retention, private and/or public display, derived results, third-party access, and underlying exchange content. Record provider/contract scope and limitations.
4. Verify coverage, empty/stale behavior, real-time SLA and operational health. No vendor qualifies until source rights, data, timestamp, scope and required definitions all pass. Quotes and Banking fundamental inputs have separate entitlements and data paths.

The current HDFC pilot remains BLOCKED on source admission, methodology, integration and actual holding identity.
