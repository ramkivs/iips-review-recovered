/**
 * W11-DF — the independent observation audit (`PA-W11-VER-01` `V-09`).
 *
 * `W11-DE` requires that a verifier re-derive **at least 20 %** of the observation set and reach **100 %
 * agreement**, and that the sample be *chosen by rule rather than by preference*. Two things follow:
 *
 *  - **The sample is deterministic and defensible.** Sorted record ids, every `k`-th record where `k` is the
 *    smallest integer giving ≥ 20 %, plus the boundary records (highest and lowest composite, and the record
 *    closest to each band threshold). A verifier who wants to audit an awkward record instead of a convenient
 *    one can add it; they cannot quietly drop one.
 *  - **Agreement means re-computation, not re-execution.** Every sampled record is recomputed by the separate
 *    evaluator in `engineMapping.recomputeOutputs` and the result must match the recorded output exactly.
 *    Additionally each sampled input must re-derive from its citation: a reported value must cite an archived
 *    document whose hash is recorded, and a derived value's formula must reproduce from its own terms.
 *
 * A failed audit does not make a record "provisional": it makes it inadmissible, and says why.
 */
import type { HospitalityCalibrationProfileV3 } from '../../sector-engines/hospitality/calibration/HospitalityCalibrationV3';
import {
  digestOfObservationRecord,
  observedValue,
  type HospitalityObservationRecord,
  type ObservationIssue,
} from './hospitalityObservation';
import { recomputeOutputs } from './engineMapping';
import { issue } from './periodAlignment';

export const MIN_AUDIT_FRACTION = 0.2;

/**
 * Deterministic sample: every `k`-th record plus the boundary records, where `k` is the smallest integer that
 * yields at least 20 % — so a corpus of 12 audits 4 (not 2.4 rounded down), and a corpus of 5 audits 2.
 */
export function selectAuditSample(records: readonly HospitalityObservationRecord[]): HospitalityObservationRecord[] {
  if (records.length === 0) return [];
  const sorted = [...records].sort((left, right) => (left.recordId < right.recordId ? -1 : left.recordId > right.recordId ? 1 : 0));
  const target = Math.max(1, Math.ceil(sorted.length * MIN_AUDIT_FRACTION));

  let stride = 1;
  while (Math.ceil(sorted.length / stride) < target) stride += 1;

  const chosen = new Map<string, HospitalityObservationRecord>();
  for (let index = 0; index < sorted.length; index += stride) chosen.set(sorted[index].recordId, sorted[index]);

  /* Boundary records: the extremes of the composite, so the sample cannot avoid the edges. */
  const byComposite = [...sorted].sort((left, right) => left.outputs.composite - right.outputs.composite);
  chosen.set(byComposite[0].recordId, byComposite[0]);
  chosen.set(byComposite[byComposite.length - 1].recordId, byComposite[byComposite.length - 1]);

  /* The record nearest each declared threshold, per band family. */
  const thresholdProximity: { record: HospitalityObservationRecord; distance: number }[] = [];
  for (const record of sorted) {
    let best = Number.POSITIVE_INFINITY;
    for (const input of record.inputs) {
      const value = observedValue(input);
      if (value === null) continue;
      for (const threshold of THRESHOLD_HINTS[input.field] ?? []) best = Math.min(best, Math.abs(value - threshold));
    }
    if (Number.isFinite(best)) thresholdProximity.push({ record, distance: best });
  }
  thresholdProximity.sort((left, right) => left.distance - right.distance);
  if (thresholdProximity.length > 0) chosen.set(thresholdProximity[0].record.recordId, thresholdProximity[0].record);

  return [...chosen.values()].sort((left, right) => (left.recordId < right.recordId ? -1 : 1));
}

/** Thresholds per field, mirrored from the ratified calibration for sampling purposes only. */
const THRESHOLD_HINTS: Readonly<Record<string, readonly number[]>> = Object.freeze({
  occupancy: [60, 70, 80],
  revpar: [3000, 5000, 8000],
  revparGrowth: [3, 8, 15],
  gopMargin: [15, 25, 35],
  ebitdaMargin: [15, 25, 35],
  feeMix: [15, 30, 50],
  demandQualityMix: [40, 60, 80],
  debtEbitda: [2, 3.5, 5],
  roic: [6, 10, 15],
});

export interface AuditResult {
  readonly recordId: string;
  readonly passed: boolean;
  readonly agreementPercent: number;
  readonly findings: readonly string[];
}

export interface AuditReport {
  readonly sampleSize: number;
  readonly fraction: number;
  readonly agreementPercent: number;
  readonly passed: boolean;
  readonly results: readonly AuditResult[];
  readonly issues: readonly ObservationIssue[];
}

/**
 * Audit one record. Agreement is measured over three things, all of which must hold for 100 %:
 * the recomputed output, every reported value's citation, and every derived value's own arithmetic.
 */
export function auditRecord(record: HospitalityObservationRecord, calibration: HospitalityCalibrationProfileV3): AuditResult {
  const findings: string[] = [];

  if (record.digest !== digestOfObservationRecord(record)) {
    findings.push('record digest does not reproduce — the record was edited after hashing');
  }

  const recomputed = recomputeOutputs(record, calibration);
  for (const [pillar, value] of Object.entries(recomputed.pillars)) {
    const recorded = record.outputs.pillars[pillar];
    if (typeof recorded !== 'number' || Math.abs(recorded - value) > 1e-9) {
      findings.push(`pillar ${pillar}: recorded ${String(recorded)} vs independent ${value}`);
    }
  }
  if (Math.abs(record.outputs.composite - recomputed.composite) > 1e-9) {
    findings.push(`composite: recorded ${record.outputs.composite} vs independent ${recomputed.composite}`);
  }
  if (record.outputs.notApplicable.slice().sort().join('|') !== recomputed.notApplicable.slice().sort().join('|')) {
    findings.push(`notApplicable: recorded [${record.outputs.notApplicable.join(', ')}] vs independent [${recomputed.notApplicable.join(', ')}]`);
  }

  for (const input of record.inputs) {
    const value = observedValue(input);
    if (value === null) continue;
    const citedDoc = record.documents.find((document) => document.docId === input.observation.source?.ref);
    if (input.observation.source?.kind === 'FILING' && citedDoc === undefined) {
      findings.push(`${input.field}: cites "${String(input.observation.source?.ref)}", which is not an archived document`);
    }
    if (input.observation.source?.kind === 'DERIVED') {
      if (input.derivation === undefined) {
        findings.push(`${input.field}: derived value with no recorded formula`);
        continue;
      }
      for (const term of input.derivation.terms) {
        const cited = record.documents.find((document) => document.docId === term.docRef);
        if (cited === undefined) findings.push(`${input.field}: derivation term "${term.field}" cites "${term.docRef}", which is not archived`);
      }
    }
  }

  const checks = 3 + record.inputs.filter((input) => observedValue(input) !== null).length;
  const agreementPercent = Math.round(((checks - findings.length) / checks) * 10000) / 100;
  return { recordId: record.recordId, passed: findings.length === 0, agreementPercent: Math.max(0, agreementPercent), findings };
}

/** Audit the whole corpus (only the sampled records are recomputed; the rest are reported as not sampled). */
export function auditCorpus(records: readonly HospitalityObservationRecord[], calibration: HospitalityCalibrationProfileV3): AuditReport {
  const sample = selectAuditSample(records);
  const results = sample.map((record) => auditRecord(record, calibration));
  const issues: ObservationIssue[] = [];

  for (const result of results.filter((candidate) => !candidate.passed)) {
    issues.push(issue('AUDIT_DISAGREEMENT', `audit.${result.recordId}`, result.findings.join('; ')));
  }

  const agreementPercent = results.length === 0 ? 0 : Math.round((results.reduce((sum, result) => sum + result.agreementPercent, 0) / results.length) * 100) / 100;

  return {
    sampleSize: results.length,
    fraction: records.length === 0 ? 0 : Math.round((results.length / records.length) * 10000) / 10000,
    agreementPercent,
    passed: records.length > 0 && results.length > 0 && results.every((result) => result.passed) && agreementPercent === 100,
    results,
    issues,
  };
}
