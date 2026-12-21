// Build-time, holding-free fixed snapshot. No portfolio or network access.
import { scoreIcici } from './local_icici_q2_score';

export function personalIciciAssessmentSnapshot() {
  const result = scoreIcici();
  return {
    schema: 'personal-icici-local-assessment-v1',
    isin: result.identity.isin,
    issuer: result.issuer,
    scope: result.scope,
    periodEnd: result.periodEnd,
    asOfEod: result.asOfEod,
    composite: result.composite,
    pillars: result.pillars,
    ratios: result.ratios,
    policy: result.policy,
  };
}
if (require.main === module) console.log(JSON.stringify(personalIciciAssessmentSnapshot(), null, 2));
