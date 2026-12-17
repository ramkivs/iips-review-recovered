# Consumer: E-06 entry path and V-09 P/E lead

**E-06 is NOT ENTERED.** This pass advances the two requested routes without treating a threshold crossing as an E-06 condition or altering any candidate, gate/state, Hospitality file or official observation set.

## 1. What E-06 actually checks

The current Consumer `e06Shortfalls` aggregate predicate checks a minimum of 12 observations, a dataset digest and evidence path, exactly seven band families, two fiscal years, at least four Consumer segments, a `MARGIN_RESILIENCE_INDEX` path, zero estimated observations, and the minimum audit sample with 100% agreement. Its code **does not test P/E below 32, or threshold crossings**. A synthetic contract test demonstrates that distinction. The executor receives aggregate assertions; it does not prove source admissibility or independently audit records. Notably its missing estimated-observation count defaults to zero, which cannot be used as proof of no estimates.

The Consumer plan additionally lists model diversity and a genuine recorded NA. The Consumer sector executor currently declares segment and resilience checks only. This difference is **not** treated as a new statutory gate check or silently discarded; the plan's remaining evidence obligations must be reconciled when the dataset is assembled. A missing field or structural engine pillar NA is not automatically a genuine observation-level NA.

### Working dataset and actual status

The 14 pinned observations remain the working pool, not an accepted final dataset or a freeze. All seven families are populated provisionally, and the pool has two years and four provisional segments. Their admission is not established. The existing optional versioned ten-record review sample covers the critical segments and exceeds the 20% minimum; it is **not a precommitted final audit** and its prior partial checks cannot retroactively become one. No full independent record audit is complete. For a future accepted 12–14 record dataset, at least three complete records represent 20% or more, subject to the applicable sample rules; V-09 separately requires re-deriving at least 20% of inputs.

The actual Consumer freeze writer and acceptance of independent source audits remain unimplemented. Do not substitute the Hospitality writer, fabricate a digest, default unknown estimates to zero, or enter state based on the hypothetical aggregate test.

### Critical existing evidence

- HUL FY25 P/E: 51.835968× using the required price × shares ÷ owners' earnings, not EPS. As previously corrected, R-6 tests recorded actions; it does not automatically prove an empty list complete. Timing, action coverage and source interpretations are evidence questions, not a separate P/E-below-32 rule.
- HUL FY26 pricing: the issuer-labelled consolidated annual 5% USG and 4% UVG produce a 20% price-plus-mix residual. The rates are issuer-disclosed to whole percentages; **reported rounding alone is not automatically an imputed/estimated observation**. The release's acquisition/disposal adjustment, mix definition, excluded ice cream and precision still need to be assessed for the actual matched-scope record; they must not be replaced with imagined unrounded values. Existing work establishes arithmetic and qualifications, not final source admission.
- Avenue's retail evidence is parent-specific and Jubilant's cited activity locator did not establish the full group's restaurant activity. The classifications and full record evidence remain provisional, not failed automatically.

## 2. V-09 valuation lead: Emami

The pinned earlier Emami evidence was independently re-parsed for the dated May 16 consolidated results and the May 30 BSE row. The reported owner-profit row is **₹80,646 lakh**; the same release reports ₹1 paid-up capital and 43,65,00,000 shares. At **₹584.15**, the separately calculated multiple is **31.617374×**. The earlier FieldResolver diagnostic independently reproduces that number under an empty-action-list assumption.

Together with the provisional HUL **51.835968×**, this provides a real-source **candidate** pair on opposite sides of 32. Emami is **not** a member of the 14-record working pool and has not been selected or admitted. Both sides need source/period/classification review and a bound V-09 set before a crossing can be counted. The published annual report's later, more precise earnings amount is not backdated to the May 30 valuation; use the timely release amount at its reported precision. The source's document date is not independently verified exchange dissemination, and the available action screen does not establish complete action coverage. Neither unknown is converted into an automatic rule refusal or an assertion that there was no action.

The separate Decimal re-parser checks the annual/quarter column sequence, owner-profit row, ₹1 share-capital row and release-cover share count, BSE exchange/date/security identity and all input pins. It does not create an Emami observation. Output: `consumer-emami-pe-crosscheck.json`.

## Validation and next boundary

Five new Emami tests and four existing Dabur tests passed, including changed column order, mismatched share count and wrong or duplicate security. The existing real `FieldResolver` diagnostic returned 31.617374× for Emami and 15.050814× for ITC (the latter is **total** earnings, not continuing). The new E-06/V-09 boundary test and platform typecheck passed.

Next actual entry work is source admission and the Consumer-specific freeze/audit acceptance path for a selected population. P/E below 32 is **not** a prerequisite for that entry. No additional source requests were made in this pass.
