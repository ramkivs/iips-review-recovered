/**
 * Industrials Evidence v3.0.0 — builds frozen EvidencePackage attributing engineVersion 3.0.0 and IES-014 v3.0.
 * Generation clone of `IndustrialsEvidenceV2` (Wave 4 Order 9 Rev 2 D1 flip, Phase 2V C5):
 * identical package shape and supporting scores; only the version stamps and the
 * score-result type differ. The v3 host emits evidence exactly as the v2 host does,
 * which the governed Screen producer requires (GDS-09 authoritative evidenceRef).
 */
import type { EvidencePipeline, EvidencePackage } from '../../../framework/evidence/EvidencePipeline';
import type { DecisionResult } from '../decision/IndustrialsDecision';
import type { IndustrialsScoreResultV3 } from '../scoring/IndustrialsScoreEngineV3';

export interface IndustrialsEvidenceInputV3 {
  subsegment: string;
  decision: DecisionResult;
  score: IndustrialsScoreResultV3;
  calibrationVersion: string;
  snapshotId: string;
}

export class IndustrialsEvidenceV3 {
  constructor(private readonly pipeline: EvidencePipeline) {}

  build(input: IndustrialsEvidenceInputV3): Readonly<EvidencePackage> {
    return this.pipeline.build({
      engineId: 'sector.industrials',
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
        engineVersion: '3.0.0',
        methodologyVersion: 'IES-014 v3.0',
        snapshotId: input.snapshotId,
      },
    });
  }
}
