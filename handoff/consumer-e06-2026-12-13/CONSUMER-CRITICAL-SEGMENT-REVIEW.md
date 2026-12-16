> **Update:** The uploaded source-page context supersedes the prior lead-only HUL FY25 profit and Jubilant p79 descriptions. See [critical source findings](CONSUMER-CRITICAL-SOURCE-FINDINGS.md).

# Critical segment anchors — source-lead and identity reconciliation

**E-06 remains NOT ENTERED.** This pass uses existing extracts only. It does not adjudicate classifications, select records, change the proposed sample, or assert independent record audit completion.

## Results

The previously extracted annual-report identifier leads were cross-checked against the actual pinned 30 May 2025 BSE CSV bytes; the script checks the ISIN, security code, ticker, date, market segment, instrument type and CSV line. This strengthens the **identity cross-check**, not the classification.

| FY25 record | ISIN / BSE code | Provisional classification | Existing source lead to examine |
|---|---|---|---|
| Avenue Supermarts | `INE192R01011` / `540376` (`DMART`) | retailer / retailer | Annual-report PDF p201 has scan hits for principal activity, retail and consolidated context; extracted activity block at y151.2 is a lead, not preserved source prose. |
| Jubilant FoodWorks | `INE797F01020` / `533155` (`JUBLFOOD`) | restaurant / restaurant | Annual-report PDF p79 has page-level scan hits for principal activity, restaurant and consolidated context. The scan does **not** establish that those words describe the same subject or business scope. |

The annual-report PDF identifiers and their page numbers are from the operator-supplied scan; source PDF bytes were **not** reopened in Arena. The BSE CSV supports the dated listed-security identity, not the nature of the business, group perimeter, filing availability, or share-action completeness. The original full activity-page prose was not in the supplied extract, so neither page-level keyword proximity nor brand names is being promoted to a classification decision. Pinned source refs and scan leads are in `consumer-segment-anchor-review.json`.

## Financial cross-check and scope

The prior independent numeric trace yields Avenue FY25 EBITDA margin **7.7691905310%** and Jubilant FY25 **20.1252658220%**, matching their candidate calculations within the recorded six-decimal precision. This is not a fresh interpretation of the original PDFs or an audit of the full record. Avenue's P&L page text was also previously checked; Jubilant's trace is extracted numeric/label coordinates.

For Jubilant, the **continuing** PBT, finance and depreciation terms match the candidate arithmetic, but the discontinued operation's expense components have not been demonstrated to align with the total scope. A separate prior sensitivity uses total PBT plus cash-flow finance/depreciation adjustments against continuing revenue: **19.9416069762%**. It is **not a corrected or admissible metric**, because cash-flow adjustments and discontinued revenues/expenses have not been proven aligned. Both arithmetic figures are within the current 15–25% margin band; that does not resolve the accounting perimeter or the gate audit.

## Important proposed-sample gap

Avenue is in the earlier proposed 9-of-14 sample; **Jubilant is not**. Because Jubilant is the sole provisional restaurant segment anchor, its exclusion from that exploratory sample leaves a classification and input-evidence blind spot. The existing sample was not a final precommitment; do not retroactively call it final. When the actual selected population is pinned and before its independent audit, regenerate the deterministic sample and **add Jubilant as an explicit critical-segment audit record** if it is not already included. This is a proposed risk-based addition, not a completed audit or a change to the historical sample.

The next evidence review should examine the **already archived** Avenue p201 and Jubilant p79 in context, plus the necessary source timing and scope, and separately resolve Jubilant's continuing/total accounting terms. No new broad PDF collection is justified by this pass.

## Verification

`consumer_segment_anchor_review.py` pins the pool, identity scan, identity crosscheck, segment scan, prior numeric sample, scope review, proposed sample and BSE CSV; checks cross-source identifiers and margin arithmetic; and preserves unresolved statuses. Two new tests cover explicit non-audit statuses and rejection of tampered identifier/metric. Together with the dependency and filing suites, **12/12 tests passed**. No gate/state or Hospitality changes.
