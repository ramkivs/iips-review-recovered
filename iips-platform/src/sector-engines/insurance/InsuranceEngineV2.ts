/** Insurance Sector Engine v2.0.0 — opt-in PA-B4-NA-05/06 (IES-007 v2.0). Preserves frozen v1.0.0 byte-identical. */
import type { SectorPlugin, ExecutionRequest, ExecutionResult, PluginManifest } from '../../plugin-loader/PluginContract';
import type { Container } from '../../di/Container';
import type { RuntimeCoordinator } from '../../runtime/RuntimeCoordinator';
import type { EvidencePipeline } from '../../framework/evidence/EvidencePipeline';
import { InsuranceMetrics, type InsuranceInput, type InsuranceMetricValues } from './metrics/InsuranceMetrics';
import { InsuranceScoreEngineV2 } from './scoring/InsuranceScoreEngineV2';
import { loadInsuranceCalibrationV2, type InsuranceCalibrationProfileV2 } from './calibration/InsuranceCalibrationV2';
import { InsuranceDecision } from './decision/InsuranceDecision';
import { InsuranceEvidenceV2 } from './evidence/InsuranceEvidenceV2';

export const INSURANCE_ENGINE_V2_ID = 'sector.insurance';

export class InsuranceEngineV2 implements SectorPlugin {
  readonly identity = {
    engineId: INSURANCE_ENGINE_V2_ID,
    sectorFamily: 'Insurance',
    engineVersion: '2.0.0',
    secVersion: '1.0',
    semcVersion: '1.0',
  };
  readonly manifest: PluginManifest = {
    engineId: INSURANCE_ENGINE_V2_ID,
    sectorFamily: 'Insurance',
    engineVersion: '2.0.0',
    capabilities: ['metrics', 'scoring', 'calibration', 'decision', 'evidence'],
    compatibility: { framework: '1.0', methodology: 'IES-007 v2.0' },
  };

  private calibration: InsuranceCalibrationProfileV2 = loadInsuranceCalibrationV2();
  private metricsEvaluator = new InsuranceMetrics();
  private scoreEngine = new InsuranceScoreEngineV2();
  private decision!: InsuranceDecision;
  private evidence!: InsuranceEvidenceV2;
  private runtime!: RuntimeCoordinator;
  private evidencePipeline!: EvidencePipeline;

  onDiscover(): void { /* no-op */ }

  onRegister(_ctx: Container): boolean {
    this.decision = new InsuranceDecision(this.calibration);
    return true;
  }

  onInitialize(ctx: Container): void {
    this.evidencePipeline = ctx.resolve<EvidencePipeline>('evidenceService');
    this.runtime = ctx.resolve<RuntimeCoordinator>('runtimeCoordinator');
    this.evidence = new InsuranceEvidenceV2(this.evidencePipeline);
  }

  execute(_ctx: Container, request: ExecutionRequest): ExecutionResult {
    const raw = request.inputs as Record<string, unknown>;
    const sanitizedInput: InsuranceInput = {};
    for (const id of ['IM-001', 'IM-002', 'IM-003', 'IM-004', 'IM-005', 'IM-006', 'IM-007', 'IM-008'] as const) {
      const val = raw[id];
      if (val !== undefined) {
        if (val !== null && (typeof val !== 'number' || !Number.isFinite(val))) {
          throw new Error(`invalid numeric metric ${id}: must be finite number`);
        }
        if (val !== null) (sanitizedInput as Record<string, number>)[id] = val;
      }
    }
    const evaluated: InsuranceMetricValues = this.metricsEvaluator.evaluate(sanitizedInput);
    const score = this.scoreEngine.score(evaluated, raw);
    const decision = this.decision.decide({
      composite: score.composite,
      combinedRatio: evaluated['IM-001'],
      solvency: score.pillars.solvency,
      solvencyRatio: evaluated['IM-002'],
      persistency: evaluated['IM-005'],
      governanceFlag: typeof raw.governanceFlag === 'string' ? raw.governanceFlag : undefined,
      catastropheFlag: typeof raw.catastropheFlag === 'string' ? raw.catastropheFlag : undefined,
      confidence: 0.8,
    });

    const snapshot = this.runtime.recordSnapshot(
      INSURANCE_ENGINE_V2_ID,
      evaluated,
      { ...score.activeScores },
      decision.verdict,
    );
    const evidence = this.evidence.build({
      engineId: INSURANCE_ENGINE_V2_ID,
      metrics: evaluated,
      score,
      decision,
      calibrationVersion: this.calibration.version,
      snapshotId: snapshot.snapshotId,
      frameworkVersion: '1.0',
      methodologyVersion: 'IES-007 v2.0',
    });

    return {
      state: 'COMPLETED',
      snapshotRef: snapshot.snapshotId,
      evidenceRef: evidence.evidenceId,
      metadata: {
        verdict: decision.verdict,
        composite: decision.composite,
        evidenceId: evidence.evidenceId,
        overridesApplied: decision.overridesApplied,
        pillars: { ...score.pillars },
        engineVersion: '2.0.0',
        calibrationVersion: this.calibration.version,
        verificationStatus: 'PENDING_VERIFICATION',
        notApplicableFields: score.notApplicableFields,
        omittedPillars: score.omittedPillars,
      },
    };
  }

  onComplete(): void { /* no-op */ }
}
