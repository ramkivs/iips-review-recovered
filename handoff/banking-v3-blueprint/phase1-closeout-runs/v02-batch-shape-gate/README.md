# Batch source selection and Phase 2 shape test — research only

The 176 rows are not all source-verified or eligible. The batch selects existing source *leads* for the 147 previously unselected rows using each family’s standalone-basis rule, while preserving the original evidence and unresolved gate columns. Four AU CET1 leads select the already-attached Pillar III physical page 2; equality with Tier I is not a substitution. Source selection is not a finding that the quoted value is in the right column, a comparable basis, or historically available. Any `NONE_KNOWN_NOT_A_VERIFICATION` conflict label means no known conflict, not proof that all sources agree. Prior 29 selections are retained. This is not a new PDF-by-PDF verification, hash check or calendar recheck.

## HDFC NIM locked for source selection

Use standalone **interest-earning-assets NIM**, not total-assets NIM. Read the issuer's printed precision: Q3 FY26 3.5%, Q4 FY26 3.5%, Q1 FY27 3.4% (each physical p13), Q2 FY27 3.32% (physical p3). The related total-assets figures are 3.35%, 3.38%, 3.26%, 3.16%; these different denominators are not conflicting editions. The full averaging/annualisation and cross-bank comparability remain unverified; this rule does not create extra decimal places or admission.

## SBI Q3 source observations

The Q3 FY26 Results physical p1 labels standalone and consolidated columns; text extraction from the capital rows is OCR-noisy, but displays a standalone CET1 10.99% and a Basel III CAR row. The accompanying presentation p8 prints 14.04% capital adequacy and p30 plots CET1 10.99% with total 14.04%, with the note **including 9MFY26 profits: 12.57% CET1 and 15.62% CAR**. For the hypothetical source-selection scenario use the plotted pre-inclusion pair. They remain pending regulatory RWA/profit-treatment comparability and provenance, not formally eligible.

Presentation p8/p23 states Q3 whole-bank NIM **2.99%**, domestic **3.12%**; p23 separately states nine-month whole-bank/domestic **2.95%/3.08%**. The Q4 presentation p24 reports the Q3 whole-bank comparative as **2.98%** with a general regrouping/reclassification note; this is a real unresolved same-series value difference. The scenario explicitly selects the original Q3 source, not a claim that the discrepancy is resolved or the denominator compatible. Nine-month ROE and both derived BVPS figures remain masked.

## Failing checks and scorer boundary

`three_archetype_mask_scenario.csv` selects AU (small-finance), HDFC (private-universal) and SBI (public-sector-universal), each over four quarters. These archetype labels are research classifications, not qualification. Assuming the three SBI leads are available, SBI Q3 reaches **10 visible / 12 and six pillars** as a hypothetical shape only. **Correction:** AU Q3 remains **10/12 but five pillars**, not a pass: CASA and gross-advances growth are masked (rows 27 and 31), leaving both funding and growth absent. My earlier summary understated this separate shape failure.

`exact_failing_rows.csv` contains the row-level outstanding evidence checks in this cohort, plus masked rows that cause an actual shape failure. Entries repeat inherited open checks; the list is not a list of confirmed value conflicts. The SBI NIM true discrepancy is separately identified. Permitted masks in an otherwise passing hypothetical shape are not represented as failures by themselves. The generic row checks should not be cleared just because a class source was selected.

There is **no implemented v0.2 scorer** and the candidate component transforms, calibration and eligible input set are not locked. A score cannot be honestly run. The shape evaluator was run; formal Phase 1/Phase 2 admission remains false, with zero certified comparable quarters. No zero-imputation, fabricated score, V1 fallback, registry or routing change was made.
