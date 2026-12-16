# Consumer E-06: capital and disclosed-growth determinations

**Issue-level findings; E-06 is not entered.** These checks read the original, SHA-256-verified PDFs from evidence commit `b7359b0b09c171a611e42b9604bf33d41b7528a3`.

## Asian Paints FY25 — current maturities resolved

Consolidated balance sheet p222 and borrowings notes pp246 and 248 establish the following at 31 March 2025 (₹ crore):

| W07 component | Value | Basis |
|---|---:|---|
| Short-term borrowings | 588.23 | Current borrowing 604.13 less separately identified current maturities 15.90 |
| Current maturities of long-term debt | 15.90 | Note 15 current classification |
| Non-current borrowings | 259.62 | Note 15 total **after** reclassifying that maturity out |
| Lease liabilities | 1,426.54 | Non-current 1,123.30 plus current 303.24, separately reconciled to note 16 |
| **W07 gross debt** | **2,290.29** | Sum; no maturity double-count and no missing item converted to nil |

The actual `buildCapitalStructure` and Consumer `FieldResolver` reproduce **0.360311× debt/EBITDA** and **17.689614% ROIC** at their six-decimal output precision. The separately computed candidate values were 0.3603107405× and 17.6896140204%. The resolver replay explicitly enables the existing closing-balance policy and uses a diagnostic as-of; it does not prove a filing-availability time. The previously conditional **maturity decomposition issue is resolved** for this FY25 record. This is not admission of its entire record, lookback, or completion of its audit.

## HUL FY26 — printed-rate contract interpretation

The original FY26 presentation p6 and results release p47 give a consolidated annual underlying sales/volume pair **5% and 4%**, respectively. USG excludes acquisitions/disposals, UVG includes product-realisation mix, and the issuer states the reported figures exclude ice cream for the full period. The current `CM_PRICE_CONTRIBUTION_PCT` contract asks for the issuer's own disclosed growth basis for the same consolidated period. On that wording, the paired disclosed underlying basis supports using **20%**, calculated as `100 × (5 − 4) / 5`, **as a result from the printed rates**. This is an issue-level source-basis determination, not full record admission or a change to the contract.

It is **not** a claim that the issuer disclosed a precise unrounded price contribution or a pure-price measure. Both displayed rates are whole percentages, the issuer's rounding method is unknown, and the published contract specifies no minimum precision. Treating the published rates as the source inputs is not automatically imputation; extra precision is not invented. Under the purely hypothetical nearest-whole rounding scenarios already documented, the result could cross the 30% scoring threshold. That material score sensitivity is retained, not concealed; reported P&L growth must not be paired with this underlying volume rate.

## Lookback boundary narrowed, not silently resolved

The historical **observation acquisition** `DEFAULT_WINDOW` at 4 December 2026 rejects a 31 March 2022 observation and admits March 2023–2026 periods. A direct `alignPeriod` replay confirms this. That function is implemented for **Hospitality observation periods**; it does not by itself decide whether a prior-year comparative used as a **Consumer multi-period derivation input** must be excluded. Conversely, the Consumer resolver takes up to five consecutive periods supplied to it and does not prove the series is complete. Therefore neither the 48-month observation window nor the presence of a FY22 comparative alone settles which series the final Consumer record should use. The existing filed comparatives and alternate calculations remain available; no value is silently substituted.

## Remaining

These determinations remove two source-interpretation uncertainties, not all work. HUL FY25 P/E still has unresolved independent public-availability timing and share-action coverage for the May 2025 price. Final lookback/as-of treatment, all-record source and no-estimate review, completed independent audit and actual Consumer freeze remain unfinished. No new approval ceremony, zero-by-default, unrounded source value or separate P/E crossing has been invented. No dataset or gate state was frozen or changed.

Reproducible outputs: `consumer-asian-fy25-direct-capital.json`, `consumer-asian-fy25-direct-resolver.json` and `consumer-hul-fy26-disclosure-decision.json`. Three capital Python tests, two resolver tests, two HUL source tests and platform typecheck passed, including negative controls for altered notes, missing scope and altered components.
