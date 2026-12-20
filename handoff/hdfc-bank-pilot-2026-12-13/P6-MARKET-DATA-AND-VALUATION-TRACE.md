# P6 — market-data and valuation path (in progress)

## Practical conclusion

A quote can help show the value of a holding, but **is not an input to Banking v1's score**. Growth, operating-efficiency and valuation are fixed neutral 50 in that engine. A quote must not be presented as updating the Banking valuation pillar or used as a workaround for missing fundamentals. This is a separate product/display and licensing decision.

## Existing wiring and boundaries

- `frontend/server/investment/portfolioValuationSources.ts` takes owner-scoped portfolio views, resolves governed listings and separately carries the exchange recorded on the stored holding. Its valuation path can use a labelled stored-row exchange as a lower rung when governed identity does not supply a segment; that is **not** an admitted issuer identity or permission to execute Banking. Missing exchange is not silently defaulted to NSE.
- `portfolioValuationView.ts` explicitly separates stored portfolio values from observed prices. A stored price is not an observed quote. A retained stale observation is separate and requires an observation time; synthetic provider qualification is labelled `SYNTHETIC_ONLY_NOT_LIVE_QUALIFIED` in that view. Confirm actual production configuration and resulting disclosures before any user-facing claim.
- The quote boundary distinguishes current, stale, unavailable, unmapped and malformed identity cases; freshness observation, receipt and evaluation times are represented separately. Historical-series consumption distinguishes source/freshness and refuses report evidence with unknown/unverified adjustment basis. A freshness concession or snapshot is not a claim of live market data.
- Corporate-action handling must be checked for the precise security, period and intended computation. Unknown price-adjustment basis is not proof of an adjusted series. Do not infer event coverage from an empty table or claim that splits/bonuses/dividends are accounted for without actual source evidence.

## Executed test evidence

After installing the frontend's locked dependencies using the system CA, ran ten existing focused Vitest files:

| Group | Suites | Tests passed | Scope |
|---|---:|---:|---|
| Quote/freshness/historical boundary and valuation source | 6 | 191 | Synthetic transport, timestamps, stale/unavailable cases, historical projection and source wiring |
| Valuation view, contamination, position and end-to-end harness | 4 | 67 | Synthetic portfolio and quote data; the HTTP end-to-end harness uses real local sockets but fakes IPD and market-data readers |
| **Total** | **10** | **258** | No live vendor calls, no real user holding, no HDFC assessment |

Commands (from `frontend`):

```
./node_modules/.bin/vitest run server/market-data/quoteConsumptionBoundary.test.ts server/market-data/dhanFreshnessRoutes.test.ts server/market-data/historicalConsumptionBoundary.test.ts server/market-data/historicalSeriesProjection.test.ts server/market-data/dhanMarketDataRoutes.test.ts server/investment/portfolioValuationSources.test.ts
./node_modules/.bin/vitest run server/investment/portfolioValuationEndToEnd.test.ts server/investment/portfolioValuationContamination.test.ts server/investment/portfolioValuationView.test.ts server/investment/positionValuation.test.ts
```

## Open acceptance gates

1. Confirm a user-facing need and whether a quote is snapshot, delayed or live, alongside permitted use, entitlement, provenance and actual operational health. No provider is presumed connected.
2. Resolve the actual owner-bound security and listing; reconcile any less-authoritative stored-row segment explicitly, without treating it as a governed issuer identity.
3. Verify exchange session/calendar, provider timestamps, stale/unavailable state, adjustment basis and relevant corporate actions for the requested period.
4. Preserve separation between quote/holding valuation and financial score through storage and display; test real deployed integration and accessibility. Do not label a synthetic or stale quote as live.

P6 is **IN PROGRESS**, not complete. P2 remains BLOCKED and P3 remains IN PROGRESS. No scoring, quote, routing or production policy was changed.
