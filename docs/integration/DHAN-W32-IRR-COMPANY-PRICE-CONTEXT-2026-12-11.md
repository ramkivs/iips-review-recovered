# DHAN W-32 — IRR issuer-specific company price context

**Status:** implementation candidate; synthetic verification only. No provider-level qualification is promoted by this work.

## Surface and identity boundary

`/research/company/:id` and `/api/company/:id` remain the existing sector-reference Company Intelligence surface. W-32 does not attach a quote there, infer an issuer from a sector, or change its certified snapshot behavior.

The price context is attached to the issuer-specific IID assessment surface, `/investment/company/:issuerId`, using a separate read-only server route:

```text
GET /api/investment/company/:issuerId/price-context
GET /api/investment/company/:issuerId/price-context?listingId=<exact>&exchange=NSE|BSE
```

The server resolves the issuer's eligible roster row, its matching assessable equity security, and active listings from the governed identity sources. It forms the D114 security identity only from the matched ISIN and governed listing series. Company, security, and venue must agree. A selected listing is revalidated on every request. Unsupported/mismatched venue, cross-issuer listing, malformed identity, absent identity sources, and unresolved security do not dispatch a W-29 quote request.

When an issuer has multiple active listings and no exact listing is selected, the response returns the candidate listings as `AMBIGUOUS` and makes no quote request. The browser selection is an exact `listingId` plus its exchange, never a free-form ticker-to-venue guess. A quote returned by W-29 is displayed only if its company id, security request, symbol, and exchange agree with that selected governed listing; a contradiction is reported as `OBSERVATION_IDENTITY_MISMATCH` and its price is withheld.

## Observation and qualification reporting

The route consumes quotes only through `quoteConsumptionBoundary.ts` (W-29). It does not call IPD transports directly and does not add caching, normalization, retries, or source fallback. Historical data is not included; W-39 remains separately source-selected.

For a matched observation, IRR carries the observation source classification, `asOf`, freshness, freshness verdict, and W-29 outcome. Identity-source class and roster/listing-map versions are shown separately from quote coverage. Provider-level qualification remains a separate provider field: an individual observation's source and freshness do not qualify the provider more broadly. Suppressed, stale, unmapped, malformed, and unavailable outcomes remain distinct; no absent price is represented as zero.

The W-32 response is a new, isolated IRR read projection. It does not modify a pinned IPD contract, the shared W-29 enum, the stored assessment payload, or the sector-reference company API.

## Verification scope

The route and UI tests use synthetic identity data and a synthetic W-29 transport fixture. They cover sector-reference rejection; ambiguous multi-venue identity with zero market-data requests; selected and wrong-venue listing checks; source/as-of/freshness/coverage; current, stale, unavailable, malformed, suppressed, and provider-response identity mismatch; and browser credential/trace stripping. The existing sector-reference and persisted-assessment tests remain part of the focused regression set.

No new live vendor requests were made as part of this implementation or verification. No accepted INFY R1/C10 or Thyrocare R2-V checks were rerun. The separate after-hours valuation investigation remains out of scope.
