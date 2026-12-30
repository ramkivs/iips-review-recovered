/**
 * Non-routable V3 certification-review records. This is a separate namespace
 * from CERTIFIED_ENGINES_V3: a research scorer is not a 3.0.0 engine factory.
 * Registration here does not change engine discovery, certification or live routing.
 * An explicit local shadow route is separately gated and never enters live discovery.
 */
export interface V3ProvisionalCertificationRecord {
  readonly engineId: string;
  readonly ies: string;
  readonly sectorFamily: string;
  readonly registryStatus: 'PROVISIONAL_WAIVED';
  readonly reviewVerdict: 'CONDITIONALLY_QUALIFIED_FOR_V3_REVIEW';
  readonly sourceCommit: string;
  readonly researchScorerVersion: 'RESEARCH_V02_PROVISIONAL';
  readonly calibrationStatus: 'DRAFT_UNVERIFIED';
  readonly promotedLeadCount: number;
  readonly waiver: Readonly<{
    id: 'AU_Q3_COVERAGE_WAIVER';
    issuer: 'AU_SFB';
    quarter: 'Q3FY26';
    maskedFields: readonly ['casa', 'growth'];
  }>;
  readonly revision: Readonly<{
    issuer: 'SBI';
    quarter: 'Q3FY26';
    field: 'nim';
    selectedPercent: '2.99';
    laterComparativePercent: '2.98';
    flag: '1bp_revision_flag';
  }>;
  readonly formalPhase2Admission: false;
  readonly certified: false;
  readonly runtimeEngineRegistered: false;
  readonly routingEligible: false;
  readonly shadowRoutingEligibility: 'SHADOW_ONLY';
  readonly liveQualificationAllowed: false;
  /** Separate owner-authorized live generation; historical research posture above is unchanged. */
  readonly ownerLockedLive: Readonly<{
    verificationGate: 'OWNER_LOCKED_V3';
    calibration: 'owner-locked, previously unverified engineering calibration';
    formalCertification: false;
    independentlyValidated: false;
    routingEligible: true;
    liveQualificationAllowed: true;
    scorer: 'BankingV3OwnerLocked';
    valuation: 'BankingV3Valuation';
  }>;
  readonly closeoutRecord: string;
  readonly scorerContract: string;
}

const banking: V3ProvisionalCertificationRecord = Object.freeze({
  engineId: 'sector.banking',
  ies: 'IES-006',
  sectorFamily: 'Banking',
  registryStatus: 'PROVISIONAL_WAIVED',
  reviewVerdict: 'CONDITIONALLY_QUALIFIED_FOR_V3_REVIEW',
  sourceCommit: 'f6a05a4',
  researchScorerVersion: 'RESEARCH_V02_PROVISIONAL',
  calibrationStatus: 'DRAFT_UNVERIFIED',
  promotedLeadCount: 176,
  waiver: Object.freeze({
    id: 'AU_Q3_COVERAGE_WAIVER',
    issuer: 'AU_SFB',
    quarter: 'Q3FY26',
    maskedFields: Object.freeze(['casa', 'growth'] as const),
  }),
  revision: Object.freeze({
    issuer: 'SBI',
    quarter: 'Q3FY26',
    field: 'nim',
    selectedPercent: '2.99',
    laterComparativePercent: '2.98',
    flag: '1bp_revision_flag',
  }),
  formalPhase2Admission: false,
  certified: false,
  runtimeEngineRegistered: false,
  routingEligible: false,
  shadowRoutingEligibility: 'SHADOW_ONLY',
  liveQualificationAllowed: false,
  ownerLockedLive: Object.freeze({
    verificationGate:'OWNER_LOCKED_V3', calibration:'owner-locked, previously unverified engineering calibration',
    formalCertification:false, independentlyValidated:false, routingEligible:true, liveQualificationAllowed:true,
    scorer:'BankingV3OwnerLocked', valuation:'BankingV3Valuation',
  }),
  closeoutRecord: 'handoff/banking-v3-blueprint/phase1-closeout-runs/v02-provisional-closeout/phase2_closeout_verdict.json',
  scorerContract: 'handoff/banking-v3-blueprint/phase1-closeout-runs/v02-provisional-locked-score/draft_contract.json',
});

export const V3_PROVISIONAL_CERTIFICATION_REGISTRY: readonly V3ProvisionalCertificationRecord[] =
  Object.freeze([banking]);

export function getV3ProvisionalCertification(engineId: string): V3ProvisionalCertificationRecord | undefined {
  return V3_PROVISIONAL_CERTIFICATION_REGISTRY.find((entry) => entry.engineId === engineId);
}
