# Q1–Q2 FY27 reported-ratio comparison

**A descriptive, standalone issuer-ratio review—not a Q1 score, real-data backtest, valuation or holding assessment.** Q1 sources and their limits are in [Q1-EVIDENCE-REVIEW.md](Q1-EVIDENCE-REVIEW.md). Q2 values are the already-adopted local snapshots; nothing here modifies them. The Q1 review uses 2026-09-12 EOD IST as a working historical cutoff and the existing Q2 snapshot uses 2026-12-13 EOD IST. These are different calendar dates, not evidence of trading sessions or unchanged ownership. Historical availability and known corrections were reviewed only to the extent described in the evidence review, not exhaustively established.

Values are reported percentages; changes are **Q2 minus Q1 in percentage points**, calculated from displayed rounded values. They are not relative percentage changes. No ratio is silently annualised or recalculated from underlying financials.

The fixed, local, holding-free JSON comparison can be reproduced from the repository root with `iips-platform/node_modules/.bin/tsx handoff/banking-historical-quarter-review-2026-12-13/compare-reported-ratios.ts`. It reads the existing Q2 constants without modifying them and emits no composite. The opt-in personal panel also exposes it as an independent, collapsed review—not as a holding or Q1 assessment. To regenerate that static panel data, redirect the command's output to `frontend/src/features/personal-portfolio/localBankingQuarterComparison.generated.json`. Focused checks: `iips-platform/node_modules/.bin/tsx --test handoff/banking-historical-quarter-review-2026-12-13/test_compare_reported_ratios.ts`.

## HDFC Bank

| Reported measure | Q1 | Q2 snapshot | Change (pp) |
|---|---:|---:|---:|
| ROA | 1.85 | 1.78 | −0.07 |
| ROE | 13.8 | 13.5 | −0.3 |
| NIM: interest-earning assets | 3.40 | 3.32 | −0.08 |
| CASA: period-end | 32.3 | 31.6 | −0.7 |
| Gross NPA | 1.17 | 1.11 | −0.06 |
| Net NPA | 0.41 | 0.37 | −0.04 |
| CET1 | 17.4 | 17.1 | −0.3 |
| Total CAR | 19.6 | 18.87 | −0.73 |

The capital comparison mixes the Q1 release's one-decimal **19.6%** and Q2 snapshot's two-decimal **18.87%**. Thus −0.73 pp is the difference between those displayed figures, not a precision-supported estimate of the underlying movement. Q1 statutory CAR was separately reported as 19.57%; it is not substituted here. ROA and ROE conventions remain caveated; Q1 statutory nonannualised ROA is 0.46%, not the presentation's 1.85%. Q1 and Q2 NPA ratios use advances denominators; exact capital profit-inclusion comparability has not been established.

## ICICI Bank

| Reported measure | Q1 | Q2 snapshot | Change (pp) |
|---|---:|---:|---:|
| ROA | 2.49 | 2.26 | −0.23 |
| ROE | 17.1 | 16.6 | −0.5 |
| NIM: reported | 4.36 | 4.18 | −0.18 |
| CASA: period-end | 39.5 | 36.1 | −3.4 |
| Gross NPA: customer assets | 1.38 | 1.20 | −0.18 |
| Net NPA: customer assets | 0.35 | 0.30 | −0.05 |
| CET1 | 16.19 | 16.01 | −0.18 |
| Total CAR | 16.84 | 16.68 | −0.16 |

The Q1 NIM includes an issuer-reported 8 bp tax-refund benefit; the table uses the headline value, without adjustment. The Q1 presentation does not explicitly identify its NIM denominator; Q2's IEA basis is **user-attested for Q2**, not verified or automatically extended to Q1. Accordingly the NIM row is a descriptive difference between reported headlines, not a confirmed like-for-like basis comparison. ICICI reports NPA against customer assets including credit substitutes, unlike HDFC's advances basis. ROE annualisation remains unconfirmed. CASA uses period-end values, not the 38.1% / 35.8% average ratios.

### ICICI NIM: later issuer context, not a scoring input

The [October Q2 issuer release](https://www.icici.bank.in/about-us/news-room/2026/performance-review-quarter-ended-september-30-2026) also reports **4.28% for Q1 excluding tax-refund interest**, and describes the Q2 impact as **negligible**, not zero. The difference between displayed Q2 headline 4.18% and that Q1 ex-refund value is **−0.10 percentage points**, versus −0.18 points between headlines. This is contextual arithmetic, not an exact adjusted change, proof of consistent denominators, or a replacement input for either snapshot. The October disclosure postdates the Q1 cutoff and cannot establish availability at that earlier date.

## Additional bounded source observations

- A third-party [HDFC slide review](https://ca.investing.com/news/company-news/hdfc-bank-q1-fy27-slides-deposit-growth-strong-margins-under-pressure-93CH-4740670) displays a July 18 publication date and reports the Q1 presentation's 1.85% ROA and 13.8% ROE. A third-party [ICICI Q1 review](https://recursivegains.com/analysis/icicibank/2026-06/) displays an August 15 date and describes the 39.5% period-end CASA, 16.19% CET1 and 16.84% CAR. These corroborate selected figures and chronology, but are not proof of original exchange dissemination, archival immutability or no later revisions. Web pages can be edited; displayed dates and available current contents alone do not prove what each page contained on that date.
- ICICI's earlier [FY2025 management discussion](https://www.icici.bank.in/ms/aboutus/annual-reports/2024-25/html/management-discussion-and-analysis.html) presents NII, average interest-earning assets and NIM in the same annual spread analysis. This is background on a prior period, **not** an explicit definition of the Q1 FY27 4.36% denominator. It does not establish a Q1 basis or authorize an assumption.

These descriptive figures neither validate quarterly scoring thresholds nor establish real-data point-in-time backtest safety. Growth, operating efficiency and valuation remain neutral 50 rather than measured in existing pilot scores. Shared W11's historical look-ahead remains; no W10/W11 path is invoked here. Source authentication, exhaustive revision-history completeness, production, distribution and shared/live integration remain permanently outside this single-user offline pilot.
