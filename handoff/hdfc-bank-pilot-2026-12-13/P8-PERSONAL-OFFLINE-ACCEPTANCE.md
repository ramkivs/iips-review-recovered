# P8 — personal offline acceptance, narrowly scoped

The user confirmed the displayed offline holding snapshot, historical provisional 69.6 score, eight band scores, weighted contributions and caveats by pasting the enhanced viewer output. This accepts the usability of this manually supplied personal workflow, not a certified assessment or general investment product.

## Reproducible path

1. Download `hdfc-portfolio-score-breakdown.html` from the score breakdown preview, then open it locally. Select the existing private holding JSON. The viewer matches the domestic ISIN and renders the score and optional non-live snapshot without embedding the holding in the HTML.
2. Review the as-of date and caveats: HDFC standalone Q2 FY27, 13 December 2026 EOD, reported figures without additional annualisation, unvalidated quarterly thresholds, three neutral pillars, manually asserted source/revision dates. Snapshot capture date is not quote time or proof of the holding at the score date.
3. If an actual correction is manually found and reviewed, follow `P5-LOCAL-MANUAL-REVISIONS.md`; do not assume an omitted revision can be discovered by the tool. Generate a separate local viewer rather than overwriting the standard file.

## Checks rerun

- Local scorer, identity and manual revision tests: 10/10. Controlled cases cover wrong identity, missing inputs, invalid dates, later fictional correction, ambiguous or unreviewed latest revision, and refusal without fallback.
- Offline viewer: 8/8, including output consistency, identity refusal, fictional correction, snapshot labels and reconciliation of individual bands and contributions. Browser behavior is exercised in jsdom; user separately confirmed the displayed view.
- Independent Decimal arithmetic: 2/2; 69.575 rounds to 69.6. This is independent arithmetic, not independent source or human review.

## Reading the result

The HTML is a fixed historical manual snapshot, not a current score; it does not enforce rolling freshness. The known W11 restatement lookahead issue matters if the separate W11 path is used for historical backtests; this viewer does not call W11. Per the P9 decision, broader authentication, exhaustive revision-history work, distribution and shared/live integration are permanently outside this tool’s scope, not pending acceptance gates.
