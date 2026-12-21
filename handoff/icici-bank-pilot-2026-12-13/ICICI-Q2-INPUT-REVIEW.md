# ICICI Bank Q2 FY27 — offline pilot input review

**State: LOCAL PROVISIONAL SCORE.** The user adopted a single-user reported-ratio-only policy for this snapshot, accepting the uncertainties below. Separate from the HDFC snapshot. No portfolio data, issuer PDF, sourced price, or provider request is included. The opt-in Personal Portfolio panel can display this fixed snapshot for an active saved row with a matching, non-conflicting ISIN; it does not verify identity or change holdings.

- Quarter ended: 2026-09-30. Proposed cutoff: 2026-12-13 EOD IST.
- User-reported manual association: ICICI Bank Ltd, ISIN `INE090A01021`, NSE `ICICIBANK`, BSE `532174`. This association is not independently verified and is not a resolved security identity.
- Presentation date 2026-10-17 is not by itself proof of the actual availability of every source or absence of later revisions before the cutoff. Revision and availability review remain manual.

| Metric | Candidate | Scope / caveat | Manual-review reference |
|---|---:|---|---|
| ROA | 2.26% | Standalone return on average assets; statutory filing labels annualised. No additional annualisation. | Q2-2027 investor presentation slide 9; standalone financial results |
| ROE | 16.6% | Standalone, as reported. Annualisation convention not confirmed. | Presentation slide 9 |
| NIM | 4.18% | Presentation states annualised by number of months. User reports IEA basis via filings/IR; exact source and denominator still require confirmation. No additional annualisation. | Presentation slide 9; check precise supporting reference |
| CASA | 36.1% | Period-end; average 35.8% is a different basis, not substituted. | Presentation, outstanding deposits |
| GNPA | 1.20% | Statutory result refers to gross non-performing customer assets, net of write-off, over gross customer assets. | Standalone financial results |
| NNPA | 0.30% | Statutory result refers to net non-performing customer assets over net customer assets. | Standalone financial results |
| CET1 | 16.01% | Including profits for the period. | Presentation, key highlights capital footnote |
| Total CAR | 16.68% | Including profits for the period. | Presentation, key highlights capital footnote |

Reference links for manual verification only (no document is stored or displayed by this pilot):
- https://www.icici.bank.in/content/dam/icicibank/india/managed-assets/docs/about-us/2027/Q2-2027-investor-presentation.pdf
- https://www.sec.gov/Archives/edgar/data/1103838/000095010326015987/dp255170_6k.htm

## Provisional policy and outstanding numerical caveats

The user explicitly authorized reported-ratio-only local scoring with the recorded uncertainties. Exact IEA denominator evidence for 4.18% NIM is user-attested, not independently verified; the ROE annualisation convention is unconfirmed; customer-assets NPA ratios have caveated peer comparability. No formula or annualisation is added. Cutoff availability and revision checks remain manual, and the ISIN is a manual unverified association. Quarterly thresholds remain unvalidated; growth, operating efficiency and valuation are neutral 50 rather than measured. This is not W10/W11 or a historical backtest.

Run from the repository root:

```sh
iips-platform/node_modules/.bin/tsx handoff/icici-bank-pilot-2026-12-13/local_icici_q2_score.ts
```

The resulting holding-free comparison is `local-provisional-comparison.json`. It contains no live data or portfolio information. Regenerate the separate browser snapshot with `iips-platform/node_modules/.bin/tsx handoff/icici-bank-pilot-2026-12-13/make_personal_icici_assessment.ts > frontend/src/features/personal-portfolio/localIciciAssessment.generated.json`. The opt-in panel is enabled at frontend build/start time with `VITE_PERSONAL_OFFLINE_HDFC=true` (the existing flag enables both fixed snapshots).
