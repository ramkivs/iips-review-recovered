# HANDOFF #2 → IPD — surface the returned keys where IRR can actually read them

**From:** IRR (`ramkivs/iips-review-recovered`) · W20
**To:** IPD (`ramkivs/iips-production-market-data`)
**Date:** 2026-12-14
**Precedes from:** PR #300 (bounded `field` diagnostic — merged or pending)
**Supersedes:** handoff #1 §4 option 1 ("ring it"), which is **impossible** — see §2.

---

## 1. The problem with PR #300 on its own

PR #300 is correct and safe. It puts the vendor's returned keys in `failure.field`.

**But nothing retains `failure.field`.** I audited every retention point:

| # | retention point | `field` |
|---|---|---|
| 1 | `recordFailure` → `Object.freeze({ category, at })` | dropped |
| 2 | `restoreObservedState` → `Object.freeze({ category, at })` | dropped |
| 3 | IPD `sendError` → `{ code, message, vendorHttpStatus? }` | dropped |
| 4 | IRR error envelope → `{ code, message, identityFailure, connectionAttempted }` | never present |
| 5 | W-24 ring event → exactly 12 fields | dropped |

**With #300 alone, the fact exists for the lifetime of one request and is then gone.** No probe can
read it, because it is not retained — not because a probe is missing.

---

## 2. Two designs that do NOT work — both were mine

**Ring it — impossible.** `DhanDiagnosticEvent` is *"exactly 12 fields, closed enums … no index
signature, no passthrough"* (`dhan_diagnostic_ring.d.ts:44-58`). `failureCategory` is a **closed
13-value enumeration** (`:31-35`), and *"Unknown maps to INTERNAL_ERROR; never free-text."* A suffix
would be rejected by `validateDhanDiagnosticEvent`.

**Keep it in `lastFailure` — closed too.** The diagnostics validator rebuilds it as
`{ category: lf.category, at: lf.at }` (`dhan_market_data_service.js:320`). Anything else is dropped
before the payload is formed.

Both channels are deliberately closed. That is not an obstacle to route around — **it is the design
working.** The right answer is a third field that the contract already permits, not a hole punched in
two closed ones.

---

## 3. THE CHANGE — follow the `vendorHttpStatus` precedent

IPD already solves exactly this problem. `dhan_market_data_http.js:502-507`:

```js
const status = result.failure.code === 'RATE_LIMITED' ? 429 : 502;
// The daemon's status stays exactly as it was; the vendor's numeric status rides alongside it
// as a separate, clearly named diagnostic, and only for vendor-response failures.
const vendorHttpStatus = VENDOR_STATUS_BEARING_CODES.has(result.failure.code)
    ? result.failure.httpStatus
    : undefined;
sendError(res, status, result.failure.code, result.failure.message, vendorHttpStatus);
```

And `sendError` (`:110-121`) already emits it conditionally:

```js
function sendError(res, status, code, message, vendorHttpStatus) {
    sendJson(res, status, {
        error: {
            code, message,
            ...(vendorHttpStatus !== undefined && Number.isInteger(vendorHttpStatus) && vendorHttpStatus > 0
                ? { vendorHttpStatus }
                : {}),
        },
    });
}
```

**`INSTRUMENT_NOT_IN_RESPONSE` is already a member of `VENDOR_STATUS_BEARING_CODES`** (`:76`). The
gate is already open for exactly this code.

So add **one** sibling field on **one** route branch, gated on the **same** code set, carrying the
bounded string PR #300 already computes into `field`.

### 3.1 `sendError` — accept and emit one more optional diagnostic

```js
function sendError(res, status, code, message, vendorHttpStatus, vendorReturnedKeys) {
    sendJson(res, status, {
        error: {
            code,
            message,
            ...(vendorHttpStatus !== undefined && Number.isInteger(vendorHttpStatus) && vendorHttpStatus > 0
                ? { vendorHttpStatus }
                : {}),
            // W20 diagnostic. Bounded, numeric-only, never derived from the request. Emitted on the
            // same vendor-response failures that already carry vendorHttpStatus, because it is the
            // same class of fact: something the vendor's own response told us, surfaced alongside
            // the daemon's status rather than replacing it.
            ...(typeof vendorReturnedKeys === 'string' && vendorReturnedKeys.length > 0
                ? { vendorReturnedKeys }
                : {}),
        },
    });
}
```

### 3.2 the quote branch — pass it through, gated on the same set

```js
const vendorHttpStatus = VENDOR_STATUS_BEARING_CODES.has(result.failure.code)
    ? result.failure.httpStatus
    : undefined;
// Only INSTRUMENT_NOT_IN_RESPONSE carries a key list, and only because PR #300 appends it to
// failure.field. Extract rather than re-derive: there is one source for this value.
const vendorReturnedKeys =
    result.failure.code === 'INSTRUMENT_NOT_IN_RESPONSE' &&
    typeof result.failure.field === 'string'
        ? (result.failure.field.match(/returnedKeys=([0-9,]*)$/) || [])[1]
        : undefined;
sendError(res, status, result.failure.code, result.failure.message, vendorHttpStatus, vendorReturnedKeys);
```

**Why extract from `field` rather than re-derive:** PR #300 already computed it, bounded it, and
tested it. A second implementation would be a second thing to get wrong, and the two could drift.
One source, one bound, one test.

**Why the regex is anchored `$` and character-classed:** it can only ever yield digits and commas.
A malformed `field` yields `undefined` and the field is omitted — it cannot be poisoned into the
envelope.

### 3.3 What this costs

- **one optional parameter** on an existing internal function
- **one conditional spread** in the envelope
- **no change** to `code`, `message`, `status`, `identityFailure`, or `connectionAttempted`
- **no new failure code**, no enum widened, no closed schema touched

---

## 4. Does this break the leakage rule?

**It does not, and the reason is the same one that makes `vendorHttpStatus` acceptable.**

The leakage rule (`dhan_instrument_mapping_integration.js:17-18`) governs what is handed to
**non-provider callers** — *"Resolution results exposed to non-provider callers carry canonical
identity only."*

The IPD HTTP boundary is the **provider-side daemon**, authenticated and loopback-bound, reached only
by IRR's server-side transport with the transport bearer. It is not the browser. It already carries
`vendorHttpStatus` on the same channel for the same reason.

**IRR must then keep it out of the browser.** That is IRR's half and IRR will do it:
`DhanMarketDataErrorView` (`dhanMarketDataRoutes.ts:211-223`) is a closed four-field projection and
this field will **not** be added to it. IRR will read `vendorReturnedKeys` from IPD's response and
log it to an evidence file, exactly as it reads `rawBody` today.

**State that split explicitly in the PR:** IPD surfaces it on the authenticated daemon boundary; IRR
does not forward it to the UI. If IPD's reviewers prefer, the field can be named
`vendorReturnedSecurityKeys` — longer, unambiguous, and harder to mistake for a client-facing field.

---

## 5. Test

```
given data.NSE_EQ = { '1234': {...} } and a request for '14667'
  POST /v1/quotes
then status 502
 and error.code === 'INSTRUMENT_NOT_IN_RESPONSE'
 and error.message === <unchanged exact string>
 and error.vendorReturnedKeys === '1234'
 and error.vendorHttpStatus is unchanged from today
 and '14667' does not appear in error.vendorReturnedKeys
```

Plus: a non-`INSTRUMENT_NOT_IN_RESPONSE` failure produces **no** `vendorReturnedKeys` key at all.

---

## 6. Then IRR does this — one request, the only one left

Once this ships:

1. `POST /api/dhan/quotes` for `EQ_KMSUGAR_IN` / `ISIN:INE157H01023:EQ` / `NSE_EQ` — **one request**.
2. Read `error.vendorReturnedKeys`.
3. Record it verbatim to `G:\IIPS-Evidence\W12\W20-CHECKS\`.

That single string answers the question eleven links of evidence could not: **what the vendor
returned instead.** It will not by itself name the cause — a present-but-differently-keyed id, a short
block suggesting a series exclusion, or an empty block, each still need reading. But it is the first
observation in this workstream that is not already knowable from a file.

---

## 7. What this does not change

- **The gate stays `BLOCKED / DENOMINATOR_INDETERMINATE` at 63 of 65.** Nothing here makes a quote
  appear.
- **A12's D1 monetary clause stays NOT MET.** Same wall.
- **`g2:51` stays untested** on the quote path (429 only; its mapping is proved qualified).

If IPD declines both PR #300 and this follow-on, W20 closes exactly as doc 32 records it: cause proved
to be a vendor omission at eleven links, reason undetermined, and the evidence to determine it not
retained by either system. **That is a complete outcome, not a blocked one.** Say no and it stands.

---

## 8. Files

**IPD:**
| path | change |
|---|---|
| `src/providers/dhan/dhan_market_data_http.js:110-121` | `sendError` gains one optional arg + conditional spread |
| `src/providers/dhan/dhan_market_data_http.js:502-507` | extract `vendorReturnedKeys` from `failure.field`, pass through |
| `src/providers/dhan/dhan_dto.ts` | PR #300 — unchanged, this builds on it |

**IRR (follow-up, not part of this PR):**
| path | change |
|---|---|
| `frontend/server/market-data/dhanMarketDataRoutes.ts:211-223` | **do not** add the field to `DhanMarketDataErrorView` |
| new probe | read `vendorReturnedKeys` from the IPD response, write to evidence |
