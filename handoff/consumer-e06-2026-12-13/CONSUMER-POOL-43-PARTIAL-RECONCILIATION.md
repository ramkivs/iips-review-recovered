> **Update:** The HUL FY25 scope item now has a sourced reclassified-series correction candidate, with a small numerical difference from the pinned value. See [HUL reclassified resilience](CONSUMER-HUL-RECLASSIFIED-RESILIENCE.md). The original candidate remains unchanged.

# Consumer working pool — 43-field partial reconciliation

**E-06 remains NOT ENTERED.** This pass found the Britannia revenue rows in an already supplied, fuller `consumer_remaining.review.json` extract. The previous note correctly said those values were absent from the narrower `consumer_layout.review.json`, but did not locate the fuller existing extract. No new files were requested from the user.

## Britannia: six P&L values and four conditional capital values

For each of FY23–FY26 the checker identifies the consolidated P&L table and verifies that the printed total revenue equals goods revenue plus other operating revenue, in both year columns. Its PBT, finance and depreciation amounts are also cross-checked against the separately supplied pinned layout extract, and consecutive-year comparatives agree. It independently recomputes:

| Britannia candidate | EBITDA margin | Revenue growth | Margin resilience |
|---|---:|---:|---:|
| FY25 | 18.8305865292% | 6.9973230797% | 0.9548524446 |
| FY26 | 19.5198936485% | 6.7376817386% | 0.9592931548 |

All six agree with the working-pool values. A separate Decimal check of the pinned capital supplements checks recorded current-borrowing component sums and recomputes the other four metrics:

| Britannia candidate | Debt / EBITDA | ROIC |
|---|---:|---:|
| FY25 | 0.3689307458× | 41.5128257350% |
| FY26 | 0.3692197402× | 41.6761106863% |

These four are **conditional supplement-arithmetic matches**. The underlying borrowing-note semantics, current-maturity classifications, including an unlabeled FY26 row, debt/capital completeness and timing have not been independently admitted; the original PDF bytes were not reread. Do not interpret a subtotal match as completed W07 validation.

The FY23 comparative column also gives a **hypothetical FY22 extra period**. Adding it would yield resilience **0.9240661131** for FY25 and **0.9320744410** for FY26, rather than the candidate 0.9548524446 / 0.9592931548. This is a sensitivity only: FY22's independent annual-period eligibility and the complete lookback are not established. No value has been replaced.

## Full 14-record working-pool reconciliation

`consumer-pool-partial-reconciliation.json` re-runs the previous ten-record partial ledger, Dabur FY25 check, Nestlé FY26 check and the two new Britannia checks, and reconciles their fields against the pinned 14-record pool:

- **43/43 populated metric values have a recorded status**; duplicate and missing entries are refused.
- **42** have partial numerical matches, including conditional cases; **one** (HUL FY25 margin resilience) remains explicitly `SCOPE_REVIEW_REQUIRED`.
- This is **not 42 accepted inputs or a 97.7% audit result**. The matches include provisional source scope, denominator, action-coverage and precision conditions. HUL FY26 price contribution is conditional; HUL FY25 P/E still has dissemination/share-action limitations. HUL FY23 continuing-versus-total treatment remains unresolved for the one explicit scope-review item.
- **0 complete independent record audits; agreement is unknown.** Operator-extracted pages and hashes are not original PDF bytes, and the selected dataset, classification, time eligibility, zero-estimate status and source admission remain incomplete. The sample was proposed after exploratory work.

The two new P&L/capital reports are `consumer-britannia-full-pnl-recheck.json` and `consumer-britannia-capital-recheck.json`. The umbrella script is `scripts/consumer_pool_partial_reconciliation.py`. Seventeen targeted tests passed, including changed totals, missing labels, swapped columns, changed note values, broken supplement binding, duplicate/missing field evidence and changed candidate values. This pass did not write a commitment, alter the pool, freeze a dataset, or edit gate/state files.
