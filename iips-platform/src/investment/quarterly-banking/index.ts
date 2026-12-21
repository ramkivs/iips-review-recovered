/**
 * Reserved boundary, intentionally unreachable from existing execution routes.
 * There is no enable switch: this version refuses every call, including malformed
 * requests. This is not a validator, qualification or proof of source rights.
 */
export * from './contracts';
export {diagnoseQuarterlyBankingClaim, type QuarterlyBankingDiagnostics} from './diagnostics';
export {inspectQuarterlyEvidenceBytes, type QuarterlySourceBytesClaim, type QuarterlyEvidenceBundleClaim, type QuarterlyByteManifestLine, type QuarterlyEvidenceDiagnostics} from './evidenceDiagnostics';
export {diagnoseQuarterlyPortfolioBinding, type QuarterlyPortfolioDiagnostics} from './portfolioDiagnostics';
export {inspectQuarterlyPreflight, type QuarterlyPreflightRefusal} from './preflight';
export {selectQuarterlyCandidate, type QuarterlySelectionContext, type QuarterlySelectionResult} from './quarterSelection';
export {captureQuarterlySourceClaims, type CapturedQuarterlySource, type QuarterlySourceCapture, type QuarterlySourceCaptureResult} from './sourceCapture';
export {buildQuarterlyQuarantinedReview, type QuarterlyQuarantinedReview, type QuarterlyReviewResult} from './reviewBundle';
export {SHADOW_PILOT_POLICY,qualifyHdfcQ2Shadow,bridgeHdfcQ2Shadow,type PilotReportedRatio,type PilotQuarterClaim,type ShadowQualification,type ShadowBridgeRecord} from './shadowPilot';
import type {QuarterlyBankingDisabled} from './contracts';

export function prepareQuarterlyBanking(_request: unknown): QuarterlyBankingDisabled {
  return Object.freeze({
    state: 'WITHHELD',
    code: 'QUARTERLY_PATH_DISABLED',
    detail: 'Quarterly Banking qualification and execution are not enabled.',
  });
}
