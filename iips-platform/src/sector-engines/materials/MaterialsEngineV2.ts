/**
 * Materials & Metals Sector Engine v2.0.0 — opt-in PA-B4-CAL-059 + PA-B4-NA-10 (IES-020 v2.0).
 * Leaves frozen v1.0.0 MaterialsEngine byte-identical and propagates plausibility warnings cleanly.
 */
import type { SectorPlugin, ExecutionRequest, ExecutionResult, PluginManifest } from '../../plugin-loader/PluginContract';
import type { Container } from '../../di/Container';
import type { RuntimeCoordinator } from '../../runtime/RuntimeCoordinator';
import type { EvidencePipeline } from '../../framework/evidence/EvidencePipeline';
import { MaterialsMetricsEvaluator, type MaterialsInput } from './metrics/MaterialsMetrics';
import { MaterialsScoreEngineV2 } from './scoring/MaterialsScoreEngineV2';
import { loadMaterialsCalibrationV2, type MaterialsCalibrationProfileV2 } from './calibration/MaterialsCalibrationV2';
import { MaterialsDecision } from './decision/MaterialsDecision';
import { MaterialsEvidenceV2 } from './evidence/MaterialsEvidenceV2';

export const MATERIALS_ENGINE_V2_ID = 'sector.materials';

export const MATERIALS_ONTOLOGY_METADATA_V2 = {
  composite: 'Conviction',
  confidence: 'Confidence',
  qualityScore: 'Quality',
  growthScore: 'Growth',
  riskScore: 'Risk',
  profitabilityScore: 'Profitability',
  capitalEfficiency: 'Capital Efficiency',
  valuationScore: 'Valuation',
} as const;

export class MaterialsEngineV2 implements SectorPlugin {
  readonly identity = {
    engineId: MATERIALS_ENGINE_V2_ID,
    sectorFamily: 'Materials & Metals',
    engineVersion: '2.0.0',
    secVersion: '1.0',
    semcVersion: '1.0',
  };
  readonly manifest: PluginManifest = {
    engineId: MATERIALS_ENGINE_V2_ID,
    sectorFamily: 'Materials & Metals',
    engineVersion: '2.0.0',
    capabilities: ['metrics', 'scoring', 'calibration', 'decision', 'evidence', 'ontology'],
    compatibility: { framework: '1.0', methodology: 'IES-020 v2.0' },
  };

  private calibration: MaterialsCalibrationProfileV2 = loadMaterialsCalibrationV2();
  private metricsEvaluator = new MaterialsMetricsEvaluator();
  private scoreEngine!: MaterialsScoreEngineV2;
  private decision!: MaterialsDecision;
  private evidence!: MaterialsEvidenceV2;
  private runtime!: RuntimeCoordinator;
  private evidencePipeline!: EvidencePipeline;

  onDiscover(): void { /* no-op */ }

  onRegister(_ctx: Container): boolean {
    this.scoreEngine = new MaterialsScoreEngineV2(this.calibration);
    this.decision = new MaterialsDecision(this.calibration);
    return true;
  }

  onInitialize(ctx: Container): void {
    this.evidencePipeline = ctx.resolve<EvidencePipeline>('evidenceService');
    this.runtime = ctx.resolve<RuntimeCoordinator>('runtimeCoordinator');
    this.evidence = new MaterialsEvidenceV2(this.evidencePipeline);
  }

  execute(_ctx: Container, request: ExecutionRequest): ExecutionResult {
    const input = request.inputs as unknown as MaterialsInput;
    const evaluated = this.metricsEvaluator.evaluate(input);
    const score = this.scoreEngine.score(evaluated);

    const raw = input as Record<string, unknown>;
    const guardSub = (raw.__naGuard as { subSegment?: string } | undefined)?.subSegment;
    const rawSubCandidate = raw.subsegment ?? raw.subSegment ?? raw.segment ?? guardSub;
    const rawSub = typeof rawSubCandidate === 'string'
      ? rawSubCandidate.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '')
      : undefined;
    const decision = this.decision.decide({
      composite: score.composite,
      subsegment: rawSub,
      debtEbitda: evaluated['MM-005'] as number,
      governance: Boolean(raw.governance),
      commodityShock: Boolean(raw.commodityShock),
      operationalDisruption: Boolean(raw.operationalDisruption),
    });

    const cleanMetrics: Record<string, number> = {};
    for (const key of ['MM-001', 'MM-002', 'MM-003', 'MM-004', 'MM-005', 'MM-006', 'MM-007', 'MM-008'] as const) {
      const val = evaluated[key];
      if (typeof val === 'number' && Number.isFinite(val)) {
        cleanMetrics[key] = val;
      }
    }

    const snapshot = this.runtime.recordSnapshot(
      MATERIALS_ENGINE_V2_ID,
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
        ...(score.warnings.length > 0 ? { warnings: score.warnings } : {}),
        ontology: MATERIALS_ONTOLOGY_METADATA_V2,
      },
    };
  }

  onComplete(): void { /* no-op */ }
}
