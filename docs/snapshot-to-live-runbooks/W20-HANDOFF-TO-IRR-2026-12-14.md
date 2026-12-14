# HANDOFF → IRR — what IRR must do to read the returned-keys diagnostic

**From:** IRR (`ramkivs/iips-review-recovered`) · W20
**To:** IRR (`ramkivs/iips-review-recovered`)
**Date:** 2026-12-14
**Depends on:** IPD PR #300 (merged) and IPD PR #814 (open — the consolidated handoff)
**Status:** nothing to build until IPD #814 merges. This document is the IRR half, pre-verified.

---

## 1. The dependencies, by PR

| repo | PR | state | what it gives IRR |
|---|---|---|---|
| IPD | **#300** | **MERGED** `1dea1242` | `selectDhanQuote` appends `returnedKeys=<digits>` to `failure.field` (`dhan_dto.ts:210-218`) |
| IPD | **#814** (handoffs #2 + #3) | **open / not started** | `sendError` emits `error.vendorReturnedKeys`; `parseErrorPayload` accepts it onto `MarketDataTransportFailure` |
| IRR | *this handoff* | not started | the pin bump, the drop-point decision, and the one probe |

**IRR currently pins IPD at `cb71d5b5…`** — **two commits behind `1dea1242`**. Even PR #300 is not in
IRR's installed copy. The pin bump is step 1 and is not optional.

---

## 2. Two IRR-side facts, verified in this tree

### 2.1 The value cannot be stored inside IRR's existing types

Every container is closed or browser-bound:

| container | file:lines | why it cannot hold the value |
|---|---|---|
| `QuoteConsumptionEntry` | `quoteConsumptionBoundary.ts:223-278` | **`toBrowserQuote` spreads `...fields`** (`companyPriceContext.ts:254`) and `toBrowserQuoteEntry` does the same (`watchlists-quotes.ts:248`) — a new field would be **forwarded to the browser** |
| `DhanMarketDataErrorView` | `dhanMarketDataRoutes.ts:211-223` | closed four-field error view; stays closed |
| W-24 ring event | `dhanTrace.ts:141-167` → `DhanDiagnosticEvent` | fixed 12-field closed schema, no passthrough; a digit string cannot ride on it |

**Consequence: a new field on `QuoteConsumptionEntry` is a leakage defect, and the ring rejects it.
There is no in-process sink in IRR for a vendor key string today.**

### 2.2 The boundary itself drops it — the fourth drop point

`quoteConsumptionBoundary.ts:959-983` is the only place in IRR where `outcome.failure` exists. It reads
`.code` and `.message` and builds a **new literal** for `unavailableEntry` (`:733-747`):

```ts
if (!outcome.ok) {
  const failure = outcome.failure;
  ...
  return unavailableEntry(request, item.securityId, {
    code: failure.code,
    message: failure.message,
    connectionAttempted: true,
    notAttempted: false,
  }, initialTrace, freshness);          // lines 978-983 — vendorReturnedKeys dropped here
}
```

`unavailableEntry` writes `unavailable: { code, message, connectionAttempted, notAttempted }`
(`:762-767`). There is no slot for it. **This is IRR's own copy of the same field-by-field rebuild
that IPD's `parseErrorPayload` had.**

---

## 3. The recommended path — a probe that does not go through the boundary

Because IRR's boundary drops the value and no IRR type can hold it (§2), the **smallest correct
change is not a change to IRR's source at all.** It is a probe that reads the daemon's JSON body
directly.

### Why a raw HTTP call sees it

- IPD daemon `sendError` writes `{ error: { code, message, vendorHttpStatus, vendorReturnedKeys } }`
  to the HTTP response body.
- `parseErrorPayload` is IPD's **client** parser. Anyone using IPD's client
  (`MarketDataTransportClient`, which IRR does) gets the parsed `MarketDataTransportFailure`.
- **A raw POST to the daemon does not use IPD's client** — it reads the body JSON, where
  `error.vendorReturnedKeys` is present verbatim. No IRR parse, no boundary, no drop.

### The request

```
POST http://127.0.0.1:8791/v1/quotes
Authorization: Bearer <the server-held transport token>
Content-Type: application/json

{ "companyId": "EQ_KMSUGAR_IN", "securityId": "ISIN:INE157H01023:EQ", "exchangeSegment": "NSE_EQ" }
```

- **Route and body confirmed** against IPD `dhan_market_data_http.ts:712-731`: canonical
  `ISIN:<isin>:<series>`, `companyId` required, `exchangeSegment` optional. `MARKET_DATA_ROUTES.quotes
  = '/v1/quotes'` (`:90`).
- **Auth:** `Authorization: Bearer <token>` (`:458-460`, `:29`). The token is
  `IIPS_MARKET_DATA_TRANSPORT_TOKEN`. It is **already in scope for IRR's API process** (it injects it
  server-side for `/api/dhan/quotes`); a direct call to 8791 needs it in the **shell**.
- **Token acquisition — the approved way:** the DPAPI decrypt block already in
  `20-MARKET-OPEN-2026-12-13-ROUNDS.ps1:74, 210-230` (default path
  `H:\IIPS\runtime\secrets\market-data-transport-token.dpapi`). Reuse it. Do not add a second secret
  path, and do not print the value (that block's own comment explains why).
- **Cost:** **1 request, 1 vendor token.**
- **Precedent for a loopback daemon read:** script 43 (`43-W20-INSTRUMENT-REGISTRY-READ.ps1`)
  already reads IPD over loopback via IRR's `/api/dhan/health`; script 41
  (`41-W20-CHECK2-ISOLATED-DISPATCH.ps1`) is the exact ask-once/`-ConfirmRun`/print-fixed-table
  structure to copy for the probe.

### The probe script skeleton

Same family shape as script 41: `-ApiBaseUrl` default `'http://127.0.0.1:8787'` for the API, plus a
`-DaemonBaseUrl` default `'http://127.0.0.1:8791'` for the direct call; `-ConfirmRun` switch; one
`Read-Host` ask without it; the §5 table printed **before** the call; the error body read with
`SkipHttpErrorCheck` on PS7 / `UseBasicParsing` on PS5 (script 41:114-128 — the
`GetResponseStream()` defect it documents).

> **A probe that goes through IRR's API (`/api/dhan/quotes`) cannot do this** — that path runs the
> boundary (§2.2) and returns the four-field view. It must be the direct 8791 call.

---

## 4. The alternative — a boundary change (only if the app, not evidence, needs it)

If the value must live in the running application rather than in a probe's output, the minimal change
is:

1. **At `quoteConsumptionBoundary.ts:959`**, when `failure.code === 'INSTRUMENT_NOT_IN_RESPONSE'` and
   `typeof failure.vendorReturnedKeys === 'string'`, read it — and **do not put it on the entry**.
2. Add a **new bounded server-side sink** (the ring is closed, §2.1). That is new machinery and is
   larger than §3.

**Recommendation: take §3, decline §4 unless there is a reason to hold the value in-process.**

### What IRR must NOT do (either path)

**Do not add `vendorReturnedKeys` to `QuoteConsumptionEntry`, `unavailableEntry`, or
`DhanMarketDataErrorView`.** All three reach the browser — directly, or through the `...fields`
spread at `companyPriceContext.ts:254` and `watchlists-quotes.ts:248`. A leaked value is a vendor
security id. If a type must grow, it is `MarketDataTransportFailure` — **in IPD, via #814, not IRR.**

---

## 5. The interpretation table — precommitted BEFORE the probe runs

Fixed now so the result cannot be reinterpreted after the call. **One request, one row.**

| `error.vendorReturnedKeys` | reading | consequence |
|---|---|---|
| present, **non-empty**, `14667` **absent** | the vendor returned **other** keys in `NSE_EQ` and omitted ours → **vendor omission**, specific to the requested id | cause named; W20 ceiling stays 63/65 (no quote appeared) — root cause becomes "vendor did not include this id in the response" |
| present, **non-empty**, `14667` **present** | the vendor **did** return the key → extraction or parse differs from what we assumed | **reopens the parse path**; the `:141` branch would be wrong and this is not "vendor omission" |
| present, **empty string** | the vendor's block held no numeric keys / was empty | the vendor returned a block this parser does not understand |
| **absent** (field not on the envelope) | IPD #814 not in the running daemon, or an earlier build | **inconclusive about the vendor**; verify the pin and daemon build first |

- Keys are **comma-separated digits** — bounded (64 keys × 20 chars, 1400 ceiling, `dhan_dto.ts:210-218`
  + IPD #814). The probe reads the daemon body directly, so it sees the raw string.
- The probe **does not change the gate.** Whatever it returns, W20 stays
  `BLOCKED / DENOMINATOR_INDETERMINATE`, 63/65, until a quote is actually served.

---

## 6. The pin bump — exact locations (after IPD #814 merges at `<NEW_SHA>`)

| file | line | change |
|---|---|---|
| `frontend/package.json` | 38 | `#cb71d5b5…` → `#<NEW_SHA>` |
| `frontend/package-lock.json` | 13 | same spec string |
| `frontend/package-lock.json` | 2364 | `resolved` URL `#cb71d5b5…` → `#<NEW_SHA>` |
| `frontend/server/broker-import/brokerImportPackageConsumer.test.ts` | 115 | `EXPECTED_IPD_PIN_SHA` |
| the comment block above it | 95-113 | add one line naming the new SHA and what it adds |

The pin is **asserted by test** at `:411` (`expect(depSpec).toBe(...)`) — bump it or the suite fails.
`npm install` materialises the new copy. **Do not bump `iips-broker-import` or
`iips-np04-governed-persistence`** (`package.json:36-37`) — separate aliases, separate SHAs, not
involved.

---

## 7. Execution order

1. **Wait for IPD #814 to merge.** Note the merge commit SHA.
2. **Bump the IRR pin** (§6) → `npm install` → run the pin test
   (`brokerImportPackageConsumer.test.ts`).
3. **Write the probe script** (§3) — one request, asks once, `-ConfirmRun` skips, §5 table printed
   before the call. Reuse script 41's structure and ROUNDS.ps1:210-230's DPAPI token block.
4. **Run it** against `EQ_KMSUGAR_IN`. Read `error.vendorReturnedKeys`. Apply §5.
5. Write the result to `G:\IIPS-Evidence\W12\W20-CHECKS\`.

**If IPD #814 is declined:** §3 cannot work (no field on the wire). W20 closes as doc 32 records it —
cause proved to be a vendor omission at eleven links, reason undetermined, evidence not retained by
either system. **Complete, not blocked.** IRR writes no code and spends nothing.

---

## 8. What this does not change

- **W20 gate: `BLOCKED / DENOMINATOR_INDETERMINATE`, 63/65, ceiling 64/65.**
- **A12 D1 monetary: NOT MET.**
- **`g2:51` (SALASAR): untested on the quote path** — 429 only; the probe targets `g2:36` only.
- **θM = 1 (settled). W06 COMPLETE/ACCEPTED.**
- **The probe does not name the cause by itself** — it surfaces the vendor's returned keys; §5 turns
  that into a reading.
