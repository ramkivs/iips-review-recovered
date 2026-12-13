# 19 — Phase 4 valuation read: procedure and results template (2026-12-11)

**Status: PREPARATION ONLY. This document is not an acceptance claim, and a run of this
procedure is not acceptance evidence (`DUV-9`).**

> **Running this at market open?** Use the prepared bundle instead of typing commands by hand:
> `20-MARKET-OPEN-2026-12-13-RUN-SHEET.md` (order of operations and abort rules; the three scripts
> are in `tools/windows/market-open-2026-12-13/`): `20-...-PREFLIGHT.ps1` (spend-free, repeatable),
> `20-...-READ.ps1` (the spending read, auto-captures the run note), `20-...-CLOSE.ps1` (spend-free
> post-run verification). This procedure remains the governing authority for *what* the run means;
> the bundle only automates *how* it is executed.

This is Unit 7 of the Portfolio Valuation Increment 1 plan
(`docs/design/PORTFOLIO-VALUATION-INCREMENT-1-PLAN-2026-12-11.md`, §2 Unit 7). It exists so the
owner can execute a Phase 4 measurement run and file a citable note **without engineer
involvement**. It deliberately does not run the measurement.

---

## 0. Read this before the first command

> This procedure makes **no portfolio mutations**. It does **not** avoid market-data spend.
> Each run may dispatch vendor quote requests, up to **one vendor budget token per identity**,
> and may be refused once the limiter or the vendor constrains the run. A run inside IPD's
> 900 s freshness window for an identity costs **zero** vendor tokens for that identity; a run
> outside it costs one. **Do not run this procedure to "check something quickly" without
> accounting for the spend.**

Cost dimensions, kept separate on purpose. "Read-only" applies to exactly one of them:

| Dimension | Read-only? | What it costs |
|---|---|---|
| **Portfolio state** | **Yes.** No write, no revision change, no mutation of the portfolio. The read is bound to a captured revision. | Nothing |
| **Market data** | **No.** A first read outside the 900 s D01 window dispatches one quote request per identity. | **1 vendor budget token per identity**; at N=65 a full-price read is **65 tokens** and **130 IPD HTTP calls** |
| **IPD freshness requests** | Not a vendor cost | No `tryAcquire`, but **1 IPD HTTP call per identity** (a cache peek, not a vendor call) |

Two consequences that are operational, not pedantic:

1. **Repeat runs inside 900 s are not independent evidence.** They return the same `asOf`.
   A second run "to confirm" confirms nothing and cannot be added to the evidence set. Repeat
   runs are also the pattern most likely to make a later measurement *worse*: the accepted W06
   record already shows the vendor refusing a large share of identities well below IPD's own
   limiter — refusals began around contact 29 of 65.

   **Q1 update (2026-12-12).** The 35-vs-37 discrepancy is now **evidence-reconciled** in
   `docs/integration/Q1-REFUSAL-COUNT-RECONCILIATION-2026-12-12.md`: 35 = rows refused
   `RATE_LIMITED`; 37 = rows that produced no observation (35 refused + 2 other quote errors);
   28 = rows served. They are three different counts over the same 65, not competing estimates.
   Q1 remains **owner-open** pending a fresh run, which this procedure supplies. Do not quote
   "37 refusals" — no record supports it.
2. **The 28/65 figure stays what it is.** It is the newest W13 valuation result; the vendor's
   28 served contacts are a separate quantity. Do not merge them, and do not restate either as
   this procedure's result.

---

## 1. Preconditions

Check these before running. If any fails, stop — a run made in the wrong state is not evidence.

- [ ] The executive transport is running (`npm run server:dev` in `frontend/`) on the local machine.
- [ ] The owner binding is established. This is the **existing** application mechanism, not a new
      one (`DUV-11`). If it is not established the route answers `503 OWNER_CONTEXT_UNAVAILABLE`
      and reads nothing — that response is a precondition failure, not a result.
- [ ] You know **which portfolio** you are reading, and it is the one you mean to read. The route
      defaults to the most recently updated portfolio on the owner binding and reports the choice;
      pass `portfolioId` explicitly if you want a different one.
- [ ] You know the **current revision** of that portfolio. The note records it; a run against an
      unknown revision cannot be re-bound later.
- [ ] You have not run a quote-dispatching read for these identities in the last 900 s. If you
      have, this run's token cost is zero for those identities **and** the run is a cache hit,
      which is a different measurement.
- [ ] You have recorded the vendor budget state **before** the run (remaining tokens, reset time).

---

## 2. The call

The read is `POST`. The verb is `POST` rather than `GET` because the call spends vendor budget
(`DUV-3`); a `GET` answers `405` with `Allow: POST` and touches nothing.

```bash
curl -sS -X POST http://127.0.0.1:<port>/api/investment/valuation \
  -H 'content-type: application/json' \
  -d '{}'
```

To read a specific portfolio rather than the default:

```bash
curl -sS -X POST http://127.0.0.1:<port>/api/investment/valuation \
  -H 'content-type: application/json' \
  -d '{"portfolioId":"<portfolioId>"}'
```

The response is `no-store`. Keep the raw JSON with the note; the counters cannot be
reconstructed afterwards.

### 2.1 Status codes and what each one means for the evidence set

| Status | Code | Is it evidence? |
|---|---|---|
| `200` | — | **Yes.** Record it with the counters below. |
| `405` | `METHOD_NOT_ALLOWED` | No. You used the wrong verb and nothing was read. Retry with `POST`. |
| `503` | `OWNER_CONTEXT_UNAVAILABLE` | No. Precondition failure; nothing was read and no market data was requested. |
| `503` | `PORTFOLIO_SOURCE_UNAVAILABLE` | No. Nothing was read. |
| `503` | `PORTFOLIO_READ_UNAVAILABLE` | No. Nothing was read and no market data was requested. |
| `400` | `MALFORMED_REQUEST` | No. Fix the body; nothing was read. |
| `409` | `NO_PORTFOLIOS` | **A disclosure, not a failure.** No portfolio exists on this binding. Nothing is valued; do not record a zero. |
| `409` | `UNREADABLE_SUMMARY` | No. Includes "requested id is not on this owner binding". |
| `422` | engine code | No. The engine refused the portfolio as a whole; record the code and stop. |

---

## 3. What to record — results template

Copy this block into a note per run. Fill every field; write `UNKNOWN` where you do not know
rather than leaving it blank, because a blank reads as "zero".

```
PHASE 4 VALUATION READ — RUN NOTE
Date/time (local, with offset):
Operator:
Route:        POST /api/investment/valuation
HTTP status:  ...            error code (if not 200):
Portfolio:    <portfolioId>
Selection:    <reason: MOST_RECENTLY_UPDATED | ONLY_PORTFOLIO | REQUESTED>; candidates: ...

BINDING
Revision:           ...
Provenance digest:  ...
Captured at:        ...

A16 COUNTERS (from the response `read` block — do not recompute by hand)
identitiesAttempted:    ...
identitiesServed:       ...
identitiesRefused:      ...
identitiesNotAttempted: ...
quoteDispatches:        ...   transportConfigured: ...   rateLimited: ...

SPEND ACCOUNTING
Vendor tokens remaining before: ...   after: ...   reset time: ...
IPD freshness requests observed (from IPD's own counters; do not infer them from the four above): ...
Was any identity inside the 900 s window already?  yes / no / UNKNOWN

OUTCOME
Positions:  ... total, ... active, ... valued, ... unvalued-active
Exchange ladder: rows by GOVERNED_LISTING / STORED_HOLDING_ROW / UNRESOLVED:
  GOVERNED_LISTING   ...
  STORED_HOLDING_ROW ...   <-- non-authoritative; state it if non-zero
  UNRESOLVED         ...
Coverage of stored value: ... %

QUALIFIERS (state these verbatim in the note)
- Portfolio state was not mutated; market data may have been consumed.
- This is a screen read, not acceptance evidence (DUV-9).
- The 28/65 W13 result is unchanged by this run and is not what this run measures.
```

---

## 4. What this run does NOT establish

| Tempting claim | Why it is not supported |
|---|---|
| "The screen is accepted." | A screen read is not acceptance evidence (`DUV-9`). |
| "Capacity is proven." | Identities attempted are not a capacity proof. Q1's counts are now explained (35 refused / 37 unserved / 28 served), but explaining a past refusal rate does not measure capacity. |
| "Weights are accepted." | Weights **are** measured (`DUV-12` decided and merged): the response carries a `weights` block on the `OF_VALUED_SUBTOTAL` basis, 2 dp (`DUV-13`), observed-primary (`DUV-6`). But measuring is not accepting — a screen read is not acceptance evidence (`DUV-9`). |
| "A second run confirms the first." | Inside 900 s it returns the same `asOf`. It is the same observation, not a new one. |
| "Read-only, so it was free." | Only the portfolio dimension is read-only. See §0. |

---

## 5. After the run

File the note with the raw response attached. Record, in the note, that **Q3 remains open until
the owner files such a note** — writing this procedure does not close it.

No acceptance or status document is updated by this procedure. If the run suggests a design
change, raise it as an owner decision; do not edit the plan's decisions from a single run.
