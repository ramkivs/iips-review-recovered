/**
 * Automobile Sector Engine v2.0.0 — opt-in PA-B4-CAL-055 + PA-B4-NA-01 (IES-017 v2.0).
 * Leaves frozen v1.0.0 AutoEngine byte-identical and excludes synthetic AU-001: 0 on supplier NA runs.
 */
import type { SectorPlugin, ExecutionRequest, ExecutionResult, PluginManifest } from '../../plugin-loader/PluginContract';
import type { Container } from '../../di/Container';
import type { RuntimeCoordinator } from '../../runtime/RuntimeCoordinator';
import type { EvidencePipeline } from '../../framework/evidence/EvidencePipeline';
import { AutoMetricsEvaluator, type AutoInput } from './metrics/AutoMetrics';
import { AutoScoreEngineV2 } from './scoring/AutoScoreEngineV2';
import { loadAutoCalibrationV2, type AutoCalibrationProfileV2 } from './calibration/AutoCalibrationV2';
import { AutoDecision } from './decision/AutoDecision';
import { AutoEvidenceV2 } from './evidence/AutoEvidenceV2';

export const AUTO_ENGINE_V2_ID = 'sector.auto';

export const AUTO_ONTOLOGY_METADATA_V2 = {
  composite: 'Conviction',
  confidence: 'Confidence',
  qualityScore: 'Quality',
  growthScore: 'Growth',
  riskScore: 'Risk',
  profitabilityScore: 'Profitability',
  capitalEfficiency: 'Capital Efficiency',
  valuationScore: 'Valuation',
} as const;

export class AutoEngineV2 implements SectorPlugin {
  readonly identity = {
    engineId: AUTO_ENGINE_V2_ID,
    sectorFamily: 'Automobile',
    engineVersion: '2.0.0',
    secVersion: '1.0',
    semcVersion: '1.0',
  };
  readonly manifest: PluginManifest = {
    engineId: AUTO_ENGINE_V2_ID,
    sectorFamily: 'Automobile',
    engineVersion: '2.0.0',
    capabilities: ['metrics', 'scoring', 'calibration', 'decision', 'evidence', 'ontology'],
    compatibility: { framework: '1.0', methodology: 'IES-017 v2.0' },
  };

  private calibration: AutoCalibrationProfileV2 = loadAutoCalibrationV2();
  private metricsEvaluator = new AutoMetricsEvaluator();
  private scoreEngine!: AutoScoreEngineV2;
  private decision!: AutoDecision;
  private evidence!: AutoEvidenceV2;
  private runtime!: RuntimeCoordinator;
  private evidencePipeline!: EvidencePipeline;

  onDiscover(): void { /* no-op */ }

  onRegister(_ctx: Container): boolean {
    this.scoreEngine = new AutoScoreEngineV2(this.calibration);
    this.decision = new AutoDecision(this.calibration);
    return true;
  }

  onInitialize(ctx: Container): void {
    this.evidencePipeline = ctx.resolve<EvidencePipeline>('evidenceService');
    this.runtime = ctx.resolve<RuntimeCoordinator>('runtimeCoordinator');
    this.evidence = new AutoEvidenceV2(this.evidencePipeline);
  }

  execute(_ctx: Container, request: ExecutionRequest): ExecutionResult {
    const input = request.inputs as unknown as AutoInput;
    const evaluated = this.metricsEvaluator.evaluate(input);
    const score = this.scoreEngine.score(evaluated);

    const raw = input as Record<string, unknown>;
    const decision = this.decision.decide({
      composite: score.composite,
      debtEbitda: evaluated['AU-008'] as number,
      governance: Boolean(raw.governance),
      supplyShock: Boolean(raw.supplyShock),
      recall: Boolean(raw.recall),
    });

    // Exclude omitted NA fields (never coerce missing/NA AU-001 to 0).
    const cleanMetrics: Record<string, number> = {};
    for (const key of ['AU-001', 'AU-002', 'AU-003', 'AU-004', 'AU-005', 'AU-006', 'AU-007', 'AU-008'] as const) {
      const val = evaluated[key];
      if (typeof val === 'number' && Number.isFinite(val)) {
        cleanMetrics[key] = val;
      }
    }

    const snapshot = this.runtime.recordSnapshot(
      AUTO_ENGINE_V2_ID,
      cleanMetrics,
      { ...score.activeScores },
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
        ontology: AUTO_ONTOLOGY_METADATA_V2,
      },
    };
  }

  onComplete(): void { /* no-op */ }
}
