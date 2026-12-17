# Consumer proposed ten-record audit — source-row extension

**E-06 remains NOT ENTERED.** The ten-record sample is an optional proposal over the provisional 14-record pool, not a selection or precommitted final audit. This pass adds real-source work for Jubilant without overwriting the historic nine-record ledger.

## Jubilant FY25: direct consolidated P&L recheck

Using the user-uploaded page text **and word coordinates** from annual-report PDF p75, the new checker separates the right-hand consolidated statement from the other page, validates the current/prior year columns and labels, and independently recomputes:

| FY25 item | ₹ million |
|---|---:|
| Revenue from operations | 81,417.26 |
| Profit before tax | 3,094.46 |
| Finance costs | 5,225.82 |
| Depreciation and amortisation | 8,065.16 |
| PBT + finance + depreciation | 16,385.44 |
| Candidate arithmetic margin | **20.1252658220%** |

The candidate arithmetic matches. The statement separately shows loss from discontinued operations; the **continuing versus total perimeter and discontinued components remain unresolved**, so this comparison is conditional, not an admitted margin or full source audit. The previously independent Decimal scorer also reproduces all six pillars, composite and NA list for this record using the *same candidate inputs and calibration*; that is an output check, not source validation.

Jubilant's group-level restaurant classification remains unresolved: the previously identified p79 principal-activity locator was disproved by the uploaded page context. Source timing, no-estimates review, every missing/NA disposition and the rest of the record audit remain open. Original PDF bytes were operator-verified in Windows, not independently re-read in Arena.

## Ten-record partial ledger

`consumer-critical-record-ledger.json` reruns the prior nine-record checks and this new Jubilant check against the pinned optional sample. It has **28 populated metric values**: **27 partial numerical matches** (including conditional ones) and **one HUL resilience scope-review item**. Outputs were separately recomputed for all 10 proposed records. These are **not 27 passing records or an audit-agreement percentage**: there are **zero completed independent record audits**, agreement remains `null`, and nothing is gate-counted.

The ledger also carries forward the later primary-source improvement for HUL FY25 owners' profit, while keeping dissemination timing and action coverage unresolved.

## Gate-freeze contract boundary

The existing `buildFrozenDataset` is explicitly `HOSP-DATASET-FREEZE-V1` and hard-codes Hospitality's `gopMargin` and waiver. It is not safe to call it for Consumer. The Consumer snapshot/review-package code, including versioned critical-segment sampling, remains **not a gate freeze**. A genuine Consumer gate writer and acceptance of independent audit evidence are still required; no aggregate pass, genuine NA, zero-estimate count or signature is inferred from these partial matches.

## Tests

- `consumer_jubilant_record_recheck.py` checks the page's consolidated panel, labels, year-column order, source hash and `Decimal` arithmetic, and runs the separate output evaluator.
- `consumer_critical_record_ledger.py` pins the ten-record proposal, reruns the old ledger and new check, refuses an unexpected sample extension and preserves non-audit statuses.
- **18/18** source, ledger and valuation Python tests passed, including modified source amounts, swapped year columns and changed proposal digest.
