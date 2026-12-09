/** Utilities Sector Engine v2.0.0 — opt-in PA-B4-NA-07/08 (IES-012 v2.0). Preserves frozen v1.0.0 byte-identical. */
import type { SectorPlugin, ExecutionRequest, ExecutionResult, PluginManifest } from '../../plugin-loader/PluginContract';
import type { Container } from '../../di/Container';
import type { RuntimeCoordinator } from '../../runtime/RuntimeCoordinator';
import type { EvidencePipeline } from '../../framework/evidence/EvidencePipeline';
import { UtilitiesScoreEngineV2, type UtilitiesInputV2 } from './scoring/UtilitiesScoreEngineV2';
import { loadUtilitiesCalibrationV2, type UtilitiesCalibrationProfileV2 } from './calibration/UtilitiesCalibrationV2';
import { UtilitiesDecision } from './decision/UtilitiesDecision';
import { UtilitiesEvidenceV2 } from './evidence/UtilitiesEvidenceV2';

export const UTILITIES_ENGINE_V2_ID = 'sector.utilities';

export const UTILITIES_ONTOLOGY_METADATA_V2 = {
  composite: 'Conviction',
  confidence: 'Confidence',
  qualityScore: 'Quality',
  growthScore: 'Growth',
  riskScore: 'Risk',
  valuationScore: 'Valuation',
  capitalEfficiency: 'Capital Efficiency',
  franchiseScore: 'Moat',
} as const;

export class UtilitiesEngineV2 implements SectorPlugin {
  readonly identity = {
    engineId: UTILITIES_ENGINE_V2_ID,
    sectorFamily: 'Utilities',
    engineVersion: '2.0.0',
    secVersion: '1.0',
    semcVersion: '1.0',
  };
  readonly manifest: PluginManifest = {
    engineId: UTILITIES_ENGINE_V2_ID,
    sectorFamily: 'Utilities',
    engineVersion: '2.0.0',
    capabilities: ['metrics', 'scoring', 'calibration', 'decision', 'evidence', 'ontology'],
    compatibility: { framework: '1.0', methodology: 'IES-012 v2.0' },
  };

  private calibration: UtilitiesCalibrationProfileV2 = loadUtilitiesCalibrationV2();
  private scoreEngine!: UtilitiesScoreEngineV2;
  private decision!: UtilitiesDecision;
  private evidence!: UtilitiesEvidenceV2;
  private runtime!: RuntimeCoordinator;
  private evidencePipeline!: EvidencePipeline;

  onDiscover(): void { /* no-op */ }

  onRegister(_ctx: Container): boolean {
    this.scoreEngine = new UtilitiesScoreEngineV2(this.calibration);
    this.decision = new UtilitiesDecision(this.calibration);
    return true;
  }

  onInitialize(ctx: Container): void {
    this.evidencePipeline = ctx.resolve<EvidencePipeline>('evidenceService');
    this.runtime = ctx.resolve<RuntimeCoordinator>('runtimeCoordinator');
    this.evidence = new UtilitiesEvidenceV2(this.evidencePipeline);
  }

  execute(_ctx: Container, request: ExecutionRequest): ExecutionResult {
    const input = request.inputs as unknown as UtilitiesInputV2;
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
      adverseRateCase: Boolean(raw.adverseRateCase),
      regulatoryLag: Boolean(raw.regulatoryLag),
      capexOverrun: Boolean(raw.capexOverrun),
      strandedAsset: Boolean(raw.strandedAsset),
    });

    const cleanMetrics: Record<string, number> = {};
    for (const key of [
      'rateBaseGrowth',
      'allowedRoe',
      'ffoDebt',
      'omEfficiency',
      'demandGrowth',
      'saidi',
      'transitionCapexIntensity',
      'ebitdaMargin',
      'revenueGrowth',
      'debtEbitda',
      'peRatio',
      'roe',
    ] as const) {
      const val = raw[key];
      if (typeof val === 'number' && Number.isFinite(val)) {
        cleanMetrics[key] = val;
      }
    }

    const snapshot = this.runtime.recordSnapshot(
      UTILITIES_ENGINE_V2_ID,
      cleanMetrics,
      { ...score.activeScores },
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
        ontology: UTILITIES_ONTOLOGY_METADATA_V2,
      },
    };
  }

  onComplete(): void { /* no-op */ }
}
