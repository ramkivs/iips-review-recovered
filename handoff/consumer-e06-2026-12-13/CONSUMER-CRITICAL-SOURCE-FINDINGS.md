# Critical source-page review — 5 PDFs, 13 extracted pages

**E-06 remains NOT ENTERED.** The uploaded extract was checked against all five requested references, expected operator-reported PDF hashes and page selections: **5/5 documents, 13 pages, no failures or truncated searches**. Upload SHA-256: `84cd1ac3a3b913102cc0cff970e858680fd9c454dd9d5724e9a824ac8dabaff2`. The original PDF bytes were checked by the user's Windows extractor; they were not independently available for hashing in Arena. Coordinates were used to separate columns where extracted text interleaved them.

## HUL FY25 P/E — owners' profit now directly corroborated

The FY25 annual report PDF p371 explicitly labels **₹10,649 crore** as profit attributable to owners for the year ended 31 March 2025. **₹10,630 crore** on the same page is *total comprehensive income attributable to owners*, not net profit. This replaces the earlier characterization of p371 as only a numerical scan lead.

The FY25 results PDF is more important for timing: pp1–2 contain a **24 April 2025 issuer letter addressed to BSE and NSE**, referring to enclosed audited consolidated results; p16 contains those consolidated FY25 results and explicitly reports **₹10,649 crore net profit attributable to owners of the holding company**. The annual-report statement itself is also signed 24 April. This is stronger contemporaneous primary evidence than the FY26 comparative, and it predates the 30 May 2025 price in its stated dates. It is **not**, by itself, a verified exchange receipt/public-dissemination timestamp or complete proof of share-changing actions through 30 May. No timestamp or action coverage is inferred from the document's date.

The prior independently checked arithmetic, using the FY25 closing shares **2,349,591,262** and the 30 May BSE close **₹2,349.35**, remains **51.8359679912×** before six-decimal rounding. The numerator is not the ₹10,630 figure. The candidate P/E is still conditional on public-availability and share-action coverage, source interpretation and complete record audit.

## Avenue FY25 — direct retail activity, but parent versus group must be explicit

The corporate-information note in the consolidated statements (PDF p201) says: **“The Holding Company is primarily engaged in the business of organised retail and operates supermarkets under the brand name of ‘D-Mart’.”** It separately defines the consolidated group as the holding company and subsidiaries. This is direct evidence of **the holding company's** retail business, not yet a full determination of all subsidiaries' activities or a completed group-level segment audit. The existing `retailer` label is supported at parent level and remains provisional for the required group classification.

## Jubilant FY25 — prior p79 activity locator is not sufficient

The prior scan called p79 a principal-activity/restaurant lead. The actual p79 extracted text contains **no “principal” or “activity/activities” word**, and its one “Restaurants” token refers to **Pizza Restaurants LLC**, the Russian subsidiary in the discontinued-operations discussion. That does **not** establish the consolidated group's principal restaurant business. The prior locator should not be treated as a classification citation; a contextual source page that describes the actual group business remains needed from the existing archive.

**Additional group-level evidence on p106:** The consolidated business-combination note says the acquisition “has strengthened the Group’s position as a leader for Domino’s in emerging economies,” and identifies the acquiring entity as a wholly owned subsidiary of the parent holding 94.06% of DPEU at 31 March 2025. This is stronger evidence of **group-level involvement** than the disproved p79 locator, not a new issuer or a keyword-only inference. It does not by itself establish the primary business of the entire consolidated group or complete an independent classification audit. The p79 correction remains valid; p106 does not resolve the discontinued-operation accounting perimeter.

Jubilant p75 confirms the prior P&L arithmetic row for continuing PBT; p106 note 41C identifies the Russian subsidiary as discontinued and displays dashes for discontinued revenue in the two printed years. It does **not** itemize the discontinued finance and depreciation components needed to reconcile the alternative EBITDA perimeter. Do not fill those terms with zero or admit the sensitivity as a corrected metric.

## HUL FY23 resilience — not resolved by this upload

The FY23 P&L p141 again distinguishes continuing PBT ₹13,345 crore from discontinued pre-tax loss ₹1 crore. The targeted 37A/discontinued search returned **only p141**, not the note's detail. Thus the continuing-versus-total EBITDA perimeter and its discontinued components are still unresolved. HUL FY26 price contribution precision/scope and its 30% threshold sensitivity also remain open.

## Verification and next step

`consumer_critical_source_review.py` reads and hashes the uploaded JSON, validates document pins, checks the source text/coordinates and replays the previously pinned HUL price/share arithmetic. Its tests include an altered owner-profit figure and extract hash mismatch; together with existing relevant suites, **14/14 passed**. Output: `consumer-critical-source-review.json`. These source checks are not complete independent record audits; **0 are gate-counted**.

Continue the source adjudication using the existing archive and extracted materials: group-level Avenue and Jubilant classification, HUL public dissemination and action coverage, HUL FY23 resilience scope, HUL FY26 contribution precision, and the selected-dataset record audit/freeze integration. No new broad PDF request is made.
