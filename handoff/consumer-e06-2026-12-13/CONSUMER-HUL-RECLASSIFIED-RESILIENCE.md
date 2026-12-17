# HUL FY25 margin resilience — reclassified comparative found

**Correction candidate, not admitted. E-06 remains NOT ENTERED.** A more complete reading of the already supplied FY24 annual-report extract narrows the earlier HUL FY23 scope problem without filling any discontinued-operation item with zero.

## What the source says

HUL's FY24 consolidated P&L PDF p179 includes this note, reconstructed from the **right-hand page's word coordinates** to avoid interleaved text from the facing page:

> During the quarter, there is no separate major line of business that is required to be reported as a discontinued operation. In order to enhance inter-period comparability of information, the Group has reclassified the comparative information for discontinued operation on the same basis.

The FY24 statement provides a complete FY23 comparative for all four relevant terms, and the FY25 statement's FY24 comparative matches all four FY24 current terms. In ₹ crore:

| Period/basis | Revenue | PBT | Finance | Depreciation |
|---|---:|---:|---:|---:|
| FY23 — FY24 reclassified comparative | 60,580 | 13,344 | 114 | 1,137 |
| FY24 — current as filed | 61,896 | 13,926 | 334 | 1,216 |
| FY25 — current as filed | 63,121 | 14,415 | 395 | 1,355 |

The FY23 as-filed statement separately showed **continuing** PBT ₹13,345 crore and discontinued loss ₹1 crore. The current candidate uses the continuing figure. The complete FY24 comparative instead supports using ₹13,344 crore for that year's reclassified PBT together with its accompanying revenue, finance and depreciation: it is not necessary to assume that undisclosed discontinued expenses are nil.

## Candidate effect

- Pinned working-pool value: **0.974985009540835**.
- Reclassified-series Decimal result: **0.974955777623052**.
- Actual `MARGIN_RESILIENCE_INDEX` resolver replay: **0.974956** (its six-decimal precision).
- Difference from pinned value: approximately **−0.00002923**. The actual V3 score output stays the same: composite **76.7**, quality **90**, and the full output matches.

This is a **real input discrepancy** between the existing candidate and the reclassified-series proposal, even though the score band does not change. The working pool and its seals have **not** been modified or admitted. The full-pool reconciliation now labels this field `RESTATED_COMPARATIVE_DIFFERENCE_REVIEW_REQUIRED`, rather than presenting it as a numerical match. If the reclassified basis is accepted, the record and sample must be rebuilt and newly committed; the earlier sample selection cannot simply be reused as though nothing changed.

## Remaining boundary

The note and amounts come from the previously supplied operator-extracted pages; original PDF bytes were not independently reread here. The source note supports comparable presentation, but it does not by itself establish original-document authenticity, publication timing, the complete eligible history, acceptance of all record inputs, classification, zero estimates or an independent audit. The resolver clock in the replay is hypothetical and is **not** proof of availability. FY25's P/E, and HUL FY26's price-contribution basis/precision, remain separate source-quality questions. No gate/state file was changed; P/E below 32 is not required for E-06.

`scripts/consumer_hul_restated_resilience_recheck.py` checks the pinned extracts, the coordinate-isolated note, the four term columns and the earlier baseline. `iips-platform/scripts/consumer-hul-restated-resilience-replay.ts` runs canonical EBITDA derivation, the actual resolver and the actual score engine. Four Python and three relevant TypeScript tests passed, plus strict targeted compile and platform typecheck; the integrated 43-field reconciliation tests also passed.
