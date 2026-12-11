# Portfolio Valuation Screen — Design for Review

| Field | Value |
|---|---|
| **Document ID** | `PORTFOLIO-VALUATION-SCREEN-2026-12-11` |
| **Date** | 2026-12-11 (UTC) |
| **Repository** | `ramkivs/iips-review-recovered` (IRR) |
| **Branch** | `arena/89059f91-iips-review-recovered`, based on `c57fc3f9` |
| **Status** | **DESIGN ONLY — FOR OWNER REVIEW. No code changes. No boundary amendments. No W06/W12/W13/W20 acceptance changes.** |
| **Requested by** | The owner, 2026-12-11: a daily-use screen that opens on the whole portfolio with market value, per-position freshness, weights, sector grouping, gain/loss against stored cost, and a total that is explicitly labelled partial when any active position is unvalued. |
| **Owner scoping answers** | refresh = auto on open **and** a button · scope = full dashboard (value, freshness, weights, sector, gain/loss) · batching = **ship on the existing one-call-per-identity path now, design batching as the follow-on target** · depth = design + phased plan + test strategy |

This document is a **proposal**. Every place where it would need to change a governance record, a certified contract, a vendor-spend posture, or an authority rule, it **stops and presents options** rather than deciding. Those points are collected in §11 as a numbered decision register (`DUV-1` … `DUV-10`).

---

## 0. The one-sentence finding

IRR already contains a complete, honest valuation engine and a complete quote-consumption boundary, but **no route and no screen connect them to a portfolio**; the work is composition and presentation, plus four small honesty-critical joins (exchange, sector, cost basis, revision binding) — and the only part that cannot be solved inside IRR at all is vendor-call batching, which lives in IPD.

---

## 1. Objective and acceptance

### 1.1 Objective

One screen, reachable from global navigation, that answers "what is my portfolio worth right now, and how much of that answer is actually known?" in a single view, on demand, without a script.

### 1.2 Acceptance criteria for the screen (proposed)

| # | Criterion |
|---|---|
| A1 | Opening the screen performs exactly one valuation read for the default portfolio and renders every active holding, with no script, no file, and no operator step. |
| A2 | Every active holding carries exactly one status from the closed W13 vocabulary — never a blank, never a guess. |
| A3 | Every valued holding shows: observed market value, the LTP it came from, the observation instant, and an IRR freshness badge. A `STALE` or `UNAVAILABLE` observation is **never** rendered as a current price. |
| A4 | The portfolio total is shown **with an explicit partial marker** whenever at least one active holding is unvalued, and the count of unvalued active holdings is stated numerically beside it. |
| A5 | An unvalued holding contributes `null`, never `0`, to every total, subtotal, weight and gain figure. |
| A6 | Two currencies in the valued set produce **no single total**; per-currency totals are shown instead. |
| A7 | Sector grouping is shown, with unclassified rows grouped under `UNCLASSIFIED` and the roster's own data class disclosed. |
| A8 | Gain/loss is shown only where both an observation and a stored cost basis exist, is labelled with its basis, and never aggregates across a partial population without the partial marker. |
| A9 | The screen states which stored revision (`portfolioId`, `revision`, `provenanceDigest`) the numbers describe, and refuses to merge results from two different revisions. |
| A10 | A failed refresh never replaces a prior result with zeros or with an empty table. |
| A11 | The screen is read-only: it issues no write, no store mutation, no refresh trigger on IPD, and no NP-04 artefact. |
| A12 | No provider token, daemon URL, trace id, or raw vendor payload reaches the browser. |
| A13 | At 200 active holdings the screen remains usable and truthful: it either completes, or completes a labelled prefix and offers to continue. |
| A14 | `npm run typecheck`, `npm test`, `npm run build` and the browser-bundle verifier pass; the W18 route inventory stays in lock-step with `App.tsx`. |

### 1.3 Non-goals (explicit)

- Not a trading surface, not an order path, not a broker-import surface.
- Not a new valuation methodology. The screen **renders** W12/W13 policy; it does not re-decide it.
- Not a replacement for W06/W13 evidence packages. Those remain the acceptance and audit path; the screen is the daily-use surface. Scripts stay the way a number is *proven*; the screen is the way it is *used*.
- Not a fix for roster qualification. The screen must be able to show "1 of 65 classified" without pretending otherwise.

---

## 2. What exists today — layer-by-layer inventory

### 2.1 The four layers, and the seam that is missing

```
┌──────────────────────────────────────────────────────────────────────────────┐
│ L1  BROWSER (IRR frontend, React 18 / Vite)                                  │
│     /portfolio, /user-portfolios[/:id], /personal-portfolio, /dhan/*         │
│     No screen shows a per-holding market valuation.          ← GAP           │
├──────────────────────────────────────────────────────────────────────────────┤
│ L2  IRR SERVER (executive-transport.ts, loopback 127.0.0.1)                  │
│     /api/investment/* (coverage, company, companies, portfolio/*, candidate) │
│     /api/user-portfolios/*, /api/dhan/{quotes,freshness,historical,...}      │
│     quoteConsumptionBoundary.consumeQuotes()  ← works, no portfolio caller    │
│     positionValuation.measurePositionValuation() ← works, CLI caller only    │
│     No route composes them for a portfolio.                  ← GAP           │
├──────────────────────────────────────────────────────────────────────────────┤
│ L3  IPD (read-only IPC over the owner-bound D03 v2 read channel)             │
│     G2 portfolio view: revision, provenanceDigest, holdings[], totals        │
│     Quote cache (256 entries, D01 900 s), rate limiter (60/60 s),            │
│     concurrency 8, coalescer, freshness evaluator.                           │
├──────────────────────────────────────────────────────────────────────────────┤
│ L4  VENDOR (Dhan /v2/marketfeed/quote, array-capable, rate-limited)          │
└──────────────────────────────────────────────────────────────────────────────┘
```

The missing seam is one arrow: **L1 → L2 → L3 (holdings) → L3 (quotes) → L2 (value) → L1 (screen)**.

### 2.2 L1 — the browser

| Surface | Path | What it shows | Why it is not the answer |
|---|---|---|---|
| `PortfolioWorkspace` | `/portfolio`, `/portfolio/*` | W09/W17 portfolio workspace | No per-holding observed valuation. Also **swallows `/portfolio/*`**, so a new sub-route cannot be added under it. |
| `UserPortfolioList` | `/user-portfolios` | list of stored portfolios | List projection only; no holdings, no quotes. |
| `UserPortfolioDetail` | `/user-portfolios/:portfolioId` | column table: symbol, company, qty, **avg buy price**, **current price**, **market value**, **weight**, active, source, lineage, disposition, identity links | Renders **stored** facts only. `currentPrice`/`marketValue` here are what IPD stored at commit time — the page's own status panel says so ("The valuation is the value IPD stored when the revision was committed — it is **not** a live market valuation"). This is the closest existing thing to the requested screen, and it is precisely the thing that must not be mistaken for it. |
| `PortfolioStatusSummary` + `PortfolioModeIndicator` | on the detail page | W17 `ACTUAL / REFERENCE / DEGRADED` decision, revision, digest, coverage counts | Correct vocabulary, **hard-wired** to `coverage: null` → always `REFERENCE`. Ready to be fed real coverage. |
| `PersonalPortfolio` | `/personal-portfolio` | manual-entry editor | `MANUAL_PERSONAL_ENTRY` rows carry a synthetic `companyId = MANUAL:<SYMBOL>` and only **optional** `isin`/`exchange` (`UserPortfolioHoldingInput`), so they cannot form a canonical Dhan tuple and are **structurally unvaluable** as written. Must not be presented as valuable. |
| `DhanQuotes` | `/dhan/quotes` (nav: DHAN Instrument Search group) | one instrument per submit | The only UI that triggers a quote. One identity at a time. |
| `Watchlists` | `/watchlists` | per-item LTP via a **batch** endpoint | Proves the batch pattern exists in the UI; its server module explicitly declares portfolio valuation **out of scope**. |

Reusable presentation primitives: `components/data/DataComponents.tsx` (`MetricCard`, `MetricGroup`, `DataTable`, `MetricTable`), `components/state/StateComponents.tsx` (`LoadingState`, `EmptyState`, `ErrorState`, `StaleDataState`, `UnavailableState`), `components/ui/Badges.tsx` (`FreshnessBadge`, `StatusBadge`), `features/user-portfolios/UserPortfolioStates.tsx` (`formatInr`, `formatPct`, `notAvailable`).

### 2.3 L2 — the IRR server

**Routes that exist.** All `/api/investment/*` paths are: `coverage`, `coverage/investment`, `coverage/preview`, `company`, `companies`, `portfolio/:id/identities`, `portfolio/:id/dispositions`, `candidate/*`. `/api/user-portfolios/*` is list/detail/revisions/holdings/reset. `/api/dhan/*` is quotes (single identity, POST), freshness (GET), historical, health, instruments/search, diagnostics.

**`quoteConsumptionBoundary.ts` — the one quote consumer (W-29).** Verified properties:

- `consumeQuotes(identities, deps)` returns **one entry per requested identity, in request order**, with a closed outcome vocabulary `CURRENT | STALE | UNAVAILABLE | UNMAPPED | MALFORMED_IDENTITY`, plus `pricedCount`, per-outcome `counts`, `worstFreshness`, `providerQualification`, `transportConfigured`, `transportFailureCode`, `rateLimited`, `concurrency`.
- Bounded worker pool: `DEFAULT_QUOTE_BATCH_CONCURRENCY = 4`, `MAX_QUOTE_BATCH_CONCURRENCY = 8`.
- Rate-limit aware: on IPD `RATE_LIMITED` it **stops dispatching** and marks every unattempted identity `RATE_LIMITED` with `notAttempted: true`. It never retries in a loop and never turns a refusal into a zero.
- `joinFreshness` defaults to `true`, so each identity costs **one quote read + one freshness read** against IPD.
- It performs **no caching of its own** — and a test asserts the source contains no TTL/cache idioms. Any IRR-side cache would break an existing contract test. Caching is IPD's.
- It holds no vendor credentials; it builds IPD's client from server-side env.

**`watchlists/watchlists-quotes.ts` — the batch-route precedent.** One `consumeQuotes` call per watchlist, one uniform entry per item, `quotes[i]` answers `items[i]`, summary carries `worstFreshness`/`rateLimited`/`concurrency`. Its header states four things the new screen must inherit (order preservation, null-not-zero, stale never current, no provider knowledge) and one thing it must *not* inherit: it says it is "NOT a portfolio valuation or company-analysis feature (out of scope)". The route cannot simply be repointed; the pattern can.

**`positionValuation.ts` — the W13 engine (complete).** Signature: `measurePositionValuation(capture: CapturedRevisionRef, positions: PositionValuationInput[], readers: RevisionCoverageReaders)`. Verified behaviour:

- Closed status vocabulary: `VALUED | IDENTITY_UNRESOLVED | OBSERVATION_UNREADABLE | OBSERVATION_MISSING | NOT_VALUED_STALE | NOT_VALUED_UNAVAILABLE | NOT_VALUED_UNKNOWN | NOT_VALUED_STATUS_UNREADABLE | POSITION_INACTIVE`. Every position gets exactly one.
- A position is `VALUED` only when the canonical identity validates **and** a quote returns **and** paired D01 freshness is `GOOD` with `eligibleForUse`. No stale concession exists to grant.
- `observedMarketValue = round2(quantity × ltp)`; the stored `marketValue` is carried beside it and the divergence is **reported, not reconciled**.
- Currency comes from the quote; `mixedCurrencies` suppresses a single total and emits `perCurrency` instead.
- `storedActiveMarketValue` is the **labelled denominator**; `observedCoverageOfStored` is a reference ratio; `observedTotalIsPartial` is true whenever any active position is unvalued.
- `validateCapturedRevisionRef` requires `portfolioId`, integer `revision ≥ 0`, non-empty `provenanceDigest`, non-empty `capturedAt` — **fails closed before any read**.
- Row bound `MAX_COVERAGE_ROWS = 5000`.
- `exchangeSegment` is required and is **never defaulted**; absence is `IDENTITY_UNRESOLVED` with zero data calls.
- Determinism: input order preserved; **one reader call per resolved identity**, shared across positions of the same security; clock injected.
- `OPEN_W13_METHODOLOGY_DECISIONS` records D1/D2/D3 as **DECIDED at policy level 2026-12-08** with only numeric parameters open. The screen must render this, not re-open it.

**`w20MonetaryCoverageGate.ts` — not used by the screen, and must not be.** It is the acceptance gate (θM `UNESTABLISHED` → `BLOCKED`). The screen has no business producing a gate result; if it did, it would create a second acceptance authority. **The screen never imports W20.**

**Transport posture.** `/api/investment` is in `OWNER_SCOPED_API_PREFIXES`, so an owner-scoped route gets **no wildcard `Access-Control-Allow-Origin`**; the server binds `127.0.0.1`. In development the browser is same-origin through the Vite proxy (`/api → http://localhost:8787`), so no CORS header is needed and none should be added. A new route inherits both properties automatically by living under `/api/investment/`.

### 2.4 L3 — IPD, as IRR consumes it

- **Holdings read**: `createPortfolioViewProvider()` returns a full `G2PortfolioView` over the D03 v2 IPC channel with the server-owned binding precondition. It throws before constructing the port if owner context is not established. Scope is empty so IPD resolves the owner from its own binding.
- **`G2HoldingView` fields the valuation needs**: `symbol`, `companyId`, `isin?`, `exchange?: 'NSE'|'BSE'`, `securityIdentity?: {securityId:'ISIN:<isin>:<series>', isin, series, isinAuthority:'NON_AUTHORITATIVE'}|null`, `quantity`, `averageBuyPrice`, `currentPrice`, `marketValue`, `weightPercentage`, `active`, `sourceBroker`, `lineageDigest`, `identityStatus?`, `resolutionDisposition?`.
- **View fields the screen needs**: `portfolioId`, `portfolioName`, `revision`, `totalMarketValue`, `totalHoldingsCount`, `weightSumPercentage`, `lastUpdated`, `provenanceDigest`, `contributions[]`.
- **Quote cache** (`DhanBoundedCache(256)`): keyed `companyId|exchangeSegment|isin|series`; classifies from the observation's own `asOf` against the D01 threshold, never from insertion time; a hit returns `SKIPPED_FRESH` with **no vendor call**; entries survive as long as they classify `CURRENT` (≤ 900 s), then `STALE` (≤ 1800 s), then `UNAVAILABLE`.
- **Rate limiter**: `DhanRateLimiter({maxRequests: 60, windowMs: 60_000})`. Verified by code inspection: `tryAcquire()` appears only in the **quote** dispatch path, the **historical** path and the connection-probe path. **`getFreshness` consumes no budget token** — it reads IPD's own cache.
- **Concurrency**: `DhanConcurrencyLimiter(8)`; **coalescer** prevents duplicate in-flight work per scope key.
- **Freshness evaluator**: `D01_QUOTES` threshold **900 s**; `GOOD ≤ 900`, `STALE ≤ 1800` (concession flag set), beyond that `UNAVAILABLE` + `suppressExecution`. With a trading calendar: `SESSION_TIME` basis; without one: legacy wall-clock.
- **D01 freshness read shape**: `GET /v1/freshness?domain=D01_QUOTES&companyId&exchangeSegment&securityId` — exact scope required, single values only, URL ≤ 2048 chars.

### 2.5 Governance records that constrain the design

| Record | What it fixes |
|---|---|
| `W12-METHODOLOGY-OWNER-DECISION-RECORD-2026-12-08` | D1 denominator = full eligible population, missing/stale never excluded. D2 **no stale concession**. D3 both weightings published side by side, no silent switch. No numeric parameter set. |
| `W12-ACTUAL-DATA-COVERAGE-ASSESSMENT-2026-12-06` | 65 active / 0 inactive (rev 4/5). Roster qualification **1/65**. Stored active total **₹479,438.10** (revision fact, never a coverage claim). Zeros fabricated: 0. Mixed currencies: false. All INR. `providerQualification = SYNTHETIC_ONLY_NOT_LIVE_QUALIFIED` is a static, provider-level qualification marker—not the source classification of each quote. See [`DHAN-OBSERVATION-SOURCE-AND-QUALIFICATION-CORRECTION-2026-12-11.md`](../integration/DHAN-OBSERVATION-SOURCE-AND-QUALIFICATION-CORRECTION-2026-12-11.md). |
| `W12-VALUATION-METHODOLOGY-TECHNICAL-DESIGN-2026-11-23` §10–§13 | Section K reconciliation: gross exposure is `|qty|×ltp`, unrounded; rounding is presentation-only; `C`/`t` alignment unselected; W12/W13/W20/IPD responsibility split. |
| `docs/snapshot-to-live-runbooks/05-W06.md` §9 | Pacing 20 identities (40 vendor calls) / 60 000 ms still drew refusals: 28 served, 37 refused of 65. A refusal consumes the allowance it was refused on. **Pacing is not the fix.** |
| `DHAN-D4-OWNER-DECISION-PROPOSAL-2026-11-23` §6 | Batching facts: vendor quote API and IPD's `buildQuoteRequestBody` support **multi-ID arrays per segment**; IPD `/v1/quotes` and IRR `POST /api/dhan/quotes` accept **1 security per request**; limiter 60/60 s. |
| `docs/integration/W18-…-2026-12-05.md` + `src/app/w18SurfaceInventory.ts` | Every route in `App.tsx` must have a disposition entry; `w18SurfaceInventory.test.ts` **fails** the moment a route is added without one. |

---

## 3. What is missing — the gap list

Each gap is stated with why it matters and what breaks if it is papered over.

### G1 — No route composes holdings + quotes + valuation for a portfolio

`positionValuation.measurePositionValuation` is called only from `tools/windows/snapshot-to-live/stl-host-verify.ts` and tests. Its readers in that path are **HTTP self-calls** (`createHttpRevisionCoverageReaders` → `POST /api/dhan/quotes`, `GET /api/dhan/freshness` against IRR's own loopback). A UI route must not do that: it needs **in-process readers** that call `consumeQuote`/`readIpdFreshnessStatus` directly, so one request cannot spawn 130 loopback round-trips against its own server.

### G2 — No per-holding market value on any screen

`UserPortfolioDetail` shows stored `marketValue`. There is no observed value anywhere in the UI. Any user reading "Market value ₹479,438.10" today is reading a broker-stored fact from commit time.

### G3 — Type gap: `'NSE'|'BSE'` vs `'NSE_EQ'|'BSE_EQ'`

`G2HoldingView.exchange` is `'NSE' | 'BSE'`. `PositionValuationInput.exchangeSegment` needs `'NSE_EQ' | 'BSE_EQ'`. The mapping function exists (`exchangeSegmentForExchange`), but **what may supply the exchange** is a governance question, not a type question — see §5.2 and `DUV-2`.

### G4 — Revision binding needs a `capturedAt` that IPD does not store

`validateCapturedRevisionRef` requires `capturedAt`. The G2 view supplies `portfolioId`, `revision`, `provenanceDigest` but not a capture instant. Precedent exists: `w06CoverageHandoff.ts` builds `capturedAt: now().toISOString()` from a portfolio detail read. The screen must do the same **and label it**: `capturedAt` is the **IRR read instant**, not an IPD fact and not the moment IPD wrote the revision.

### G5 — Cost basis for gain/loss is not a governance artefact

`averageBuyPrice` is a broker-stored number on the holding. No record validates it, no schema bounds it, and `positionValuation` does not consume it at all (it reports observed-vs-stored **market value** divergence, which is a different quantity). Gain/loss therefore needs an explicit basis decision — see §5.4 and `DUV-4`.

### G6 — Sector needs a bulk issuer↔sector join; nothing serves one

Sector lives on `roster.issuers[].sector`, keyed by `issuerId`. `companyDirectory.searchCompanies` is a **search** (min 2 chars, max 25 results) — unusable for 200 holdings. A bulk join is trivial (`loadRuntimeIdentitySources()` already returns the whole roster), but the governance consequence is not trivial: the roster is `SYNTHETIC_FIXTURE` or `OPERATOR_SUPPLIED`, and today **64 of 65 holdings resolve to no `issuerId` at all**, so sector grouping would show **1 classified row and 64 `UNCLASSIFIED`**. The screen must say that, not hide it behind an "Other" bucket.

### G7 — No `GET`/`POST` route can trigger a portfolio-wide quote spend

`POST /api/dhan/quotes` is single-identity. Looping it from the browser would be 65–200 HTTP requests per open, each with its own trace, and would bypass the batch rate-limit awareness that `consumeQuotes` provides. The batch must be server-side.

### G8 — W18 and `App.tsx` are in lock-step; adding a route is a build-breaking change

`w18SurfaceInventory.test.ts` parses `App.tsx` and requires the inventory to cover **exactly** the declared routes. A new screen is not "just a component": it is `routes.ts` + `navigation.ts` + `App.tsx` + `w18SurfaceInventory.ts` + the disposition record. Effort must include this.

### G9 — No 200-holding spend plan

At 200 active holdings the current per-identity path needs 400 IPD HTTP calls and 200 vendor-budget tokens: **more than three 60-second windows**, and the observed refusal rate suggests the vendor gives up well before 60 per minute. Without a window plan, "200 holdings" means a four-minute screen that fails partway.

### G10 — Nothing renders "partial" at portfolio level

`observedTotalIsPartial` exists in the report but no surface shows it. The requested screen's central honesty requirement (A4) has a data source and no presentation.

---

## 4. Proposed architecture

### 4.1 New server module — `server/investment/portfolioValuationView.ts`

A **pure composition and projection module**. It:
1. reads the portfolio view (`createPortfolioViewProvider`),
2. resolves per-holding identity + sector (the existing resolver, bulk roster join),
3. builds `PositionValuationInput[]` with an explicit exchange ladder (§5.2),
4. builds **in-process** `RevisionCoverageReaders` over `consumeQuote` / `readIpdFreshnessStatus`,
5. calls `measurePositionValuation` **unchanged**,
6. projects the report into a **presentation envelope** with the added joins and honesty flags.

It does **not** modify `positionValuation.ts`, does not import `w20MonetaryCoverageGate.ts`, does not write, and does not cache.

### 4.2 New transport — `server/investment/portfolioValuationTransport.ts`

- One route. Proposed: **`POST /api/investment/valuation`** with body `{ portfolioId }`.
  - POST (not GET) because the call can trigger vendor work — matching the existing precedent that `POST /api/dhan/quotes` is POST while `GET /api/dhan/freshness` is GET. `DUV-3` records the alternative.
- Method-restricted: `POST` only; `OPTIONS`/`HEAD` refused per the existing pattern; `405` with `Allow` otherwise.
- Body bounded by `readJsonBody` (64 KiB), `portfolioId` required and trimmed.
- Fail-closed: no owner context → the existing `503 owner-context-unavailable`; IPD unreachable → `503` naming the surface; unreadable portfolio → `503`. Never a zero-filled envelope.
- Mounted in `executive-transport.ts` **before** the `/api/investment/portfolio/` disposition mount (which would otherwise claim the path) — mounted by exact path match, like `/api/investment/companies`.
- Response `Cache-Control: no-store` (it is a point-in-time measurement, and the existing investment transports already do this).

### 4.3 Response envelope (proposed)

```jsonc
{
  "schema": "iips.portfolio-valuation-view/v1",
  "portfolio": {
    "portfolioId": "…", "portfolioName": "…",
    "revision": 5, "provenanceDigest": "…",
    "lastUpdated": "…",                 // IPD's own stored instant
    "readAt": "2026-12-11T10:22:31.004Z" // IRR read instant (the capturedAt basis — labelled)
  },
  "mode": { "mode": "DEGRADED", "reasons": [...], "missing": [...] },  // W17 selectPortfolioMode
  "population": {
    "positions": 65, "active": 65, "inactive": 0,
    "valued": 28, "unvaluedActive": 37,
    "identityUnresolved": 0, "inactiveExcluded": 0
  },
  "totals": {
    "observedTotal": 412350.00,          // null when mixed currency or nothing valued
    "observedTotalIsPartial": true,
    "partialMarker": "PARTIAL",          // literal, always paired with unvaluedActive
    "perCurrency": [{ "currency": "INR", "valuedPositions": 28, "observedMarketValue": 412350.00 }],
    "mixedCurrencies": false,
    "storedActiveMarketValue": 479438.10,          // LABELLED revision fact (denominator)
    "observedCoverageOfStoredPct": 86.01,          // labelled REFERENCE, never "coverage"
    "storedActiveWeightPct": 100.0
  },
  "gainLoss": {
    "basis": "BROKER_STORED_AVERAGE_BUY_PRICE",
    "population": "VALUED_ONLY",
    "aggregate": { "total": null, "partial": true, "valuedRows": 28, "excludedRows": 37 }
  },
  "sectors": [
    { "sector": "UNCLASSIFIED", "classification": "UNRESOLVED_IDENTITY",
      "valuedCount": 27, "unvaluedCount": 37, "observedMarketValue": 400514.00 }
  ],
  "identitySources": { "rosterLabel": "…", "rosterDataClass": "SYNTHETIC_FIXTURE",
                       "rosterVersion": "…", "issuerCount": 0, "securityCount": 0 },
  "providerQualification": "SYNTHETIC_ONLY_NOT_LIVE_QUALIFIED",
  "read": {
    "transportConfigured": true, "rateLimited": true,
    "quoteCallsAttempted": 50, "freshnessCallsAttempted": 50,
    "concurrency": 4, "windowPlan": { "identitiesThisRead": 25, "identitiesRemaining": 40 }
  },
  "rows": [
    {
      "rowId": "holding:DHAN_PORTFOLIO:0031",
      "holdingIndex": 30,
      "symbol": "INFY", "companyId": "EQ_INFY_IN",
      "quantity": 10,
      "stored": { "currentPrice": 1096.40, "marketValue": 10964.00, "weightPct": 2.29,
                  "averageBuyPrice": 1050.10 },
      "identity": {
        "state": "RESOLVED", "issuerId": "IN:CIN:…", "securityId": "ISIN:INE009A01021:EQ",
        "exchangeSegment": "BSE_EQ",
        "exchangeSource": "GOVERNED_LISTING",      // or STORED_HOLDING_ROW | UNRESOLVED
        "sector": "IT_SERVICES"                    // or UNCLASSIFIED
      },
      "valuation": {
        "status": "VALUED",
        "observedMarketValue": 11836.00,
        "currency": "INR",
        "ltp": 1183.60,
        "observation": { "asOf": "…", "receivedAt": "…", "freshnessVerdict": "GOOD",
                         "sourceClassification": "…", "lineageHash": "…" },
        "freshness": "SNAPSHOT",                   // IRR vocabulary; never "LIVE"
        "storedDivergence": 872.00,
        "readError": null
      },
      "weight": { "storedPct": 2.29, "observedShareOfValuedPct": 2.87, "basis": "OF_VALUED_SUBTOTAL" },
      "gainLoss": { "costBasis": 10501.00, "amount": 1335.00, "pct": 12.71,
                    "basis": "BROKER_STORED_AVERAGE_BUY_PRICE" }
    }
  ]
}
```

Every field the browser can misinterpret is either paired with its basis or absent. There is no field named `total` without an adjacent `partial`; there is no `0` anywhere that means "unknown".

### 4.4 New browser feature — `features/portfolio-valuation/`

| File | Responsibility |
|---|---|
| `api/portfolioValuation.ts` | Typed client mirroring the envelope 1:1, via `noAuthFetch`. No derivation. |
| `PortfolioValuationPage.tsx` | The screen: portfolio selector, summary band, partial banner, sector sections, holdings table. |
| `valuationPresentation.ts` | **Pure** functions: status → label/severity, freshness → badge state, row ordering, sector grouping, totals text, `null` → "not available". Unit-testable without React. |
| `ValuationSummary.tsx` | Total + partial marker + per-currency block + denominator + coverage-of-stored (labelled). |
| `ValuationTable.tsx` | Per-holding rows: value, LTP, freshness badge, weight, gain/loss, status, reason. |
| `ValuationBanners.tsx` | The state banners from §8 (rate limited, transport unconfigured, post-close staleness, revision drift, mixed currency). |

Reused as-is: `DataTable`, `MetricCard`, `FreshnessBadge`, `StatusBadge`, `formatInr`, `formatPct`, `selectPortfolioMode`, `PortfolioModeIndicator`.

### 4.5 Data flow, end to end

```
Browser (open / refresh button)
  └─ POST /api/investment/valuation {portfolioId}
      └─ executive-transport dispatch (owner-scoped; loopback bind)
          └─ portfolioValuationTransport
              ├─ readJsonBody → validate portfolioId
              ├─ createPortfolioViewProvider() → G2PortfolioView   [IPD IPC, read-only]
              │     (owner precondition checked first; throws → 503)
              ├─ loadRuntimeIdentitySources() → roster             [local files]
              ├─ per holding: resolveIdentity() → issuerId/listingId/sector
              │     exchange ladder (§5.2) → exchangeSegment | null
              ├─ build PositionValuationInput[] + CapturedRevisionRef
              │     (capturedAt = now() — labelled IRR read instant)
              ├─ measurePositionValuation(capture, positions, inProcessReaders)
              │     ├─ per resolved identity (deduplicated):
              │     │     consumeQuote()      → IPD POST /v1/quotes  [budget token]
              │     │     readIpdFreshnessStatus() → IPD GET /v1/freshness [free]
              │     └─ classification, aggregation, partial flags
              └─ project → envelope → JSON (no-store)
Browser renders: rows + totals + partial marker + sector groups + banners
```

Nothing in this path writes. The only state that changes anywhere is IPD's own quote cache, which is IPD's business and is already how every existing quote consumer behaves.

---

## 5. The four honesty-critical joins

These are where the design can quietly become dishonest, so each is specified as a rule plus a decision.

### 5.1 Identity tuple construction

Required by `validateCanonicalDhanIdentity`: `companyId` (non-empty), `securityId` = `ISIN:<12 alnum>:<series>`, `exchangeSegment` = `NSE_EQ|BSE_EQ`. Optional `isin`/`series`/`exchange` must be coherent if supplied, else `MALFORMED_REQUEST`.

Rule: a holding with a missing or malformed `securityIdentity.securityId`, or a `companyId` that is not a real IPD company id (`MANUAL:` prefix, empty), is `IDENTITY_UNRESOLVED` with **zero data calls**. It is not "NSE by default", not "try both segments", not resolved by symbol.

### 5.2 Exchange: which source may supply the segment (`DUV-2`)

This is the sharpest governance fork in the design, and it exists because of a genuine finding:

**Finding.** W13's last acceptance run reported **1 of 65 valued and 64 `IDENTITY_UNRESOLVED`** — and that was not because 64 identities are unqualified in the roster. It was because the **W09 capture row carries no exchange**, and W13 refuses to default it. The UI path is different in a material way: `G2HoldingView` carries `exchange?: 'NSE'|'BSE'` **and** `securityIdentity{isin, series}` directly from IPD's stored row. So the UI can construct the full canonical tuple for all 65 rows without any capture at all.

That is a real capability increase, and it is exactly the kind of thing that should not be adopted silently, because `w13W06IdentityHandoff.ts` explicitly refuses exchange from anything but a validated W06 listing. Adopting the stored row for the UI creates a second exchange authority.

**Recommended ladder — authoritative first, never silent:**

| Rung | Source | `exchangeSource` label | When used |
|---|---|---|---|
| 1 | Governed resolution: `resolveIdentity` → `listingId` → `listingParts().exchange` → segment | `GOVERNED_LISTING` | The holding resolves to an eligible roster listing. This is the only *authoritative* rung. |
| 2 | The stored holding row (`holding.exchange`) | `STORED_HOLDING_ROW` (`NON_AUTHORITATIVE`) | Rung 1 yields no listing. Shown in the row and in the screen's provenance line. |
| 3 | — | `UNRESOLVED` | Neither. `IDENTITY_UNRESOLVED`, zero data calls. |

Rung 2 is what makes the screen useful today; it must be **labelled on every row it applies to**, counted in the envelope (`rowsByExchangeSource`), and disclosed in a banner: "37 of 65 rows were quoted using the exchange stored on the broker row. That exchange is not a governed listing resolution." With `DUV-2` = "governed only", the screen would show 1 valued row — honest, and useless.

### 5.3 Sector (`DUV-5`)

- Join: `issuerId → roster.issuers[].sector`, built once per request into a `Map`. No per-row search, no `MAX_RESULTS` truncation.
- Unresolved identity, or an `issuerId` absent from the roster → sector `UNCLASSIFIED` with `classification: UNRESOLVED_IDENTITY | NOT_IN_ROSTER`.
- Only `status === 'ELIGIBLE'` issuers are discoverable elsewhere; for grouping, an issuer absent from the roster is still `UNCLASSIFIED` — never guessed from a symbol or a name.
- The envelope carries `rosterLabel` and `rosterDataClass`; the screen renders them verbatim. If `rosterDataClass` is `SYNTHETIC_FIXTURE`, a sector label is a fixture label, and the screen says so.
- Expected today: **1 classified row, 64 `UNCLASSIFIED`**. This must be shown, not smoothed. A sector chart with one slice and a degenerate bucket is the truthful rendering of the current data.

### 5.4 Gain/loss and cost basis (`DUV-4`)

Facts: `averageBuyPrice` is broker-stored, unvalidated, and absent from the W13 report. `storedDivergence` (`|observed − storedMarketValue|`) is **not** gain/loss and must not be relabelled as such.

**Recommended basis (Option B):** gain/loss per row = `quantity × (observed LTP − averageBuyPrice)`, computed **only** for `VALUED` rows, labelled `BROKER_STORED_AVERAGE_BUY_PRICE`, with the aggregate suppressed (`null` + `partial: true`) whenever any active row is unvalued. This is defensible because it is arithmetic on two labelled inputs with no authority claim: the observation is qualified, the basis is stated as stored, and the number is never presented as "return on investment" or as tax cost.

Alternatives for the owner: (A) no gain/loss at all — the strictest reading, since no cost-basis record exists; (C) gain/loss against the **stored market value** (i.e. `observed − stored`) — but that is `storedDivergence` and measures drift since commit, not profit, so it would need a different label entirely.

Guard: `averageBuyPrice` of `0`, negative, or absent → `gainLoss: null` with reason `COST_BASIS_MISSING`. `quantity × averageBuyPrice = 0` is **not** a 100% gain.

### 5.5 Weights (`DUV-6`)

Three weights exist and they answer different questions:

| Weight | Definition | Honest when |
|---|---|---|
| `stored.weightPct` | IPD's stored `weightPercentage` | Always — it is a labelled revision fact. |
| `observedShareOfValuedPct` | `observedMarketValue / observedTotal` | **Only** with the `OF_VALUED_SUBTOTAL` basis label, and only when not mixed-currency. Sums to 100% **of the valued part**, not of the portfolio. |
| `observedShareOfStoredPct` | `observedMarketValue / storedActiveMarketValue` | Labelled reference; mixes an observed numerator with a stored denominator, so it is a diagnostic, not a weight. |

Recommendation: display stored weight as the primary (it is complete and honest), display `observedShareOfValuedPct` as a secondary column with its basis in the header. W12 D3 already requires both weightings side by side with no silent switch — this satisfies it.

---

## 6. Honesty rules (the screen's constitution)

These are testable assertions, not prose.

| # | Rule |
|---|---|
| H1 | `null` renders as "not available" / "—" / a status word. It never renders as `0`, `0.00`, `₹0`, or an empty string that reads as zero. |
| H2 | A total is accompanied by `partial` iff `unvaluedActive > 0`. There is no code path that renders a total without its partial state. |
| H3 | `mixedCurrencies: true` → the single total is `null` and the UI shows per-currency blocks. No FX rate is invented, implied or displayed. |
| H4 | `NOT_VALUED_STALE` renders a stale badge and **no value**. D2 grants no stale concession; the screen does not invent one by showing yesterday's close as today's price. |
| H5 | Freshness is IRR's vocabulary (`SNAPSHOT | STALE | UNAVAILABLE`). `LIVE` is never produced, never inferred from "the call succeeded". |
| H6 | `storedActiveMarketValue` is always labelled "stored (revision fact)" and never called a valuation or a coverage denominator without the word "reference". |
| H7 | `observedCoverageOfStoredPct` renders with the literal word **reference**, because the W12 assessment forbids citing it as coverage. |
| H8 | Preserve the `providerQualification` wire value unchanged for compatibility, but explain it as provider-level qualification. Show each observation's source classification, timestamp(s), and freshness separately; never interpret the legacy marker as that observation's source or as a blanket claim that all quotes are synthetic/live. |
| H9 | A `RATE_LIMITED` / `notAttempted` row renders as "not attempted", distinct from "unavailable" and from "no observation exists". Three different facts, three different words. |
| H10 | The revision (`portfolioId` + `revision` + `provenanceDigest`) renders on the screen. If a refresh returns a different revision, the UI **discards** the mix, states the change, and re-renders from the new read. |
| H11 | A refresh failure leaves the previous result on screen, visibly marked "as of <earlier time>", or replaces it with an error state — never with an empty table implying an empty portfolio. |
| H12 | `readAt` (IRR read instant) and `observation.asOf` (provider instant) are shown as two different things. Neither is called "now". |
| H13 | Anything derived from a broker-stored field carries that field's name in its basis. |

---

## 7. Screen states — exhaustive

Every state has a defined render. `S0`–`S6` are load/lifecycle; `S7`–`S15` are data conditions and can co-occur.

| # | State | Trigger | Render |
|---|---|---|---|
| S0 | **No portfolio** | `/api/user-portfolios` returns an empty list | Empty state: "No portfolio is stored. Import a broker statement or enter holdings manually." No valuation read is issued. |
| S1 | **Loading (first paint)** | request in flight, nothing prior | Summary band skeleton + "Valuing N holdings…"; **stored** totals may render immediately from a prior `/user-portfolios/:id` read if the page already has one, labelled stored. No spinner that hides the portfolio name. |
| S2 | **Refreshing (result on screen)** | re-read with prior result | Prior result stays; a small "Refreshing…" indicator; **no** fields blanked. |
| S3 | **Owner context unavailable (503)** | binding carrier absent/invalid | `UnavailableState`: "The application's owner context is not established, so no portfolio data was read." No retry loop. |
| S4 | **IPD unreachable (503)** | IPC failure | "Portfolio data unavailable" naming the surface; the stored facts already held may render, marked as such. |
| S5 | **Market-data transport unconfigured** | `transportConfigured: false` | Every row `UNAVAILABLE`/`NOT_CONFIGURED`; banner explains no request was attempted; the stored columns are still shown. Not an error state — a configuration state. |
| S6 | **Rate limited (partial window)** | `rateLimited: true` | Valued rows render; `notAttempted` rows render "not attempted (request budget)"; banner states how many were attempted and offers **Continue valuation** (§7.1). |
| S7 | **Partial valuation** | `unvaluedActive > 0` | Total shown with `PARTIAL` marker + "37 of 65 active holdings are unvalued"; a compact reason breakdown (stale / unavailable / unknown / unresolved / unreadable). |
| S8 | **Complete valuation** | `unvaluedActive === 0` | Total without partial marker; W17 mode may become `ACTUAL`. |
| S9 | **Mixed currency** | `mixedCurrencies: true` | No single total; per-currency blocks; a notice that no FX rate exists. |
| S10 | **Nothing valued** | `valued === 0` | No total at all (not `₹0`); explicit "No active holding could be valued" plus per-row reasons. |
| S11 | **All inactive** | `active === 0` | W17 → `REFERENCE`; stored facts shown; "This revision holds no active positions." |
| S12 | **Post-close staleness** | mass `NOT_VALUED_STALE`, `ageSeconds` far above 900 | Banner: quotes are from the last session; IPD's D01 threshold is 900 s wall-clock with no session calendar configured, so post-close observations classify `STALE` as a **clock-basis artefact**, not illiquidity. Values suppressed per H4. |
| S13 | **Revision drift** | `revision` changed between reads | Discard merged view, reload, notice "Portfolio revision changed from 4 to 5; the view was reloaded." |
| S14 | **Refresh error with prior result** | network/transport failure mid-refresh | Prior result retained with "as of <time>" + error banner (H11). |
| S15 | **Scale: 200 holdings, prefix completed** | window plan exhausted | "Valued 25 of 200. 175 remain. [Continue]" — with the arithmetic from §9 shown to the user in one sentence, so the wait is explained rather than mysterious. |
| S16 | **Manual portfolio** | every row `MANUAL_PERSONAL_ENTRY` | Whole-screen notice: manual entries carry no governed security identity, so they cannot be quoted. Values shown as `null`. |

### 7.1 The auto-on-open + button refresh model

Owner's decision: auto-refresh on open, then a button.

- Auto-read fires **once** per mount. React's `StrictMode` double-invokes effects in development, so the client **must** single-flight the request (a `useRef` guard, the pattern already used in `PersonalPortfolio` / `BrokerImportCommit`), and the server should coalesce per `portfolioId` to protect against two tabs.
- The button re-issues the same read. It does **not** force a vendor refresh: IPD's cache decides. Re-opening within 900 s costs **zero** vendor calls because IPD returns `SKIPPED_FRESH` for every scope. There is no `forceRefresh` on the quote path and none should be invented (`DUV-7`).
- The button is disabled while a read is in flight, with the elapsed time visible after 3 s so a slow window is not mistaken for a hang.
- Auto-refresh is a **spend** decision at 200 holdings. §9 gives the arithmetic; `DUV-8` records the alternative (stored-only on open, valued only on explicit click).

---

## 8. Call, window and cache arithmetic

### 8.1 Per-read cost, per-identity path (today's path — what ships first)

Let `N` = active, identity-resolved holdings; `D` = distinct canonical identities (dedup applies across positions of one security — W13 already dedups, but two rows of the same security in one portfolio are two positions and one identity, so `D ≤ N`).

| Quantity | N = 65 | N = 200 |
|---|---|---|
| IPD HTTP calls (quote + freshness) | `2N` = 130 | `2N` = 400 |
| Vendor **budget tokens** (`tryAcquire`) | `N` = 65 | `N` = 200 |
| 60 s windows at 60 tokens/window | `ceil(65/60)` = 2 | `ceil(200/60)` = 4 |
| Wall-clock floor if fully budget-bound | ~2 min | ~4 min |
| Serialised round-trips at concurrency 4 | 130/4 ≈ 33 | 400/4 = 100 |
| First read of a fresh process, warm cache | 0 vendor calls | 0 vendor calls |
| Repeat read within 900 s | 0 vendor calls, 0 tokens | 0 vendor calls, 0 tokens |

**The observed reality is worse than the budget.** W06 at 20 identities (40 vendor calls) per 60 000 ms still had **37 of 65 refused**, with `contacts 1–28 served`. So the binding constraint sits **below** IPD's 60/min limiter — it is vendor-side, per-run. Design consequence: never plan to 60 per window. Plan to **25 identities (50 calls) per window with headroom**, and treat refusals as an expected outcome that the UI must render honestly rather than an exception to retry.

### 8.2 Cache behaviour (IPD's, not IRR's)

- Capacity **256** entries — `DhanBoundedCache(256)`. One 200-holding portfolio occupies ~78% of it. A second portfolio, or heavy `Watchlists` / instrument-page use, evicts entries, and the next open re-pays for them.
- Entries are keyed by full identity, so the same holding read from two surfaces does not double-spend.
- Classification is always from the observation's own `asOf`. Re-reading never refreshes a value's age. This is what makes the "free re-open" claim honest: the second open inside 900 s returns the same instant, not a new one.
- **IRR may not add a cache.** The boundary's test suite asserts the absence of TTL idioms. Any "IRR cache" proposal must be refused on that ground alone.

### 8.3 The 900-second consequence, stated plainly

A daily-use screen will mostly be opened **outside** the 15-minute D01 window. That means the *first* open of a session is a full-price read: 65 tokens for 65 rows, 200 for 200. Auto-refresh on open therefore means auto-**spend** on open. `DUV-8` is the owner's call:
- **(a)** auto on open, full price, as requested;
- **(b)** stored-only on open, valued on click (cheapest, one extra interaction);
- **(c)** auto on open but capped at one window per open (25 identities), remainder on click — **recommended for 200 holdings**, and identical to (a) at 65 holdings.

### 8.4 Batching — why it is the lever, and why IRR cannot pull it alone

Vendor quote requests are **array-capable per segment**: `buildQuoteRequestBody` groups instruments into `{NSE_EQ:[ids], BSE_EQ:[ids]}`. Two segments ⇒ a 200-holding portfolio is **2 requests**, or ~4 if the vendor imposes a per-request instrument cap (not verified here — must be measured, not assumed).

But **IPD `/v1/quotes` accepts exactly one security per request**, and IRR `POST /api/dhan/quotes` validates one identity. So batching is **not an IRR change**. It requires:
1. an IPD route accepting an array of identities per segment,
2. a response that still yields per-identity provenance, freshness and quality state (otherwise per-row honesty is lost — a batch must not widen one identity's failure into another's value),
3. an IRR boundary method (`consumeQuotesBatch`) that preserves the existing one-entry-per-identity contract.

Until all three exist, the honest thing is the interim window plan. **This is the single most important cross-repo finding in this design:** the owner's "increasing the call" ambition is blocked outside IRR.

### 8.5 Latency budget (indicative, loopback)

| Component | Estimate |
|---|---|
| IPC holdings read | 10–50 ms |
| Roster load + join (65–200 rows) | 5–20 ms |
| Per identity: IPD quote (cached) | 2–10 ms |
| Per identity: IPD quote (vendor) | 100–600 ms, dominated by vendor |
| Per identity: IPD freshness (always cache-local) | 2–8 ms |
| 65 identities, all cached, concurrency 4 | < 1 s |
| 65 identities, all vendor, concurrency 4 | 3–10 s |
| 200 identities, all vendor, 4 windows | > 4 min |

---

## 9. Test strategy

### 9.1 Unit — pure logic (no I/O, no React)

`portfolioValuationView` projection and `valuationPresentation`:

| Area | Cases |
|---|---|
| Identity tuple | canonical constructed from `securityIdentity` + exchange ladder rung 2; `MANUAL:` companyId → `IDENTITY_UNRESOLVED`, zero calls; missing `securityIdentity` → unresolved; incoherent `isin`/`series` → refusal, never repair |
| Exchange ladder | rung 1 wins over rung 2; rung 2 labelled `STORED_HOLDING_ROW`; no rung → unresolved; **assert no default segment string literal exists** |
| Sector join | bulk map lookup; absent issuer → `UNCLASSIFIED`; excluded issuer → `UNCLASSIFIED`; roster data class carried |
| Partial totals | `unvaluedActive = 0` → no marker; `> 0` → marker + count; nothing valued → `null`, never `0`; mixed currency → `null` |
| Gain/loss | valued + basis → computed; unvalued → `null`; `averageBuyPrice = 0` → `COST_BASIS_MISSING`, **not** a 100% gain; aggregate `null` when partial |
| Weights | three bases labelled distinctly; `observedShareOfValuedPct` sums to 100 only over valued rows |
| Mode | `selectPortfolioMode` fed real coverage → `DEGRADED` at 28/65; `ACTUAL` only at full coverage |
| Row ordering | deterministic; stable across reads; no reordering by value (a user looking for a holding must find it where it was) |

### 9.2 Contract — the route

- `POST` accepted; `GET`/`PUT`/`DELETE` → `405` with `Allow: POST`; never a write.
- Missing/invalid `portfolioId` → `400`, no IPD read issued (assert the port factory was never called).
- Owner context not established → `503` before the port is constructed.
- IPD failure → `503`, never a partial envelope presented as complete.
- Response contains no token, no daemon URL, no `trace`, no raw vendor payload (source-contract assertion, in the style of `quoteConsumptionBoundary.test.ts:800`).
- `isOwnerScopedApiPath('/api/investment/valuation')` → `true` (no wildcard CORS).
- **Call-count assertion:** with a fixture transport and 65 rows, assert exactly `65` quote reads and `65` freshness reads; with duplicate identities, assert dedup (`< 65` and equal to the distinct count). This is the "boundary-respected" style assertion W06 uses (`calls == 2 × attempted`) and it is what stops a future refactor from silently fanning out.

### 9.3 Presentation

- Each of S0–S16 renders its defined state; a table of state → expected text is the test.
- Partial marker presence is asserted by text, not by colour.
- `null` never renders `0`/`₹0`/`0.00` anywhere on the page — a single regex assertion over the rendered DOM for a null-valued fixture.
- Stale row: badge present, value absent.
- Rate-limited row: the words "not attempted" appear and "unavailable" does not.
- Revision drift: two reads at different revisions never render combined.

### 9.4 Repository gates (these *will* fail if forgotten)

| Gate | Consequence of a new route |
|---|---|
| `w18SurfaceInventory.test.ts` | **Fails** until `App.tsx`, `routes.ts` and `w18SurfaceInventory.ts` agree on the new path, its label, disposition, source and tests. |
| `scripts/verify-browser-bundle.mjs` (`npm run build`) | Fails if `src/` imports anything from `server/`. The typed client must declare its own mirrors. |
| `tsconfig.investment-server.json` | New server files under `server/investment/**` must typecheck; new `server/market-data` deps may require adding to `tsconfig.replay-server.json`'s `include`. |
| `npm test` | Vitest collects `src/**`; `tests` must be colocated per existing convention. |

### 9.5 What is deliberately **not** tested automatically

Live vendor behaviour. No test in this plan contacts Dhan. Live qualification stays a scripted, owner-authorised, evidence-package activity. The design's job is to make the screen's honesty provable without a vendor call.

---

## 10. Phased plan

Effort is engineer-days for one engineer familiar with the repo; it excludes review and deployment.

### Phase 0 — Decisions (0.5 d, blocking)

Owner answers `DUV-1` … `DUV-8`. Without `DUV-2` the screen has no exchange source; without `DUV-4` there is no gain/loss; without `DUV-8` there is no refresh policy. **No code is written before these are answered**, because three of them change the shape of the response envelope.

### Phase 1 — Server composition, no UI (2–3 d) · depends on DUV-2, DUV-4

1. `server/investment/portfolioValuationView.ts` — read view, resolve identity, exchange ladder, sector join, build inputs, call the engine, project.
2. `server/investment/portfolioValuationReaders.ts` — **in-process** `RevisionCoverageReaders` over `consumeQuote` + `readIpdFreshnessStatus`, with the dedup map the CLI path already relies on.
3. `server/investment/portfolioValuationTransport.ts` — the route, fail-closed, `no-store`.
4. Mount in `executive-transport.ts` (exact path, before the disposition mount).
5. Unit + contract tests (§9.1, §9.2), including the call-count assertion.
- **Exit test:** a synthetic fixture portfolio of 3 holdings (valued / stale / unresolved) produces a correct envelope through the route, with zero vendor calls.

### Phase 2 — The screen (2–3 d) · depends on Phase 1

6. `api/portfolioValuation.ts` (typed mirrors).
7. `valuationPresentation.ts` (pure) + its tests first.
8. `PortfolioValuationPage` + summary + table + banners.
9. `routes.ts`, `navigation.ts`, `App.tsx`, **`w18SurfaceInventory.ts`** and the disposition record — in the same change, or the suite goes red.
10. Presentation tests (§9.3), including the "no zero for null" DOM assertion.
- **Exit test:** all sixteen states render, with the partial marker correct in each.

### Phase 3 — Daily-use polish (1–2 d)

11. Window plan and the **Continue valuation** path (S6/S15) — the only thing that makes 200 holdings usable on the interim path.
12. Revision-drift handling (S13), refresh-single-flight, elapsed indicator.
13. Per-portfolio panel on `/user-portfolios/:id`, feeding real coverage into `selectPortfolioMode` so that page stops being permanently `REFERENCE`.
14. Accessibility: partial marker is text, not colour; table headers carry basis labels; screen-reader summary of the partial state.

### Phase 4 — 65-holding live shakeout (0.5–1 d, owner-driven)

15. First real read against `DHAN_PORTFOLIO` rev 5. Record: how many valued, how many refused, elapsed, and whether the window plan behaved as designed.
16. File the numbers in an evidence note. **No acceptance claim is made from a screen read**; the package remains the acceptance path.

### Phase 5 — Batching (blocked on IPD; design only here, 3–5 d IRR side)

17. Cross-repo proposal: IPD array quote route + per-identity response fidelity.
18. IRR `consumeQuotesBatch` preserving the one-entry-per-identity contract.
19. Re-run the call-count test: 200 holdings → ≤ 4 vendor requests.
- **This phase cannot start until IPD ships the array route.** Stated as a dependency, not a plan.

### Dependency graph

```
Phase 0 ──┬─> Phase 1 ──> Phase 2 ──> Phase 3 ──> Phase 4
          │                              │
          └─ DUV-2 exchange              └─ needs Phase 1 envelope stable
             DUV-4 cost basis
             DUV-8 refresh/spend
                                   IPD array route ──> Phase 5  (external)
```

---

## 11. Decision register — reserved to the owner

| ID | Question | Options | Recommendation | Consequence of deferring |
|---|---|---|---|---|
| **DUV-1** | Where does the screen live? | (a) new `/valuation`; (b) new `/portfolio/valuation` — **blocked**, `/portfolio/*` is claimed by `PortfolioWorkspace`; (c) a panel on `/user-portfolios/:id` only | (a), plus (c) in Phase 3 | Phase 2 cannot start; W18 inventory cannot be written |
| **DUV-2** | Which source may supply `exchangeSegment`? | (a) governed listing only; (b) governed, then stored holding row (labelled `NON_AUTHORITATIVE`); (c) stored row only | **(b)** — the ladder in §5.2 | (a) ⇒ 1 of 65 valued, screen useless today; (c) ⇒ a second exchange authority with no authority trace |
| **DUV-3** | Route verb | (a) `POST /api/investment/valuation`; (b) `GET` | (a), matching `POST /api/dhan/quotes` (a read that spends) | Blocks Phase 1 transport |
| **DUV-4** | Cost basis for gain/loss | (a) none; (b) stored `averageBuyPrice`, `VALUED` rows only, aggregate suppressed when partial; (c) observed − stored (that is `storedDivergence`, needs a different label) | **(b)** | (a) drops a requested feature; (c) mislabels drift as profit |
| **DUV-5** | Sector grouping when the roster classifies almost nothing | (a) show `UNCLASSIFIED` as a first-class bucket with `rosterDataClass`; (b) hide sectors until qualification improves | (a) | (b) removes a requested feature; (a) shows an honest, degenerate chart |
| **DUV-6** | Which weight(s) | (a) stored only; (b) stored + observed share of valued subtotal, both labelled; (c) observed share of stored total | (b) — satisfies W12 D3 without a silent switch | Blocks the table columns |
| **DUV-7** | Force a vendor refresh from the screen? | (a) no — IPD's cache decides; (b) add a force flag | (a) | (b) would need an IPD change and would make the button spend by design |
| **DUV-8** | Refresh/spend policy at scale | (a) auto on open, full price; (b) stored-only on open; (c) auto on open capped at one 25-identity window, remainder on click | **(c)** — identical to (a) at 65 holdings, survivable at 200 | Blocks Phase 3; a wrong choice spends vendor budget on every page open |
| **DUV-9** | Is the screen a *valuation authority* or a *view*? | (a) view only, cites the package; (b) the screen's numbers become acceptance evidence | **(a)** — no acceptance claim may come from a screen read | (b) would create a second acceptance path and would need W12/W13 amendment |
| **DUV-10** | Do we pursue IPD batching? | (a) yes, file the cross-repo proposal now; (b) wait for 200 holdings to be real | (a) — the lead time is on IPD's side | At 200 holdings, every open costs 4 windows until IPD ships |

---

## 12. Risks

| # | Risk | Likelihood | Effect | Mitigation |
|---|---|---|---|---|
| R1 | The screen's numbers are read as acceptance evidence | High | Governance dilution; a screen read is not a package | `DUV-9`; every surface states "view, not evidence"; `providerQualification` always visible |
| R2 | Vendor refusals make the screen look broken | High | User loses trust in a correct refusal | S6/S7 render refusals as a first-class outcome with counts and a Continue action; never a retry loop |
| R3 | Exchange rung 2 is quietly treated as governed | Medium | A second, unlabelled authority appears | `exchangeSource` on every row + `rowsByExchangeSource` in the envelope + a disclosure banner |
| R4 | Gain/loss is read as return on investment / cost basis for tax | Medium | Financial misstatement | Basis label on the column header and the aggregate; `COST_BASIS_MISSING` rather than a zero |
| R5 | 200 holdings exceed the 256-entry quote cache | Medium | Second open re-pays; latency doubles | No IRR-side cache; document the capacity; raise with IPD if it bites |
| R6 | Post-close `STALE` looks like a data fault | High (daily) | User thinks the feed is down | S12 banner explaining the clock basis; this is a known, documented artefact |
| R7 | The auto-on-open read becomes a budget sink | Medium | Vendor spend on every page open | `DUV-8` option (c); window plan; elapsed indicator |
| R8 | Sector view with 64/65 `UNCLASSIFIED` is judged "broken" | High | Feature looks worthless | `DUV-5`; state the roster shortfall in words beside the grouping; link to Identity Coverage |
| R9 | A future refactor removes the dedup and doubles calls | Medium | Silent 2× spend | The call-count contract test (§9.2) |
| R10 | Revision changes mid-read | Low | Mixed-revision table | S13 discard-and-reload |
| R11 | W18 lock-step is forgotten | Medium | Red build | Explicitly in Phase 2 step 9 and §9.4 |
| R12 | `MANUAL:` rows are mistaken for holdings that should value | Medium | Confusion on `/personal-portfolio` | S16 whole-screen notice; those rows never render a value |

---

## 13. What this design deliberately does **not** do

- It does not change `positionValuation.ts`, `quoteConsumptionBoundary.ts`, `dhanRevisionCoverage.ts`, `w20MonetaryCoverageGate.ts`, or any W06/W12/W13/W20 record.
- It does not set θM, any threshold (θI/θF/θA), any numeric percentage, or any multiplier.
- It does not add stale-concession behaviour (D2 forbids it).
- It does not add a cache to IRR, a refresh trigger to IPD, or a write anywhere.
- It does not claim coverage. The screen reports; the package proves.
- It does not resolve roster qualification. It renders its current state honestly, including when that state is "1 of 65".

---

## Appendix A — Verified code references

| Fact | Location |
|---|---|
| Owner-scoped prefixes (no wildcard CORS) | `frontend/server/executive-transport.ts:705-715` |
| Loopback bind constant | `frontend/server/executive-transport.ts:720` |
| Investment route mounts, exact-path pattern | `frontend/server/executive-transport.ts:906-960` |
| Batch quote precedent (`GET /api/watchlists/:id/quotes`) | `frontend/server/executive-transport.ts:1144-1155`, `server/watchlists/watchlists-quotes.ts` |
| Single-identity quote route | `frontend/server/market-data/dhanMarketDataRoutes.ts:568-640` |
| `consumeQuotes` / `consumeQuote` | `frontend/server/market-data/quoteConsumptionBoundary.ts:855` / `:1164` |
| Batch concurrency bounds | `…/quoteConsumptionBoundary.ts:119-121` |
| No-TTL assertion | `…/quoteConsumptionBoundary.test.ts:800` |
| Quote/historical views | `…/quoteConsumptionBoundary.ts:395-423`, `:181-290` |
| W13 engine + vocabulary | `frontend/server/investment/positionValuation.ts:41-192` |
| W13 aggregation / partial flag | `…/positionValuation.ts:370-420` |
| `CapturedRevisionRef` validation | `frontend/server/market-data/dhanRevisionCoverage.ts:237-260` |
| `MAX_COVERAGE_ROWS = 5000` | `…/dhanRevisionCoverage.ts:69` |
| HTTP self-readers (CLI path, **not** the UI path) | `frontend/server/market-data/w06CoverageHandoff.ts:717-790` |
| `capturedAt = now()` precedent | `…/w06CoverageHandoff.ts:1092-1095` |
| Exchange refusal rule in the capture handoff | `frontend/server/investment/w13W06IdentityHandoff.ts:419-470` |
| `G2PortfolioView` / `G2HoldingView` | `frontend/server/user-portfolio/userPortfolioContract.ts:249-349` |
| Portfolio view provider | `frontend/server/investment/sources.ts:245-260` |
| Identity provider (per-holding) | `frontend/server/investment/holding-identity-transport.ts:68-100` |
| Sector on the roster | `iips-platform/src/investment/identity/types.ts:186-200` |
| `CompanyMatch.sector`, search bounds | `frontend/server/investment/companyDirectory.ts:33-60, 232-246` |
| Exchange → segment mapping | `frontend/server/market-data/dhanCanonicalIdentity.ts:41-43` |
| Canonical identity validation | `…/dhanCanonicalIdentity.ts:134-215` |
| D01 freshness view shape | `frontend/server/market-data/dhanFreshnessRoutes.ts:124-190` |
| IPD limiter 60/60 s, concurrency 8, cache 256 | `node_modules/iips-production-market-data/.../dhan_market_data_service.js:718-733` |
| Cache capacity / classification by `asOf` | `…/dhan_operational_controls.js:16-60` |
| `tryAcquire` sites (quote/historical/probe only) | `…/dhan_market_data_service.js:1357,1737`; `…/dhan_operational_controls.js:334` |
| Array-capable vendor quote body | `…/dhan_api_client.js:253-269` |
| IPD routes (1 security per quote) | `…/dhan_market_data_http.js:46-56, 467-490` |
| D01 threshold 900 s | `…/freshness_evaluator.js:9` |
| W17 mode semantics (reused) | `frontend/src/features/user-portfolios/portfolioMode.ts:22-160` |
| W18 lock-step test | `frontend/src/app/w18SurfaceInventory.test.ts:63-95` |
| Vite `/api` proxy | `frontend/vite.config.ts:15-18` |

## Appendix B — Closed vocabularies the screen must not extend

- **W13 status**: `VALUED | IDENTITY_UNRESOLVED | OBSERVATION_UNREADABLE | OBSERVATION_MISSING | NOT_VALUED_STALE | NOT_VALUED_UNAVAILABLE | NOT_VALUED_UNKNOWN | NOT_VALUED_STATUS_UNREADABLE | POSITION_INACTIVE`
- **Quote consumption outcome**: `CURRENT | STALE | UNAVAILABLE | UNMAPPED | MALFORMED_IDENTITY`
- **IRR freshness**: `SNAPSHOT | STALE | UNAVAILABLE | LIVE` (the screen never emits `LIVE`)
- **W17 mode**: `ACTUAL | REFERENCE | DEGRADED`
- **Identity resolution state**: `RESOLVED | AMBIGUOUS | UNMATCHED | INELIGIBLE | OUT_OF_SCOPE_SECURITY | STALE_REFERENCE | REJECTED_MALFORMED_ISIN | ISSUER_KEY_CONFLICT | AMBIGUOUS_LISTING`

A new status word on this screen is a design change, not a presentation detail.
