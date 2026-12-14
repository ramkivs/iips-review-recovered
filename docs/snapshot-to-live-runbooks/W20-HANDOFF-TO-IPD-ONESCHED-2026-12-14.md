# HANDOFF → IPD session — record the vendor's returned security keys on `INSTRUMENT_NOT_IN_RESPONSE`

**From:** IRR (`ramkivs/iips-review-recovered`) · W20 workstream
**To:** IPD (`ramkivs/iips-production-market-data`)
**Date:** 2026-12-14
**Requested change:** one diagnostic addition. No behaviour change. No contract change.

---

## 1. Why — the question this unblocks

IRR's W20 gate needs every eligible holding to return a quote on one capture. Two of 65 never do.
**63 of 65 has been measured across 13 rounds and 845 dispatches.** The gate is
`BLOCKED / DENOMINATOR_INDETERMINATE` and cannot reach `unknownInE === 0`.

IRR has proved the request is correct at **every stage it can observe**:

| # | link | evidence |
|---|---|---|
| 1 | P7 qualified the NSE_EQ mapping | `qualification-manifest.json` → `$.registryEntries[2775]`, `[3268]` |
| 2 | the mapping is marked active | `mapping.active = True` on both |
| 3 | numeric ids | **14667** (KMSUGAR), **21362** (SALASAR) |
| 4 | provenance | `mappingProvenance: DHAN_INSTRUMENT_MASTER` |
| 5 | live registry is that array | `registryEntries.length` **4680** = `qualifiedMappingsLoaded` **4680** |
| 6 | rows exist in the vendor master | `SECURITY_ID` 14667 / 21362, `SERIES` EQ, `EXCH_ID` NSE |
| 7 | the request carries the id | `dhan_market_data_source.js:77` |
| 8 | the id is valid | `/^[1-9][0-9]*$/` passes |
| 9 | a response arrived and parsed | `INSTRUMENT_NOT_IN_RESPONSE` is only reachable after `parseDhanMarketQuoteResponse` succeeds |
| 10 | the `NSE_EQ` block was present | the message is `dhan_dto.js:141` ("no quote **for the requested instrument**"), not `:135` ("no **block** for segment") |
| 11 | the block is keyed by the vendor's own keys | `parseDhanMarketQuoteResponse` returns `raw` **unmodified** (`dhan_dto.js:126`) |

**Conclusion:** the vendor accepted a well-formed request for a listed, qualified, active NSE equity
and returned a successful response whose `data.NSE_EQ` block does not contain key `14667`.

**What IRR cannot answer: which keys the vendor DID return.** That is the only fact that would
distinguish a suspended scrip from a trade-for-trade series from a vendor-side id mismatch from a
feed-scope exclusion. All four present identically today.

**IRR has verified this fact is not retained anywhere on its side:** the parsed `dto` is discarded at
`selectDhanQuote` and never logged; the W-24 ring carries no instrument identity; `recordFailure`
stores `Object.freeze({ category, at })` with no message and no keys. So `GET /api/dhan/health`'s
`lastFailure` carries a category and a timestamp only.

---

## 2. THE DESIGN CONSTRAINT — read this before writing the change

Two facts about how the message crosses the boundary drive the whole design:

**`DhanFailure.message` reaches the browser verbatim.**
`frontend/server/market-data/dhanMarketDataRoutes.ts:683` forwards `unavailable.message` unchanged
into `DhanMarketDataErrorView.message`. So **anything put in the message is published to the UI.**

**`DhanFailure.field` does NOT reach the browser.**
The browser envelope is exactly `{ code, message, identityFailure, connectionAttempted }`
(`dhanMarketDataRoutes.ts:211-223`). `field` is **not** in it.

**Therefore `field` is the correct carrier and `message` is not.**

Putting `Object.keys(segmentBlock)` in `message` would honour the immediate diagnostic need and break
two standing rules at once:

- the declared rule on `DhanFailure.message`: *"Operator-safe message. MUST NOT contain credential
  material."* — it is the operator/browser-facing field;
- IPD's **leakage rule** (`dhan_instrument_mapping_integration.js:17-18`): *"Dhan security identifiers
  never cross this boundary outward. Resolution results exposed to non-provider callers carry
  canonical identity only."*

A list of 4,000 numeric Dhan security ids in a browser-visible message is exactly what that rule
forbids. **Do not do it.**

---

## 3. The change

**File:** `src/providers/dhan/dhan_dto.js`
**Function:** `selectDhanQuote`, the instrument-key branch only.

### Current (`dhan_dto.js:140-142`)

```js
const quote = segmentBlock[securityId];
if (!quote) {
    return dhanFailure('INSTRUMENT_NOT_IN_RESPONSE', `Dhan response contains no quote for the requested instrument in segment ${segment}`, { field: `data.${segment}.${securityId}` });
}
```

### Proposed

```js
const quote = segmentBlock[securityId];
if (!quote) {
    // W20 DIAGNOSTIC. The vendor omitted a key we asked for. WHICH keys it returned is the only
    // fact that distinguishes a suspended scrip from a series/feed-scope exclusion from a
    // vendor-side id mismatch - and it is not recoverable downstream.
    //
    // This goes in `field`, NOT `message`. `message` is forwarded verbatim to the browser by IRR
    // (dhanMarketDataRoutes.ts:683), and IPD's leakage rule forbids Dhan security identifiers
    // crossing the boundary outward. `field` is not in the browser envelope.
    //
    // Bounded and derived-only: never echoed from the request, capped in count and length, and
    // numeric-only, so a malformed or hostile payload cannot inflate or poison it.
    const returnedKeys = Object.keys(segmentBlock)
        .filter((k) => /^[0-9]+$/.test(k))   // Dhan security ids are numeric; drop anything else
        .slice(0, 64)                        // bounded
        .map((k) => k.slice(0, 20))          // bounded per key
        .join(',');
    return dhanFailure(
        'INSTRUMENT_NOT_IN_RESPONSE',
        `Dhan response contains no quote for the requested instrument in segment ${segment}`,
        { field: `data.${segment}.${securityId} returnedKeys=${returnedKeys}` },
    );
}
```

### Why this is lower risk than it looks

- **No new failure code.** `INSTRUMENT_NOT_IN_RESPONSE` is unchanged, so IRR's
  `IDENTITY_FAILURE_CODES` membership and every downstream branch is unaffected.
- **`message` is byte-identical.** Any consumer asserting on the message text sees no change.
- **`field` is already optional and already free-form** (`DhanFailure.field?: string`), and IRR does
  not read it. Nothing parses it today.
- **The branch at `:135`** ("no block for segment") needs **no change** — that case already proves
  the whole segment was absent, so there are no keys to report.
- **No production behaviour changes.** Same code, same status, same result. One field gains a suffix.

### Suggested test (IPD side)

```
given data.NSE_EQ = { '1234': {...} } and a request for '14667'
then failure.code === 'INSTRUMENT_NOT_IN_RESPONSE'
 and failure.message === <unchanged exact string>
 and failure.field endsWith 'returnedKeys=1234'
 and failure.field does not contain '14667'   // we did not get it, so it must not be listed
```

---

## 4. What IRR will do with it

**Nothing automatically.** IRR drops `field` today. The consumer is one step: after IPD ships this,
the W20 probe reads the `field` string from a single quote request for `g2:36` and reports the
returned keys.

That is **one request**, and it is the first probe in this workstream whose answer is not already
knowable from files.

---

## 5. What this does NOT settle

- **It does not make the gate pass.** `unknownInE === 0` stays unreachable while the vendor omits the
  key. The disposition `BLOCKED / DENOMINATOR_INDETERMINATE` at 63/65 is unchanged either way.
- **It does not decide the cause.** It surfaces the evidence; naming suspension vs series vs scope
  remains a reading of that evidence, and IRR will report it without choosing among them.
- **`g2:51` (SALASAR, `21362`) is still untested on the quote path** — three assessments returned 429
  only, which carries no information about the instrument. Its mapping is proved qualified, so one
  request would make it a real second data point.

---

## 6. If the change is declined

State that plainly and W20 closes as it stands. The record already says the cause is a vendor-side
omission proved at eleven links, with the *reason* undetermined and the evidence to determine it not
retained anywhere in either system. **That is a complete and honest outcome** — it is not a gap that
blocked the workstream, because the gate is closed regardless.

There is no approval to seek for any of this. One operator, one local non-production application.
If the line is worth having, add it; if not, say no and the record stands as written.

---

## 7. Files referenced (all paths in the IPD repository unless noted)

| path | why |
|---|---|
| `src/providers/dhan/dhan_dto.js:140-142` | **the change** |
| `src/providers/dhan/dhan_failures.d.ts:30-38` | `DhanFailure` shape — `field?: string` |
| `src/providers/dhan/dhan_instrument_mapping_integration.js:17-18` | the leakage rule that forbids `message` |
| `src/providers/dhan/dhan_market_data_source.js:52,69,76,77,84` | the resolve → request → select chain |
| `src/providers/dhan/dhan_market_data_service.js:717,1889` | registry injection; `qualifiedMappingsLoaded` |
| `frontend/server/market-data/dhanMarketDataRoutes.ts:211-223,683` | *(IRR)* envelope proves `field` does not cross, `message` does |
