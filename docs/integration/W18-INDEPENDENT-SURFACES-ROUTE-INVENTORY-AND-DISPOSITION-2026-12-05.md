# W18 — Independent Surfaces and Capability Boundaries: Route-by-Route Inventory, Retain/Extend Disposition and Truthful Labels

> **Document ID:** `W18-INDEPENDENT-SURFACES-ROUTE-INVENTORY-AND-DISPOSITION-2026-12-05`
> **Workstream:** IIPS current-portfolio roadmap **W18** (P1, *decision / conditional implementation*) — "Independent surfaces and scope"
> **Record type:** W18 **disposition record** (the W20 input) + per-surface source/scope/label register. Documentation and one contract test; **no surface implementation, no extension implemented.**
> **Date:** 2026-12-05
> **IRR baseline:** `origin/main` @ `c57fc3f9091e7a299726f06a1e2fdb6277d2667a` (route table read at this commit)
> **IPD baseline (roadmap authority, read-only):** `ramkivs/iips-production-market-data` `main` @ `9f69e7b9b100e139a9b73fdcaf0531fedb540fcb`
> **Authority:** roadmap W18 (*"Ready: scope/label review now; extension uses standing authority within boundaries and requires W11/W14 where relevant, not a new approval cycle"*) and Section E (*"W10, W12, W16, W18 and W19 can start read-only design/inventory without waiting for host access"*, *"W18's optional extensions do not block core acceptance if explicitly retained as reference"*, *"W20 needs the W18 scope disposition"*). Predecessor assessment: `IIPS-STL-W14-W18-W19-COMMENCEMENT-READINESS-ASSESSMENT-2026-12-05.md` (W18: READY TO BEGIN — PARTIAL SCOPE).
> **Machine-checked companion:** `frontend/src/app/w18SurfaceInventory.ts` (the inventory as typed data) and `frontend/src/app/w18SurfaceInventory.test.ts` (asserts the inventory against the live route table in `frontend/src/app/App.tsx` and the frozen route map `frontend/src/app/routes.ts`; runs in `npm run test:ci`).
> **Publication:** IRR PR [#703](https://github.com/ramkivs/iips-review-recovered/pull/703) **MERGED** into `main` as `c902e35365e1886252bfcf2c1ecb4d2f9dd6c8f9` (2026-12-06T06:16:57Z, by `ramkivs`); merge tree identical to PR head `5e6d4219`. Post-merge verification: tracker **§16.392**. Status statements in this record are unchanged by publication.

---

## 1. What this record decides, and what it does not

**Decides (under the standing grant):** for every route the IRR SPA declares, (a) whether the surface is **retained** as it stands, (b) its **truthful capability label** — what the data on that surface *is*, in the platform's own vocabulary, (c) its **source and scope**, and (d) the **tests** that evidence it. For the roadmap-named W18 surfaces it further records, per surface, whether an **extension** is *deferred* (genuine, but needs W11/W14 actual outputs) or **declined** (would be an invented capability the roadmap prohibits).

**Does not:** implement any extension; change any surface, route, label text, API or test other than adding the inventory + its contract test; alter the separate NP-12 Screener acceptance; change any W04–W17 status; establish acceptance of anything. Analytical extensions remain **deferred**, not begun.

**Scope boundary:** the roadmap states *"User portfolios, both coverage pages and IID are covered by W04–17."* Those routes are inventoried for completeness (so the inventory is the complete route table) and dispositioned `COVERED_BY_W04_W17`; W18 makes no retain/extend decision about them.

---

## 2. Method

1. **Inventory source of truth is the route table itself**, not a hand list: `frontend/src/app/App.tsx` lines 52–128 declare **46** `<Route>` entries (literal paths, `ROUTES.*` keys from `frontend/src/app/routes.ts`, one `index` redirect, one `*` catch-all). Every entry maps to a component (or `Navigate` / `FeaturePlaceholder`).
2. **Source and label are read from the component and its API module**, not assumed: each surface's imports, the `/api/...` endpoints its client module calls, and the component's own governance comments (quoted where decisive). Five routes render `FeatureNotImplemented` through `FeaturePlaceholder` and are labelled `PLACEHOLDER_NOT_IMPLEMENTED`.
3. **Dispositions follow the roadmap's acceptance text**: *"per-surface source, scope and tests; no invented quadrants, personalized AI, monitoring, live universe, durable replay, settings selector or standalone Alerts."* Where the audit floated one of those, the extension is **declined** and the surface retained as reference. Where a genuine analytical extension exists but consumes W11/W14 outputs that do not yet exist (W10 `NOT SUFFICIENT` 53/115, W11 refusal-only, W13 1/65 valued, W12 D1–D3 undecided — tracker §§16.384, §16.389, §16.381, §16.343), it is **deferred**.
4. **Lock-step enforcement:** the contract test fails if a route is added/removed in `App.tsx` without an inventory entry, if a placeholder is invented or dropped, if a label/disposition leaves the closed vocabulary, or if a listed test file does not exist.

---

## 3. Vocabulary

**Capability labels (closed set):** `CERTIFIED_SNAPSHOT` (frozen v1.1.0 replay baseline / certified CSIP-engine outputs; rendered with `CertifiedBadge` + `FreshnessBadge state="snapshot"`) · `CERTIFIED_SNAPSHOT_AI_LAYER` (certified engine result + governed NON-authoritative AI explanation, "AI EXPLANATION ≠ CERTIFIED RESULT") · `IPD_MARKET_DATA` (Dhan market/identity/freshness data served by **IPD**; IPD `GOOD` renders as `SNAPSHOT`, never `LIVE`) · `PERSISTED_OWNER_STATE` (owner-scoped persisted state) · `LIVE_EXTERNAL_DATASET` (live official-statistics fetch; no snapshot, no cache) · `PROCESS_LOCAL_REFERENCE` (certified chain + process-local Screen capture/replay; **not** durable replay) · `PLACEHOLDER_NOT_IMPLEMENTED` · `COVERED_BY_W04_W17`.

**Dispositions (closed set):** `RETAIN` · `RETAIN_EXTENSION_DEFERRED` (needs W11/W14) · `RETAIN_EXTENSION_DECLINED` (roadmap prohibition) · `PLACEHOLDER_RETAIN` · `COVERED_BY_W04_W17`.

**Prohibition checklist (roadmap acceptance):** no invented quadrants · no personalized AI · no monitoring · no live universe · no durable replay · no settings selector · no standalone Alerts. §5 maps each to the surface where it was floated and the disposition that refuses it.

---

## 4. Route-by-route inventory (complete: 46/46)

| # | Route | Component | Roadmap group | Scope | Disposition | Truthful label | Source (component → API → basis) | Existing tests |
|---|---|---|---|---|---|---|---|---|
| 1 | `index` | `Navigate → /executive` | W04–W17 (not a W18 surface) | W04-W17 | `COVERED_BY_W04_W17` | `COVERED_BY_W04_W17` | React Router redirect; no data | — |
| 2 | `/executive` | `ExecutiveDashboard` | W04–W17 (not a W18 surface) | W04-W17 | `COVERED_BY_W04_W17` | `COVERED_BY_W04_W17` | api/executive → /api/executive (server executive-transport) | `src/features/executive/*.test.tsx` |
| 3 | `/portfolio` | `PortfolioWorkspace` | W04–W17 (not a W18 surface) | W04-W17 | `COVERED_BY_W04_W17` | `COVERED_BY_W04_W17` | W09 revision-bound portfolio read; W17 portfolioMode (ACTUAL/REFERENCE/DEGRADED) | `src/features/user-portfolios/*.test.tsx`<br>`src/features/portfolio/*.test.tsx` |
| 4 | `/portfolio/*` | `PortfolioWorkspace` | W04–W17 (not a W18 surface) | W04-W17 | `COVERED_BY_W04_W17` | `COVERED_BY_W04_W17` | same as /portfolio | — |
| 5 | `/broker-holdings` | `BrokerHoldingsPreview` | W04–W17 (not a W18 surface) | W04-W17 | `COVERED_BY_W04_W17` | `COVERED_BY_W04_W17` | WS-A broker-import package consumer (IPD iips-broker-import pin) | `src/features/broker-holdings/*.test.tsx` |
| 6 | `/user-portfolios` | `UserPortfolioList` | W04–W17 (not a W18 surface) | W04-W17 | `COVERED_BY_W04_W17` | `COVERED_BY_W04_W17` | W09 revision-bound holdings read via IPD G2 IPC | `src/features/user-portfolios/*.test.tsx` |
| 7 | `/personal-portfolio` | `PersonalPortfolio` | W04–W17 (not a W18 surface) | W04-W17 | `COVERED_BY_W04_W17` | `COVERED_BY_W04_W17` | durable manual portfolio editor (owner-scoped persistence) | `src/features/personal-portfolio/*.test.tsx` |
| 8 | `/user-portfolios/import` | `BrokerImportSurface` | W04–W17 (not a W18 surface) | W04-W17 | `COVERED_BY_W04_W17` | `COVERED_BY_W04_W17` | WS-A broker import (IPD iips-broker-import pin) | `src/features/portfolio-import/*.test.tsx` |
| 9 | `/user-portfolios/:portfolioId` | `UserPortfolioDetail` | W04–W17 (not a W18 surface) | W04-W17 | `COVERED_BY_W04_W17` | `COVERED_BY_W04_W17` | W09 revision-bound holdings read via IPD G2 IPC | `src/features/user-portfolios/*.test.tsx` |
| 10 | `/identity-coverage` | `IdentityCoveragePage` | W04–W17 (not a W18 surface) | W04-W17 | `COVERED_BY_W04_W17` | `COVERED_BY_W04_W17` | IID identity sources (eligible roster, listing map, corporate-action table) | `src/features/investment/*.test.tsx` |
| 11 | `/investment/company/:issuerId` | `CompanyAssessmentPage` | W04–W17 (not a W18 surface) | W04-W17 | `COVERED_BY_W04_W17` | `COVERED_BY_W04_W17` | IID-3 persisted company assessment (NP-04 chain, server-owned persistence) | `src/features/investment/CompanyAssessmentPage.test.tsx` |
| 12 | `/investment` | `InvestmentLandingPage` | W04–W17 (not a W18 surface) | W04-W17 | `COVERED_BY_W04_W17` | `COVERED_BY_W04_W17` | IID overview | `src/features/investment/*.test.tsx` |
| 13 | `/investment/coverage` | `InvestmentCoveragePage` | W04–W17 (not a W18 surface) | W04-W17 | `COVERED_BY_W04_W17` | `COVERED_BY_W04_W17` | served dataset coverage (W05 financial coverage) | `src/features/investment/*.test.tsx` |
| 14 | `/investment/stock-intelligence` | `StockIntelligencePage` | W04–W17 (not a W18 surface) | W04-W17 | `COVERED_BY_W04_W17` | `COVERED_BY_W04_W17` | IID capability workspace | `src/features/investment/*.test.tsx` |
| 15 | `/investment/holding-decisions` | `HoldingDecisionsPage` | W04–W17 (not a W18 surface) | W04-W17 | `COVERED_BY_W04_W17` | `COVERED_BY_W04_W17` | IID capability workspace | `src/features/investment/*.test.tsx` |
| 16 | `/investment/change-intelligence` | `ChangeIntelligencePage` | W04–W17 (not a W18 surface) | W04-W17 | `COVERED_BY_W04_W17` | `COVERED_BY_W04_W17` | IID capability workspace | `src/features/investment/*.test.tsx` |
| 17 | `/investment/candidate/:securityId` | `CandidateAssessmentPage` | W04–W17 (not a W18 surface) | W04-W17 | `COVERED_BY_W04_W17` | `COVERED_BY_W04_W17` | IID candidate assessment (no portfolio required) | `src/features/investment/*.test.tsx` |
| 18 | `/reports` | `ReportsWorkspace` | W04–W17 (not a W18 surface) | W04-W17 | `COVERED_BY_W04_W17` | `COVERED_BY_W04_W17` | NP-06 governed reports (persisted artifacts) | `src/features/reports/*.test.tsx` |
| 19 | `/reports/:reportId` | `ReportDetail` | W04–W17 (not a W18 surface) | W04-W17 | `COVERED_BY_W04_W17` | `COVERED_BY_W04_W17` | NP-06 governed report artifact | `src/features/reports/*.test.tsx` |
| 20 | `/research` | `FeaturePlaceholder("Research")` | Research | W18 | `PLACEHOLDER_RETAIN` | `PLACEHOLDER_NOT_IMPLEMENTED` | none (FeatureNotImplemented) | — |
| 21 | `/research/company/:id` | `CompanyIntelligence` | Research | W18 | `RETAIN_EXTENSION_DEFERRED` | `CERTIFIED_SNAPSHOT` | api/company → /api/company/:id (certified engine outputs; "No frontend analytical …") | `src/features/company/CompanyIntelligence.test.tsx` |
| 22 | `/research/sector/:id` | `SectorIntelligence` | Research | W18 | `RETAIN_EXTENSION_DEFERRED` | `CERTIFIED_SNAPSHOT` | api/company, api/evidence, api/replay, api/decisionMatrix, api/engines (certified sources) | `src/features/sector/SectorIntelligence.test.tsx` |
| 23 | `/research/cross-sector` | `CrossSectorIntelligence` | Research | W18 | `RETAIN_EXTENSION_DEFERRED` | `CERTIFIED_SNAPSHOT` | api/crossSector → /api/cross-sector ("CERTIFIED CSIP outputs ONLY"; presentational sort/filter only) | `src/features/cross-sector/CrossSectorIntelligence.test.tsx` |
| 24 | `/research/engines` | `EngineRegistry` | Research | W18 | `RETAIN` | `CERTIFIED_SNAPSHOT` | api/engines → /api/engines (governed EngineRegistry; CertifiedBadge + FreshnessBadge "snapshot") | `src/features/engines/EngineRegistry.test.tsx` |
| 25 | `/research/macro` | `MacroResearch` | Macro | W18 | `RETAIN` | `LIVE_EXTERNAL_DATASET` | api/macro → /api/macro/* → server/macro (mospi-source.ts, mospi-tls.ts) | `src/features/research/MacroResearch.test.tsx`<br>`server/macro/macro-transport.test.ts`<br>`server/macro/mospi-source.test.ts`<br>`server/macro/mospi-tls.test.ts` |
| 26 | `/intelligence/opportunities` | `IntelligenceOpportunities` | Intelligence | W18 | `RETAIN_EXTENSION_DEFERRED` | `CERTIFIED_SNAPSHOT` | api/crossSector → /api/cross-sector (TOP-N subset of the same certified RankedOpportunity slice) | `src/features/intelligence/IntelligenceOpportunities.test.tsx` |
| 27 | `/intelligence/risks` | `IntelligenceRisks` | Intelligence | W18 | `RETAIN_EXTENSION_DEFERRED` | `CERTIFIED_SNAPSHOT` | api/crossSector → /api/cross-sector (certified aggregates only; allocation detail deliberately not rendered) | `src/features/intelligence/IntelligenceRisks.test.tsx` |
| 28 | `/intelligence/rankings` | `IntelligenceRankings` | Intelligence | W18 | `RETAIN_EXTENSION_DEFERRED` | `CERTIFIED_SNAPSHOT` | api/crossSector → /api/cross-sector (certified array order is the product) | `src/features/intelligence/IntelligenceRankings.test.tsx` |
| 29 | `/intelligence/decision-matrix` | `DecisionMatrix` | Intelligence | W18 | `RETAIN_EXTENSION_DECLINED` | `CERTIFIED_SNAPSHOT` | api/decisionMatrix → /api/decision-matrix (certified per-company quality × valuation axes) | `src/features/decision-matrix/DecisionMatrix.test.tsx` |
| 30 | `/intelligence/*` | `FeaturePlaceholder("Intelligence")` | Intelligence | W18 | `PLACEHOLDER_RETAIN` | `PLACEHOLDER_NOT_IMPLEMENTED` | none (FeatureNotImplemented) | — |
| 31 | `/ai-advisory` | `AiAdvisory` | AI | W18 | `RETAIN_EXTENSION_DECLINED` | `CERTIFIED_SNAPSHOT_AI_LAYER` | api/aiAdvisory → GET /api/ai-advisory/:sectorKey (governed AiAssistedRuntime over the 13 certified sectors) | `src/features/ai-advisory/AiAdvisory.test.tsx`<br>`server/ai-advisory-transport.test.ts` |
| 32 | `/screener` | `Screener` | Screener | W18 | `RETAIN_EXTENSION_DECLINED` | `CERTIFIED_SNAPSHOT` | api/screener → /api/screener (certified N4 Screen runtime; population derived server-side from the v1.1.0 Replay Baseline over the governed 13-engine set); api/replay captureScreen | `src/features/screener/Screener.test.tsx`<br>`server/screener/screener-transport.test.ts` |
| 33 | `/watchlists` | `Watchlists` | Watchlists/Alerts | W18 | `RETAIN_EXTENSION_DECLINED` | `PERSISTED_OWNER_STATE` | api/watchlists → /api/watchlists (owner-scoped persisted watchlists over the governed reference universe); api/watchlistQuotes → /api/watchlists/:id/quotes (joined IPD quote projection; STALE never shown as current) | `src/features/watchlists/Watchlists.test.tsx`<br>`src/features/watchlists/Watchlists.Quotes.test.tsx`<br>`server/watchlists/watchlists-service.test.ts`<br>`server/watchlists/watchlists-quotes.test.ts`<br>`server/watchlists/watchlists-transport.test.ts`<br>`server/watchlists/watchlists-transport-owner-context.test.ts`<br>`server/watchlists/governed-reference-universe-membership.test.ts` |
| 34 | `/evidence` | `EvidenceLanding` | Evidence/Snapshots/Replay | W18 | `RETAIN` | `CERTIFIED_SNAPSHOT` | api/executive → /api/executive; requires provenance.freshness === "SNAPSHOT" (CertifiedBadge + FreshnessBadge "snapshot") | `src/features/evidence/EvidenceLanding.test.tsx` |
| 35 | `/evidence/snapshots` | `FeaturePlaceholder("Evidence Snapshots")` | Evidence/Snapshots/Replay | W18 | `PLACEHOLDER_RETAIN` | `PLACEHOLDER_NOT_IMPLEMENTED` | none (FeatureNotImplemented) | — |
| 36 | `/evidence/replay` | `FeaturePlaceholder("Evidence Replay")` | Evidence/Snapshots/Replay | W18 | `PLACEHOLDER_RETAIN` | `PLACEHOLDER_NOT_IMPLEMENTED` | none (FeatureNotImplemented) | — |
| 37 | `/evidence/replay/:id` | `ReplayExplorer` | Evidence/Snapshots/Replay | W18 | `RETAIN_EXTENSION_DECLINED` | `PROCESS_LOCAL_REFERENCE` | api/replay → /api/replay/:id (a REAL process-local Screen original; replay only on explicit user action) | `src/features/replay/ReplayExplorer.test.tsx`<br>`server/replay/replay-transport.test.ts`<br>`server/replay/GovernedScreenReplayService.test.ts`<br>`server/replay/ScreenEvaluationSnapshot.test.ts`<br>`server/replay/replay-application.integration.test.ts` |
| 38 | `/evidence/:id` | `EvidenceExplorer` | Evidence/Snapshots/Replay | W18 | `RETAIN` | `PROCESS_LOCAL_REFERENCE` | api/evidence → /api/evidence/:id (chain: Decision → Drivers → Metrics → Evidence → Snapshot → Provenance → Replay) | `src/features/evidence/EvidenceExplorer.test.tsx` |
| 39 | `/collaboration` | `Collaboration` | Collaboration | W18 | `RETAIN` | `PERSISTED_OWNER_STATE` | api/collaboration → /api/collaboration (UI10 private owner-scoped research threads/comments over the CLOSED governed reference set) | `src/features/collaboration/Collaboration.test.tsx`<br>`server/collaboration/collaboration-service.test.ts`<br>`server/collaboration/collaboration-transport.test.ts`<br>`server/collaboration/collaboration-route-integration.test.ts`<br>`server/collaboration/collaboration-transport-owner-context.test.ts` |
| 40 | `/settings` | `Settings` | Settings | W18 | `RETAIN_EXTENSION_DECLINED` | `PERSISTED_OWNER_STATE` | api/settings → /api/settings, /api/settings/reset (server-owned effective preference state) | `src/features/settings/Settings.test.tsx` |
| 41 | `/dhan/instruments` | `DhanInstrumentSearch` | DHAN | W18 | `RETAIN` | `IPD_MARKET_DATA` | api/dhanIdentity → /api/dhan/instruments/search (forwarded to IPD /v1/instruments/search); offline-snapshot flag rendered explicitly | `src/features/dhan/DhanInstrumentSearch.test.tsx`<br>`src/features/dhan/DhanInstrumentSearchPresentation.test.tsx`<br>`src/features/dhan/DhanInstrumentSearchStyles.test.ts` |
| 42 | `/dhan/connection-status` | `DhanConnectionStatus` | DHAN | W18 | `RETAIN` | `IPD_MARKET_DATA` | api/dhanHealth → /api/dhan/health (IPD provider connection health; read-only, credential-free) | `src/features/dhan/DhanConnectionStatus.test.tsx` |
| 43 | `/dhan/quotes` | `DhanQuotes` | DHAN | W18 | `RETAIN` | `IPD_MARKET_DATA` | api/dhanMarketData → /api/dhan/quotes (IPD D01 quotes via the market-data transport); api/dhanIdentity for instrument selection | `src/features/dhan/DhanMarketData.test.tsx` |
| 44 | `/dhan/historical` | `DhanHistorical` | DHAN | W18 | `RETAIN` | `IPD_MARKET_DATA` | api/dhanMarketData (Dhan D02 OHLCV via IPD) and api/equicoreHistorical (EquiCore EOD, Phase C explicit source selection EQUICORE_NSE_EOD \| DHAN_D02_OHLCV; D-4.2 no silent fallback) | `src/features/dhan/DhanMarketData.test.tsx`<br>`src/features/dhan/EquicoreHistorical.test.tsx` |
| 45 | `/dhan/freshness` | `DhanFreshnessStatus` | DHAN | W18 | `RETAIN` | `IPD_MARKET_DATA` | api/dhanMarketData → /api/dhan/freshness (IPD freshness verdicts) | `src/features/dhan/DhanFreshnessStatus.test.tsx` |
| 46 | `*` | `FeaturePlaceholder("Unknown route")` | W04–W17 (not a W18 surface) | W04-W17 | `PLACEHOLDER_RETAIN` | `PLACEHOLDER_NOT_IMPLEMENTED` | none (FeatureNotImplemented) | — |

**Attribution rule for "Source":** IRR-side facts (component, API module, endpoint, label wording) are read from this repository. Market-data freshness and quote/identity data are **IPD-attributed** (`IPD_MARKET_DATA`): IRR is a consumer, not a provider, normalizer, cache or freshness evaluator (roadmap RA-15: *"IPD retains market freshness"*).

---

## 5. Per-surface source, scope, label and tests (W18 surfaces, 26 routes)

### Research
- **`/research`** — `FeaturePlaceholder("Research")` · `PLACEHOLDER_RETAIN` · `PLACEHOLDER_NOT_IMPLEMENTED`
  - Source: none (FeatureNotImplemented)
  - Scope: Index route only; the four research children below are real surfaces. Retained as a truthfully labelled placeholder; no invented landing page.
  - Tests: — (placeholder; none required)
- **`/research/company/:id`** — `CompanyIntelligence` · `RETAIN_EXTENSION_DEFERRED` · `CERTIFIED_SNAPSHOT`
  - Source: api/company → /api/company/:id (certified engine outputs; "No frontend analytical …")
  - Scope: What the certified platform says about a company; per-sector gaps disclosed, never filled by frontend analysis. Extension over the user's actual W11 outputs is deferred (W11 not ready).
  - Tests: `src/features/company/CompanyIntelligence.test.tsx`
- **`/research/sector/:id`** — `SectorIntelligence` · `RETAIN_EXTENSION_DEFERRED` · `CERTIFIED_SNAPSHOT`
  - Source: api/company, api/evidence, api/replay, api/decisionMatrix, api/engines (certified sources)
  - Scope: Certified sector engine, decision, pillars and universe position. Extension deferred (W11/W14).
  - Tests: `src/features/sector/SectorIntelligence.test.tsx`
- **`/research/cross-sector`** — `CrossSectorIntelligence` · `RETAIN_EXTENSION_DEFERRED` · `CERTIFIED_SNAPSHOT`
  - Source: api/crossSector → /api/cross-sector ("CERTIFIED CSIP outputs ONLY"; presentational sort/filter only)
  - Scope: Certified cross-sector ranking; React performs no analytics. Extension (user-portfolio cross-sector aggregation) is W14 and deferred.
  - Tests: `src/features/cross-sector/CrossSectorIntelligence.test.tsx`
- **`/research/engines`** — `EngineRegistry` · `RETAIN` · `CERTIFIED_SNAPSHOT`
  - Source: api/engines → /api/engines (governed EngineRegistry; CertifiedBadge + FreshnessBadge "snapshot")
  - Scope: Certified engine registry listing. Execution (/api/engines/:engineId/execute) is a governed engine act, not a surface feature; no extension proposed.
  - Tests: `src/features/engines/EngineRegistry.test.tsx`

### Intelligence
- **`/intelligence/opportunities`** — `IntelligenceOpportunities` · `RETAIN_EXTENSION_DEFERRED` · `CERTIFIED_SNAPSHOT`
  - Source: api/crossSector → /api/cross-sector (TOP-N subset of the same certified RankedOpportunity slice)
  - Scope: Projection of the certified cross-sector payload — "not three datasets". Extension over actual W11 outputs deferred.
  - Tests: `src/features/intelligence/IntelligenceOpportunities.test.tsx`
- **`/intelligence/risks`** — `IntelligenceRisks` · `RETAIN_EXTENSION_DEFERRED` · `CERTIFIED_SNAPSHOT`
  - Source: api/crossSector → /api/cross-sector (certified aggregates only; allocation detail deliberately not rendered)
  - Scope: Four certified aggregates, 1:1 from the payload; no invented risk model. Extension deferred.
  - Tests: `src/features/intelligence/IntelligenceRisks.test.tsx`
- **`/intelligence/rankings`** — `IntelligenceRankings` · `RETAIN_EXTENSION_DEFERRED` · `CERTIFIED_SNAPSHOT`
  - Source: api/crossSector → /api/cross-sector (certified array order is the product)
  - Scope: Ordered comparison in the certified order; never re-ranked client-side. Extension deferred.
  - Tests: `src/features/intelligence/IntelligenceRankings.test.tsx`
- **`/intelligence/decision-matrix`** — `DecisionMatrix` · `RETAIN_EXTENSION_DECLINED` · `CERTIFIED_SNAPSHOT`
  - Source: api/decisionMatrix → /api/decision-matrix (certified per-company quality × valuation axes)
  - Scope: Presentational scatter of certified axes. The platform exposes NO certified quadrant/band classification object, so quadrants are NOT invented (roadmap prohibition). Extension declined.
  - Tests: `src/features/decision-matrix/DecisionMatrix.test.tsx`
- **`/intelligence/*`** — `FeaturePlaceholder("Intelligence")` · `PLACEHOLDER_RETAIN` · `PLACEHOLDER_NOT_IMPLEMENTED`
  - Source: none (FeatureNotImplemented)
  - Scope: Catch-all for undeclared /intelligence paths; truthfully labelled. Retained.
  - Tests: — (placeholder; none required)

### AI
- **`/ai-advisory`** — `AiAdvisory` · `RETAIN_EXTENSION_DECLINED` · `CERTIFIED_SNAPSHOT_AI_LAYER`
  - Source: api/aiAdvisory → GET /api/ai-advisory/:sectorKey (governed AiAssistedRuntime over the 13 certified sectors)
  - Scope: STRICTLY NON-AUTHORITATIVE explanation of a certified engine result; mandatory label "AI EXPLANATION ≠ CERTIFIED RESULT". Personalized AI is a roadmap prohibition → extension declined.
  - Tests: `src/features/ai-advisory/AiAdvisory.test.tsx`, `server/ai-advisory-transport.test.ts`

### Screener
- **`/screener`** — `Screener` · `RETAIN_EXTENSION_DECLINED` · `CERTIFIED_SNAPSHOT`
  - Source: api/screener → /api/screener (certified N4 Screen runtime; population derived server-side from the v1.1.0 Replay Baseline over the governed 13-engine set); api/replay captureScreen
  - Scope: Frozen certified predicate vocabulary (conviction|quality|growth). Separate NP-12 acceptance stands on its own (GD-7: no certification by transitivity). A "live universe" is prohibited → extension declined.
  - Tests: `src/features/screener/Screener.test.tsx`, `server/screener/screener-transport.test.ts`

### Watchlists/Alerts
- **`/watchlists`** — `Watchlists` · `RETAIN_EXTENSION_DECLINED` · `PERSISTED_OWNER_STATE`
  - Source: api/watchlists → /api/watchlists (owner-scoped persisted watchlists over the governed reference universe); api/watchlistQuotes → /api/watchlists/:id/quotes (joined IPD quote projection; STALE never shown as current)
  - Scope: Deltas compare each item's PERSISTED BASELINE; "NOT a live feed and NOT a time series". Quotes are IPD's, via the quote consumption boundary. Alerts: no route exists; a standalone Alerts capability is a roadmap prohibition (RA-13) → declined, not invented.
  - Tests: `src/features/watchlists/Watchlists.test.tsx`, `src/features/watchlists/Watchlists.Quotes.test.tsx`, `server/watchlists/watchlists-service.test.ts`, `server/watchlists/watchlists-quotes.test.ts`, `server/watchlists/watchlists-transport.test.ts`, `server/watchlists/watchlists-transport-owner-context.test.ts`, `server/watchlists/governed-reference-universe-membership.test.ts`

### Evidence/Snapshots/Replay
- **`/evidence`** — `EvidenceLanding` · `RETAIN` · `CERTIFIED_SNAPSHOT`
  - Source: api/executive → /api/executive; requires provenance.freshness === "SNAPSHOT" (CertifiedBadge + FreshnessBadge "snapshot")
  - Scope: Evidence landing over certified snapshot provenance; fails closed when freshness is not SNAPSHOT. No extension.
  - Tests: `src/features/evidence/EvidenceLanding.test.tsx`
- **`/evidence/snapshots`** — `FeaturePlaceholder("Evidence Snapshots")` · `PLACEHOLDER_RETAIN` · `PLACEHOLDER_NOT_IMPLEMENTED`
  - Source: none (FeatureNotImplemented)
  - Scope: Durable snapshots are NOT claimable (RA-14 aliases NOT_PERFORMED). Retained as a truthfully labelled placeholder; no invented durable snapshot store.
  - Tests: — (placeholder; none required)
- **`/evidence/replay`** — `FeaturePlaceholder("Evidence Replay")` · `PLACEHOLDER_RETAIN` · `PLACEHOLDER_NOT_IMPLEMENTED`
  - Source: none (FeatureNotImplemented)
  - Scope: Replay index placeholder; durable replay NOT claimable. Retained as placeholder.
  - Tests: — (placeholder; none required)
- **`/evidence/replay/:id`** — `ReplayExplorer` · `RETAIN_EXTENSION_DECLINED` · `PROCESS_LOCAL_REFERENCE`
  - Source: api/replay → /api/replay/:id (a REAL process-local Screen original; replay only on explicit user action)
  - Scope: Capture-occurrence inspection and explicit replay of a process-local original. NOT durable replay (RA-14) — extending it into durable replay is declined until W16 evidences it.
  - Tests: `src/features/replay/ReplayExplorer.test.tsx`, `server/replay/replay-transport.test.ts`, `server/replay/GovernedScreenReplayService.test.ts`, `server/replay/ScreenEvaluationSnapshot.test.ts`, `server/replay/replay-application.integration.test.ts`
- **`/evidence/:id`** — `EvidenceExplorer` · `RETAIN` · `PROCESS_LOCAL_REFERENCE`
  - Source: api/evidence → /api/evidence/:id (chain: Decision → Drivers → Metrics → Evidence → Snapshot → Provenance → Replay)
  - Scope: "Why did the certified platform produce this result?" without recalculating. No extension.
  - Tests: `src/features/evidence/EvidenceExplorer.test.tsx`

### Macro
- **`/research/macro`** — `MacroResearch` · `RETAIN` · `LIVE_EXTERNAL_DATASET`
  - Source: api/macro → /api/macro/* → server/macro (mospi-source.ts, mospi-tls.ts)
  - Scope: Renders only what /api/macro returned: "no snapshot, no cache fallback and no synthetic observation". Source boundary intact; no extension.
  - Tests: `src/features/research/MacroResearch.test.tsx`, `server/macro/macro-transport.test.ts`, `server/macro/mospi-source.test.ts`, `server/macro/mospi-tls.test.ts`

### Collaboration
- **`/collaboration`** — `Collaboration` · `RETAIN` · `PERSISTED_OWNER_STATE`
  - Source: api/collaboration → /api/collaboration (UI10 private owner-scoped research threads/comments over the CLOSED governed reference set)
  - Scope: Owner-scoped persistence only; another owner sees nothing. No cross-user or shared capability invented. No extension.
  - Tests: `src/features/collaboration/Collaboration.test.tsx`, `server/collaboration/collaboration-service.test.ts`, `server/collaboration/collaboration-transport.test.ts`, `server/collaboration/collaboration-route-integration.test.ts`, `server/collaboration/collaboration-transport-owner-context.test.ts`

### Settings
- **`/settings`** — `Settings` · `RETAIN_EXTENSION_DECLINED` · `PERSISTED_OWNER_STATE`
  - Source: api/settings → /api/settings, /api/settings/reset (server-owned effective preference state)
  - Scope: BOUNDED MODEL: the governed personal preference (theme) only; no browser storage, never manufactures identity. A "settings selector" is a roadmap prohibition → extension declined.
  - Tests: `src/features/settings/Settings.test.tsx`

### DHAN
- **`/dhan/instruments`** — `DhanInstrumentSearch` · `RETAIN` · `IPD_MARKET_DATA`
  - Source: api/dhanIdentity → /api/dhan/instruments/search (forwarded to IPD /v1/instruments/search); offline-snapshot flag rendered explicitly
  - Scope: Instrument reference search forwarded to IPD; an offline snapshot is flagged, never presented as a live result. No extension.
  - Tests: `src/features/dhan/DhanInstrumentSearch.test.tsx`, `src/features/dhan/DhanInstrumentSearchPresentation.test.tsx`, `src/features/dhan/DhanInstrumentSearchStyles.test.ts`
- **`/dhan/connection-status`** — `DhanConnectionStatus` · `RETAIN` · `IPD_MARKET_DATA`
  - Source: api/dhanHealth → /api/dhan/health (IPD provider connection health; read-only, credential-free)
  - Scope: VERIFIED_LOCAL_ONLY and VERIFIED_VENDOR_ACCEPTED rendered as DISTINCT outcomes (D-7 §3); local readiness is never presented as vendor acceptance. No extension.
  - Tests: `src/features/dhan/DhanConnectionStatus.test.tsx`
- **`/dhan/quotes`** — `DhanQuotes` · `RETAIN` · `IPD_MARKET_DATA`
  - Source: api/dhanMarketData → /api/dhan/quotes (IPD D01 quotes via the market-data transport); api/dhanIdentity for instrument selection
  - Scope: FreshnessBadge from the served quote freshness (live|snapshot|stale|unavailable|replay) — never fabricated. No extension.
  - Tests: `src/features/dhan/DhanMarketData.test.tsx`
- **`/dhan/historical`** — `DhanHistorical` · `RETAIN` · `IPD_MARKET_DATA`
  - Source: api/dhanMarketData (Dhan D02 OHLCV via IPD) and api/equicoreHistorical (EquiCore EOD, Phase C explicit source selection EQUICORE_NSE_EOD | DHAN_D02_OHLCV; D-4.2 no silent fallback)
  - Scope: Explicit, disclosed source selection; no blending, no silent fallback; an absent or stale series is never presented as current. EquiCore Phase C acceptance (IRR-AC-05) is NOT established by this surface. No further extension in W18.
  - Tests: `src/features/dhan/DhanMarketData.test.tsx`, `src/features/dhan/EquicoreHistorical.test.tsx`
- **`/dhan/freshness`** — `DhanFreshnessStatus` · `RETAIN` · `IPD_MARKET_DATA`
  - Source: api/dhanMarketData → /api/dhan/freshness (IPD freshness verdicts)
  - Scope: NEVER shows LIVE: IPD GOOD maps to IRR SNAPSHOT (RA-15: IPD retains market freshness). No extension.
  - Tests: `src/features/dhan/DhanFreshnessStatus.test.tsx`

### Alerts (roadmap group "Watchlists/Alerts") — no route exists

The roadmap names "Watchlists/Alerts" and RA-13 (*"Optional watchlist/alert decision, not invented delivery"*). `App.tsx` declares **no** Alerts route and no Alerts component exists. **Disposition: extension DECLINED — a standalone Alerts capability is a roadmap prohibition and is not invented.** Watchlist score-change deltas exist (`/watchlists`) and are labelled as comparisons against the persisted baseline, not as alerting.

### Deferred extensions → the W11/W14 dependency (6 routes)

`/research/company/:id`, `/research/sector/:id`, `/research/cross-sector`, `/intelligence/opportunities`, `/intelligence/risks`, `/intelligence/rankings` are retained today exactly as certified-reference surfaces over the frozen baseline. The genuine extension — the same views over the user's **actual** W11 engine outputs and W14 aggregation — is **deferred**, because neither input exists (W11 `executions: []`; W14 NOT READY; tracker §16.389 / §16.331). Per the roadmap these are *"optional extensions [that] do not block core acceptance if explicitly retained as reference"*: they are so retained, and the deferral is recorded rather than silently dropped.

### Declined extensions → roadmap prohibitions (6 routes)

| Prohibition | Where floated | Surface | Disposition |
|---|---|---|---|
| invented quadrants | audit wanted a quadrant/band classification on the scatter | `/intelligence/decision-matrix` | DECLINED — the platform exposes no certified quadrant object; the matrix stays a presentational scatter of certified axes |
| personalized AI | audit wanted advisory tailored to the user's portfolio | `/ai-advisory` | DECLINED — remains a NON-authoritative explanation of a certified engine result |
| live universe | audit wanted the screener population to be live | `/screener` | DECLINED — population stays server-side over the frozen replay baseline; NP-12 acceptance stands separately |
| durable replay | audit wanted persisted snapshots/replay | `/evidence/replay/:id`, `/evidence/snapshots`, `/evidence/replay` | DECLINED — process-local originals only; placeholders stay placeholders; RA-14 aliases are `NOT_PERFORMED` |
| settings selector | audit wanted a broader settings surface | `/settings` | DECLINED — bounded to the governed theme preference |
| standalone Alerts | audit named "Watchlists/Alerts" | (no route) | DECLINED — not invented |
| monitoring | audit named "monitoring" | (no route) | DECLINED — no monitoring surface exists or is added |

---

## 6. Per-surface tests and execution evidence

**Existing tests** are listed per route in §4 (25 of the 26 W18 routes have at least one dedicated test file; the five placeholder routes have none by design). These run in the frontend suite (`npm run test:ci`) on every CI run; **no per-surface test was removed or weakened**.

**New contract test:** `frontend/src/app/w18SurfaceInventory.test.ts` (10 assertions; see §2 item 4). It is the per-surface test that keeps this disposition truthful over time: a new route cannot ship without an inventory entry carrying a label, a disposition, a source, a scope note and existing tests.

**Execution evidence:** the full frontend suite cannot be executed in the preparing sandbox (private IPD git dependencies); the contract test alone was executed there with vitest 2.1.9 (10/10). Repository evidence is PR #703's CI run [`47616033577`](https://github.com/ramkivs/iips-review-recovered/actions/runs/47616033577) at head `40c3e164`: `Typecheck · Test · Build` **success** (typecheck, `npm run test:ci` + guard — which runs `w18SurfaceInventory.test.ts` and every existing per-surface test — and the production build). The first push (`138366d1`, run [`47615688163`](https://github.com/ramkivs/iips-review-recovered/actions/runs/47615688163)) failed the Vitest step on exactly one assertion of the new contract test (the `/dhan/connection-status` entry's source did not name IPD); corrected in `40c3e164`. The latest `main` CI run before this change, `47117344872` at `4747bdcb` (2026-12-03), passed with 0 source changes since.

---

## 7. W18 disposition for W20 (the required statement)

1. **Every roadmap-named W18 surface is RETAINED as implemented, with a truthful label** (§4). None is removed, re-pointed or relabelled as something it is not. Five routes remain truthfully labelled placeholders.
2. **No extension is implemented in this pass.** Six analytical extensions are **explicitly retained as certified reference and DEFERRED** to W11/W14 readiness; six prohibited extensions are **DECLINED**. Under the roadmap, declined and explicitly-retained optional extensions **do not block core acceptance**.
3. **IPD retains market freshness (RA-15)**: all five DHAN routes are IPD-attributed; none claims LIVE; IRR performs no freshness evaluation of its own.
4. **Screener acceptance is separate** (NP-12 governed Screener product acceptance and closure; GD-7: no certification by transitivity). W18 records the Screener's disposition, not its acceptance.
5. **W20 may consume this disposition** as its "W18 scope disposition" input. Nothing here accepts W20 or any W03–W17 item.

**Owner decision act:** the retain/defer/decline set above is recorded under the standing grant. The owner's confirmation of this record (e.g. by approving its PR) is the W18 decision act; any change to a disposition is a new recorded decision, not a silent edit — the contract test forces a matching inventory change.

---

## 8. Status

**W18 — disposition, labels, per-surface source/scope and tests: COMPLETE for the commencement-eligible scope.** Conditional implementation: none performed (no extension is eligible while W11/W14 are not ready). Evidence: this record, the inventory module, the contract test, the CI run cited in §16.391. **Not established:** any analytical extension over actual W11/W14 outputs; durable replay; Screener re-acceptance; any W20 input other than the disposition itself.
