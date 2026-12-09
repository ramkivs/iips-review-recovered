/** Energy Sector Engine v2.0.0 — opt-in PA-B4-NA-03 (IES-011 v2.0). Preserves frozen v1.0.0 byte-identical. */
import type { SectorPlugin, ExecutionRequest, ExecutionResult, PluginManifest } from '../../plugin-loader/PluginContract';
import type { Container } from '../../di/Container';
import type { RuntimeCoordinator } from '../../runtime/RuntimeCoordinator';
import type { EvidencePipeline } from '../../framework/evidence/EvidencePipeline';
import { EnergyScoreEngineV2, type EnergyInputV2 } from './scoring/EnergyScoreEngineV2';
import { loadEnergyCalibrationV2, type EnergyCalibrationProfileV2 } from './calibration/EnergyCalibrationV2';
import { EnergyDecision } from './decision/EnergyDecision';
import { EnergyEvidenceV2 } from './evidence/EnergyEvidenceV2';

export const ENERGY_ENGINE_V2_ID = 'sector.energy';

export const ENERGY_ONTOLOGY_METADATA_V2 = {
  composite: 'Conviction',
  confidence: 'Confidence',
  qualityScore: 'Quality',
  growthScore: 'Growth',
  riskScore: 'Risk',
  valuationScore: 'Valuation',
  capitalEfficiency: 'Capital Efficiency',
  franchiseScore: 'Moat',
} as const;

export class EnergyEngineV2 implements SectorPlugin {
  readonly identity = {
    engineId: ENERGY_ENGINE_V2_ID,
    sectorFamily: 'Energy',
    engineVersion: '2.0.0',
    secVersion: '1.0',
    semcVersion: '1.0',
  };
  readonly manifest: PluginManifest = {
    engineId: ENERGY_ENGINE_V2_ID,
    sectorFamily: 'Energy',
    engineVersion: '2.0.0',
    capabilities: ['metrics', 'scoring', 'calibration', 'decision', 'evidence', 'ontology'],
    compatibility: { framework: '1.0', methodology: 'IES-011 v2.0' },
  };

  private calibration: EnergyCalibrationProfileV2 = loadEnergyCalibrationV2();
  private scoreEngine!: EnergyScoreEngineV2;
  private decision!: EnergyDecision;
  private evidence!: EnergyEvidenceV2;
  private runtime!: RuntimeCoordinator;
  private evidencePipeline!: EvidencePipeline;

  onDiscover(): void { /* no-op */ }

  onRegister(_ctx: Container): boolean {
    this.scoreEngine = new EnergyScoreEngineV2(this.calibration);
    this.decision = new EnergyDecision(this.calibration);
    return true;
  }

  onInitialize(ctx: Container): void {
    this.evidencePipeline = ctx.resolve<EvidencePipeline>('evidenceService');
    this.runtime = ctx.resolve<RuntimeCoordinator>('runtimeCoordinator');
    this.evidence = new EnergyEvidenceV2(this.evidencePipeline);
  }

  execute(_ctx: Container, request: ExecutionRequest): ExecutionResult {
    const input = request.inputs as unknown as EnergyInputV2;
    const score = this.scoreEngine.score(input);
    const raw = input as Record<string, unknown>;
    const guardSub = (raw.__naGuard as { subSegment?: string } | undefined)?.subSegment;
    const segment = String(raw.segment ?? raw.subSegment ?? raw.subsegment ?? guardSub)
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '');

    const decision = this.decision.decide({
      composite: score.composite,
      segment,
      debtEbitda: input.debtEbitda,
      governance: Boolean(raw.governance),
      strandedAsset: Boolean(raw.strandedAsset),
      reserveWriteDown: Boolean(raw.reserveWriteDown),
      costBlowout: Boolean(raw.costBlowout),
      priceCollapse: Boolean(raw.priceCollapse),
    });

    const cleanMetrics: Record<string, number> = {};
    for (const key of [
      'productionGrowth',
      'liftingCost',
      'reserveReplacement',
      'ebitdaMargin',
      'revenueGrowth',
      'debtEbitda',
      'roce',
      'transitionMix',
      'fcfYield',
      'evEbitda',
    ] as const) {
      const val = raw[key];
      if (typeof val === 'number' && Number.isFinite(val)) {
        cleanMetrics[key] = val;
      }
    }

    const snapshot = this.runtime.recordSnapshot(
      ENERGY_ENGINE_V2_ID,
      cleanMetrics,
      { ...score.pillars },
      decision.verdict,
    );
    const evidence = this.evidence.build({
      segment,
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
        overridesApplied: decision.overridesApplied,
        pillars: { ...score.pillars },
        engineVersion: '2.0.0',
        calibrationVersion: this.calibration.version,
        verificationStatus: 'PENDING_VERIFICATION',
        notApplicableFields: score.notApplicableFields,
        omittedPillars: score.omittedPillars,
        ontology: ENERGY_ONTOLOGY_METADATA_V2,
      },
    };
  }

  onComplete(): void { /* no-op */ }
}
