# Consumer E-06: original-PDF admission findings

**Issue-level decisions, not a dataset freeze.** The archived source PDFs at evidence commit `b7359b0b09c171a611e42b9604bf33d41b7528a3` were read directly and hash-verified. This supersedes earlier notes that had only the Avenue parent-company evidence and an unhelpful Jubilant p79 locator.

## Two segment classifications are supported

- **Avenue Supermarts FY25 — retailer.** The consolidated financial statements' PDF p234 say **“The Group is into the business of retail in India”** and identify a single reportable business segment. PDF p201 independently identifies the holding company's organised retail and D-Mart supermarkets. This supports the working-pool `retailer` classification at **group**, not merely parent, scope.
- **Jubilant FoodWorks FY25 — restaurant.** The consolidated financial statements' PDF p78 say the parent and its subsidiaries, together the **Group**, are engaged in wholesale and retail sales of food and that Domino's is operated by the parent, subsidiaries and sub-franchisees as applicable. PDF p3 describes the Group as a food-service company and identifies its quick-service brands. This supports the working-pool `restaurant` classification. The stated network includes sub-franchisees; it is **not** claimed that every outlet is consolidated.

These are reasoned source-based classification determinations, not declarations that the two entire records are admitted. In particular, Jubilant's P&L discontinued-operation perimeter and record source timing are separate. The two other pool labels, staples and discretionary, and the rest of the records still require their own admission checks; four fully admitted segments cannot yet be claimed.

## Two source issues clarified

- **HUL FY25 resilience:** the original FY24 consolidated P&L PDF p179 itself shows FY23 PBT **₹13,344 crore**, and states comparative discontinued-operation information was reclassified on the same basis. The old pool uses ₹13,345 crore. This confirms the source discrepancy independently of the previously uploaded extract; the proposed corrected resilience is **0.9749557776**, but the original base and dependent P/E supplement have not been reissued or admitted.
- **Dabur FY22 lookback:** the original FY23 consolidated P&L PDF p355 provides an explicitly labelled FY22 annual comparative: revenue ₹10,888.68 crore, PBT ₹2,268.68 crore, finance ₹38.60 crore and depreciation ₹252.89 crore. The previously discussed additional period is therefore **actually present in the original statement**, not a hypothetical source. Its eligibility in the final lookback remains dependent on the selected as-of/window and source policy. The existing hypothetical sensitivity, not an admitted replacement, remains 0.984863 for FY25 and 0.986435 for FY26.

No observation, gate state, base seal or supplement was changed. Full input/source admission, final selected as-of, no-estimate verification, a completed independent audit, and a Consumer freeze remain outstanding. **E-06 remains NOT ENTERED.** No additional files were requested.

`scripts/consumer_archived_admission_checks.py` verifies the original PDF bytes and cited statements, and emits `consumer-archived-admission-checks.json`; five direct-source tests passed, including refusal of changed PDF bytes and missing issuer text. The earlier full-pool PDF byte hashes remain verified.
