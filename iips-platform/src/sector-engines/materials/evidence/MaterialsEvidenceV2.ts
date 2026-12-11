/** Materials Evidence v2.0.0 — builds frozen EvidencePackage attributing engineVersion 2.0.0 and IES-020 v2.0. */
import type { EvidencePipeline, EvidencePackage } from '../../../framework/evidence/EvidencePipeline';
import type { DecisionResult } from '../decision/MaterialsDecision';
import type { MaterialsScoreResultV2 } from '../scoring/MaterialsScoreEngineV2';

export interface MaterialsEvidenceInputV2 {
  decision: DecisionResult;
  score: MaterialsScoreResultV2;
  calibrationVersion: string;
  snapshotId: string;
}

export class MaterialsEvidenceV2 {
  constructor(private readonly pipeline: EvidencePipeline) {}

  build(input: MaterialsEvidenceInputV2): Readonly<EvidencePackage> {
    return this.pipeline.build({
      engineId: 'sector.materials',
      recommendation: input.decision.verdict,
      compositeScore: input.score.composite,
      confidence: 0.8,
      supportingScores: [
        { id: 'quality', name: 'Quality', value: input.score.pillars.quality },
        { id: 'growth', name: 'Growth', value: input.score.pillars.growth },
        { id: 'risk', name: 'Risk', value: input.score.pillars.risk },
        { id: 'profitability', name: 'Profitability', value: input.score.pillars.profitability },
        { id: 'capitalEfficiency', name: 'Capital Efficiency', value: input.score.pillars.capitalEfficiency },
        { id: 'valuation', name: 'Valuation', value: input.score.pillars.valuation },
      ],
      decisionRulesApplied: input.decision.overridesApplied,
      calibrationVersion: input.calibrationVersion,
      replayReference: input.snapshotId,
      provenance: {
        frameworkVersion: '1.0',
        engineVersion: '2.0.0',
        methodologyVersion: 'IES-020 v2.0',
        snapshotId: input.snapshotId,
      },
    });
  }
}
