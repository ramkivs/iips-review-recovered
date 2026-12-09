/** Capital Markets Evidence v2.0.0 — builds frozen EvidencePackage attributing engineVersion 2.0.0 and IES-008 v2.0. */
import type { EvidencePipeline, EvidencePackage } from '../../../framework/evidence/EvidencePipeline';
import type { CapitalMarketsMetricValues } from '../metrics/CapitalMarketsMetrics';
import type { CapitalMarketsScoreResultV2 } from '../scoring/CapitalMarketsScoreEngineV2';
import type { CapitalMarketsDecisionResult } from '../decision/CapitalMarketsDecision';

export interface CapitalMarketsEvidenceInputV2 {
  engineId: string;
  metrics: CapitalMarketsMetricValues;
  score: CapitalMarketsScoreResultV2;
  decision: CapitalMarketsDecisionResult;
  calibrationVersion: string;
  snapshotId: string;
  frameworkVersion: string;
  methodologyVersion: string;
}

export class CapitalMarketsEvidenceV2 {
  constructor(private readonly pipeline: EvidencePipeline) {}

  build(input: CapitalMarketsEvidenceInputV2): Readonly<EvidencePackage> {
    const keyMetrics = Object.entries(input.metrics).map(([id, value]) => ({ id, name: id, value }));
    const supportingScores = Object.entries(input.score.pillars).map(([id, value]) => ({ id, name: id, value }));

    return this.pipeline.build({
      engineId: input.engineId,
      recommendation: input.decision.verdict,
      compositeScore: input.decision.composite,
      confidence: input.decision.confidence,
      keyMetrics,
      supportingScores,
      calibrationVersion: input.calibrationVersion,
      decisionRulesApplied: input.decision.overridesApplied,
      replayReference: input.snapshotId,
      provenance: {
        frameworkVersion: input.frameworkVersion,
        engineVersion: '2.0.0',
        methodologyVersion: input.methodologyVersion,
        snapshotId: input.snapshotId,
      },
    });
  }
}
