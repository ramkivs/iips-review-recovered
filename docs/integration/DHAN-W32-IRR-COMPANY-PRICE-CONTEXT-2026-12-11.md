# DHAN W-32 — IRR issuer-specific company price context

**Status:** implementation under review; synthetic verification only. No provider-level qualification is promoted by this work.

## Surface and identity boundary

`/research/company/:id` and `/api/company/:id` remain the existing sector-reference Company Intelligence surface. W-32 does not attach a quote there, infer an issuer from a sector, or change its certified snapshot behavior.

The price context is attached to the issuer-specific IID assessment surface, `/investment/company/:issuerId`, using a separate read-only server route:

```text
GET /api/investment/company/:issuerId/price-context
GET /api/investment/company/:issuerId/price-context?listingId=<exact>&exchange=NSE|BSE
```

The server resolves the issuer's eligible roster row, its matching assessable equity security, and active listings from the governed identity sources. It derives the ISIN from that selected listing and asks IPD's published identity-qualify contract for the exact `(ISIN, exchange)` tuple; this invokes IPD's P04→P7 qualification and returns the canonical IPD `companyId` and provider D114 series. IRR does not use search-result display names or assume the P04 ticker equals the P7 display symbol, and does not copy the P04 listing series into the IPD request. It confirms the qualified result through IPD exact resolve using the returned canonical provider security ID. Thus the BSE mapping can use P7 series `A` even where the governed P04 listing series is `EQ`. The IID issuer ID is never used as IPD `companyId`; missing, ambiguous, contradictory, or issuer-ID-equal results fail closed without a quote request. This follows the INFY mapping (`IN:CIN:L85110KA1981PLC013115` → IPD `EQ_INFY_IN`) rather than assuming identifier equivalence. W-29 receives the resolved IPD `companyId`, P7 D114 security ID, and selected exchange segment. Returned identity is checked against that resolved company/security/venue tuple; a P7 display name is not treated as the governed listing symbol. A selected listing is revalidated on every request. Unsupported/mismatched venue, cross-issuer listing, malformed identity, absent identity sources, and unresolved security do not dispatch a W-29 quote request.

When an issuer has multiple active listings and no exact listing is selected, the response returns the candidate listings as `AMBIGUOUS` and makes no quote request. The browser selection is an exact `listingId` plus its exchange, never a free-form ticker-to-venue guess. A quote returned by W-29 is displayed only if its company ID, resolved P7 security request, and exchange agree with the qualified IPD identity for that selected listing's ISIN and venue. P7's display symbol is shown as a name, not compared to the governed P04 listing symbol; a tuple contradiction is reported as `OBSERVATION_IDENTITY_MISMATCH` and its price is withheld.

## Observation and qualification reporting

The route consumes quotes only through `quoteConsumptionBoundary.ts` (W-29); the only additional IPD calls are its published ISIN qualify and exact-resolve operations, used to bridge IID issuer/listing identity to IPD's canonical company and provider-security IDs. It adds no caching, normalization, retries, history, or source fallback. Historical data is not included; W-39 remains separately source-selected.

For a matched observation, IRR carries the observation source classification, `asOf`, freshness, freshness verdict, and W-29 outcome. The P7 `symbol` is displayed explicitly as an IPD display name, separately from the governed P04 listing symbol. Separately, it publishes IPD freshness-status evidence: status domain/verdict/cache, evidence availability, evaluated/as-of timestamps, age/threshold, stale concession, `suppressExecution`, and `eligibleForUse`; status-read failures are explicit. A retained W-29 `CURRENT` quote is labeled as retained when status is UNKNOWN, UNAVAILABLE, unreadable, has invalid timestamp evidence, or has an `asOf` different from the displayed quote. Only a GOOD, eligible, non-suppressed status with valid, matching `asOf` evidence supports the eligible-use label. Identity-source class and roster/listing-map versions are shown separately from quote coverage. Provider-level qualification remains a separate provider field: an individual observation's source and freshness do not qualify the provider more broadly. Suppressed, stale, unmapped, malformed, and unavailable outcomes remain distinct; no absent price is represented as zero.

The W-32 response is a new, isolated IRR read projection. It does not modify a pinned IPD contract, the shared W-29 enum, the stored assessment payload, or the sector-reference company API.

## Verification scope

The route and UI tests use synthetic identity data with the published IPD ISIN-qualify/exact-resolve response shapes and a synthetic W-29 transport fixture. They cover the INFY canonical mapping (`EQ_INFY_IN` resolves while the IID issuer ID is unresolved), P7 display names that differ from P04 listing symbols, BSE's P7 `A` series vs P04 `EQ`, missing/ambiguous mapping fail-closed behavior, sector-reference rejection; ambiguous multi-venue identity with zero quote requests; selected and wrong-venue listing checks; source/as-of/freshness/coverage; current, stale, unavailable, malformed, suppressed, UNKNOWN/unavailable/unreadable freshness status, invalid/mismatched freshness timestamps, and provider-response company identity mismatch; and browser credential/trace stripping. The existing sector-reference and persisted-assessment tests remain part of the focused regression set.

No new live vendor requests were made as part of this implementation or verification. No accepted INFY R1/C10 or Thyrocare R2-V checks were rerun. The separate after-hours valuation investigation remains out of scope.
