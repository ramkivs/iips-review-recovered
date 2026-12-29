# ICICI exchange-text corroboration — 14 row leads

On **13 December 2026**, the exchange-hosted [ICICI Q2FY27 cover and presentation](https://nsearchives.nseindia.com/corporate/ICICI2022_17102026164525_BSENSE17102026.pdf) was read as parsed PDF text. Its cover is dated 17 October 2026 and describes an attached presentation for the quarter and six months ended 30 September. This is a document-date claim, not a separately authenticated publication timestamp. The parsed presentation's Q1 and Q2 columns corroborate **ten** local leads for ROA, ROE, NIM, cost-to-income and the line labelled “Book value”; the Q2 slides also corroborate **four** leads for CASA, advances growth, CET1 and capital adequacy. Exact fields, values, local hashes, pages, table sections and limitations are in `PHASE-1-ICICI-EXCHANGE-TEXT-CORROBORATION.json` and the row explorer. The automated test checks the locally held PDFs for the stated hashes, pages, labels and values; the exchange-text comparison is a recorded human review, not an automated download test.

The exchange-hosted presentation supports the **content**, but its raw bytes were not downloaded or hashed in this environment. The exchange PDF includes a cover; the differently hashed release-asset claim cannot prove or disprove that the local presentation is its embedded content. Consequently there is no verified byte-to-filing join or established historical capture event. Do not use semantic agreement as a verified SHA-256 for the exchange PDF. No observations are admitted on that basis.

Specific decisions rather than generic acceptance:

* **ROE:** slide expressly says *standalone*. Its average-equity denominator remains to be established; the slide does not establish every cross-bank comparability criterion.
* **NIM:** slide says annualised by number of months. Tax-refund interest impact is 8 bps in Q1 and negligible in Q2; underlying earning-asset definition remains to be verified.
* **CASA:** Q2 36.1% is period-end CASA share of total deposits. The same document gives a different **average** CASA ratio, 35.8%; don't substitute it.
* **Growth:** Q2 30.0% is total advances year-on-year including the overseas book. The 24.1% alternative excludes international-branch loans against FCNR(B) deposits. They are different bases, not two independent confirmations.
* **Capital:** Q2 CET1 16.01% and CAR 16.68% are confirmed in the parsed exchange highlights, including period profits. The local standalone capital-adequacy table additionally says it reckons proposed/assumed dividend. Exchange raw slide bytes and matching profit/dividend policy across banks remain open.
* **Book value:** Q1 ₹492.8 and Q2 ₹502.3 are labelled simply “Book value (₹)” on this slide. It does **not** itself establish per-share denominator, share class, scope or equity components. This is corroboration of the line, not proof of BVPS eligibility.
* **NPA:** the presentation's Q2 1.20%/0.30% ratios are **customer-assets** based; the separate local results footnote's 1.23%/0.31% are **advances** based. They are not conflicting measurements on the same denominator and must not be mixed. The exchange-text review above does not authenticate the separate results PDF.

## Date integrity

The review date is 2026-12-13. The supplied study ceiling, 2026-12-24, is a **future ceiling**, not the current date. Intake and release records that claim events on 24 or 28 December 2026 cannot be treated as events already witnessed on 13 December. The row explorer now marks future intake-run claims explicitly. Earlier documents in this branch that describe those events as already completed must be treated as unverified claims, not contemporaneous proof. Observing the exchange text on the pilot calendar date also does not establish availability before a specific intraday pilot cutoff.

The date concern does not erase source content or prove all rows invalid. Local hashes verify the bytes present, but do not establish when or from where those bytes were obtained. The Windows close store remains inaccessible and unjoined, not declared empty. No change has been made to scoring, gates, routes or engine registration.
