# W06 — `RATE_LIMITED` recorded as `COVERAGE_UNKNOWN`, and what that hides

**Date:** 2026-12-11
**Scope:** W06 `STL-04-W06-20261211T050537Z` (65 in scope, 33 `COVERAGE_GOOD`, 32 `COVERAGE_UNKNOWN`) and W13 `STL-08-W13-20261211T051058Z` (33 valued, 32 `OBSERVATION_UNREADABLE`).
**Status:** Observation and evidence defect **recorded**. No code change is proposed here and none is made.

---

## 1. The observation

The 2026-12-11 run is the first W06 execution in this programme to return real market data:
33 of 65 in-scope holdings produced an eligible observation (`verdict GOOD`, `ageSeconds 358.4`
against `thresholdSeconds 900`, `eligibleForUse true`, `suppressExecution false`), and step 08
valued them.

The remaining 32 were all one thing:

```json
{"error":{"code":"RATE_LIMITED","message":"Dhan rate limit exceeded",
          "identityFailure":false,"connectionAttempted":true}}
```

`connectionAttempted: true` — the request reached the vendor and the vendor refused it on rate.
These are **not** missing data, and they are **not** an identity failure: `identityState` is
`RESOLVED` for all 32, `identityUnresolved: 0` in the W13 totals, and the exchange segment is a
valid `NSE_EQ`.

## 2. Why it surfaces as `COVERAGE_UNKNOWN`

Step 04 performs exactly one quote request and one freshness request per resolved identity, with
no retry, no delay and no refresh — the W-29 quote-consumption boundary, deliberately. 65
identities × 2 calls issued back to back will exhaust any per-second vendor quota; the run got
the first 33 through before the limiter engaged.

`mapIpdFailureToHttpStatus` maps `RATE_LIMITED` to **HTTP 429**. Step 04 records the per-row check
as:

```powershell
Add-StlCheck -Id ('obs-' + $rowId) -Ok ($q.Status -ge 200 -and $q.Status -lt 600 -and $f.Status -ge 200)
```

429 satisfies `200 <= status < 600`, so the check passes. The summary row carries
`category`, `calls`, `identityResolved`, `identityState`, `identityReason`, `listingId` — and
**no field for the quote error code**. With no verdict obtainable, the category is `UNKNOWN`, and
`categoryForVerdict('UNKNOWN')` returns `COVERAGE_UNKNOWN`.

The documented meaning of that category is:

> `COVERAGE_UNKNOWN` is IPD's `UNKNOWN` verdict — NO observation exists
> — `frontend/server/market-data/dhanRevisionCoverage.ts:163`

## 3. The conflation, stated precisely

Three distinct facts collapse into one published category:

| actual fact | published category | distinguishable from the summary alone? |
| --- | --- | --- |
| vendor throttled us; no observation was ever served | `COVERAGE_UNKNOWN` | no |
| the daemon holds no observation for this scrip | `COVERAGE_UNKNOWN` | no |
| the transport was not configured at all | `COVERAGE_UNKNOWN` | no — observed 2026-12-10, see §5 |
| the observation exists but is aged past twice the threshold | `COVERAGE_UNAVAILABLE` | yes |

Only by opening the per-row `quote-response.json` under `output/observations/` can a reader tell
**throttled** from **never-cached**. The aggregate report cannot, and it is the aggregate report
that a later acceptance argument would read.

## 4. What is unaffected

- The measurement is honest at the level of `OBSERVATION_UNREADABLE` in W13: no position was
  valued without an observation, nothing was fabricated, and `null-never-zero` held.
- No retry or refresh was performed. The boundary was respected; the shortfall is a supply
  property, not a boundary violation.
- `observedCoverageOfStored 47.22` is carried with `observedTotalIsPartial: true`. It is a
  labelled partial numerator, not a coverage ratio.
- `thetaM` remains `UNESTABLISHED` and the W20 gate remains `BLOCKED`. Nothing here changes that.

## 5. Precedent — the same conflation, a different cause

On 2026-12-10 the API process was started without `IIPS_MARKET_DATA_TRANSPORT_TOKEN`. Every
quote response was

```json
{"error":{"code":"NOT_CONFIGURED","connectionAttempted":false}}
```

and every row published as `COVERAGE_UNKNOWN`. The run returned **PASS** with
`FailedChecks: {}`. The difference between "we never attempted a connection" and "no observation
exists" was invisible in the summary; it was found by reading one per-row file.

Two causes, one published category, in two consecutive days. This is the same class of defect
already corrected twice in this repository — a check that confirms a request was *answered*
rather than that it *succeeded*:

- `identity-coverage-applicable` compared `$rows.Count` to `$resolvedRows.Count`, both of which
  the script itself had just built, so a thin served dataset produced `applicable = true`.
- The coverage-applicability fields were assigned after `w06-observation-summary.json` was
  written, so four counts published as `null` (`e0de25c0`).

## 6. Candidate correction (not made)

Record the quote error code on each summary row and fail the per-row check on a transport or
vendor failure rather than on an HTTP range. Concretely:

1. add `quoteStatus` and `quoteErrorCode` to each `$entry` in `04-w06-quote-freshness-measure.ps1`;
2. change the per-row check from a status-code range to "quote succeeded **or** a recorded,
   explicitly-classified absence", so `429` and `503` do not read as success;
3. keep `COVERAGE_UNKNOWN` for `UNKNOWN` verdicts only, so throttling is reported as throttling.

All three are evidence-recording changes. None alters the quote boundary, the call count, the
pass/fail policy for a genuine `UNKNOWN`, or any acceptance criterion. They require their own
change record and tests, and are deliberately out of scope for this note.

## 7. What this note does not claim

It does not claim W06 is accepted, that coverage is 33/65, that 47.22 % is a coverage ratio, that
the 32 holdings lack data in the vendor's system, or that a re-run would produce a different
split. Re-running the same script against the same vendor limit will produce the same ~33/32
split. Raising that number requires a cached observation before the run, a vendor limit change,
or a governed change to the one-call boundary — none of which is a code edit in this repository.
