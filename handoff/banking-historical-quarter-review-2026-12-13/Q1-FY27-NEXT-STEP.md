# Banking pilot — Q1 FY27 historical source review

**Status: source review only. No Q1 score, portfolio inference, or W10/W11 execution.** The existing Q2 snapshots are unchanged. Two banks and two quarters cannot validate quarterly thresholds or establish real-data backtest safety. See [Q1-EVIDENCE-REVIEW.md](Q1-EVIDENCE-REVIEW.md) for the subsequent field-by-field review and working cutoff.

## Comparison clock

Q1 ended 2026-06-30: it is **166 calendar days** old at the existing 2026-12-13 EOD cutoff, beyond the provisional **135-day design/testing** limit. Q2 is 74 days old at that cutoff. **2026-09-12 EOD IST** is an unapproved historical candidate at which Q1 would be 74 days old. It is a Saturday; the existing Q2 cutoff is a Sunday. These are calendar-date EODs, not claimed trading sessions, intraday signals, or trade prices. Different assessment dates do not establish the same holdings; no personal holdings were read or inferred.

## Issuer-reported standalone Q1 figures — extraction leads, not admitted scoring inputs

Percentages below are as reported; do not silently annualise or convert. The issuer presentation and releases are Q1-era documents, but their dates or signatures alone do not independently prove when each item was disseminated historically, nor whether subsequent corrections existed. This is a manual review, not source authentication or an exhaustive revision-history claim.

| Field | HDFC Q1 | ICICI Q1 | Basis / review |
|---|---:|---:|---|
| ROA | 1.85% | 2.49% | ICICI statutory results describe its ROA as annualised; check HDFC convention. Do not apply another multiplier. |
| ROE | 13.8% | 17.1% | Reported presentation values; annualisation conventions not established here. |
| NIM | 3.40% | 4.36% | HDFC also reports **3.26% on total assets**; 3.40% is on interest-earning assets. ICICI says annualised by number of months and includes an 8 bp tax-refund benefit; its denominator needs review. No inferred adjustment. |
| CASA | 32.3% | 39.5% | Period-end, not average. ICICI's 38.1% is average CASA and must not be substituted. |
| GNPA / NNPA | 1.17% / 0.41% | 1.38% / 0.35% | HDFC uses gross/net advances. ICICI uses customer assets including credit substitutes; its advances-only ratios are 1.42% / 0.36%. Cross-bank comparison is basis-caveated. |
| CET1 / total CAR | 17.4% / 19.6% | 16.19% / 16.84% | ICICI figures include Q1 profits. Confirm HDFC profit-inclusion convention before claiming like-for-like comparison. |

The numbers are useful review leads, not an independently verified historical dataset. In particular, the ICICI exchange presentation's cover is digitally signed 2026-07-18 16:34:44 IST; that is not independent proof of exchange dissemination. The HDFC presentation is dated 2026-07-18; its date alone is not proof of historical availability. Do not use a later Q2 comparative to establish what was available at the candidate Q1 cutoff.

## Source references

- HDFC Q1 presentation: https://www.hdfc.bank.in/content/dam/hdfcbankpws/in/en/pdf/about-us/financial-results/2026-2027/quarter-1/q1fy27-earnings-presentation.pdf
- HDFC Q1 release: https://www.hdfc.bank.in/content/dam/hdfcbankpws/in/en/pdf/about-us/financial-results/2026-2027/quarter-1/press-release-june-2026.pdf
- ICICI Q1 exchange presentation: https://www.bseindia.com/xml-data/corpfiling/AttachHis/881c8fc3-a4c2-40ff-bacf-d68efc0e3d7a.pdf
- ICICI Q1 statutory results: https://www.icici.bank.in/content/dam/icicibank/india/managed-assets/docs/about-us/2027/financial-results-q1-2027.pdf
- ICICI Q1 issuer release: https://www.icici.bank.in/about-us/news-room/2026/performance-review-quarter-ended-june-30-2026

## Before any Q1 calculation

Choose a historical cutoff and manually review the relevant document, figures, availability and known corrections against it. Record observations and any uncertainty; do not present document dates or later captures as independent proof of historical dissemination. Use the adopted reported-ratio-only policy, standalone scope and period-end CASA; do not guess missing values, mix incompatible bases, or add annualisation. Source authentication, exhaustive revision-history completeness, production, distribution, and shared/live integration are permanently out of scope for this single-user local offline pilot, not open pilot blockers. No PDFs or holdings are stored here.

A future local provisional result would still use unvalidated quarterly thresholds, with growth, operating efficiency and valuation neutral at 50 rather than measured. The separate W11 revision experiment is fictional only; shared W11 has a historical look-ahead issue and is not a real-data remedy. Valuation remains separate and unresolved.
