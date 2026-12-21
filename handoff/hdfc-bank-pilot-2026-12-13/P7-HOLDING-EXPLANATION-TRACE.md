# P7 — holding and explanation surface (trace only)

## Existing UI

`UserPortfolioDetail.tsx` reads per-holding identity independently of dispositions and uses the returned issuer ID for company/history links. When the identity cannot be read or has no resolved issuer it shows an unavailable reason instead of a company-assessment link. A candidate link may still be built from a stored ISIN when present; that is a candidate entry point, **not** proof of resolved issuer identity or permission to score.

`CompanyAssessmentPage.tsx` is a read surface for stored assessments with versions, data clocks, provenance, limitations and explicit unavailable states. It does not by itself prove that a Banking W11 execution was performed, persisted, or connected to this holding. Existing quote-backed and dataset-backed assessment labels should not be confused with the separate proposed HDFC Banking score.

`PortfolioValuationPanel` distinguishes stored vs observed values, exchange provenance, stale prior observations and unavailable totals. It is a valuation display, not a Banking score. Existing data on a screen cannot be treated as live merely because it appears there.

## Existing component tests

From `frontend`:

```
./node_modules/.bin/vitest run src/features/user-portfolios/UserPortfolioDetail.test.tsx src/features/user-portfolios/PortfolioValuationPanel.test.tsx src/features/user-portfolios/iid6PortfolioIntegration.test.tsx src/features/investment/CompanyAssessmentPage.test.tsx
```

**46/46 passed** (10 + 20 + 6 + 10) using test/mocked data. Cases include unresolved holding, failed disposition/identity reads, missing or stale valuations, source-rung labels, no fabricated zero, assessment provenance/missing values and integrity refusal. React Router emitted future-flag warnings; tests passed. They are not evidence of a real owner session, HDFC source data, an integrated Banking execution or accessibility certification.

## Needed for pilot acceptance

A governed, privacy-safe view must join the **same** owner-bound holding revision, resolved security/issuer, source-timed quarterly inputs and qualified versioned engine execution, then persist and display the outcome without mis-association. Show as-of/publication times, basis and scope, required-field refusals, provenance, stale state and the three fixed neutral components. Separate a price/quote and its freshness from the financial score. Provide an honest no-assessment state and avoid invented figures, verdicts or suggestions when any gate fails. Verify keyboard/screen-reader accessibility and genuine end-to-end transport, storage and UI behavior.

P7 is IN PROGRESS for tracing only, not implemented or live. P2 remains BLOCKED, P3 IN PROGRESS, and P6 is synthetic trace only.
