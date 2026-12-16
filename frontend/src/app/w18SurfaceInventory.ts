/**
 * W18 — Independent surfaces and capability boundaries: route-by-route inventory.
 *
 * Governance: IIPS current-portfolio roadmap W18 (IPD `IIPS-CURRENT-PORTFOLIO-EXECUTION-ROADMAP.md`):
 * "route-by-route retain/extend disposition and truthful labels" for every named surface;
 * acceptance is "per-surface source, scope and tests; no invented quadrants, personalized AI,
 * monitoring, live universe, durable replay, settings selector or standalone Alerts".
 * Disposition record: docs/integration/W18-INDEPENDENT-SURFACES-ROUTE-INVENTORY-AND-DISPOSITION-2026-12-05.md.
 *
 * This module is DATA ONLY. It renders nothing, fetches nothing and is imported by exactly one
 * test (`w18SurfaceInventory.test.ts`), which holds it in lock-step with the real route table in
 * `App.tsx`: a route added or removed there fails here until the inventory, its truthful label,
 * its disposition and its source/scope entry are updated. The inventory is the W18 disposition
 * W20 consumes; the test is what keeps the disposition truthful over time.
 *
 * Vocabulary (closed):
 *  - W18CapabilityLabel — what the surface's data IS, in the platform's own words:
 *      CERTIFIED_SNAPSHOT            frozen v1.1.0 replay baseline / certified CSIP-engine outputs
 *                                    (rendered with `CertifiedBadge` + `FreshnessBadge state="snapshot"`)
 *      CERTIFIED_SNAPSHOT_AI_LAYER   certified engine result + the governed, NON-authoritative AI
 *                                    explanation layer ("AI EXPLANATION ≠ CERTIFIED RESULT")
 *      IPD_MARKET_DATA               Dhan market/identity/freshness data served by IPD (D01/D02/
 *                                    instrument search/health); IPD `GOOD` renders as SNAPSHOT, never LIVE
 *      PERSISTED_OWNER_STATE         owner-scoped persisted state served by the IRR transport
 *      LIVE_EXTERNAL_DATASET         live official-statistics fetch (no snapshot, no cache fallback)
 *      PROCESS_LOCAL_REFERENCE       certified chain + process-local Screen capture/replay
 *                                    (replay only on explicit user action; NOT durable replay)
 *      PLACEHOLDER_NOT_IMPLEMENTED   route renders `FeatureNotImplemented`
 *      COVERED_BY_W04_W17            route is in W04–W17 scope, not a W18 surface (listed for completeness)
 *  - W18Disposition — the retain/extend decision for this pass:
 *      RETAIN                         keep as is; no extension proposed or needed
 *      RETAIN_EXTENSION_DEFERRED      keep; a genuine extension exists but needs W11/W14 actual outputs
 *      RETAIN_EXTENSION_DECLINED      keep; the extension the audit floated is explicitly declined
 *                                     (would be an invented capability) — retained as reference
 *      PLACEHOLDER_RETAIN             placeholder stays a placeholder; truthfully labelled
 *      COVERED_BY_W04_W17             outside W18 disposition scope
 */

export type W18CapabilityLabel =
  | 'CERTIFIED_SNAPSHOT'
  | 'CERTIFIED_SNAPSHOT_AI_LAYER'
  | 'IPD_MARKET_DATA'
  | 'PERSISTED_OWNER_STATE'
  | 'LIVE_EXTERNAL_DATASET'
  | 'PROCESS_LOCAL_REFERENCE'
  | 'PLACEHOLDER_NOT_IMPLEMENTED'
  | 'COVERED_BY_W04_W17';

export type W18Disposition =
  | 'RETAIN'
  | 'RETAIN_EXTENSION_DEFERRED'
  | 'RETAIN_EXTENSION_DECLINED'
  | 'PLACEHOLDER_RETAIN'
  | 'COVERED_BY_W04_W17';

export type W18RoadmapGroup =
  | 'Research'
  | 'Intelligence'
  | 'AI'
  | 'Screener'
  | 'Watchlists/Alerts'
  | 'Evidence/Snapshots/Replay'
  | 'Macro'
  | 'Collaboration'
  | 'Settings'
  | 'DHAN'
  | 'W04–W17 (not a W18 surface)';

export interface W18Surface {
  /** Route path exactly as React Router sees it (ROUTES.* resolved to its string). */
  readonly path: string;
  /** `ROUTES` key when the route is declared via the frozen route map; null for literal paths and `index`. */
  readonly routesKey: string | null;
  /** Component rendered by the route (or `Navigate` / `FeaturePlaceholder`). */
  readonly component: string;
  readonly group: W18RoadmapGroup;
  /** Roadmap-named W18 surface, or covered elsewhere. */
  readonly scope: 'W18' | 'W04-W17';
  readonly disposition: W18Disposition;
  readonly label: W18CapabilityLabel;
  /** Where the data comes from: component → API module → endpoint / data basis (verified in source). */
  readonly source: string;
  /** What the surface does and deliberately does not do (one line). */
  readonly scopeNote: string;
  /** Existing tests that exercise the surface (paths relative to `frontend/`; existence asserted by the contract test). */
  readonly tests: readonly string[];
}

export const W18_SURFACE_INVENTORY: readonly W18Surface[] = [
  // ---------------------------------------------------------------- W04–W17 (completeness only)
  { path: 'index', routesKey: null, component: 'Navigate → /executive', group: 'W04–W17 (not a W18 surface)', scope: 'W04-W17', disposition: 'COVERED_BY_W04_W17', label: 'COVERED_BY_W04_W17', source: 'React Router redirect; no data', scopeNote: 'Root redirect to the executive dashboard.', tests: [] },
  { path: '/executive', routesKey: 'executive', component: 'ExecutiveDashboard', group: 'W04–W17 (not a W18 surface)', scope: 'W04-W17', disposition: 'COVERED_BY_W04_W17', label: 'COVERED_BY_W04_W17', source: 'api/executive → /api/executive (server executive-transport)', scopeNote: 'Executive summary; W09/W17 scope.', tests: ['src/features/executive/*.test.tsx'] },
  { path: '/portfolio', routesKey: 'portfolio', component: 'PortfolioWorkspace', group: 'W04–W17 (not a W18 surface)', scope: 'W04-W17', disposition: 'COVERED_BY_W04_W17', label: 'COVERED_BY_W04_W17', source: 'W09 revision-bound portfolio read; W17 portfolioMode (ACTUAL/REFERENCE/DEGRADED)', scopeNote: 'User portfolio workspace; W09/W13/W17 scope.', tests: ['src/features/user-portfolios/*.test.tsx', 'src/features/portfolio/*.test.tsx'] },
  { path: '/portfolio/*', routesKey: null, component: 'PortfolioWorkspace', group: 'W04–W17 (not a W18 surface)', scope: 'W04-W17', disposition: 'COVERED_BY_W04_W17', label: 'COVERED_BY_W04_W17', source: 'same as /portfolio', scopeNote: 'Nested-path alias of /portfolio.', tests: [] },
  { path: '/broker-holdings', routesKey: 'brokerHoldings', component: 'BrokerHoldingsPreview', group: 'W04–W17 (not a W18 surface)', scope: 'W04-W17', disposition: 'COVERED_BY_W04_W17', label: 'COVERED_BY_W04_W17', source: 'WS-A broker-import package consumer (IPD iips-broker-import pin)', scopeNote: 'Broker holdings preview; WS-A scope.', tests: ['src/features/broker-holdings/*.test.tsx'] },
  { path: '/user-portfolios', routesKey: null, component: 'UserPortfolioList', group: 'W04–W17 (not a W18 surface)', scope: 'W04-W17', disposition: 'COVERED_BY_W04_W17', label: 'COVERED_BY_W04_W17', source: 'W09 revision-bound holdings read via IPD G2 IPC', scopeNote: 'Certified read-only user portfolio list; W09 scope.', tests: ['src/features/user-portfolios/*.test.tsx'] },
  { path: '/personal-portfolio', routesKey: null, component: 'PersonalPortfolio', group: 'W04–W17 (not a W18 surface)', scope: 'W04-W17', disposition: 'COVERED_BY_W04_W17', label: 'COVERED_BY_W04_W17', source: 'durable manual portfolio editor (owner-scoped persistence)', scopeNote: 'Local single-user personal portfolio (Program Authority 2026-11-08).', tests: ['src/features/personal-portfolio/*.test.tsx'] },
  { path: '/user-portfolios/import', routesKey: null, component: 'BrokerImportSurface', group: 'W04–W17 (not a W18 surface)', scope: 'W04-W17', disposition: 'COVERED_BY_W04_W17', label: 'COVERED_BY_W04_W17', source: 'WS-A broker import (IPD iips-broker-import pin)', scopeNote: 'Broker import surface; WS-A scope.', tests: ['src/features/portfolio-import/*.test.tsx'] },
  { path: '/user-portfolios/:portfolioId', routesKey: null, component: 'UserPortfolioDetail', group: 'W04–W17 (not a W18 surface)', scope: 'W04-W17', disposition: 'COVERED_BY_W04_W17', label: 'COVERED_BY_W04_W17', source: 'W09 revision-bound holdings read via IPD G2 IPC', scopeNote: 'Certified read-only portfolio detail; W09 scope.', tests: ['src/features/user-portfolios/*.test.tsx'] },
  { path: '/user-portfolios/:portfolioId/valuation', routesKey: null, component: 'PortfolioValuationResultPage', group: 'W04–W17 (not a W18 surface)', scope: 'W04-W17', disposition: 'COVERED_BY_W04_W17', label: 'COVERED_BY_W04_W17', source: 'in-memory take-once handoff from the explicit W17 valuation action (no storage, no re-fetch)', scopeNote: 'Downloads-only valuation result screen (PDF/XLSX of the received response); W17 flow scope. Direct visit without a held result reports unavailable and never re-runs a valuation.', tests: ['src/features/user-portfolios/valuation/*.test.tsx'] },
  { path: '/identity-coverage', routesKey: 'identityCoverage', component: 'IdentityCoveragePage', group: 'W04–W17 (not a W18 surface)', scope: 'W04-W17', disposition: 'COVERED_BY_W04_W17', label: 'COVERED_BY_W04_W17', source: 'IID identity sources (eligible roster, listing map, corporate-action table)', scopeNote: 'IID-1 identity coverage; fails closed when identity sources are unavailable.', tests: ['src/features/investment/*.test.tsx'] },
  { path: '/investment/company/:issuerId', routesKey: 'companyAssessment', component: 'CompanyAssessmentPage', group: 'W04–W17 (not a W18 surface)', scope: 'W04-W17', disposition: 'COVERED_BY_W04_W17', label: 'COVERED_BY_W04_W17', source: 'IID-3 persisted company assessment plus W-32 issuer-scoped W-29 quote context', scopeNote: 'Persisted assessment behavior is unchanged; W-32 price context resolves exact issuer/security/listing identity and remains separate from the stored assessment.', tests: ['src/features/investment/CompanyAssessmentPage.test.tsx', 'src/features/investment/CompanyPriceContext.test.tsx'] },
  { path: '/investment', routesKey: 'investmentIntelligence', component: 'InvestmentLandingPage', group: 'W04–W17 (not a W18 surface)', scope: 'W04-W17', disposition: 'COVERED_BY_W04_W17', label: 'COVERED_BY_W04_W17', source: 'IID overview', scopeNote: 'Investment Intelligence landing (IID-01/02/03).', tests: ['src/features/investment/*.test.tsx'] },
  { path: '/investment/coverage', routesKey: 'investmentCoverage', component: 'InvestmentCoveragePage', group: 'W04–W17 (not a W18 surface)', scope: 'W04-W17', disposition: 'COVERED_BY_W04_W17', label: 'COVERED_BY_W04_W17', source: 'served dataset coverage (W05 financial coverage)', scopeNote: 'IID-6 investment coverage at its authoritative path.', tests: ['src/features/investment/*.test.tsx'] },
  { path: '/investment/stock-intelligence', routesKey: 'stockIntelligence', component: 'StockIntelligencePage', group: 'W04–W17 (not a W18 surface)', scope: 'W04-W17', disposition: 'COVERED_BY_W04_W17', label: 'COVERED_BY_W04_W17', source: 'IID capability workspace', scopeNote: 'IID capability workspace (WI-1).', tests: ['src/features/investment/*.test.tsx'] },
  { path: '/investment/holding-decisions', routesKey: 'holdingDecisions', component: 'HoldingDecisionsPage', group: 'W04–W17 (not a W18 surface)', scope: 'W04-W17', disposition: 'COVERED_BY_W04_W17', label: 'COVERED_BY_W04_W17', source: 'IID capability workspace', scopeNote: 'IID capability workspace (WI-2).', tests: ['src/features/investment/*.test.tsx'] },
  { path: '/investment/change-intelligence', routesKey: 'changeIntelligence', component: 'ChangeIntelligencePage', group: 'W04–W17 (not a W18 surface)', scope: 'W04-W17', disposition: 'COVERED_BY_W04_W17', label: 'COVERED_BY_W04_W17', source: 'IID capability workspace', scopeNote: 'IID capability workspace (WI-3).', tests: ['src/features/investment/*.test.tsx'] },
  { path: '/investment/candidate/:securityId', routesKey: 'candidateAssessment', component: 'CandidateAssessmentPage', group: 'W04–W17 (not a W18 surface)', scope: 'W04-W17', disposition: 'COVERED_BY_W04_W17', label: 'COVERED_BY_W04_W17', source: 'IID candidate assessment (no portfolio required)', scopeNote: 'IID candidate flow.', tests: ['src/features/investment/*.test.tsx'] },
  { path: '/reports', routesKey: 'reports', component: 'ReportsWorkspace', group: 'W04–W17 (not a W18 surface)', scope: 'W04-W17', disposition: 'COVERED_BY_W04_W17', label: 'COVERED_BY_W04_W17', source: 'NP-06 governed reports (persisted artifacts)', scopeNote: 'Reports workspace; W16/NP-06 scope.', tests: ['src/features/reports/*.test.tsx'] },
  { path: '/reports/:reportId', routesKey: 'reportDetail', component: 'ReportDetail', group: 'W04–W17 (not a W18 surface)', scope: 'W04-W17', disposition: 'COVERED_BY_W04_W17', label: 'COVERED_BY_W04_W17', source: 'NP-06 governed report artifact', scopeNote: 'Report detail; W16/NP-06 scope.', tests: ['src/features/reports/*.test.tsx'] },

  // ---------------------------------------------------------------- Research
  { path: '/research', routesKey: 'research', component: 'FeaturePlaceholder("Research")', group: 'Research', scope: 'W18', disposition: 'PLACEHOLDER_RETAIN', label: 'PLACEHOLDER_NOT_IMPLEMENTED', source: 'none (FeatureNotImplemented)', scopeNote: 'Index route only; the four research children below are real surfaces. Retained as a truthfully labelled placeholder; no invented landing page.', tests: [] },
  { path: '/research/company/:id', routesKey: 'researchCompany', component: 'CompanyIntelligence', group: 'Research', scope: 'W18', disposition: 'RETAIN_EXTENSION_DEFERRED', label: 'CERTIFIED_SNAPSHOT', source: 'api/company → /api/company/:id (certified sector-reference outputs; "No frontend analytical …")', scopeNote: 'The id is a sector reference, not an issuer/security identity; W-32 never attaches a quote here. Per-sector gaps remain disclosed, and issuer-specific price context is only on /investment/company/:issuerId after governed identity resolution.', tests: ['src/features/company/CompanyIntelligence.test.tsx'] },
  { path: '/research/sector/:id', routesKey: 'researchSector', component: 'SectorIntelligence', group: 'Research', scope: 'W18', disposition: 'RETAIN_EXTENSION_DEFERRED', label: 'CERTIFIED_SNAPSHOT', source: 'api/company, api/evidence, api/replay, api/decisionMatrix, api/engines (certified sources)', scopeNote: 'Certified sector engine, decision, pillars and universe position. Extension deferred (W11/W14).', tests: ['src/features/sector/SectorIntelligence.test.tsx'] },
  { path: '/research/cross-sector', routesKey: 'researchCrossSector', component: 'CrossSectorIntelligence', group: 'Research', scope: 'W18', disposition: 'RETAIN_EXTENSION_DEFERRED', label: 'CERTIFIED_SNAPSHOT', source: 'api/crossSector → /api/cross-sector ("CERTIFIED CSIP outputs ONLY"; presentational sort/filter only)', scopeNote: 'Certified cross-sector ranking; React performs no analytics. Extension (user-portfolio cross-sector aggregation) is W14 and deferred.', tests: ['src/features/cross-sector/CrossSectorIntelligence.test.tsx'] },
  { path: '/research/engines', routesKey: null, component: 'EngineRegistry', group: 'Research', scope: 'W18', disposition: 'RETAIN', label: 'CERTIFIED_SNAPSHOT', source: 'api/engines → /api/engines (governed EngineRegistry; CertifiedBadge + FreshnessBadge "snapshot")', scopeNote: 'Certified engine registry listing. Execution (/api/engines/:engineId/execute) is a governed engine act, not a surface feature; no extension proposed.', tests: ['src/features/engines/EngineRegistry.test.tsx'] },
  { path: '/research/macro', routesKey: 'researchMacro', component: 'MacroResearch', group: 'Macro', scope: 'W18', disposition: 'RETAIN', label: 'LIVE_EXTERNAL_DATASET', source: 'api/macro → /api/macro/* → server/macro (mospi-source.ts, mospi-tls.ts)', scopeNote: 'Renders only what /api/macro returned: "no snapshot, no cache fallback and no synthetic observation". Source boundary intact; no extension.', tests: ['src/features/research/MacroResearch.test.tsx', 'server/macro/macro-transport.test.ts', 'server/macro/mospi-source.test.ts', 'server/macro/mospi-tls.test.ts'] },

  // ---------------------------------------------------------------- Intelligence
  { path: '/intelligence/opportunities', routesKey: 'intelligenceOpportunities', component: 'IntelligenceOpportunities', group: 'Intelligence', scope: 'W18', disposition: 'RETAIN_EXTENSION_DEFERRED', label: 'CERTIFIED_SNAPSHOT', source: 'api/crossSector → /api/cross-sector (TOP-N subset of the same certified RankedOpportunity slice)', scopeNote: 'Projection of the certified cross-sector payload — "not three datasets". Extension over actual W11 outputs deferred.', tests: ['src/features/intelligence/IntelligenceOpportunities.test.tsx'] },
  { path: '/intelligence/risks', routesKey: 'intelligenceRisks', component: 'IntelligenceRisks', group: 'Intelligence', scope: 'W18', disposition: 'RETAIN_EXTENSION_DEFERRED', label: 'CERTIFIED_SNAPSHOT', source: 'api/crossSector → /api/cross-sector (certified aggregates only; allocation detail deliberately not rendered)', scopeNote: 'Four certified aggregates, 1:1 from the payload; no invented risk model. Extension deferred.', tests: ['src/features/intelligence/IntelligenceRisks.test.tsx'] },
  { path: '/intelligence/rankings', routesKey: 'intelligenceRankings', component: 'IntelligenceRankings', group: 'Intelligence', scope: 'W18', disposition: 'RETAIN_EXTENSION_DEFERRED', label: 'CERTIFIED_SNAPSHOT', source: 'api/crossSector → /api/cross-sector (certified array order is the product)', scopeNote: 'Ordered comparison in the certified order; never re-ranked client-side. Extension deferred.', tests: ['src/features/intelligence/IntelligenceRankings.test.tsx'] },
  { path: '/intelligence/decision-matrix', routesKey: 'intelligenceDecisionMatrix', component: 'DecisionMatrix', group: 'Intelligence', scope: 'W18', disposition: 'RETAIN_EXTENSION_DECLINED', label: 'CERTIFIED_SNAPSHOT', source: 'api/decisionMatrix → /api/decision-matrix (certified per-company quality × valuation axes)', scopeNote: 'Presentational scatter of certified axes. The platform exposes NO certified quadrant/band classification object, so quadrants are NOT invented (roadmap prohibition). Extension declined.', tests: ['src/features/decision-matrix/DecisionMatrix.test.tsx'] },
  { path: '/intelligence/*', routesKey: 'intelligence', component: 'FeaturePlaceholder("Intelligence")', group: 'Intelligence', scope: 'W18', disposition: 'PLACEHOLDER_RETAIN', label: 'PLACEHOLDER_NOT_IMPLEMENTED', source: 'none (FeatureNotImplemented)', scopeNote: 'Catch-all for undeclared /intelligence paths; truthfully labelled. Retained.', tests: [] },

  // ---------------------------------------------------------------- AI
  { path: '/ai-advisory', routesKey: 'aiExplanation', component: 'AiAdvisory', group: 'AI', scope: 'W18', disposition: 'RETAIN_EXTENSION_DECLINED', label: 'CERTIFIED_SNAPSHOT_AI_LAYER', source: 'api/aiAdvisory → GET /api/ai-advisory/:sectorKey (governed AiAssistedRuntime over the 13 certified sectors)', scopeNote: 'STRICTLY NON-AUTHORITATIVE explanation of a certified engine result; mandatory label "AI EXPLANATION ≠ CERTIFIED RESULT". Personalized AI is a roadmap prohibition → extension declined.', tests: ['src/features/ai-advisory/AiAdvisory.test.tsx', 'server/ai-advisory-transport.test.ts'] },

  // ---------------------------------------------------------------- Screener
  { path: '/screener', routesKey: 'screener', component: 'Screener', group: 'Screener', scope: 'W18', disposition: 'RETAIN_EXTENSION_DECLINED', label: 'CERTIFIED_SNAPSHOT', source: 'api/screener → /api/screener (certified N4 Screen runtime; population derived server-side from the v1.1.0 Replay Baseline over the governed 13-engine set); api/replay captureScreen', scopeNote: 'Frozen certified predicate vocabulary (conviction|quality|growth). Separate NP-12 acceptance stands on its own (GD-7: no certification by transitivity). A "live universe" is prohibited → extension declined.', tests: ['src/features/screener/Screener.test.tsx', 'server/screener/screener-transport.test.ts'] },

  // ---------------------------------------------------------------- Watchlists / Alerts
  { path: '/watchlists', routesKey: 'watchlists', component: 'Watchlists', group: 'Watchlists/Alerts', scope: 'W18', disposition: 'RETAIN_EXTENSION_DECLINED', label: 'PERSISTED_OWNER_STATE', source: 'api/watchlists → /api/watchlists (owner-scoped persisted watchlists over the governed reference universe); api/watchlistQuotes → /api/watchlists/:id/quotes (joined IPD quote projection; STALE never shown as current)', scopeNote: 'Deltas compare each item\'s PERSISTED BASELINE; "NOT a live feed and NOT a time series". Quotes are IPD\'s, via the quote consumption boundary. Alerts: no route exists; a standalone Alerts capability is a roadmap prohibition (RA-13) → declined, not invented.', tests: ['src/features/watchlists/Watchlists.test.tsx', 'src/features/watchlists/Watchlists.Quotes.test.tsx', 'server/watchlists/watchlists-service.test.ts', 'server/watchlists/watchlists-quotes.test.ts', 'server/watchlists/watchlists-transport.test.ts', 'server/watchlists/watchlists-transport-owner-context.test.ts', 'server/watchlists/governed-reference-universe-membership.test.ts'] },

  // ---------------------------------------------------------------- Evidence / Snapshots / Replay
  { path: '/evidence', routesKey: 'evidence', component: 'EvidenceLanding', group: 'Evidence/Snapshots/Replay', scope: 'W18', disposition: 'RETAIN', label: 'CERTIFIED_SNAPSHOT', source: 'api/executive → /api/executive; requires provenance.freshness === "SNAPSHOT" (CertifiedBadge + FreshnessBadge "snapshot")', scopeNote: 'Evidence landing over certified snapshot provenance; fails closed when freshness is not SNAPSHOT. No extension.', tests: ['src/features/evidence/EvidenceLanding.test.tsx'] },
  { path: '/evidence/snapshots', routesKey: 'evidenceSnapshots', component: 'FeaturePlaceholder("Evidence Snapshots")', group: 'Evidence/Snapshots/Replay', scope: 'W18', disposition: 'PLACEHOLDER_RETAIN', label: 'PLACEHOLDER_NOT_IMPLEMENTED', source: 'none (FeatureNotImplemented)', scopeNote: 'Durable snapshots are NOT claimable (RA-14 aliases NOT_PERFORMED). Retained as a truthfully labelled placeholder; no invented durable snapshot store.', tests: [] },
  { path: '/evidence/replay', routesKey: null, component: 'FeaturePlaceholder("Evidence Replay")', group: 'Evidence/Snapshots/Replay', scope: 'W18', disposition: 'PLACEHOLDER_RETAIN', label: 'PLACEHOLDER_NOT_IMPLEMENTED', source: 'none (FeatureNotImplemented)', scopeNote: 'Replay index placeholder; durable replay NOT claimable. Retained as placeholder.', tests: [] },
  { path: '/evidence/replay/:id', routesKey: 'evidenceReplay', component: 'ReplayExplorer', group: 'Evidence/Snapshots/Replay', scope: 'W18', disposition: 'RETAIN_EXTENSION_DECLINED', label: 'PROCESS_LOCAL_REFERENCE', source: 'api/replay → /api/replay/:id (a REAL process-local Screen original; replay only on explicit user action)', scopeNote: 'Capture-occurrence inspection and explicit replay of a process-local original. NOT durable replay (RA-14) — extending it into durable replay is declined until W16 evidences it.', tests: ['src/features/replay/ReplayExplorer.test.tsx', 'server/replay/replay-transport.test.ts', 'server/replay/GovernedScreenReplayService.test.ts', 'server/replay/ScreenEvaluationSnapshot.test.ts', 'server/replay/replay-application.integration.test.ts'] },
  { path: '/evidence/:id', routesKey: 'evidenceDetail', component: 'EvidenceExplorer', group: 'Evidence/Snapshots/Replay', scope: 'W18', disposition: 'RETAIN', label: 'PROCESS_LOCAL_REFERENCE', source: 'api/evidence → /api/evidence/:id (chain: Decision → Drivers → Metrics → Evidence → Snapshot → Provenance → Replay)', scopeNote: '"Why did the certified platform produce this result?" without recalculating. No extension.', tests: ['src/features/evidence/EvidenceExplorer.test.tsx'] },

  // ---------------------------------------------------------------- Collaboration / Settings
  { path: '/collaboration', routesKey: 'collaboration', component: 'Collaboration', group: 'Collaboration', scope: 'W18', disposition: 'RETAIN', label: 'PERSISTED_OWNER_STATE', source: 'api/collaboration → /api/collaboration (UI10 private owner-scoped research threads/comments over the CLOSED governed reference set)', scopeNote: 'Owner-scoped persistence only; another owner sees nothing. No cross-user or shared capability invented. No extension.', tests: ['src/features/collaboration/Collaboration.test.tsx', 'server/collaboration/collaboration-service.test.ts', 'server/collaboration/collaboration-transport.test.ts', 'server/collaboration/collaboration-route-integration.test.ts', 'server/collaboration/collaboration-transport-owner-context.test.ts'] },
  { path: '/settings', routesKey: 'settings', component: 'Settings', group: 'Settings', scope: 'W18', disposition: 'RETAIN_EXTENSION_DECLINED', label: 'PERSISTED_OWNER_STATE', source: 'api/settings → /api/settings, /api/settings/reset (server-owned effective preference state)', scopeNote: 'BOUNDED MODEL: the governed personal preference (theme) only; no browser storage, never manufactures identity. A "settings selector" is a roadmap prohibition → extension declined.', tests: ['src/features/settings/Settings.test.tsx'] },

  // ---------------------------------------------------------------- DHAN
  { path: '/dhan/instruments', routesKey: 'dhanInstrumentSearch', component: 'DhanInstrumentSearch', group: 'DHAN', scope: 'W18', disposition: 'RETAIN', label: 'IPD_MARKET_DATA', source: 'api/dhanIdentity → /api/dhan/instruments/search (forwarded to IPD /v1/instruments/search); offline-snapshot flag rendered explicitly', scopeNote: 'Instrument reference search forwarded to IPD; an offline snapshot is flagged, never presented as a live result. No extension.', tests: ['src/features/dhan/DhanInstrumentSearch.test.tsx', 'src/features/dhan/DhanInstrumentSearchPresentation.test.tsx', 'src/features/dhan/DhanInstrumentSearchStyles.test.ts'] },
  { path: '/dhan/connection-status', routesKey: 'dhanConnectionStatus', component: 'DhanConnectionStatus', group: 'DHAN', scope: 'W18', disposition: 'RETAIN', label: 'IPD_MARKET_DATA', source: 'api/dhanHealth → /api/dhan/health (IPD provider connection health; read-only, credential-free)', scopeNote: 'VERIFIED_LOCAL_ONLY and VERIFIED_VENDOR_ACCEPTED rendered as DISTINCT outcomes (D-7 §3); local readiness is never presented as vendor acceptance. No extension.', tests: ['src/features/dhan/DhanConnectionStatus.test.tsx'] },
  { path: '/dhan/quotes', routesKey: 'dhanQuotes', component: 'DhanQuotes', group: 'DHAN', scope: 'W18', disposition: 'RETAIN', label: 'IPD_MARKET_DATA', source: 'api/dhanMarketData → /api/dhan/quotes (IPD D01 quotes via the market-data transport); api/dhanIdentity for instrument selection', scopeNote: 'FreshnessBadge from the served quote freshness (live|snapshot|stale|unavailable|replay) — never fabricated. No extension.', tests: ['src/features/dhan/DhanMarketData.test.tsx'] },
  { path: '/dhan/historical', routesKey: 'dhanHistorical', component: 'DhanHistorical', group: 'DHAN', scope: 'W18', disposition: 'RETAIN', label: 'IPD_MARKET_DATA', source: 'api/dhanMarketData (Dhan D02 OHLCV via IPD) and api/equicoreHistorical (EquiCore EOD, Phase C explicit source selection EQUICORE_NSE_EOD | DHAN_D02_OHLCV; D-4.2 no silent fallback)', scopeNote: 'Explicit, disclosed source selection; no blending, no silent fallback; an absent or stale series is never presented as current. EquiCore Phase C acceptance (IRR-AC-05) is NOT established by this surface. No further extension in W18.', tests: ['src/features/dhan/DhanMarketData.test.tsx', 'src/features/dhan/EquicoreHistorical.test.tsx'] },
  { path: '/dhan/freshness', routesKey: 'dhanFreshness', component: 'DhanFreshnessStatus', group: 'DHAN', scope: 'W18', disposition: 'RETAIN', label: 'IPD_MARKET_DATA', source: 'api/dhanMarketData → /api/dhan/freshness (IPD freshness verdicts)', scopeNote: 'NEVER shows LIVE: IPD GOOD maps to IRR SNAPSHOT (RA-15: IPD retains market freshness). No extension.', tests: ['src/features/dhan/DhanFreshnessStatus.test.tsx'] },

  // ---------------------------------------------------------------- catch-all
  { path: '*', routesKey: null, component: 'FeaturePlaceholder("Unknown route")', group: 'W04–W17 (not a W18 surface)', scope: 'W04-W17', disposition: 'PLACEHOLDER_RETAIN', label: 'PLACEHOLDER_NOT_IMPLEMENTED', source: 'none (FeatureNotImplemented)', scopeNote: 'Unknown-route placeholder; truthfully labelled.', tests: [] },
];

/** Roadmap prohibitions that the disposition above must never violate (acceptance checklist). */
export const W18_PROHIBITED_INVENTIONS = [
  'invented quadrants',
  'personalized AI',
  'monitoring',
  'live universe',
  'durable replay',
  'settings selector',
  'standalone Alerts',
] as const;

export const W18_DISPOSITION_RECORD_PATH =
  'docs/integration/W18-INDEPENDENT-SURFACES-ROUTE-INVENTORY-AND-DISPOSITION-2026-12-05.md';
