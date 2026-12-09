/** Utilities Evidence v2.0.0 — builds frozen EvidencePackage attributing engineVersion 2.0.0 and active supporting scores only. */
import type { EvidencePipeline, EvidencePackage } from '../../../framework/evidence/EvidencePipeline';
import type { DecisionResult } from '../decision/UtilitiesDecision';
import type { UtilitiesScoreResultV2 } from '../scoring/UtilitiesScoreEngineV2';

export interface UtilitiesEvidenceInputV2 {
  segment: string;
  decision: DecisionResult;
  score: UtilitiesScoreResultV2;
  calibrationVersion: string;
  snapshotId: string;
}

const PILLAR_LABELS: Readonly<Record<string, string>> = {
  quality: 'Quality',
  growth: 'Growth',
  risk: 'Risk',
  profitability: 'Profitability',
  capitalEfficiency: 'Capital Efficiency',
  valuation: 'Valuation',
};

export class UtilitiesEvidenceV2 {
  constructor(private readonly pipeline: EvidencePipeline) {}

  build(input: UtilitiesEvidenceInputV2): Readonly<EvidencePackage> {
    const supportingScores = Object.entries(input.score.activeScores).map(([id, value]) => ({
      id,
      name: PILLAR_LABELS[id] ?? id,
      value,
    }));

    return this.pipeline.build({
      engineId: 'sector.utilities',
      recommendation: input.decision.verdict,
      compositeScore: input.score.composite,
      confidence: 0.8,
      supportingScores,
      decisionRulesApplied: input.decision.overridesApplied,
      calibrationVersion: input.calibrationVersion,
      replayReference: input.snapshotId,
      provenance: {
        frameworkVersion: '1.0',
        engineVersion: '2.0.0',
        methodologyVersion: 'IES-012 v2.0',
        snapshotId: input.snapshotId,
      },
    });
  }
}
