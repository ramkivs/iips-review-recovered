/**
 * W11-DF — fixture construction for the observation pipeline's self-test corpus.
 *
 * A fixture is a **complete, well-formed record built from synthetic values**. It exists so the machinery can be
 * exercised where no real issuer data exists: schema validation, provenance hashing, digest reproduction, engine
 * execution, independent recomputation, coverage measurement and audit sampling all run on it exactly as they
 * would on a real observation.
 *
 * It carries `synthetic: true`, and `validateObservation` rejects it with `SYNTHETIC_RECORD` regardless of how
 * clean it is. Nothing here may ever be counted as an observation; the acquisition runner reports fixtures and
 * admissible records in separate columns.
 */
import { present } from '../../investment/contracts/observation';
import type { HospitalityCalibrationProfileV3 } from '../../sector-engines/hospitality/calibration/HospitalityCalibrationV3';
import { computeOutputs } from './engineMapping';
import {
  digestOfObservationRecord,
  HOSPITALITY_ENGINE_ID,
  HOSPITALITY_ENGINE_VERSION,
  HOSPITALITY_INPUT_FIELDS,
  HOSPITALITY_OBSERVATION_SCHEMA,
  type HospitalityInputField,
  type HospitalityObservationRecord,
  type InputObservation,
  type SourceDocument,
} from './hospitalityObservation';
import { calibrationDigest } from './validation';

export interface FixtureSpec {
  readonly recordId: string;
  readonly businessModel: string;
  readonly periodStart: string;
  readonly periodEnd: string;
  readonly fiscalYear: string;
  readonly values: Partial<Record<HospitalityInputField, number>>;
}

const UNIT: Readonly<Record<HospitalityInputField, string>> = Object.freeze({
  occupancy: '%',
  revpar: 'INR/room',
  revparGrowth: '%',
  gopMargin: '%',
  ebitdaMargin: '%',
  feeMix: '%',
  demandQualityMix: '%',
  debtEbitda: 'x',
  roic: '%',
});

const METRIC: Readonly<Record<HospitalityInputField, string>> = Object.freeze({
  occupancy: 'HM-005-occupancy',
  revpar: 'HM-007-revpar',
  revparGrowth: 'HM-009-revpar-growth',
  gopMargin: 'HM-008-gop',
  ebitdaMargin: 'HM-011-ebitda-margin',
  feeMix: 'HM-010-fee-mix',
  demandQualityMix: 'demand-quality-bands',
  debtEbitda: 'HM-003-leverage',
  roic: 'HM-012-roic',
});

/** Build a synthetic but structurally complete record, with its output computed rather than typed in. */
export function buildFixtureRecord(
  spec: FixtureSpec,
  documents: readonly SourceDocument[],
  calibration: HospitalityCalibrationProfileV3,
): HospitalityObservationRecord {
  const primary = documents[0];
  const inputs: InputObservation[] = [];
  const decisions: HospitalityObservationRecord['decisions'][number][] = [];

  for (const field of HOSPITALITY_INPUT_FIELDS) {
    const value = spec.values[field];
    if (value === undefined) {
      decisions.push({
        field,
        presence: 'NOT_APPLICABLE',
        reason: 'NOT_REPORTED',
        note: 'fixture: input deliberately absent to exercise the NA path',
      });
      inputs.push({
        field,
        metricId: METRIC[field],
        unit: UNIT[field],
        observation: {
          value: null,
          presence: 'NOT_APPLICABLE',
          reason: 'NOT_REPORTED',
          source: { kind: 'FILING', ref: primary.docId },
          periodEnd: spec.periodEnd,
        },
      });
      continue;
    }
    inputs.push({
      field,
      metricId: METRIC[field],
      unit: UNIT[field],
      observation: present(value, { kind: 'FILING', ref: primary.docId }, { periodEnd: spec.periodEnd, filingRef: primary.docId, note: 'fixture value' }),
    });
  }

  const skeleton = {
    schema: HOSPITALITY_OBSERVATION_SCHEMA,
    recordId: spec.recordId,
    engineId: HOSPITALITY_ENGINE_ID,
    engineVersion: HOSPITALITY_ENGINE_VERSION,
    calibrationDigest: calibrationDigest(calibration),
    issuer: {
      lei: 'SYNTHETICFIXTURE0001',
      issuerId: 'FIXTURE-ONLY',
      legalName: 'Synthetic Fixture Issuer (not a real company)',
      sector: 'Hospitality' as const,
      subSegment: 'fixture',
      businessModel: spec.businessModel,
      reportingCurrency: 'INR',
      identitySourceRef: { kind: 'FILING' as const, ref: primary.docId },
      identityVerifiedAt: '2026-12-04',
      identityVerifiedBy: 'W11-DF self-test',
    },
    period: {
      fiscalYear: spec.fiscalYear,
      periodStart: spec.periodStart,
      periodEnd: spec.periodEnd,
      periodEndKind: 'MONTH_END' as const,
      months: 12,
      basis: 'AS_FILED' as const,
      filingRef: primary.docId,
    },
    documents,
    inputs,
    decisions,
    synthetic: true as const,
  };

  const outputs = computeOutputs({ ...skeleton, outputs: { pillars: {}, composite: 0, notApplicable: [], inputDigest: '' }, audit: {} } as unknown as HospitalityObservationRecord, calibration);

  const record = {
    ...skeleton,
    outputs,
    audit: { sampled: false, status: 'NOT_SAMPLED' as const, auditedAt: null, auditedBy: null, agreementPercent: null, findings: [] },
  } as Omit<HospitalityObservationRecord, 'digest'>;

  return { ...record, digest: digestOfObservationRecord(record) } as HospitalityObservationRecord;
}
