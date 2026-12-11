/** Insurance Evidence v2.0.0 — builds frozen EvidencePackage attributing engineVersion 2.0.0 and active supporting scores only. */
import type { EvidencePipeline, EvidencePackage } from '../../../framework/evidence/EvidencePipeline';
import type { InsuranceMetricValues } from '../metrics/InsuranceMetrics';
import type { InsuranceScoreResultV2 } from '../scoring/InsuranceScoreEngineV2';
import type { InsuranceDecisionResult } from '../decision/InsuranceDecision';

export interface InsuranceEvidenceInputV2 {
  engineId: string;
  metrics: InsuranceMetricValues;
  score: InsuranceScoreResultV2;
  decision: InsuranceDecisionResult;
  calibrationVersion: string;
  snapshotId: string;
  frameworkVersion: string;
  methodologyVersion: string;
}

export class InsuranceEvidenceV2 {
  constructor(private readonly pipeline: EvidencePipeline) {}

  build(input: InsuranceEvidenceInputV2): Readonly<EvidencePackage> {
    const keyMetrics = Object.entries(input.metrics).map(([id, value]) => ({ id, name: id, value }));
    const supportingScores = Object.entries(input.score.activeScores).map(([id, value]) => ({ id, name: id, value }));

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
