# Banking v0.2 one-pass findings

## HDFC NIM — four differences explained

Q3 FY26, Q4 FY26 and Q1 FY27 presentation physical p13 each show separate **standalone NIM (IEA)** bars, visually read as 3.5%, 3.5% and 3.4%, respectively (one decimal as printed). Their physical p3 figures 3.35%, 3.38% and 3.26% explicitly say based on **total assets**. Q2 FY27 presentation physical p3 states 3.32% IEA and 3.16% total assets. These are different denominator series, not proof of a conflicting edition. The four IEA source columns are selected for research; average-IEA definition, annualisation and cross-bank comparability remain open. No rounding or replacement is performed.

## SBI Q3 FY26 — source review

The count is **5 masked and 7 visible, not 7 eligible**. Presentation p30 reports CAR 14.04% and CET1 10.99% at December 2025; its separate note says including nine-month profits CAR 15.62% and CET1 12.57%. The chart does not explicitly label standalone regulatory scope or establish the entire comparable RWA/profit basis. Do not silently pick a basis or remove the masks. Presentation p8 reports whole-bank quarterly NIM 2.99%; the Q4 presentation p24 reports Q3 comparative 2.98% with a general regrouping/reclassification note. No specific edition resolution or compatible denominator was established. Presentation p28's ROE row is blank in the Q3 quarter column and shows 20.68% for **nine months**, not a discrete-quarter value. A quarter-end SBI Q3 BVPS was not identified in the reviewed results/presentation text. ROE and BVPS were not calculated or inferred. All five Q3 masks remain.

## 176 columns and coverage

The standalone target and quarter/session selection are fixed as policy. Source selections are recorded only where supported: four HDFC IEA chart/text columns, nine previously confirmed HDFC filing anchors, and 16 operator-receipted market closes. The remaining **147** source columns remain PENDING_VERIFICATION; marking them standalone without checking would invent evidence. All 176 rows remain WITHHELD. Source selection does not establish admission or financial comparability.

`archetype_quarter_mask_shape.csv` distinguishes visible cells from eligible cells. SBI Q3 fails the draft mask shape, and no bank-quarter is established comparable/eligible from the pack alone. The three-archetype/four-comparable-quarter gate is **not met**; `phase1_admission_ready=false`.

No raw inputs, original worklist, frozen V1 or previous snapshot was changed. No new scoring, calibration, routing, timestamp backdating, source-hash loop or calendar re-check was performed.
