/** Industrials Sector Engine v2.0.0 — opt-in PA-B4-NA-04 (IES-014 v2.0). Preserves frozen v1.0.0 byte-identical. */
import type { SectorPlugin, ExecutionRequest, ExecutionResult, PluginManifest } from '../../plugin-loader/PluginContract';
import type { Container } from '../../di/Container';
import type { RuntimeCoordinator } from '../../runtime/RuntimeCoordinator';
import type { EvidencePipeline } from '../../framework/evidence/EvidencePipeline';
import { IndustrialsScoreEngineV2, type IndustrialsInputV2 } from './scoring/IndustrialsScoreEngineV2';
import { loadIndustrialsCalibrationV2, type IndustrialsCalibrationProfileV2 } from './calibration/IndustrialsCalibrationV2';
import { IndustrialsDecision } from './decision/IndustrialsDecision';
import { IndustrialsEvidenceV2 } from './evidence/IndustrialsEvidenceV2';

export const INDUSTRIALS_ENGINE_V2_ID = 'sector.industrials';

export const INDUSTRIALS_ONTOLOGY_METADATA_V2 = {
  composite: 'Conviction',
  confidence: 'Confidence',
  qualityScore: 'Quality',
  growthScore: 'Growth',
  riskScore: 'Risk',
  valuationScore: 'Valuation',
  capitalEfficiency: 'Capital Efficiency',
  franchiseScore: 'Moat',
} as const;

export class IndustrialsEngineV2 implements SectorPlugin {
  readonly identity = {
    engineId: INDUSTRIALS_ENGINE_V2_ID,
    sectorFamily: 'Industrials',
    engineVersion: '2.0.0',
    secVersion: '1.0',
    semcVersion: '1.0',
  };
  readonly manifest: PluginManifest = {
    engineId: INDUSTRIALS_ENGINE_V2_ID,
    sectorFamily: 'Industrials',
    engineVersion: '2.0.0',
    capabilities: ['metrics', 'scoring', 'calibration', 'decision', 'evidence', 'ontology'],
    compatibility: { framework: '1.0', methodology: 'IES-014 v2.0' },
  };

  private calibration: IndustrialsCalibrationProfileV2 = loadIndustrialsCalibrationV2();
  private scoreEngine!: IndustrialsScoreEngineV2;
  private decision!: IndustrialsDecision;
  private evidence!: IndustrialsEvidenceV2;
  private runtime!: RuntimeCoordinator;
  private evidencePipeline!: EvidencePipeline;

  onDiscover(): void { /* no-op */ }

  onRegister(_ctx: Container): boolean {
    this.scoreEngine = new IndustrialsScoreEngineV2(this.calibration);
    this.decision = new IndustrialsDecision(this.calibration);
    return true;
  }

  onInitialize(ctx: Container): void {
    this.evidencePipeline = ctx.resolve<EvidencePipeline>('evidenceService');
    this.runtime = ctx.resolve<RuntimeCoordinator>('runtimeCoordinator');
    this.evidence = new IndustrialsEvidenceV2(this.evidencePipeline);
  }

  execute(_ctx: Container, request: ExecutionRequest): ExecutionResult {
    const input = request.inputs as unknown as IndustrialsInputV2;
    const score = this.scoreEngine.score(input);
    const raw = input as Record<string, unknown>;
    const guardSub = (raw.__naGuard as { subSegment?: string } | undefined)?.subSegment;
    const subsegment = String(raw.subsegment ?? raw.subSegment ?? raw.segment ?? guardSub)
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
      INDUSTRIALS_ENGINE_V2_ID,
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
        overridesApplied: decision.overridesApplied,
        pillars: { ...score.pillars },
        engineVersion: '2.0.0',
        calibrationVersion: this.calibration.version,
        verificationStatus: 'PENDING_VERIFICATION',
        notApplicableFields: score.notApplicableFields,
        waivedFields: score.waivedFields,
        omittedPillars: score.omittedPillars,
        ontology: INDUSTRIALS_ONTOLOGY_METADATA_V2,
      },
    };
  }

  onComplete(): void { /* no-op */ }
}
