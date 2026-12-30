/**
 * W11 — prepare a certified engine execution from W10 qualification.
 *
 * This file decides *whether* an engine may run and *with what inputs*, and publishes the lineage for both. It
 * executes nothing. The input set is exactly the fields W10 resolved for the engine — no more.
 *
 * Two rules are structural here, not advisory:
 *
 *   1. A field reaches the engine only if its qualification outcome is `RESOLVED`. A `MAPPED` label, a calibration
 *      band that happens to fit, or a same-named dataset column are not sufficient and are never consulted.
 *   2. The engine must be the one certified for the issuer's own sector family. An issuer is never executed against
 *      a second engine because its inputs "look close enough".
 */
import { createHash } from 'node:crypto';

import type { DatasetContent } from '../fundamentals/types';
import { TRACKED_ENGINE_PROFILES, canonicalJson, getEngineProfile, qualifyIssuerToEngines } from '../qualification';
import type { EngineQualification, EngineQualificationProfile, FieldQualification, QualificationPolicy } from '../qualification/types';
import type {
  EngineExecutionPlan,
  EngineInputLine,
  ExecutionRefusal,
  ExecutionRefusalCode,
  OmittedInput,
} from './types';

export function sha256(value: string): string {
  return createHash('sha256').update(value).digest('hex');
}

/** Digest over the exact dataset content this module reads — distinct from the manifest's governed digest. */
export function datasetContentDigest(content: DatasetContent): string {
  return `sha256:${sha256(canonicalJson(content))}`;
}

function refusal(
  code: ExecutionRefusalCode,
  detail: string,
  extra: Partial<Omit<ExecutionRefusal, 'code' | 'detail'>> = {},
): ExecutionRefusal {
  return Object.freeze({
    code,
    detail,
    issuerId: extra.issuerId ?? null,
    holdingIndex: extra.holdingIndex ?? null,
    engineId: extra.engineId ?? null,
    qualificationState: extra.qualificationState ?? null,
    fieldRefusals: Object.freeze([...(extra.fieldRefusals ?? [])]),
  });
}

export function refused(code: ExecutionRefusalCode, detail: string, extra: Partial<Omit<ExecutionRefusal, 'code' | 'detail'>> = {}): EngineExecutionPlan {
  return Object.freeze({ kind: 'REFUSED' as const, refusal: refusal(code, detail, extra) });
}

const ISO_DATE = /^\d{4}-\d{2}-\d{2}(T\d{2}:\d{2}:\d{2}(\.\d+)?Z?)?$/;

export function isValidIsoDate(value: unknown): value is string {
  return typeof value === 'string' && ISO_DATE.test(value) && !Number.isNaN(Date.parse(value));
}

function inputLine(field: FieldQualification): EngineInputLine {
  const evidence = field.evidence;
  return Object.freeze({
    field: field.field,
    requirement: field.requirement,
    mappingStatus: field.status,
    value: field.value as number | string | boolean,
    unit: field.unit,
    transformation: field.transformation,
    periodEnd: evidence?.periodEnd ?? null,
    statementScope: evidence?.statementScope ?? null,
    basis: evidence?.basis ?? null,
    presence: evidence?.presence ?? null,
    sourceRef: evidence?.source?.ref ?? null,
    filingRef: evidence?.filingRef ?? null,
    sourceClass: evidence?.sourceClass ?? null,
  });
}

function isBlockingField(field: FieldQualification): boolean {
  if (field.requirement === 'REQUIRED') {
    // WAIVED is satisfied-with-disclosure at qualification (governance registry); execution preparation
    // mirrors that rule and carries the field to the scorer as a declared waiver, never as a value.
    return field.outcome !== 'RESOLVED' && field.outcome !== 'NOT_APPLICABLE' && field.outcome !== 'WAIVED';
  }
  if (field.requirement === 'CONDITIONAL') {
    return (
      field.outcome !== 'RESOLVED' &&
      field.outcome !== 'OPTIONAL_ABSENT' &&
      field.outcome !== 'NOT_APPLICABLE' &&
      field.outcome !== 'NOT_EVALUATED'
    );
  }
  return false;
}

function blockingFields(engine: EngineQualification): readonly { field: string; outcome: string; codes: readonly string[] }[] {
  return engine.fields
    .filter(isBlockingField)
    .map((field) => Object.freeze({ field: field.field, outcome: field.outcome, codes: field.codes }));
}

export interface PrepareInput {
  readonly content: DatasetContent;
  readonly issuerId: string;
  readonly asOf: string;
  /** Optional explicit engine; when omitted the engine certified for the issuer's sector is used. */
  readonly engineId?: string;
  readonly policy?: Partial<QualificationPolicy>;
  /** Optional qualification profiles override (mirrors `QualificationRequest.profiles`; defaults to `TRACKED_ENGINE_PROFILES`). */
  readonly profiles?: readonly EngineQualificationProfile[];
  /** A digest the caller believes describes this dataset; a mismatch is refused. */
  readonly expectedDatasetDigest?: string | null;
}

/**
 * Decide whether `issuerId` may be executed against an engine, and with which inputs.
 *
 * Pure and clock-free: the caller supplies `asOf`. No engine runs here, so a refusal cannot carry a score.
 */
export function prepareEngineExecution(input: PrepareInput): EngineExecutionPlan {
  const { content, issuerId, asOf } = input;

  if (!isValidIsoDate(asOf)) {
    return refused('EVALUATION_CLOCK_INVALID', `asOf must be an ISO date/timestamp; received ${String(asOf)}`);
  }

  const contentDigest = datasetContentDigest(content);
  if (input.expectedDatasetDigest !== undefined && input.expectedDatasetDigest !== null && input.expectedDatasetDigest !== contentDigest) {
    return refused(
      'DATASET_DIGEST_MISMATCH',
      `The dataset content read hashes to ${contentDigest}, which is not the pinned digest ${input.expectedDatasetDigest}.`,
      { issuerId },
    );
  }

  const issuer = content.issuers.find((candidate) => candidate.issuerId === issuerId);
  if (issuer === undefined) {
    return refused('ISSUER_NOT_IN_DATASET', `Issuer '${issuerId}' is not present in the dataset roster; no financial evidence exists for it.`, { issuerId });
  }

  /*
   * `W12 DEP-9` — an issuer whose sector is a governed absence state cannot run a sector engine.
   * Refused by name, before any profile lookup; an unmeasurable holding is never executed and never
   * treated as a zero or as "the closest engine".
   *
   * Ordering note (conflict resolution at the PR #699 merge): this guard is `main`'s and must stay
   * FIRST. It is what narrows `issuer.sector` from `IssuerSector` (`SectorName | 'UNCLASSIFIED' | null`)
   * to `SectorName` for every later use, so the sector lookup below receives a non-nullable string.
   * Swapping the two would reintroduce the null/UNCLASSIFIED comparison.
   */
  if (issuer.sector === null || issuer.sector === 'UNCLASSIFIED') {
    return refused(
      'SECTOR_UNMEASURABLE',
      `Issuer '${issuerId}' carries ${issuer.sector === null ? 'null (an undecided absence)' : 'UNCLASSIFIED (an owner-ratified absence)'} as its sector. ` +
        'Governed absence is admitted to the dataset and reported as unmeasurable, but no certified engine is registered for it and none is run.',
      { issuerId },
    );
  }

  /*
   * The branch's explicit-profile override. `input.profiles` is an additive parameter that did not
   * exist on `main`; when supplied it is consulted instead of the registry, and it is consulted
   * AFTER the absence guard above so an unmeasurable issuer cannot be rescued by a caller-supplied
   * profile for a sector it does not have.
   */
  const customProfiles = input.profiles;
  const profile =
    customProfiles !== undefined
      ? (input.engineId === undefined
          ? customProfiles.find((candidate) => candidate.sectorFamily === issuer.sector)
          : customProfiles.find((candidate) => candidate.engineId === input.engineId))
      : input.engineId === undefined
        ? getEngineProfileForSector(issuer.sector)
        : getEngineProfile(input.engineId);
  if (profile === undefined) {
    if (input.engineId === undefined) {
      return refused('NO_ENGINE_FOR_SECTOR', `No certified engine is registered for sector '${issuer.sector}'.`, { issuerId });
    }
    return refused('ENGINE_NOT_CERTIFIED', `'${input.engineId}' is not a certified engine id.`, { issuerId, engineId: input.engineId });
  }
  if (profile.sectorFamily !== issuer.sector) {
    return refused(
      'ENGINE_NOT_APPLICABLE',
      `${profile.engineId} is certified for ${profile.sectorFamily}; the issuer's sector is ${issuer.sector}. An engine is never run on another sector's inputs.`,
      { issuerId, engineId: profile.engineId },
    );
  }

  // Banking V3 is standalone-only; an explicit conflicting policy is refused.
  const bankingV3 = profile.engineId === 'sector.banking' && profile.engineVersion === '3.0.0';
  if (bankingV3 && input.policy?.requiredStatementScope !== undefined && input.policy.requiredStatementScope !== 'STANDALONE') {
    return refused('ENGINE_INPUT_UNAUTHORIZED', 'Banking V3 requires standalone scope; consolidated substitution is refused.', {issuerId, engineId:profile.engineId});
  }
  const qualificationPolicy = bankingV3 ? {...input.policy, requiredStatementScope:'STANDALONE' as const} : input.policy;

  let engine: EngineQualification;
  let report: ReturnType<typeof qualifyIssuerToEngines>;
  try {
    report = qualifyIssuerToEngines({
      content,
      issuerId,
      asOf,
      engineIds: [profile.engineId],
      ...(customProfiles === undefined ? {} : { profiles: customProfiles }),
      ...(qualificationPolicy === undefined ? {} : { policy: qualificationPolicy }),
    });
    const found = report.engines.find((candidate) => candidate.engineId === profile.engineId);
    if (found === undefined) {
      return refused('ENGINE_NOT_CERTIFIED', `${profile.engineId} was not evaluated by the qualification.`, { issuerId, engineId: profile.engineId });
    }
    engine = found;
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    return refused('QUALIFICATION_NOT_QUALIFIED', `The qualification refused to evaluate this issuer: ${message}`, {
      issuerId,
      engineId: profile.engineId,
    });
  }

  if (engine.state !== 'QUALIFIED') {
    return refused(
      'QUALIFICATION_NOT_QUALIFIED',
      `W10 qualification returned ${engine.state} for ${profile.engineId} at ${report.periodEnd ?? 'no evidenced period'}: ${engine.codes.join(', ') || 'no engine code'}.`,
      {
        issuerId,
        engineId: profile.engineId,
        qualificationState: engine.state,
        fieldRefusals: blockingFields(engine),
      },
    );
  }

  const requiredUnresolved = blockingFields(engine);
  if (requiredUnresolved.length > 0) {
    return refused(
      'ENGINE_INPUT_UNAUTHORIZED',
      `${profile.engineId} reported QUALIFIED with ${requiredUnresolved.length} unresolved required input(s); the execution path refuses the contradiction.`,
      { issuerId, engineId: profile.engineId, qualificationState: engine.state, fieldRefusals: requiredUnresolved },
    );
  }

  const unsafeNotApplicable = engine.fields
    .filter((field) => field.requirement === 'REQUIRED' && field.outcome === 'NOT_APPLICABLE')
    .filter((field) => {
      const mapping = profile.fields.find((candidate) => candidate.field === field.field);
      if (mapping === undefined || mapping.applicability.kind === 'ALWAYS') return true;
      // Only a v3.0.0 scorer can be told that a field is absent for a reason other than the issuer's subsegment.
      if (mapping.applicability.kind !== 'SUBSECTOR' && profile.engineVersion !== '3.0.0') return true;
      return mapping.applicability.engineOmissionSafety !== 'SAFE_RENORM_OR_IGNORED';
    });
  if (unsafeNotApplicable.length > 0) {
    return refused(
      'ENGINE_INPUT_UNAUTHORIZED',
      `${profile.engineId} resolved required input(s) [${unsafeNotApplicable.map((field) => field.field).join(', ')}] to NOT_APPLICABLE, which cannot be safely omitted on v${profile.engineVersion} without triggering neutral defaults, NaN arithmetic, or errors (CR-5).`,
      {
        issuerId,
        engineId: profile.engineId,
        qualificationState: engine.state,
        fieldRefusals: unsafeNotApplicable.map((field) => Object.freeze({ field: field.field, outcome: field.outcome, codes: field.codes })),
      },
    );
  }

  const resolved = engine.fields.filter((field) => field.outcome === 'RESOLVED');
  const inputs: Record<string, number | string | boolean> = {};
  const inputLineage: EngineInputLine[] = [];
  for (const field of resolved) {
    if (field.requirement === 'DECLARED_UNUSED') continue;
    const value = field.value;
    if ((typeof value !== 'number' && typeof value !== 'string' && typeof value !== 'boolean') || (typeof value === 'number' && !Number.isFinite(value))) {
      return refused(
        'ENGINE_INPUT_UNAUTHORIZED',
        `${field.field} resolved to ${String(value)}; only a finite number, string or boolean may reach an engine.`,
        { issuerId, engineId: profile.engineId, qualificationState: engine.state },
      );
    }
    inputs[field.field] = value;
    inputLineage.push(inputLine(field));
  }

  const waivedFields = engine.fields
    .filter((field) => field.outcome === 'WAIVED')
    .map((field) => field.field);
  // Earlier versions are not told, and their digests must not change.
  const notApplicableFields =
    profile.engineVersion !== '3.0.0'
      ? []
      : engine.fields
          .filter((field) => field.requirement === 'REQUIRED' && field.outcome === 'NOT_APPLICABLE')
          .map((field) => field.field)
          .sort();
  const omittedInputs: OmittedInput[] = engine.fields
    .filter((field) => field.outcome !== 'RESOLVED')
    .map((field) =>
      Object.freeze({
        field: field.field,
        requirement: field.requirement,
        mappingStatus: field.status,
        outcome: field.outcome,
        codes: field.codes,
      }),
    );

  const inputDigest = `sha256:${sha256(
    canonicalJson({
      engineId: profile.engineId,
      engineVersion: profile.engineVersion,
      calibrationVersion: profile.calibrationVersion,
      periodEnd: report.periodEnd,
      statementScope: report.statementScope,
      inputs,
      // A waived preparation is a different execution than an identical-valued unwaived one; the digest
      // says so. Absent when nothing was waived, keeping unwaived digests byte-identical.
      ...(waivedFields.length === 0 ? {} : { waivedFields }),
      ...(notApplicableFields.length === 0 ? {} : { notApplicableFields }),
    }),
  )}`;

  return Object.freeze({
    kind: 'PREPARED' as const,
    engineId: profile.engineId,
    ies: profile.ies,
    sectorFamily: profile.sectorFamily,
    engineVersion: profile.engineVersion,
    calibrationVersion: profile.calibrationVersion,
    periodEnd: report.periodEnd,
    statementScope: report.statementScope,
    mappingDigest: report.mappingDigest,
    mappingVersion: report.mappingVersion,
    policyVersion: report.policyVersion,
    qualificationDigest: `sha256:${sha256(canonicalJson(report))}`,
    qualificationState: engine.state,
    inputDigest,
    requestId: `w11-${inputDigest.slice('sha256:'.length, 'sha256:'.length + 24)}`,
    inputs: Object.freeze(inputs),
    inputLineage: Object.freeze(inputLineage),
    omittedInputs: Object.freeze(omittedInputs),
    ...(waivedFields.length === 0 ? {} : { waivedFields: Object.freeze(waivedFields) }),
    ...(notApplicableFields.length === 0 ? {} : { notApplicableFields: Object.freeze(notApplicableFields) }),
  });
}

function getEngineProfileForSector(sector: string) {
  // A sector maps to exactly one certified engine; an unknown sector resolves to nothing rather than to a guess.
  return TRACKED_ENGINE_PROFILES.find((profile) => profile.sectorFamily === sector);
}
