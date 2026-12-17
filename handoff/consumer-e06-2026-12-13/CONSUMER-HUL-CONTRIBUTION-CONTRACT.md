# HUL FY26 price-contribution — contract and precision review

**Status: REVIEW REQUIRED, not admitted. E-06 remains NOT ENTERED.** This review uses the previously uploaded source pages and the actual Consumer scoring engine. It does not change any candidate value, seal, gate or governance state.

## What the issuer actually disclosed

The FY26 results presentation p6 labels the headline **consolidated** and gives **5% underlying sales growth (USG)** and **4% underlying volume growth (UVG)**. The FY26 results release p47 repeats the annual pair, and its footnotes say:

- USG excludes the change resulting from acquisitions and disposals;
- UVG includes the impact of mix of turnover realisation of products sold;
- reported figures exclude Ice Cream for the full reporting period.

These are important qualifications, not reasons to replace the figures. The PA 029 / `CM_PRICE_CONTRIBUTION_PCT` contract calls for revenue and volume growth on the **same consolidated period and scope**, with positive revenue growth; its residual is described as **price plus mix**, not pure price. The source provides a consolidated headline and paired annual figures, which support further consideration. But the acquisition/disposal-adjusted sales basis and mix-inclusive volume definition need to be reconciled with the contract's intended residual before treating the resulting 20% as an admissible audited metric. In particular, do not claim that this residual is a separately disclosed pure-price contribution.

The continuing-operations consolidated P&L p184 reports revenue from operations of ₹64,468 crore versus a **restated continuing-operations comparative** of ₹61,328 crore, or approximately **5.12%** growth. That is not the same stated basis as USG. It must **not** be silently paired with the issuer's 4% UVG or presented as an alternative valid price contribution.

## Precision can change the score band

Using the two printed rates as numbers gives `100 × (5 − 4) / 5 = 20%`, as already recorded. The issuer's rounding method is not established. If, purely hypothetically, both rates were rounded to the nearest whole percentage point, the possible input intervals would be `5% → [4.5, 5.5)` and `4% → [3.5, 4.5)`. Under that **assumption only**, the residual has infimum 0% and supremum approximately 36.36% (neither endpoint attained). Thus the 30% scoring threshold can be on either side of equally displayed values; this is **not** evidence of the actual unrounded inputs.

Actual `ConsumerScoreEngineV3` replay on the unchanged HUL FY26 candidate inputs:

| Scenario | Contribution | Quality | Composite |
|---|---:|---:|---:|
| Candidate arithmetic from displayed 5% / 4% | 20% | 40 | 52.7 |
| Hypothetical 4.8% / 4.2% | 12.5% | 40 | 52.7 |
| Hypothetical 5.4% / 3.6% | 33.33% | 60 | 65.5 |
| Withhold the contribution | Missing | Engine marks quality unavailable | 75.0 |

The last row is **only an engine-renormalisation sensitivity**: it is not an approved score, a genuine `NOT_APPLICABLE` decision, or a recommendation to withhold the input to improve the composite. Its large change illustrates why scoring replay alone cannot establish source admissibility. Neither hypothetical rate has been inserted into any record.

## What is resolved and what is not

- **Resolved arithmetic:** the displayed pair produces 20%; the issuer supplies group-labelled annual information and disclosed definitions.
- **Not resolved:** whether the underlying, mix-inclusive basis is accepted for the governed residual; how the displayed precision is treated under zero-estimate and independent-audit rules; and the final selected-record source review. No rounding policy or extra precision is invented.
- HUL FY26 is the existing pool's **only populated pricing family value**. An eventual decision to withhold it would reduce provisional seven-family coverage to six; this diagnostic itself makes no such admission decision. V-09 threshold coverage remains separate.

## Reproducibility

`consumer_hul_contribution_contract.py` pins the supplied source extract and pool, checks the two disclosed rates, their definitions and the statement comparative, then calculates the conditional precision envelope. `consumer-hul-contribution-sensitivity.ts` pins the candidate pool and calls the real score engine for the four cases. JSON outputs are alongside this report. The contract/source test suite passed **16/16**, the engine sensitivity assertions passed, and platform typecheck passed. The source pages were operator-extracted; original PDF bytes were not re-read in Arena.
