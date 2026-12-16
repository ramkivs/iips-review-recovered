# Consumer record audit — split-page re-derivations and HUL perimeter issue

## Progress

From the uploaded 20-document/34-page set, the independent labelled-row Decimal check now covers P&L-derived metrics on **all nine proposed sample records**. The previous pass matched 8 values on five records; this pass independently re-identified and matched **12 further values on four records**, for **20/20 partial metric comparisons**. This is not a 20/20 full-record audit, nor a gate agreement percentage: the inputs, classification, source time, outputs, non-applicability and estimate status of the complete records have not all been independently audited.

| Record | EBITDA margin | Revenue growth | Margin resilience |
|---|---:|---:|---:|
| Marico FY25 | 21.6692826147% | 12.2034600642% | 0.9523071582 |
| Marico FY26 | 18.6026008376% | 25.6670667528% | 0.9278663828 |
| Asian Paints FY25 | 18.7474229936% | −4.4770308156% | 0.8938169950 |
| Asian Paints FY26 | 20.8739771254% | 4.9487960993% | 0.9081698258 |

The new calculations locate values from printed labels and verify each annual prior-year comparative against the preceding annual filing. For Asian Paints each year's revenue was independently bridged both as products + services + other operating revenue **and** total income less other income. Population SD/mean uses the **three** available years for FY25 and **four** for FY26, which accounts for FY26's `0.9081698` rather than the earlier three-year `0.9042226` diagnostic. The report `consumer-split-source-check.json` preserves every printed source line and the separately calculated values; all 12 comparisons match within 1e-10. This uses the operator-uploaded extracted PDF text; Arena did not read the original PDFs.

## New finding — HUL FY25 resilience requires scope review

The independent source re-read exposed a real perimeter difference in HUL's FY23 historical input:

- FY23 annual report p141 explicitly labels ₹**13,345 crore** as **profit before tax from continuing operations** and separately shows **₹(1) crore** discontinued operations before tax.
- FY24 annual report p179 shows the FY23 comparative **profit before tax ₹13,344 crore**; FY24 and FY25 history use the filed PBT rows. The existing FY25 resilience candidate used **13,345**.
- Recomputing the existing candidate reproduces **0.9749850095**. Replacing **only** that PBT term with 13,344 gives a sensitivity **0.9749557776**. This substitution is **not** an admissible corrected input by itself: the discontinued-operation revenue, finance and depreciation perimeter also needs support. Both values remain above 0.8; neither supplies the missing below-threshold V-09 crossing.

This is a **scope-review-required discrepancy**, not a passed record audit and not proof of a material misstatement or intentional error. We did not alter any pilot observation, seal, gate or Hospitality data. Full printed row citations and calculation are in `consumer-hul-resilience-scope-check.json`; the script deliberately refuses to label the alternative as a valid correction.

## Remaining checks

The proposed nine records contain 27 populated metrics. Twenty have had the partial labelled-row/arithmetic comparison; seven remain: four Asian Paints debt/EBITDA and ROIC values, HUL FY25 P/E and margin resilience, and HUL FY26 price contribution. The FY25 HUL resilience **was examined and flagged**, but it is not counted as a match pending perimeter resolution. HUL FY26 price contribution also remains subject to its rounded price-plus-mix scope; HUL P/E needs date-aligned earnings and complete action evidence. All nine records still need complete provenance/period/classification/NA/zero-estimate and independent-output review. **Zero full record audits are claimed; the audit agreement percent is not established.**

Consumer-specific actual freeze builder and independent audit adapter remain unimplemented; only a read-only Consumer preflight exists. E-06 remains NOT ENTERED. V-09 remains a separate threshold-coverage requirement, with 3/7 provisional families crossed in the unchanged pool.

## Tests

`PYTHONPATH=scripts python -B -m unittest scripts/test_consumer_record_filing_checks.py -v`: 4/4 passed, including 12 split-page comparisons, the HUL discrepancy, and missing/duplicate row refusal. Evidence pinned to uploaded JSON SHA-256 `9183090774070b81c3852645a9dc6c1131faf9ecedcfd2c8b138b3bc4f031427` and candidate pool SHA-256 `c1f654fd587a15a4bc2d1c985be4d6f735434a76f14e023673a505a90ae91536`.
