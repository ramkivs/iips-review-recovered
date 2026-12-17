# Consumer source extract — partial record-level audit results

## Receipt

The operator uploaded `consumer_record_audit_pages.review.json` (SHA-256 `9183090774070b81c3852645a9dc6c1131faf9ecedcfd2c8b138b3bc4f031427`). All **20/20** planned PDF entries and **34/34** requested pages are present; the upload reports no missing files or hash mismatches. The complete embedded manifest, record IDs, source SHA-256 values and PDF page numbers match the previously fixed extraction script. The original PDFs were rehashed by the script on Windows; their bytes are not available to Arena, so the upload alone cannot independently verify the underlying PDF bytes.

## Source-row re-derivation — positive partial result

The new `scripts/consumer_record_audit_filing_check.py` re-identifies the source rows by **printed labels**, rather than replaying prior extracted row numbers or expected values, and independently recomputes the values with Decimal arithmetic. All **8 checked metric values on 5 of the 9 sampled records match** the current candidate values within 1e-10; the full input lines and calculations are in `consumer-record-filing-check.json`.

| Sampled record | Checked source-derived metrics | Result |
|---|---|---|
| Avenue Supermarts FY25 | EBITDA margin | 7.7691905310% — match |
| Dabur FY26 | EBITDA margin, revenue growth, 4-year margin resilience | 23.0035542734%, 5.0105507483%, 0.9900673993 — match |
| HUL FY25 | EBITDA margin, revenue growth | 25.6095435750%, 1.9791262763% — match |
| HUL FY26 | EBITDA margin | 24.1282496743% — match, continuing-operations P&L |
| Nestlé India FY25 | EBITDA margin | 24.7111609202% — match |

Dabur resilience was reconstructed separately from four annual consolidated P&Ls (FY23–FY26), including matching each year's comparative figures to the preceding annual source and computing population standard deviation and mean. Nestlé's comparative is a 15-month period, so it was **not** used for an annual growth comparison. HUL's FY26 continuing-operating margin is not silently mixed with the FY25 total-operation growth calculation. Ambiguous or absent labelled rows fail rather than defaulting to zero. These are partial source-row and arithmetic checks, **not eight completed observation audits**: original PDF bytes, every underlying input, source interpretation/classification, filing availability dates, genuine NA, zero-estimates and an independently evaluated full output all require their own checks. Therefore **0 fully audited records are claimed**, with audit agreement not yet measurable.

## Important source observations / remaining tasks

- HUL FY25 annual report p398 explicitly shows **2,349,591,262** closing shares. Its p370 provides consolidated profit before tax, **not** the owners' attributable net-profit numerator on that same page. The HUL FY26 comparative shows owners' profit ₹10,649 crore, but this later publication cannot establish availability at 30 May 2025. Existing BSE/filing evidence needs a separate date-and-scope check; do not infer complete corporate-action coverage from an empty action table.
- HUL FY26 presentation p6 prints 5% underlying sales growth and 4% underlying volume growth. The release p47 defines UVG as including product-realisation mix and excludes ice cream. Thus the 20% figure is a **rounded price-plus-mix residual** subject to the still-open precision/scope rules; it is not a directly disclosed pure price contribution.
- Asian Paints FY25/FY26 and Marico FY25/FY26 are in the sample and their requested source pages arrived. Their split-page layouts and, for Asian Paints, capital notes require independent cell/column interpretation; no record pass is claimed for them in this pass.
- Proposed sample is 9 of 14 because it includes threshold boundary records. It is not the final selected dataset or proof that the rule is formally binding. Consumer freeze builder and source-audit adapter remain incomplete. Three out of seven threshold crossings are provisional and concern V-09, not the seven-family count.

## Status and checks

`python -B scripts/consumer_record_audit_filing_check.py` reproduced the eight partial checks and verifies source-plan identity before calculation. Focused tests reject missing/ambiguous labelled rows. The user-supplied data, all 14 candidates, existing state and Hospitality files were not modified. **E-06 remains NOT ENTERED**; no gate or certification result is asserted. No additional upload is requested at this stage.
