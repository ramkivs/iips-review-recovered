/** Energy Evidence v2.0.0 — builds frozen EvidencePackage attributing engineVersion 2.0.0 and IES-011 v2.0. */
import type { EvidencePipeline, EvidencePackage } from '../../../framework/evidence/EvidencePipeline';
import type { DecisionResult } from '../decision/EnergyDecision';
import type { EnergyScoreResultV2 } from '../scoring/EnergyScoreEngineV2';

export interface EnergyEvidenceInputV2 {
  segment: string;
  decision: DecisionResult;
  score: EnergyScoreResultV2;
  calibrationVersion: string;
  snapshotId: string;
}

export class EnergyEvidenceV2 {
  constructor(private readonly pipeline: EvidencePipeline) {}

  build(input: EnergyEvidenceInputV2): Readonly<EvidencePackage> {
    return this.pipeline.build({
      engineId: 'sector.energy',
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
        methodologyVersion: 'IES-011 v2.0',
        snapshotId: input.snapshotId,
      },
    });
  }
}
