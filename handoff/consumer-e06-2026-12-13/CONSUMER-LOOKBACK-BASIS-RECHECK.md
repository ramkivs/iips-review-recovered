> Update: the erroneous five-year blocking interpretation was corrected and eight records were reissued. See `CONSUMER-LOOKBACK-WORKING-CANDIDATE.md`. The remainder is the earlier diagnostic, retained for provenance.

# Consumer lookback basis — direct comparative recheck

This is an **unfinished basis recheck**, not a corrected dataset, sample, audit, admission or freeze. The previous 14-record candidate remains unchanged. The proposed observation as-of is 2026-12-04, matching the existing acquisition window; that window is not by itself a limit on historical inputs and source availability at that date still needs verification. The P/E's price date is a separate concept. No finding here changes gate or verification state.

The rule calls for up to five consecutive annual consolidated periods, with at least three, using population standard deviation. Existing nine populated resilience records use FY23–FY25 or FY23–FY26. Four issuers' FY23 annual-report consolidated P&Ls contain FY22 comparative data. Their FY23–FY26 reports' consecutive comparatives reconcile, and baseline recomputations match the candidate. The table shows the mechanical sensitivity of adding FY22, **not final corrected candidate values**:

| Issuer | FY25 old → FY22-inclusive | FY26 old → FY22-inclusive |
|---|---:|---:|
| Asian Paints | 0.893817 → 0.883093 | 0.908170 → 0.894473 |
| Britannia | 0.954852 → 0.924066 | 0.959293 → 0.932074 |
| Dabur | 0.988780 → 0.984863 | 0.990067 → 0.986435 |
| Marico | 0.952307 → 0.929629 | 0.927866 → 0.923478 |

FY26 would have five periods; FY25 would have four and needs FY21 evaluated before a five-year-preferred determination. No FY21 annual report is listed in the archived 30 PDFs. Inspected multi-year summaries do not establish all required consolidated FY21 P&L terms (Asian's ten-year review is explicitly standalone); archive absence does not establish non-filing or prove every possible disclosure exhausted.

HUL FY23 report PDF p141 gives FY22 continuing PBT ₹11,874 crore and separately discontinued PBT ₹3 crore, with consolidated revenue ₹52,446 crore, finance ₹106 crore and depreciation ₹1,091 crore. FY23 PBT was reclassified from ₹13,345 crore continuing to ₹13,344 crore total in FY24. Separate FY22 discontinued finance and depreciation have not been established. A same-perimeter five-year-preferred series cannot be inferred by assuming those amounts zero or silently mixing continuing and total terms. HUL FY26 and all five records without populated resilience remain as in the candidate: absence has not been converted into a verified NA.

Reproducible source references, hashes, page and panel locations, numeric inputs and full precision are in `consumer-five-year-basis-recheck.json`; regenerate using `PYTHONPATH=/home/user/iips-review-recovered/.cache/consumer-pymupdf python -B scripts/consumer_five_year_basis_recheck.py`. Tests: `PYTHONPATH=/home/user/iips-review-recovered/.cache/consumer-pymupdf:scripts python -B -m unittest scripts/test_consumer_five_year_basis_recheck.py` (3 pass). The script validates archived PDF pins and asserts comparative and baseline consistency. It does not replay the resolver or scoring engine.

**Remaining for step #1:** establish the FY21 consolidated terms from available evidence for the FY25 issuers; settle HUL's consistent FY22 perimeter; substantiate source availability under the as-of; determine and apply the same rule to every record including missing resilience; then reissue source-bound records, run resolver and scorer, and recalculate the sample for the resulting candidate. None has been represented as complete here. Do not use the old sample as a sample of a changed candidate.
