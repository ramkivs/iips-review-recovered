/**
 * IIPS v3.0 — E2E-025 + Batch 4 v2.0.0 Engine API Integration Adapter
 *
 * Thin, versioned, auditable adapter that exposes the 13 frozen v1.0.0 certified engines
 * (apiVersion: '1.0'), opt-in Batch 4 v2.0.0 engines (apiVersion: '2.0'), and the W-R5
 * opt-in v3.0.0 dispatch (apiVersion: '3.0': sector.hospitality VERIFIED, plus the
 * Wave-3 sector.insurance / sector.utilities / sector.capital-markets / sector.energy
 * at PENDING_VERIFICATION) via the
 * governed platform runtime (no alternate path). Zero silent fallback across generations:
 * each apiVersion instantiates strictly from its own factory map.
 *
 * Zero reverse coupling: implements PA-B4-NA-GUARD and classification normalization locally;
 * zero imports from src/investment/**.
 */

import { Container } from '../di/Container';
import { createClock } from '../infrastructure/Clock';
import { createIdProvider } from '../infrastructure/IdProvider';
import { PluginLoader } from '../plugin-loader/PluginLoader';
import { SnapshotService } from '../snapshot/SnapshotService';
import { SnapshotStore } from '../snapshot/SnapshotStore';
import { ReplayService } from '../replay/ReplayService';
import { RuntimeCoordinator } from '../runtime/RuntimeCoordinator';
import { EvidencePipeline } from '../framework/evidence/EvidencePipeline';
import { Transport } from '../framework/transport/Transport';
import type { SectorPlugin, ExecutionRequest, ExecutionResult, PluginManifest, PluginIdentity } from '../plugin-loader/PluginContract';

import { BankingEngine } from '../sector-engines/banking/BankingEngine';
import { BankingEngineV3OwnerLocked } from '../sector-engines/banking/v3/BankingEngineV3OwnerLocked';
import { scoreBankingV3Local, type BankingV3Input, type BankingV3Result } from '../sector-engines/banking/v3/BankingV3Local';
import { InsuranceEngine } from '../sector-engines/insurance/InsuranceEngine';
import { CapitalMarketsEngine } from '../sector-engines/capital-markets/CapitalMarketsEngine';
import { HealthcareEngine } from '../sector-engines/healthcare/HealthcareEngine';
import { HospitalityEngine } from '../sector-engines/hospitality/HospitalityEngine';
import { EnergyEngine } from '../sector-engines/energy/EnergyEngine';
import { UtilitiesEngine } from '../sector-engines/utilities/UtilitiesEngine';
import { ConsumerEngine } from '../sector-engines/consumer/ConsumerEngine';
import { IndustrialsEngine } from '../sector-engines/industrials/IndustrialsEngine';
import { TechnologyEngine } from '../sector-engines/technology/TechnologyEngine';
import { TelecomEngine } from '../sector-engines/telecom/TelecomEngine';
import { AutoEngine } from '../sector-engines/auto/AutoEngine';
import { MaterialsEngine } from '../sector-engines/materials/MaterialsEngine';

import { InsuranceEngineV2 } from '../sector-engines/insurance/InsuranceEngineV2';
import { CapitalMarketsEngineV2 } from '../sector-engines/capital-markets/CapitalMarketsEngineV2';
import { EnergyEngineV2 } from '../sector-engines/energy/EnergyEngineV2';
import { UtilitiesEngineV2 } from '../sector-engines/utilities/UtilitiesEngineV2';
import { IndustrialsEngineV2 } from '../sector-engines/industrials/IndustrialsEngineV2';
import { TelecomEngineV2 } from '../sector-engines/telecom/TelecomEngineV2';
import { AutoEngineV2 } from '../sector-engines/auto/AutoEngineV2';
import { MaterialsEngineV2 } from '../sector-engines/materials/MaterialsEngineV2';

/* v3.0.0 (W-R5): direct-path imports, no barrel — mirrors the v2 import style. The pinned
 * scoring/calibration artifacts are read, never modified; the plugin class itself lives in this
 * M-pinned integration file so the A13 manifest surface stays byte-identical. */
import { HospitalityScoreEngineV3 } from '../sector-engines/hospitality/scoring/HospitalityScoreEngineV3';
import { loadHospitalityCalibrationV3 } from '../sector-engines/hospitality/calibration/HospitalityCalibrationV3';
import type { HospitalityInput } from '../sector-engines/hospitality/metrics/HospitalityMetrics';

/* Wave 3 (order 5–8): same direct-path style for the four clean G-3 v3 generations.
 * Their pinned scoring/calibration artifacts are read, never modified. */
import { InsuranceScoreEngineV3 } from '../sector-engines/insurance/scoring/InsuranceScoreEngineV3';
import { loadInsuranceCalibrationV3 } from '../sector-engines/insurance/calibration/InsuranceCalibrationV3';
import { loadInsuranceCalibrationV2 } from '../sector-engines/insurance/calibration/InsuranceCalibrationV2';
import type { InsuranceMetricValues } from '../sector-engines/insurance/metrics/InsuranceMetrics';
import { UtilitiesScoreEngineV3 } from '../sector-engines/utilities/scoring/UtilitiesScoreEngineV3';
import { loadUtilitiesCalibrationV3 } from '../sector-engines/utilities/calibration/UtilitiesCalibrationV3';
import { CapitalMarketsScoreEngineV3 } from '../sector-engines/capital-markets/scoring/CapitalMarketsScoreEngineV3';
import { loadCapitalMarketsCalibrationV3 } from '../sector-engines/capital-markets/calibration/CapitalMarketsCalibrationV3';
import type { CapitalMarketsMetricValues } from '../sector-engines/capital-markets/metrics/CapitalMarketsMetrics';
import { EnergyScoreEngineV3 } from '../sector-engines/energy/scoring/EnergyScoreEngineV3';
import { loadEnergyCalibrationV3 } from '../sector-engines/energy/calibration/EnergyCalibrationV3';
import { ConsumerScoreEngineV3 } from '../sector-engines/consumer/scoring/ConsumerScoreEngineV3';
import { loadConsumerCalibrationV3 } from '../sector-engines/consumer/calibration/ConsumerCalibrationV3';
import type { ConsumerInput } from '../sector-engines/consumer/metrics/ConsumerMetrics';
import { HealthcareScoreEngineV3 } from '../sector-engines/healthcare/scoring/HealthcareScoreEngineV3';
import { loadHealthcareCalibrationV3 } from '../sector-engines/healthcare/calibration/HealthcareCalibrationV3';
import { loadHealthcareCalibration } from '../sector-engines/healthcare/calibration/HealthcareCalibration';
import { MaterialsScoreEngineV3 } from '../sector-engines/materials/scoring/MaterialsScoreEngineV3';
import { loadMaterialsCalibrationV3 } from '../sector-engines/materials/calibration/MaterialsCalibrationV3';
import { AutoScoreEngineV3 } from '../sector-engines/auto/scoring/AutoScoreEngineV3';
import { AUTO_V3_FIELDS, loadAutoCalibrationV3 } from '../sector-engines/auto/calibration/AutoCalibrationV3';
import { TelecomScoreEngineV3 } from '../sector-engines/telecom/scoring/TelecomScoreEngineV3';
import { loadTelecomCalibrationV3 } from '../sector-engines/telecom/calibration/TelecomCalibrationV3';
import { IndustrialsScoreEngineV3, type IndustrialsInputV3 } from '../sector-engines/industrials/scoring/IndustrialsScoreEngineV3';
import { loadIndustrialsCalibrationV3 } from '../sector-engines/industrials/calibration/IndustrialsCalibrationV3';
import { IndustrialsDecision } from '../sector-engines/industrials/decision/IndustrialsDecision';
import { IndustrialsEvidenceV3 } from '../sector-engines/industrials/evidence/IndustrialsEvidenceV3';
import { TechnologyScoreEngineV3 } from '../sector-engines/technology/scoring/TechnologyScoreEngineV3';
import { TECHNOLOGY_V3_FIELDS, loadTechnologyCalibrationV3 } from '../sector-engines/technology/calibration/TechnologyCalibrationV3';

import {
  CERTIFIED_ENGINES,
  CERTIFIED_ENGINES_V2,
  CERTIFIED_ENGINES_V3,
  getEngineEntry,
  getEngineEntryV2,
  getEngineEntryV3,
  isCertifiedEngine,
  isRegisteredEngineV2,
  isRegisteredEngineV3,
  assertNotTaxonomyResolved,
  resolveMixedEngineProfile,
  type EngineRegistryEntry,
  type EngineRegistryEntryV2,
  type EngineRegistryEntryV3,
  type EngineV2VerificationStatus,
  type MixedVersionMode,
} from './EngineRegistry';

/* ------------------------------------------------------------------ */
/*  Engine factory maps (v1.0.0 frozen + Batch 4 v2.0.0 opt-in)       */
/* ------------------------------------------------------------------ */

type EngineFactory = () => SectorPlugin;

const ENGINE_FACTORY: Record<string, EngineFactory> = {
  'sector.banking': () => new BankingEngine(),
  'sector.insurance': () => new InsuranceEngine(),
  'sector.capital-markets': () => new CapitalMarketsEngine(),
  'sector.healthcare': () => new HealthcareEngine(),
  'sector.hospitality': () => new HospitalityEngine(),
  'sector.energy': () => new EnergyEngine(),
  'sector.utilities': () => new UtilitiesEngine(),
  'sector.consumer': () => new ConsumerEngine(),
  'sector.industrials': () => new IndustrialsEngine(),
  'sector.technology': () => new TechnologyEngine(),
  'sector.telecom': () => new TelecomEngine(),
  'sector.auto': () => new AutoEngine(),
  'sector.materials': () => new MaterialsEngine(),
};

const ENGINE_FACTORY_V2: Record<string, EngineFactory> = {
  'sector.insurance': () => new InsuranceEngineV2(),
  'sector.capital-markets': () => new CapitalMarketsEngineV2(),
  'sector.energy': () => new EnergyEngineV2(),
  'sector.utilities': () => new UtilitiesEngineV2(),
  'sector.industrials': () => new IndustrialsEngineV2(),
  'sector.telecom': () => new TelecomEngineV2(),
  'sector.auto': () => new AutoEngineV2(),
  'sector.materials': () => new MaterialsEngineV2(),
};

export function makeCertifiedEngine(engineId: string): SectorPlugin {
  if (!isCertifiedEngine(engineId)) {
    throw new Error(`uncertified-capability: ${engineId} is not a certified engine`);
  }
  const make = ENGINE_FACTORY[engineId];
  if (!make) throw new Error(`factory-missing: ${engineId}`);
  return make();
}

export function makeRegisteredEngineV2(engineId: string): SectorPlugin {
  if (!isRegisteredEngineV2(engineId)) {
    throw new Error(`uncertified-capability: ${engineId} is not registered in CERTIFIED_ENGINES_V2`);
  }
  const make = ENGINE_FACTORY_V2[engineId];
  if (!make) throw new Error(`factory-missing: ${engineId}`);
  return make();
}

/* ------------------------------------------------------------------ */
/*  v3.0.0 opt-in dispatch (W-R5) — registered engines only, no        */
/*  v3 -> v1/v2 fallback of any kind.                                  */
/* ------------------------------------------------------------------ */

/**
 * Hospitality Sector Plugin v3.0.0 — the first `ENGINE_FACTORY_V3` target (Wave 1B / W-R5).
 *
 * Thin host over the pinned `HospitalityScoreEngineV3` + `hospitality-calibration-3.1.0` pair.
 * Capabilities are exactly the registry entry's: metrics, scoring, calibration — no decision,
 * no evidence, no ontology. The verdict is a pure read of the calibration's `verdictMapping`
 * bands (calibration capability); override flags are decision-domain and are NOT applied on v3.
 * Absent metrics score as NOT_APPLICABLE via the v3 scorer's renormalisation, never a default.
 */
export class HospitalityEngineV3 implements SectorPlugin {
  readonly identity: PluginIdentity = {
    engineId: 'sector.hospitality',
    sectorFamily: 'Hospitality',
    engineVersion: '3.0.0',
    secVersion: '1.0',
    semcVersion: '1.0',
  };
  readonly manifest: PluginManifest = {
    engineId: 'sector.hospitality',
    sectorFamily: 'Hospitality',
    engineVersion: '3.0.0',
    capabilities: ['metrics', 'scoring', 'calibration'],
    compatibility: { framework: '1.0', methodology: 'IES-010 v3.0' },
  };

  private readonly calibration = loadHospitalityCalibrationV3();
  private readonly scoreEngine = new HospitalityScoreEngineV3(this.calibration);
  private runtime!: RuntimeCoordinator;
  private evidencePipeline!: EvidencePipeline;

  onDiscover(): void { /* no-op */ }

  onRegister(_ctx: Container): boolean {
    return true;
  }

  onInitialize(ctx: Container): void {
    this.runtime = ctx.resolve<RuntimeCoordinator>('runtimeCoordinator');
    this.evidencePipeline = ctx.resolve<EvidencePipeline>('evidenceService');
  }

  execute(_ctx: Container, request: ExecutionRequest): ExecutionResult {
    const raw = request.inputs as Record<string, unknown>;

    const businessModel = raw.businessModel;
    if (typeof businessModel !== 'string' || !Object.prototype.hasOwnProperty.call(this.calibration.businessModels, businessModel)) {
      throw new Error(`invalid businessModel: expected one of ${Object.keys(this.calibration.businessModels).join(', ')}`);
    }

    const numericFields = ['occupancy', 'adr', 'revpar', 'revparGrowth', 'gopMargin', 'ebitdaMargin', 'feeMix', 'demandQualityMix', 'debtEbitda', 'roic'] as const;
    const metrics: Record<string, number> = {};
    for (const field of numericFields) {
      const value = raw[field];
      if (value === undefined || value === null) continue;
      if (typeof value !== 'number' || !Number.isFinite(value)) {
        throw new Error(`invalid numeric field ${field}: must be a finite number`);
      }
      metrics[field] = value;
    }
    // Partial input is deliberate: the v3 scorer marks absent metrics NOT_APPLICABLE and
    // renormalises over what is present instead of reaching for a neutral default.
    const input = { businessModel, ...metrics } as HospitalityInput;

    const score = this.scoreEngine.score(input);
    const verdict = this.verdictFor(score.composite);
    const snapshot = this.runtime.recordSnapshot(
      this.identity.engineId,
      metrics,
      { composite: score.composite, ...score.pillars },
      verdict,
      request.requestId,
    );

    /* Evidence emission mirrors the other v3 hosts (GDS-09): the governed Screen
     * producer requires an authoritative evidenceRef. Inline (no new evidence class);
     * only numeric pillars are supporting scores (hospitality pillars are the
     * occupancy/demandRevpar/growth/profitability/earningsQuality/capitalRisk set). */
    const evidence = this.evidencePipeline.build({
      engineId: this.identity.engineId,
      recommendation: verdict,
      compositeScore: score.composite,
      confidence: 0.8,
      supportingScores: Object.entries(score.pillars)
        .filter((entry): entry is [string, number] => typeof entry[1] === 'number')
        .map(([id, value]) => ({ id, name: id, value })),
      calibrationVersion: this.calibration.version,
      replayReference: snapshot.snapshotId,
      provenance: {
        frameworkVersion: '1.0',
        engineVersion: '3.0.0',
        methodologyVersion: 'IES-010 v3.0',
        snapshotId: snapshot.snapshotId,
      },
    });

    return {
      state: 'COMPLETED',
      snapshotRef: snapshot.snapshotId,
      evidenceRef: evidence.evidenceId,
      metadata: {
        verdict,
        composite: score.composite,
        pillars: { ...score.pillars },
        engineVersion: '3.0.0',
        calibrationVersion: this.calibration.version,
        verificationStatus: 'VERIFIED',
        notApplicableFields: [...score.notApplicable],
      },
    };
  }

  onComplete(): void { /* no-op */ }

  private verdictFor(composite: number): string {
    for (const band of this.calibration.verdictMapping) {
      if (composite >= band.min && composite <= band.max) return band.verdict;
    }
    return 'Avoid';
  }
}

/* ------------------------------------------------------------------ */
/*  Wave 3 (order 5–8) — G-3 v3.0.0 plugins at PENDING_VERIFICATION.    */
/*                                                                     */
/*  Same contract as HospitalityEngineV3 above: thin host over the     */
/*  pinned v3 scorer + calibration pair, capabilities exactly          */
/*  metrics/scoring/calibration, verdict a pure read of the            */
/*  calibration verdict bands, override flags NOT applied, absent /    */
/*  NOT_APPLICABLE inputs renormalised by the scorer — never a         */
/*  neutral default. Registration makes these engines nameable and     */
/*  dispatchable under apiVersion '3.0'; it does not verify, certify   */
/*  or live-qualify any of them (registry posture stays               */
/*  PENDING_VERIFICATION until PA-W11-VER-01 passes on an E-06         */
/*  corpus and a PA act promotes the entry).                           */
/* ------------------------------------------------------------------ */

/** Finite-number extraction shared by the Wave-3 wrappers: absent stays absent, present must be finite. */
function finiteMetrics(raw: Record<string, unknown>, fields: readonly string[]): Record<string, number> {
  const metrics: Record<string, number> = {};
  for (const field of fields) {
    const value = raw[field];
    if (value === undefined || value === null) continue;
    if (typeof value !== 'number' || !Number.isFinite(value)) {
      throw new Error(`invalid numeric field ${field}: must be a finite number`);
    }
    metrics[field] = value;
  }
  return metrics;
}

function verdictFromMinMaxBands(
  bands: readonly { readonly min: number; readonly max: number; readonly verdict: string }[],
  composite: number,
): string {
  for (const band of bands) {
    if (composite >= band.min && composite <= band.max) return band.verdict;
  }
  return 'Avoid';
}

function verdictFromMinScoreBands(
  bands: readonly { readonly minScore: number; readonly maxScore: number; readonly verdict: string }[],
  composite: number,
): string {
  for (const band of bands) {
    if (composite >= band.minScore && composite <= band.maxScore) return band.verdict;
  }
  return 'Avoid';
}

function registryVerificationStatusV3(engineId: string): EngineV2VerificationStatus {
  return getEngineEntryV3(engineId)?.verificationStatus ?? 'PENDING_VERIFICATION';
}

/**
 * Insurance Sector Plugin v3.0.0 (IES-007, Wave 3 order 5) — host over the pinned
 * `InsuranceScoreEngineV3` + `insurance-calibration-3.0.0` pair (G-3.Insurance
 * `IM-007` band family, PA-W11-SCORE-07). The v3 calibration declares only the
 * `IM-007` family, so the verdict bands are read from the v2.0.0 calibration —
 * the generation whose bands the v3 scorer reproduces byte-for-byte except
 * `IM-007`. Paired non-life `IM-003`/`IM-004` NOT_APPLICABLE omits `growth`.
 */
export class InsuranceEngineV3 implements SectorPlugin {
  readonly identity: PluginIdentity = {
    engineId: 'sector.insurance',
    sectorFamily: 'Insurance',
    engineVersion: '3.0.0',
    secVersion: '1.0',
    semcVersion: '1.0',
  };
  readonly manifest: PluginManifest = {
    engineId: 'sector.insurance',
    sectorFamily: 'Insurance',
    engineVersion: '3.0.0',
    capabilities: ['metrics', 'scoring', 'calibration'],
    compatibility: { framework: '1.0', methodology: 'IES-007 v3.0' },
  };

  private readonly calibration = loadInsuranceCalibrationV3();
  private readonly verdictBands = loadInsuranceCalibrationV2().verdictMapping;
  private readonly scoreEngine = new InsuranceScoreEngineV3(this.calibration);
  private runtime!: RuntimeCoordinator;
  private evidencePipeline!: EvidencePipeline;

  onDiscover(): void { /* no-op */ }

  onRegister(_ctx: Container): boolean {
    return true;
  }

  onInitialize(ctx: Container): void {
    this.runtime = ctx.resolve<RuntimeCoordinator>('runtimeCoordinator');
    this.evidencePipeline = ctx.resolve<EvidencePipeline>('evidenceService');
  }

  execute(_ctx: Container, request: ExecutionRequest): ExecutionResult {
    const raw = request.inputs as Record<string, unknown>;
    const metrics = finiteMetrics(raw, ['IM-001', 'IM-002', 'IM-003', 'IM-004', 'IM-005', 'IM-006', 'IM-007', 'IM-008']) as InsuranceMetricValues;

    const subSegment = typeof raw.subSegment === 'string' ? raw.subSegment : typeof raw.subsegment === 'string' ? raw.subsegment : typeof raw.segment === 'string' ? raw.segment : undefined;
    const guardNa = Array.isArray(raw.notApplicableFields) ? (raw.notApplicableFields as string[]) : undefined;
    const score = this.scoreEngine.score(metrics, raw, {
      ...(subSegment !== undefined ? { subSegment } : {}),
      ...(guardNa !== undefined ? { notApplicableFields: guardNa } : {}),
    });
    const verdict = verdictFromMinScoreBands(this.verdictBands, score.composite);

    const snapshotScores: Record<string, number> = { composite: score.composite };
    for (const [pillar, value] of Object.entries(score.pillars)) {
      if (typeof value === 'number') snapshotScores[pillar] = value;
    }
    const snapshot = this.runtime.recordSnapshot(
      this.identity.engineId,
      metrics,
      snapshotScores,
      verdict,
      request.requestId,
    );

    /* Evidence emission mirrors the other v3 hosts (GDS-09): the governed Screen
     * producer requires an authoritative evidenceRef. Inline (no new evidence
     * class); only numeric pillars are supporting scores (insurance pillars are
     * the non-standard underwriting/solvency/growth/persistency/profitability set). */
    const evidence = this.evidencePipeline.build({
      engineId: this.identity.engineId,
      recommendation: verdict,
      compositeScore: score.composite,
      confidence: 0.8,
      supportingScores: Object.entries(score.pillars)
        .filter((entry): entry is [string, number] => typeof entry[1] === 'number')
        .map(([id, value]) => ({ id, name: id, value })),
      calibrationVersion: this.calibration.version,
      replayReference: snapshot.snapshotId,
      provenance: {
        frameworkVersion: '1.0',
        engineVersion: '3.0.0',
        methodologyVersion: 'IES-007 v3.0',
        snapshotId: snapshot.snapshotId,
      },
    });

    return {
      state: 'COMPLETED',
      snapshotRef: snapshot.snapshotId,
      evidenceRef: evidence.evidenceId,
      metadata: {
        verdict,
        composite: score.composite,
        pillars: { ...score.pillars },
        engineVersion: '3.0.0',
        calibrationVersion: this.calibration.version,
        verificationStatus: registryVerificationStatusV3(this.identity.engineId),
        notApplicableFields: [...score.notApplicableFields],
        omittedPillars: [...score.omittedPillars],
        expenseRatioScore: score.expenseRatioScore,
      },
    };
  }

  onComplete(): void { /* no-op */ }
}

/**
 * Utilities Sector Plugin v3.0.0 (IES-012, Wave 3 order 6) — host over the pinned
 * `UtilitiesScoreEngineV3` + `utilities-calibration-3.0.0` pair (G-3.Utilities
 * `UM-PE-RATIO` family, PA-W11-SCORE-04). The scorer's own guard reads `segment`
 * (closed 5-enum), `regulatoryPosture` and the `rateBaseGrowth`/`saidi`
 * NOT_APPLICABLE declarations from the raw input; `multi-utility` `saidi` stays
 * fail-closed exactly as pinned.
 */
export class UtilitiesEngineV3 implements SectorPlugin {
  readonly identity: PluginIdentity = {
    engineId: 'sector.utilities',
    sectorFamily: 'Utilities',
    engineVersion: '3.0.0',
    secVersion: '1.0',
    semcVersion: '1.0',
  };
  readonly manifest: PluginManifest = {
    engineId: 'sector.utilities',
    sectorFamily: 'Utilities',
    engineVersion: '3.0.0',
    capabilities: ['metrics', 'scoring', 'calibration'],
    compatibility: { framework: '1.0', methodology: 'IES-012 v3.0' },
  };

  private readonly calibration = loadUtilitiesCalibrationV3();
  private readonly scoreEngine = new UtilitiesScoreEngineV3(this.calibration);
  private runtime!: RuntimeCoordinator;
  private evidencePipeline!: EvidencePipeline;

  onDiscover(): void { /* no-op */ }

  onRegister(_ctx: Container): boolean {
    return true;
  }

  onInitialize(ctx: Container): void {
    this.runtime = ctx.resolve<RuntimeCoordinator>('runtimeCoordinator');
    this.evidencePipeline = ctx.resolve<EvidencePipeline>('evidenceService');
  }

  execute(_ctx: Container, request: ExecutionRequest): ExecutionResult {
    const raw = request.inputs as Record<string, unknown>;
    const segment = typeof raw.segment === 'string' ? raw.segment : typeof raw.subSegment === 'string' ? raw.subSegment : typeof raw.subsegment === 'string' ? raw.subsegment : undefined;
    const guardNa = Array.isArray(raw.notApplicableFields) ? (raw.notApplicableFields as string[]) : undefined;
    const score = this.scoreEngine.score(raw as never, {
      ...(segment !== undefined ? { segment } : {}),
      ...(guardNa !== undefined ? { notApplicableFields: guardNa } : {}),
    });
    const verdict = verdictFromMinMaxBands(this.calibration.verdictMapping, score.composite);

    const cleanMetrics = finiteMetrics(raw, [
      'rateBaseGrowth', 'allowedRoe', 'ffoDebt', 'omEfficiency', 'demandGrowth', 'saidi',
      'transitionCapexIntensity', 'ebitdaMargin', 'revenueGrowth', 'debtEbitda', 'peRatio', 'roe',
    ]);
    const snapshotScores: Record<string, number> = { composite: score.composite };
    for (const [pillar, value] of Object.entries(score.pillars)) {
      if (typeof value === 'number') snapshotScores[pillar] = value;
    }
    const snapshot = this.runtime.recordSnapshot(
      this.identity.engineId,
      cleanMetrics,
      snapshotScores,
      verdict,
      request.requestId,
    );

    /* Evidence emission mirrors the Materials/Industrials/Energy v3 hosts: the governed
     * Screen producer requires an authoritative evidenceRef (GDS-09). Inline (no new
     * evidence class); only numeric pillars are supporting scores. */
    const evidence = this.evidencePipeline.build({
      engineId: this.identity.engineId,
      recommendation: verdict,
      compositeScore: score.composite,
      confidence: 0.8,
      supportingScores: Object.entries(score.pillars)
        .filter((entry): entry is [string, number] => typeof entry[1] === 'number')
        .map(([id, value]) => ({ id, name: id, value })),
      calibrationVersion: this.calibration.version,
      replayReference: snapshot.snapshotId,
      provenance: {
        frameworkVersion: '1.0',
        engineVersion: '3.0.0',
        methodologyVersion: 'IES-012 v3.0',
        snapshotId: snapshot.snapshotId,
      },
    });

    return {
      state: 'COMPLETED',
      snapshotRef: snapshot.snapshotId,
      evidenceRef: evidence.evidenceId,
      metadata: {
        verdict,
        composite: score.composite,
        pillars: { ...score.pillars },
        engineVersion: '3.0.0',
        calibrationVersion: this.calibration.version,
        verificationStatus: registryVerificationStatusV3(this.identity.engineId),
        notApplicableFields: [...score.notApplicableFields],
        omittedPillars: [...score.omittedPillars],
      },
    };
  }

  onComplete(): void { /* no-op */ }
}

/**
 * Capital Markets Sector Plugin v3.0.0 (IES-008, Wave 3 order 7) — host over the
 * pinned `CapitalMarketsScoreEngineV3` + `capital-markets-calibration-3.0.0` pair
 * (G-3.Capital-Markets `CM-001` INR_CRORE level ladder, PA-W11-SCORE-02). Non-AMC
 * houses declare `CM-001` (and `CM-002`) NOT_APPLICABLE with a subSegment selector;
 * the scorer renormalises `franchise` to 100% `CM-006` instead of defaulting.
 */
export class CapitalMarketsEngineV3 implements SectorPlugin {
  readonly identity: PluginIdentity = {
    engineId: 'sector.capital-markets',
    sectorFamily: 'Capital Markets',
    engineVersion: '3.0.0',
    secVersion: '1.0',
    semcVersion: '1.0',
  };
  readonly manifest: PluginManifest = {
    engineId: 'sector.capital-markets',
    sectorFamily: 'Capital Markets',
    engineVersion: '3.0.0',
    capabilities: ['metrics', 'scoring', 'calibration'],
    compatibility: { framework: '1.0', methodology: 'IES-008 v3.0' },
  };

  private readonly calibration = loadCapitalMarketsCalibrationV3();
  private readonly scoreEngine = new CapitalMarketsScoreEngineV3(this.calibration);
  private runtime!: RuntimeCoordinator;
  private evidencePipeline!: EvidencePipeline;

  onDiscover(): void { /* no-op */ }

  onRegister(_ctx: Container): boolean {
    return true;
  }

  onInitialize(ctx: Container): void {
    this.runtime = ctx.resolve<RuntimeCoordinator>('runtimeCoordinator');
    this.evidencePipeline = ctx.resolve<EvidencePipeline>('evidenceService');
  }

  execute(_ctx: Container, request: ExecutionRequest): ExecutionResult {
    const raw = request.inputs as Record<string, unknown>;
    const metrics = finiteMetrics(raw, ['CM-001', 'CM-002', 'CM-003', 'CM-004', 'CM-005', 'CM-006', 'CM-007', 'CM-008']) as CapitalMarketsMetricValues;

    const subSegment = typeof raw.subSegment === 'string' ? raw.subSegment : typeof raw.subsegment === 'string' ? raw.subsegment : typeof raw.segment === 'string' ? raw.segment : undefined;
    const guardNa = Array.isArray(raw.notApplicableFields) ? (raw.notApplicableFields as string[]) : undefined;
    const score = this.scoreEngine.score(metrics, raw, {
      ...(subSegment !== undefined ? { subSegment } : {}),
      ...(guardNa !== undefined ? { notApplicableFields: guardNa } : {}),
    });
    const verdict = verdictFromMinScoreBands(this.calibration.verdictMapping, score.composite);

    const snapshot = this.runtime.recordSnapshot(
      this.identity.engineId,
      metrics,
      { composite: score.composite, ...score.pillars },
      verdict,
      request.requestId,
    );

    /* Evidence emission mirrors the other v3 hosts (GDS-09): the governed Screen
     * producer requires an authoritative evidenceRef. Inline (no new evidence
     * class); only numeric pillars are supporting scores (capital-markets pillars
     * are the non-standard earnings-quality/growth/profitability/franchise/
     * operating-efficiency set). */
    const evidence = this.evidencePipeline.build({
      engineId: this.identity.engineId,
      recommendation: verdict,
      compositeScore: score.composite,
      confidence: 0.8,
      supportingScores: Object.entries(score.pillars)
        .filter((entry): entry is [string, number] => typeof entry[1] === 'number')
        .map(([id, value]) => ({ id, name: id, value })),
      calibrationVersion: this.calibration.version,
      replayReference: snapshot.snapshotId,
      provenance: {
        frameworkVersion: '1.0',
        engineVersion: '3.0.0',
        methodologyVersion: 'IES-008 v3.0',
        snapshotId: snapshot.snapshotId,
      },
    });

    return {
      state: 'COMPLETED',
      snapshotRef: snapshot.snapshotId,
      evidenceRef: evidence.evidenceId,
      metadata: {
        verdict,
        composite: score.composite,
        pillars: { ...score.pillars },
        engineVersion: '3.0.0',
        calibrationVersion: this.calibration.version,
        verificationStatus: registryVerificationStatusV3(this.identity.engineId),
        notApplicableFields: [...score.notApplicableFields],
        omittedPillars: [...score.omittedPillars],
        warnings: [...score.warnings],
      },
    };
  }

  onComplete(): void { /* no-op */ }
}

/**
 * Energy Sector Plugin v3.0.0 (IES-011, Wave 3 order 8) — host over the pinned
 * `EnergyScoreEngineV3` + `energy-calibration-3.0.0` pair (G-3.Energy `EM-ROCE` /
 * `EM-EV-EBITDA` under PA-W11-SCORE-05, `EM-FCF-YIELD` under PA-PH-A-03). The
 * scorer's own guard reads `segment` (closed enum), `commodityExposure` and the
 * `liftingCost` NOT_APPLICABLE declaration (non-upstream only) from the raw input;
 * `reserveReplacement` stays always-required.
 */
export class EnergyEngineV3 implements SectorPlugin {
  readonly identity: PluginIdentity = {
    engineId: 'sector.energy',
    sectorFamily: 'Energy',
    engineVersion: '3.0.0',
    secVersion: '1.0',
    semcVersion: '1.0',
  };
  readonly manifest: PluginManifest = {
    engineId: 'sector.energy',
    sectorFamily: 'Energy',
    engineVersion: '3.0.0',
    capabilities: ['metrics', 'scoring', 'calibration'],
    compatibility: { framework: '1.0', methodology: 'IES-011 v3.0' },
  };

  private readonly calibration = loadEnergyCalibrationV3();
  private readonly scoreEngine = new EnergyScoreEngineV3(this.calibration);
  private runtime!: RuntimeCoordinator;
  private evidencePipeline!: EvidencePipeline;

  onDiscover(): void { /* no-op */ }

  onRegister(_ctx: Container): boolean {
    return true;
  }

  onInitialize(ctx: Container): void {
    this.runtime = ctx.resolve<RuntimeCoordinator>('runtimeCoordinator');
    this.evidencePipeline = ctx.resolve<EvidencePipeline>('evidenceService');
  }

  execute(_ctx: Container, request: ExecutionRequest): ExecutionResult {
    const raw = request.inputs as Record<string, unknown>;
    const segment = typeof raw.segment === 'string' ? raw.segment : typeof raw.subSegment === 'string' ? raw.subSegment : typeof raw.subsegment === 'string' ? raw.subsegment : undefined;
    const guardNa = Array.isArray(raw.notApplicableFields) ? (raw.notApplicableFields as string[]) : undefined;
    const score = this.scoreEngine.score(raw as never, {
      ...(segment !== undefined ? { segment } : {}),
      ...(guardNa !== undefined ? { notApplicableFields: guardNa } : {}),
    });
    const verdict = verdictFromMinMaxBands(this.calibration.verdictMapping, score.composite);

    const cleanMetrics = finiteMetrics(raw, [
      'productionGrowth', 'liftingCost', 'reserveReplacement', 'ebitdaMargin', 'revenueGrowth',
      'debtEbitda', 'roce', 'transitionMix', 'fcfYield', 'evEbitda',
    ]);
    const snapshot = this.runtime.recordSnapshot(
      this.identity.engineId,
      cleanMetrics,
      { composite: score.composite, ...score.pillars },
      verdict,
      request.requestId,
    );

    /* Evidence emission mirrors the Materials/Industrials v3 hosts: the governed Screen
     * producer requires an authoritative evidenceRef (GDS-09). Inline (no new evidence
     * class); only numeric pillars are supporting scores. */
    const evidence = this.evidencePipeline.build({
      engineId: this.identity.engineId,
      recommendation: verdict,
      compositeScore: score.composite,
      confidence: 0.8,
      supportingScores: Object.entries(score.pillars)
        .filter((entry): entry is [string, number] => typeof entry[1] === 'number')
        .map(([id, value]) => ({ id, name: id, value })),
      calibrationVersion: this.calibration.version,
      replayReference: snapshot.snapshotId,
      provenance: {
        frameworkVersion: '1.0',
        engineVersion: '3.0.0',
        methodologyVersion: 'IES-011 v3.0',
        snapshotId: snapshot.snapshotId,
      },
    });

    return {
      state: 'COMPLETED',
      snapshotRef: snapshot.snapshotId,
      evidenceRef: evidence.evidenceId,
      metadata: {
        verdict,
        composite: score.composite,
        pillars: { ...score.pillars },
        engineVersion: '3.0.0',
        calibrationVersion: this.calibration.version,
        verificationStatus: registryVerificationStatusV3(this.identity.engineId),
        notApplicableFields: [...score.notApplicableFields],
        omittedPillars: [...score.omittedPillars],
      },
    };
  }

  onComplete(): void { /* no-op */ }
}

/* ------------------------------------------------------------------ */
/*  Wave 1C — consumer v3.0.0 plugin (the deferred agentV3 wrap)       */
/*                                                                     */
/*  Same contract as HospitalityEngineV3 / the Wave-3 hosts: thin host  */
/*  over the pinned `ConsumerScoreEngineV3` + `consumer-calibration-3.0.0` */
/*  pair, capabilities exactly metrics/scoring/calibration, verdict a  */
/*  pure read of the calibration verdict bands, absent inputs          */
/*  renormalised NOT_APPLICABLE by the scorer — never a neutral        */
/*  default. `brandLoyalty` (PA 030 REJECT) is out of the scored path  */
/*  and is never read here; `fcfYield` (PA 032, decided 2026-12-24)    */
/*  scores through `CM-010-fcf-yield` when supplied and is NA when     */
/*  absent. The registry entry is already VERIFIED (VR v2); this wrap  */
/*  only makes it dispatchable — it does not change certification,     */
/*  routing or live-qualification posture.                             */
/* ------------------------------------------------------------------ */

export class ConsumerEngineV3 implements SectorPlugin {
  readonly identity: PluginIdentity = {
    engineId: 'sector.consumer',
    sectorFamily: 'Consumer',
    engineVersion: '3.0.0',
    secVersion: '1.0',
    semcVersion: '1.0',
  };
  readonly manifest: PluginManifest = {
    engineId: 'sector.consumer',
    sectorFamily: 'Consumer',
    engineVersion: '3.0.0',
    capabilities: ['metrics', 'scoring', 'calibration'],
    compatibility: { framework: '1.0', methodology: 'IES-013 v3.0' },
  };

  private readonly calibration = loadConsumerCalibrationV3();
  private readonly scoreEngine = new ConsumerScoreEngineV3(this.calibration);
  private runtime!: RuntimeCoordinator;
  private evidencePipeline!: EvidencePipeline;

  onDiscover(): void { /* no-op */ }

  onRegister(_ctx: Container): boolean {
    return true;
  }

  onInitialize(ctx: Container): void {
    this.runtime = ctx.resolve<RuntimeCoordinator>('runtimeCoordinator');
    this.evidencePipeline = ctx.resolve<EvidencePipeline>('evidenceService');
  }

  execute(_ctx: Container, request: ExecutionRequest): ExecutionResult {
    const raw = request.inputs as Record<string, unknown>;

    const segment = raw.segment;
    if (typeof segment !== 'string' || !Object.prototype.hasOwnProperty.call(this.calibration.segments, segment)) {
      throw new Error(`invalid segment: expected one of ${Object.keys(this.calibration.segments).join(', ')}`);
    }

    // PA 032 / PA-PH-A-03 §9.1 (2026-12-24): `fcfYield` returns to the scored path through
    // `CM-010-fcf-yield`; `brandLoyalty` (PA 030 REJECT) remains out of it.
    const scoredFields = ['revenueGrowth', 'priceContribution', 'marginResilience', 'ebitdaMargin', 'debtEbitda', 'peRatio', 'roic', 'fcfYield'] as const;
    // Partial input is deliberate: the v3 scorer marks absent metrics NOT_APPLICABLE and
    // renormalises over what is present instead of reaching for a neutral default.
    const metrics = finiteMetrics(raw, scoredFields);
    const input = { segment, ...metrics } as ConsumerInput;

    const score = this.scoreEngine.score(input);
    const verdict = verdictFromMinMaxBands(this.calibration.verdictMapping, score.composite);
    const snapshot = this.runtime.recordSnapshot(
      this.identity.engineId,
      metrics,
      { composite: score.composite, ...score.pillars },
      verdict,
      request.requestId,
    );

    /* Evidence emission mirrors the other v3 hosts (GDS-09): the governed Screen
     * producer requires an authoritative evidenceRef. Inline (no new evidence
     * class); only numeric pillars are supporting scores — capital-efficiency is
     * NA-renormalised to 0 by D-3 and travels as a numeric 0. */
    const evidence = this.evidencePipeline.build({
      engineId: this.identity.engineId,
      recommendation: verdict,
      compositeScore: score.composite,
      confidence: 0.8,
      supportingScores: Object.entries(score.pillars)
        .filter((entry): entry is [string, number] => typeof entry[1] === 'number')
        .map(([id, value]) => ({ id, name: id, value })),
      calibrationVersion: this.calibration.version,
      replayReference: snapshot.snapshotId,
      provenance: {
        frameworkVersion: '1.0',
        engineVersion: '3.0.0',
        methodologyVersion: 'IES-013 v3.0',
        snapshotId: snapshot.snapshotId,
      },
    });

    return {
      state: 'COMPLETED',
      snapshotRef: snapshot.snapshotId,
      evidenceRef: evidence.evidenceId,
      metadata: {
        verdict,
        composite: score.composite,
        pillars: { ...score.pillars },
        engineVersion: '3.0.0',
        calibrationVersion: this.calibration.version,
        verificationStatus: registryVerificationStatusV3(this.identity.engineId),
        notApplicableFields: [...score.notApplicable],
      },
    };
  }

  onComplete(): void { /* no-op */ }
}

/* ------------------------------------------------------------------ */
/*  Wave 2 (Batch 5 finish) — healthcare v3.0.0 plugin (the agentV3    */
/*  wrap for IES-009). Thin host over the pinned                      */
/*  `HealthcareScoreEngineV3` + `healthcare-calibration-3.0.0` pair,   */
/*  capabilities exactly metrics/scoring/calibration. Verdict is a     */
/*  pure read of the frozen v1.0.0 verdict bands (the 3.0.0 profile    */
/*  declares none — the insurance v3 precedent of reading the prior    */
/*  generation's bands), sorted ascending exactly as HealthcareDecision*/
/*  does; override flags are NOT applied (SectorPlugin contract).      */
/*  Absent inputs are renormalised NOT_APPLICABLE by the scorer —      */
/*  never a neutral default; `qualityFlag` maps FAIL -> 'FAIL', absent */
/*  -> not-governed (clinical-quality NA), anything else -> 'PASS'     */
/*  (v1 HealthcareEngine parity: only 'FAIL' fails). The registry      */
/*  entry stays PENDING_VERIFICATION — this wrap only makes it         */
/*  dispatchable; the E-06 real-filing corpus, PA-W11-VER-01 and       */
/*  promotion are a separate act.                                      */
/* ------------------------------------------------------------------ */

export class HealthcareEngineV3 implements SectorPlugin {
  readonly identity: PluginIdentity = {
    engineId: 'sector.healthcare',
    sectorFamily: 'Healthcare',
    engineVersion: '3.0.0',
    secVersion: '1.0',
    semcVersion: '1.0',
  };
  readonly manifest: PluginManifest = {
    engineId: 'sector.healthcare',
    sectorFamily: 'Healthcare',
    engineVersion: '3.0.0',
    capabilities: ['metrics', 'scoring', 'calibration'],
    compatibility: { framework: '1.0', methodology: 'IES-009 v3.0' },
  };

  private readonly calibration = loadHealthcareCalibrationV3();
  private readonly scoreEngine = new HealthcareScoreEngineV3(this.calibration);
  private readonly verdictBands = [...loadHealthcareCalibration().verdictMapping].sort(
    (a, b) => a.minScore - b.minScore,
  );
  private runtime!: RuntimeCoordinator;
  private evidencePipeline!: EvidencePipeline;

  onDiscover(): void { /* no-op */ }

  onRegister(_ctx: Container): boolean {
    return true;
  }

  onInitialize(ctx: Container): void {
    this.runtime = ctx.resolve<RuntimeCoordinator>('runtimeCoordinator');
    this.evidencePipeline = ctx.resolve<EvidencePipeline>('evidenceService');
  }

  execute(_ctx: Container, request: ExecutionRequest): ExecutionResult {
    const raw = request.inputs as Record<string, unknown>;

    const hcFields = ['HC-001', 'HC-002', 'HC-003', 'HC-004', 'HC-005', 'HC-006', 'HC-007', 'HC-008', 'HC-009', 'HC-010', 'HC-011', 'HC-012'] as const;
    // Partial input is deliberate: the v3 scorer marks absent metrics NOT_APPLICABLE and
    // renormalises over what is present instead of reaching for a neutral default.
    const metrics = finiteMetrics(raw, hcFields);
    const quality: 'PASS' | 'FAIL' | null =
      raw.qualityFlag === undefined || raw.qualityFlag === null
        ? null
        : raw.qualityFlag === 'FAIL'
          ? 'FAIL'
          : 'PASS';

    const score = this.scoreEngine.score(metrics, quality);
    const verdict = verdictFromMinScoreBands(this.verdictBands, score.composite);
    const snapshot = this.runtime.recordSnapshot(
      this.identity.engineId,
      metrics,
      { composite: score.composite, ...score.pillars },
      verdict,
      request.requestId,
    );

    /* Evidence emission mirrors the other v3 hosts (GDS-09): the governed Screen
     * producer requires an authoritative evidenceRef. Inline (no new evidence class);
     * only numeric pillars are supporting scores (healthcare pillars are the
     * non-standard utilization/revenue-quality/profitability/clinical-quality/efficiency
     * set; absent HC-012 + qualityFlag score NOT_APPLICABLE 0 as-is). */
    const evidence = this.evidencePipeline.build({
      engineId: this.identity.engineId,
      recommendation: verdict,
      compositeScore: score.composite,
      confidence: 0.8,
      supportingScores: Object.entries(score.pillars)
        .filter((entry): entry is [string, number] => typeof entry[1] === 'number')
        .map(([id, value]) => ({ id, name: id, value })),
      calibrationVersion: this.calibration.version,
      replayReference: snapshot.snapshotId,
      provenance: {
        frameworkVersion: '1.0',
        engineVersion: '3.0.0',
        methodologyVersion: 'IES-009 v3.0',
        snapshotId: snapshot.snapshotId,
      },
    });

    return {
      state: 'COMPLETED',
      snapshotRef: snapshot.snapshotId,
      evidenceRef: evidence.evidenceId,
      metadata: {
        verdict,
        composite: score.composite,
        pillars: { ...score.pillars },
        engineVersion: '3.0.0',
        calibrationVersion: this.calibration.version,
        verificationStatus: registryVerificationStatusV3(this.identity.engineId),
        notApplicableFields: [...score.notApplicable],
      },
    };
  }

  onComplete(): void { /* no-op */ }
}

/**
 * Materials & Metals Sector Plugin v3.0.0 (IES-020, `G-3.Materials`) — host over the pinned
 * `MaterialsScoreEngineV3` + `materials-metals-calibration-3.0.0` pair. The scorer's own guard reads
 * the `subsegment` and `archetype` selectors and the `MM-002` NOT_APPLICABLE declaration
 * (`diversified` only) from the raw input. `MM-007` is not a v3 input (`PA-PH-A-19`,
 * `PA-W11-SCORE-08`). As on every v3 host the verdict is a pure read of the calibration bands, so the
 * v1/v2 decision overrides (leverage alert, governance, commodity shock, disruption) are not applied.
 * The host emits an evidence package (as the Industrials v3 host does) so the governed Screen
 * producer's GDS-09 authoritative-evidenceRef rule accepts a v3 Materials member; the app's
 * screener resolves `sector.materials` at v3.0.0 (owner instruction, 2026-12-24).
 */
export class MaterialsEngineV3 implements SectorPlugin {
  readonly identity: PluginIdentity = {
    engineId: 'sector.materials',
    sectorFamily: 'Materials & Metals',
    engineVersion: '3.0.0',
    secVersion: '1.0',
    semcVersion: '1.0',
  };
  readonly manifest: PluginManifest = {
    engineId: 'sector.materials',
    sectorFamily: 'Materials & Metals',
    engineVersion: '3.0.0',
    capabilities: ['metrics', 'scoring', 'calibration'],
    compatibility: { framework: '1.0', methodology: 'IES-020 v3.0' },
  };

  private readonly calibration = loadMaterialsCalibrationV3();
  private readonly scoreEngine = new MaterialsScoreEngineV3(this.calibration);
  private runtime!: RuntimeCoordinator;
  private evidencePipeline!: EvidencePipeline;

  onDiscover(): void { /* no-op */ }

  onRegister(_ctx: Container): boolean {
    return true;
  }

  onInitialize(ctx: Container): void {
    this.runtime = ctx.resolve<RuntimeCoordinator>('runtimeCoordinator');
    this.evidencePipeline = ctx.resolve<EvidencePipeline>('evidenceService');
  }

  execute(_ctx: Container, request: ExecutionRequest): ExecutionResult {
    const raw = request.inputs as Record<string, unknown>;
    const metrics = finiteMetrics(raw, ['MM-001', 'MM-002', 'MM-003', 'MM-004', 'MM-005', 'MM-006', 'MM-008']);
    const score = this.scoreEngine.score(raw);
    const verdict = verdictFromMinMaxBands(this.calibration.verdictMapping, score.composite);

    /* The scorer reports a pillar with no input as 0 and spells one 'capital-efficiency'. Publish it as
     * null under its pillar key, as the other v3 hosts do, so an absent read is not shown as a zero. */
    const omittedPillars = score.notApplicablePillars.map((name) =>
      name === 'capital-efficiency' ? 'capitalEfficiency' : name,
    );
    const pillars: Record<string, number | null> = { ...score.pillars };
    for (const name of omittedPillars) pillars[name] = null;
    /* A declared NOT_APPLICABLE `MM-002` is left off the scorer's list; an absent one is on it. */
    const mm002DeclaredNa = raw['MM-002'] === undefined && !score.notApplicableFields.includes('MM-002');

    const snapshotScores: Record<string, number> = { composite: score.composite };
    for (const [pillar, value] of Object.entries(pillars)) {
      if (typeof value === 'number') snapshotScores[pillar] = value;
    }
    const snapshot = this.runtime.recordSnapshot(
      this.identity.engineId,
      metrics,
      snapshotScores,
      verdict,
      request.requestId,
    );
    /* Evidence emission mirrors the Industrials v3 host: the governed Screen producer
     * requires an authoritative evidenceRef (GDS-09). Inline (no new evidence class);
     * only numeric pillars are supporting scores — an omitted pillar stays null. */
    const evidence = this.evidencePipeline.build({
      engineId: this.identity.engineId,
      recommendation: verdict,
      compositeScore: score.composite,
      confidence: 0.8,
      supportingScores: Object.entries(pillars)
        .filter((entry): entry is [string, number] => typeof entry[1] === 'number')
        .map(([id, value]) => ({ id, name: id, value })),
      calibrationVersion: this.calibration.version,
      replayReference: snapshot.snapshotId,
      provenance: {
        frameworkVersion: '1.0',
        engineVersion: '3.0.0',
        methodologyVersion: 'IES-020 v3.0',
        snapshotId: snapshot.snapshotId,
      },
    });

    return {
      state: 'COMPLETED',
      snapshotRef: snapshot.snapshotId,
      evidenceRef: evidence.evidenceId,
      metadata: {
        verdict,
        composite: score.composite,
        pillars,
        engineVersion: '3.0.0',
        calibrationVersion: this.calibration.version,
        verificationStatus: registryVerificationStatusV3(this.identity.engineId),
        notApplicableFields: [...score.notApplicableFields, ...(mm002DeclaredNa ? ['MM-002'] : [])].sort(),
        omittedPillars,
        ...(score.warnings.length > 0 ? { warnings: [...score.warnings] } : {}),
      },
    };
  }

  onComplete(): void { /* no-op */ }
}

/**
 * Automobile Sector Plugin v3.0.0 (IES-017, `G-3.Auto`) — host over the `AutoScoreEngineV3` +
 * `automobile-calibration-3.0.0` pair (`PA-W11-SCORE-09`). The scorer's own guard reads the `oem` /
 * `supplier` selector and the `AU-001` NOT_APPLICABLE declaration (`supplier` only) from the raw input,
 * and refuses any other missing field. `AU-007` is not a v3 input (`PA-PH-A-18`). As on every v3 host
 * the verdict is a pure read of the calibration bands, so the v1/v2 decision overrides (leverage alert,
 * governance, recall, supply shock) are not applied.
 */
export class AutoEngineV3 implements SectorPlugin {
  readonly identity: PluginIdentity = {
    engineId: 'sector.auto',
    sectorFamily: 'Automobile',
    engineVersion: '3.0.0',
    secVersion: '1.0',
    semcVersion: '1.0',
  };
  readonly manifest: PluginManifest = {
    engineId: 'sector.auto',
    sectorFamily: 'Automobile',
    engineVersion: '3.0.0',
    capabilities: ['metrics', 'scoring', 'calibration'],
    compatibility: { framework: '1.0', methodology: 'IES-017 v3.0' },
  };

  private readonly calibration = loadAutoCalibrationV3();
  private readonly scoreEngine = new AutoScoreEngineV3(this.calibration);
  private runtime!: RuntimeCoordinator;
  private evidencePipeline!: EvidencePipeline;

  onDiscover(): void { /* no-op */ }

  onRegister(_ctx: Container): boolean {
    return true;
  }

  onInitialize(ctx: Container): void {
    this.runtime = ctx.resolve<RuntimeCoordinator>('runtimeCoordinator');
    this.evidencePipeline = ctx.resolve<EvidencePipeline>('evidenceService');
  }

  execute(_ctx: Container, request: ExecutionRequest): ExecutionResult {
    const raw = request.inputs as Record<string, unknown>;
    const metrics = finiteMetrics(raw, AUTO_V3_FIELDS);
    const score = this.scoreEngine.score(raw);
    const verdict = verdictFromMinMaxBands(this.calibration.verdictMapping, score.composite);

    const snapshotScores: Record<string, number> = { composite: score.composite };
    for (const [pillar, value] of Object.entries(score.pillars)) {
      if (typeof value === 'number') snapshotScores[pillar] = value;
    }
    const snapshot = this.runtime.recordSnapshot(
      this.identity.engineId,
      metrics,
      snapshotScores,
      verdict,
      request.requestId,
    );

    /* Evidence emission mirrors the other v3 hosts (GDS-09): the governed Screen
     * producer requires an authoritative evidenceRef. Inline (no new evidence class);
     * only numeric pillars are supporting scores (auto pillars are the
     * quality/growth/risk/profitability/capitalEfficiency/valuation set; the OEM
     * reference subject only — the verification record covers carmakers). */
    const evidence = this.evidencePipeline.build({
      engineId: this.identity.engineId,
      recommendation: verdict,
      compositeScore: score.composite,
      confidence: 0.8,
      supportingScores: Object.entries(score.pillars)
        .filter((entry): entry is [string, number] => typeof entry[1] === 'number')
        .map(([id, value]) => ({ id, name: id, value })),
      calibrationVersion: this.calibration.version,
      replayReference: snapshot.snapshotId,
      provenance: {
        frameworkVersion: '1.0',
        engineVersion: '3.0.0',
        methodologyVersion: 'IES-017 v3.0',
        snapshotId: snapshot.snapshotId,
      },
    });

    return {
      state: 'COMPLETED',
      snapshotRef: snapshot.snapshotId,
      evidenceRef: evidence.evidenceId,
      metadata: {
        verdict,
        composite: score.composite,
        pillars: { ...score.pillars },
        engineVersion: '3.0.0',
        calibrationVersion: this.calibration.version,
        // The verification record covers carmakers only, so a supplier score is never reported as verified.
        verificationStatus: score.segment === 'supplier' ? 'PENDING_VERIFICATION' : registryVerificationStatusV3(this.identity.engineId),
        notApplicableFields: [...score.notApplicableFields],
        omittedPillars: [...score.omittedPillars],

      },
    };
  }

  onComplete(): void { /* no-op */ }
}

/**
 * Telecom Sector Plugin v3.0.0 (IES-016, local build 2026-12-23) — host over
 * the `TelecomScoreEngineV3` + `telecommunications-calibration-3.0.0` pair.
 * `TL-007` is not a v3 input; `quality = 100% TL-001`, `valuation = 100% TL-008`,
 * `TL-002` is banded in millions, and `TL-005` carries the v2.0.0 `51-A`
 * ladder verbatim. The verdict is a pure read of the calibration bands,
 * plus the one `51-A` decision rule carried from v2.0.0: `TL-005 >= 5.5`
 * caps the verdict at `'Watch'` (uniform `leverageAlert = 5.5`).
 */
export class TelecomEngineV3 implements SectorPlugin {
  readonly identity: PluginIdentity = {
    engineId: 'sector.telecom',
    sectorFamily: 'Telecommunications',
    engineVersion: '3.0.0',
    secVersion: '1.0',
    semcVersion: '1.0',
  };
  readonly manifest: PluginManifest = {
    engineId: 'sector.telecom',
    sectorFamily: 'Telecommunications',
    engineVersion: '3.0.0',
    capabilities: ['metrics', 'scoring', 'calibration'],
    compatibility: { framework: '1.0', methodology: 'IES-016 v3.0' },
  };

  private readonly calibration = loadTelecomCalibrationV3();
  private readonly scoreEngine = new TelecomScoreEngineV3(this.calibration);
  private runtime!: RuntimeCoordinator;
  private evidencePipeline!: EvidencePipeline;

  onDiscover(): void { /* no-op */ }

  onRegister(_ctx: Container): boolean {
    return true;
  }

  onInitialize(ctx: Container): void {
    this.runtime = ctx.resolve<RuntimeCoordinator>('runtimeCoordinator');
    this.evidencePipeline = ctx.resolve<EvidencePipeline>('evidenceService');
  }

  execute(_ctx: Container, request: ExecutionRequest): ExecutionResult {
    const raw = request.inputs as Record<string, unknown>;
    const guardNa = Array.isArray(raw.notApplicableFields) ? (raw.notApplicableFields as string[]) : undefined;
    const score = this.scoreEngine.score(raw, {
      ...(guardNa !== undefined ? { notApplicableFields: guardNa } : {}),
    });
    let verdict = verdictFromMinMaxBands(this.calibration.verdictMapping, score.composite);
    const overridesApplied: string[] = [];
    const tl005 = typeof raw['TL-005'] === 'number' ? (raw['TL-005'] as number) : undefined;
    if (tl005 !== undefined && tl005 >= this.leverageAlert(raw)) {
      // Cap only: a worse verdict (Watch / Avoid) is never raised by the alert.
      if (verdict === 'Strong Buy' || verdict === 'Buy' || verdict === 'Accumulate' || verdict === 'Hold') {
        verdict = 'Watch';
        overridesApplied.push('leverage-alert');
      }
    }

    const metrics = finiteMetrics(raw, ['TL-001', 'TL-002', 'TL-003', 'TL-004', 'TL-005', 'TL-006', 'TL-008']);
    const snapshotScores: Record<string, number> = { composite: score.composite };
    for (const [pillar, value] of Object.entries(score.pillars)) {
      if (typeof value === 'number') snapshotScores[pillar] = value;
    }
    const snapshot = this.runtime.recordSnapshot(
      this.identity.engineId,
      metrics,
      snapshotScores,
      verdict,
      request.requestId,
    );

    /* Evidence emission mirrors the Materials/Industrials/Energy/Utilities v3 hosts:
     * the governed Screen producer requires an authoritative evidenceRef (GDS-09).
     * Inline (no new evidence class); only numeric pillars are supporting scores. */
    const evidence = this.evidencePipeline.build({
      engineId: this.identity.engineId,
      recommendation: verdict,
      compositeScore: score.composite,
      confidence: 0.8,
      supportingScores: Object.entries(score.pillars)
        .filter((entry): entry is [string, number] => typeof entry[1] === 'number')
        .map(([id, value]) => ({ id, name: id, value })),
      calibrationVersion: this.calibration.version,
      replayReference: snapshot.snapshotId,
      provenance: {
        frameworkVersion: '1.0',
        engineVersion: '3.0.0',
        methodologyVersion: 'IES-016 v3.0',
        snapshotId: snapshot.snapshotId,
      },
    });

    return {
      state: 'COMPLETED',
      snapshotRef: snapshot.snapshotId,
      evidenceRef: evidence.evidenceId,
      metadata: {
        verdict,
        composite: score.composite,
        pillars: { ...score.pillars },
        engineVersion: '3.0.0',
        calibrationVersion: this.calibration.version,
        verificationStatus: registryVerificationStatusV3(this.identity.engineId),
        notApplicableFields: [...score.notApplicableFields],
        omittedPillars: [...score.omittedPillars],
        overridesApplied,
      },
    };
  }

  /** Uniform `leverageAlert = 5.5` in every segment (51-A, carried from v2.0.0). */
  private leverageAlert(raw: Record<string, unknown>): number {
    const segment = typeof raw.segment === 'string' ? raw.segment : undefined;
    const alert = segment ? this.calibration.segments[segment]?.leverageAlert : undefined;
    if (alert !== undefined) return alert;
    return Object.values(this.calibration.segments)[0]?.leverageAlert ?? 5.5;
  }

  onComplete(): void { /* no-op */ }
}

/* ------------------------------------------------------------------ */
/*  Wave 4 Order 9 (2026-12-23, Rev 2 D1 flip) — Industrials IES-014   */
/*  v3.0.0 plugin. Thin host over the pinned `IndustrialsScoreEngineV3` */
/*  + `industrials-calibration-3.0.0` pair (generation clone of v2.0.0, */
/*  PA-B4-NA-04 methodology identical). Unlike most v3 peers it does    */
/*  NOT take a pure-band verdict: it reuses `IndustrialsDecision`       */
/*  exactly as the v2.0.0 host does, so the leverage-breach and flag    */
/*  caps (governance / defense-program / epc-overrun /                 */
/*  order-cancellation / margin-compression) apply identically and are  */
/*  echoed as `overridesApplied`. Capabilities stay metrics/scoring/    */
/*  calibration (the registry entry's), as on every v3 host. The       */
/*  scorer reads its backlog-NOT_APPLICABLE / governance-waiver         */
/*  declarations from the input record (waivedFields merged top-level   */
/*  by the '3.0' dispatch for this engine only); no `__naGuard` exists  */
/*  on this generation. Registry posture is read, never asserted here.  */
/* ------------------------------------------------------------------ */

export class IndustrialsEngineV3 implements SectorPlugin {
  readonly identity: PluginIdentity = {
    engineId: 'sector.industrials',
    sectorFamily: 'Industrials',
    engineVersion: '3.0.0',
    secVersion: '1.0',
    semcVersion: '1.0',
  };
  readonly manifest: PluginManifest = {
    engineId: 'sector.industrials',
    sectorFamily: 'Industrials',
    engineVersion: '3.0.0',
    capabilities: ['metrics', 'scoring', 'calibration'],
    compatibility: { framework: '1.0', methodology: 'IES-014 v3.0' },
  };

  private readonly calibration = loadIndustrialsCalibrationV3();
  private readonly scoreEngine = new IndustrialsScoreEngineV3(this.calibration);
  private readonly decision = new IndustrialsDecision(this.calibration);
  private evidence!: IndustrialsEvidenceV3;
  private runtime!: RuntimeCoordinator;

  onDiscover(): void { /* no-op */ }

  onRegister(_ctx: Container): boolean {
    return true;
  }

  onInitialize(ctx: Container): void {
    this.runtime = ctx.resolve<RuntimeCoordinator>('runtimeCoordinator');
    // Evidence emission mirrors the v2.0.0 host (Phase 2V C5): the governed Screen
    // producer requires an authoritative evidenceRef (GDS-09), which peer v3 hosts
    // do not emit but the Industrials v1/v2 hosts always have.
    this.evidence = new IndustrialsEvidenceV3(ctx.resolve<EvidencePipeline>('evidenceService'));
  }

  execute(_ctx: Container, request: ExecutionRequest): ExecutionResult {
    const raw = request.inputs as Record<string, unknown>;
    const input = raw as unknown as IndustrialsInputV3;
    const score = this.scoreEngine.score(input);
    // Subsegment resolution mirrors the v2.0.0 host (minus the `__naGuard`
    // channel, which does not exist on this generation).
    const subsegment = String(raw.subsegment ?? raw.subSegment ?? raw.segment)
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '');

    const decision = this.decision.decide({
      composite: score.composite,
      subsegment,
      debtEbitda: input.debtEbitda,
      governance: Boolean(raw.governance),
      orderCancellation: Boolean(raw.orderCancellation),
      epcCostOverrun: Boolean(raw.epcCostOverrun),
      defenseProgramFail: Boolean(raw.defenseProgramFail),
      marginCompression: Boolean(raw.marginCompression),
    });

    const cleanMetrics: Record<string, number> = {};
    for (const key of [
      'ebitdaMargin',
      'revenueGrowth',
      'debtEbitda',
      'evEbitda',
      'roce',
      'backlog',
      'bookToBill',
      'aftermarketShare',
      'fcfYield',
      'orderGrowth',
      'operatingMargin',
      'projectRiskExposure',
    ] as const) {
      const val = raw[key];
      if (typeof val === 'number' && Number.isFinite(val)) {
        cleanMetrics[key] = val;
      }
    }

    const snapshot = this.runtime.recordSnapshot(
      this.identity.engineId,
      cleanMetrics,
      { ...score.pillars },
      decision.verdict,
    );
    const evidence = this.evidence.build({
      subsegment,
      decision,
      score,
      calibrationVersion: this.calibration.version,
      snapshotId: snapshot.snapshotId,
    });

    return {
      state: 'COMPLETED',
      snapshotRef: snapshot.snapshotId,
      evidenceRef: evidence.evidenceId,
      metadata: {
        verdict: decision.verdict,
        composite: score.composite,
        pillars: { ...score.pillars },
        engineVersion: '3.0.0',
        calibrationVersion: this.calibration.version,
        verificationStatus: registryVerificationStatusV3(this.identity.engineId),
        notApplicableFields: [...score.notApplicableFields],
        waivedFields: [...score.waivedFields],
        omittedPillars: [...score.omittedPillars],
        overridesApplied: decision.overridesApplied,
      },
    };
  }

  onComplete(): void { /* no-op */ }
}

/**
 * Technology Sector Plugin v3.0.0 (IES-015, IT services only) — host over `TechnologyScoreEngineV3` and
 * `technology-calibration-3.0.0`. The scorer reads the subsegment and the NOT_APPLICABLE declaration from the
 * raw input, refuses any missing field, and applies the leverage cap itself.
 */
export class TechnologyEngineV3 implements SectorPlugin {
  readonly identity: PluginIdentity = {
    engineId: 'sector.technology',
    sectorFamily: 'Technology',
    engineVersion: '3.0.0',
    secVersion: '1.0',
    semcVersion: '1.0',
  };
  readonly manifest: PluginManifest = {
    engineId: 'sector.technology',
    sectorFamily: 'Technology',
    engineVersion: '3.0.0',
    capabilities: ['metrics', 'scoring', 'calibration'],
    compatibility: { framework: '1.0', methodology: 'IES-015 v3.0' },
  };

  private readonly calibration = loadTechnologyCalibrationV3();
  private readonly scoreEngine = new TechnologyScoreEngineV3(this.calibration);
  private runtime!: RuntimeCoordinator;
  private evidencePipeline!: EvidencePipeline;

  onDiscover(): void { /* no-op */ }

  onRegister(_ctx: Container): boolean {
    return true;
  }

  onInitialize(ctx: Container): void {
    this.runtime = ctx.resolve<RuntimeCoordinator>('runtimeCoordinator');
    this.evidencePipeline = ctx.resolve<EvidencePipeline>('evidenceService');
  }

  execute(_ctx: Container, request: ExecutionRequest): ExecutionResult {
    const raw = request.inputs as Record<string, unknown>;
    const score = this.scoreEngine.score(raw);
    const snapshot = this.runtime.recordSnapshot(
      this.identity.engineId,
      finiteMetrics(raw, Object.values(TECHNOLOGY_V3_FIELDS)),
      { composite: score.composite, ...score.pillars },
      score.verdict,
      request.requestId,
    );

    /* Evidence emission mirrors the Materials/Industrials/Auto v3 hosts: the governed
     * Screen producer requires an authoritative evidenceRef (GDS-09). Inline (no new
     * evidence class); only numeric pillars are supporting scores. */
    const evidence = this.evidencePipeline.build({
      engineId: this.identity.engineId,
      recommendation: score.verdict,
      compositeScore: score.composite,
      confidence: 0.8,
      supportingScores: Object.entries(score.pillars)
        .filter((entry): entry is [string, number] => typeof entry[1] === 'number')
        .map(([id, value]) => ({ id, name: id, value })),
      calibrationVersion: this.calibration.version,
      replayReference: snapshot.snapshotId,
      provenance: {
        frameworkVersion: '1.0',
        engineVersion: '3.0.0',
        methodologyVersion: 'IES-015 v3.0',
        snapshotId: snapshot.snapshotId,
      },
    });

    return {
      state: 'COMPLETED',
      snapshotRef: snapshot.snapshotId,
      evidenceRef: evidence.evidenceId,
      metadata: {
        verdict: score.verdict,
        composite: score.composite,
        pillars: { ...score.pillars },
        engineVersion: '3.0.0',
        calibrationVersion: this.calibration.version,
        verificationStatus: registryVerificationStatusV3(this.identity.engineId),
        notApplicableFields: [...score.notApplicableFields],
        omittedPillars: [...score.omittedPillars],
        overridesApplied: [...score.overridesApplied],
      },
    };
  }

  onComplete(): void { /* no-op */ }
}

const ENGINE_FACTORY_V3: Record<string, EngineFactory> = {
  'sector.banking': () => new BankingEngineV3OwnerLocked(),
  'sector.hospitality': () => new HospitalityEngineV3(),
  'sector.consumer': () => new ConsumerEngineV3(),
  'sector.healthcare': () => new HealthcareEngineV3(),
  'sector.insurance': () => new InsuranceEngineV3(),
  'sector.utilities': () => new UtilitiesEngineV3(),
  'sector.capital-markets': () => new CapitalMarketsEngineV3(),
  'sector.energy': () => new EnergyEngineV3(),
  'sector.materials': () => new MaterialsEngineV3(),
  'sector.auto': () => new AutoEngineV3(),
  'sector.telecom': () => new TelecomEngineV3(),
  'sector.industrials': () => new IndustrialsEngineV3(),
  'sector.technology': () => new TechnologyEngineV3(),
};

export function makeRegisteredEngineV3(engineId: string): SectorPlugin {
  if (!isRegisteredEngineV3(engineId)) {
    throw new Error(`uncertified-capability: ${engineId} is not registered in CERTIFIED_ENGINES_V3`);
  }
  const make = ENGINE_FACTORY_V3[engineId];
  if (!make) throw new Error(`factory-missing: ${engineId}`);
  return make();
}

/* ------------------------------------------------------------------ */
/*  Typed API request/response — versioned, minimal, governed           */
/* ------------------------------------------------------------------ */

export interface EngineApiRequest {
  readonly apiVersion: string; // '1.0' | '2.0' | '3.0'
  readonly engineId: string;
  readonly requestId: string;
  readonly inputs: Record<string, unknown>;
  readonly subSegment?: string;
  readonly archetype?: string;
  readonly notApplicableFields?: readonly string[];
  /** Fields declared WAIVED_BOUNDED under the governance waiver registry (qualification-layer decision). */
  readonly waivedFields?: readonly string[];
}

/** Explicit local shadow contract; never used as a live V3 or fallback response. */
export interface BankingV3ShadowRequest {
  readonly executionScope: 'LOCAL_SHADOW_ONLY';
  readonly requestId: string;
  readonly input: BankingV3Input;
}
export interface BankingV3ShadowResponse {
  readonly mode: 'SHADOW_ONLY';
  readonly engineId: 'sector.banking';
  readonly requestId: string;
  readonly baselineV1: EngineApiResponse;
  readonly shadowV3: {
    readonly engineVersion: 'RESEARCH_V02_PROVISIONAL';
    readonly certificationStatus: 'PROVISIONAL_WAIVED';
    readonly outputTag: 'BANKING_V3_SHADOW_NON_BASELINE';
    readonly historyPolicy: 'EXCLUDE_FROM_BASELINE_AND_DELTAS';
    readonly persistence: 'EPHEMERAL_NOT_PERSISTED';
    readonly liveRoutingEligible: false;
    readonly engine_version: 'RESEARCH_V02_PROVISIONAL';
    readonly certification_status: 'PROVISIONAL_WAIVED';
    readonly routing_eligibility: 'SHADOW_ONLY';
    readonly provenance_and_waivers: {
      readonly waiver: 'AU_Q3_COVERAGE_WAIVER' | null;
      readonly notes: readonly string[];
      readonly masked_cells: {readonly count:number; readonly refs:readonly {readonly issuer:string;readonly quarter:string;readonly field:string;readonly reason:string}[]};
      readonly source_captures: readonly {readonly source_ref:string;readonly retrieved_later:boolean|null;readonly capture_precision:string;readonly capture_timestamp:string|null;readonly capture_date:string|null}[];
    };
    readonly maskedCellRefs: readonly {readonly issuer: string; readonly quarter: string; readonly field: string; readonly reason: string}[];
    readonly result: BankingV3Result;
  };
}

export interface EngineApiMixedRequest {
  readonly engineId: string;
  readonly requestId: string;
  readonly inputs: Record<string, unknown>;
  readonly subSegment?: string;
  readonly archetype?: string;
  readonly notApplicableFields?: readonly string[];
  /** Fields declared WAIVED_BOUNDED under the governance waiver registry (qualification-layer decision). */
  readonly waivedFields?: readonly string[];
  readonly engineVersionMode?: MixedVersionMode;
  readonly executionScope?: 'TEST_HARNESS_VERIFICATION' | 'LIVE_QUALIFICATION';
}

export interface EngineApiResponse {
  readonly apiVersion: string;
  readonly engineId: string;
  readonly requestId: string;
  readonly ies: string;
  readonly engineVersion: string;
  readonly state: 'COMPLETED' | 'DENIED' | 'FAILED';
  readonly verdict?: string;
  readonly composite?: number;
  readonly snapshotRef?: string;
  readonly evidenceRef?: string;
  readonly evidenceId?: string;
  readonly pillars?: Readonly<Record<string, number | null>>;
  readonly notApplicableFields?: readonly string[];
  /** Fields scored under a declared governance waiver (WAIVED_BOUNDED); echoed from engine metadata. */
  readonly waivedFields?: readonly string[];
  readonly omittedPillars?: readonly string[];
  readonly warnings?: readonly string[];
  readonly verificationStatus?: EngineV2VerificationStatus | 'CERTIFIED';
  readonly provenance: {
    readonly engineId: string;
    readonly ies: string;
    readonly engineVersion: string;
    readonly secVersion: string;
    readonly semcVersion: string;
    readonly calibrationProfile: string;
    readonly calibrationVersion: string;
    readonly verificationStatus?: EngineV2VerificationStatus | 'CERTIFIED';
    readonly bankingV3?: Readonly<Record<string, unknown>>;
    readonly snapshotId?: string;
    readonly evidenceId?: string;
    readonly deterministic: true;
    readonly runtimeConfig: {
      readonly clock: 'fixed';
      readonly idProvider: 'deterministic';
      readonly schemaVersion: 'snapshot-1.0';
      readonly transportVersion: 'v1';
    };
  };
  readonly reason?: string;
}

export interface EngineApiListResponse {
  readonly apiVersion: string;
  readonly engines: ReadonlyArray<{
    readonly engineId: string;
    readonly ies: string;
    readonly iesTitle: string;
    readonly sectorFamily: string;
    readonly engineVersion: string;
    readonly secVersion: string;
    readonly semcVersion: string;
    readonly calibrationProfile: string;
    readonly calibrationVersion: string;
    readonly capabilities: readonly string[];
    readonly verificationStatus?: EngineV2VerificationStatus;
  }>;
  readonly provenance: {
    readonly certifiedCount: number;
    readonly source: string;
    readonly freshness: 'FROZEN' | 'PENDING_VERIFICATION';
    readonly runtimeConfig: { clock: 'fixed'; idProvider: 'deterministic' };
  };
}

/* ------------------------------------------------------------------ */
/*  Local Classification Normalizer & PA-B4-NA-GUARD (Zero Imports)    */
/* ------------------------------------------------------------------ */

function normaliseClassification(raw: string | null): string | null {
  if (raw === null) return null;
  const normalised = raw
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return normalised === '' ? null : normalised;
}

interface NaGuardRuleSpec {
  readonly selectorName: 'subSegment' | 'segment' | 'subsegment';
  readonly allowedNaFields: ReadonlySet<string>;
  /** Fields waivable under a declared governance waiver on this engine. Absent = nothing waivable. */
  readonly allowedWaivedFields?: ReadonlySet<string>;
  readonly pairedAllOrNone?: ReadonlySet<string>;
  readonly fieldRules: Readonly<Record<string, { readonly applicable: ReadonlySet<string>; readonly naAllowed: ReadonlySet<string> }>>;
  readonly validSubsectors?: ReadonlySet<string>;
  readonly validArchetypes?: ReadonlySet<string>;
  readonly autoRequireAllSubsectors?: boolean;
}

const PA_B4_NA_GUARD_RULES: Readonly<Record<string, NaGuardRuleSpec>> = {
  'sector.telecom': {
    selectorName: 'segment',
    allowedNaFields: new Set(),
    fieldRules: {},
  },
  'sector.auto': {
    selectorName: 'subSegment',
    allowedNaFields: new Set(['AU-001']),
    validSubsectors: new Set(['oem', 'supplier', 'auto-component', 'auto-components', 'components', 'tier-1', 'tier-2']),
    fieldRules: {
      'AU-001': {
        applicable: new Set(['oem']),
        naAllowed: new Set(['supplier', 'auto-component', 'auto-components', 'components', 'tier-1', 'tier-2']),
      },
    },
  },
  'sector.capital-markets': {
    selectorName: 'subSegment',
    allowedNaFields: new Set(['CM-002']),
    validSubsectors: new Set([
      'asset-management', 'amc', 'asset-manager', 'mutual-fund',
      'brokerage', 'broking', 'investment-banking', 'infrastructure',
      'exchange', 'depository', 'distribution-wealth', 'wealth-management', 'wealth',
    ]),
    fieldRules: {
      'CM-002': {
        applicable: new Set(['asset-management', 'amc', 'asset-manager', 'mutual-fund']),
        naAllowed: new Set([
          'brokerage', 'broking', 'investment-banking', 'infrastructure',
          'exchange', 'depository', 'distribution-wealth', 'wealth-management', 'wealth',
        ]),
      },
    },
  },
  'sector.energy': {
    selectorName: 'segment',
    allowedNaFields: new Set(['liftingCost']),
    validSubsectors: new Set(['upstream', 'integrated', 'midstream', 'downstream', 'renewables', 'utility']),
    autoRequireAllSubsectors: true,
    fieldRules: {
      liftingCost: {
        applicable: new Set(['upstream']),
        naAllowed: new Set(['integrated', 'midstream', 'downstream', 'renewables', 'utility']),
      },
    },
  },
  'sector.industrials': {
    selectorName: 'subsegment',
    // Strictly ['backlog'] only — aftermarketShare excluded in v2.0.0 per Part C §B.4.3.
    allowedNaFields: new Set(['backlog']),
    // Governance waiver channel (separate instrument from NOT_APPLICABLE): aftermarketShare may be
    // declared WAIVED_BOUNDED — value must be absent; the scorer renormalises intra-quality only.
    allowedWaivedFields: new Set(['aftermarketShare']),
    validSubsectors: new Set([
      'capital-goods', 'aero-defense', 'transportation', 'eandc', 'electrical-equipment', 'diversified',
    ]),
    validArchetypes: new Set(['oem', 'aftermarket', 'epc', 'distributor', 'diversified']),
    autoRequireAllSubsectors: true,
    fieldRules: {
      backlog: {
        applicable: new Set(['capital-goods', 'aero-defense', 'eandc', 'electrical-equipment', 'diversified']),
        naAllowed: new Set(['transportation']),
      },
    },
  },
  'sector.insurance': {
    selectorName: 'subSegment',
    allowedNaFields: new Set(['IM-003', 'IM-004']),
    pairedAllOrNone: new Set(['IM-003', 'IM-004']),
    validSubsectors: new Set([
      'life', 'life-insurance', 'life-insurer',
      'general', 'general-insurance', 'property-casualty', 'p-c', 'pc',
      'health', 'health-insurance', 'reinsurance', 'reinsurer', 'multi-line', 'composite-non-life',
    ]),
    fieldRules: {
      'IM-003': {
        applicable: new Set(['life', 'life-insurance', 'life-insurer']),
        naAllowed: new Set([
          'general', 'general-insurance', 'property-casualty', 'p-c', 'pc',
          'health', 'health-insurance', 'reinsurance', 'reinsurer', 'multi-line', 'composite-non-life',
        ]),
      },
      'IM-004': {
        applicable: new Set(['life', 'life-insurance', 'life-insurer']),
        naAllowed: new Set([
          'general', 'general-insurance', 'property-casualty', 'p-c', 'pc',
          'health', 'health-insurance', 'reinsurance', 'reinsurer', 'multi-line', 'composite-non-life',
        ]),
      },
    },
  },
  'sector.utilities': {
    selectorName: 'segment',
    allowedNaFields: new Set(['rateBaseGrowth', 'saidi']),
    validSubsectors: new Set(['regulated-electric', 'gas-distribution', 'water-utilities', 'ipp-merchant', 'multi-utility']),
    autoRequireAllSubsectors: true,
    fieldRules: {
      rateBaseGrowth: {
        applicable: new Set(['regulated-electric', 'gas-distribution', 'water-utilities', 'multi-utility']),
        naAllowed: new Set(['ipp-merchant']),
      },
      saidi: {
        applicable: new Set(['regulated-electric']),
        naAllowed: new Set(['gas-distribution', 'water-utilities', 'ipp-merchant', 'multi-utility']),
      },
    },
  },
  'sector.materials': {
    selectorName: 'subsegment',
    allowedNaFields: new Set(['MM-002']),
    validSubsectors: new Set(['steel', 'cement', 'aluminium', 'diversified']),
    validArchetypes: new Set(['integrated', 'producer', 'processor', 'hybrid']),
    autoRequireAllSubsectors: true,
    fieldRules: {
      'MM-002': {
        applicable: new Set(['steel', 'cement', 'aluminium']),
        naAllowed: new Set(['diversified']),
      },
    },
  },
};

export interface ValidatedNaGuard {
  readonly schemaVersion: 'b4-na-guard/2.0.0';
  readonly subSegment: string | null;
  readonly archetype: string | null;
  readonly notApplicableFields: readonly string[];
  /**
   * Declared governance waivers validated alongside the NA guard. Carried on this return value for the
   * dispatch injection (as the direct `waivedFields` input key); the `__naGuard` envelope is unchanged
   * in schema — the scorer reads waivers from the direct channel only.
   */
  readonly waivedFields: readonly string[];
}

export class ApiValidationError extends Error {
  readonly status: 400 | 404 | 422;
  constructor(status: 400 | 404 | 422, msg: string) {
    super(msg);
    this.name = 'ApiValidationError';
    this.status = status;
  }
}

function validateAndBuildV2Guard(req: EngineApiRequest): ValidatedNaGuard {
  const inputs = req.inputs;
  for (const key of Object.keys(inputs)) {
    if (key === '__naGuard' || key.startsWith('__engine_')) {
      throw new ApiValidationError(400, `reserved-guard-key: caller-supplied ${key} is prohibited`);
    }
  }

  const spec = PA_B4_NA_GUARD_RULES[req.engineId];
  if (!spec) {
    throw new ApiValidationError(422, `unsupported-api-version: 2.0 (${req.engineId})`);
  }

  // Rule-specific subsector alias group (never cross-checked against archetype).
  const subCandidates: string[] = [];
  for (const val of [req.subSegment, inputs.subSegment, inputs.subsegment, inputs.segment]) {
    if (val !== undefined && val !== null) {
      if (typeof val !== 'string') {
        throw new ApiValidationError(400, `invalid ${spec.selectorName} type: must be string`);
      }
      const norm = normaliseClassification(val);
      if (norm === null) {
        throw new ApiValidationError(400, `empty ${spec.selectorName} selector`);
      }
      subCandidates.push(norm);
    } else if (val === null) {
      throw new ApiValidationError(400, `invalid ${spec.selectorName} value: null`);
    }
  }
  const distinctSubs = [...new Set(subCandidates)];
  if (distinctSubs.length > 1) {
    throw new ApiValidationError(422, `classification-contradiction: ${spec.selectorName} aliases disagree (${distinctSubs.join(' vs ')})`);
  }
  const resolvedSub = distinctSubs[0] ?? null;

  // Independent archetype alias group (never confused with subSegment / subsegment).
  const archCandidates: string[] = [];
  for (const val of [req.archetype, inputs.archetype]) {
    if (val !== undefined && val !== null) {
      if (typeof val !== 'string') {
        throw new ApiValidationError(400, 'invalid archetype type: must be string');
      }
      const norm = normaliseClassification(val);
      if (norm === null) {
        throw new ApiValidationError(400, 'empty archetype selector');
      }
      archCandidates.push(norm);
    } else if (val === null) {
      throw new ApiValidationError(400, 'invalid archetype value: null');
    }
  }
  const distinctArchs = [...new Set(archCandidates)];
  if (distinctArchs.length > 1) {
    throw new ApiValidationError(422, `classification-contradiction: archetype aliases disagree (${distinctArchs.join(' vs ')})`);
  }
  const resolvedArch = distinctArchs[0] ?? null;

  if (spec.validSubsectors && resolvedSub !== null && !spec.validSubsectors.has(resolvedSub)) {
    throw new ApiValidationError(422, `unresolved ${req.engineId} ${spec.selectorName}: ${resolvedSub}`);
  }
  if (spec.validArchetypes && resolvedArch !== null && !spec.validArchetypes.has(resolvedArch)) {
    throw new ApiValidationError(422, `unresolved ${req.engineId} archetype: ${resolvedArch}`);
  }
  if (spec.autoRequireAllSubsectors && resolvedSub === null) {
    throw new ApiValidationError(422, `selector-missing: ${spec.selectorName} is required on ${req.engineId}`);
  }

  // Merge / validate notApplicableFields between top-level and inputs if both provided.
  const normalizeList = (rawList: unknown, label: string): string[] => {
    if (!Array.isArray(rawList)) {
      throw new ApiValidationError(400, `${label} must be an array`);
    }
    const seen = new Set<string>();
    const out: string[] = [];
    for (const item of rawList) {
      if (typeof item !== 'string' || item.trim() === '') {
        throw new ApiValidationError(400, `invalid ${label} entry`);
      }
      if (seen.has(item)) {
        throw new ApiValidationError(400, `duplicate ${label} entry: ${item}`);
      }
      seen.add(item);
      out.push(item);
    }
    return out;
  };

  let topNa: string[] | undefined;
  let bodyNa: string[] | undefined;
  if (req.notApplicableFields !== undefined) topNa = normalizeList(req.notApplicableFields, 'notApplicableFields');
  if (inputs.notApplicableFields !== undefined) bodyNa = normalizeList(inputs.notApplicableFields, 'inputs.notApplicableFields');
  if (topNa !== undefined && bodyNa !== undefined) {
    const a = [...topNa].sort();
    const b = [...bodyNa].sort();
    if (a.length !== b.length || a.some((x, idx) => x !== b[idx])) {
      throw new ApiValidationError(422, 'na-guard-contradiction: request notApplicableFields disagrees with inputs.notApplicableFields');
    }
  }
  const effectiveNa = [...new Set(topNa ?? bodyNa ?? [])].sort();

  for (const field of effectiveNa) {
    if (!spec.allowedNaFields.has(field)) {
      throw new ApiValidationError(422, `unauthorized-na-field: ${field} is not authorized in PA-B4-NA-GUARD on ${req.engineId}`);
    }
    if (Object.prototype.hasOwnProperty.call(inputs, field) && inputs[field] !== undefined) {
      throw new ApiValidationError(422, `na-field-value-contradiction: ${field} declared NOT_APPLICABLE but value was supplied`);
    }
    const rule = spec.fieldRules[field];
    if (!rule) {
      throw new ApiValidationError(422, `unauthorized-na-field: no rule for ${field}`);
    }
    if (resolvedSub === null) {
      throw new ApiValidationError(422, `selector-missing: ${spec.selectorName} required when declaring ${field} NOT_APPLICABLE`);
    }
    if (!rule.naAllowed.has(resolvedSub)) {
      throw new ApiValidationError(
        422,
        `na-field-not-permitted-for-subsector: ${field} is not NOT_APPLICABLE for ${spec.selectorName}=${resolvedSub}`,
      );
    }
  }

  if (spec.pairedAllOrNone && effectiveNa.length > 0) {
    const missingPair = [...spec.pairedAllOrNone].filter((f) => !effectiveNa.includes(f));
    if (missingPair.length > 0) {
      throw new ApiValidationError(
        422,
        `paired-na-fields-required: ${[...spec.pairedAllOrNone].join(' & ')} must BOTH be declared NOT_APPLICABLE together`,
      );
    }
  }

  // Governance waiver channel: same merge/agreement discipline as notApplicableFields, its own closed
  // allowlist, and a value-contradiction guard. The waiver *decision* (issuer/period scope) is taken at
  // the qualification layer under the registry; this guard enforces only the declared shape.
  let topWaived: string[] | undefined;
  let bodyWaived: string[] | undefined;
  if (req.waivedFields !== undefined) topWaived = normalizeList(req.waivedFields, 'waivedFields');
  if (inputs.waivedFields !== undefined) bodyWaived = normalizeList(inputs.waivedFields, 'inputs.waivedFields');
  if (topWaived !== undefined && bodyWaived !== undefined) {
    const a = [...topWaived].sort();
    const b = [...bodyWaived].sort();
    if (a.length !== b.length || a.some((x, idx) => x !== b[idx])) {
      throw new ApiValidationError(422, 'waived-guard-contradiction: request waivedFields disagrees with inputs.waivedFields');
    }
  }
  const effectiveWaived = [...new Set(topWaived ?? bodyWaived ?? [])].sort();
  const allowedWaived = spec.allowedWaivedFields ?? new Set<string>();
  for (const field of effectiveWaived) {
    if (!allowedWaived.has(field)) {
      throw new ApiValidationError(422, `unauthorized-waived-field: ${field} is not waivable on ${req.engineId}`);
    }
    if (Object.prototype.hasOwnProperty.call(inputs, field) && inputs[field] !== undefined) {
      throw new ApiValidationError(422, `waived-field-value-contradiction: ${field} declared WAIVED_BOUNDED but value was supplied`);
    }
    if (effectiveNa.includes(field)) {
      throw new ApiValidationError(422, `waived-field-also-not-applicable: ${field} cannot be both WAIVED_BOUNDED and NOT_APPLICABLE`);
    }
  }

  return {
    schemaVersion: 'b4-na-guard/2.0.0',
    subSegment: resolvedSub,
    archetype: resolvedArch,
    notApplicableFields: effectiveNa,
    waivedFields: effectiveWaived,
  };
}

function validateRequest(req: EngineApiRequest): { apiVersion: '1.0' | '2.0' | '3.0'; unknownEngine: boolean } {
  if (!req || typeof req !== 'object') throw new ApiValidationError(400, 'invalid request body');
  if (req.apiVersion !== '1.0' && req.apiVersion !== '2.0' && req.apiVersion !== '3.0') {
    throw new ApiValidationError(422, `unsupported-api-version: ${req.apiVersion}`);
  }
  if (!req.engineId || typeof req.engineId !== 'string') {
    throw new ApiValidationError(400, 'missing engineId');
  }
  if (!req.requestId || typeof req.requestId !== 'string') {
    throw new ApiValidationError(400, 'missing requestId');
  }
  if (!req.inputs || typeof req.inputs !== 'object') {
    throw new ApiValidationError(400, 'missing inputs');
  }

  // Taxonomy guard — prevent IT/Chemicals/Realty separate-engine creation.
  try {
    assertNotTaxonomyResolved(req.engineId);
  } catch (e) {
    throw new ApiValidationError(422, String((e as Error).message));
  }
  if (!req.engineId.startsWith('sector.')) {
    throw new ApiValidationError(400, `engineId must be a certified engineId (got ${req.engineId})`);
  }

  if (req.apiVersion === '1.0') {
    if (
      req.notApplicableFields !== undefined ||
      req.waivedFields !== undefined ||
      req.subSegment !== undefined ||
      req.archetype !== undefined ||
      Object.prototype.hasOwnProperty.call(req.inputs, 'notApplicableFields') ||
      Object.prototype.hasOwnProperty.call(req.inputs, 'waivedFields') ||
      Object.prototype.hasOwnProperty.call(req.inputs, 'subSegment') ||
      Object.prototype.hasOwnProperty.call(req.inputs, '__naGuard')
    ) {
      throw new ApiValidationError(422, 'unsupported-v2-guard-on-v1: v2.0.0 NA/selector guard properties are rejected on apiVersion 1.0');
    }
    return { apiVersion: '1.0', unknownEngine: !isCertifiedEngine(req.engineId) };
  }

  // apiVersion === '2.0' (Choice 1a: 422 on 1.0-only certified engines; DENIED on truly unknown engines).
  if (req.apiVersion === '2.0') {
    if (!isRegisteredEngineV2(req.engineId)) {
      if (isCertifiedEngine(req.engineId)) {
        throw new ApiValidationError(422, `unsupported-api-version: 2.0`);
      }
      return { apiVersion: '2.0', unknownEngine: true };
    }
    return { apiVersion: '2.0', unknownEngine: false };
  }

  // apiVersion === '3.0' (W-R5: same Choice 1a semantics as '2.0' — 422 on engines certified
  // in another generation, DENIED on truly unknown engines; registered v3 engines proceed to
  // dispatch, which instantiates strictly from ENGINE_FACTORY_V3 with zero fallback).
  if (!isRegisteredEngineV3(req.engineId)) {
    if (isCertifiedEngine(req.engineId)) {
      throw new ApiValidationError(422, `unsupported-api-version: 3.0`);
    }
    return { apiVersion: '3.0', unknownEngine: true };
  }

  return { apiVersion: '3.0', unknownEngine: false };
}

/* ------------------------------------------------------------------ */
/*  EngineApiAdapter — E2E-025 + Batch 4 v2.0.0 Integration Adapter   */
/* ------------------------------------------------------------------ */

export class EngineApiAdapter {
  private readonly transport: Transport;
  private readonly FIXED_NOW = '2026-08-09T00:00:00.000Z';

  constructor() {
    const clock = createClock('fixed', this.FIXED_NOW);
    this.transport = new Transport(clock, 'v1', 'transport-1.0');
  }

  /** GET /api/engines — default '1.0' returns frozen 13×v1.0.0; '2.0' returns 8×Batch 4 v2.0.0. */
  listEngines(apiVersion: '1.0' | '2.0' | '3.0' = '1.0'): EngineApiListResponse {
    if (apiVersion === '2.0') {
      const allCertified = CERTIFIED_ENGINES_V2.every((e) => e.verificationStatus === 'CERTIFIED');
      return {
        apiVersion: '2.0',
        engines: CERTIFIED_ENGINES_V2.map((e) => ({
          engineId: e.engineId,
          ies: e.ies,
          iesTitle: e.iesTitle,
          sectorFamily: e.sectorFamily,
          engineVersion: e.engineVersion,
          secVersion: e.secVersion,
          semcVersion: e.semcVersion,
          calibrationProfile: e.calibrationProfile,
          calibrationVersion: e.calibrationVersion,
          capabilities: e.capabilities,
          verificationStatus: e.verificationStatus,
        })),
        provenance: {
          certifiedCount: CERTIFIED_ENGINES_V2.length,
          source:
            'W10 Batch 4 v2.0.0 addendum — 8 registered Batch 4 sector engines (PA-B4-VER-01 gate controls lifecycle)',
          freshness: allCertified ? 'FROZEN' : 'PENDING_VERIFICATION',
          runtimeConfig: { clock: 'fixed', idProvider: 'deterministic' },
        },
      };
    }

    if (apiVersion === '3.0') {
      const allCertified = CERTIFIED_ENGINES_V3.every((e) => e.verificationStatus === 'CERTIFIED');
      return {
        apiVersion: '3.0',
        engines: CERTIFIED_ENGINES_V3.map((e) => ({
          engineId: e.engineId,
          ies: e.ies,
          iesTitle: e.iesTitle,
          sectorFamily: e.sectorFamily,
          engineVersion: e.engineVersion,
          secVersion: e.secVersion,
          semcVersion: e.semcVersion,
          calibrationProfile: e.calibrationProfile,
          calibrationVersion: e.calibrationVersion,
          capabilities: e.capabilities,
          verificationStatus: e.verificationStatus,
        })),
        provenance: {
          certifiedCount: CERTIFIED_ENGINES_V3.length,
          source:
            'W11 / PA-W11-VER-01 registered v3 engines plus Banking OWNER_LOCKED_V3 (owner-locked engineering calibration; not independent validation or formal certification)',
          freshness: allCertified ? 'FROZEN' : 'PENDING_VERIFICATION',
          runtimeConfig: { clock: 'fixed', idProvider: 'deterministic' },
        },
      };
    }

    if (apiVersion !== '1.0') {
      throw new ApiValidationError(422, `unsupported-api-version: ${String(apiVersion)}`);
    }

    return {
      apiVersion: '1.0',
      engines: CERTIFIED_ENGINES.map((e) => ({
        engineId: e.engineId,
        ies: e.ies,
        iesTitle: e.iesTitle,
        sectorFamily: e.sectorFamily,
        engineVersion: e.engineVersion,
        secVersion: e.secVersion,
        semcVersion: e.semcVersion,
        calibrationProfile: e.calibrationProfile,
        calibrationVersion: e.calibrationVersion,
        capabilities: e.capabilities,
      })),
      provenance: {
        certifiedCount: CERTIFIED_ENGINES.length,
        source:
          'Program v1.1 — 13 frozen sector engines (IES-006…015 LTS + IES-016/017/020 via D42) — freeze manifests + replay baseline v1.1.0',
        freshness: 'FROZEN',
        runtimeConfig: { clock: 'fixed', idProvider: 'deterministic' },
      },
    };
  }

  /**
   * POST /api/engines/:engineId/execute — governed dispatch ('1.0' default, opt-in '2.0').
   * Builds a fresh deterministic runtime per request (no state leakage, zero v2->v1 fallback).
   */
  execute(req: EngineApiRequest): EngineApiResponse {
    const { apiVersion, unknownEngine } = validateRequest(req);

    const entry: EngineRegistryEntry | EngineRegistryEntryV2 | EngineRegistryEntryV3 | undefined =
      apiVersion === '3.0'
        ? getEngineEntryV3(req.engineId)
        : apiVersion === '2.0'
          ? getEngineEntryV2(req.engineId)
          : getEngineEntry(req.engineId);

    if (unknownEngine || !entry) {
      return {
        apiVersion: req.apiVersion,
        engineId: req.engineId,
        requestId: req.requestId,
        ies: 'UNKNOWN',
        engineVersion: '0.0.0',
        state: 'DENIED',
        provenance: {
          engineId: req.engineId,
          ies: 'UNKNOWN',
          engineVersion: '0.0.0',
          secVersion: 'unknown',
          semcVersion: 'unknown',
          calibrationProfile: 'unknown',
          calibrationVersion: 'unknown',
          deterministic: true,
          runtimeConfig: {
            clock: 'fixed',
            idProvider: 'deterministic',
            schemaVersion: 'snapshot-1.0',
            transportVersion: 'v1',
          },
        },
        reason: 'uncertified-capability',
      };
    }

    let dispatchInputs: Record<string, unknown> = req.inputs;
    if (apiVersion === '2.0') {
      // Wave 4 (order 9) note: this injection is honest for `sector.industrials` —
      // `validateAndBuildV2Guard` only ever carries NOT_APPLICABLE fields the caller
      // actually declared (top-level and/or inputs, agreement-checked), and the
      // pinned `IndustrialsScoreEngineV2.validateGuard` cross-checks `__naGuard`
      // against the direct `notApplicableFields` before renormalising growth.
      // No subsector auto-claim exists here; `backlog` is NOT_APPLICABLE only when
      // declared for `transportation`. Caller-smuggled `__naGuard` keys are refused
      // (400) inside `validateAndBuildV2Guard` before this injection runs.
      const guard = validateAndBuildV2Guard(req);
      dispatchInputs = {
        ...req.inputs,
        __naGuard: guard,
        // Declared governance waivers travel on the direct channel the scorer reads (never inside the
        // frozen __naGuard envelope schema): present only when a waiver was actually declared.
        ...(guard.waivedFields.length > 0 ? { waivedFields: guard.waivedFields } : {}),
      };
    }
    if (apiVersion === '3.0') {
      // Wave-3 v3 plugins read their segment / NOT_APPLICABLE declarations from the
      // input record (the pinned scorers' own guards). Honour the typed top-level
      // request fields by merging them in when the inputs do not already carry the
      // key — inputs always win, and no 2.0-style __naGuard is synthesised here.
      const merged: Record<string, unknown> = { ...req.inputs };
      if (req.subSegment !== undefined && merged.subSegment === undefined) merged.subSegment = req.subSegment;
      if (req.archetype !== undefined && merged.archetype === undefined) merged.archetype = req.archetype;
      if (req.notApplicableFields !== undefined && merged.notApplicableFields === undefined) {
        merged.notApplicableFields = req.notApplicableFields;
      }
      // Wave 4 Order 9: `sector.industrials` v3.0.0 is the one v3 engine whose scorer
      // reads a governance-waiver declaration (`waivedFields`) from the input record
      // (the channel the qualification layer threads). Honour the typed top-level field
      // the same way — inputs win, disagreement is refused, never silently merged.
      if (req.engineId === 'sector.industrials' && req.waivedFields !== undefined) {
        if (merged.waivedFields !== undefined) {
          const top = [...req.waivedFields].sort();
          const body = [...(merged.waivedFields as readonly string[])].sort();
          if (top.length !== body.length || top.some((field, idx) => field !== body[idx])) {
            throw new ApiValidationError(422, 'waived-guard-contradiction: request waivedFields disagrees with inputs.waivedFields');
          }
        } else {
          merged.waivedFields = [...req.waivedFields];
        }
      }
      dispatchInputs = merged;
    }

    const verificationStatus: EngineV2VerificationStatus | 'CERTIFIED' =
      apiVersion === '1.0'
        ? 'CERTIFIED'
        : (entry as EngineRegistryEntryV2 | EngineRegistryEntryV3).verificationStatus;

    // Build deterministic runtime (LTS pattern: same as Program v1.1 certification).
    const clock = createClock('fixed', this.FIXED_NOW);
    const id = createIdProvider('deterministic', req.requestId);
    const evidence = new EvidencePipeline(clock);
    const container = new Container({ clock, idProvider: id, evidenceService: evidence });
    const plugins = new PluginLoader(container);
    const snap = new SnapshotService(clock, id, 'snapshot-1.0');
    const store = new SnapshotStore();
    const replay = new ReplayService(store);
    const runtime = new RuntimeCoordinator(container, plugins, snap, store, replay);
    container.register('runtimeCoordinator', runtime);

    // Absolute zero cross-generation fallback: each apiVersion instantiates strictly from its
    // own factory map ('3.0' → ENGINE_FACTORY_V3, '2.0' → ENGINE_FACTORY_V2, else v1) — a
    // registered-but-unfactored engine fails loudly with factory-missing, never a quieter answer.
    const engine = apiVersion === '3.0'
      ? makeRegisteredEngineV3(req.engineId)
      : apiVersion === '2.0'
        ? makeRegisteredEngineV2(req.engineId)
        : makeCertifiedEngine(req.engineId);

    const loaded = plugins.load(engine);
    if (!loaded) {
      return {
        apiVersion: req.apiVersion,
        engineId: req.engineId,
        requestId: req.requestId,
        ies: entry.ies,
        engineVersion: entry.engineVersion,
        state: 'FAILED',
        ...(apiVersion !== '1.0' ? { verificationStatus } : {}),
        provenance: {
          engineId: entry.engineId,
          ies: entry.ies,
          engineVersion: entry.engineVersion,
          secVersion: entry.secVersion,
          semcVersion: entry.semcVersion,
          calibrationProfile: entry.calibrationProfile,
          calibrationVersion: entry.calibrationVersion,
          ...(apiVersion !== '1.0' ? { verificationStatus } : {}),
          deterministic: true,
          runtimeConfig: {
            clock: 'fixed',
            idProvider: 'deterministic',
            schemaVersion: 'snapshot-1.0',
            transportVersion: 'v1',
          },
        },
        reason: 'engine-load-failed',
      };
    }
    plugins.initialize(req.engineId);

    const executionReq: ExecutionRequest = { requestId: req.requestId, inputs: dispatchInputs };
    let execResult;
    try {
      const out = runtime.execute(req.engineId, executionReq);
      execResult = out.result;
    } catch (e) {
      return {
        apiVersion: req.apiVersion,
        engineId: req.engineId,
        requestId: req.requestId,
        ies: entry.ies,
        engineVersion: entry.engineVersion,
        state: 'FAILED',
        ...(apiVersion !== '1.0' ? { verificationStatus } : {}),
        provenance: {
          engineId: entry.engineId,
          ies: entry.ies,
          engineVersion: entry.engineVersion,
          secVersion: entry.secVersion,
          semcVersion: entry.semcVersion,
          calibrationProfile: entry.calibrationProfile,
          calibrationVersion: entry.calibrationVersion,
          ...(apiVersion !== '1.0' ? { verificationStatus } : {}),
          deterministic: true,
          runtimeConfig: {
            clock: 'fixed',
            idProvider: 'deterministic',
            schemaVersion: 'snapshot-1.0',
            transportVersion: 'v1',
          },
        },
        reason: String(e),
      };
    }

    if (execResult.state !== 'COMPLETED') {
      return {
        apiVersion: req.apiVersion,
        engineId: req.engineId,
        requestId: req.requestId,
        ies: entry.ies,
        engineVersion: entry.engineVersion,
        state: 'FAILED',
        ...(apiVersion !== '1.0' ? { verificationStatus } : {}),
        provenance: {
          engineId: entry.engineId,
          ies: entry.ies,
          engineVersion: entry.engineVersion,
          secVersion: entry.secVersion,
          semcVersion: entry.semcVersion,
          calibrationProfile: entry.calibrationProfile,
          calibrationVersion: entry.calibrationVersion,
          ...(apiVersion !== '1.0' ? { verificationStatus } : {}),
          snapshotId: execResult.snapshotRef,
          evidenceId: execResult.evidenceRef,
          deterministic: true,
          runtimeConfig: {
            clock: 'fixed',
            idProvider: 'deterministic',
            schemaVersion: 'snapshot-1.0',
            transportVersion: 'v1',
          },
        },
        reason: 'engine-execution-not-completed',
      };
    }

    const md = execResult.metadata as Record<string, unknown>;
    const verdict = typeof md.verdict === 'string' ? md.verdict : undefined;
    const composite = typeof md.composite === 'number' ? md.composite : (md.composite as number | undefined);
    const pillars = (md.pillars && typeof md.pillars === 'object' ? md.pillars : undefined) as Readonly<Record<string, number | null>> | undefined;
    const notApplicableFields = Array.isArray(md.notApplicableFields) ? (md.notApplicableFields as string[]) : undefined;
    const waivedFields = Array.isArray(md.waivedFields) ? (md.waivedFields as string[]) : undefined;
    const omittedPillars = Array.isArray(md.omittedPillars) ? (md.omittedPillars as string[]) : undefined;
    const warnings = Array.isArray(md.warnings) ? (md.warnings as string[]) : undefined;
    // A v3 host may lower the registry status for one result (an unverified segment). It can never raise it.
    const resultStatus = apiVersion === '3.0' && md.verificationStatus === 'PENDING_VERIFICATION' ? 'PENDING_VERIFICATION' : verificationStatus;

    // Validate through governed Transport (checksum + version check).
    const rows = this.transport.build(entry.engineId, [
      {
        sectorId: entry.engineId,
        sectorFamily: entry.sectorFamily,
        companyName: `${entry.sectorFamily} — governed`,
        metrics: {},
        scores: composite !== undefined ? { composite } : {},
        verdict,
      },
    ] as never);
    const transportValid = this.transport.validate(rows);

    return {
      apiVersion: req.apiVersion,
      engineId: req.engineId,
      requestId: req.requestId,
      ies: entry.ies,
      engineVersion: entry.engineVersion,
      state: 'COMPLETED',
      verdict,
      composite,
      snapshotRef: execResult.snapshotRef,
      evidenceRef: execResult.evidenceRef,
      evidenceId: execResult.evidenceRef,
      ...(apiVersion !== '1.0'
        ? {
            verificationStatus: resultStatus,
            ...(pillars ? { pillars } : {}),
            ...(notApplicableFields ? { notApplicableFields } : {}),
            ...(waivedFields ? { waivedFields } : {}),
            ...(omittedPillars ? { omittedPillars } : {}),
            ...(warnings && warnings.length > 0 ? { warnings } : {}),
          }
        : {}),
      provenance: {
        engineId: entry.engineId,
        ies: entry.ies,
        engineVersion: entry.engineVersion,
        secVersion: entry.secVersion,
        semcVersion: entry.semcVersion,
        calibrationProfile: entry.calibrationProfile,
        calibrationVersion: entry.calibrationVersion,
        ...(apiVersion !== '1.0' ? { verificationStatus: resultStatus } : {}),
        ...(req.engineId === 'sector.banking' && apiVersion === '3.0' && md.bankingV3 && typeof md.bankingV3 === 'object' ? {bankingV3: md.bankingV3 as Readonly<Record<string, unknown>>} : {}),
        snapshotId: execResult.snapshotRef,
        evidenceId: execResult.evidenceRef,
        deterministic: true,
        runtimeConfig: {
          clock: 'fixed',
          idProvider: 'deterministic',
          schemaVersion: 'snapshot-1.0',
          transportVersion: 'v1',
        },
      },
      ...(transportValid ? {} : { reason: 'transport-validation-failed' }),
    };
  }

  /** Isolated opt-in Banking shadow evaluation; no shadow snapshot or history writes. */
  executeBankingV3Shadow(req: BankingV3ShadowRequest): BankingV3ShadowResponse {
    if (!req || req.executionScope !== 'LOCAL_SHADOW_ONLY' || typeof req.requestId !== 'string' || !req.requestId.trim()) {
      throw new ApiValidationError(422, 'banking-shadow-requires-local-shadow-only-and-request-id');
    }
    // Validate and run V3 first; an error never falls back to a V1-derived shadow value.
    const shadow = scoreBankingV3Local(req.input);
    const fields = {roa:'BM-001',roe:'BM-002',nim:'BM-003',casa:'BM-004',gnpa:'BM-005',nnpa:'BM-006',cet1:'BM-014',car:'BM-015'} as const;
    const baselineInputs: Record<string, number> = {};
    for (const [field, bm] of Object.entries(fields)) {
      const value = req.input.values[field as keyof typeof fields];
      if (value !== null) baselineInputs[bm] = value;
    }
    const baselineV1 = this.execute({apiVersion:'1.0',engineId:'sector.banking',requestId:req.requestId,inputs:baselineInputs});
    const refs=shadow.maskedCells.map(x=>({issuer:req.input.issuer,quarter:req.input.quarter,...x}));
    return {
      mode:'SHADOW_ONLY',engineId:'sector.banking',requestId:req.requestId,baselineV1,
      shadowV3:{engineVersion:'RESEARCH_V02_PROVISIONAL',certificationStatus:'PROVISIONAL_WAIVED',
        outputTag:'BANKING_V3_SHADOW_NON_BASELINE',historyPolicy:'EXCLUDE_FROM_BASELINE_AND_DELTAS',
        persistence:'EPHEMERAL_NOT_PERSISTED',liveRoutingEligible:false,
        engine_version:'RESEARCH_V02_PROVISIONAL',certification_status:'PROVISIONAL_WAIVED',routing_eligibility:'SHADOW_ONLY',
        provenance_and_waivers:{waiver:shadow.metadata.waiver,notes:shadow.metadata.caveats,masked_cells:{count:refs.length,refs},
          source_captures:shadow.metadata.sourceCaptures.map(c=>({source_ref:c.sourceRef,retrieved_later:c.retrievedLater,capture_precision:c.capturePrecision,capture_timestamp:c.captureTimestamp,capture_date:c.captureDate}))},
        maskedCellRefs:refs,result:shadow},
    };
  }

  /**
   * Explicit pre-declared mixed-version verification/test-harness dispatcher (Amended Choice 5a).
   * Permitted ONLY for TEST_HARNESS_VERIFICATION; blocks LIVE_QUALIFICATION and strictly prohibits
   * v2.0.0 -> v1.0.0 fallback on error/failure.
   */
  executeMixed(req: EngineApiMixedRequest): EngineApiResponse {
    if (req.executionScope !== 'TEST_HARNESS_VERIFICATION') {
      // PA-B4-QUAL-01 (2026-12-24): an entry may go live only when the registry itself says so;
      // every other engine (and any non-Batch-4 id) keeps failing closed on the old message.
      const entry = CERTIFIED_ENGINES_V2.find((candidate) => candidate.engineId === req.engineId);
      if (entry?.liveQualificationAllowed !== true) {
        throw new ApiValidationError(
          422,
          'live-qualification-blocked: BATCH4_V2_MIXED dispatch is restricted to TEST_HARNESS_VERIFICATION until this engine clears PA-B4-QUAL-01 (liveQualificationAllowed: false)',
        );
      }
    }
    const mode: MixedVersionMode = req.engineVersionMode ?? 'V1_ONLY';
    const resolved = resolveMixedEngineProfile(req.engineId, mode);
    if (!resolved) {
      return this.execute({
        apiVersion: mode === 'BATCH4_V2_MIXED' ? '2.0' : '1.0',
        engineId: req.engineId,
        requestId: req.requestId,
        inputs: req.inputs,
      });
    }
    return this.execute({
      apiVersion: resolved.targetApiVersion,
      engineId: req.engineId,
      requestId: req.requestId,
      inputs: req.inputs,
      ...(resolved.targetApiVersion === '2.0'
        ? {
            ...(req.subSegment !== undefined ? { subSegment: req.subSegment } : {}),
            ...(req.archetype !== undefined ? { archetype: req.archetype } : {}),
            ...(req.notApplicableFields !== undefined ? { notApplicableFields: req.notApplicableFields } : {}),
            ...(req.waivedFields !== undefined ? { waivedFields: req.waivedFields } : {}),
          }
        : {}),
    });
  }

  /**
   * Deterministic/idempotency check: same requestId + inputs → same provenance identity.
   */
  isIdempotent(a: EngineApiResponse, b: EngineApiResponse): boolean {
    return (
      a.apiVersion === b.apiVersion &&
      a.engineVersion === b.engineVersion &&
      a.requestId === b.requestId &&
      a.engineId === b.engineId &&
      a.ies === b.ies &&
      a.composite === b.composite &&
      a.verdict === b.verdict
    );
  }
}
