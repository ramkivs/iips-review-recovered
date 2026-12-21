# HDFC Bank pilot — preliminary scope and return-basis review

## Authorization boundary

The user agreed to provisionally adopt **135 calendar days** for quarterly period-age design and testing. This does **not** authorize live activation, an annual-context threshold, changing Banking v1, a scope change, an ROA/ROE formula, source admission, or a routing/certification change. Apply the new limit only in the isolated experiment until the necessary methodology, source rights and implementation controls are complete.

## Why scope matters, using a real disclosure as a lead

The [BSE-hosted September 2026 results](https://www.bseindia.com/xml-data/corpfiling/AttachLive/f5d5fb37-aa66-401c-85d6-58ccd3982828.pdf) separately publish bank **standalone** and group **consolidated** statements. Its parsed standalone table reports quarter PAT ₹19,509.96 crore, while the consolidated table reports ₹20,700.03 crore **after minority interest** and ₹21,537.09 crore **before minority interest**. These are different measures; bank-only regulatory ratios cannot be silently labelled as consolidated group measures. The consolidated notes describe group subsidiaries including insurance entities, and state quarterly results received a limited review, which is not the same as an annual audit.

These parsed figures are navigation evidence, not admitted source rows: no original byte hash, official dissemination timestamp, visual row recheck, normalization, completeness or rights validation has been performed. Indeed, the parsed standalone table contains internal transcription inconsistencies (for example displayed total income and PBT do not reconcile to displayed components), illustrating why automatic extraction cannot be trusted uncritically. No figure here has been sent to a scorer.

## ROA/ROE: no false equivalence

The bank's standalone filing reports a **quarterly average-assets ROA that is explicitly not annualized**; its FY26 annual column is on a different duration. W10's current ROA/ROE mapping instead derives annual profit divided by closing assets/equity, and refuses that deviation by default. These are not interchangeable. Annualising a rounded single-quarter percentage, using a closing denominator, or combining parent-only profit with group assets would all introduce assumptions and possible scoring changes.

Recommended analysis for the next stage, **not a policy decision**:
- Evaluate a clearly labeled **bank standalone** score if its eight required ratios can be obtained consistently, with bank-only scope disclosed; separately surface consolidated/group performance as context, never combine the two into an undisclosed composite. This would differ from W10's default consolidated policy and needs an explicitly versioned approved path.
- For each return ratio, compare the issuer's own reported definition to a controlled, auditable trailing-period numerator/average-denominator alternative, including profit attributable-to-owners versus total profit and equity/asset average conventions. Do not infer an average from two endpoints unless the methodology expressly authorizes that approximation. Require complete comparable periods, correct YTD-to-quarter conversion, as-of publication timing and calibration/threshold validation. If a needed item is absent, refuse rather than impute.
- Review whether quarterly (possibly volatile or rounded) ratios are suitable for the frozen annual calibration; preserve existing v1 and do not call a new prototype certified without governance.

## Remaining gates

Confirm original source/bytes and publication timestamp, provider/access/display rights, independent field reconciliation, permitted standalone or other scope, approved definitions and threshold recalibration, identity binding, actual current-data pipeline and end-to-end tests. These remain unresolved. P2 stays BLOCKED and P3 remains IN PROGRESS.
