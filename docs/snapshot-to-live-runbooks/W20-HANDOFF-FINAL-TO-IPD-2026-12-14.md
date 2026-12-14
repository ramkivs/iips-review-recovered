# HANDOFF → IPD — one PR: carry the returned-keys diagnostic from `sendError` to the client failure

**From:** IRR (`ramkivs/iips-review-recovered`) · W20
**To:** IPD (`ramkivs/iips-production-market-data`)
**Date:** 2026-12-14
**Base:** IPD `main` @ `1dea1242` (PR #300 merged)
**Consolidates:** handoff #2 and handoff #3 — **one PR, two edits, same file**

---

## 1. What is needed and why, in one paragraph

PR #300 (merged) put the vendor's returned security keys into `failure.field` when the vendor omits
a requested instrument. **Nothing can read it.** The field dies at `sendError` on the daemon side and
again at `parseErrorPayload` on the client side. Two edits in `dhan_market_data_http.ts` carry it across
both, on the existing `vendorHttpStatus` pattern, so IRR can read it from its own transport client.

---

## 2. The path, and exactly which two hops are missing

| # | hop | state |
|---|---|---|
| 1 | `selectDhanQuote` → `failure.field` | ✅ **PR #300, merged** |
| 2 | `recordFailure` / `restoreObservedState` | ❌ closed schema — **leave closed** |
| 3 | `sendError` → `error.vendorReturnedKeys` | ⬜ **EDIT 1** |
| 4 | `parseErrorPayload` → `MarketDataTransportFailure` | ⬜ **EDIT 2** |
| 5 | IRR `dhanMarketDataRoutes` → browser | ❌ closed 4-field view — **IRR keeps it closed** |

Hops 3 and 4 **must ship together**. A field emitted at one end and dropped at the other is worse than
neither: it looks like it works.

**All edits are in `src/providers/dhan/dhan_market_data_http.ts`.**

---

## 3. EDIT 1 — the interface (line 115-135)

`MarketDataTransportFailure` currently ends with `readonly vendorHttpStatus?: number;` (line 134).
Add one sibling, following the same doc-comment discipline:

```ts
  /**
   * Numeric Dhan security ids the vendor DID return in the requested segment block, when the
   * daemon could observe them. Comma-separated digits only; never derived from the request.
   *
   * Present only for `INSTRUMENT_NOT_IN_RESPONSE` on the quote route, and only when the vendor
   * returned at least one other key. Diagnostic only: it carries no vendor quote content and no
   * credential material.
   */
  readonly vendorReturnedKeys?: string;
```

---

## 4. EDIT 2 — `sendError` (line 297-315)

Current signature: `function sendError(res, status, code, message, vendorHttpStatus?)`.
Add a sixth optional argument and one conditional spread into the envelope:

```ts
function sendError(
  res: ServerResponse,
  status: number,
  code: string,
  message: string,
  vendorHttpStatus?: number,
  vendorReturnedKeys?: string
): void {
  sendJson(res, status, {
    error: {
      code,
      message,
      ...(vendorHttpStatus !== undefined && Number.isInteger(vendorHttpStatus) && vendorHttpStatus > 0
        ? { vendorHttpStatus }
        : {}),
      // W20 diagnostic: the vendor-returned keys computed by selectDhanQuote (PR #300) ride on the
      // envelope. Validated like vendorHttpStatus: digits-and-commas only, or dropped.
      ...(typeof vendorReturnedKeys === 'string' &&
        /^[0-9][0-9,]*$/.test(vendorReturnedKeys) &&
        vendorReturnedKeys.length <= 1400
        ? { vendorReturnedKeys }
        : {}),
    },
  });
}
```

---

## 5. EDIT 3 — the quote branch (line 755-761)

Current:

```ts
const vendorHttpStatus = VENDOR_STATUS_BEARING_CODES.has(result.failure.code)
  ? result.failure.httpStatus
  : undefined;
sendError(res, status, result.failure.code, result.failure.message, vendorHttpStatus);
```

Add the extraction beside it. **`INSTRUMENT_NOT_IN_RESPONSE` is already in
`VENDOR_STATUS_BEARING_CODES` (line 248)**, and the value is extracted from `failure.field`, which
PR #300 already fills and bounds:

```ts
const vendorHttpStatus = VENDOR_STATUS_BEARING_CODES.has(result.failure.code)
  ? result.failure.httpStatus
  : undefined;
// W20: PR #300 appends `returnedKeys=<digits,commas>` to failure.field. Extract it; do not
// re-derive. One source, one bound, one test.
const vendorReturnedKeys =
  result.failure.code === 'INSTRUMENT_NOT_IN_RESPONSE' &&
  typeof result.failure.field === 'string'
    ? (result.failure.field.match(/returnedKeys=([0-9,]*)$/) || [])[1]
    : undefined;
sendError(res, status, result.failure.code, result.failure.message, vendorHttpStatus, vendorReturnedKeys);
```

---

## 6. EDIT 4 — `parseErrorPayload` (line 812-835)

Current: rebuilds the failure field-by-field; reads `vendorHttpStatus` (line 819) and **discards every
other field**. Add the sibling branch:

```ts
const vendorHttpStatus = (errObj as { vendorHttpStatus?: unknown }).vendorHttpStatus;
// W20: re-validate on arrival. The server bounds this; the client must not trust a payload, for
// the same reason vendorHttpStatus is re-checked here.
const rawKeys = (errObj as { vendorReturnedKeys?: unknown }).vendorReturnedKeys;
const vendorReturnedKeys =
  typeof rawKeys === 'string' && /^[0-9][0-9,]*$/.test(rawKeys) && rawKeys.length <= 1400
    ? rawKeys
    : undefined;
return {
  code: code as MarketDataTransportFailureCode,
  message: typeof message === 'string' && message.trim() ? message : 'transport request failed closed',
  httpStatus: status,
  ...(typeof vendorHttpStatus === 'number' && Number.isInteger(vendorHttpStatus) && vendorHttpStatus > 0
    ? { vendorHttpStatus }
    : {}),
  ...(vendorReturnedKeys !== undefined ? { vendorReturnedKeys } : {}),
};
```

---

## 7. The bound, and why 1400

PR #300 bounds the list to **64 keys × 20 chars, joined by 63 commas = 1343**. The transport layer
restates it as **1400** (rounded up). If #300's bounds change, change these two numbers. Verified:
`'1234,5678'` accepted, `'12<script>'` rejected, `''` rejected, 1400 accepted, 1401 rejected.

---

## 8. Leakage — why this is acceptable

The IPD HTTP boundary is the **authenticated, loopback-bound provider daemon**, not the browser. It
already carries `vendorHttpStatus` on the same channel for the same reason (a fact the vendor's own
response produced, surfaced beside the daemon's status). The leakage rule
(`dhan_instrument_mapping_integration.js:17-18`) governs what reaches **non-provider callers**;
IRR is the provider-side consumer.

**IRR's half, stated so the split is explicit:** `DhanMarketDataErrorView`
(`dhanMarketDataRoutes.ts:211-223`) is a closed four-field projection and this field will **not** be
added to it. IRR reads `vendorReturnedKeys` from its transport client and writes it to an evidence
file, exactly as it keeps `rawBody` internal today.

---

## 9. Tests

```
parseErrorPayload({ error: { code: 'INSTRUMENT_NOT_IN_RESPONSE',
                             vendorReturnedKeys: '1234,5678' } }, 502)
  → failure.vendorReturnedKeys === '1234,5678'
  → failure.code / failure.message / failure.vendorHttpStatus unchanged

parseErrorPayload({ error: { code: 'INSTRUMENT_NOT_IN_RESPONSE',
                             vendorReturnedKeys: '12<script>' } }, 502)
  → no vendorReturnedKeys property; failure still returned

parseErrorPayload({ error: { code: 'RATE_LIMITED', vendorReturnedKeys: '1234' } }, 429)
  → vendorReturnedKeys absent (only quote-route INSTRUMENT_NOT_IN_RESPONSE produces it)

sendError with vendorReturnedKeys omitted → envelope has no vendorReturnedKeys key
```

---

## 10. After this merges — IRR's side

1. **Bump the IRR IPD pin.** `frontend/package.json:38`
   `"iips-production-market-data": "github:ramkivs/iips-production-market-data#<new sha>"`
   (currently pinned at `cb71d5b5…`, which is **two commits behind** `1dea1242` — even PR #300 is not
   in IRR's installed copy yet).
2. **One quote request** for `EQ_KMSUGAR_IN` / `ISIN:INE157H01023:EQ` / `NSE_EQ`, read
   `failure.vendorReturnedKeys`, write to `G:\IIPS-Evidence\W12\W20-CHECKS\`.

That string is the first observation in this workstream that is not already knowable from a file.

---

## 11. What this does NOT change

- **The W20 gate stays `BLOCKED / DENOMINATOR_INDETERMINATE` at 63 of 65.** No quote appears.
- **A12's D1 monetary clause stays NOT MET.** Same wall.
- **`g2:51` stays untested** on the quote path (429 only; mapping proved qualified).
- **It does not name the cause** — it surfaces the evidence to name it.

If this is declined, W20 closes as doc 32 records it: cause proved to be a vendor omission at
eleven links, reason undetermined, evidence not retained by either system. **Complete, not blocked.**
No approval is needed; say no and it stands.

---

## 12. File map (all in `iips-production-market-data`)

| path | line | edit |
|---|---|---|
| `src/providers/dhan/dhan_market_data_http.ts` | 115-135 | interface field |
| `src/providers/dhan/dhan_market_data_http.ts` | 297-315 | `sendError` param + spread |
| `src/providers/dhan/dhan_market_data_http.ts` | 755-761 | extract from `failure.field`, pass through |
| `src/providers/dhan/dhan_market_data_http.ts` | 812-835 | `parseErrorPayload` accept |
| `src/providers/dhan/dhan_dto.ts` | 210-218 | **already merged in #300 — no change** |
| *(IRR)* `frontend/package.json` | 38 | pin bump after merge |
