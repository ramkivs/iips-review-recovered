# HANDOFF #3 → IPD — the client-side parse drops the field before IRR ever sees it

**From:** IRR (`ramkivs/iips-review-recovered`) · W20
**To:** IPD (`ramkivs/iips-production-market-data`)
**Date:** 2026-12-14
**Builds on:** PR #300 (merged, `1dea1242`) and handoff #2 (IRR PR #812)

---

## 1. I was wrong again, in the same place

Handoff #2 added a **server-side** field: `sendError` emits `vendorReturnedKeys` on the IPD daemon's
error envelope.

**But the field is destroyed on the client side — inside the same package, a few hundred lines
below.** `parseErrorPayload` (`dhan_market_data_http.js:554-580`) rebuilds the failure
**field-by-field**:

```js
function parseErrorPayload(raw, status) {
    if (typeof raw === 'object' && raw !== null && 'error' in raw) {
        const errObj = raw.error;
        if (typeof errObj === 'object' && errObj !== null) {
            const code = errObj.code;
            const message = errObj.message;
            if (typeof code === 'string' && code.trim()) {
                const vendorHttpStatus = errObj.vendorHttpStatus;   // <-- reads ONE diagnostic
                return {
                    code: code,
                    message: ...,
                    httpStatus: status,
                    ...(typeof vendorHttpStatus === 'number' && Number.isInteger(vendorHttpStatus) && vendorHttpStatus > 0
                        ? { vendorHttpStatus }
                        : {}),
                    // <-- NO branch for any other field. Anything else is DISCARDED here.
                };
            }
        }
    }
    ...
}
```

**There is no spread.** Only `code`, `message`, `httpStatus` and the one `vendorHttpStatus` survive
the round trip. `vendorReturnedKeys` — emitted by #2 — is dropped here and never reaches
`MarketDataTransportFailure`.

So handoff #2 alone changes nothing observable. The field would be on the wire for the length of one
HTTP response and discarded by IPD's own client.

**This is the third time in this sequence I have specified a field without tracing it to a reader.**
The pattern is: I verify the producing side, I do not verify the consuming side.

---

## 2. The interface that must grow

`dhan_market_data_http.d.ts:75-85` — `MarketDataTransportFailure` (the shape IRR receives):

```ts
export interface MarketDataTransportFailure {
    readonly code: string;
    readonly message: string;
    readonly httpStatus: number;
    /**
     * Numeric HTTP status the *vendor* returned, when the daemon could attribute one.
     * ... Diagnostic only: it is an integer and never carries vendor response content.
     */
    readonly vendorHttpStatus?: number;
}
```

Add one sibling, mirroring the doc-comment discipline of the one above it:

```ts
    /**
     * Numeric Dhan security ids the vendor DID return in the requested segment block, when the
     * daemon could observe them. Bounded and numeric-only; never derived from the request.
     *
     * Present only for `INSTRUMENT_NOT_IN_RESPONSE` on the quote route, and only when the vendor
     * returned at least one other key. Diagnostic only: comma-separated digits, never free text.
     */
    readonly vendorReturnedKeys?: string;
```

---

## 3. The change — one branch in `parseErrorPayload`

The identical shape to the `vendorHttpStatus` branch, and it must validate rather than trust, for
the same reason that branch does:

```js
const vendorHttpStatus = errObj.vendorHttpStatus;
// W20 diagnostic. Bounded, numeric-only. Validated the same way vendorHttpStatus is: a value that
// is not exactly digits-and-commas is discarded rather than trusted or coerced. The server bounds
// it (64 keys, 20 chars each) - this re-checks because the client must not trust a payload.
const rawKeys = errObj.vendorReturnedKeys;
const vendorReturnedKeys =
    typeof rawKeys === 'string' && /^[0-9][0-9,]*$/.test(rawKeys) && rawKeys.length <= 1400
        ? rawKeys
        : undefined;
return {
    code: code,
    message: ...,
    httpStatus: status,
    ...(typeof vendorHttpStatus === 'number' && Number.isInteger(vendorHttpStatus) && vendorHttpStatus > 0
        ? { vendorHttpStatus }
        : {}),
    ...(vendorReturnedKeys !== undefined ? { vendorReturnedKeys } : {}),
};
```

**The bounds are the server's bounds restated, not new numbers:**
64 keys × 20 chars + 63 commas = **1343**, rounded up to **1400**. If #2's bounds change, change this.

**Why client-side validation matters even though the server validated it:** this client is the
trust boundary between the daemon and the IRR process. `vendorHttpStatus` is re-checked on arrival
for exactly this reason. The same rule applies to its sibling — a client that trusts the server's
validation is a client that cannot be re-pointed at a different server.

---

## 4. The full path, now traced end to end

| # | hop | carries it? |
|---|---|---|
| 1 | `dhan_dto.ts` `selectDhanQuote` → `failure.field` | ✅ **PR #300** — merged |
| 2 | `recordFailure` / `restoreObservedState` | ❌ dropped — closed schema, deliberately |
| 3 | `sendError` → `error.vendorReturnedKeys` | ✅ **handoff #2** |
| 4 | **`parseErrorPayload` → `MarketDataTransportFailure`** | ❌ **dropped — THIS handoff** |
| 5 | `dhanMarketDataRoutes.ts` → browser envelope | ❌ must stay dropped — closed 4-field view |

**Hop 2 is intentionally closed and stays closed.** Hop 5 is intentionally closed and stays closed.
Hops 3 and 4 are the pair that must open together — #3 without #2 has nothing to read, #2 without #3
has nothing to reach.

**After this, IRR reads `failure.vendorReturnedKeys` from its own transport client, logs it to
evidence, and keeps it out of the browser view.** That last step is IRR's and IRR will do it.

---

## 5. Test

```
client.parseErrorPayload(body where error.code='INSTRUMENT_NOT_IN_RESPONSE'
                              and error.vendorReturnedKeys='1234,5678')
then failure.vendorReturnedKeys === '1234,5678'
 and failure.vendorHttpStatus unchanged
 and failure.code / failure.message unchanged

body with error.vendorReturnedKeys='12<script>'      -> field absent, failure still returned
body with error.vendorReturnedKeys=1234 (number)     -> field absent
body with no vendorReturnedKeys                      -> field absent, nothing else differs
body with vendorReturnedKeys > 1400 chars            -> field absent
```

---

## 6. Can #2 and #3 be one PR?

Yes, and they probably should be — `sendError` and `parseErrorPayload` live in the same file,
`dhan_market_data_http.js`, and a field emitted at one end and dropped at the other is worse than
either change alone because it looks like it works.

If the IPD session already opened a branch for #2, add the `parseErrorPayload` branch to it and amend
the handoff. If #2 has not started, do them together.

---

## 7. What this does not change

- **The W20 gate stays `BLOCKED / DENOMINATOR_INDETERMINATE` at 63 of 65.** No quote appears.
- **A12's D1 monetary clause stays NOT MET.** Same wall.
- **`g2:51` stays untested** on the quote path — 429 only, mapping proved qualified.

After #2+#3 land, IRR issues **one** quote request for `EQ_KMSUGAR_IN` and reads
`failure.vendorReturnedKeys`. That string is the first observation in this workstream not already
determinable from a file.

If all of this is declined, W20 closes exactly as doc 32 records it: cause proved to be a vendor
omission at eleven links, reason undetermined, evidence not retained by either system. **Complete,
not blocked.** Say no and it stands.
