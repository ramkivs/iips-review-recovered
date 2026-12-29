# Banking Phase 1 — consolidated source and definitions pass

The current offline explorer covers **192 rows** (four banks × four quarters × 12 fields). This is a review completion statement, not Phase 1 qualification or proof that all evidence gaps are closed.

| Row group | Coverage in explorer | State |
|---|---:|---|
| Ten non-BVPS/non-price fields | 160 | Review-only definitions and issuer-specific basis exceptions linked to every row; reported values and existing gates unchanged. |
| BVPS | 16 | Quarter-level source checks linked; FY26 annual-report contexts linked for four banks. SBI ₹512.31 remains context, not a substituted input. |
| Market close | 16 | 16 quarter-date Windows-exported references and 16 third-party references linked as claims, plus BSE local/reference evidence and separately labelled 24 December claims. No close admitted. |

Specific outcomes: the HDFC Q2 draft's standalone label conflicts with its chart (379 standalone / 395 consolidated); the HDFC Q4 pointer and presentation remain separate; SBI FY26 annual report directly reports 512.31 per share; ICICI FY26 annual report reports 471.18 and defines BVPS; AU reports distinct advances vs portfolio growth and off-book NIM; ICICI advances NPAs remain distinct from customer-assets ratios; SBI Q3 NIM 2.99 vs 2.98 and profit-inclusive capital alternatives stay explicit. These are evidence leads, not inferred or substituted scores.

**Remaining blockers** are substantive, not requests to repeat the work: authenticate original filing-to-document linkage and chronology; reconcile period-specific definitions, scopes and reported discrepancies; establish share/equity and action basis; and verify a suitable EOD close, exchange calendar and identity/adjustment continuity. `corporate_actions_coverage` and `calendar_open_record` remain **not_evidenced**. No qualification gate, V1 engine, routing, calibration, scoring, Phase 2 input or protected inventory has been changed. The 192 current non-admissions are conservative review results, not a finding that every row is ineligible.

Evidence and detail: `PHASE-1-FIELD-DEFINITIONS-ONE-PASS.md`, `PHASE-1-QUARTERLY-BVPS-SOURCE-AUDIT.md`, `PHASE-1-BANKING-FY26-ANNUAL-REVIEW.md`, `PHASE-1-WINDOWS-EVIDENCE-REVIEW.md` and the row explorer. The 2026-12-13 historical pilot, its review-as-of and the 2026-12-24 study ceiling are distinct; later receipt or capture claims are not backdated. The locally included calendar is an NSE holiday circular, not BSE open-day proof.
