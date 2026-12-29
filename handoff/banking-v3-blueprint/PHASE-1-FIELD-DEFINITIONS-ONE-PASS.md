# Banking Phase 1 — field-methodology pass

This pass adds review-only definitions and issuer-specific caveats to **160** non-BVPS, non-market rows (10 fields × four quarters × four banks). The 16 BVPS rows and 16 market rows retain their separate source reviews. It does not change numbers, proof, formal gates, qualifications, scoring or routes; all rows remain withheld under the existing assessment.

| Field | Evidence needed to compare |
|---|---|
| ROA / ROE | Reported discrete period, denominator (average assets or equity), calculation scope and annualisation. Never construct a quarter from an annual or year-to-date ratio. |
| NIM | Average interest-earning assets, on/off-book coverage, period and annualisation. AU reports off-book inclusion; HDFC total-assets NIM differs from IEA NIM; SBI domestic and whole-bank NIM differ. ICICI FY26 glossary and quarter footnotes provide issuer-specific leads, not blanket cross-bank equivalence. |
| CASA | Deposit numerator and denominator, period and geographic scope. SBI source leads are domestic. |
| GNPA / NNPA | Gross/net **advances** basis and matching scope. ICICI customer-assets ratios are a distinct series, not substitutions. |
| CET1 / CAR | Exact capital component, risk-weighted denominator, scope and profit/dividend treatment. AU Tier I is not CET1; its Pillar III values remain text-only leads. SBI Q3 separately reports profit-inclusive figures; do not swap them into the other basis. |
| Growth | Same-period, reported advances growth, not AUM or portfolio growth. AU reports distinct portfolio and advances growth. ICICI Q2 reports distinct growth including/excluding overseas FCNR(B)-backed loans. |
| Cost-to-income | Reported numerator, denominator and exclusions. HDFC's core cost/income is not automatically equivalent to total cost/income. ICICI's FY26 glossary defines its own cost/income basis. |

SBI Q3 FY26 NIM has an unresolved **2.99 vs 2.98** source/comparative discrepancy; SBI Q2 FY27 ROE and other missing quarterly metrics are not backfilled. The explorer's inline methodology section presents the same caveats on each applicable row; it is **not** a new gate or proof that a row satisfies any gate. The source-specific details and page locators remain in the linked `PHASE-1-NIM-SOURCE-REVIEW.md`, `PHASE-1-CAPITAL-SOURCE-REVIEW.md`, `PHASE-1-BANKING-FY26-ANNUAL-REVIEW.md` and `PHASE-1-ALL-ROWS-SOURCE-PASS.md`.

The branch's calendar PDF is an **NSE** holiday circular, not a BSE open-day record. Neither `corporate_actions_coverage` nor `calendar_open_record` is promoted: both remain **not_evidenced**. A matching file hash, URL or issuer date is not proof of original attachment or contemporaneous capture. Existing historical date flags and as-of ceilings remain unchanged.
