/** W11-DF — governed real-issuer observation acquisition surface. */
export {
  HOSPITALITY_OBSERVATION_SCHEMA,
  HOSPITALITY_ENGINE_ID,
  HOSPITALITY_ENGINE_VERSION,
  HOSPITALITY_INPUT_FIELDS,
  FIELD_TO_METRIC,
  canonicalObservationJson,
  digestOfObservationRecord,
  digestOfInputs,
  inputOf,
  isIsoDate,
  monthsBetween,
  observedValue,
  type AuditBlock,
  type DocumentKind,
  type EngineOutputs,
  type FiscalPeriod,
  type HospitalityInputField,
  type HospitalityObservationRecord,
  type InputObservation,
  type IssuerIdentity,
  type ObservationIssue,
  type ObservationIssueCode,
  type SourceDocument,
} from './hospitalityObservation';

export {
  DEFAULT_WINDOW,
  alignPeriod,
  dataQualityIssues,
  selectRecordsOfRecord,
  FIELD_RANGES,
  type AcquisitionWindow,
  type PeriodSelection,
} from './periodAlignment';

export {
  HOSPITALITY_BAND_FAMILIES,
  computeOutputs,
  coverageReport,
  metricAlignmentIssues,
  outputMismatches,
  recomputeOutputs,
  toEngineInput,
  type CoverageReport,
  type FamilyCoverage,
} from './engineMapping';

export { MIN_AUDIT_FRACTION, auditCorpus, auditRecord, selectAuditSample, type AuditReport, type AuditResult } from './audit';

export { calibrationDigest, validateObservation, type ValidationContext, type ValidationResult } from './validation';

export {
  DOCUMENT_INTAKE_SCHEMA,
  DOCUMENT_KINDS,
  IDENTITY_KINDS,
  ADMISSIBLE_INTAKE_PROVENANCE,
  EVIDENCE_ROOT,
  MIN_PRIMARY_BYTES,
  extractionRequirements,
  reverifyAccepted,
  summariseIntake,
  toPilotDocuments,
  toPilotIdentity,
  toSourceDocument,
  validateIntake,
  validateIntakeDocument,
  validateIntakeIssuer,
  type DocumentIntakeManifest,
  type ExtractionRequirement,
  type IntakeCode,
  type IntakeContext,
  type IntakeDecision,
  type IntakeDocument,
  type IntakeFinding,
  type IntakeIssuer,
  type IntakeOutcome,
  type IntakeProvenance,
  type IntakeSeverity,
  type IntakeStatus,
  type OperatorDeclaration,
  type RetrievalMethod,
  type SourceBytesClass,
} from './intake';

export { artifactDigest, assessPilot, REQUIRED_PILOT_DOCUMENTS, type PilotAssessment, type PilotDocument, type PilotIdentity } from './pilot';
