# Snapshot-to-Live W06 — Final Operational Assessment and Closure

**Disposition: COMPLETE / ACCEPTED**
**Work item:** Snapshot-to-Live W06, Sequence 4 — per-identity quote availability and freshness measurement
**Execution:** `STL-04-W06-20261201T095308Z`
**Result:** `PASS`
**Evidence location (operator host):** `G:\IIPS-Evidence\snapshot-to-live\04-W06\STL-04-W06-20261201T095308Z`

This record closes the Snapshot-to-Live W06 operational work item. It assesses the bounded measurement and its identity/request boundary; it does not qualify Dhan as a live market-data provider, assert exchange-level provenance for the observed quote, or decide downstream valuation policy. The execution facts below were supplied by the operator and are recorded as such; the host evidence directory is not available in this repository checkout.

## 1. Final acceptance assessment

W06 is **COMPLETE / ACCEPTED**. The supplied final execution completed with `PASS`; all recorded checks passed, diagnostics were empty, and the evidence manifest verified all seven files with no mismatches or missing files. The corrected runner completed its intended bounded observation: one assessable identity received one quote request and one freshness request; the other 65 identities remained unmatched and received no data requests. The resolved-row comparison and unresolved-row no-call boundary passed. There were no retries or unnecessary refreshes.

Acceptance is for W06's operational measurement and boundary. It is not a claim that all 65 unmatched holdings were resolved, that the available identity roster was exhaustive, or that the quote was independently proven to originate from a live exchange feed.

## 2. Provider qualification: origin and practical interpretation

The response value `SYNTHETIC_ONLY_NOT_LIVE_QUALIFIED` is a **static provider-qualification classification**, not a per-response determination of which source supplied the quote:

- In IRR, `frontend/server/market-data/quoteConsumptionBoundary.ts:110` defines `IRR_PROVIDER_QUALIFICATION` as that literal. The quote-consumption entry assigns the constant at line 536 rather than deriving it from the returned quote's source/provenance fields. The revision-coverage contract likewise documents that it publishes the value verbatim (`dhanRevisionCoverage.ts`, lines 30–35).
- In IPD at the execution-recorded source revision, `src/providers/dhan/dhan_market_data_service.ts:2194` returns the same literal from the health observation. The selected vendor transport/egress mode is a separate field: configured HTTPS transport is represented as `IPD_SERVER_HTTPS`, while injected synthetic transport is `SYNTHETIC_INJECTED`; the qualification value is not selected from that mode. Diagnostics carry the qualification field onward.
- Consequently, the marker is not inherited from the actual quote response and does not establish that synthetic data was returned in this execution. Its code meaning is “not live-qualified” under a conservative qualification vocabulary. The implementation can therefore report a configured/exercised Dhan path and a successful observation while retaining the static qualification marker.

The operator confirms that the managed startup path used Dhan credentials, authentication, token rotation, Dhan-specific connectivity, and requests directed to Dhan; the W06 quote and freshness requests succeeded through that configured integration. This operational context is not disregarded. It makes the static marker **not reflective of the configured and exercised integration**, and the terminology creates a **non-blocking classification/configuration limitation**. No provider-code change is required to close W06, and this record does not relabel the provider `LIVE_QUALIFIED`.

The quote response's `CANONICAL_MARKET_DATA` source classification, `TIER_2_COMMERCIAL` vendor tier, HTTP 200 responses, and successful authenticated path are recorded observations, but none alone proves live-market-data provenance or independently establishes the quote's ultimate source. The qualification marker must not be misread as proof of synthetic data, and the successful requests must not be overstated as live-source qualification.

## 3. Execution record

**Execution ID:** `STL-04-W06-20261201T095308Z`
**Started:** `2026-12-01T09:53:08.125Z`
**Finished:** `2026-12-01T09:53:15.391Z`
**Recorded IRR commit:** `43ee58b95530a5b501a09ac96a8fb22ea2febc8e`
**Recorded IPD commit:** `2594604d09cb0c530a463ee9436271254b5577b4`
**Working trees:** both repositories recorded as dirty at execution time.

Checks recorded as successful:

- Health endpoint HTTP 200; market-data port 8791 connect successful.
- Required market-data configuration complete (no required values missing or blank).
- Identity route HTTP 200.
- Failed checks: 0; diagnostics: empty.
- Manifest: `Ok = True`; 7 files, 7 verified, no mismatches, no missing files.

### Identity and request boundary

The measurement contained 65 active portfolio rows and the identity route returned 66 observed identities: 1 assessable, 1 resolved, and 65 unmatched. The resolved row was:

| Holding | Company / ID | Security | Segment | State |
|---|---|---|---|---|
| `holding:DHAN_PORTFOLIO:0031` | Infosys Ltd. / `EQ_INFY_IN` | `ISIN:INE009A01021:EQ` | `BSE_EQ` | `RESOLVED` |

The available operator roster comprised `REL-1-INFOSYS-2026-11-06`, `WI7-CONSUMER-MARICO-2026-11-07`, and `WI8-INDUSTRIALS-KEC-2026-11-07`: 3 issuers, 3 securities, 5 listings, and 0 corporate actions. The remaining 65 identities were not in that roster and correctly stayed `UNMATCHED`. No identifiers were fabricated and no quote or freshness request was sent for those 65 rows.

Boundary accounting: 65 active rows; 1 eligible resolved row; 1 quote request + 1 freshness request = 2 total data calls; 65 unmatched no-call rows; 0 retries; 0 unnecessary refreshes. Resolved-row comparison passed and the unresolved-row no-call boundary was respected.

### Quote and freshness observation

For `ISIN:INE009A01021:EQ`:

| Field | Recorded value |
|---|---|
| Quote / freshness HTTP | 200 / 200 |
| Quote as-of | `2026-12-01T09:44:51.000Z` |
| Received / evaluated | `2026-12-01T09:53:15.006Z` / `2026-12-01T09:53:15.006Z` |
| LTP / open / high / low | ₹1,183.60 / ₹1,175.00 / ₹1,184.90 / ₹1,157.40 |
| Previous close / volume | ₹1,184.20 / 191,272 |
| Bid / ask / VWAP | ₹1,182.70 / ₹1,184.00 / ₹1,167.53 |
| Quote quality / freshness / last refresh | `GOOD` / `SNAPSHOT` / `SUCCESS` |
| Source classification / vendor tier | `CANONICAL_MARKET_DATA` / `TIER_2_COMMERCIAL` |
| Provider qualification | `SYNTHETIC_ONLY_NOT_LIVE_QUALIFIED` (static classification; interpretation in §2) |

Freshness returned HTTP 200: `D01_QUOTES` verdict `GOOD`, cache `CURRENT`, timestamp evidence `VALID`, age approximately 504 seconds against a 900-second threshold, stale concession `false`, suppress execution `false`, eligible `true`, last refresh `SUCCESS`, and evidence available `true`.

## 4. Runner correction and verification

The two reported W06 runner defects are corrected:

1. Freshness verdict extraction now reads the correct response property.
2. Windows observation-directory names sanitize characters such as `:`; the original holding ID remains unchanged in observation data and checks.

The targeted regression contract includes W06-11 for the path behavior. The operator reports the corrected host Pester suite result as **11 passed, 0 failed, 0 skipped**. The final measurement then completed with `PASS`. The corrected runner and tests were published in the download-only `publish/w06-pr663/` handoff; this closure does not merge those PowerShell files to `main` or change resolver/roster/provider implementation.

## 5. Limitations recorded (non-blocking for W06 closure)

1. **Provider qualification classification:** the static `SYNTHETIC_ONLY_NOT_LIVE_QUALIFIED` marker is not transaction-level quote-source evidence and is not reflective of the configured/exercised Dhan integration. It remains a conservative not-live-qualified classification; this is recorded as a non-blocking metadata/configuration issue. No live-provider qualification is claimed.
2. **Calendar metadata:** calendar mode `LEGACY_ELAPSED_UNQUALIFIED` and assessment `NOT_CONFIGURED`. The reported quote/freshness execution itself passed; calendar qualification remains a limitation on calendar-aware interpretation, not a failed request or failed measurement.
3. **Roster coverage:** only the three listed operator-supplied source sets were available. Thus 65 of 66 observed identities remained unmatched. The correct no-call behavior was preserved; broader identity coverage is outside this W06 acceptance and no identifier was fabricated.
4. **Repository cleanliness:** both repositories were recorded dirty at execution time. Their recorded commits and the verified execution manifest are retained; the commit IDs alone do not describe uncommitted tree contents.
5. **Provenance boundary:** this closure accepts the operational W06 measurement as reported, but does not independently establish live exchange provenance from status codes, freshness timestamps, vendor tier, or the qualification field.

## 6. Authoritative status and rationale

**Authoritative Snapshot-to-Live W06 status: COMPLETE / ACCEPTED.** This final disposition supersedes the earlier pending/partial Snapshot-to-Live W06 status in historical records (§§16.321–16.322 of the master tracker). The W06 acceptance criteria were met by the successful measured execution, passing manifest verification, passing resolved-row comparison, preserved unresolved-row no-call boundary, corrected runner, and reported 11/11 host Pester result. The limitations in §5 are explicitly bounded and do not invalidate the W06 measurement.

This disposition closes Snapshot-to-Live W06 only. It does not automatically accept W12/W13, select valuation policy, broaden the identity roster, or change the separate IPD Dhan roadmap/provider-qualification status.

**Repository record:** IRR repository `ramkivs/iips-review-recovered`, on branch `arena/e48e8c34-iips-review-recovered`. The closure document, master-tracker entry, and runbook status update are delivered together in the repository commit reported with the final deliverables.
