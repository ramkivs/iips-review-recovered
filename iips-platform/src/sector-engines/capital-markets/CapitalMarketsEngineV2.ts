/** Capital Markets Sector Engine v2.0.0 — opt-in PA-B4-NA-02 (IES-008 v2.0). Preserves frozen v1.0.0 byte-identical. */
import type { SectorPlugin, ExecutionRequest, ExecutionResult, PluginManifest } from '../../plugin-loader/PluginContract';
import type { Container } from '../../di/Container';
import type { RuntimeCoordinator } from '../../runtime/RuntimeCoordinator';
import type { EvidencePipeline } from '../../framework/evidence/EvidencePipeline';
import { CapitalMarketsMetrics, type CapitalMarketsInput, type CapitalMarketsMetricValues } from './metrics/CapitalMarketsMetrics';
import { CapitalMarketsScoreEngineV2 } from './scoring/CapitalMarketsScoreEngineV2';
import { loadCapitalMarketsCalibrationV2, type CapitalMarketsCalibrationProfileV2 } from './calibration/CapitalMarketsCalibrationV2';
import { CapitalMarketsDecision } from './decision/CapitalMarketsDecision';
import { CapitalMarketsEvidenceV2 } from './evidence/CapitalMarketsEvidenceV2';

export const CAPITAL_MARKETS_ENGINE_V2_ID = 'sector.capital-markets';

export class CapitalMarketsEngineV2 implements SectorPlugin {
  readonly identity = {
    engineId: CAPITAL_MARKETS_ENGINE_V2_ID,
    sectorFamily: 'Capital Markets',
    engineVersion: '2.0.0',
    secVersion: '1.0',
    semcVersion: '1.0',
  };
  readonly manifest: PluginManifest = {
    engineId: CAPITAL_MARKETS_ENGINE_V2_ID,
    sectorFamily: 'Capital Markets',
    engineVersion: '2.0.0',
    capabilities: ['metrics', 'scoring', 'calibration', 'decision', 'evidence'],
    compatibility: { framework: '1.0', methodology: 'IES-008 v2.0' },
  };

  private calibration: CapitalMarketsCalibrationProfileV2 = loadCapitalMarketsCalibrationV2();
  private metricsEvaluator = new CapitalMarketsMetrics();
  private scoreEngine = new CapitalMarketsScoreEngineV2();
  private decision!: CapitalMarketsDecision;
  private evidence!: CapitalMarketsEvidenceV2;
  private runtime!: RuntimeCoordinator;
  private evidencePipeline!: EvidencePipeline;

  onDiscover(): void { /* no-op */ }

  onRegister(_ctx: Container): boolean {
    this.decision = new CapitalMarketsDecision(this.calibration);
    return true;
  }

  onInitialize(ctx: Container): void {
    this.evidencePipeline = ctx.resolve<EvidencePipeline>('evidenceService');
    this.runtime = ctx.resolve<RuntimeCoordinator>('runtimeCoordinator');
    this.evidence = new CapitalMarketsEvidenceV2(this.evidencePipeline);
  }

  execute(_ctx: Container, request: ExecutionRequest): ExecutionResult {
    const raw = request.inputs as Record<string, unknown>;
    const sanitizedInput: CapitalMarketsInput = {};
    for (const id of ['CM-001', 'CM-002', 'CM-003', 'CM-004', 'CM-005', 'CM-006', 'CM-007', 'CM-008'] as const) {
      const val = raw[id];
      if (val !== undefined) {
        if (val !== null && (typeof val !== 'number' || !Number.isFinite(val))) {
          throw new Error(`invalid numeric metric ${id}: must be finite number`);
        }
        if (val !== null) (sanitizedInput as Record<string, number>)[id] = val;
      }
    }
    const evaluated: CapitalMarketsMetricValues = this.metricsEvaluator.evaluate(sanitizedInput);
    const score = this.scoreEngine.score(evaluated, raw);
    const decision = this.decision.decide({
      composite: score.composite,
      costToIncome: evaluated['CM-004'],
      aumGrowth: score.notApplicableFields.includes('CM-002') ? undefined : evaluated['CM-002'],
      regulatoryFlag: typeof raw.regulatoryFlag === 'string' ? raw.regulatoryFlag : undefined,
      governanceFlag: typeof raw.governanceFlag === 'string' ? raw.governanceFlag : undefined,
      marketCycleFlag: typeof raw.marketCycleFlag === 'string' ? raw.marketCycleFlag : undefined,
      confidence: 0.8,
    });

    const snapshot = this.runtime.recordSnapshot(
      CAPITAL_MARKETS_ENGINE_V2_ID,
      evaluated,
      { ...score.pillars },
      decision.verdict,
    );
    const evidence = this.evidence.build({
      engineId: CAPITAL_MARKETS_ENGINE_V2_ID,
      metrics: evaluated,
      score,
      decision,
      calibrationVersion: this.calibration.version,
      snapshotId: snapshot.snapshotId,
      frameworkVersion: '1.0',
      methodologyVersion: 'IES-008 v2.0',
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
