# Dabur FY25 — additional source-row recheck

**E-06 remains NOT ENTERED.** This examines an existing candidate outside the optional ten-record sample; it does not expand or select that sample or complete a record audit. No further upload was needed.

## Three partial matches

Using the previously uploaded consolidated statement pages for FY23–FY26, the checker reads the printed row labels and column order and redoes the arithmetic with `Decimal`. Dabur FY25 matches the three candidate values:

| Field | Recomputed value |
|---|---:|
| EBITDA margin, using revenue from operations | **22.8207391653%** |
| Revenue growth | **1.2824884856%** |
| Margin resilience, FY23–FY25 | **0.9887804305** |

FY25 reported PBT ₹2,257.89 crore + finance costs ₹163.50 crore + depreciation and amortisation ₹445.60 crore gives ₹2,866.99 crore; revenue from operations is ₹12,563.09 crore. The checker compares the printed FY23–FY25 current figures against the following statements' comparatives for all five tracked rows. FY26 is corroboration only, **not proof that information was available at a FY25 assessment date**.

These are partial source-row and arithmetic matches, not a new independent record-audit pass. The user supplied extracted text with operator-reported source hashes; original PDF bytes were not independently re-read in Arena. Classification, publication timing, input eligibility, NA, no-estimates and complete independent audit remain open. The earlier ten-record ledger remains unchanged; this check is on an **11th distinct candidate**, not an approved eleven-record sample.

## Two relevant limitations discovered

1. **Denominator wording:** the FY25 statement also shows total income of ₹13,113.19 crore. Dividing the same ₹2,866.99 crore numerator by that yields **21.8634062345%**, versus the implemented resolver's **22.8207391653%** using operating revenue. This extends the previously identified historical-plan versus resolver wording conflict to Dabur. The total-income figure is a sensitivity, not a replacement or a contract ruling.
2. **History completeness:** the current FY25 candidate uses three annual values, FY23–FY25. The FY23 statement's comparative column supplies FY22 values that would produce a **0.9848629092** four-period resilience scenario if an eligible, comparable FY22 annual observation were added. The resolver considers up to five consecutive periods *provided in its annual series*. A comparative column alone does not establish an eligible independently archived FY22 period, its full perimeter, or whether it belongs in the eventual selected series. **Do not replace the existing 0.9887804305 candidate with this sensitivity.** The history-completeness question should be resolved when constructing the selected record's actual end-to-end series. Both scenarios remain above 0.8, but neither is a gate-admitted crossing.

## Reproduction

`scripts/consumer_dabur_fy25_recheck.py` verifies the supplied extract/pool pins, consolidated annual headings, year-column order, row labels and comparative consistency. It produces `consumer-dabur-fy25-recheck.json`. Four targeted tests plus the four existing Jubilant/ledger tests passed; changed comparative amounts, swapped columns, missing years and changed candidate values are refused. No candidate, gate/state or Hospitality file was altered.
