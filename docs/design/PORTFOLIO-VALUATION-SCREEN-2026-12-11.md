# Portfolio Valuation Screen — Design for Review

| Field | Value |
|---|---|
| **Document ID** | `PORTFOLIO-VALUATION-SCREEN-2026-12-11` |
| **Revision** | **R8** — 2026-12-11 (UTC). Instrumentation corrected; ring-retention precondition added. See the revision log below. |
| **Date** | 2026-12-11 (UTC) |
| **Repository** | `ramkivs/iips-review-recovered` (IRR) |
| **Branch** | `arena/89059f91-iips-review-recovered`, based on `c57fc3f9` |
| **Status** | **DESIGN ACCEPTED (2026-12-11) — R8, content commit `9614d6a6`.** Design acceptance authorizes progression to the **governed implementation-planning stage** only. It does **not** authorize quote batching, freshness batching, any change to W06/W12/W13/W20 acceptance gates, or any application change. No code was written for this design. See §18. |

## Revision log

| Rev | Date | Change |
|---|---|---|
| R1 | 2026-12-11 | First issue. |
| R2 | 2026-12-11 | Targeted revision answering an external design review. Adds a continuation contract (§11), separates valuation status from quote/execution outcomes (§12), corrects the rate-limit arithmetic and records two unresolved evidence conflicts (§8.1, §8.6), fixes the `rowsByExchangeSource` contract omission (§4.3), adds the exchange containment prohibition (§5.2), strengthens gain/loss qualification (§5.4), adds the post-market five-way presentation (§7.2), corrects the ordinal row-identity defect (§4.3, G11), records the `averageBuyPrice` type/runtime mismatch (G12), and adds three independently testable acceptance criteria (A15–A17). |
| **R3** | 2026-12-11 | **Batching analysis corrected.** Establishes from IPD source that D01 freshness is **cache-peek only** and consumes no vendor token, resolving Q2 and correcting R2's own "possibly understated by half" caveat. Separates quote batching from freshness batching (§8.4, R18), replaces the `≤ 4 vendor requests` target with separate quote/freshness accounting, adopts the six-point per-identity evidence checklist as A18, adds A19 for partial-failure isolation, states explicitly that fewer requests do not remove throttling, and adds §17 distinguishing what works today from what acceptance needs from what scaling needs. |
| **R4** | 2026-12-11 | Expands A19 from positional misalignment to the full **nine-case batch-integrity matrix** (B1–B9: missing, duplicate, unexpected, partial, malformed, freshness-absent, out-of-order, short, batch-level) in §8.4.4. Audits every occurrence of "vendor call" and "400" to confirm no text calls all 400 requests vendor calls; annotates the one quoted runbook figure whose own wording blurs the distinction. No change to the accounting conclusions of R3. |
| **R5** | 2026-12-11 | Splits A19 's B9 into **B9a** (no fabricated per-identity success — a batch failure may not be back-filled from a prior read or from `stored.currentPrice`), **B9b** (no cross-batch contamination — a failed batch leaves no state that alters the next), and **B9c** (failure not sticky across reads). No other change. |
| **R6** | 2026-12-11 | Adds **§8.4.5** specifying how B9b and B9c are tested: freeze the clock, the `rng` jitter source and id minting; compare the canonical response **and** observable state (cache contents, coalescer `pendingCount`). Confirms from source that `DhanRequestCoalescer` deletes its key in `.finally()` and that `withBoundedRetry` caches nothing on failure — both now **asserted, not assumed**. Renumbers the throttling subsection to §8.4.6. |
| **R7** | 2026-12-11 | Completes the B9b/B9c test specification: each run gets **independently constructed** clock/rng/id-minter instances from the same seed (a shared stateful generator would differ despite equivalent behaviour); B9b is defined as comparing **the subsequent read after a failed batch** against the same read in a clean control run; `pendingCount` is asserted with no concurrent request in flight; and dispatch is proven from IPD's W24 ring via `WORK_START` vs `WORK_JOIN` vs `CACHE_HIT`, since `pendingCount === 0` cannot distinguish a join from a fresh execution. |
| **R9** | 2026-12-12 | **Corrects §0's premise.** Documents that `main` now carries a *second*, independent portfolio-valuation composition (W-30: `GET /api/user-portfolios/:id/valuation`, mounted on Personal Portfolio and Broker Import) which landed after design acceptance and which this document never described. Adds the side-by-side comparison and points reconciliation at the increment plan §13. No design decision in this document is changed by it; the two open questions it exposes (weights, spend posture) are recorded as `DUV-14`/`DUV-15` there rather than decided here. |
| **R8** | 2026-12-11 | **Corrects the instrumentation claim.** R7 said `WORK_START` proves dispatch; it proves only work-item creation — a work item can be created and blocked at the limiter. The ladder is now explicit: `ATTEMPT_START` proves an attempt was *initiated* (emitted only on cache miss, immediately before `orchestrator.refresh`), but the limiter is consulted *inside* `refresh`, so only `ATTEMPT_START` + a non-rate-limited `ATTEMPT_END` establishes vendor transport. `WORK_JOIN` is read as coalescer joining only. `CACHE_HIT` is accepted only with a genuine prior success and its provenance. Adds the **ring-retention precondition** — the ring is bounded and evicting, so silence is not proof; `evictedCount`, `resetCount`, `nextSequence` and id-based correlation must be checked, and an inconclusive observation fails as inconclusive. |

**What R2 does not do:** it does not resolve contradictory evidence. Where two records disagree, both are carried and marked (see §8.6 and §13).
| **Requested by** | The owner, 2026-12-11: a daily-use screen that opens on the whole portfolio with market value, per-position freshness, weights, sector grouping, gain/loss against stored cost, and a total that is explicitly labelled partial when any active position is unvalued. |
| **Owner scoping answers** | refresh = auto on open **and** a button · scope = full dashboard (value, freshness, weights, sector, gain/loss) · batching = **ship on the existing one-call-per-identity path now, design batching as the follow-on target** · depth = design + phased plan + test strategy |

This document is a **proposal**. Every place where it would need to change a governance record, a certified contract, a vendor-spend posture, or an authority rule, it **stops and presents options** rather than deciding. Those points are collected in §14 as a numbered decision register (`DUV-1` … `DUV-13`).

---

## 0. The one-sentence finding

IRR already contains a complete, honest valuation engine and a complete quote-consumption boundary; the work is composition and presentation, plus four small honesty-critical joins (exchange, sector, cost basis, revision binding) — and the only part that cannot be solved inside IRR at all is vendor-call batching, which lives in IPD.

> **CORRECTION (R9, 2026-12-12).** As first issued this section said IRR had "**no route and no screen** connect them to a portfolio". That was true when written (design acceptance `26e660d7`, 2026-12-11) and is **no longer true of `main`**. Two compositions now exist and they must not be confused:
>
> | | **W-30 Sourced Valuation** (on `main`) | **Portfolio Valuation Increment 1** (branch `arena/89059f91-…`) |
> |---|---|---|
> | Origin | `a095e44f`, refined by PR #750 (`9fc4840c`) | `55de2a90` … `aaa8ca42`, merged up to `main` at `4b4de886` |
> | Route | `GET /api/user-portfolios/:portfolioId/valuation` | `POST /api/investment/valuation` |
> | Screen | `W30SourcedValuation` on Personal Portfolio + Broker Import commit | `PortfolioValuationPanel` on `/user-portfolios/:portfolioId` |
> | Weights | emits `storedWeightPercentage` | **absent** (`NOT_EMITTED_DUV_12_UNDECIDED`) |
> | Spend posture | `GET`, **operator-pressed since 2026-12-12** (`DUV-15`); previously fetched on mount | `POST`, only on an explicit operator press (`DUV-3`) |
> | Scope (`DUV-14`) | **post-import confirmation** | **daily portfolio valuation** |
> | Exchange ladder | stored row only | governed → stored row → unresolved (`DUV-2`) |
>
> Both call the same `measurePositionValuation`; `positionValuation.ts` is byte-identical on both (`d8fbe784…38aec63`).
>
> **Reconciliation decided 2026-12-12** (increment plan §13.5): `DUV-14` keeps **both** surfaces with the documented scopes above rather than merging or retiring either, and `DUV-15` makes W-30's read **operator-initiated**, removing the on-mount fetch so the two surfaces no longer hold contradictory spend postures. Each surface now states its own scope on screen. This document remains the design of record for the **Increment 1** screen; it never described W-30.

---

## 1. Objective and acceptance

### 1.1 Objective

One screen, reachable from global navigation, that answers "what is my portfolio worth right now, and how much of that answer is actually known?" in a single view, on demand, without a script.

### 1.2 Acceptance criteria for the screen (proposed)

| # | Criterion |
|---|---|
| A1 | Opening the screen performs exactly one valuation read for the default portfolio and renders every active holding, with no script, no file, and no operator step. **Default selection is defined in `DUV-11`** (R2): the route requires a `portfolioId`, so the screen resolves it from `/api/user-portfolios`, names the portfolio on screen, and allows switching. |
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
| **A15** | **Continuation is revision-safe.** A continuation request is addressed by a **revision-scoped, ordinal-free holding key**; it may never attach a prior read's valuation to a different holding. No cross-revision reuse is possible. Proven by test, not by inspection — see §11. |
| **A16** | **Rate-limit safety is evidenced, not assumed.** The system counts *attempted*, *served*, *refused* and *not-attempted* identities separately and never presents an unverified cap as a capacity. Proven by test against the boundary, and by the Phase 4 measurement — see §8.6. |
| **A17** | **Valuation status, quote outcome and execution status are three separate fields**, drawn from three separate closed vocabularies, and no UI copy collapses them into one word — see §12. |
| **A18** | **(R3) Per-identity evidence survives batching.** Any batched quote or freshness path establishes PE1–PE6 (§8.4.3) independently for every requested identity. If it cannot, batching is not adopted. |
| **A19** | **(R5) Partial failure cannot contaminate a sibling, and batch failure cannot fabricate or persist.** Every one of the nine batch-integrity cases in §8.4.4 (B1–B9) preserves correct attribution for every **unaffected** holding. A batch-level failure degrades to N explicit per-identity absences — never one error standing for all, **never** a fabricated success (B9a), **never** state that alters the next batch (B9b), and **never** failure that sticks across reads (B9c). B9c's evidence is read from a **bounded, evicting** diagnostic ring, so conclusion from silence requires `evictedCount`/`resetCount` unchanged and id-based correlation (§8.4.5). |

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
| `W12-VALUATION-METHODOLOGY-TECHNICAL-DESIGN-2026-11-23` §10–§13 | Section K reconciliation: gross exposure is `\|qty\|×ltp`, unrounded; rounding is presentation-only; `C`/`t` alignment unselected; W12/W13/W20/IPD responsibility split. |
| `docs/snapshot-to-live-runbooks/05-W06.md` §9 | Pacing 20 identities (the runbook says "40 vendor calls"; per §13 Q2 that is 20 vendor tokens + 40 IPD HTTP calls) / 60 000 ms still drew refusals: **28 contacts served**, and **35 or 37** refused of 65 — the runbook line says "35 of 65" while citing `contacts 1–28 served, 29–65 refused`, which is 37. See §13 Q1; this document quotes neither as fact. A refusal consumes the allowance it was refused on. **Pacing is not the fix.** |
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

At 200 active holdings the current per-identity path needs **400 IPD HTTP calls** — 200 quote + 200 freshness (§8.4.1) — of which only the 200 **quote dispatches** consume vendor budget tokens. That is **more than three 60-second windows** of vendor budget, and the observed refusal rate suggests the vendor gives up well before 60 per minute (§8.1, §13 Q1). The 200 freshness requests cost no vendor budget but are still 200 IPD round-trips. Without a window plan, "200 holdings" means a four-minute screen that fails partway. **R3 note:** this gap is not closed by quote batching — see §8.4.1.

### G10 — Nothing renders "partial" at portfolio level

`observedTotalIsPartial` exists in the report but no surface shows it. The requested screen's central honesty requirement (A4) has a data source and no presentation.

### G11 — **No stable per-holding identifier exists** (found during R2 review)

`G2HoldingView` (`userPortfolioContract.ts:325-349`) carries **no holding id**. Its identifying-adjacent fields are `symbol`, `companyId`, `isin`, `exchange`, `securityIdentity`, `sourceBroker`, `lineageDigest` — and none is guaranteed unique within a portfolio. Two lots of the same security are two rows with identical `symbol`/`companyId`/`isin`/`exchange` and can share `lineageDigest`.

Consequence: any "holding key" the screen invents is **positional**. R1's envelope used `rowId: "holding:DHAN_PORTFOLIO:0031"` and `holdingIndex: 30` as if it were an identity. An ordinal is exactly what changes when a revision inserts, removes or reorders a row, so a continuation keyed on it can silently attach revision *N*'s valuation to a *different* holding at revision *N+1*.

This is a defect in the R1 document, not in the code. §11 replaces the key with a **composed, revision-scoped key** and states plainly what it can and cannot guarantee.

### G12 — `averageBuyPrice` is declared mandatory but validated as optional (found during R2 review)

`G2HoldingView.averageBuyPrice` is `readonly averageBuyPrice: number` (`userPortfolioContract.ts:332`), while the request validator uses `isOptionalNumber` for the same field (`:539`), so **absent is reachable at runtime** and the declared type does not admit it.

A consumer that trusts the type will never test for absence, and `undefined` flowing into arithmetic yields `NaN` — which, if rendered, is neither a value nor an honest `null`. R1's §5.4 guard is therefore correct but **must be implemented as a runtime check, never as a type-level one**. The contract itself is inconsistent and should be reconciled by its owner; that reconciliation is outside this design (see §13, Q5).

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
  // R2: the aggregate that §5.2 and R3 both cite as the control for risk R3. It was named in
  // prose and missing from the contract. Every row's exchangeSource must appear here exactly once.
  "rowsByExchangeSource": [
    { "exchangeSource": "GOVERNED_LISTING",   "authoritative": true,  "rows": 1,  "valued": 1 },
    { "exchangeSource": "STORED_HOLDING_ROW", "authoritative": false, "rows": 64, "valued": 27 },
    { "exchangeSource": "UNRESOLVED",         "authoritative": false, "rows": 0,  "valued": 0 }
  ],
  "providerQualification": "SYNTHETIC_ONLY_NOT_LIVE_QUALIFIED",
  "read": {
    "transportConfigured": true, "rateLimited": true,
    "concurrency": 4,
    // R2: the three counts are kept apart. "Attempted" is what cost the user; "served" is what
    // produced a value; "notAttempted" is what the boundary refused to send at all.
    "quoteCallsAttempted": 50, "freshnessCallsAttempted": 50,
    "identitiesAttempted": 25, "identitiesServed": 18,
    "identitiesRefused": 3, "identitiesNotAttempted": 4,
    "windowPlan": { "identitiesThisRead": 25, "identitiesRemaining": 40 },
    // R2: the continuation handle. See §11 — revision-scoped, ordinal-free, opaque to the browser.
    "continuation": { "available": true, "token": "opaque…", "issuedForRevision": 5,
                      "expiresAt": "…" }
  },
  "rows": [
    {
      // R2: NOT a holding id and never presented as one. It is `holdingKey` = a revision-scoped,
      // composed key. `ordinal` is carried SEPARATELY and labelled as positional. See G11 and §11.
      "holdingKey": "r5:sha256:6f1c…",        // revision 5 + composed fingerprint of the row
      "ordinal": 30,                           // POSITIONAL. Changes when the revision changes.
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
        // R2: THREE INDEPENDENT DIMENSIONS. See §12. Exactly one valuation status (closed W13 set),
        // exactly one quote outcome (closed boundary set), exactly one execution status.
        "status": "NOT_VALUED_UNAVAILABLE",
        "observedMarketValue": null,
        "currency": "INR",
        "ltp": null,
        "observation": { "asOf": "…", "receivedAt": "…", "freshnessVerdict": "UNAVAILABLE",
                         "sourceClassification": "…", "lineageHash": "…" },
        "freshness": "UNAVAILABLE",              // IRR vocabulary; never "LIVE"
        "storedDivergence": null,
        "readError": null
      },
      "quote": { "outcome": "UNAVAILABLE", "failureCode": "RATE_LIMITED", "notAttempted": false },
      "execution": { "status": "ATTEMPTED_AND_REFUSED" },
      "weight": { "storedPct": 2.29, "observedShareOfValuedPct": null, "basis": "OF_VALUED_SUBTOTAL" },
      "gainLoss": { "costBasis": null, "amount": null, "pct": null,
                    "basis": "BROKER_STORED_AVERAGE_BUY_PRICE",
                    "exclusion": "COST_BASIS_MISSING" }
    }
  ]
}
```

Every field the browser can misinterpret is either paired with its basis or absent. There is no field named `total` without an adjacent `partial`; there is no `0` anywhere that means "unknown".

### 4.3.1 The three dimensions are not interchangeable (R2)

`notAttempted: true` is **not** a valuation status, and `RATE_LIMITED` is **not** one either. Both live on the quote-consumption entry (`quoteConsumptionBoundary.ts:260, :738`), separate from the closed `PositionValuationStatus` union (`positionValuation.ts:60-69`). R1's rule H9 described a "not attempted *row*", which conflated a presentation state with a vocabulary member. §12 fixes the model; Appendix C gives the exhaustive mapping.

### 4.3.2 `holdingKey` semantics — what it does and does not guarantee (R2)

`holdingKey` is computed as `r<revision>:sha256(<canonical serialisation of every identifying field the view carries>)`, using `symbol`, `companyId`, `isin`, `exchange`, `securityIdentity`, `sourceBroker`, `lineageDigest`, `quantity` and `averageBuyPrice`.

- **Guarantees:** the key is **revision-scoped** (the revision is a prefix, so keys from two revisions never compare equal) and **ordinal-free** (reordering rows does not change any key).
- **Does not guarantee:** uniqueness across lots. Two lots of the same security with identical quantity, cost basis and lineage produce the *same* key. This is **detected, not assumed away**: the server computes keys first and, on collision, appends a `lotDisambiguator` derived from the row's ordinal **within that revision**. Because the revision is part of the key, an ordinal used *inside one revision* is stable for that revision; it can never link across revisions.
- **Never exposed as an identity.** The browser receives the key as an opaque continuation handle and the `ordinal` as a separate, labelled positional field. No UI copy calls either one "holding id".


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

#### 5.2.1 Containment — the five prohibitions (R2, mandatory)

Rung 2 is a **presentation-only concession**. It is acceptable *only* under all five of the following, and each is an acceptance requirement, not a note:

| # | Prohibition |
|---|---|
| **C1** | Rung 2 is permitted **exclusively** for this read-only screen's valuation read. |
| **C2** | It does **not** modify W13 identity resolution. `w13W06IdentityHandoff` keeps refusing non-W06 exchange; that rule is untouched. |
| **C3** | A rung-2 segment may **not** be consumed as governed identity evidence, by this screen or by anything downstream of it. |
| **C4** | It may **not** influence W06, W12, W13 or W20 acceptance in any way. A valuation produced from a stored-row exchange is not evidence for any of those work items. |
| **C5** | Every valuation retains its `exchangeSource` classification end to end — through the envelope, the presentation, any continuation, and any export. There is no code path that drops it. |

The distinction must survive **in the response contract**, not only in presentation: `rowsByExchangeSource` is a required envelope member (§4.3), and `exchangeSource` is a required per-row member. A missing or unrecognised value is a contract error, never a default.

**If any of C1–C5 cannot be enforced by test, rung 2 must be withdrawn and `DUV-2` becomes "(a) governed only"** — accepting 1 of 65 valued as the honest result. Containment is not optional for the feature to exist.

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

#### 5.4.1 What Option B does *not* establish (R2)

`BROKER_STORED_AVERAGE_BUY_PRICE` labels the source of a number. It does **not** make that number a cost of acquisition, and the following limitations survive the label. Each is an explicit acceptance requirement.

| # | Limitation | Required behaviour |
|---|---|---|
| **GL1** | **Corporate actions.** A stored average may predate a split, bonus, merger or demerger. Nothing in the row records whether it does. | The gain/loss column carries a standing caption that the basis is unadjusted for corporate actions. No per-row inference is attempted. |
| **GL2** | **Multiple lots.** A broker average may be weighted across lots the screen cannot see, so the per-row figure looks exact and is not. | Caption states the basis is the broker's aggregate for the row, not a lot-level cost. |
| **GL3** | **Charges and transaction costs** — brokerage, STT, stamp duty, GST — are **not** in the basis. | Caption states the figure excludes transaction costs, so it is an indicative difference, not a net return. |
| **GL4** | **Non-positive or non-finite quantity** (short positions, data faults). A negative quantity flips the sign of the difference and reads as a plausible gain. | `quantity <= 0` or non-finite → `gainLoss: null`, `exclusion: POSITION_QUANTITY_NOT_POSITIVE`. Never computed. |
| **GL5** | **Vocabulary.** The figure must never be labelled "realised", "unrealised", "return", "profit", "P&L", or "cost basis for tax". | The only permitted labels are the neutral pair *"difference vs stored average buy price"* and the basis string itself. Enforced by a presentation test that greps the rendered copy. |
| **GL6** | **Missing vs zero.** A zero basis excused as "missing" hides a real 100% gain; a zero displayed as a basis invents a division by zero. | Two distinct reasons: `COST_BASIS_MISSING` (absent/null/NaN) and `COST_BASIS_ZERO` (present and `0`). Never merged. |
| **GL7** | **Aggregate honesty.** An aggregate over `VALUED` rows from a partial portfolio is not "portfolio gain". | `aggregate.total` is `null` whenever `unvaluedActive > 0`; `partial: true`, `excludedRows` counted, and the basis string repeated on the aggregate. |
| **GL8** | **Runtime, not type-level.** `averageBuyPrice` is declared non-optional but validated as optional (G12). | The guard is a runtime check on the value, with an explicit test for the absent case. Code must not rely on the declared type to rule absence out. |

Option B remains defensible for a personal-use screen **only with GL1–GL8 in force**. If the caption cannot be shown without overwhelming the table, the fallback is `DUV-4` option (a) — no gain/loss at all — not a quieter caption.

### 5.5 Weights (`DUV-6`)

Three weights exist and they answer different questions:

| Weight | Definition | Honest when |
|---|---|---|
| `stored.weightPct` | IPD's stored `weightPercentage` | Always — it is a labelled revision fact. |
| `observedShareOfValuedPct` | `observedMarketValue / observedTotal` | **Only** with the `OF_VALUED_SUBTOTAL` basis label, and only when not mixed-currency. Sums to 100% **of the valued part**, not of the portfolio. |
| `observedShareOfStoredPct` | `observedMarketValue / storedActiveMarketValue` | Labelled reference; mixes an observed numerator with a stored denominator, so it is a diagnostic, not a weight. |

Recommendation: display stored weight as the primary (it is complete and honest), display `observedShareOfValuedPct` as a secondary column with its basis in the header. W12 D3 already requires both weightings side by side with no silent switch — this satisfies it.

**Implemented 2026-12-12.** Both weightings are displayed side by side in one column, each labelled, with no silent switch. `observedShareOfValuedPct` is computed **server-side only**, as `observedMarketValue / observedValuedSubtotal × 100` at 4 dp, from a single engine report so numerator and denominator share one instant (published as `weights.asOf`). An unvalued or unresolved holding contributes `null` and is **excluded from the denominator** — never counted as zero value, and never represented by its stored value. **Primary basis decided 2026-12-12 (`DUV-6`, option (b) with an ordering).** The **observed** weight is the primary percentage: it leads the cell, is emphasised, and the column header names it first. The stored weight is retained as **secondary comparison information** — muted, labelled `stored`, and explicitly described as "what IPD recorded at import". The disclosure states which is primary and says the stored figure is "a revision fact kept for comparison, not a second opinion on the current value". Neither can be mistaken for the other: they carry different labels, different emphasis, and a different reading order.

**Display precision decided 2026-12-12 (`DUV-13`).** Both weights are displayed at **exactly 2 decimal places**. The calculation keeps full precision (4 dp) and the display rounds at the point of rendering only. `weights.displayPrecisionPct: 2` states the precision in the payload so the UI cannot drift from it, and `weights.displayedShareSumPct` publishes the sum of the per-row values **each rounded to 2 dp** — i.e. the column the user can actually add up. `roundingResidualPct` is that sum minus 100, also at 2 dp. Three equal thirds therefore display as `33.33%` each and report a residual of **−0.01**, not the invisible −0.0001 that a 4 dp computation would show. **No individual weight is ever adjusted to make the total tidy**: a largest-remainder patch would make one row disagree with its own numerator, and hiding a −0.01 remainder is a smaller sin than publishing 33.34% for a holding whose share is exactly a third.

**Mixed currencies (`DUV-12`, R2).** When `mixedCurrencies: true`, a share of the valued subtotal would divide values in different currencies — a number with no meaning and no exchange rate behind it. All `observedShareOfValuedPct` values become `null`; `storedPct` (IPD's own, already per-currency-consistent) remains. No cross-currency percentage is ever displayed.

**Precision (`DUV-13`, R2).** `positionValuation.ts:352` rounds each position to 2 dp (`round2`) and `:374` sums **already-rounded** values. The screen must therefore aggregate from the rounded per-row figures, so the total equals the column the user can add up. Aggregating unrounded and rounding once would produce a total that disagrees with its own visible rows — a reconciliation failure a reviewer would rightly treat as a defect. Any W12 comparison must use the same basis.

---

## 6. Honesty rules (the screen's constitution)

These are testable assertions, not prose.

| # | Rule |
|---|---|
| H1 | `null` renders as "not available" / "—" / a status word. It never renders as `0`, `0.00`, `₹0`, or an empty string that reads as zero. |
| H2 | A total is accompanied by `partial` iff `unvaluedActive > 0`. There is no code path that renders a total without its partial state. |
| H3 | `mixedCurrencies: true` → the single total is `null` and the UI shows per-currency blocks. No FX rate is invented, implied or displayed. |
| H4 | `NOT_VALUED_STALE` renders a stale badge and **no value**. D2 grants no stale concession; the screen does not invent one by showing yesterday's close as today's price. |
| H5 | Freshness is IRR's vocabulary (`SNAPSHOT \| STALE \| UNAVAILABLE`). `LIVE` is never produced, never inferred from "the call succeeded". |
| H6 | `storedActiveMarketValue` is always labelled "stored (revision fact)" and never called a valuation or a coverage denominator without the word "reference". |
| H7 | `observedCoverageOfStoredPct` renders with the literal word **reference**, because the W12 assessment forbids citing it as coverage. |

| H8 | Preserve the `providerQualification` wire value unchanged for compatibility, but explain it as provider-level qualification. Show each observation's source classification, timestamp(s), and freshness separately; never interpret the legacy marker as that observation's source or as a blanket claim that all quotes are synthetic/live. |
| H9 | **(R2)** "Not attempted" is an **execution** fact, not a valuation status. A row whose execution status is `NOT_ATTEMPTED` also carries a valuation status (`NOT_VALUED_UNKNOWN` — no observation exists — because nothing was asked). The screen must render the *reason* it was not attempted (budget) **and** the valuation status, as two separate statements, never as one merged word. It is distinct from "unavailable" and from "no observation exists". See §12 and Appendix C. |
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
| S6 | **Rate limited (partial window)** | `rateLimited: true` | Valued rows render; `NOT_ATTEMPTED` execution rows render "not attempted (request budget)" **alongside their valuation status** (§12); banner states attempted / served / refused / not-attempted as four separate counts and offers **Continue valuation** (§11). |
| S7 | **Partial valuation** | `unvaluedActive > 0` | Total shown with `PARTIAL` marker + "37 of 65 active holdings are unvalued"; a compact reason breakdown (stale / unavailable / unknown / unresolved / unreadable). |
| S8 | **Complete valuation** | `unvaluedActive === 0` | Total without partial marker; W17 mode may become `ACTUAL`. |
| S9 | **Mixed currency** | `mixedCurrencies: true` | No single total; per-currency blocks; a notice that no FX rate exists. |
| S10 | **Nothing valued** | `valued === 0` | No total at all (not `₹0`); explicit "No active holding could be valued" plus per-row reasons. |
| S11 | **All inactive** | `active === 0` | W17 → `REFERENCE`; stored facts shown; "This revision holds no active positions." |
| S12 | **Post-close staleness** | mass `NOT_VALUED_STALE`, `ageSeconds` far above 900 | Not a bare banner (R2). Rows render as **P2** of §7.2: *"last observed <instant> — not eligible for current valuation"*, visually distinct, excluded from every total, with the banner still stating that D01's 900 s threshold is wall-clock with no session calendar, so post-close `STALE` is a **clock-basis artefact**, not illiquidity. H4 is unchanged: nothing is promoted into current valuation. |
| S13 | **Revision drift** | `revision` changed between reads | Discard merged view, reload, notice "Portfolio revision changed from 4 to 5; the view was reloaded." |
| S14 | **Refresh error with prior result** | network/transport failure mid-refresh | Prior result retained with "as of <time>" + error banner (H11). |
| S15 | **Scale: 200 holdings, prefix completed** | window plan exhausted | "Valued <n> of 200, **<n>** remain. [Continue]" — where `<n>` is the *actual served count of this read*, never a planned or promised number. The arithmetic from §8 is shown to the user in one sentence (attempted / served / refused / not attempted, four separate counts), so the wait is explained rather than mysterious, and no unverified capacity figure is presented as a guarantee. |
| S16 | **Manual portfolio** | every row `MANUAL_PERSONAL_ENTRY` | Whole-screen notice: manual entries carry no governed security identity, so they cannot be quoted. Values shown as `null`. |

### 7.1 The auto-on-open + button refresh model

Owner's decision: auto-refresh on open, then a button.

- Auto-read fires **once** per mount. React's `StrictMode` double-invokes effects in development, so the client **must** single-flight the request (a `useRef` guard, the pattern already used in `PersonalPortfolio` / `BrokerImportCommit`), and the server should coalesce per `portfolioId` to protect against two tabs.
- The button re-issues the same read. It does **not** force a vendor refresh: IPD's cache decides. Re-opening within 900 s costs **zero** vendor calls because IPD returns `SKIPPED_FRESH` for every scope. There is no `forceRefresh` on the quote path and none should be invented (`DUV-7`).
- The button is disabled while a read is in flight, with the elapsed time visible after 3 s so a slow window is not mistaken for a hang.
- Auto-refresh is a **spend** decision at 200 holdings. §9 gives the arithmetic; `DUV-8` records the alternative (stored-only on open, valued only on explicit click).

### 7.2 Post-market presentation — five distinct facts (R2)

**The problem this section fixes.** R1 answered the post-close case (S12) with a banner explaining a clock-basis artefact. That is an *explanation*, not a design. A screen whose whole purpose is daily use and which is empty every evening has failed A1 in practice, even while every individual rule is correct.

**The constraint is unchanged:** H4 stands. A `NOT_VALUED_STALE` observation is **not** promoted into current valuation, and no stale concession is invented. What changes is that the screen stops collapsing five different facts into one "no value" cell.

| # | Fact | Source field(s) | Render |
|---|---|---|---|
| **P1** | **Current qualified observation** | `status: VALUED`, `freshness: SNAPSHOT` | The value, with its instant. The only cell that reads as a current price. |
| **P2** | **Last available observation, not eligible now** | `status: NOT_VALUED_STALE` + `observation.asOf`, `observation.ltp` | The value is shown **in a visually distinct, non-numeric-dominant form** — labelled *"last observed <instant> — not eligible for current valuation"* — and is **excluded from every total**. It is never formatted like a P1 value and never shares a column header with one. |
| **P3** | **Observation unavailable** | `NOT_VALUED_UNAVAILABLE` | "Unavailable" + reason. No value at all. |
| **P4** | **Not attempted** | `execution.status = NOT_ATTEMPTED` | "Not attempted (request budget)" + the valuation status. No value. Offers Continue. |
| **P5** | **Stored portfolio value at the committed revision** | `stored.*` | Shown in its own always-visible block, labelled "stored (revision fact)". Never mixed into the observed column. |

P2 is the substantive addition. It is renderable **today, with no methodology change**: `PositionValuationStatus` already distinguishes `NOT_VALUED_STALE` from `NOT_VALUED_UNAVAILABLE` and `NOT_VALUED_UNKNOWN`, and `observation.asOf` is already carried on the row.

**Guard rails on P2, so it cannot become stale promotion:**

- P2 values are **never** summed. `observedTotal` includes P1 only. A separate, separately-labelled `lastObservedReference` block may show the P2 population's coverage count — never as a portfolio total.
- P2 requires a **non-null `observation.asOf`**. If the verdict is STALE but no instant is available, the row degrades to P3, because "last observed" without a time is not a fact.
- P2 is **excluded from gain/loss** aggregation for the same reason it is excluded from totals.
- A presentation test asserts that no P2 value reaches any total field, and that P1 and P2 cannot share a formatting class.

This satisfies the review's point without weakening H4: the user sees last session's prices, clearly marked as last session's, and the total stays honest.

---

## 8. Call, window and cache arithmetic

### 8.1 Per-read cost, per-identity path (today's path — what ships first)

Let `N` = active, identity-resolved holdings; `D` = distinct canonical identities (dedup applies across positions of one security — W13 already dedups, but two rows of the same security in one portfolio are two positions and one identity, so `D ≤ N`).

**R3 restates this table in three separate currencies.** R2 conflated them, and its "possibly understated by half" caveat is now resolved: D01 freshness is **cache-peek only** and consumes no vendor token (§13 Q2, resolved).

| Quantity | N = 65 | N = 200 | Basis |
|---|---|---|---|
| **IPD freshness requests** | 65 | **200** | one per identity, structurally (§8.4.1). **Not vendor calls** — cache peek only. |
| **IPD HTTP calls** (quote + freshness) | 130 | **400** | 1 quote + 1 freshness per identity |
| **Vendor budget tokens** (`tryAcquire`) | **65** | **200** | quote dispatch only. Freshness acquires none. |
| 60 s windows at 60 tokens/window | `ceil(65/60)` = 2 | `ceil(200/60)` = 4 | if every identity needs a vendor dispatch |
| Wall-clock floor if fully budget-bound | ~2 min | ~4 min | vendor-bound, not freshness-bound |
| Serialised round-trips at concurrency 4 | 130/4 ≈ 33 | 400/4 = 100 | IPD HTTP round-trips, mixed cost |
| First read of a fresh process, warm cache | 0 vendor calls | 0 vendor calls | `SKIPPED_FRESH` |
| Repeat read within 900 s | 0 vendor calls, 0 tokens | 0 vendor calls, 0 tokens | cache hit |

**The conditional is now settled, so read this carefully:** the 400 figure is **not** conditional on freshness being a vendor call — freshness never was one. It is conditional only on **whether a given identity needs a vendor quote dispatch at all**, which depends on cache state. 400 IPD HTTP calls and 200 vendor budget tokens are the correct pair to plan against. An earlier reading of the W06 script's "two calls per identity" (one quote + one freshness) was correct as *HTTP accounting* but wrong as *vendor-token accounting*; the script's `2 × resolved` assertion counts boundary calls, not vendor dispatches.

**The observed reality is worse than the budget, and the numbers do not reconcile.** W06 was paced at 20 identities per 60 000 ms window for 65 identities across four windows and the vendor **still refused** a large share. Two records disagree on how many:

| Source | Refused | Served | Note |
|---|---|---|---|
| `04-w06-quote-freshness-measure.ps1` header, prose | **35 of 65** | — | "the vendor STILL refused 35 of 65 rows" |
| Same header, detail | — | `contacts 1–28 served` | which arithmetically implies **37** refused (contacts 29–65) |

**This conflict is unresolved in R2 and is carried forward as an open question (§13, Q1).** R1 asserted "37 of 65 refused" as fact; that figure is *derived* from the served range, not stated. Neither figure is verified in this checkout — the `STL-04-W06-20261211T092952Z` package is not present.

What the evidence *does* support, without choosing a refusal count: the **first refusal was observed at contact 29**, because 1–28 were served. So the binding constraint sits **below** IPD's 60/min limiter and is vendor-side, per run.

**Correction to R1's capacity claim.** R1 said "plan to 25 identities (50 calls) per window with headroom". That is wrong on two counts:

1. A 25-identity cap sits **three identities below** the single observed refusal point (29), not one — R1's own "one identity of clearance" claim did not follow from its evidence.
2. "Three below one observation from one run" is not headroom. It is a **proposal awaiting measurement**, with three identities of nominal margin and no repeated observation to support it.

R2 therefore states **25 is an unverified operational proposal, not a capacity and not a safe limit.** It is retained as the default for `DUV-8` option (c) only because something must be chosen to ship, and it is to be replaced by the Phase 4 measurement. The screen must never present it to the user as a guarantee.

**R3 resolved Q2 — and corrected R2's own caveat.** R2 wrote that the vendor-token budget was "possibly understated by half" because the W06 script says each identity costs "one quote + one freshness". Reading IPD's implementation settles it:

- `getFreshness` (`dhan_market_data_service.js:1178-1262`) does a **`cache.peek`** and returns `freshnessStatus(...)`. Its range contains **no** `tryAcquire`, **no** fetch, **no** client call. It records W24 events and returns.
- Every `tryAcquire` site is quote, historical or probe: `dhan_market_data_service.js:1357` (historical), `:1737` (probe permit), `dhan_operational_controls.js:334` (quote dispatch, after a cache miss).

So **one vendor budget token per identity, not two.** R2's caveat was wrong in the pessimistic direction, and the W06 script's "40 vendor calls per window" for 20 identities counts **IPD HTTP calls**, not vendor dispatches — a distinction the script's own wording blurs and which this document now keeps separate. The 400/200 pair in the table above stands.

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

### 8.4 Batching — quote batching does **not** solve freshness (R3, rewritten)

R2 treated "batching" as one lever and produced a `≤ 4 vendor requests` target. **That target was wrong**: it counted quotes only. R3 splits the path into two independent problems with two different owners and two different costs.

#### 8.4.1 Freshness is structurally per-identity — the binding constraint

The D01 freshness route accepts **exactly one identity per request** and has no array form. Verified twice:

- IRR's own validator (`dhanFreshnessRoutes.ts:358-378`): D01 requires `companyId` **and** `exchangeSegment` **and** an exact canonical `securityId` (`ISIN:<isin>:<series>`), each as a single scalar. There is no plural parameter and no field that could carry a list.
- IPD's route (`dhan_market_data_http.js:297-329`): `allowed = {domain, companyId, exchangeSegment, securityId}` with `params.getAll(k).length !== 1` rejected as `MALFORMED_REQUEST`. A repeated key is a 400, not a batch.

Contrast the D02 path at `:311-315`, which accepts `domain` alone because it reports a domain-wide retained projection. D01 is scoped **per security by construction**, because its answer is per security.

**Consequence:** batching quotes, however well executed, leaves **N freshness requests** for N holdings. At 200 holdings that is 200 IPD HTTP requests remaining after quote batching succeeds. R2's "2 requests, or ~4 with a cap" described only half the path.

**Countervailing fact, and the reason this is not urgent:** a D01 freshness request is a **cache peek** — no vendor dispatch, no budget token (§8.1, §13 Q2). It costs an IPD round-trip (2-8 ms loopback, §8.5), not vendor budget. So 200 freshness requests are a *latency and IPD-load* concern, not a *vendor-throttling* concern. That distinction is exactly what R2 failed to draw.

#### 8.4.2 Quote batching is a separate, smaller problem

- Vendor quote requests are **array-capable per segment**: `buildQuoteRequestBody` groups into `{NSE_EQ:[ids], BSE_EQ:[ids]}`.
- **This is not proof that batching is supported end to end.** It is proof that one function *can express* an array. Four further things must exist before a batched quote is usable, and none of them does today:
  1. IPD `/v1/quotes` accepts one security per request — an array route is needed.
  2. IRR `POST /api/dhan/quotes` validates one identity — a batch boundary method is needed.
  3. The response must yield **per-identity** provenance, freshness and quality state (§8.4.3).
  4. A partial batch failure must not contaminate sibling identities (§8.4.4).

#### 8.4.3 The six per-identity guarantees any batch must preserve (A18)

The one-request-per-identity rule exists for **evidence clarity**, not for symmetry. Any replacement must establish, independently for **every** requested identity:

| # | Guarantee |
|---|---|
| **PE1** | **Requested** — the identity is echoed in the response, so a caller can prove what was asked. A short response is detectable, not silent. |
| **PE2** | **Returned or missing** — explicit presence, or an explicit typed absence. "Absent from the array" is never inferred as "returned null". |
| **PE3** | **Identity mapping valid** — the returned instrument maps to the requested canonical identity, or the mapping failure is reported for that entry alone. |
| **PE4** | **Quote validity and freshness** — each entry carries its own quality state and freshness verdict, never a batch-wide one. |
| **PE5** | **Individual failure classification** — `RATE_LIMITED`, `MALFORMED_IDENTITY`, `UNAVAILABLE`, `UNMAPPED` are per entry, and a batch-level failure cannot overwrite a per-entry success. |
| **PE6** | **Observation and provenance** — each entry carries its own `asOf`, `receivedAt`, `sourceClassification`, `lineageHash`. No shared or positional provenance. |

If any of PE1-PE6 cannot be met, **batching must not be adopted** — the honest outcome is to keep the single-identity path and pay the request cost. This mirrors §5.2.1's containment rule for the exchange ladder.

#### 8.4.4 Partial-failure isolation — the nine cases (A19)

The failure mode that makes batching dangerous is **contamination**: one identity's failure or omission becoming another identity's value, or a batch-level error collapsing N results into one. Positional misalignment is only the most obvious instance, so A19's matrix is exhaustive rather than illustrative.

| # | Case | Required behaviour | The bug this catches |
|---|---|---|---|
| **B1** | **Missing identity** — response omits an identity that was requested | That identity alone is `UNAVAILABLE` with an explicit "not returned" reason; every other entry is byte-identical to a single-identity read | A short array silently shifting results onto the wrong rows |
| **B2** | **Duplicate identity** — the same identity appears twice | Rejected as a **contract violation** for the whole batch, not silently deduplicated or first-wins | Two rows claiming one observation; which is authoritative becomes unknowable |
| **B3** | **Unexpected identity** — a response entry that was not requested | The entry is **discarded**, never attributed to any row, and the batch is flagged as a contract violation | A vendor or mapping error injecting a foreign price into a real holding |
| **B4** | **Partial response** — some entries present, some absent, no error | Absent entries are per-identity `UNAVAILABLE`; present entries keep their own provenance. The batch is **not** treated as all-or-nothing | A partial failure rendered as a total success or a total failure |
| **B5** | **Malformed quote for one identity** — one entry fails validation | That entry alone is `MALFORMED`/`UNREADABLE`; siblings unaffected | One bad row poisoning the batch, or being coerced into a value |
| **B6** | **Freshness response missing for one identity** — quote present, freshness absent | The position is **not** valued: freshness is a precondition (§12), and its absence yields `NOT_VALUED_STATUS_UNREADABLE`, never "assume fresh" | A quote promoted to `VALUED` on an unproven freshness claim |
| **B7** | **Out-of-order response** — entries returned in a different order than requested | Attribution is by **identity**, never by array position. Every row's result is identical to the ordered case | The classic positional-misalignment bug: correct data attached to the wrong holding |
| **B8** | **Short response** — fewer entries than requested, with no indication which | Now indistinguishable from B1 by construction, so the contract must require **explicit per-identity echo** (PE1). Without it the shortfall cannot be attributed and the batch is unusable | Silent truncation read as "those holdings have no quote" |
| **B9** | **Batch-level failure** — transport error, 5xx, timeout | N explicit per-identity `UNAVAILABLE` entries, each carrying the batch failure as its reason. **Never** one error object standing in for all, **never** a fabricated per-identity success, and **never** reuse of a prior batch's results — see B9a–B9c below | A partial result that cannot be told apart from a complete one; a fabricated value; or one failure poisoning the next batch |

**The invariant across all nine:** for any case, every identity that was *not* the subject of the defect must return **exactly** what a single-identity request would have returned. A test per case asserts that, by comparing against the single-identity baseline.

**B9 splits into three sub-cases, because "batch-level failure" hides two worse failures than mis-shapen output.**

| # | Sub-case | Required behaviour |
|---|---|---|
| **B9a** | **No fabricated success.** A batch-level failure must not synthesise a plausible per-entry result from a *prior* successful read, a stored `currentPrice`, or a default. | Each affected identity is `UNAVAILABLE` with the batch failure as its reason. A stale-but-real prior observation may be reported **only** as `NOT_VALUED_STALE` with its own `asOf` (§7.2 P2), never dressed as a fresh success. `stored.currentPrice` is **never** promoted to `ltp`. |
| **B9b** | **No cross-batch contamination.** A failed batch must not leave state that alters the next batch: no cached failure, no poisoned coalescer key, no carried-over partial array, no "last error" applied to subsequent identities. | The next batch is evaluated from scratch. The test compares **the read following the failure** against **that same read in a clean control run**, with clock/rng/id-minters freshly constructed per run from one seed; it compares the canonical response, the observable state, and that the next read dispatched (§8.4.5). |
| **B9c** | **Failure is not sticky across reads.** A batch-level failure in one read must not mark identities as permanently unavailable, nor suppress retry on the next read beyond IPD's own cache semantics. **The 900 s window governs *fresh successes*; a failed attempt is not a cached failure and must not become a persistent one.** | The next read re-asks normally; only the 900 s cache window (§8.1, CC3) governs whether it **pays**. Proven from the W24 ring at the `WORK_START` rung minimum and `ATTEMPT_START` + non-rate-limited `ATTEMPT_END` at the strong rung — **after** establishing no eviction, no reset and id-based correlation (§8.4.5). Silencer is never treated as proof. |

B9a is the sharpest of the three: the cheapest way to make a failed batch "look fine" is to fill it from the stored portfolio value, which would silently convert a broker-stored fact from commit time into an apparent market observation. That is precisely the confusion `G2` and H1 exist to prevent.

**B8 is why PE1 (echo the requested identity) is load-bearing rather than decorative.** Without a per-identity echo in the response, B1 and B8 collapse into an unattributable shortfall, and no amount of client-side logic can recover which holding is missing. If an array route cannot echo what it was asked, it fails A18 and batching must not be adopted.

#### 8.4.5 How B9b and B9c are actually tested (deterministic comparison)

A "byte-identical" assertion is only meaningful if nothing else can move. Two specifications, because the reviewer's point is that a naive comparison would fail for the wrong reason and pass for the wrong reason.

**Freeze everything that is not the system under test, and reset each source independently per run.** Before comparing two batch runs, the test must pin:

| Input | Why |
|---|---|
| `now()` / the injected clock | `asOf`, `receivedAt`, `evaluatedAt`, `ageSeconds` and the freshness verdict are all clock-derived. A wall clock makes every comparison differ. |
| The random source (`rng`) | `withBoundedRetry` applies jitter (`operational_controls.js:284-291`), so retry timing is nondeterministic unless injected. |
| Any id minting (`actionId`, `workId`, `attemptId`) | W24 trace ids are minted per call (`createIrrActionContext`, `generateWorkId`) and would otherwise differ on every run. |

**Each run gets its own freshly-constructed instances, not a re-seeded shared one.** This is the failure mode a naive test hits: a *stateful* id generator or counter object constructed once and used for both the control run and the failure-path run will emit different ids on the second run even though behaviour is identical, and the comparison fails for a reason that has nothing to do with contamination.

The rule is therefore: construct the clock, the `rng` and the id minters **per run**, from the same fixed seed. Two separate harness instances, seeded identically. Given that, compare **three things**:

1. **The canonical response of the *subsequent read*** — this is the point of B9b. The comparison is *not* the failed batch against a clean batch. It is **the next read after a failed batch** against **the same next read in a clean control run that never saw a failure**. That is the only comparison that tests cross-batch contamination rather than batch output. Every field the screen consumes is compared, including per-row `valuation.status`, `quote.outcome`, `execution.status`, `observation.asOf` and `provenance.lineageHash`. Not a subset, and not `JSON.stringify` of a structure whose key order is unstable.
2. **The underlying state, where observable** — IPD's cache contents for the touched keys, and the coalescer's `pendingCount`. State comparison is what turns "the output looked the same" into "nothing was left behind".
3. **That the next read actually dispatched** — the decisive proof (see below).

**The coalescer, specifically.** `DhanRequestCoalescer.run` deletes its key in a `.finally()` (`operational_controls.js:253-265`), so a settled failure should already leave no entry. That is a property to **assert, not to assume** — and these must remain **tests**, never guarantees inferred from implementation structure, because a future refactor to that class would silently break B9c while every derived argument still reads as sound.

- after a batch-level failure, `pendingCount === 0`;
- `withBoundedRetry` returns its failure and **caches nothing** — the cache is written only on success (`operational_controls.js:333-350`), and a prior valid observation is preserved rather than replaced.

**Assert state in isolation.** `pendingCount` is process-wide. An unrelated concurrent request would make it non-zero and fail the test for an unrelated reason, so the assertion must run with no other request in flight — a serialized test, or one holding the transport to a single in-flight read.

**Prove the next read attempted — and be precise about what the ring proves.**

The decisive assertion cannot rest on `pendingCount`, because a join and a fresh execution both settle to zero. It must rest on IPD's W24 ring, which IRR already reads via `readIpdTraceEventsForAction` (`quoteConsumptionBoundary.ts:1058`). But each event proves a different thing, and conflating them would overstate the evidence:

| Ring event | What it actually proves | What it does **not** prove |
|---|---|---|
| `REQUEST_ADMITTED` | the request entered the service | nothing about work or transport |
| `WORK_START` (`:998`, `:1378`) | a **work item was created** for this scope | **not** vendor dispatch. A work item can be created and then blocked at the limiter |
| `WORK_JOIN` (`:985`) | the request **joined an existing work item** | that the work was new |
| `CACHE_HIT` | served from a populated cache entry | that any attempt occurred |
| `ATTEMPT_START` (`:1066`) | an **attempt was initiated** — emitted only when `cache.peek(...).entry` is `undefined`, immediately before `orchestrator.refresh([scope])` | **still not transport.** The limiter (`operational_controls.js:334`) is consulted *inside* `refresh`, after this event |
| `ATTEMPT_END` | how that attempt concluded — `outcome` plus `failureCategory` | — |

**The precise ladder, and the assertion that follows:**

| Observed for the next read | Conclusion |
|---|---|
| `WORK_JOIN` | joined existing work → **B9c violated** |
| no `WORK_START` and no `WORK_JOIN` | no work item was created → never dispatched → **test fails** |
| `WORK_START`, no `ATTEMPT_START` before `ACTION_END` | work created but no attempt → nothing was tried → **inconclusive, test fails** |
| `ATTEMPT_START` + `ATTEMPT_END` with `failureCategory: RATE_LIMITED` | the attempt was **refused before transport** — correct behaviour if the budget is exhausted, but it is **not** evidence of a fresh vendor call |
| `ATTEMPT_START` + `ATTEMPT_END` with `outcome: SUCCESS` (no failure category) | an actual vendor round-trip completed → **re-executed, correct** |
| `CACHE_HIT` with no `ATTEMPT_START` | acceptable **only** if the entry is a genuine prior success with its own `asOf` and `provenance.lineageHash`; a hit against a **failed** attempt is a violation |

So `ATTEMPT_START` alone is necessary but not sufficient: it precedes the limiter, so it cannot distinguish "called the vendor" from "was refused at the budget". **Only `ATTEMPT_START` paired with a non-rate-limited `ATTEMPT_END` establishes vendor transport.** For B9c's purpose — proving the read did not join a settled promise or reuse a poisoned result — `WORK_START` is the required minimum and `ATTEMPT_START` is the stronger form; the test should assert the stronger form and report which rung it reached.

**Ring retention, overflow and correlation — a precondition, not an afterthought.**

The ring is **bounded** (1,024 events for IPD, 512 for IRR) with **oldest-eviction** (`dhan_diagnostic_ring.js:20-23, 238`). Therefore **the absence of an event is not proof that nothing happened** — it may have been evicted. Any test that reads silence as non-dispatch must first establish the silence is meaningful:

| Precondition | How it is checked |
|---|---|
| No eviction during the observation window | Capture `ring.getStats()` before and after; require `evictedCount` unchanged (`:275`) |
| No test-driven reset | Require `resetCount` unchanged — `clearForTest()` bumps it |
| The events are in range | Bound reads with `sinceSequence`; `nextSequence` must have advanced by at least the count of events the run should have produced |
| Correlation is by id, not by order | Match on `actionId` + `workId` + `attemptId` (all lowercase UUIDv4, validated on ingest at `:147-151`). **Never** infer correlation from array position or adjacency |

If `evictedCount` increased, if `resetCount` changed, or if `nextSequence` did not advance as expected, the observation is **inconclusive** and the test must fail as inconclusive rather than pass. `list()` silently returns only the most recent `limit` events when the buffer is fuller than the requested limit (`:262-264`), which is another way a genuine event can be missed without any eviction — so the read must request the full capacity or use `sinceSequence`.

If any of these fail, B9c is violated even though the response happened to look right — which is exactly why the state and dispatch assertions are separate from the output assertion.

#### 8.4.6 Fewer requests does not mean no throttling

**Stated explicitly, because it was over-claimed elsewhere.** Reducing 200 quote dispatches to 2 does not remove vendor refusal. The observed refusal point (first refusal at contact 29, §8.1/§13 Q1) is a property of the vendor's per-run contact budget, and a batched request consumes **more** of that budget per call, not less — it carries many instruments. Whether the vendor counts a batch as one contact or as *n* is **unverified** and is its own open question (§13 Q7). Batching may reduce request *overhead*; it does not establish freedom from throttling, and no plan should assume it does.

#### 8.4.7 What R3 does not do

No change to `consumeQuotes`, the D01 route, W20, or any application code. No batching is implemented. Phase 5 remains a **cross-repo proposal** requiring two separate IPD changes (an array quote route **and** a batch D01 freshness route), the second of which this document now shows is the larger one.

### 8.5 Latency budget (indicative, loopback)

| Component | Estimate |
|---|---|
| IPC holdings read | 10–50 ms |
| Roster load + join (65–200 rows) | 5–20 ms |
| Per identity: IPD quote (cached) | 2–10 ms |
| Per identity: IPD quote (vendor) | 100–600 ms, dominated by vendor |
| Per identity: IPD freshness | 2–8 ms **if** cache-local — see §13 Q2; may be vendor-bound |
| 65 identities, all cached, concurrency 4 | < 1 s |
| 65 identities, all vendor, concurrency 4 | 3–10 s |
| 200 identities, all vendor, 4 windows | > 4 min |

### 8.6 Measurement protocol — how capacity stops being an assumption (R2)

A16 requires that rate-limit safety be *evidenced*. The following is the protocol that replaces the R1 guess. It is deliberately a measurement plan, not a table of promises.

**The five quantities must be counted separately and never combined into one "calls" number:**

| # | Quantity | Where it comes from | Status in R2 |
|---|---|---|---|
| 1 | IPD HTTP request capacity | IPD's limiter, 60/60 s, concurrency 8, cache 256 | **Known** (IPD source, Appendix A) |
| 2 | IPD rate-limit budget | the limiter's own accounting | **Known** |
| 3 | Vendor request capacity | vendor allowance, documented 60/60 s | **Documented, unverified from IRR** |
| 4 | Observed vendor refusal threshold | the identity at which the first refusal occurred | **One observation: contact 29.** Not repeated. |
| 5 | Actual successful identities per window | served count in the run | **Conflicting: 30 or 28**, see §8.1 |

**The screen's own counters (A16).** Each read must report `identitiesAttempted`, `identitiesServed`, `identitiesRefused`, `identitiesNotAttempted` as separate fields (§4.3). These are the data the Phase 4 shakeout records. A single "how many did we get" number is not acceptable, because it cannot distinguish "the vendor refused us" from "we chose not to ask".

**How Q1 and Q2 get resolved — owner action, with the package:**

1. Locate `STL-04-W06-20261211T092952Z` (or a re-run) and read the per-row outcomes, which are authoritative over both prose figures. That settles 35 vs 37.
2. Re-run W06 at a **decreasing** identity count (20, 15, 12) and record the first refusal point each time. One run gives one point; capacity needs a distribution. **Do not raise `-IdentitiesPerWindow`** as a shortcut — pacing is to be left working.
3. Determine from IPD whether `/v1/freshness` is served from cache (resolves Q2 and therefore whether the token budget is `N` or `2N`).

Nothing in this protocol changes W06 methodology; it measures what W06 already records.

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
| Mode | `selectPortfolioMode` fed real coverage → `DEGRADED` at **28/65**; `ACTUAL` only at full coverage. **28 here is W13 positions valued, a different quantity from the 28 contacts the vendor served (§13 Q1); they coincide numerically and must not be conflated.** |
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

Owner answers `DUV-1` … `DUV-13` (R2 adds `DUV-11`–`DUV-13`: default portfolio, mixed-currency weights, precision basis). Without `DUV-2` the screen has no exchange source; without `DUV-4` there is no gain/loss; without `DUV-8` there is no refresh policy; without `DUV-11` A1 has no entry point. **No code is written before these are answered**, because three of them change the shape of the response envelope.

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

11. Window plan and the **Continue valuation** path (S6/S15) — the only thing that makes 200 holdings usable on the interim path. **Builds to §11; the five A15 tests are its exit criteria.**
12. Revision-drift handling (S13), refresh-single-flight, elapsed indicator. **Plus the three-dimension rendering of §12 and the P1–P5 post-market presentation of §7.2.**
13. Per-portfolio panel on `/user-portfolios/:id`, feeding real coverage into `selectPortfolioMode` so that page stops being permanently `REFERENCE`.
14. Accessibility: partial marker is text, not colour; table headers carry basis labels; screen-reader summary of the partial state.

### Phase 4 — 65-holding live shakeout (0.5–1 d, owner-driven)

15. First real read against `DHAN_PORTFOLIO` rev 5. Record: how many valued, how many refused, elapsed, and whether the window plan behaved as designed.
16. File the numbers in an evidence note. **No acceptance claim is made from a screen read**; the package remains the acceptance path.
16a. **Run the §8.6 measurement protocol** — decreasing identity counts until the first refusal is found each time, and resolve Q1 and Q2. This is what converts the 25-identity proposal (A16) from an assumption into a measurement.

### Phase 5 — Batching (blocked on IPD; **two** cross-repo changes; design only here)

17. **Quote batching**, cross-repo proposal: IPD array quote route + per-identity response fidelity satisfying PE1–PE6 (A18) and isolation (A19).
18. IRR `consumeQuotesBatch` preserving the one-entry-per-identity contract.
19. **Freshness batching**, a **separate** cross-repo proposal: a batch D01 freshness route returning per-identity verdicts. §8.4.1 shows D01 is structurally per-identity today, so quote batching alone leaves N requests.
20. Call-count accounting, stated in three currencies (**not** a single `≤ 4` target): quote dispatches, vendor budget tokens, and IPD freshness requests after each stage.
21. Measure whether the vendor counts a batched request as one contact or *n* (§13 Q7). Until measured, **no throttling relief is assumed**.

- **Quote batching cannot start until IPD ships the array quote route.**
- **Freshness batching cannot start until IPD ships a batch D01 route**, which is the larger of the two changes and the one that actually reduces the 200-request count.
- Neither phase is approved by this document. R3 is a design for review, not authorisation to implement batching.

### Dependency graph

```
Phase 0 ──┬─> Phase 1 ──> Phase 2 ──> Phase 3 ──> Phase 4
          │                              │
          └─ DUV-2 exchange              └─ needs Phase 1 envelope stable
             DUV-4 cost basis
             DUV-8 refresh/spend
             DUV-11 default portfolio
                                   IPD array route ──> Phase 5  (external)
```

---

## 11. The continuation contract (R2 — A15)

R1 treated `consumeQuotes` as though it provided a controlled, resumable window. **It does not.** Verified behaviour:

- `rateLimited` is a **shared stop flag inside one batch** (`quoteConsumptionBoundary.ts:926`). On IPD's first `RATE_LIMITED`, it stops dispatching and every remaining entry is returned `RATE_LIMITED, notAttempted: true` (`:934-940`).
- There is **no cursor, no cross-request state, and no notion of "previously attempted"**. Each call to `consumeQuotes` starts fresh.
- The batch is **all-or-nothing in intent**: you pass the identities you want, and the boundary decides how many it will dispatch before refusing the rest.

So a "Continue" button cannot ask the boundary to resume — it must **re-ask for a subset**. That is the contract below.

### 11.1 What continuation actually is

Continuation is **re-derivation of a subset**, not resumption of a suspended job:

1. The server holds the read's identity list in the **same order** it used the first time.
2. It records, per identity, one of `SERVED`, `REFUSED`, `NOT_ATTEMPTED`.
3. A continuation request carries an **opaque token** that names (a) the portfolio revision, (b) the set of identities already `SERVED`, and (c) a signature binding it to the server's secret — not a client-supplied list, which would let a forged token cause an unsanctioned spend.
4. The server re-asks `consumeQuotes` for the identities that were `REFUSED` or `NOT_ATTEMPTED **only**`. `SERVED` identities are **not** re-requested.

### 11.2 The four conditions the review required, and their status

| # | Condition | Status | Evidence / requirement |
|---|---|---|---|
| **CC1** | `SKIPPED_FRESH` returns enough to reconstruct the prior valuation | **DEMONSTRATED** | Cached reads return the same `asOf`/`receivedAt`/`evaluatedAt` (`dhanFreshnessRoutes.test.ts:160-164`); non-null `asOf` on cache hit (`DHAN-LIVE-MARKET-DATA-…-2026-11-11.md:471`); `toQuoteView` is total, "a served entry always carries a complete validated quote, so no field is defaulted, inferred or zero-filled" (`dhanMarketDataRoutes.ts:692-704`). A valuation is `quantity × entry.value`; both are available. |
| **CC2** | The data remains bound to the same portfolio revision | **NOT ACHIEVABLE AT THE BOUNDARY — enforced above it** | `consumeQuotes` takes identities, not revisions; the quote request is `{companyId, securityId, exchangeSegment}` and carries no revision. Binding must be enforced in the composition layer by the revision-scoped `holdingKey` (§4.3.2) and by rejecting a token whose `issuedForRevision` differs from the portfolio's current revision. |
| **CC3** | A repeated request cannot accidentally trigger another vendor call | **CONDITIONAL** | Inside the 900 s D01 window, a cache hit yields `SKIPPED_FRESH` and **no provider call**. Outside it, re-derivation **pays again**. R1's "free re-open" assumed the whole continuation completes within 900 s — an assumption, not a property. The continuation token therefore carries `expiresAt` and the UI must state that a continuation after expiry re-pays. |
| **CC4** | A changed revision cannot reuse prior results | **ENFORCED, and this is where R1 was defective** | R1 keyed rows on an **ordinal** (`rowId: "…:0031"`, `holdingIndex: 30`) against a view with **no holding id at all** (G11). An ordinal changes with the revision, so a prior result could attach to a different holding. R2 replaces it with the revision-prefixed `holdingKey` (§4.3.2) and rejects any token whose revision no longer matches — `S13`/`H10` cover only intra-render mixing and did **not** cover this. |

### 11.3 What is preserved, and what cannot be

The review asked for preservation of original revision, provenance digest, holding order, previously completed results, unattempted list, rate-limit outcomes and per-identity provenance.

| Item | Preserved? | How |
|---|---|---|
| Original revision + provenance digest | **Yes** | Encoded in the token; mismatch → reject, reload |
| Original holding order | **Yes** | Server-held, same order; `ordinal` carried separately as positional |
| Previously completed results | **Re-derived, not stored** | There is no server-side result store and none may be added (no IRR cache, §8.2). Inside 900 s re-derivation is free via `SKIPPED_FRESH`; outside it, it re-pays. **This is a deliberate correction to R1's implied promise.** |
| Unattempted identity list | **Yes** | In the token, signatures binding |
| Rate-limit and refusal outcomes | **Yes** | Per identity, as three separate counters (§4.3) |
| Per-identity observation provenance | **Yes** | `observation` + `provenance` on each row, unchanged by continuation |

### 11.4 Mid-read interruption (refresh / navigate away)

The token is **idempotent and stateless on the server** except for a short-lived signature. Consequences, stated plainly:

- Navigating away mid-read leaves nothing to clean up; no job is suspended.
- Re-opening creates a **new** read. Whether it re-pays depends only on IPD's 900 s window — the previous attempt confers no credit.
- A partially-completed read leaves IPD's cache populated for whatever was `SERVED`, so a re-open inside 900 s is cheap for those identities and full-price for the rest. That asymmetry is honest and is shown by per-row state, not hidden.

### 11.5 Acceptance tests for A15 (individually testable — see §12.4)

1. Token from revision 5 presented when the portfolio is at revision 6 → **rejected**, full reload, no partial merge.
2. Two lots of one security at one revision produce **distinct** keys, or an explicit `lotDisambiguator`; a test asserts no two rows share a `holdingKey`.
3. Reordering the portfolio rows at the same revision changes **no** `holdingKey`, and **does** change `ordinal`.
4. A continuation requests **only** `REFUSED` + `NOT_ATTEMPTED` identities; a test asserts `SERVED` identities are absent from the second `consumeQuotes` argument.
5. A forged/tampered token is refused before any transport use.

---

## 12. Three dimensions, not one (R2 — A17)

### 12.1 The defect

R1's A2 requires every active holding to carry exactly one status from the closed W13 vocabulary. R1's S6 simultaneously gives rate-limited rows a "not attempted" outcome. Those are different kinds of fact, and merging them would either extend a closed vocabulary or lose information.

### 12.2 The model

| Dimension | Closed vocabulary | Source of truth | Answers |
|---|---|---|---|
| **Valuation status** | `VALUED \| IDENTITY_UNRESOLVED \| OBSERVATION_UNREADABLE \| OBSERVATION_MISSING \| NOT_VALUED_STALE \| NOT_VALUED_UNAVAILABLE \| NOT_VALUED_UNKNOWN \| NOT_VALUED_STATUS_UNREADABLE \| POSITION_INACTIVE` | `PositionValuationStatus` (`positionValuation.ts:60-69`) | *What do we know about this position's value?* |
| **Quote outcome** | `CURRENT \| STALE \| UNAVAILABLE \| UNMAPPED \| MALFORMED_IDENTITY` (+ boundary `failure.code` e.g. `RATE_LIMITED`) | quote-consumption entry (`quoteConsumptionBoundary.ts:260, :738`) | *What did the boundary do, and why?* |
| **Execution status** | `NOT_REQUIRED \| ATTEMPTED_AND_SERVED \| ATTEMPTED_AND_REFUSED \| NOT_ATTEMPTED` | derived from the entry's `notAttempted` + outcome | *Did we even ask?* |

The three are **orthogonal**: `NOT_ATTEMPTED` execution coexists with `NOT_VALUED_UNKNOWN` valuation (nothing was asked, so nothing is known) and with a null quote outcome. `ATTEMPTED_AND_REFUSED` coexists with `NOT_VALUED_UNAVAILABLE` and a `RATE_LIMITED` failure code.

**No dimension is extended.** `RATE_LIMITED` stays where it lives — a boundary `failure.code` — and `NOT_ATTEMPTED` is a derived execution status, not a new W13 member. Appendix C is the exhaustive cross-tabulation and is normative.

### 12.3 Why it matters for the UI

A rate-limited position and an ordinary unavailable observation look identical if the statuses are collapsed. They are different facts: one means *the market data said no*, the other means *we never asked*. The screen must say which. This also makes the presentation testable: three fields, three assertions per row.

### 12.4 Three independently testable acceptance requirements

The review's qualification is accepted: these share a **cause** (R1 modelled an imagined boundary) but must not share a **test**.

| Req | Tests | Fails if |
|---|---|---|
| **A15** continuation | §11.5 tests 1–5 | an ordinal key is reintroduced; a token survives a revision change; `SERVED` identities are re-requested |
| **A16** rate-limit safety | §8.6 counters; a boundary test asserting the four counters are populated distinctly; refusal is reported as refusal, not as zero | a single "calls" number is used; an unverified cap is presented as capacity |
| **A17** dimension separation | Appendix C cross-tabulation tested as a table; a presentation test that no copy merges the three | a row has no quote outcome; `NOT_ATTEMPTED` renders as a valuation status |

Fixing one does not close the others. Each ships with its own test or it is not done.

---

## 13. Open evidence questions (R2)

R2 does **not** resolve these. They are carried, marked, and owned.

| # | Question | Conflicting evidence | Effect on the design | Owner / route to resolution |
|---|---|---|---|---|
| **Q1** | How many identities did W06 actually have refused — 35 or 37? | **Three** records disagree, two of them internally: (a) `04-w06-quote-freshness-measure.ps1` header prose says "refused 35 of 65"; (b) the same header's "contacts 1–28 served" implies 37; (c) `docs/snapshot-to-live-runbooks/05-W06.md:94` says "refuse 35 of 65 rows — contacts 1–28 served, 29–65 refused" in a **single line that contradicts itself**. | The refusal count is quoted nowhere as fact in R2. The *first refusal at contact 29* is used instead, because both readings agree on it. | Read `STL-04-W06-20261211T092952Z` per-row outcomes (§8.6 step 1). Package not in this checkout. |
| **Q2** | Does one identity cost one vendor call or two? | **RESOLVED in R3 — and R2's caveat was wrong.** `getFreshness` (`dhan_market_data_service.js:1178-1262`) is a `cache.peek` with no `tryAcquire`, no fetch, no client call. All `tryAcquire` sites are quote/historical/probe (`:1357`, `:1737`, `operational_controls.js:334`). One vendor budget token per identity, not two. | §8.1 corrected; the three-currency table now separates IPD freshness requests from vendor tokens. | Closed. The W06 script's "2 × resolved" counts **boundary calls**, not vendor dispatches. |
| **Q3** | Is 25 identities per window safe? | One run, one observation (first refusal at 29). No repeat. | 25 is an **unverified operational proposal**, explicitly not capacity (A16). | §8.6 step 2: decreasing-count re-runs. Do not raise `-IdentitiesPerWindow`. |
| **Q4** | Is there a stable per-holding identifier anywhere? | `G2HoldingView` has none (G11). | Continuation uses the composed, revision-scoped `holdingKey` (§4.3.2), which cannot guarantee lot-level uniqueness without an ordinal disambiguator. | If IPD exposes a holding id, replace `holdingKey`'s collision fallback. Out of scope here. |
| **Q5** | Should `averageBuyPrice` be optional in the view contract? | Declared `averageBuyPrice: number` (`:332`), validated with `isOptionalNumber` (`:539`). | The screen must runtime-guard; GL8 makes that an acceptance criterion. The contract mismatch itself is not fixed here. | The contract's owner; outside this design. |
| **Q6** | Does `SKIPPED_FRESH` survive a 900 s lapse? | No — the cache classifies by `asOf`, so after 900 s a re-read is a real fetch. | Continuation is free only within 900 s; the token carries `expiresAt` and the UI says re-pay is possible (CC3). | No action; stated as a property, not a gap. |
| **Q7** | Does the vendor count a batched quote request as one contact or as *n*? | No evidence either way. The vendor body is array-capable, but contact accounting is a vendor-side rule not visible from IPD source. | Determines whether batching relieves throttling (§8.4.6) or merely reduces overhead. **No relief may be assumed.** | Measure on the Phase 5 path once an array route exists; cannot be established before then. |

---

## 14. Decision register — reserved to the owner

| ID | Question | Options | Recommendation | Consequence of deferring |
|---|---|---|---|---|
| **DUV-1** | Where does the screen live? | (a) new `/valuation`; (b) new `/portfolio/valuation` — **blocked**, `/portfolio/*` is claimed by `PortfolioWorkspace`; (c) a panel on `/user-portfolios/:id` only | (a), plus (c) in Phase 3 | Phase 2 cannot start; W18 inventory cannot be written |
| **DUV-2** | Which source may supply `exchangeSegment`? | (a) governed listing only; (b) governed, then stored holding row (labelled `NON_AUTHORITATIVE`); (c) stored row only | **(b)** — the ladder in §5.2 | (a) ⇒ 1 of 65 valued, screen useless today; (c) ⇒ a second exchange authority with no authority trace |
| **DUV-3** | Route verb | (a) `POST /api/investment/valuation`; (b) `GET` | (a), matching `POST /api/dhan/quotes` (a read that spends) | Blocks Phase 1 transport |
| **DUV-4** | Cost basis for gain/loss | (a) none; (b) stored `averageBuyPrice`, `VALUED` rows only, aggregate suppressed when partial; (c) observed − stored (that is `storedDivergence`, needs a different label) | **(b)** | (a) drops a requested feature; (c) mislabels drift as profit |
| **DUV-5** | Sector grouping when the roster classifies almost nothing | (a) show `UNCLASSIFIED` as a first-class bucket with `rosterDataClass`; (b) hide sectors until qualification improves | (a) | (b) removes a requested feature; (a) shows an honest, degenerate chart |
| **DUV-6** | Which weight(s) | (a) stored only; (b) stored + observed share of valued subtotal, both labelled; (c) observed share of stored total | **(b), DECIDED 2026-12-12.** Both shown, and the OBSERVED share is the **primary** percentage (emphasised, read first); the stored weight is retained as labelled **secondary comparison** information. Satisfaction of W12 D3 without a silent switch was already the reason for (b); the *ordering* is now decided too. | Blocks the table columns |
| **DUV-7** | Force a vendor refresh from the screen? | (a) no — IPD's cache decides; (b) add a force flag | (a) | (b) would need an IPD change and would make the button spend by design |
| **DUV-8** | Refresh/spend policy at scale | (a) auto on open, full price; (b) stored-only on open; (c) auto on open capped at one 25-identity window, remainder on click | **(c)** — identical to (a) at 65 holdings, survivable at 200 **only after §8.6 measures the cap** | Blocks Phase 3; a wrong choice spends vendor budget on every page open |
| **DUV-9** | Is the screen a *valuation authority* or a *view*? | (a) view only, cites the package; (b) the screen's numbers become acceptance evidence | **(a)** — no acceptance claim may come from a screen read | (b) would create a second acceptance path and would need W12/W13 amendment |
| **DUV-10** | Do we pursue IPD batching? | (a) yes, file the cross-repo proposal now; (b) wait for 200 holdings to be real | (a) — the lead time is on IPD's side | At 200 holdings, every open costs 4 windows until IPD ships |
| **DUV-11** (R2) | How is the **default portfolio** selected, given the route requires `portfolioId`? | (a) most-recently-updated active portfolio from `/api/user-portfolios`; (b) an explicit stored preference; (c) always `DHAN_PORTFOLIO` | **(a)**, with the chosen portfolio named on screen and switchable | A1 cannot be satisfied; the screen has no defined entry point |
| **DUV-12** (R2) | Weight basis when currencies are mixed | (a) suppress all `observedShareOfValuedPct`, keep stored %; (b) show per-currency shares; (c) show a cross-currency share with a notice | **(a) — DECIDED AND IMPLEMENTED 2026-12-12.** Option (a) is applied in full and generalised to every case where the basis cannot hold: mixed currencies, no valued subtotal, and per-row non-valuation each publish `null` with a `suppressionReason` from a closed vocabulary. See `PORTFOLIO-VALUATION-INCREMENT-1-PLAN-2026-12-11.md` §14. | A6 covers totals only; weights would silently mix currencies |
| **DUV-13** (R2) | Monetary precision for the aggregate | (a) aggregate from `round2` per-row values (matches `positionValuation.ts:352/:374`); (b) re-sum unrounded and round once | **(a), DECIDED AND EXTENDED 2026-12-12.** The aggregate must equal the sum of the values the user can add up on screen. Extended to weights: **display precision is exactly 2 dp** for both weights, calculation precision is retained internally, and the rounding residual is reported **at display precision** — because the residual a user can see is the one at 2 dp, not the invisible one at 4 dp. Individual weights are never adjusted to force a displayed 100%. | A total that does not reconcile with its own column |

---

## 15. Risks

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
| **R13** (R2) | **A continuation attaches revision *N*'s value to a different holding at revision *N+1*** | **High if ordinal keys persist** | A wrong number against the wrong security — the worst failure mode on this screen | Revision-prefixed `holdingKey` (§4.3.2); token `issuedForRevision` reject; A15 tests 1 and 3 |
| **R14** (R2) | **The 25-identity cap is treated as proven capacity** | High | Silent under-provisioning, or a "safe" plan that refuses anyway | A16; §8.6 five-counter protocol; §8.1 states 25 is an unverified proposal |
| **R15** (R2) | **Gain/loss read as net return despite the label** | Medium | Financial misstatement surviving a correct basis label | GL1–GL7 captions and vocabulary prohibition (GL5), enforced by a copy test |
| **R16** (R2) | **Post-close screen is empty and judged unusable** | High (daily) | The screen fails its own purpose every evening | §7.2 P1–P5; P2 shows last-session values, clearly marked and excluded from totals |
| **R17** (R2) | **`averageBuyPrice` absence escapes a type-level guard** | Medium | `NaN` reaches the DOM, rendered as neither value nor honest `null` | GL8: runtime guard + explicit absent-case test; G12 records the contract mismatch |
| **R18** (R3) | **Quote batching is mistaken for a complete scalability solution** | **High** | 200 freshness requests remain; the "≤ 4 requests" expectation is not met and the shortfall looks like a defect | §8.4.1 states D01 is structurally per-identity; Phase 5 lists freshness batching as a **separate** IPD change |
| **R19** (R3) | **A batched response contaminates one identity with another's result** | High if batching proceeds naively | A wrong price against the wrong security, and a partial result indistinguishable from a complete one | PE1–PE6 (A18) and isolation (A19) as preconditions; §8.4.3 says batching is **not adopted** if they cannot be met |
| **R20** (R3) | **Batching is assumed to remove vendor refusal** | Medium | A plan silently relies on relief that was never measured | §8.4.6 states the opposite explicitly; §13 Q7 treats vendor batch-counting as unverified |
| **R21** (R3) | **Vendor-token accounting is misquoted from boundary call counts** | Low (now) | Planning against 2N tokens instead of N over-provisions, or the reverse under-provisions | §8.1's three-currency table; §13 Q2 resolved with IPD source line references |

---

## 16. What this design deliberately does **not** do

- It does not change `positionValuation.ts`, `quoteConsumptionBoundary.ts`, `dhanRevisionCoverage.ts`, `w20MonetaryCoverageGate.ts`, or any W06/W12/W13/W20 record.
- It does not set θM, any threshold (θI/θF/θA), any numeric percentage, or any multiplier.
- It does not add stale-concession behaviour (D2 forbids it).
- It does not add a cache to IRR, a refresh trigger to IPD, or a write anywhere.
- It does not claim coverage. The screen reports; the package proves.
- It does not resolve roster qualification. It renders its current state honestly, including when that state is "1 of 65".
- (R2) It does not promote a stale observation into a current value, aggregate a stale population into a total, or add a stale concession. §7.2 P2 shows last-session values **outside** every total.
- (R2) It does not extend the W13 status vocabulary. `RATE_LIMITED` stays a boundary failure code and `NOT_ATTEMPTED` is a derived execution status (§12, Appendix C).
- (R2) It does not modify `w13W06IdentityHandoff` or grant the stored-row exchange any authority anywhere outside this read-only screen (§5.2.1 C1–C5).
- (R2) It does not resolve the 35-vs-37 refusal-count conflict. It **does** resolve the 1-vs-2 vendor-call question, from IPD source (§13 Q2), and records why R2's caveat was wrong.
- (R3) It does not implement quote batching, freshness batching, or any change to `consumeQuotes`, the D01 route, or W20. Phase 5 is a proposal with two IPD preconditions.
- (R3) It does not assume batching relieves vendor throttling. That is unverified (§13 Q7) and explicitly not claimed (§8.4.6).

---

## 17. Three questions, three answers (R3)

The review asked that the design keep three things distinct. They have different owners, different blockers, and different failure modes — and conflating them is what produced R2's batching error.

| | **1. What works today** | **2. What W06/W12 acceptance needs** | **3. What scaling to 200 needs** |
|---|---|---|---|
| **Question** | Can the owner open the screen and see an honest portfolio? | Can a defensible monetary coverage ratio be established? | Can 200 holdings be valued without minutes of waiting or vendor refusal? |
| **Requires** | One route, the existing `positionValuation` engine, in-process readers, the three-dimension split | **Every** eligible holding measured — a known, complete denominator. Sampling cannot establish coverage. | Quote batching **and** freshness batching, both in IPD (§8.4) |
| **Blocked by** | Nothing architectural. Depends on `DUV-1`…`DUV-13`. | Vendor contact budget; the same constraint that produced 28/65 (§13 Q1, Q3) | Two IPD routes that do not exist; vendor batch-counting unverified (§13 Q7) |
| **Owner** | IRR | The W06/W12 acceptance path, **not this screen** | IPD, then IRR |
| **Failure mode if conflated** | The screen is judged by acceptance standards and becomes a second acceptance authority — forbidden by §8.2 and `DUV-9` | The screen is credited with coverage it never measured | Batching is believed to fix daily use, or daily use is blocked waiting for batching |
| **Status in R3** | **Designed, not built.** Nothing here is implemented. | **Not in scope.** The package proves; the screen reports. | **Hypotheses with a stated precondition.** Not approved, not implemented. |

**The load-bearing point:** per-position `GOOD / STALE / UNAVAILABLE / NOT_ATTEMPTED` is *sufficient* for daily use and *insufficient* for acceptance. The screen must never be the thing that closes an acceptance question, and the acceptance exercise must never be the thing that dictates every daily refresh succeed. R2 §1.3 said this in prose; R3 states it as the structural separation above.

---

## 18. Design acceptance record (2026-12-11)

| Field | Value |
|---|---|
| **Disposition** | **DESIGN ACCEPTANCE — APPROVED IN PRINCIPLE** |
| **Accepted content commit** | `9614d6a6` (R8) |
| **Review cycles closed** | R1 → R8; the design-review cycle is **closed**. No further review iterations on resolved observations. |
| **Authorizes** | Progression to the **governed implementation-planning stage** |
| **Does not authorize** | Quote batching · freshness batching · any change to W06/W12/W13/W20 acceptance gates · any application change · any amendment to `consumeQuotes`, the D01 route, or `quoteConsumptionGate` |

**What was accepted, per work item:**

| Area | Decision |
|---|---|
| Architecture and design direction | **ACCEPT** |
| R8 instrumentation correction | **ACCEPT**, on the basis of the source verification recorded in §8.4.5 |
| Design scope and boundaries | **ACCEPT** |
| Q1, Q3, Q4, Q7 | **REMAIN OPEN** — carried, not resolved |
| Implementation planning | **AUTHORIZED** as the next stage |
| Batching implementation | **NOT AUTHORIZED** |
| W06/W12/W20 acceptance changes | **NOT AUTHORIZED** |

**What this acceptance does not establish.** Stated so the record cannot be over-read:

1. **No test described here has been run.** §8.4.4's nine cases, §8.4.5's determinism and ring-retention preconditions, and A15–A19 are *specifications*. Acceptance accepts the specification, not evidence of execution.
2. **§8.6 is a measurement plan.** A16 cannot pass until Phase 4 runs; Q3 stays open until then.
3. **Q7 stays decisive for scaling.** §17's scaling column remains conditional.
4. **The screen remains a view, not an acceptance authority** (`DUV-9`, §8.2). Nothing here changes how W06/W12/W13/W20 evidence is produced.

**Commit lineage.** The accepted design content is `9614d6a6`. This §18 records the disposition and changes no design content; it is a metadata commit that follows it. If the two ever diverge, `9614d6a6` is the accepted artifact.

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
| **D01 freshness requires one identity** (no array form) | `frontend/server/market-data/dhanFreshnessRoutes.ts:358-378` |
| **IPD freshness route rejects repeated params** (`getAll(k).length !== 1` → 400) | `node_modules/iips-production-market-data/.../providers/dhan/dhan_market_data_http.js:297-329` |
| **D02 freshness accepts domain alone** (contrast: D01 cannot) | `…/dhan_market_data_http.js:311-315` |
| **`getFreshness` is cache-peek only — no `tryAcquire`, no fetch** | `…/dhan_market_data_service.js:1178-1262` |
| **All `tryAcquire` sites are quote / historical / probe** | `…/dhan_market_data_service.js:1357, :1737`; `…/dhan_operational_controls.js:334` |
| **Coalescer deletes its key in `.finally()`** | `…/dhan_operational_controls.js:253-265` |
| **Failure caches nothing; success writes the cache** | `…/dhan_operational_controls.js:333-350` |
| **`WORK_START` = work-item creation; `WORK_JOIN` = coalescer join** | `…/dhan_market_data_service.js:985, :998, :1378`; event kinds `…/dhan_diagnostic_ring.js:50-51` |
| **`ATTEMPT_START` emitted only on cache miss, before `orchestrator.refresh`** | `…/dhan_market_data_service.js:1057-1080` |
| **Limiter is consulted inside `refresh`, after `ATTEMPT_START`** | `…/dhan_operational_controls.js:334` |
| **Ring is bounded 1024 (IPD) / 512 (IRR), oldest-evicting** | `…/dhan_diagnostic_ring.js:20-23, 238` |
| **Ring exposes `evictedCount`, `resetCount`, `nextSequence`** | `…/dhan_diagnostic_ring.js:269-277` |
| **Ring `list()` truncates to the newest `limit` without eviction** | `…/dhan_diagnostic_ring.js:253-265` |
| **Correlation ids are lowercase UUIDv4, validated on ingest** | `…/dhan_diagnostic_ring.js:147-151` |
| **IRR already reads the IPD trace ring per action** | `frontend/server/market-data/quoteConsumptionBoundary.ts:1058` |

## Appendix B — Closed vocabularies the screen must not extend

- **W13 status**: `VALUED | IDENTITY_UNRESOLVED | OBSERVATION_UNREADABLE | OBSERVATION_MISSING | NOT_VALUED_STALE | NOT_VALUED_UNAVAILABLE | NOT_VALUED_UNKNOWN | NOT_VALUED_STATUS_UNREADABLE | POSITION_INACTIVE`
- **Quote consumption outcome**: `CURRENT | STALE | UNAVAILABLE | UNMAPPED | MALFORMED_IDENTITY`
- **IRR freshness**: `SNAPSHOT | STALE | UNAVAILABLE | LIVE` (the screen never emits `LIVE`)
- **W17 mode**: `ACTUAL | REFERENCE | DEGRADED`
- **Identity resolution state**: `RESOLVED | AMBIGUOUS | UNMATCHED | INELIGIBLE | OUT_OF_SCOPE_SECURITY | STALE_REFERENCE | REJECTED_MALFORMED_ISIN | ISSUER_KEY_CONFLICT | AMBIGUOUS_LISTING`

A new status word on this screen is a design change, not a presentation detail.

---

## Appendix C — The three dimensions, cross-tabulated (normative, R2)

Every active holding has exactly one row here. **No combination introduces a vocabulary member.**

| Valuation status (W13) | Quote outcome (+ `failure.code`) | Execution status | Renders as |
|---|---|---|---|
| `VALUED` | `CURRENT` | `ATTEMPTED_AND_SERVED` | **P1** — value + instant |
| `NOT_VALUED_STALE` | `STALE` | `ATTEMPTED_AND_SERVED` | **P2** — last observed, excluded from totals |
| `NOT_VALUED_UNAVAILABLE` | `UNAVAILABLE` (`RATE_LIMITED`) | `ATTEMPTED_AND_REFUSED` | **P3** — unavailable, reason = refusal |
| `NOT_VALUED_UNAVAILABLE` | `UNAVAILABLE` (other code) | `ATTEMPTED_AND_SERVED` | **P3** — unavailable, reason = that code |
| `NOT_VALUED_UNKNOWN` | *(none — nothing asked)* | `NOT_ATTEMPTED` | **P4** — not attempted (budget) + "no observation exists" |
| `NOT_VALUED_UNKNOWN` | `UNAVAILABLE` (`NOT_CONFIGURED`) | `NOT_ATTEMPTED` | **S5/P4** — configuration state, no request attempted |
| `NOT_VALUED_STATUS_UNREADABLE` | `CURRENT` or `UNAVAILABLE` | `ATTEMPTED_AND_SERVED` / `_REFUSED` | "Freshness unreadable" — never treated as fresh |
| `OBSERVATION_MISSING` | *(served, null quote)* | `ATTEMPTED_AND_SERVED` | "No quote returned" — stored price never substituted |
| `OBSERVATION_UNREADABLE` | `UNAVAILABLE` / `UNMAPPED` | `ATTEMPTED_AND_SERVED` / `_REFUSED` | "Read failed" + code |
| `IDENTITY_UNRESOLVED` | *(none — no call made)* | `NOT_REQUIRED` | **P3 variant** — identity unresolved, zero data calls |
| `POSITION_INACTIVE` | *(none)* | `NOT_REQUIRED` | Excluded, counted (S11) |

**Invariants a test must assert:**

1. Every active holding appears exactly once.
2. `execution.status = NOT_REQUIRED` ⟺ `IDENTITY_UNRESOLVED` or `POSITION_INACTIVE`.
3. `execution.status = NOT_ATTEMPTED` ⟹ valuation status is `NOT_VALUED_UNKNOWN` (nothing was asked, so nothing is known).
4. `quote.outcome = CURRENT` ⟹ `valuation.status = VALUED`.
5. No row carries a status word from outside the three vocabularies in Appendix B.

---

## Appendix D — Change map for R2 (observation → section)

| # | Accepted observation | Revised section |
|---|---|---|
| 1 | Continuation contract undefined; `consumeQuotes` has no resume | **§11** (new), A15, §11.5 tests |
| 2 | Exchange authority containment | **§5.2.1** C1–C5, `rowsByExchangeSource` in §4.3 |
| 3 | Rate-limit arithmetic + 25 is not capacity | **§8.1** (corrected), **§8.6** (new protocol), A16 |
| 4 | Gain/loss financial qualification | **§5.4.1** GL1–GL8 |
| 5 | Post-market presentation | **§7.2** P1–P5, S12 rewritten |
| 6 | Valuation vs quote vs execution separation | **§12** (new), **Appendix C**, H9 rewritten, A17 |
| 7 | Row identity is ordinal-derived | **G11**, **§4.3.2**, R13, A15 |
| 8 | `averageBuyPrice` type mismatch | **G12**, GL8, R17, Q5 |
| 9 | Mixed-currency weights | **§5.5** (DUV-12) |
| 10 | Precision reconciliation | **§5.5** (DUV-13) |
| 11 | Default portfolio selection | **A1**, DUV-11 |
| 12 | Cache eviction / batching as targets | Unchanged — already hedged in §8.2, §8.4, R5 |
| 13 | Navigation lock-step | Unchanged — G8, Phase 2 step 9, R11 |

### R3 change map

| # | R3 change | Section |
|---|---|---|
| 1 | Conflated call arithmetic → three currencies | **§8.1** table |
| 2 | Q2 resolved: freshness consumes no vendor token | **§8.1**, **§13 Q2** |
| 3 | Batching split: freshness is the binding constraint | **§8.4.1** |
| 4 | Quote batching is not end-to-end support | **§8.4.2** |
| 5 | Six per-identity guarantees | **§8.4.3**, **A18** |
| 6 | Partial-failure isolation | **§8.4.4**, **A19** |
| 7 | Fewer requests ≠ no throttling | **§8.4.6**, **R20**, **Q7** |
| 8 | `≤ 4 requests` target replaced | **Phase 5** steps 17–21 |
| 9 | Freshness route documented as separate IPD proposal | **§8.4.1**, **R18**, Phase 5 |
| 10 | Three-way distinction (today / acceptance / scaling) | **§17** |
| 11 | 28/65 vs 28 served kept distinct | **§9.1** mode row, **§2.5** |
