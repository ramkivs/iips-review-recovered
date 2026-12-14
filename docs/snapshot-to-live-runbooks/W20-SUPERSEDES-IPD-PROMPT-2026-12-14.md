# STOP — WITHDRAW the returned-keys transport prompt (W20)

**To:** IPD session (`ramkivs/iips-production-market-data`)
**From:** IRR · W20
**Date:** 2026-12-14
**Supersedes:** `W20-PROMPT-TO-IPD-2026-12-14.md` (PR #817) **in full** — and `W20-HANDOFF-2` (#812),
`W20-HANDOFF-3` (#813), `W20-HANDOFF-TO-IRR` (#816).

---

## 1. Do not open, merge or continue the transport PR

The owner has ruled: **Dhan security identifiers stay inside the provider boundary. Do not expose
returned keys through the HTTP transport.**

That means the change described in `W20-PROMPT-TO-IPD-2026-12-14.md` — adding `vendorReturnedKeys`
to `ErrorBody`, `sendError`, the quote branch, `MarketDataTransportFailure` and `parseErrorPayload` —
**is NOT to be made.** If a branch exists, close it. If a PR exists, close it without merging.

**PR #300 (merged, `1dea1242`) stays as it is.** `failure.field` is internal to IPD; it is not on the
HTTP envelope. Nothing about it changes.

---

## 2. The question can still be answered, with NO code change

IPD **already has** a raw transport-layer capture that records the vendor's **original response body
verbatim** — including the `data.NSE_EQ` block and every returned key — to a local evidence
directory. It is off by default.

| fact | value |
|---|---|
| module | `src/providers/dhan/dhan_http_capture.ts` (schema v1, merged 2026-12-01) |
| switch | `IIPS_DHAN_HTTP_CAPTURE_PATH` — undefined = off (`dhan_api_client.ts:808-810`) |
| hook | `DhanApiClient.executeJsonPost` at `dhan_api_client.ts:668` and `:705` — **before status mapping and before JSON.parse** |
| quote path | `fetchMarketQuotes` → `executeJsonPost(DHAN_MARKET_QUOTE_PATH, …)` at `:446` — **covered** |
| path filter | **none** — `captureHttpExchange` (`:794-880`) applies to every exchange |
| what it records | `response.bodyText` — the **original** vendor body, verbatim |
| secrets | `access-token` / `client-id` values replaced with `[REDACTED]` at construction; post-serialization re-scan (`:865-869`) |
| file name | `raw-exchange-<correlationId>-e<sequence>.json` |
| docs | `docs/integration/IIPS-DHAN-RAW-HTTP-CAPTURE-2026-12-01.md` |

**The identifiers stay inside IPD's own local evidence directory.** They never cross the transport
to IRR, never reach the browser, never enter the recorder. This is the sanctioned existing mechanism
and it satisfies the owner's ruling exactly.

---

## 3. What to do instead — three steps, no code

1. **Set the switch on the daemon.** `IIPS_DHAN_HTTP_CAPTURE_PATH=<directory>`. The daemon inherits
   `IIPS_DHAN_*` from the session that launches it (`windows-setup/03-Start-IipsServers.ps1:406-407`),
   so set it in that shell and restart the daemon through the normal start script. The daemon runs
   compiled output — build (`npm run build:tsc`) if `dist` predates 2026-12-01.
2. **Issue one quote request** for `EQ_KMSUGAR_IN` / `ISIN:INE157H01023:EQ` / `NSE_EQ`.
   One vendor token. This is the same request W20 has always needed.
3. **Read the capture file** — `raw-exchange-*.json` in the capture directory. Its
   `response.bodyText` is the vendor's JSON: look at `data.NSE_EQ` and whether key `14667` is present.

---

## 4. The interpretation table — fixed before the run

| what `response.bodyText` shows | reading |
|---|---|
| `data.NSE_EQ` present, `14667` **absent**, other keys present | vendor omitted our instrument — **vendor omission** named |
| `data.NSE_EQ` present, `14667` **present** | the vendor DID return it → the failure is on the parse path and must be re-opened |
| `data.NSE_EQ` present, **no numeric keys** | block returned but not in the expected shape |
| no `data.NSE_EQ` key at all | the vendor returned no block for the segment |
| no capture file written | capture was not active (switch not inherited or `dist` stale) — **inconclusive**, fix and re-run |

---

## 5. What this does not change

- **W20 gate: `BLOCKED / DENOMINATOR_INDETERMINATE`, 63/65, ceiling 64/65.** No quote appears.
- **A12 D1 monetary: NOT MET.**
- **θM = 1 (settled). W06 COMPLETE/ACCEPTED.**
- If declined entirely, W20 closes as doc 32 records it — vendor omission proved at eleven links,
  reason undetermined — complete, not blocked.
