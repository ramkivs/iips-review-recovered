# Phase 1 — all-row source pass

The generated `phase1-row-assessment/assessment.json`, CSV and explorer contain all 192 bank/quarter/input records. Each row now carries independent evidence-state gates and a decision derived from them; **NOT_ESTABLISHED is an open evidence requirement, not a finding that the underlying disclosure is false**. A local hash match or numeric token alone does not pass a filing, period, definition or capture gate. Missing, ambiguous and numerical leads remain distinct.

## Work completed across the set

- Re-read the referenced local pages with `pypdf` for every numeric lead with a local page: **162** have an equal numeric token on the cited page. This only checks page-level presence, not the metric label, column, scale, period or correct value. Four AU CET1 leads have no locally held source PDF; non-numeric/absent leads are not token-checked. AU Q2 CAR is the sole numeric token not extracted: the OCR layer reads `t8.54%`, while the previously visually reviewed figure is 18.54%. The issuer's independently accessed parsed Pillar III table also reports 18.54%; neither fact is a hash of that PDF.
- Compared **79 distinct row leads** against current-session issuer/exchange parsed text: 14 ICICI Q1/Q2 leads from `PHASE-1-ICICI-EXCHANGE-TEXT-CORROBORATION.json` and 65 AU, HDFC, ICICI and SBI leads from `PHASE-1-MULTIBANK-SOURCE-CORROBORATION.json`. Each entry identifies the actual URL, source excerpt, current-session date, local locator, and basis caveat. These are semantic checks; the exchange/issuer raw PDF bytes and exact attachment-to-local-byte identity were not obtained. Other rows retain their existing individually reviewed evidence and notes; no inference is made that absence of this extra cross-check disproves them.
- The additional source text establishes bank scope for **16** of those leads and the stated advances-based target definition for **six HDFC NPA** rows. Those six paired GNPA/NNPA rows also pass the numerical order check on the explicitly same-scope table. This is field-level evidence, **not** admission: byte provenance and dates are still independently evaluated. HDFC presentation CAR values rounded to one decimal are not falsely reported as exact matches to the results' two-decimal values.
- HDFC results explicitly distinguish gross NPAs/gross advances from net NPAs/net advances. ICICI customer-assets NPA ratios remain separate from advances-based ratios. SBI's Q2 presentation distinguishes whole-bank NIM 2.94% from domestic 3.11%, and gross advances growth 17.84% from deposit growth. AU's Q2 CET1 is explicitly labelled CET I; no Tier I substitution.
- All **16** third-party market rows remain reference leads, not admitted closes. A later targeted Windows export is now linked as additional unadmitted row claims; the full store and source capture blobs were not supplied. Exchange source, security, unique EOD, action coverage and study as-of must be validated before selection.

## Actual decisions and temporal boundary

| Row decision | Count | Meaning |
|---|---:|---|
| Evidence incomplete, not admitted | 160 | Numeric lead exists; one or more required evidence states remain unestablished. |
| Ambiguous, not admitted | 16 | Approximation, period, label, conflicting figures or missing reported value remains ambiguous. |
| Unadmitted close reference only | 16 | Candidate close remains unpopulated; exported Windows references are now visible but not admitted. |

**Zero were admitted by this pass.** This result is derived from the row gates, not an assertion that all financial values are wrong or permanently ineligible. None of the 192 has a presently established pinned as-of EOD: 169 have no pinned claim joined in this assessment; the other 23 have a 2026-12-24 claim, which is after the review date of 2026-12-13. The date is the supplied ceiling, not an automatically assumed as-of for other rows. The local intake `RunAt` claim attached to 172 rows is also 2026-12-24 and therefore cannot establish a capture already completed by 2026-12-13. A future as-of can be evaluated when reached with valid observations; an earlier study requires an explicitly pinned earlier as-of and proper evidence. Exchange text read during this session does not establish intraday availability at the historical pilot's unspecified cutoff.

Other unresolved requirements vary by row and are visible in its `admission_gates` and `open_requirements`, including the exact local bytes-to-filing join, publication and observation evidence, scope, field basis and, where applicable, comparable GNPA/NNPA or CET1/CAR. Token presence is deliberately not a qualification gate. Source-text quarter/scope/basis passes reflect the cited source text, not byte identity with the local PDF. No source's file hash is invented. Earlier closeout counts and claims remain historical; this pass does not rewrite manifests, baselines or sector engines.

## Reproduce and verify

Follow `phase1-row-assessment/README.md`. The all-row tool fails closed on duplicate/mismatching corroboration records, unsafe paths and incomplete review keys. Focused tests exercise data coverage, source-page checks, future-date handling, HDFC basis and paired ratios, ambiguous/missing outcomes, and output generation. Neither full regression nor Phase 2, scoring, routing, calibration or engine registration is run or modified. Three distinct archetypes and four *comparable* quarters per bank are not established by a four-by-four inventory; the Phase 2 boundary stays closed.

## Subsequent correction: BSE reference rows

The branch already contained a BSE-format daily file; Windows store access was not required to locate these four references. The 2026-03-30 AU, HDFC, ICICI and SBI rows match selected BSE parsed response text and are displayed in the explorer. They are reference leads, not automatic as-of substitutions or formal admissions. See `PHASE-1-BSE-CLOSE-REVIEW.md` for prices, provenance, unresolved conditions and why BSE close must not be confused with its settlement or an NSE close. Zero admissions from this conservative review does not prove all rows fail eligibility.

## Common current-review snapshot

With delegated date and venue choice, the review uses BSE EOD 2026-12-11 as one common cross-bank snapshot, not as a historical price for each quarter. Four BSE parsed-text references are linked across the 16 quarter labels, with retrieval-after-as-of and open evidence explicitly shown. This does not change candidate eligibility. See `PHASE-1-COMMON-SNAPSHOT-REVIEW.md`.

## Continued issuer share-count work

Five AU, HDFC and ICICI period-specific share-count leads were located in issuer-hosted parsed disclosures, including HDFC's annual-return bonus issue and ICICI's separate depository-receipt and ESOP columns. These support component review but are not automatically the BVPS denominator. See `PHASE-1-ISSUER-SHARE-COUNT-REVIEW.md` and the BVPS explorer details.

## Additional issuer capital leads

The explorer now links eleven issuer shareholding leads, including AU June and all four SBI quarters. SBI BVPS remains unresolved: share counts do not establish its numerator or denominator. Source limitations, DR columns and locators are recorded in `PHASE-1-ISSUER-SHARE-COUNT-REVIEW.md`; no input has been promoted.

## AU BVPS — four independently sourced presentation-text checks

Each AU period's local presentation reports a BVPS/EPS pair. Independently sourced parsed issuer/exchange presentation text now corroborates the period label and displayed BVPS: [Q3FY26 ₹255](https://www.au.bank.in/pdfs/quaterly-reports/year-25/investors-presentation/q3fy26-ir-ppt_20th%20jan.pdf), [Q4FY26 ₹267](https://www.au.bank.in/pdfs/quaterly-reports/year-25/investors-presentation/Q4FY26-PPT.pdf), [Q1FY27 ₹279](https://www.au.bank.in/pdfs/quaterly-compliance/2026-27/Q1FY27-IR-ppt.pdf), and [Q2FY27 ₹290](https://www.bseindia.com/xml-data/corpfiling/AttachHis/52b76147-9cd8-4a19-accf-cc297174299b.pdf). The row-level explorer records the parsed-response locator and locally checked PDF path, page and hash for each. The Q2 bank-authored cover states the presentation accompanies a submission to the exchanges, but the parsed response does not prove that the locally stored PDF is the same byte sequence.

These checks strengthen the reported-value and period evidence, including the operator's AU ₹290 claim, without authenticating prior possession, resolving the equity numerator, share-count denominator or scope, or admitting any BVPS. Publication-date assertions and the later-dated intake/release claims remain separate from observation. No share-count arithmetic or price-to-book calculation is performed.

## Operator NSE receipt claims

The operator supplied 14 download receipt claims; 11 claimed remote hashes match independently checked local intake files and three differ. The explorer attaches the claims to 69 rows without treating them as authenticated downloads or changing eligibility. The claimed clock is later than both pilot and ceiling and conflicts with the assessment date. See `PHASE-1-NSE-RECEIPTS-REVIEW.md`.

## Comparison of three different-byte NSE candidates

The operator reports that HDFC Q2 results and ICICI Q1 presentation have matching normalized text at a one-page offset for all 17 and 59 intake pages, respectively; the HDFC Q4 candidate is a one-page earnings-call notice, not the local 38-page presentation. Remote PDFs were not supplied and the text comparison is not byte identity. Four HDFC Q2 local text hashes did not reproduce in this environment. Details and caveats: `PHASE-1-MISMATCH-RESULTS-REVIEW.md`. No rows were admitted.

## Targeted Windows export and PDF bodies

The targeted export supplied 52 four-bank close claims and the three mismatched candidate PDFs. Direct same-extractor comparison confirms 17/17 HDFC Q2 and 59/59 ICICI Q1 offset page-text pairs; HDFC Q4 is a notice. Two local BSE files independently match the claimed capture hashes and selected fields for eight rows. These checks do not authenticate exchange provenance or historical capture; no market input or financial row is admitted. See `PHASE-1-WINDOWS-EVIDENCE-REVIEW.md`.
