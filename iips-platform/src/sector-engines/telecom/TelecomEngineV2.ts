/**
 * Telecommunications Sector Engine v2.0.0 — opt-in PA-B4-CAL-051 (IES-016 v2.0).
 * Leaves frozen v1.0.0 TelecomEngine byte-identical.
 */
import type { SectorPlugin, ExecutionRequest, ExecutionResult, PluginManifest } from '../../plugin-loader/PluginContract';
import type { Container } from '../../di/Container';
import type { RuntimeCoordinator } from '../../runtime/RuntimeCoordinator';
import type { EvidencePipeline } from '../../framework/evidence/EvidencePipeline';
import { TelecomMetricsEvaluator, type TelecomInput } from './metrics/TelecomMetrics';
import { TelecomScoreEngineV2 } from './scoring/TelecomScoreEngineV2';
import { loadTelecomCalibrationV2, type TelecomCalibrationProfileV2 } from './calibration/TelecomCalibrationV2';
import { TelecomDecisionV2 } from './decision/TelecomDecisionV2';
import { TelecomEvidenceV2 } from './evidence/TelecomEvidenceV2';

export const TELECOM_ENGINE_V2_ID = 'sector.telecom';

export const TELECOM_ONTOLOGY_METADATA_V2 = {
  composite: 'Conviction',
  confidence: 'Confidence',
  qualityScore: 'Quality',
  growthScore: 'Growth',
  riskScore: 'Risk',
  profitabilityScore: 'Profitability',
  capitalEfficiency: 'Capital Efficiency',
  valuationScore: 'Valuation',
} as const;

export class TelecomEngineV2 implements SectorPlugin {
  readonly identity = {
    engineId: TELECOM_ENGINE_V2_ID,
    sectorFamily: 'Telecommunications',
    engineVersion: '2.0.0',
    secVersion: '1.0',
    semcVersion: '1.0',
  };
  readonly manifest: PluginManifest = {
    engineId: TELECOM_ENGINE_V2_ID,
    sectorFamily: 'Telecommunications',
    engineVersion: '2.0.0',
    capabilities: ['metrics', 'scoring', 'calibration', 'decision', 'evidence', 'ontology'],
    compatibility: { framework: '1.0', methodology: 'IES-016 v2.0' },
  };

  private calibration: TelecomCalibrationProfileV2 = loadTelecomCalibrationV2();
  private metricsEvaluator = new TelecomMetricsEvaluator();
  private scoreEngine!: TelecomScoreEngineV2;
  private decision!: TelecomDecisionV2;
  private evidence!: TelecomEvidenceV2;
  private runtime!: RuntimeCoordinator;
  private evidencePipeline!: EvidencePipeline;

  onDiscover(): void { /* no-op */ }

  onRegister(_ctx: Container): boolean {
    this.scoreEngine = new TelecomScoreEngineV2(this.calibration);
    this.decision = new TelecomDecisionV2(this.calibration);
    return true;
  }

  onInitialize(ctx: Container): void {
    this.evidencePipeline = ctx.resolve<EvidencePipeline>('evidenceService');
    this.runtime = ctx.resolve<RuntimeCoordinator>('runtimeCoordinator');
    this.evidence = new TelecomEvidenceV2(this.evidencePipeline);
  }

  execute(_ctx: Container, request: ExecutionRequest): ExecutionResult {
    const input = request.inputs as unknown as TelecomInput;
    const evaluated = this.metricsEvaluator.evaluate(input);
    const score = this.scoreEngine.score(evaluated);

    const raw = input as Record<string, unknown>;
    const segment = typeof raw.segment === 'string' ? raw.segment : undefined;
    const debtEbitda = evaluated['TL-005'] as number;
    const decision = this.decision.decide({
      composite: score.composite,
      segment,
      debtEbitda,
      governance: Boolean(raw.governance),
      regulatoryShock: Boolean(raw.regulatoryShock),
      networkOutage: Boolean(raw.networkOutage),
    });

    const cleanMetrics: Record<string, number> = {};
    for (const key of ['TL-001', 'TL-002', 'TL-003', 'TL-004', 'TL-005', 'TL-006', 'TL-007', 'TL-008'] as const) {
      const val = evaluated[key];
      if (typeof val === 'number' && Number.isFinite(val)) {
        cleanMetrics[key] = val;
      }
    }

    const snapshot = this.runtime.recordSnapshot(
      TELECOM_ENGINE_V2_ID,
      cleanMetrics,
      { ...score.pillars },
      decision.verdict,
    );
    const evidence = this.evidence.build({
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
        ontology: TELECOM_ONTOLOGY_METADATA_V2,
      },
    };
  }

  onComplete(): void { /* no-op */ }
}
