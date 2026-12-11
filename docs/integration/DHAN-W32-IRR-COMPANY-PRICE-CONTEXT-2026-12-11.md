# DHAN W-32 — IRR issuer-specific company price context

**Status:** implementation candidate; synthetic verification only. No provider-level qualification is promoted by this work.

## Surface and identity boundary

`/research/company/:id` and `/api/company/:id` remain the existing sector-reference Company Intelligence surface. W-32 does not attach a quote there, infer an issuer from a sector, or change its certified snapshot behavior.

The price context is attached to the issuer-specific IID assessment surface, `/investment/company/:issuerId`, using a separate read-only server route:

```text
GET /api/investment/company/:issuerId/price-context
GET /api/investment/company/:issuerId/price-context?listingId=<exact>&exchange=NSE|BSE
```

The server resolves the issuer's eligible roster row, its matching assessable equity security, and active listings from the governed identity sources. It forms the D114 security identity only from the matched ISIN and governed listing series. Before W-29, the server searches IPD's published instrument-search contract using that exact governed listing symbol, selects exactly one `QUALIFIED` row matching symbol, exchange, and D114 security ID, then confirms the returned canonical IPD `companyId` through IPD's exact identity-resolve contract. The IID issuer ID is never used as IPD `companyId`; a missing, duplicated, ambiguous, contradictory, or issuer-ID-equal result fails closed without a quote request. This follows the actual INFY mapping (`IN:CIN:L85110KA1981PLC013115` → IPD `EQ_INFY_IN`), not an assumed identifier equivalence. The resolved IPD company ID, D114 security ID, and exchange segment are then passed to W-29. Company, security, and venue must agree. A selected listing is revalidated on every request. Unsupported/mismatched venue, cross-issuer listing, malformed identity, absent identity sources, and unresolved security do not dispatch a W-29 quote request.

When an issuer has multiple active listings and no exact listing is selected, the response returns the candidate listings as `AMBIGUOUS` and makes no quote request. The browser selection is an exact `listingId` plus its exchange, never a free-form ticker-to-venue guess. A quote returned by W-29 is displayed only if its company id, security request, symbol, and exchange agree with that selected governed listing; a contradiction is reported as `OBSERVATION_IDENTITY_MISMATCH` and its price is withheld.

## Observation and qualification reporting

The route consumes quotes only through `quoteConsumptionBoundary.ts` (W-29); the only additional IPD calls are its published search and exact-resolve identity operations, used to bridge IID issuer/listing identity to IPD's canonical company ID. It adds no caching, normalization, retries, history, or source fallback. Historical data is not included; W-39 remains separately source-selected.

For a matched observation, IRR carries the observation source classification, `asOf`, freshness, freshness verdict, and W-29 outcome. Separately, it publishes IPD freshness-status evidence: status domain/verdict/cache, evidence availability, evaluated/as-of timestamps, age/threshold, stale concession, `suppressExecution`, and `eligibleForUse`; status-read failures are explicit. A retained W-29 `CURRENT` quote is labeled as retained when status is UNKNOWN, UNAVAILABLE, or unreadable, and the UI does not infer currentness or eligibility from outcome alone. Identity-source class and roster/listing-map versions are shown separately from quote coverage. Provider-level qualification remains a separate provider field: an individual observation's source and freshness do not qualify the provider more broadly. Suppressed, stale, unmapped, malformed, and unavailable outcomes remain distinct; no absent price is represented as zero.

The W-32 response is a new, isolated IRR read projection. It does not modify a pinned IPD contract, the shared W-29 enum, the stored assessment payload, or the sector-reference company API.

## Verification scope

The route and UI tests use synthetic identity data, the published IPD search/exact-resolve response shapes, and a synthetic W-29 transport fixture. They cover the INFY canonical mapping (`EQ_INFY_IN` resolves while the IID issuer ID is unresolved), absent/duplicate mapping fail-closed behavior, sector-reference rejection; ambiguous multi-venue identity with zero quote requests; selected and wrong-venue listing checks; source/as-of/freshness/coverage; current, stale, unavailable, malformed, suppressed, UNKNOWN/unavailable/unreadable freshness status, and provider-response identity mismatch; and browser credential/trace stripping. The existing sector-reference and persisted-assessment tests remain part of the focused regression set.

No new live vendor requests were made as part of this implementation or verification. No accepted INFY R1/C10 or Thyrocare R2-V checks were rerun. The separate after-hours valuation investigation remains out of scope.
