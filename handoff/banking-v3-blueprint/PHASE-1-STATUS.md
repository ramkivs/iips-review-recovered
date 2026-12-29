# Banking V3 Phase 1 — status

**Overall: IN PROGRESS / WITHHELD.** The corpus and all 176 non-price inventory rows have been reviewed and the review-only input set has explicit missing/ambiguous states. Phase 1 is **not complete as an evidence-backed, admission-ready Banking input set**. No V3 scores, routing, calibration or qualification have been enabled.

## Completed

- Identified four banks × four quarter ends (Q3/Q4 FY26 and Q1/Q2 FY27) × 12 fields: 192 unique review rows. Verified all 43 local intake PDFs against their intake-manifest SHA-256 claims; equality establishes byte consistency, not issuer authenticity or historical capture.
- Reviewed the 176 financial rows and consolidated the original 61-row review, 22-row continuation and 93-row continuation in `PHASE-1-REVIEWED-INPUT-SET.json`. Original coverage CSV remains unchanged. Corrected the SBI Q1FY27 ROE column reading: the source reports 17.87% for Q1; it remains withheld.
- Reconciled the supplied release inventory and metadata: 67 release assets; 29 non-PDF branch copies and later-captured NSE records checked for internal consistency. Fifteen of 32 exchange-named PDF asset hashes match the local intake PDF and 17 differ; neither result proves a specific filing-to-byte chain. Fourteen candidate URL paths match across different hosts, also not exact filing or byte matches.
- Created explicit field definitions, source paths/pages and review caveats. Preserved all 16 absent market closes as missing. No scoring, route, qualification, V1, baseline, inventory CSV or calibration changes were made.

## Pending / blocked

| Work | Current status and exact boundary |
|---|---|
| Evidence-backed admissible inputs | **0/192 eligible.** Current review states are 160 reported leads withheld, 16 ambiguous withheld and 16 missing. A reported lead is not a compatible or authenticated observation. Original inventory counts 123/53/16 measure presence, not eligibility. |
| AU CET1 | Issuer-hosted Pillar 3 disclosures have now been sourced for all four quarters and explicitly report CET I. Parsed-text leads are recorded, but original PDF bytes/hash, exact page, publication and as-of provenance remain unverified; all four remain withheld. Tier I was not substituted. |
| BVPS and equity | SBI BVPS unresolved in all four quarters; ICICI's four `Book value (₹)` leads have unproven per-ordinary-share denominator and equity components. AU and HDFC reported BVPS leads still need share class and equity-component proof; HDFC standalone versus consolidated must remain distinct. |
| ROE and CASA | SBI Q2FY27, Q3FY26 and Q4FY26 discrete-quarter ROE remain ambiguous; do not use annual/half-year values. SBI CASA leads are shares of **domestic** deposits, not established all-deposit ratios. AU Q3FY26 CASA is approximate. |
| Other methodology | Resolve NIM denominator/off-book assets and annualisation, SBI Q3 NIM source discrepancy, AU Q3 advances growth, cost-to-income adjustments, scope, and CET1/CAR profit/dividend basis before treating fields as comparable. |
| Provenance and chronology | Establish exact filing → attachment → local bytes and issuer/period; publication and observation dates, pinned as-of, restatements and contemporaneous possession are not established. Claimed later retrieval must not be backdated. The session-supplied date and host clock differ; preserve that caveat. |
| Supplied annual reports and differing PDFs | User supplied these in public pre-release `banking-phase1-20261228-185958`; the release-asset download host is inaccessible in this sandbox, so those exact asset bytes cannot be inspected here. Issuer-hosted web-rendered text is now available for portions of AU, HDFC and SBI FY2025–26 annual reports, but byte identity to the release assets is unverified. FY2025–26 assets include AU, HDFC, ICICI and SBI annual reports; AU's three named copies are duplicates by hash and source URL. No re-upload is requested merely because of this environment limitation. |
| Market prices | All 16 issuer/quarter closes remain missing. Establish security/share identity, actual as-of and market date, positive raw unadjusted EOD close, calendar and corporate-action coverage; do not substitute portfolio prices or infer missing coverage. |
| Phase 2 gate | Four calendar quarters per bank are inventoried, but three distinct archetypes and four **comparable eligible** quarters per bank are not established. Phase 2 calibration/routing remains stopped pending separate review. |

## Latest checks

- Compared all 43 intake-manifest hashes with local files: 43 match, 0 missing/mismatched. Verified 192 unique consolidated keys, all source-review hashes and PDF page bounds, 16 missing closes and zero eligible rows. Six focused Phase 1 input-review tests passed.
- A targeted text search across the five supplied AU quarterly/annual-query raw NSE announcement arrays found no `Pillar III`, `Pillar 3` or `Basel` text hits. This searches only those captured arrays, not every issuer or exchange source, and does **not** prove disclosure absence.

See `PHASE-1-CONSOLIDATED-REVIEW.md` for methodology and the input set for individual evidence and exceptions. Detailed release/filing limitations remain in `PHASE-1-EVIDENCE-RUN-REVIEW.md` and `PHASE-1-FILING-PATH-RECONCILIATION.md`.

## Subsequent direct sourcing

Issuer-hosted Pillar 3 disclosures and annual-report text leads are recorded in `PHASE-1-DIRECT-SOURCE-REVIEW.md` and `PHASE-1-AU-PILLAR3-SOURCED.json`. The four AU CET I rows in the consolidated set are now reported leads, not unlocated ambiguities; none is eligible.

## Subsequent market reference sourcing

A pinned third-party compressed cash-market dataset supplies 16 date/symbol reference rows, including a March 30 reference because NSE lists March 31 as a holiday. They do not establish the required as-of, exchange-byte authenticity, security identity or unadjusted basis; all 16 formal closes remain missing. See `PHASE-1-MARKET-MIRROR-REVIEW.md` and `PHASE-1-THIRD-PARTY-MARKET-LEADS.json`.

## Further identity and price-source cross-check

Exchange-hosted text links each of the four bank names to the symbol and ISIN claimed in the third-party reference rows. A separate pinned mirror agrees on all selected fields for 31 Dec 2025, subject to shared-upstream and original-byte caveats. See `PHASE-1-EXCHANGE-IDENTITY-SOURCE-REVIEW.md` and `PHASE-1-MARKET-CROSSCHECK.json`. These documents do not establish continuous listing, as-of alignment or action coverage, and formal market-close states remain MISSING.

## HDFC equity-component source review

Four reported standalone net-worth and paid-up equity-capital leads, with face value, have now been transcribed from local results and linked to all four HDFC BVPS rows. Separate standalone and consolidated BVPS charts and balance-sheet components are recorded in `PHASE-1-HDFC-EQUITY-SOURCE-REVIEW.md` and `PHASE-1-HDFC-EQUITY-COMPONENT-LEADS.json`. This is evidence toward the missing basis, not a demonstrated BVPS formula or authenticated historical capture; no admissions changed. The Q2 standalone balance-sheet comparative has a duplicated date header and is not silently corrected.
