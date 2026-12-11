/** Auto Evidence v2.0.0 — records active numeric supporting scores only (omits NA valuation pillar). */
import type { EvidencePipeline, EvidencePackage } from '../../../framework/evidence/EvidencePipeline';
import type { DecisionResult } from '../decision/AutoDecision';
import type { AutoScoreResultV2 } from '../scoring/AutoScoreEngineV2';

export interface AutoEvidenceInputV2 {
  decision: DecisionResult;
  score: AutoScoreResultV2;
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

export class AutoEvidenceV2 {
  constructor(private readonly pipeline: EvidencePipeline) {}

  build(input: AutoEvidenceInputV2): Readonly<EvidencePackage> {
    const supportingScores = Object.entries(input.score.activeScores).map(([id, value]) => ({
      id,
      name: PILLAR_LABELS[id] ?? id,
      value,
    }));

    return this.pipeline.build({
      engineId: 'sector.auto',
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
        methodologyVersion: 'IES-017 v2.0',
        snapshotId: input.snapshotId,
      },
    });
  }
}
