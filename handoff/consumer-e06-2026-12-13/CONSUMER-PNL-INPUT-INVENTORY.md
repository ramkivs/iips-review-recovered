# Consumer E-06: raw P&L input inventory

**Exploratory denominator work, not an audit or gate pass.** To make the open input-coverage question concrete, `consumer-pnl-input-inventory.json` inventories the four P&L terms (revenue, PBT, finance cost, depreciation) stored for every source period in the 14 active base seals. It reconstructs the pinned pool, checks the proposed sample pin and lists the stored values and source locators. It does not reread the PDF bytes or establish that values are source-admissible.

| Counting approach for this restricted P&L universe | All 14 records | Four-record proposed sample |
|---|---:|---:|
| Record–period–field occurrences | 148 | 36 (24.32%) |
| Distinct issuer–period–field keys | 96 | 24 (25%) |

Repeated years used in both FY25 and FY26 explain much of the difference. The sample's nine populated engine metrics are a third, **different** measure. The 36 occurrences and 24 distinct keys are terms **in sampled records**, not terms independently audited or accepted. Sample membership is not evidence of agreement. Prior partial arithmetic checks remain useful but do not complete these audits.

## Why this does not establish the 20% input floor

- This inventory covers the four stored **base P&L terms only**. It excludes the capital, underlying-growth and P/E supplements, classifications, source/timing inputs and any missing or alternate source terms. Therefore neither 36/148 nor 24/96 is the full input-universe percentage.
- The grouping deliberately uses issuer, period and field, and ignores differences in reporting basis or source edition. There are **no conflicting stored numeric values under those keys** in the current base seals, but that does not validate the grouping or mean no source conflicts exist. Notably the proposed HUL FY23 reclassified PBT differs from the original stored value and is **not yet in the pinned base**. Distinct sources or restatements may require separate audit units.
- The denominator and independence interpretation must be determined for the actual final dataset and applicable E-06 rule; this exploratory definition does not decide either. The proposed sample predates neither all exploratory reviews nor the final population, and must be recomputed after any accepted changes.
- Two stored P&L term occurrences are marked operator carryovers. That identifies a transcription route, **not** proof of an estimate or a correct value. Zero estimates for the final population remains unverified.

Four targeted TypeScript tests and six existing Python sample tests passed; platform typecheck passed. A separate stricter targeted compile exposed a **pre-existing** `consumer-asian-correction.ts:117` typing error in a transitive import, so that strict invocation did not pass; the regular platform typecheck did. No gate/state, seal, selected dataset, or Hospitality file was changed. **E-06 remains NOT ENTERED.**
