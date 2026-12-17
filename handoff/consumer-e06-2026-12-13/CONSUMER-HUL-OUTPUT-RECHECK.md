> **Update:** The uploaded source-page context supersedes the prior lead-only HUL FY25 profit and Jubilant p79 descriptions. See [critical source findings](CONSUMER-CRITICAL-SOURCE-FINDINGS.md).

# Consumer — HUL remaining inputs and independent output recheck

**Status:** E-06 NOT ENTERED. No records, source PDFs, gate/state or Hospitality artifacts changed. All calculations below are partial checks, not an observation admission, freeze or independent source-audit pass.

## Positive result — independent score evaluator

A new separate Python/Decimal evaluator (`scripts/consumer_independent_score_audit.py`) reads the Consumer V3 calibration and reconstructs band selection, weights, one-decimal rounding, all six pillar values, composite and the output NA list. **All six pillars, composites and NA outputs match for all 14 candidate records.** Results: `consumer-independent-score-check.json`. The evaluator is separate from the TypeScript engine but shares its calibration and candidate inputs; it does not verify those inputs, source eligibility, genuine NA, estimates or classifications. Decimal and JavaScript floating-point may differ at edge cases, which must be reviewed rather than automatically called an error.

The reconstructed artifacts' input floats differ from the pool in a few final decimal digits (up to less than 1e-12). The check therefore compares inputs within 1e-12 **and requires both representations to produce identical scores**, avoiding silently treating a threshold-crossing rounding difference as harmless. It checks artifact seal references; the separate prior pool reconstruction rehashed the local artifacts.

## HUL FY25 P/E — arithmetic matches; eligibility not independently established

`consumer-hul-remaining-checks.json` checks the pinned 30 May 2025 BSE CSV's issuer/ISIN/scrip/date, ₹2,349.35 close, and annual report p398's **2,349,591,262** closing shares. The FY26 report p184 comparative shows FY25 owners' net profit of ₹10,649 crore. A prior archived page-371 numeric lead from the FY25 report independently points to the same figure, but this pass did not reread the full FY25 p371 page. Arithmetic gives **51.8359679912×**, or **51.835968×** to six decimals, matching the candidate.

The later FY26 comparative cannot by itself prove availability on 30 May 2025; FY25 report publication timing and complete effective-date share-action coverage remain user-reported, not independently established by the archived data used here. Thus this is a partial arithmetic and identity cross-check, not admission or a complete record audit.

## HUL FY26 pricing-power calculation — arithmetic matches; precision and basis remain material

The FY26 issuer release p47 says consolidated turnover grew **5%** driven by **4% UVG**; the presentation p6 and definitions distinguish underlying sales growth (USG, excluding acquisitions and disposals) from reported growth and specify UVG includes product-realisation mix. Plugging the reported integers into the existing formula gives **20%**, matching the candidate. It is not an issuer-disclosed pure-price figure.

We do not know the issuer's rounding convention or unrounded values. As an illustration **only**, if nearest-integer rounding were used, hypothetical underlying pairs 4.8%/4.2% and 5.4%/3.6% both display as 5%/4%, but yield 12.5% and 33.33% respectively — on different sides of the **30% scoring threshold**. These figures are not observations, estimates to be admitted, or evidence of the actual pair. The scenario demonstrates why precision and matched USG/UVG versus revenue-growth scope must be reviewed; the disclosure alone does not determine which scoring band an unrounded value would enter. No rule found conclusively classifies an issuer-rounded disclosed input as an impermissible estimate or resolves this ratio's band precision, so do not silently treat either rule outcome as settled.

## What remains

There are now **26/27 numerical metric comparisons** on the nine proposed sampled records, counting HUL P/E and 20% price-contribution as **conditional/partial arithmetic only**, not admissible values. HUL FY25 resilience remains flagged: FY23 continuing PBT ₹13,345 crore versus the next year's ₹13,344 crore total comparative; the alternative PBT-only sensitivity does not resolve other discontinued components. All nine still require complete input/source/classification/zero-estimate/genuine-NA checks; **0 full record audits are claimed**. The 14/14 separate output recomputations are encouraging but do not fix that.

HUL's FY25 P/E and FY26 pricing-power are currently the **only** populated active-pool values in those two families. If either is excluded rather than substantiated, the pool falls below the seven-family E-06 coverage floor until a suitable replacement is admitted. Emami and ITC are lower-P/E candidates only, not already admitted replacements. The Consumer source-bound candidate snapshot builder is tested but is **not** the actual gate freeze; a verifiable record-audit adapter and real gate-freeze builder remain to be implemented. V-09's separate threshold gaps are unchanged.

## Verification

`PYTHONPATH=scripts python -B -m unittest scripts/test_consumer_record_filing_checks.py -v`: **7/7 passed**, including the independent evaluator, HUL P/E cross-check and the two explicitly hypothetical rounding scenarios. Source text/coordinates were uploaded from Windows; PDF bytes were not reread in Arena. No gate changes occurred.
