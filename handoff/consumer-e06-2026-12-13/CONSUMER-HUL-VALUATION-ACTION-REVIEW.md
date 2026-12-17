# HUL FY25 P/E — action-coverage review

**E-06 remains NOT ENTERED.** This is a read-only source and sensitivity check, not independent action-history certification or a full record audit.

## What the existing evidence does and does not say

- The pinned NSE ex-date screen contains 339 rows with dates from **4 March to 30 June 2025**. It contains one HUL equity row: a **₹24 dividend ex-date 23 June**, after the 30 May price date. There are no HUL rows in that file with ex-dates in `(31 March, 30 May]`.
- The first and last dates *in a file* do not establish its query universe, completeness, effective-date coverage or inclusion of allotments and other share changes. The June dividend is not an in-window share adjustment. The earlier supplement also records **operator-reported** zero adjusting actions for the window; that is a claim, not an independently established action-history source.
- HUL's FY25 annual-report p398 explicitly reconciles **2,349,591,262 shares**, unchanged during FY24 and FY25. That reconciliation ends on **31 March 2025**; it does not on its own cover the subsequent period to 30 May.
- The FY25 results PDF contains the April 24 issuer letter and ₹10,649 crore consolidated owner-profit figure. As previously noted, its stated date is not an independently verified exchange receipt or dissemination timestamp.

Consequently the local P/E calculation remains **conditional** on source timing and the share/action coverage, despite the unchanged and reproducible arithmetic `₹2,349.35 × 2,349,591,262 / (₹10,649 crore) = 51.835968×`.

## Threshold sensitivity, not evidence of an action

Holding the actual quoted price and profit fixed, the share count at which this P/E equals **32×** is approximately **1,450,477,792 shares**, about **38.27% below** the FY25 closing count. Going below 32× in that isolated calculation would require a larger reduction. This calculation does **not** establish the actual share count on 30 May or show that any action did or did not occur. It is not evidence of a V-09 crossing or a substitute for validating the source timeline.

## Important R-6 limitation, verified by test

A synthetic test shows the price selector correctly refuses a **recorded** non-comparable split without adjustment. The same selector returns an otherwise usable price when supplied an **empty** action array; its input has no independent completeness assertion. Therefore an empty action list or successful price replay cannot establish that no action occurred. This is a limitation of the evidence available to that invocation, not a claim that HUL had a split.

The scope and timeliness question must be settled from actual issuer/security evidence; the current CSV and retrospective numerical scenarios alone cannot settle it. No new PDF request is made here.

## Verification

`consumer_hul_valuation_action_review.py` rechecks both CSV pins, BSE identity, issuer-result/share extract, screen rows and Decimal arithmetic; output is `consumer-hul-valuation-action-review.json`. Two synthetic R-6 tests and **14/14** relevant Python tests passed; platform typecheck passed. Original PDF bytes were operator-verified, not re-read in Arena. No observations, gate/state or Hospitality files were changed.
