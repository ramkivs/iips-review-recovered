# PROMPT → IPD — carry the returned-keys diagnostic from `selectDhanQuote` to the client failure

**Repo:** `ramkivs/iips-production-market-data`
**Base:** `main` @ `e8db23ef` (PR #300 merged at `1dea1242`)
**Goal:** one PR. Implement it, commit, push, open PR, and **merge** it.

> Copy from the line below into the IPD session.

---

## TASK

The W20 diagnostic added in PR #300 is computed and then discarded. Make it travel to the HTTP
client. It currently dies at **five** places inside this repo (rows C–G); all five need changing.
Rows A and B already carry it; rows H and I are closed and stay closed.

### Where the value is produced (already merged — do not change)

`src/providers/dhan/dhan_dto.ts:210-218` — `selectDhanQuote` puts
`field: \`data.${segment}.${securityId} returnedKeys=<digits,commas>\`` on the
`INSTRUMENT_NOT_IN_RESPONSE` failure. Bounded: 64 keys × 20 chars, numeric only.

### Where it dies, in order

| # | file:line | what happens |
|---|---|---|
| A | `src/providers/dhan/dhan_market_data_source.ts:151-158` | **survives** — `throw this.fail(selected.failure)` keeps `.failure.field` on `DhanProviderError` |
| B | `src/providers/dhan/dhan_market_data_service.ts:1146-1147` | **survives** — `catch` reads `err.failure` verbatim |
| C | **`src/providers/dhan/dhan_operational_controls.ts:416-426` and `:500-507`** | **DROPPED** — `RefreshOutcome` has no `field` slot; the literal at `:500-507` rebuilds `{status, scope, code, priorPreserved, message?, httpStatus?}` |
| D | **`src/providers/dhan/dhan_market_data_service.ts:1601-1608`** | **DROPPED AGAIN** — rebuilds `{code, message, httpStatus?}` from `outcome`; `outcome` has no `field` |
| E | **`src/providers/dhan/dhan_market_data_http.ts:757-760`** | **DROPPED** — `sendError(res, status, code, message, vendorHttpStatus)` has no parameter for it |
| F | **`src/providers/dhan/dhan_market_data_http.ts:297-315` and `ErrorBody` `:217-238`** | **DROPPED** — the envelope emits only `{code, message, vendorHttpStatus?}` |
| G | **`src/providers/dhan/dhan_market_data_http.ts:810-828` (`parseErrorPayload`)** | **DROPPED on the client side** — rebuilds field-by-field; the `MarketDataTransportFailure` interface at `:115-135` has no slot |
| H | `src/providers/dhan/dhan_provider_state_recorder.ts:89-92` `DhanRecordedFailure` | **STAYS CLOSED** — `{category, at}` only, by design. Do not touch |
| I | `src/providers/dhan/dhan_diagnostic_ring.ts` `DhanDiagnosticEvent` | **STAYS CLOSED** — exactly 12 fields, closed enums. Do not touch |

**C, D, E, F, G are the changes. A/B already work; H/I must stay closed.**

---

## THE CHANGES — exact edits

### 1. `dhan_operational_controls.ts` — give `RefreshOutcome` a `field` slot and carry it

**Type at `:416-426`:** add one optional member:

```ts
export type RefreshOutcome =
  | { status: 'SUCCESS'; scope: DhanSecurityScope; cacheState: 'CURRENT' | 'STALE' }
  | { status: 'SKIPPED_FRESH'; scope: DhanSecurityScope; cacheState: 'CURRENT' }
  | {
      status: 'FAILURE';
      scope: DhanSecurityScope;
      code: DhanFailureCode;
      priorPreserved: boolean;
      message?: string;
      httpStatus?: number;
      /**
       * W20 diagnostic: the provider's bounded field path, when the failure carried one.
       * Only ever set from `DhanFailure.field`; never constructed from request input.
       */
      field?: string;
    };
```

**Literal at `:500-507`:** pass it through, only when present (match the `httpStatus` pattern):

```ts
return {
  status: 'FAILURE',
  scope,
  code: result.failure.code,
  priorPreserved: cached.state !== 'MISS',
  message: result.failure.message,
  ...(result.failure.httpStatus !== undefined ? { httpStatus: result.failure.httpStatus } : {}),
  ...(typeof result.failure.field === 'string' ? { field: result.failure.field } : {}),
} as RefreshOutcome;
```

**Check:** the retry helper `withBoundedRetry` (`:393-412`) returns the original `DhanResult`, so
`result.failure.field` reaches `:500` intact. **`INSTRUMENT_NOT_IN_RESPONSE` is NOT in
`TRANSIENT_CODES` (`:376-378`)**, so no retry loop reconstructs it. No change needed there.

### 2. `dhan_market_data_service.ts:1601-1608` — stop rebuilding without it

```ts
return {
  ok: false,
  failure: {
    code: outcome.code,
    message: outcome.message ?? 'quote refresh failed',
    ...(outcome.httpStatus !== undefined ? { httpStatus: outcome.httpStatus } : {}),
    ...(typeof outcome.field === 'string' ? { field: outcome.field } : {}),
  },
};
```

`DhanFailure` (`dhan_failures.ts:44-52`) already declares `field?: string`. No type change.

### 3. `dhan_market_data_http.ts  ErrorBody (:217-238)` — add the envelope field

Extend the `error` object with the sibling of `vendorHttpStatus`:

```ts
    /**
     * Numeric Dhan security ids the vendor DID return in the requested segment block, when the
     * daemon could observe them. Comma-separated digits only; never derived from the request.
     *
     * Present only for `INSTRUMENT_NOT_IN_RESPONSE` on the quote route, and only when the vendor
     * returned at least one other key. Diagnostic only: it carries no vendor quote content and no
     * credential material.
     */
    vendorReturnedKeys?: string;
```

### 4. `dhan_market_data_http.ts  sendError (:297-315)` — sixth optional argument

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
      // Only a finite integer is ever emitted; anything else is dropped rather than coerced, so a
      // malformed provider value cannot become a diagnostic the operator would trust.
      ...(vendorHttpStatus !== undefined && Number.isInteger(vendorHttpStatus) && vendorHttpStatus > 0
        ? { vendorHttpStatus }
        : {}),
      // W20 diagnostic: digits and commas only, bounded, or dropped rather than trusted.
      ...(typeof vendorReturnedKeys === 'string' &&
      /^[0-9][0-9,]*$/.test(vendorReturnedKeys) &&
      vendorReturnedKeys.length <= 1400
        ? { vendorReturnedKeys }
        : {}),
    },
  } satisfies ErrorBody);
}
```

### 5. `dhan_market_data_http.ts  quote branch (:754-760)` — extract from `failure.field`

The value is **extracted**, not re-derived, so there is one source and one bound:

```ts
const status = result.failure.code === 'RATE_LIMITED' ? 429 : 502;
// The daemon's status stays exactly as it was; the vendor's numeric status rides alongside it
// as a separate, clearly named diagnostic, and only for vendor-response failures.
const vendorHttpStatus = VENDOR_STATUS_BEARING_CODES.has(result.failure.code)
  ? result.failure.httpStatus
  : undefined;
// W20: PR #300 appends `returnedKeys=<digits,commas>` to failure.field. Extract it there; do not
// re-derive. `INSTRUMENT_NOT_IN_RESPONSE` is already in VENDOR_STATUS_BEARING_CODES (:248).
const vendorReturnedKeys =
  result.failure.code === 'INSTRUMENT_NOT_IN_RESPONSE' && typeof result.failure.field === 'string'
    ? (result.failure.field.match(/returnedKeys=([0-9,]*)$/) || [])[1]
    : undefined;
sendError(res, status, result.failure.code, result.failure.message, vendorHttpStatus, vendorReturnedKeys);
```

Verified: `'… returnedKeys=1234,5678'` → `'1234,5678'`; `'… returnedKeys='` → `''`; no match → `undefined`.

### 6. `dhan_market_data_http.ts  MarketDataTransportFailure (:115-135)` — interface field

Add the sibling of `vendorHttpStatus` (`:134`), with the same doc-comment discipline:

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

### 7. `dhan_market_data_http.ts  parseErrorPayload (:810-828)` — accept it on the client side

`parseErrorPayload` rebuilds the failure **field-by-field — there is no spread.** Add the branch
beside `vendorHttpStatus` and re-validate on arrival, for the same reason that one is re-validated:

```ts
        // A vendor status is accepted only as a positive integer; a string, a float or a body-shaped
        // object is discarded rather than trusted or coerced.
        const vendorHttpStatus = (errObj as { vendorHttpStatus?: unknown }).vendorHttpStatus;
        // W20: re-validate on arrival. The server bounds this; the client does not trust a payload.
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

**The bound is the server's bound restated:** PR #300 caps 64 keys × 20 chars + 63 commas = **1343**,
rounded to **1400**. If PR #300's bounds change, change these numbers.

---

## TESTS — add these

1. `parseErrorPayload({ error: { code: 'INSTRUMENT_NOT_IN_RESPONSE', vendorReturnedKeys: '1234,5678' } }, 502)`
   → `failure.vendorReturnedKeys === '1234,5678'`, `code`/`message`/`vendorHttpStatus` unchanged.
2. `vendorReturnedKeys: '12<script>'` → property absent, failure still returned.
3. `vendorReturnedKeys: 1234` (number) → property absent.
4. `vendorReturnedKeys` longer than 1400 → property absent.
5. `sendError` with no `vendorReturnedKeys` → envelope has no such key.
6. The quote branch with `failure.field` `'data.NSE_EQ.ISIN:INE157H01023:EQ returnedKeys=1234,5678'`
   → `sendError` emits `vendorReturnedKeys: '1234,5678'`.
7. A `RefreshOutcome` round-trip: `fetchQuote` failure carrying `field` → `outcome.field` equals it,
   and the service's returned `failure.field` equals it.

Existing test conventions: `tests/dhan_d3a_normalization_regression.test.ts` (PR #300's tests are
there), `tests/dhan_p5_service_transport.test.ts`, `tests/dhan_p4_operational_controls.test.ts`.
Run `npm test` (and `npm run test:direct` if that is the suite's shape).

---

## WHAT NOT TO DO

- **Do not touch `DhanRecordedFailure` (`dhan_provider_state_recorder.ts:89-92`)** — `{category, at}` is
  closed by design.
- **Do not touch `DhanDiagnosticEvent` / the W-24 ring** — exactly 12 fields, closed enums. A key
  string cannot ride on it.
- **Do not remove `field` from `failure`** — tests for PR #300 depend on it.
- **Do not add the vendor bytes to `message`** — the message is browser-visible; the field is not.
- **Do not bump or rename anything outside this change.**

---

## WHY THIS IS SAFE — leakage

The IPD HTTP boundary is the **authenticated, loopback-bound provider daemon**, not the browser. It
already carries `vendorHttpStatus` on the same channel for the same reason. `vendorReturnedKeys` is
digits-and-commas only — no vendor quote content, no credential material. IRR's own browser view
(`DhanMarketDataErrorView`) is a closed four-field projection and **will not** forward this.

---

## WHAT THIS DOES NOT CHANGE

- The W20 gate stays `BLOCKED / DENOMINATOR_INDETERMINATE` at **63/65**. No quote appears.
- `g2:51` stays untested on the quote path.
- The diagnostic **does not name the cause** — it surfaces the evidence to name it.

---

## WHEN DONE

- One PR against `main`, reviewed, **merged**. Report the merge commit SHA.
- IRR will then bump its IPD pin to that SHA (`frontend/package.json:38`) and run **one** quote
  request to read `vendorReturnedKeys` back.
- If you decline, say so plainly — IRR will record W20 as closed (doc 32) and spend nothing.
