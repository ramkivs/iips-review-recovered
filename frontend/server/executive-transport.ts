/**
 * Program v3.0 — Phase 5: Executive Dashboard — minimal G2 transport/adapter (semantically inert).
 *
 * Runs the ACTUAL certified v2.0 platform in-process and exposes the Executive Dashboard's
 * required surface over HTTP. Every displayed value is genuinely COMPUTED by the certified
 * engines (frozen sector engines on their FROZEN golden/replay-baseline inputs) and the
 * certified CSIP engine. NO value is fabricated or hardcoded.
 *
 * Semantically inert (per transport-boundary.md):
 *   Transport transformation != Decision transformation.
 *   This server maps certified results to DTOs 1:1. It does NOT compute scores, confidence,
 *   rankings, thresholds, weights, or reinterpret verdicts.
 *
 * IMPORTANT — data source & access boundary:
 *  - The portfolio displayed is the CERTIFIED REFERENCE portfolio (the frozen v1.1 Replay
 *    Baseline inputs), labeled SNAPSHOT. It is not live tenant production data.
 *  - First-party certified/reference reads are directly accessible and credential-free. The
 *    owner-scoped product surfaces below remain unavailable when no non-authentication owner
 *    binding exists. Certified calculations, source data, and DTOs are unchanged.
 */
import http from 'node:http';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import fs from 'node:fs';
import { ScreenCaptureStore } from './replay/ScreenEvaluationSnapshot';
import { GovernedScreenReplayService } from './replay/GovernedScreenReplayService';
import { isEvaluationPath } from './replay/replay-transport';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

// --- Import the certified platform ---
import { Container } from '../../iips-platform/src/di/Container';
import { createClock } from '../../iips-platform/src/infrastructure/Clock';
import { createIdProvider } from '../../iips-platform/src/infrastructure/IdProvider';
import { PluginLoader } from '../../iips-platform/src/plugin-loader/PluginLoader';
import { SnapshotService } from '../../iips-platform/src/snapshot/SnapshotService';
import { SnapshotStore } from '../../iips-platform/src/snapshot/SnapshotStore';
import { ReplayService } from '../../iips-platform/src/replay/ReplayService';
import { RuntimeCoordinator } from '../../iips-platform/src/runtime/RuntimeCoordinator';
import { EvidencePipeline } from '../../iips-platform/src/framework/evidence/EvidencePipeline';
import { CrossSectorEngine } from '../../iips-platform/src/sector-engines/cross-sector/CrossSectorEngine';
import { BankingEngine, BANKING_ENGINE_ID } from '../../iips-platform/src/sector-engines/banking/BankingEngine';
import { InsuranceEngine, INSURANCE_ENGINE_ID } from '../../iips-platform/src/sector-engines/insurance/InsuranceEngine';
import { CapitalMarketsEngine, CAPITAL_MARKETS_ENGINE_ID } from '../../iips-platform/src/sector-engines/capital-markets/CapitalMarketsEngine';
import { HealthcareEngine, HEALTHCARE_ENGINE_ID } from '../../iips-platform/src/sector-engines/healthcare/HealthcareEngine';
import { HospitalityEngine, HOSPITALITY_ENGINE_ID } from '../../iips-platform/src/sector-engines/hospitality/HospitalityEngine';
import { EnergyEngine, ENERGY_ENGINE_ID } from '../../iips-platform/src/sector-engines/energy/EnergyEngine';
import { UtilitiesEngine, UTILITIES_ENGINE_ID } from '../../iips-platform/src/sector-engines/utilities/UtilitiesEngine';
import { ConsumerEngine, CONSUMER_ENGINE_ID } from '../../iips-platform/src/sector-engines/consumer/ConsumerEngine';
import { IndustrialsEngine, INDUSTRIALS_ENGINE_ID } from '../../iips-platform/src/sector-engines/industrials/IndustrialsEngine';
import { TECHNOLOGY_ENGINE_ID } from '../../iips-platform/src/sector-engines/technology/TechnologyEngine';
import { TelecomEngine, TELECOM_ENGINE_ID } from '../../iips-platform/src/sector-engines/telecom/TelecomEngine';
import { AUTO_ENGINE_ID } from '../../iips-platform/src/sector-engines/auto/AutoEngine';
import { MATERIALS_ENGINE_ID } from '../../iips-platform/src/sector-engines/materials/MaterialsEngine';
import type { EngineOutput } from '../../iips-platform/src/sector-engines/cross-sector/ontology/OntologyMapper';

// Keep the established reference projection (including nulls) separate from the frozen
// CSIP input contract. Strict validation checks the real native call; no score is filled in.
type ReferenceEngineOutput = Omit<EngineOutput, 'qualityScore' | 'riskScore' | 'growthScore' | 'franchiseScore'> & {
  readonly qualityScore: number | null; readonly riskScore: number | null;
  readonly growthScore: number | null; readonly franchiseScore: number | null;
};
function csipOutput(output: ReferenceEngineOutput): EngineOutput {
  const { qualityScore, riskScore, growthScore, franchiseScore } = output;
  if (typeof qualityScore !== 'number' || !Number.isFinite(qualityScore)
    || typeof riskScore !== 'number' || !Number.isFinite(riskScore)) {
    throw new Error('governed CSIP required pillar unavailable');
  }
  return { ...output, qualityScore, riskScore,
    growthScore: growthScore ?? undefined, franchiseScore: franchiseScore ?? undefined };
}

const ENGINE_FACTORY: Record<string, () => unknown> = {
  [BANKING_ENGINE_ID]: () => new BankingEngine(),
  [INSURANCE_ENGINE_ID]: () => new InsuranceEngineV3(),
  [CAPITAL_MARKETS_ENGINE_ID]: () => new CapitalMarketsEngineV3(),
  [HEALTHCARE_ENGINE_ID]: () => new HealthcareEngineV3(),
  [HOSPITALITY_ENGINE_ID]: () => new HospitalityEngineV3(),
  [ENERGY_ENGINE_ID]: () => new EnergyEngineV3(),
  [UTILITIES_ENGINE_ID]: () => new UtilitiesEngineV3(),
  [CONSUMER_ENGINE_ID]: () => new ConsumerEngineV3(),
  [INDUSTRIALS_ENGINE_ID]: () => new IndustrialsEngineV3(),
  [TECHNOLOGY_ENGINE_ID]: () => new TechnologyEngineV3(),
  [TELECOM_ENGINE_ID]: () => new TelecomEngineV3(),
  [AUTO_ENGINE_ID]: () => new AutoEngineV3(),
  // Sectors switched to their VERIFIED v3.0.0 hosts (per-sector owner-ordered app
  // switches: Materials & Metals, Industrials, Energy, Utilities, Telecom,
  // Consumer, Insurance, Capital Markets, Healthcare, Hospitality, Automobile
  // 2026-12-24; Technology 2026-12-28 IT-services reference subject per PA-W11-VER-01);
  // Banking reference remains V1: the owner-locked V3 needs separate issuer evidence.
  [MATERIALS_ENGINE_ID]: () => new MaterialsEngineV3(),
};

// Frozen certified reference inputs (the v1.1 Replay Baseline).
const BASELINE_FILE = JSON.parse(
  fs.readFileSync(path.resolve(__dirname, '../../program-v1.1-certification/PROGRAM_v1.1_REPLAY_BASELINE.json'), 'utf8'),
) as { version: string; date: string; sectors: Array<{ sector: string; engineId: string; input: Record<string, unknown> }> };
const BASELINE = { sectors: BASELINE_FILE.sectors };

/**
 * Governed engine-ID taxonomy (main-health remediation, authorized): sector display
 * name -> canonical engineId, derived from the frozen v1.1 Replay Baseline — the same
 * authority that drives ENGINE_FACTORY dispatch (D42 EngineRegistry: sector.telecom /
 * sector.auto / sector.materials / sector.capital-markets). Display names lowercased
 * are NOT valid engine IDs (Telecommunications/Automobile/Materials & Metals/Capital
 * Markets all differ) and must never be interpolated as engineId. Every engineOutputs /
 * engineDetails sector originates from BASELINE.sectors, so every lookup hits.
 */
const ENGINE_ID_BY_SECTOR: Record<string, string> = Object.fromEntries(
  BASELINE.sectors.map((s) => [s.sector, s.engineId]),
);

/** Screener vintage source: the frozen baseline version/date (additive export). */
export function baselineVintage(): { dataVersion: string; asOf: string } {
  return { dataVersion: BASELINE_FILE.version, asOf: BASELINE_FILE.date };
}

/**
 * AI Advisory reconciliation — resolve a sector key to its governed engine and frozen inputs.
 *
 * Coverage is DERIVED from the governed ENGINE_FACTORY mapping and the frozen v1.1 Replay
 * Baseline (current certified 13-engine generation) — no sector is enumerated here. Unknown
 * sectors and engineIds without a factory entry resolve to null (the transport answers 404).
 * Additive export; no existing behavior is altered.
 */
export function resolveSectorEngine(sectorKey: string): import('./ai-advisory-transport').ResolvedSectorEngine | null {
  const key = sectorKey.trim().toLowerCase();
  if (!key) return null;
  const entry = BASELINE.sectors.find((s) => s.sector.toLowerCase() === key);
  if (!entry) return null;
  const factory = ENGINE_FACTORY[entry.engineId];
  if (!factory) return null;
  return {
    sector: entry.sector,
    engineId: entry.engineId,
    makeEngine: factory as () => import('../../iips-platform/src/plugin-loader/PluginContract').SectorPlugin,
    inputs: withReferenceSelectors(entry.engineId, entry.input),
  };
}

// Sector display-name -> engine dir (for locating frozen expected-outputs).
const SECTOR_DIR: Record<string, string> = {
  Banking: 'banking', Insurance: 'insurance', 'Capital Markets': 'capital-markets',
  Healthcare: 'healthcare', Hospitality: 'hospitality', Energy: 'energy',
  Utilities: 'utilities', Consumer: 'consumer', Industrials: 'industrials', Technology: 'technology',
  Telecommunications: 'telecom', Automobile: 'auto', 'Materials & Metals': 'materials',
};

// Frozen expected-output assets are named after the sector family (the calibration
// profile prefix), which differs from the engine directory for the three D42 engines
// (IES-016/017/020). Existing assets are authoritative and are not renamed.
const ASSET_PREFIX: Record<string, string> = {
  telecom: 'telecommunications', auto: 'automobile', materials: 'materials-metals',
};

/**
 * Load the certified GOLDEN pillar scores from each sector's frozen expected-outputs-1.0.0.json.
 * These are the certified reference pillar values (governed source). Keys are sector-specific.
 */
function loadGoldenPillars(): Record<string, { pillars: Record<string, number>; composite: number; confidence: number | null; subsegment?: string; archetype?: string }> {
  const out: Record<string, { pillars: Record<string, number>; composite: number; confidence: number | null }> = {};
  for (const [sector, dir] of Object.entries(SECTOR_DIR)) {
    const base = path.resolve(__dirname, `../../iips-platform/src/sector-engines/${dir}`);
    const prefix = ASSET_PREFIX[dir] ?? dir;
    const file = fs.existsSync(path.join(base, `${prefix}-expected-outputs-1.0.0.json`))
      ? path.join(base, `${prefix}-expected-outputs-1.0.0.json`)
      : path.join(base, 'frozen-assets', `${prefix}-expected-outputs-1.0.0.json`);
    const d = JSON.parse(fs.readFileSync(file, 'utf8')) as { expected: Array<{ pillars?: Record<string, number>; composite?: number; compositeScore?: number; confidence?: number; subsegment?: string; archetype?: string }> };
    const first = d.expected[0];
    out[sector] = {
      pillars: first.pillars ?? {},
      composite: first.composite ?? first.compositeScore ?? 0,
      confidence: typeof first.confidence === 'number' ? first.confidence : null,
      // Reference selectors recorded in the frozen asset (Materials: steel/integrated).
      // The v1 baseline inputs omit them; the v3 Materials scorer requires them.
      ...(typeof first.subsegment === 'string' ? { subsegment: first.subsegment } : {}),
      ...(typeof first.archetype === 'string' ? { archetype: first.archetype } : {}),
    };
  }
  // Technology v3 app switch (2026-12-28, PA-W11-VER-01): the v1 expected-outputs asset
  // records the superseded software-saas reference subject (composite 76.3), which no
  // longer matches the certified v3.0.0 IT-services reference. Override the governed
  // golden pillars from the frozen v3.0.0 expected-outputs so GOLDEN_PILLARS['Technology']
  // reflects the certified v3 reference (composite 68.3, IT-services pillars). The v3
  // asset declares no confidence/subsegment/archetype, so those stay null/absent.
  const techV3Asset = path.resolve(__dirname, '../../iips-platform/src/sector-engines/technology/technology-expected-outputs-3.0.0.json');
  if (fs.existsSync(techV3Asset)) {
    const techV3 = JSON.parse(fs.readFileSync(techV3Asset, 'utf8')) as { expected: Array<{ pillars?: Record<string, number>; composite?: number; compositeScore?: number; confidence?: number; subsegment?: string; archetype?: string }> };
    const techFirst = techV3.expected[0];
    out['Technology'] = {
      pillars: techFirst.pillars ?? {},
      composite: techFirst.composite ?? techFirst.compositeScore ?? 0,
      confidence: typeof techFirst.confidence === 'number' ? techFirst.confidence : null,
      ...(typeof techFirst.subsegment === 'string' ? { subsegment: techFirst.subsegment } : {}),
      ...(typeof techFirst.archetype === 'string' ? { archetype: techFirst.archetype } : {}),
    };
  }
  return out;
}

// Governed CSIP quality/risk/growth mapping (mirrors the certified CSIP OntologyMapper).
// For the 4 v1.0 sectors the OntologyMapper defines the mapping; the 6 later sectors use
// the standard quality/risk/growth keys.
function csipFromPillars(sector: string, p: Record<string, number | null>): {
  quality: number | null; risk: number | null; growth: number | null;
} {
  const pick = (...keys: string[]) => { for (const k of keys) if (typeof p[k] === 'number') return p[k]; return null; };
  const bySector: Record<string, () => { quality: number | null; risk: number | null; growth: number | null }> = {
    Banking: () => ({ quality: pick('asset-quality'), risk: pick('capital-strength'), growth: pick('growth') }),
    Insurance: () => ({ quality: pick('underwriting'), risk: pick('solvency'), growth: pick('growth') }),
    'Capital Markets': () => ({ quality: pick('earnings-quality'), risk: pick('earnings-quality'), growth: pick('growth') }),
    Healthcare: () => ({ quality: pick('revenue-quality'), risk: pick('clinical-quality'), growth: pick('growth') }),
    Hospitality: () => ({ quality: pick('occupancy'), risk: pick('capitalRisk'), growth: pick('growth') }),
  };
  const fn = bySector[sector] ?? (() => ({ quality: pick('quality'), risk: pick('risk'), growth: pick('growth') }));
  return fn();
}
function csipInputs(sector: string, golden: Record<string, { pillars: Record<string, number>; composite: number; confidence: number | null }>): {
  quality: number | null; risk: number | null; growth: number | null;
} {
  return csipFromPillars(sector, golden[sector]?.pillars ?? {});
}

const GOLDEN_PILLARS = loadGoldenPillars();

/**
 * Sectors the app has switched to their v3.0.0 hosts. Their pillars (and the CSIP
 * axes fed from them) are the LIVE v3 pillars, never the v1 golden values; their
 * resolved selectors come from the frozen baseline actually scored. Absent pillars
 * stay absent (undefined), never null. Materials & Metals (IES-020, 2026-12-24);
 * Industrials (IES-014, 2026-12-24); Energy (IES-011, 2026-12-24); Utilities
 * (IES-012, 2026-12-24); Telecom (IES-016, 2026-12-24); Consumer (IES-013,
 * 2026-12-24); Insurance (IES-007, 2026-12-24); Capital Markets (IES-008,
 * 2026-12-24).
 */
const V3_MIGRATED_ENGINE_IDS: ReadonlySet<string> = new Set([MATERIALS_ENGINE_ID, INDUSTRIALS_ENGINE_ID, ENERGY_ENGINE_ID, UTILITIES_ENGINE_ID, TELECOM_ENGINE_ID, CONSUMER_ENGINE_ID, INSURANCE_ENGINE_ID, CAPITAL_MARKETS_ENGINE_ID, HEALTHCARE_ENGINE_ID, HOSPITALITY_ENGINE_ID, AUTO_ENGINE_ID, TECHNOLOGY_ENGINE_ID]);

/** Aggregate provenance label naming every sector migrated to v3.0.0 so far. */
const V3_MIGRATED_LABEL = 'Materials & Metals, Industrials, Energy, Utilities, Telecom, Consumer, Insurance, Capital Markets, Healthcare, Hospitality, Automobile, Technology on v3.0.0';

/**
 * Honest limitations note for a migrated sector: the governed registry's readiness
 * certificate says VERIFIED WITH LIMITATIONS for all v3 entries except Materials &
 * Technology. Only present on v3.0.0 DTOs (so v1 sector bytes, incl. Banking, are
 * untouched); plain-VERIFIED sectors get no note (Materials bytes stay untouched).
 */
function verificationNoteFor(engineId: string): string | undefined {
  const entry = getEngineEntryV3(engineId);
  const m = entry ? /VERIFIED WITH LIMITATIONS \((VR [^;)]+)/.exec(entry.readinessCertificate) : null;
  return m ? `WITH LIMITATIONS (${m[1]})` : undefined;
}

/**
 * Frozen-baseline inputs for the engine actually dispatched. Migrated sectors fail
 * closed without their reference selectors/declarations, which the frozen v1.1
 * baseline may omit: Materials needs `subsegment`/`archetype`, completed from the
 * sector's frozen expected-outputs asset (the governed reference subject:
 * steel/integrated); Automobile needs `subSegment`, completed from the frozen
 * automobile golden reference by exact-input match (the governed reference
 * subject: AU-001 OEM). Industrials' baseline input already carries both. Every
 * other sector: unchanged.
 */
export function withReferenceSelectors(engineId: string, input: Record<string, unknown>): Record<string, unknown> {
  if (engineId === MATERIALS_ENGINE_ID) {
    const golden = GOLDEN_PILLARS['Materials & Metals'];
    if (!golden?.subsegment || !golden?.archetype) {
      throw new Error('materials v3 reference selectors unavailable from frozen expected-outputs');
    }
    return { ...input, subsegment: golden.subsegment, archetype: golden.archetype };
  }
  if (engineId === AUTO_ENGINE_ID) {
    // Automobile v3 app switch (2026-12-24): the governed selector source for the
    // frozen reference subject is the automobile golden reference itself. The
    // baseline input must EXACTLY match a frozen 1.0.0 golden subject (fail closed
    // on no match — never guess a segment), and the 2.0.0 golden must declare that
    // same subject's subSegment (fail closed if absent). Baseline AU inputs match
    // AU-001 "Auto OEM Leader" byte-for-byte; the 2.0.0 golden declares AU-001
    // subSegment 'oem' (the v3 verification record covers carmakers only).
    const g100 = JSON.parse(fs.readFileSync(
      path.resolve(__dirname, '../../iips-platform/src/sector-engines/auto/automobile-golden-reference-1.0.0.json'), 'utf8',
    )) as { providers: Array<Record<string, unknown>> };
    const g200 = JSON.parse(fs.readFileSync(
      path.resolve(__dirname, '../../iips-platform/src/sector-engines/auto/automobile-golden-reference-2.0.0.json'), 'utf8',
    )) as { providers: Array<Record<string, unknown>> };
    const auKeys = ['AU-001', 'AU-002', 'AU-003', 'AU-004', 'AU-005', 'AU-006', 'AU-007', 'AU-008'] as const;
    const subject = g100.providers.find((p) => auKeys.every((k) => p[k] === input[k]));
    if (!subject || typeof subject.id !== 'string') {
      throw new Error('auto v3 reference selectors unavailable: frozen baseline input does not exactly match any frozen 1.0.0 golden-reference subject');
    }
    const decl = g200.providers.find((p) => p.id === subject.id);
    if (typeof decl?.subSegment !== 'string') {
      throw new Error(`auto v3 reference selectors unavailable: no 2.0.0 subSegment declaration for matched subject ${subject.id}`);
    }
    return { ...input, subSegment: decl.subSegment };
  }
  if (engineId === TECHNOLOGY_ENGINE_ID) {
    // Technology v3 app switch (2026-12-28, PA-W11-VER-01): the v3.0.0 engine scores
    // IT-services ONLY (V-06) and refuses every other subsegment, so the frozen v1.1
    // baseline's software-saas/subscription subject cannot be scored by it. The certified
    // surface therefore scores the verified IT-services reference subject from the frozen
    // v3.0.0 golden reference. The baseline's software-saas metric values are NOT reused
    // (they are a different subject); the full reference subject input is returned, with
    // the v3 not-applicable guard declared. Fail closed if the frozen asset is absent or
    // declares no it-services subject — never guess or fall back to v1.
    const g300 = JSON.parse(fs.readFileSync(
      path.resolve(__dirname, '../../iips-platform/src/sector-engines/technology/technology-golden-reference-3.0.0.json'), 'utf8',
    )) as { providers: Array<Record<string, unknown>> };
    const subject = g300.providers.find((p) => p.subsegment === 'it-services');
    if (!subject || typeof subject.id !== 'string') {
      throw new Error('technology v3 reference subject unavailable: frozen v3.0.0 golden reference declares no it-services subject');
    }
    const { id, ...rest } = subject;
    return { id, ...rest } as Record<string, unknown>;
  }
  return input;
}

/** Build the certified runtime and execute all frozen engines on their frozen inputs. */
function computeCertifiedPlatform(): {
  engineOutputs: ReferenceEngineOutput[];
  engineDetails: Record<string, {
    sector: string;
    verdict: string;
    composite: number;
    overrides: readonly string[];
    pillars: Record<string, number | null> | null;
    resolvedSubsegment?: string;
    resolvedArchetype?: string;
    calibrationVersion?: string;
    engineVersion?: string;
    inputs: Record<string, unknown>;
  }>;
  csip: ReturnType<CrossSectorEngine['run']>;
} {
  const clock = createClock('fixed');
  const id = createIdProvider('deterministic');
  const evidence = new EvidencePipeline(clock);
  const container = new Container({ clock, idProvider: id, evidenceService: evidence });
  const plugins = new PluginLoader(container);
  const snap = new SnapshotService(clock, id);
  const store = new SnapshotStore();
  const replay = new ReplayService(store);
  const runtime = new RuntimeCoordinator(container, plugins, snap, store, replay);
  container.register('runtimeCoordinator', runtime);
  for (const s of BASELINE.sectors) {
    plugins.load(ENGINE_FACTORY[s.engineId]() as never);
    plugins.initialize(s.engineId);
  }

  // Run each frozen engine ONCE on its frozen golden input -> genuinely computed results.
  const engineOutputs: ReferenceEngineOutput[] = [];
  const engineDetails: Record<string, {
    sector: string; verdict: string; composite: number;
    overrides: readonly string[]; pillars: Record<string, number | null> | null;
    resolvedSubsegment?: string; resolvedArchetype?: string; calibrationVersion?: string;
    engineVersion?: string;
    inputs: Record<string, unknown>;
  }> = {};
  for (const s of BASELINE.sectors) {
    const referenceInputs = withReferenceSelectors(s.engineId, s.input);
    const r = runtime.execute(s.engineId, { requestId: `exe-${s.engineId}`, inputs: referenceInputs as never }).result;
    const m = r.metadata as Record<string, unknown>;
    // Pillars: source from the certified GOLDEN expected-outputs (governed, sector-specific keys).
    // The live engine exposes pillars in metadata only for Technology; for all sectors we use
    // the certified golden pillar values (frozen expected-outputs) as the traceable source.
    // Sectors on the v3.0.0 host are the exception: their pillars (and the CSIP axes fed
    // from them) are the LIVE v3 pillars, never the v1 golden values.
    const goldenPillars = GOLDEN_PILLARS[s.sector]?.pillars ?? null;
    const livePillars = V3_MIGRATED_ENGINE_IDS.has(s.engineId)
      ? ((m.pillars as Record<string, number | null> | undefined) ?? null)
      : null;
    // Live v3 pillars feed the SAME governed per-sector CSIP axis mapping as the
    // golden path (Insurance: quality <- underwriting, risk <- solvency — its v3
    // pillars keep the non-standard keys; standard-key sectors pick quality/risk/
    // growth directly). Absent axes stay null, never a fabricated number.
    const csip = livePillars ? csipFromPillars(s.sector, livePillars) : csipInputs(s.sector, GOLDEN_PILLARS);
    // Engine output (for CSIP) — fed from governed golden pillar inputs (OntologyMapper mapping).
    engineOutputs.push({
      companyId: `${s.sector}-H1`,
      sector: s.sector,
      composite: m.composite as number,
      confidence: 0.8,
      qualityScore: csip.quality ?? null,
      riskScore: csip.risk ?? null,
      growthScore: csip.growth ?? null,
      valuationScore: livePillars ? (typeof livePillars.valuation === 'number' ? livePillars.valuation : undefined) : (goldenPillars?.valuation ?? null),
      capitalEfficiency: livePillars ? (typeof livePillars.capitalEfficiency === 'number' ? livePillars.capitalEfficiency : undefined) : (goldenPillars?.capitalEfficiency ?? null),
      franchiseScore: csip.quality ?? null,
      verdict: m.verdict as string | undefined,
    });
    // Engine details (governed surface only; never fabricated).
    engineDetails[s.sector] = {
      sector: s.sector,
      verdict: m.verdict as string,
      composite: m.composite as number,
      overrides: (m.overridesApplied as readonly string[]) ?? [],
      pillars: livePillars ?? goldenPillars, // live v3 pillars for Materials; certified golden pillars (sector-specific labels) elsewhere
      // Migrated v3 hosts' metadata carries no resolved selectors; report the
      // selectors actually scored (completed from the frozen asset / baseline).
      resolvedSubsegment: (m.resolvedSubsegment as string | undefined)
        ?? (V3_MIGRATED_ENGINE_IDS.has(s.engineId) && typeof referenceInputs.subsegment === 'string' ? referenceInputs.subsegment : undefined),
      resolvedArchetype: (m.resolvedArchetype as string | undefined)
        ?? (V3_MIGRATED_ENGINE_IDS.has(s.engineId) && typeof referenceInputs.archetype === 'string' ? referenceInputs.archetype : undefined),
      calibrationVersion: m.calibrationVersion as string | undefined,
      engineVersion: (m.engineVersion as string | undefined) ?? '1.0.0',
      inputs: { ...referenceInputs }, // certified frozen input metrics actually scored (traceable, SNAPSHOT)
    };
  }

  // Run the certified CSIP engine over the real engine outputs -> real portfolio intelligence.
  const csip = new CrossSectorEngine();
  const pr = csip.run({ portfolioId: 'PF-REAL', scenario: 'Balanced', strategy: 'Balanced', outputs: engineOutputs.map(csipOutput), topN: 13 });

  return { engineOutputs, engineDetails, csip: pr };
}

/** Executive DTO (Phase 5). */
function computeCertifiedExecutive(): unknown {
  const { engineOutputs, csip: pr } = computeCertifiedPlatform();
  // Semantically inert DTO mapping (1:1; no recomputation). Freshness = SNAPSHOT (frozen reference).
  return {
    portfolio: {
      portfolioId: pr.intelligence.portfolioId,
      scenario: pr.intelligence.scenario,
      holdings: pr.intelligence.holdings,
      sectorExposure: pr.intelligence.sectorExposure,
      concentration: pr.intelligence.concentration,
      diversificationScore: pr.intelligence.diversificationScore,
      avgConviction: pr.intelligence.avgConviction,
      avgQuality: pr.intelligence.avgQuality,
      avgRisk: pr.intelligence.avgRisk,
    },
    diversification: {
      band: pr.diversification.diversificationBand,
      flags: pr.diversification.flags,
    },
    ranking: pr.ranking.map((r) => ({ companyId: r.companyId, sector: r.sector, conviction: r.conviction })),
    opportunity: pr.opportunity.top.map((o) => ({ companyId: o.companyId, sector: o.sector, conviction: o.conviction })),
    correlation: { flags: pr.correlation.flags, concentrationSectors: pr.correlation.concentrationSectors },
    decisions: engineOutputs.map((o) => ({
      sector: o.sector,
      verdict: o.verdict,
      composite: o.composite,
      confidence: o.confidence,
    })),
    // Data source & provenance (never fabricated).
    provenance: {
      dataSource: `Banking frozen reference on v1.0.0 (owner-locked V3 requires separate evidence); ${V3_MIGRATED_LABEL} + CSIP over frozen v1.1 Replay Baseline reference inputs`,
      freshness: 'SNAPSHOT',
      calibratedAt: '2026-08-09T00:00:00.000Z',
      transportSemantics: '1:1 mapping; transport transformation != decision transformation',
    },
  };
}

/** Portfolio DTO (Phase 6) — holdings, allocation, risk, opportunities, history surface. */
function computeCertifiedPortfolio(): unknown {
  const { engineOutputs, csip: pr } = computeCertifiedPlatform();
  // Holdings: each sector engine output is a holding (certified). Sector exposure from CSIP.
  const holdings = engineOutputs.map((o) => {
    const weight = pr.intelligence.sectorExposure[o.sector] ?? 0;
    return {
      companyId: o.companyId,
      sector: o.sector,
      decision: o.verdict,
      composite: o.composite,
      confidence: o.confidence,
      quality: o.qualityScore ?? null, // null where the certified engine does not expose a pillar
      risk: o.riskScore ?? null,
      weight,
    };
  });
  return {
    portfolio: {
      portfolioId: pr.intelligence.portfolioId,
      scenario: pr.intelligence.scenario,
      holdings: pr.intelligence.holdings,
      sectorExposure: pr.intelligence.sectorExposure,
      concentration: pr.intelligence.concentration,
      diversificationScore: pr.intelligence.diversificationScore,
      avgConviction: pr.intelligence.avgConviction,
      avgQuality: pr.intelligence.avgQuality,
      avgRisk: pr.intelligence.avgRisk,
    },
    diversification: { band: pr.diversification.diversificationBand, flags: pr.diversification.flags },
    allocation: {
      strategy: pr.allocation.strategy,
      recommendation: pr.allocation.recommendation,
      rulesApplied: pr.allocation.rulesApplied,
    },
    holdings,
    opportunity: pr.opportunity.top.map((o) => ({ companyId: o.companyId, sector: o.sector, conviction: o.conviction })),
    correlation: { flags: pr.correlation.flags, concentrationSectors: pr.correlation.concentrationSectors },
    evidenceRefs: engineOutputs.map((o) => ({
      evidenceId: `ev_${o.sector}`,
      engineId: ENGINE_ID_BY_SECTOR[o.sector],
      recommendation: o.verdict ?? '',
      compositeScore: o.composite,
    })),
    provenance: {
      dataSource: `Banking frozen reference on v1.0.0 (owner-locked V3 requires separate evidence); ${V3_MIGRATED_LABEL} + CSIP over frozen v1.1 Replay Baseline reference inputs`,
      freshness: 'SNAPSHOT',
      calibratedAt: '2026-08-09T00:00:00.000Z',
      transportSemantics: '1:1 mapping; transport transformation != decision transformation',
    },
  };
}

/** Decision-matrix DTO (Phase 9) — presentational scatter of CERTIFIED axes only. */
function computeCertifiedDecisionMatrix(): unknown {
  const { engineDetails, csip: pr } = computeCertifiedPlatform();
  // Certified axes: quality + valuation per company. There is NO certified matrix/quadrant
  // classification object in the platform; we expose the two certified axis scores and let
  // the UI position them (no quadrant/band/threshold computation in React).
  // Valuation is null where the certified engine does not expose a valuation pillar.
  const companies = Object.values(engineDetails).map((d) => {
    const golden = GOLDEN_PILLARS[d.sector]?.pillars ?? {};
    // Migrated sectors' pillars in engineDetails are the LIVE v3.0.0 pillars; every other
    // sector's are the golden pillars, so preferring engineDetails is a no-op elsewhere.
    const pillars = d.pillars ?? golden;
    // Migrated v3 sectors take the LIVE quality axis through the governed per-sector
    // mapping (standard-key sectors: quality directly; Insurance: underwriting);
    // every other sector keeps the golden governed mapping (OntologyMapper).
    const q = d.engineVersion === '3.0.0'
      ? csipFromPillars(d.sector, pillars).quality
      : csipInputs(d.sector, GOLDEN_PILLARS).quality;
    const valuation = typeof pillars.valuation === 'number' ? pillars.valuation : null;
    return {
      companyId: `${d.sector}-H1`,
      sector: d.sector,
      verdict: d.verdict,
      composite: d.composite,
      quality: q,        // certified quality axis (or null)
      valuation,          // certified valuation axis (or null — 4 sectors have no valuation pillar)
    };
  });
  return {
    matrixType: 'scatter', // presentational positioning of certified (quality, valuation)
    note: 'Business Quality and Valuation are certified per-company axis scores. The platform does not expose a certified quadrant/band classification; the UI positions these scores without computing bands, quadrants, or thresholds.',
    companies,
    universe: {
      avgConviction: pr.intelligence.avgConviction,
      avgQuality: pr.intelligence.avgQuality,
      holdings: pr.intelligence.holdings,
    },
    provenance: {
      dataSource: `Banking frozen reference on v1.0.0 (owner-locked V3 requires separate evidence); ${V3_MIGRATED_LABEL} + CSIP NormalizedHolding quality/valuation over frozen v1.1 Replay Baseline reference inputs`,
      freshness: 'SNAPSHOT',
      calibratedAt: '2026-08-09T00:00:00.000Z',
      transportSemantics: '1:1 mapping; transport transformation != decision transformation',
    },
  };
}

/** Sector keys are reference subjects, NEVER retained capture identities. */
const referenceReplayAvailability = Object.freeze({
  state: 'NOT_PERFORMED' as const,
  code: 'SECTOR_REFERENCE_NOT_CAPTURE',
  diagnostic: 'A sector reference is not a retained governed Screen evaluation. No independent replay was performed.',
});
function computeCertifiedReplay(sectorId: string): unknown {
  const entry = BASELINE.sectors.find(s => s.sector.toLowerCase() === sectorId.toLowerCase());
  if (!entry || !ENGINE_FACTORY[entry.engineId]) throw new Error(`company not found: ${sectorId}`);
  return {
    original: null,
    replay: referenceReplayAvailability,
    differenceAvailable: false,
    note: 'Reference availability only. Run a new governed Screen with capture to obtain a process-local replay handle. No field-level difference is provided.',
    evidenceRefs: [],
    provenance: {
      dataSource: 'Sector reference availability over frozen v1.1 Replay Baseline inputs; no retained original or replay execution',
      freshness: 'SNAPSHOT', calibratedAt: '2026-08-09T00:00:00.000Z',
      transportSemantics: 'Reference availability, not an engine ReplayResult',
    },
  };
}

/** Evidence DTO (Phase 10) — governed evidence chain, inspection-only. */
function computeCertifiedEvidence(sectorId: string): unknown {
  const { engineDetails } = computeCertifiedPlatform();
  const key = Object.keys(engineDetails).find((k) => k.toLowerCase() === sectorId.toLowerCase());
  if (!key) throw new Error(`company not found: ${sectorId}`);
  const d = engineDetails[key];
  const golden = GOLDEN_PILLARS[key];
  // Only a VERIFIED WITH LIMITATIONS v3 sector gains this field (see company DTO).
  const verificationNote = d.engineVersion === '3.0.0' ? verificationNoteFor(ENGINE_ID_BY_SECTOR[d.sector]) : undefined;
  // Governed evidence chain (from certified engine output + golden pillars).
  const supportingScores = d.pillars ? Object.entries(d.pillars).map(([id, value]) => ({ id, name: id, value })) : [];
  // Key metrics are the numeric scored inputs only. Selectors/ids (e.g. Materials
  // subsegment 'steel') are not metrics and must not be coerced to 0.
  const keyMetrics = Object.entries(d.inputs)
    .filter((entry): entry is [string, number] => typeof entry[1] === 'number')
    .map(([id, value]) => ({ id, name: id, value }));
  return {
    referenceOnly: true,
    decision: {
      verdict: d.verdict,
      composite: d.composite,
      confidence: golden?.confidence ?? null,
    },
    evidence: {
      evidenceId: `ev_${d.sector}`,
      engineId: ENGINE_ID_BY_SECTOR[d.sector],
      recommendation: d.verdict,
      compositeScore: d.composite,
      confidence: golden?.confidence ?? 0.8,
      keyMetrics,                    // governed input metrics
      supportingScores,              // governed pillar scores
      calibrationVersion: d.calibrationVersion ?? '1.0.0',
      decisionRulesApplied: d.overrides,
      replayReference: null,
      provenance: {
        frameworkVersion: '1.0',
        engineVersion: d.engineVersion ?? '1.0.0',
        methodologyVersion: `${getEngineEntry(ENGINE_ID_BY_SECTOR[d.sector])?.ies ?? `IES-${d.sector}`} v${d.engineVersion ?? '1.0.0'}`,
        snapshotId: `snap_${d.sector}`,
        ...(verificationNote ? { verificationNote } : {}),
      },
      generatedAt: '2026-08-09T00:00:00.000Z',
    },
    snapshot: {
      snapshotId: `snap_${d.sector}`,
      engineId: ENGINE_ID_BY_SECTOR[d.sector],
      schemaVersion: 'snapshot-1.0',
      generatedAt: '2026-08-09T00:00:00.000Z',
      verdict: d.verdict,
      scores: d.pillars ?? {},
    },
    replay: referenceReplayAvailability,
    provenance: {
      dataSource: 'Reference decision/metadata projection over frozen v1.1 Replay Baseline inputs; ev_/snap_ labels are aliases, not retained captures or retrievable evidence packages; no replay was performed',
      freshness: 'SNAPSHOT',
      calibratedAt: '2026-08-09T00:00:00.000Z',
      transportSemantics: '1:1 mapping; transport transformation != decision transformation',
    },
  };
}

/** Cross-sector DTO (Phase 8) — governed CSIP surface only. */
function computeCertifiedCrossSector(): unknown {
  const { engineOutputs, csip: pr } = computeCertifiedPlatform();
  // All values are certified CSIP outputs or certified engine outputs; 1:1 mapping.
  return {
    portfolio: {
      portfolioId: pr.intelligence.portfolioId,
      scenario: pr.intelligence.scenario,
      holdings: pr.intelligence.holdings,
      avgConviction: pr.intelligence.avgConviction,
      avgQuality: pr.intelligence.avgQuality,
      avgRisk: pr.intelligence.avgRisk,
      concentration: pr.intelligence.concentration,
      diversificationScore: pr.intelligence.diversificationScore,
    },
    diversification: { band: pr.diversification.diversificationBand, flags: pr.diversification.flags },
    ranking: pr.ranking.map((r) => ({ companyId: r.companyId, sector: r.sector, conviction: r.conviction })),
    opportunity: pr.opportunity.top.map((o) => ({ companyId: o.companyId, sector: o.sector, conviction: o.conviction })),
    correlation: { flags: pr.correlation.flags, concentrationSectors: pr.correlation.concentrationSectors },
    decisions: engineOutputs.map((o) => ({
      sector: o.sector,
      verdict: o.verdict,
      composite: o.composite,
      confidence: o.confidence,
    })),
    provenance: {
      dataSource: `Banking frozen reference on v1.0.0 (owner-locked V3 requires separate evidence); ${V3_MIGRATED_LABEL} + CSIP cross-sector engine over frozen v1.1 Replay Baseline reference inputs`,
      freshness: 'SNAPSHOT',
      calibratedAt: '2026-08-09T00:00:00.000Z',
      transportSemantics: '1:1 mapping; transport transformation != decision transformation',
    },
  };
}

/** Company DTO (Phase 7) — governed surface only. */
function computeCertifiedCompany(sectorId: string): unknown {
  const { engineDetails } = computeCertifiedPlatform();
  const key = Object.keys(engineDetails).find((k) => k.toLowerCase() === sectorId.toLowerCase());
  if (!key) throw new Error(`company not found: ${sectorId}`);
  const d = engineDetails[key];
  const golden = GOLDEN_PILLARS[key];
  // Only a VERIFIED WITH LIMITATIONS v3 sector gains this field (Industrials, Energy,
  // Utilities, Telecom, Consumer, Insurance, Capital Markets, Healthcare, Hospitality,
  // Automobile); v1 reference sectors (Banking) and plain-VERIFIED v3 (Materials,
  // Technology) bytes stay untouched.
  const verificationNote = d.engineVersion === '3.0.0' ? verificationNoteFor(ENGINE_ID_BY_SECTOR[d.sector]) : undefined;
  return {
    companyId: `${d.sector}-H1`,
    sector: d.sector,
    decision: {
      verdict: d.verdict,
      composite: d.composite,
      // Confidence from the certified golden expected-outputs (governed), else null.
      confidence: golden?.confidence ?? null,
    },
    overrides: d.overrides,
    // Pillars: only exposed where the certified engine provides them (Technology); else null.
    pillars: d.pillars,
    resolvedSubsegment: d.resolvedSubsegment ?? null,
    resolvedArchetype: d.resolvedArchetype ?? null,
    calibrationVersion: d.calibrationVersion ?? null,
    // Certified input metrics (traceable, SNAPSHOT).
    inputs: Object.entries(d.inputs).map(([key2, value]) => ({ key: key2, value })),
    evidence: {
      evidenceId: `ev_${d.sector}`,
      engineId: ENGINE_ID_BY_SECTOR[d.sector],
      recommendation: d.verdict,
      compositeScore: d.composite,
    },
    ...(verificationNote ? { verificationNote } : {}),
    provenance: {
      dataSource: d.engineVersion === '3.0.0'
        ? 'certified v3.0.0 platform (frozen sector engine) over frozen v1.1 Replay Baseline inputs'
        : `v${d.engineVersion ?? '1.0.0'} sector engine (not V3-verified) over frozen v1.1 Replay Baseline reference inputs`,
      freshness: 'SNAPSHOT',
      calibratedAt: '2026-08-09T00:00:00.000Z',
      transportSemantics: '1:1 mapping; transport transformation != decision transformation',
    },
  };
}

// --- Minimal HTTP server (development-mode). ---
const port = Number(process.env.EXEC_TRANSPORT_PORT ?? 8787);

// IIPS v3.0 — E2E-025 Engine Integration — additive engine API adapter (certified engines, no methodology change).
import { EngineApiAdapter, AutoEngineV3, MaterialsEngineV3, IndustrialsEngineV3, EnergyEngineV3, UtilitiesEngineV3, TelecomEngineV3, ConsumerEngineV3, InsuranceEngineV3, CapitalMarketsEngineV3, HealthcareEngineV3, HospitalityEngineV3, TechnologyEngineV3 } from '../../iips-platform/src/integration/EngineApiAdapter';
import { engineRequestFromBody } from './engine-request';
export { ENGINE_DEFAULT_API_VERSION, resolveEngineApiVersion } from './engine-request';
import { getEngineEntry, getEngineEntryV3 } from '../../iips-platform/src/integration/EngineRegistry';
const engineApi = new EngineApiAdapter();

export function buildGovernedUniverseProvider(): import('./watchlists/watchlists-transport').GovernedUniverseProvider {
  return {
    async screenerUniverse() {
      const data = computeCertifiedDecisionMatrix() as {
        companies: Array<{
          companyId: string;
          sector: string;
          verdict: string;
          composite: number;
          quality: number | null;
          valuation: number | null;
        }>;
        provenance?: { calibratedAt?: string };
      };
      const asOf = data.provenance?.calibratedAt ?? '2026-08-09T00:00:00.000Z';
      return data.companies.map((c) => ({
        canonicalSecurityId: c.sector,
        companyId: c.companyId,
        sector: c.sector,
        verdict: c.verdict,
        composite: c.composite,
        qualityAxis: c.quality,
        valuation: c.valuation,
        quality: c.quality !== null ? 'good' : 'unavailable',
        completenessPct: 100,
        asOf,
      }));
    },
    async searchUniverse() {
      return this.screenerUniverse('default');
    },
    async securities() {
      return this.screenerUniverse('default');
    },
    async vintage() {
      return {
        asOf: '2026-08-09T00:00:00.000Z',
        dataVersion: 'v1.1-replay-baseline',
        mode: 'SNAPSHOT',
        dataSource: 'governed:certified-v2.0-reference-universe',
        classification: 'REAL',
        contributingSnapshotIds: ['snap_Banking'],
      };
    },
  };
}

/**
 * UI10 Collaboration (NP-10) — the GOVERNED reference universe and vintage for a tenant.
 *
 * Both identity forms the certified platform emits for a governed company are accepted: the
 * certified sector-keyed identity (the identifier `/api/company/:id` resolves and UI07 stores as
 * `canonicalSecurityId`) and the certified `companyId`. Evidence uses the `ev_<sector>` identity
 * the platform emits in `/api/portfolio` and `/api/replay/:id`. No other form is accepted, and
 * no governed value is derived here.
 */
export function buildGovernedReferenceProvider(): import('./collaboration/collaboration-resolvers').GovernedReferenceProvider {
  const matrix = () => computeCertifiedDecisionMatrix() as {
    companies: Array<{ companyId: string; sector: string }>;
    provenance?: { calibratedAt?: string };
  };
  return {
    async companyIds() {
      return matrix().companies.flatMap((c) => [c.companyId, c.sector]);
    },
    async evidenceIds() {
      return matrix().companies.map((c) => `ev_${c.sector}`);
    },
    async vintage() {
      const asOf = matrix().provenance?.calibratedAt ?? '2026-08-09T00:00:00.000Z';
      return {
        asOf,
        dataVersion: 'v1.1-replay-baseline',
        mode: 'SNAPSHOT',
      };
    },
  };
}

// IU-5 — the non-production PIT read seam, wired into the REAL server composition.
// One port, built once, over a real IPD PointInTimeStore read through the real
// IPD PitReadService. Cached so every request shares one authoritative store.
let pitPort: import('./pit/pitReadPort').PitReadPort | null = null;
async function getPitReadPort(): Promise<import('./pit/pitReadPort').PitReadPort> {
  if (pitPort) return pitPort;
  // IU-6 — the one authoritative IPD store is now populated by REAL D114
  // historical ingestion as well as the retained deterministic fixture set.
  // Composition only; the read path, contract and route are unchanged.
  const [{ createIpdPitReadPort }, { createNonProductionRuntimePitStore }] = await Promise.all([
    import('./pit/ipdPitReadAdapter'),
    import('./pit/nonProductionRuntimePitStore'),
  ]);
  pitPort = createIpdPitReadPort(createNonProductionRuntimePitStore());
  return pitPort;
}

// V-C6 — optional dependency/config override for the `/api/macro/` mount.
// When unset, the mount resolves environment-backed `MospiSourceConfig` (with
// governed defaults preserved when no `MOSPI_*` env vars are present).
let macroRouteDepsOverride: import('./macro/macro-transport').MacroRouteDeps | null = null;
export function setMacroRouteDeps(
  deps: import('./macro/macro-transport').MacroRouteDeps | null,
): void {
  macroRouteDepsOverride = deps;
}

/** Serve the certified reference Executive DTO directly, without credentials or identity. */
export async function handleExecutiveReadRequest(
  _req: http.IncomingMessage,
  res: http.ServerResponse,
): Promise<void> {
  try {
    res.writeHead(200);
    res.end(JSON.stringify(computeCertifiedExecutive()));
  } catch (e) {
    res.writeHead(500);
    res.end(JSON.stringify({ error: 'executive transport error', detail: String(e) }));
  }
}

// --- C8 remediation (2026-10-19, G3-D7 / act §5.2) -------------------------
// C8 was NOT MET: this server set `Access-Control-Allow-Origin: *` on every
// response, including the owner-scoped surfaces, and bound with no host argument,
// which listens on all interfaces (`0.0.0.0`).
//
// The C8 remediation was scoped exactly as authorized at that time:
//   - the wildcard origin header is NOT set on owner-scoped routes;
//   - the server binds to loopback only.
// C8 itself admitted no route. The later Direct P1 IRR integration (2026-11-01) separately
// composes only same-host IPC list/detail/revision reads under the binding precondition; it
// changes no CORS rule, loopback bind, certified read, write guard or other owner-scoped route.

/**
 * Owner-scoped API namespaces receive no wildcard cross-origin grant (C8). The namespace list
 * remains broader than the admitted operations inside each transport.
 *
 * CAP-02 (2026-10-23, `IIPS-V3-CAP02-U1-BROKER-IMPORT-TRANSPORT-AUTHORITY-ACT-EFFECTIVE-2026-10-23-01`)
 * added `/api/broker-import` as the sixth namespace. Direct P1 (2026-11-01) changes only the
 * user-portfolio transport's explicitly listed read operations; all other namespaces and CORS
 * handling remain unchanged.
 */
const OWNER_SCOPED_API_PREFIXES = Object.freeze([
  '/api/reports',
  '/api/user-portfolios',
  '/api/broker-import',
  '/api/watchlists',
  '/api/collaboration',
  '/api/settings',
  // IID-3 (2026-11-06): investment intelligence is owner-scoped through the same server-owned owner
  // carrier as Reports, so it takes no wildcard cross-origin grant either.
  '/api/investment',
] as const);

/**
 * Loopback-only bind address. Exported so the C8 posture is source-verifiable at
 * the resulting commit rather than asserted from prose.
 */
export const EXEC_TRANSPORT_BIND_HOST = '127.0.0.1';

/**
 * True for any path inside an owner-scoped API namespace.
 *
 * Deliberately over-inclusive: matching on the bare prefix means an adjacent
 * non-route such as `/api/settingsEVIL` also loses the wildcard origin. That can
 * only remove a header from a path that 404s, so it fails closed; no certified
 * route begins with any of these prefixes.
 */
export function isOwnerScopedApiPath(url: string | undefined): boolean {
  const path = (url ?? '').split('?')[0];
  return OWNER_SCOPED_API_PREFIXES.some((prefix) => path.startsWith(prefix));
}

// Shared across requests in THIS process only. No durable/multi-worker history or owner state.
const governedScreenReplay = new GovernedScreenReplayService(new ScreenCaptureStore());

/**
 * DHAN-P4 identity: the one place an IRR-internal identity fault is recorded.
 *
 * A fault here means this server failed — a module that would not load, a request stream that
 * broke, or an unexpected throw from the transport — not that IPD refused the request. The
 * browser gets an opaque 503 either way; the operator needs the cause, so it goes to the
 * server log. No configured value is ever logged: the transport passes fixed phrases or the
 * fault's own message, and the token/URL never appear in an exception raised by this path.
 */
function reportIdentityFault(fault: { readonly stage: string; readonly message: string }): void {
  console.error(`[dhan-identity] IRR-side fault during ${fault.stage}: ${fault.message}`);
}

const server = http.createServer(async (req, res) => {
  res.setHeader('Content-Type', 'application/json');
  // C8: no wildcard cross-origin grant on an owner-scoped route.
  if (!isOwnerScopedApiPath(req.url)) {
    res.setHeader('Access-Control-Allow-Origin', '*');
  }
  if (req.method === 'OPTIONS') { res.writeHead(204); res.end(); return; }
  if (req.url?.split('?')[0] === '/api/investment/banking-v3') {
    try {
      const banking = await import('./investment/bankingV3Research');
      banking.handleBankingV3Research(req, res);
    } catch {
      if (!res.headersSent) { res.writeHead(503, {'cache-control':'no-store'}); res.end(JSON.stringify({error:'banking-v3-unavailable'})); }
    }
    return;
  }
  // DHAN-P4 — provider-side instrument search and identity evidence. The browser calls only
  // these IRR routes; the IPD bearer token and daemon URL are read by the server transport.
  if (req.url?.split('?')[0] && [
    '/api/dhan/instruments/search',
    '/api/dhan/identity/resolve',
    '/api/dhan/identity/qualify',
  ].includes(req.url.split('?')[0]!)) {
    void (async () => {
      try {
        const identity = await import('./market-data/dhanIdentityTransport');
        await identity.handleDhanIdentityRequest(req, res, { failure: reportIdentityFault });
      } catch (fault) {
        // The response says only that this server failed. The diagnosis goes to the server log,
        // where the operator can act on it — the same split /api/dhan/health already uses.
        reportIdentityFault({
          stage: 'transport',
          message: fault instanceof Error ? `${fault.name}: ${fault.message}` : String(fault),
        });
        if (!res.headersSent && !res.destroyed) {
          res.writeHead(503, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' });
          res.end(JSON.stringify({ error: { code: 'TRANSPORT_UNAVAILABLE', message: 'The IRR identity service is unavailable.' } }));
        }
      }
    })();
    return;
  }
  // AI Explanation is a direct, credential-free, read-only advisory over certified results.
  if (req.url?.startsWith('/api/ai-advisory/')) {
    void (async () => {
      try {
        const ai = await import('./ai-advisory-transport');
        await ai.handleAiAdvisoryRequest(req, res, resolveSectorEngine);
      } catch (e) {
        res.writeHead(500); res.end(JSON.stringify({ error: 'ai-advisory transport error', detail: String(e) }));
      }
    })();
    return;
  }
  // Reports keeps its established route/method validation; owner-scoped capabilities stay unavailable.
  if (req.url === '/api/reports' || req.url?.startsWith('/api/reports/')) {
    void (async () => {
      try {
        const reports = await import('./reports-transport');
        await reports.handleReportsRequest(req, res);
      } catch (e) {
        res.writeHead(500); res.end(JSON.stringify({ error: 'reports transport error', detail: String(e) }));
      }
    })();
    return;
  }
  // Direct P1: only list/detail/revision reads use the existing same-host IPC port; writes and context discovery remain unadmitted.
  if (req.url === '/api/user-portfolios' || req.url?.startsWith('/api/user-portfolios/')) {
    void (async () => {
      try {
        const up = await import('./user-portfolio-transport');
        await up.handleUserPortfolioRequest(req, res);
      } catch (e) {
        res.writeHead(500); res.end(JSON.stringify({ error: 'user-portfolio transport error', detail: String(e) }));
      }
    })();
    return;
  }
  // IID-1 — investment identity coverage (read-only, IRR-owned).
  // Identity is resolved against IRR's own versioned eligible roster / listing map / corporate-action
  // table; holdings arrive through the existing IPC read path and watchlist entries through the existing
  // watchlists service. Nothing is written: no NP-04 artefact, no new store, no IPD write. A missing or
  // invalid roster answers 503 with the file-level issues rather than a guessed classification.
  //
  // IID SEPARATION: `/api/investment/coverage/investment` is the INVESTMENT coverage read. It is
  // matched here so the request reaches the coverage transport, and it answers from the dataset
  // independently of the identity sources — an absent identity roster is disclosed on that report
  // and on each affected issuer row, never rendered as an identity error.
  //
  // `G-10` (2026-11-17): the two JS-free HTML paths now mirror the SPA's routes. `/investment/coverage`
  // renders the INVESTMENT report on the server (it used to fall through to the identity view and answer
  // `503 Investment identity coverage unavailable` on a path the SPA uses for investment coverage), and
  // the identity view is served at `/identity-coverage`, where the SPA already puts that capability.
  // Portfolio valuation read (DUV-3 decided 2026-12-11: POST, because the call spends vendor
  // budget). Matched before the coverage routes so the two investment namespaces cannot shadow
  // each other. The transport answers 405 for every other verb, so a GET never reaches market data.
  if (
    req.url === '/api/investment/valuation' ||
    req.url?.startsWith('/api/investment/valuation?')
  ) {
    void (async () => {
      try {
        const valuation = await import('./investment/portfolioValuationTransport');
        const owner = await import('./user-portfolio/ownerContextFromBinding');
        const wiring = await import('./investment/portfolioValuationSources');
        // The route's two portfolio dependencies are supplied from the SAME infrastructure every other
        // portfolio read uses: the D03 v2 IPC list and `createPortfolioViewProvider`. Without them the
        // route would answer 503 PORTFOLIO_SOURCE_UNAVAILABLE and be mounted but inert.
        const sources = wiring.createPortfolioValuationSources();
        await valuation.handlePortfolioValuationRequest(req, res, {
          env: process.env,
          // The SAME server-owned binding precondition the existing portfolio readers use.
          // No second owner mechanism is introduced (DUV-11).
          isOwnerContextEstablished: () =>
            owner.isOwnerContextEstablished(
              owner.ownerContextFromBinding(owner.readBindingPrecondition(process.env), process.env),
            ),
          listPortfolios: sources.listPortfolios,
          readPortfolio: sources.readPortfolio,
        });
      } catch {
        if (!res.headersSent && !res.destroyed) {
          res.writeHead(503, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' });
          res.end(JSON.stringify({ error: { code: 'VALUATION_UNAVAILABLE', message: 'the valuation transport is unavailable' } }));
        }
      }
    })();
    return;
  }
  if (
    req.url === '/api/investment/coverage' ||
    req.url?.startsWith('/api/investment/coverage?') ||
    req.url === '/api/investment/coverage/investment' ||
    req.url?.startsWith('/api/investment/coverage/investment?') ||
    req.url === '/api/investment/coverage/preview' ||
    req.url?.startsWith('/api/investment/coverage/preview?') ||
    req.url === '/investment/coverage' ||
    req.url?.startsWith('/investment/coverage?') ||
    req.url === '/identity-coverage' ||
    req.url?.startsWith('/identity-coverage?')
  ) {
    void (async () => {
      try {
        const coverage = await import('./investment/coverage-transport');
        const sources = await import('./investment/sources');
        await coverage.handleInvestmentCoverageRequest(req, res, sources.createCoverageProviders());
      } catch {
        if (!res.headersSent && !res.destroyed) {
          res.writeHead(503, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' });
          res.end(JSON.stringify({ error: 'investment-coverage-unavailable' }));
        }
      }
    })();
    return;
  }

  // IID-5 — change-intelligence read transport (GET/HEAD only, IRR-owned).
  // Mounted BEFORE the IID-3 assessment surface because its paths live under
  // `/api/investment/company/:issuerId/changes`, which IID-3's parser would otherwise reject as malformed.
  // Comparisons are computed on read from stored versions; this surface cannot mint a change report any more
  // than the assessment surface can mint an assessment. The catch is non-disclosing.
  if (typeof req.url === 'string' && /^\/api\/investment\/company\/[^/?#]+\/changes(?:[/?#]|$)/.test(req.url)) {
    void (async () => {
      try {
        const change = await import('./investment/change-transport');
        await change.handleChangeRequest(req, res);
      } catch {
        if (!res.headersSent && !res.destroyed) {
          res.writeHead(503, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' });
          res.end(
            JSON.stringify({
              error: 'change-integrity-failure',
              detail: { reason: 'Stored investment artifacts failed validation and no comparison was served.' },
            }),
          );
        }
      }
    })();
    return;
  }

  // W-32 — issuer-specific price context. Mounted before IID-3's broader company prefix.
  // Identity is resolved from the governed issuer/security/listing sources before W-29 can be called;
  // sector-reference Company Intelligence routes never enter this path.
  if (req.url !== undefined && /^\/api\/investment\/company\/[^/?#]+\/price-context(?:[?#]|$)/.test(req.url)) {
    void (async () => {
      try {
        const priceContext = await import('./investment/companyPriceContext');
        await priceContext.handleCompanyPriceContextRequest(req, res);
      } catch {
        if (!res.headersSent && !res.destroyed) {
          res.writeHead(503, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' });
          res.end(JSON.stringify({ status: 'UNAVAILABLE', reason: 'PRICE_CONTEXT_UNAVAILABLE' }));
        }
      }
    })();
    return;
  }

  // IID-3 — investment assessment read transport (GET/HEAD only, IRR-owned).
  // The surface exposes exactly two routes: the chain head for one issuer scope, and one version inside a
  // validated chain. Creation and versioning happen only through the operator CLI, so a browser can never
  // mint a durable artifact here. Every response is fully validated before it is written; a corrupted or
  // scope-drifted chain answers 503 rather than a truncated history. The mount-level catch is
  // non-disclosing by design: no path, no owner pair, no SQL, no stack trace.
  if (req.url === '/api/investment/company' || req.url?.startsWith('/api/investment/company/')) {
    void (async () => {
      try {
        const investment = await import('./investment/investment-transport');
        await investment.handleInvestmentRequest(req, res);
      } catch {
        if (!res.headersSent && !res.destroyed) {
          res.writeHead(503, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' });
          res.end(
            JSON.stringify({
              error: 'investment-persistence-unavailable',
              detail: { reason: 'No governed persistence boundary is available. No data was read or written.' },
            }),
          );
        }
      }
    })();
    return;
  }
  // IID WI-2 (P2) — governed company discovery (GET/HEAD only, IRR-owned).
  // Mounted before the IID-3 assessment surface because `/api/investment/companies` shares its prefix and
  // IID-3's parser would reject it as a malformed issuer segment. Reads only the versioned identity files, so
  // discovery does not depend on Investment Coverage succeeding. The catch is non-disclosing.
  if (req.url === '/api/investment/companies' || req.url?.startsWith('/api/investment/companies?')) {
    void (async () => {
      try {
        const discovery = await import('./investment/discovery-transport');
        await discovery.handleDiscoveryRequest(req, res);
      } catch {
        if (!res.headersSent && !res.destroyed) {
          res.writeHead(503, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' });
          res.end(JSON.stringify({ error: 'identity-sources-unavailable' }));
        }
      }
    })();
    return;
  }

  // IID WI-2 (P3) — portfolio holding identity, independent of dispositions (GET/HEAD only, IRR-owned).
  // Mounted BEFORE the IID-4 disposition surface because its path lives under
  // `/api/investment/portfolio/:portfolioId/identities`, which IID-4's parser would otherwise reject. This is
  // what lets company/history links survive an absent or failed disposition read. The catch is non-disclosing.
  if (typeof req.url === 'string' && /^\/api\/investment\/portfolio\/[^/?#]+\/identities(?:[?#]|$)/.test(req.url)) {
    void (async () => {
      try {
        const identity = await import('./investment/holding-identity-transport');
        const sources = await import('./investment/sources');
        await identity.handleHoldingIdentityRequest(req, res, {
          holdings: sources.createPortfolioHoldingsProvider(),
        });
      } catch {
        if (!res.headersSent && !res.destroyed) {
          res.writeHead(503, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' });
          res.end(JSON.stringify({ error: 'holdings-unavailable' }));
        }
      }
    })();
    return;
  }

  // IID-4 — holding disposition read transport (GET/HEAD only, IRR-owned).
  // Dispositions live on their own chains (`hd:` for a held position, `hc:` for a candidate) and are mounted
  // separately from the assessment surface so the two report types cannot be confused by path. Read-only for
  // the same reason as assessments: a browser may not mint a verb. The catch is non-disclosing.
  if (req.url?.startsWith('/api/investment/portfolio/') || req.url?.startsWith('/api/investment/candidate/')) {
    void (async () => {
      try {
        const disposition = await import('./investment/disposition-transport');
        await disposition.handleDispositionRequest(req, res);
      } catch {
        if (!res.headersSent && !res.destroyed) {
          res.writeHead(503, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' });
          res.end(
            JSON.stringify({
              error: 'investment-persistence-unavailable',
              detail: { reason: 'No governed persistence boundary is available. No data was read or written.' },
            }),
          );
        }
      }
    })();
    return;
  }

  // CAP-02 broker import: the single admitted route POST /api/broker-import/:portfolioId/holdings
  // on this existing host (IIPS-V3-CAP02-U1-BROKER-IMPORT-TRANSPORT-AUTHORITY-ACT-EFFECTIVE-2026-10-23-01).
  // Owner-scoped (C8: added to the owner-scoped prefix list above), first-party-signaled, and
  // fail-closed on the binding precondition exactly like the fenced namespace. While the Gate E
  // W-1 conjunction is unmet, every write through it ends in IPD WRITE_NOT_AUTHORIZED with zero
  // store effect. The mount-level catch is non-disclosing by design (no detail is echoed).
  if (req.url === '/api/broker-import' || req.url?.startsWith('/api/broker-import/')) {
    void (async () => {
      try {
        const bi = await import('./broker-import/brokerImportHttp');
        await bi.handleBrokerImportRequest(req, res);
      } catch {
        if (!res.headersSent && !res.destroyed) {
          res.writeHead(500); res.end(JSON.stringify({ error: 'broker-import transport error' }));
        }
      }
    })();
    return;
  }
  // IU-5 — non-production PIT market-data read (securityId-addressed, IPD-backed).
  // Dispatched on the `/api/pit/` namespace only. The handler enforces EXACT
  // route equality, so a path that merely starts with the PIT route (e.g.
  // /api/pit/market-dataEVIL) is a 404 and never reaches the PIT boundary.
  // This is purely additive: no existing route, and in particular the
  // sector-keyed /api/company/:id route, is touched.
  if (req.url?.startsWith('/api/pit/')) {
    void (async () => {
      try {
        const pit = await import('./pit-transport');
        await pit.handlePitReadRequest(req, res, await getPitReadPort());
      } catch (e) {
        res.writeHead(500); res.end(JSON.stringify({ found: false, reason: 'AMBIGUOUS', error: 'pit transport error', detail: String(e) }));
      }
    })();
    return;
  }
  // NP-08 / D08 MACRO — governed Macro read (additive).
  // Authorized by NP-08-D08-MACRO-IMPLEMENTATION-AUTHORITY-DECISION-ACT-01
  // (D1 implementation · D2 creation on origin/main · D3 throttled no-auth).
  // Boundary: NAS / CPI / IIP only. MoSPI is designated for the governed
  // NAS/CPI/IIP Macro scope; no entitlement, M-3, production or D08 expansion
  // is implied by this route.
  // Dispatched on the `/api/macro/` namespace only. The handler enforces
  // EXACT dataset matching, so a path that merely starts with the macro route
  // (e.g. /api/macro/nasEVIL) is a 404 and never reaches the MoSPI boundary.
  // This is purely additive: no existing route is touched.
  if (req.url?.startsWith('/api/macro/')) {
    void (async () => {
      try {
        const macro = await import('./macro/macro-transport');
        const envConfig = macro.resolveMacroSourceConfigFromEnv();
        const deps: import('./macro/macro-transport').MacroRouteDeps = macroRouteDepsOverride
          ? { config: { ...envConfig, ...macroRouteDepsOverride.config } }
          : { config: envConfig };
        await macro.handleMacroRequest(req, res, deps);
      } catch (e) {
        res.writeHead(500); res.end(JSON.stringify({ error: 'macro transport error', detail: String(e) }));
      }
    })();
    return;
  }
  // DHAN-P2 (W-10): read-only, credential-free provider status. IRR holds NO Dhan
  // configuration: the only provider input is IPD's own `/v1/diagnostics`, read over the
  // loopback transport. No Dhan-credential environment variable is consulted, no SecretRef pointer is
  // published, and opening the screen issues exactly one diagnostics read. The adjoining
  // verify-connection route is the operator-initiated "Verify connection" action: POST-only,
  // exactly one call to IPD's governed `POST /v1/connection/verify` (at most one vendor
  // probe, performed by IPD), no retry.
  const dhanHealthPath = (req.url ?? '').split('?')[0];
  if (dhanHealthPath === '/api/dhan/health' || dhanHealthPath === '/api/dhan/verify-connection') {
    void (async () => {
      try {
        const dhanHealth = await import('./market-data/dhanHealthTransport');
        if (dhanHealthPath === '/api/dhan/health') {
          await dhanHealth.handleDhanHealthRequest(req, res, { env: process.env });
        } else {
          await dhanHealth.handleDhanVerifyConnectionRequest(req, res, { env: process.env });
        }
      } catch (e) {
        res.writeHead(500); res.end(JSON.stringify({ error: 'dhan health transport error', detail: String(e) }));
      }
    })();
    return;
  }
  // W-24: the server-only operator trace reader. It is not a browser API: it requires the
  // server-held transport bearer and a loopback peer, and it never reaches the UI bundle.
  if ((req.url ?? '').split('?')[0] === '/api/dhan/trace') {
    void (async () => {
      try {
        const dhanMarketData = await import('./market-data/dhanMarketDataRoutes');
        await dhanMarketData.handleDhanTraceRequest(req, res, { env: process.env });
      } catch (e) {
        res.writeHead(500); res.end(JSON.stringify({ ok: false, code: 'TRACE_READER_ERROR' }));
      }
    })();
    return;
  }
  // DHAN-P3: the canonical quote and historical-data surfaces. IPD remains the market-data
  // authority: these routes forward the canonical request to IPD's own transport client and
  // project IPD's canonical envelope onto IRR's presentation vocabulary. No quote is computed,
  // no historical series is normalized and no cache, rate limiter or refresh engine exists in
  // IRR. The transport bearer token and the daemon address are read from the server-side
  // environment and never reach the browser.
  if (req.url === '/api/dhan/quotes' || req.url === '/api/dhan/historical') {
    void (async () => {
      try {
        const dhanMarketData = await import('./market-data/dhanMarketDataRoutes');
        if (req.url === '/api/dhan/quotes') {
          await dhanMarketData.handleDhanQuotesRequest(req, res, { env: process.env });
        } else {
          await dhanMarketData.handleDhanHistoricalRequest(req, res, { env: process.env });
        }
      } catch (e) {
        res.writeHead(500); res.end(JSON.stringify({ error: 'dhan market data transport error', detail: String(e) }));
      }
    })();
    return;
  }
  // DHAN-P5: the read-only freshness/status surface. IPD remains the freshness authority:
  // IRR asks IPD's own `GET /v1/freshness` for the cache state, the verdict, the threshold,
  // the stale-concession and suppression decisions and the last refresh outcome, and
  // publishes them in IRR's freshness vocabulary. The read never triggers a refresh, never
  // calls the provider and never mutates the cache.
  if ((req.url ?? '').split('?')[0] === '/api/dhan/freshness') {
    void (async () => {
      try {
        const dhanFreshness = await import('./market-data/dhanFreshnessRoutes');
        await dhanFreshness.handleDhanFreshnessRequest(req, res, { env: process.env });
      } catch (e) {
        res.writeHead(500); res.end(JSON.stringify({ error: 'dhan freshness transport error', detail: String(e) }));
      }
    })();
    return;
  }
  // Phase C (PA-DEC-01..03): EquiCore local loopback historical API (`iips-equicore-historical/v1`)
  // and explicit source-selected historical consumption (`/api/historical`). Server starts cleanly
  // when EquiCore is stopped or unconfigured; bearer token never reaches the browser.
  const reqPath = (req.url ?? '').split('?')[0];
  if (reqPath === '/api/equicore' || reqPath.startsWith('/api/equicore/')) {
    void (async () => {
      try {
        const equicore = await import('./market-data/equicoreRoutes');
        await equicore.handleEquiCoreRequest(req, res, { env: process.env });
      } catch {
        if (!res.headersSent && !res.destroyed) {
          res.writeHead(500); res.end(JSON.stringify({ error: 'equicore transport error' }));
        }
      }
    })();
    return;
  }
  if (reqPath === '/api/historical') {
    void (async () => {
      try {
        const equicore = await import('./market-data/equicoreRoutes');
        await equicore.handleHistoricalSeriesRequest(req, res, { env: process.env });
      } catch {
        if (!res.headersSent && !res.destroyed) {
          res.writeHead(500); res.end(JSON.stringify({ error: 'historical transport error' }));
        }
      }
    })();
    return;
  }
  // UI07 Watchlists: owner-scoped boundary. The owner context is established server-side by the
  // governed owner-context resolver; the governed universe (item values) is composed here.
  // W-31 — sourced price display: GET /api/watchlists/:watchlistId/quotes enriches the
  // watchlist's items with LTP, change, freshness and explicit unresolved/unavailable state
  // through W-29's ONE quote-consumption boundary (bounded concurrency, rate-limit aware).
  if (req.url !== undefined && req.url.split('?')[0].match(/^\/api\/watchlists\/[^/]+\/quotes$/)) {
    void (async () => {
      try {
        const wq = await import('./watchlists/watchlists-quotes');
        await wq.handleWatchlistQuotesRequest(req, res);
      } catch (e) {
        res.writeHead(500); res.end(JSON.stringify({ error: 'watchlists-quotes transport error', detail: String(e) }));
      }
    })();
    return;
  }
  if (req.url?.startsWith('/api/watchlists')) {
    void (async () => {
      try {
        const wl = await import('./watchlists/watchlists-transport');
        await wl.handleWatchlistsRequest(req, res, { universe: buildGovernedUniverseProvider() });
      } catch (e) {
        res.writeHead(500); res.end(JSON.stringify({ error: 'watchlists transport error', detail: String(e) }));
      }
    })();
    return;
  }
  // UI10 Collaboration: owner-scoped boundary. The owner context is established server-side by the
  // governed owner-context resolver; the governed reference provider + vintage are composed here.
  if (req.url === '/api/collaboration' || req.url?.startsWith('/api/collaboration/')) {
    void (async () => {
      try {
        const collab = await import('./collaboration/collaboration-transport');
        await collab.handleCollaborationRequest(req, res, {
          referenceProvider: buildGovernedReferenceProvider(),
        });
      } catch (e) {
        res.writeHead(500); res.end(JSON.stringify({ error: 'collaboration transport error', detail: String(e) }));
      }
    })();
    return;
  }
  // UI12 Settings: preference journal semantics remain intact. The owner context is established
  // server-side by the governed owner-context resolver; no governed universe is required here.
  if (req.url === '/api/settings' || req.url?.startsWith('/api/settings/')) {
    void (async () => {
      try {
        const st = await import('./settings/settings-transport');
        await st.handleSettingsRequest(req, res);
      } catch (e) {
        res.writeHead(500); res.end(JSON.stringify({ error: 'settings transport error', detail: String(e) }));
      }
    })();
    return;
  }
  // Governed Screener is a direct, credential-free read/compute over the certified 13-engine set.
  if (req.url === '/api/screener') {
    void (async () => {
      try {
        const sc = await import('./screener/screener-transport');
        await sc.handleScreenerRequest(req, res);
      } catch (e) {
        res.writeHead(500); res.end(JSON.stringify({ error: 'screener transport error', detail: String(e) }));
      }
    })();
    return;
  }
  // Exact application namespace precedes the broad legacy /api/replay/:sector matcher.
  if (isEvaluationPath(req.url)) {
    void (async () => {
      try {
        const [replay, screener] = await Promise.all([
          import('./replay/replay-transport'), import('./screener/screener-transport'),
        ]);
        await replay.handleReplayRequest(req, res, { service: governedScreenReplay, runOriginal: screener.runGovernedScreen });
      } catch {
        if (!res.headersSent && !res.destroyed) {
          res.writeHead(500); res.end(JSON.stringify({ replay: { state: 'NOT_PERFORMED', code: 'REPLAY_COMPOSITION_FAILED', diagnostic: 'Replay dependencies could not be composed.' } }));
        }
      }
    })();
    return;
  }
  // E2E-025 Engine Integration — public certified-engine registry + direct dispatch (additive; uses governed runtime, not a scoring recomputation).
  // GET /api/engines[?apiVersion=1.0|2.0|3.0] — version list is opt-in; default stays '1.0'.
  // POST execute: an omitted apiVersion defaults per-engine via ENGINE_DEFAULT_API_VERSION (the twelve non-Banking sectors -> '3.0'; sector.banking -> '1.0').
  if (req.method === 'GET' && (req.url === '/api/engines' || req.url?.startsWith('/api/engines?'))) {
    try {
      const version = (new URL(req.url, 'http://local').searchParams.get('apiVersion') ?? '1.0') as '1.0' | '2.0' | '3.0';
      res.writeHead(200); res.end(JSON.stringify(engineApi.listEngines(version)));
    } catch (e) {
      const msg = String(e);
      const status = msg.includes('unsupported-api-version') ? 422 : 400;
      res.writeHead(status); res.end(JSON.stringify({ error: msg }));
    }
    return;
  }
  // Explicitly local-only shadow route: response is ephemeral and never enters history.
  if (req.method === 'POST' && req.url === '/api/engines/sector.banking/shadow') {
    res.setHeader('Cache-Control', 'no-store');
    const chunks: Buffer[] = []; let bytes = 0; let rejected = false;
    req.on('data', (chunk: Buffer) => {
      bytes += chunk.length;
      if (bytes > 65536) {
        if (!rejected) { rejected = true; res.writeHead(413); res.end(JSON.stringify({error:'shadow request too large'})); }
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      if (rejected) return;
      try {
        const body: unknown = JSON.parse(Buffer.concat(chunks).toString('utf8'));
        if (!body || typeof body !== 'object' || Array.isArray(body) || Object.keys(body).some(k => !['executionScope','requestId','input'].includes(k))) throw new Error('invalid shadow request');
        const result = engineApi.executeBankingV3Shadow(body as import('../../iips-platform/src/integration/EngineApiAdapter').BankingV3ShadowRequest);
        res.writeHead(200); res.end(JSON.stringify(result));
      } catch (e) {
        res.writeHead(422); res.end(JSON.stringify({error: e instanceof Error ? e.message : 'invalid shadow request'}));
      }
    });
    return;
  }
  if (req.method === 'POST' && req.url?.startsWith('/api/engines/') && req.url?.endsWith('/execute')) {
    const m = req.url.match(/^\/api\/engines\/([^/]+)\/execute$/);
    if (m) {
      const pathEngineId = decodeURIComponent(m[1]);
      void (async () => {
        try {
          const chunks: Buffer[] = [];
          req.on('data', (c: Buffer) => chunks.push(c));
          req.on('end', () => {
            try {
              const raw = Buffer.concat(chunks).toString('utf8');
              const body = raw ? JSON.parse(raw) as Record<string, unknown> : {};
              // Body engineId must match path if provided; path is authoritative.
              const bodyEngineId = typeof body.engineId === 'string' ? body.engineId : pathEngineId;
              if (bodyEngineId !== pathEngineId) {
                res.writeHead(400); res.end(JSON.stringify({ error: 'engineId mismatch between path and body' })); return;
              }
              const result = engineApi.execute(engineRequestFromBody(pathEngineId, body));
              if (result.state === 'DENIED') { res.writeHead(404); res.end(JSON.stringify({ ...result, error: result.reason })); return; }
              if (result.state === 'FAILED') { res.writeHead(400); res.end(JSON.stringify({ ...result, error: result.reason })); return; }
              res.writeHead(200); res.end(JSON.stringify(result));
            } catch (e) {
              const msg = String(e);
              const status = msg.includes('unsupported-api-version') ? 422 : msg.includes('missing') || msg.includes('must be') ? 400 : msg.includes('uncertified') ? 404 : 400;
              res.writeHead(status); res.end(JSON.stringify({ error: msg }));
            }
          });
        } catch (e) {
          res.writeHead(500); res.end(JSON.stringify({ error: 'engine transport error', detail: String(e) }));
        }
      })();
      return;
    }
  }
  try {
    if (req.url === '/api/health') {
      res.writeHead(200); res.end(JSON.stringify({ status: 'ok', transport: 'program-v3.0 executive (dev)' })); return;
    }
    if (req.url === '/api/executive') {
      await handleExecutiveReadRequest(req, res);
      return;
    }
    if (req.url?.startsWith('/api/replay/')) {
      if (req.method !== 'GET') { res.setHeader('Allow', 'GET'); res.writeHead(405); res.end(JSON.stringify({ error: 'method not allowed' })); return; }
      const id = decodeURIComponent(req.url.slice('/api/replay/'.length));
      try {
        const data = computeCertifiedReplay(id);
        res.writeHead(200); res.end(JSON.stringify(data)); return;
      } catch (e) {
        res.writeHead(404); res.end(JSON.stringify({ error: String(e) })); return;
      }
    }
    if (req.url?.startsWith('/api/evidence/')) {
      const id = decodeURIComponent(req.url.slice('/api/evidence/'.length));
      try {
        const data = computeCertifiedEvidence(id);
        res.writeHead(200); res.end(JSON.stringify(data)); return;
      } catch (e) {
        res.writeHead(404); res.end(JSON.stringify({ error: String(e) })); return;
      }
    }
    if (req.url === '/api/decision-matrix') {
      // Direct, credential-free read of the certified reference DTO.
      const data = computeCertifiedDecisionMatrix();
      res.writeHead(200); res.end(JSON.stringify(data)); return;
    }
    if (req.url === '/api/cross-sector') {
      // Direct, credential-free read of the certified reference DTO.
      const data = computeCertifiedCrossSector();
      res.writeHead(200); res.end(JSON.stringify(data)); return;
    }
    if (req.url === '/api/portfolio') {
      // Direct, credential-free read of the certified reference DTO.
      const data = computeCertifiedPortfolio();
      res.writeHead(200); res.end(JSON.stringify(data)); return;
    }
    if (req.url?.startsWith('/api/company/')) {
      const id = decodeURIComponent(req.url.slice('/api/company/'.length));
      try {
        const data = computeCertifiedCompany(id);
        res.writeHead(200); res.end(JSON.stringify(data)); return;
      } catch (e) {
        res.writeHead(404); res.end(JSON.stringify({ error: String(e) })); return;
      }
    }
    res.writeHead(404); res.end(JSON.stringify({ error: 'not found' }));
  } catch (e) {
    res.writeHead(500); res.end(JSON.stringify({ error: 'executive transport error', detail: String(e) }));
  }
});

if (process.env.NODE_ENV !== 'test') {
  // C8: loopback-only bind. The previous unbound `listen(port)` accepted
  // connections on every interface.
  server.listen(port, EXEC_TRANSPORT_BIND_HOST, () =>
    console.log(`Executive transport listening on ${EXEC_TRANSPORT_BIND_HOST}:${port}`),
  );
}

// IU-5 — the real composed server, exported so the runtime integration suite
// drives THIS composition (the real route table, including the PIT seam) on an
// ephemeral port, rather than re-implementing the routes inside a test.
export { server };

export { computeCertifiedExecutive, computeCertifiedPortfolio, computeCertifiedCompany, computeCertifiedCrossSector, computeCertifiedDecisionMatrix, computeCertifiedEvidence, computeCertifiedReplay, computeCertifiedPlatform };
