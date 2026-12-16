# Independent source arithmetic: revised Consumer sample

**Result: 12 of 12 sampled populated engine metrics match independent source-based calculations. This is not yet a complete record audit, a zero-estimate finding, or E-06 admission.** The script uses a separate Python/Decimal calculation and parses the original hash-verified PDFs, not the TypeScript candidate builder, resolver or scoring engine. The sources and earlier exploratory work are shared; this is method independence, not a blind sample or a second human review.

Candidate canonical digest: `1f73fc9f53c7645e1e506ef7310caadcdf7b049524a2eb0f97a6394eb70699cf`. The candidate file's SHA-256 is pinned in the script, and the selected record IDs and every populated sample metric are checked. Sample and source detail, full-precision values and discrepancies are in `consumer-lookback-sample-independent-check.json`.

| Sample record | Values independently rederived | Matches |
|---|---|---:|
| Asian Paints FY25 | EBITDA margin, revenue growth, resilience, debt/EBITDA, ROIC | 5/5 |
| Britannia FY26 | EBITDA margin, revenue growth, resilience, debt/EBITDA, ROIC | 5/5 |
| HUL FY26 | EBITDA margin, printed-rate price-plus-mix contribution | 2/2 |

Asian and Britannia histories are derived from consecutive consolidated P&Ls including the FY22 comparative; inter-year comparative values are checked. Their capital calculations include current and non-current borrowings and leases, equity, cash, tax and P&L terms. Britannia's Note 22(b) directly reconciles ₹427.03 crore current maturities plus ₹644.69 crore other current debt to ₹1,071.72 crore current borrowings. Its ₹286.11 crore non-current borrowings and ₹22.45 crore lease liabilities yield ₹1,380.28 crore gross debt. Asian's original maturity reclassification and lease notes are checked, avoiding double-counting.

HUL's 20% is arithmetic on the **printed** consolidated underlying 5% sales/4% volume rates, not an issuer-disclosed precise or pure-price value. Underlying sales excludes acquisitions/disposals, volume includes mix and the issuer excludes ice cream. The whole-percent precision may affect the scoring band; no unreported precision was invented. HUL's P&L margin uses continuing operations.

Original annual reports also support the companies' reported activity descriptions (Asian decorative/home décor with industrial activities; Britannia food brands; HUL home/personal care and foods). This is evidence for classification review, not proof of a formally defined segment or model taxonomy. Sample record completeness, remaining withheld fields, all-record source timing and the historical-dataset versus runtime-freshness distinction remain to be resolved. The 12 metric values are 12 of 43 candidate engine values; they are **not** an established denominator for the separate requirement to rederive 20% of raw inputs. Three sampled records are 21.4% of 14, but a sample size and numeric match alone do not establish full-record audit agreement.

Reproduce: `PYTHONPATH=/home/user/iips-review-recovered/.cache/consumer-pymupdf python -B scripts/consumer_lookback_sample_audit.py`. Three negative-control unit tests passed (`PYTHONPATH=/home/user/iips-review-recovered/.cache/consumer-pymupdf:scripts python -B -m unittest scripts/test_consumer_lookback_sample_audit.py`): ambiguous/missing rows, missing note, and inconsistent comparative. The evidence branch commit and transient PyMuPDF dependency are required. No gate/state or Hospitality files were changed.

## Sample local-artifact integrity

A separate TypeScript integrity pass verifies all three base and supplement seals against their candidate bindings, base-to-supplement links, record IDs, engine score replay and candidate values (using `1e-10` numeric tolerance for tiny binary floating-point differences). The base artifacts identify their mapper and calibration version. Two metadata limitations are recorded, not filled in: the Asian supplement omits explicit engine/calibration fields and relies on its bound base; the HUL FY26 base omits standalone issuer and fiscal-year fields although its record ID matches. `consumer-lookback-sample-integrity.json` records each result. `cd iips-platform && npx tsx --test scripts/consumer-lookback-sample-integrity.test.ts` passed both binding and tamper tests; platform typecheck passed. These mechanical checks do not certify source meaning or complete the record audit.

**Subsequent input-level extension:** The same independently extracted source data was also compared with the sampled candidate's recorded annual normalized terms and capital/printed-rate components. All **57 of 57** such individual normalized comparisons matched. This count includes subtotals and aggregates; it is not 57 distinct raw source rows. See `CONSUMER-POPULATION-PROVENANCE-AND-INPUTS.md` for the explicitly modeled input denominator and limitations.
