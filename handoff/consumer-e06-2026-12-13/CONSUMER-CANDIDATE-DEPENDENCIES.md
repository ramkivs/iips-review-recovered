# Consumer E-06 — dependency analysis of the existing 14 records

This is a **read-only sensitivity analysis**, not a selection, freeze or admission. It exhaustively enumerates selections of 12, 13 and 14 from the pinned 14-record/43-value pool, without changing the pool. Segment and business-model labels are provisional. It tests only the four named structural conditions: seven populated metric families, four segments, two FYs and two business models. It does not test the other E-06 requirements or V-09.

## Where effort is actually critical

| Candidate value | Only populated value for | Remaining question |
|---|---|---|
| HUL FY25 P/E | `peRatio` | The ₹10,649 crore owners' profit and price/share arithmetic match conditionally; source timing and complete share-action coverage remain unverified. |
| HUL FY26 price contribution | `priceContribution` | The 5%/4% whole-percentage calculation yields 20%, but scope and disclosure precision require resolution. |

If **either** value were withheld (this report does not decide that it should be), the unexpanded pool would have only **six** populated families. Withholding both leaves **five**. There is no 12-, 13- or 14-record combination that covers all seven in those scenarios. This puts both HUL issues on the critical path; merely choosing a different subset cannot fix family coverage.

## Record-level concentration

With all current values provisionally available, combinations meeting the four structural conditions are **44 of 91** at size 12, **10 of 14** at size 13, and **1 of 1** at size 14. Every passing 12-record combination necessarily includes all four of:

- HUL FY25 and FY26 — the only populated P/E and price-contribution records, respectively;
- Avenue Supermarts FY25 — the only provisional retailer segment record;
- Jubilant FoodWorks FY25 — the only provisional restaurant segment record.

The same four are required at sizes 13 and 14 as well. Consequently source/classification review of Avenue and Jubilant is as structurally important as HUL review: if either segment classification fails and no other existing candidate can validly fill the missing segment, four-segment coverage cannot be obtained by dropping records. This is a conditional dependency, **not a decision that those classifications fail**.

## Execution and boundaries

- `scripts/consumer_candidate_dependency_analysis.py` verifies the pinned pool/calibration, checks distinct records and finite values, and produces `consumer-candidate-dependencies.json`.
- Two new dependency tests plus eight existing source/ledger tests: **10/10 passed**. Handoff checksums verified.
- Pool evidence remains **provisional**, PDF bytes remain on the Windows host, and no selected dataset or independent record audit exists. A genuine NA, no-estimates review, independent record audit, HUL source questions, and actual Consumer gate-freeze path still need work. Existing threshold crossings remain 3/7 provisional; family coverage is not a V-09 pass.
