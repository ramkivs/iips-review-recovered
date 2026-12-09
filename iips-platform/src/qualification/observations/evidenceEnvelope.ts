/**
 * W11-EG — the sector-neutral evidence envelope.
 *
 * ## What this is, and what it is not
 *
 * `W11-EF` resolved the `W11-EA` §A7 archive-path conflict for *external bytes*: a document's identity is its
 * SHA-256, so a record stays verifiable after the bytes leave the tree. That module imports nothing but Node
 * builtins and the rights types, so it was already sector-neutral. What remained sector-bound was everything
 * **around** it: `HOSP-DOC-INTAKE-V1`, `HOSP-OBS-V1`, `HOSPITALITY_INPUT_FIELDS`, and the `SECTOR_NOT_HOSPITALITY`
 * gate at `validation.ts` L66/L84.
 *
 * This module separates the two layers that were fused together:
 *
 *  - **the envelope** — what document supports what claim, over what period, at what value and unit, under what
 *    rights, verified how. Sector-neutral, because none of those questions is about a sector;
 *  - **the sector adapter** — which metrics a sector recognises, which unit each carries, what range is
 *    admissible, and what else the sector's own observation schema requires. This module does **not** implement
 *    any adapter beyond declaring the interface. In particular it does **not** implement Auto.
 *
 * ## The rule that keeps this honest
 *
 * An envelope says a claim is *well-formed and sourced*. It never says the claim *satisfies a sector*. That
 * distinction is enforced structurally, not by convention:
 *
 *  - a validated envelope is always paired with a `sectorAcceptance` verdict, and the only two values are
 *    `ACCEPTED_BY_ADAPTER` and `NOT_EVALUATED`;
 *  - when no adapter is registered for the sector, the verdict is `NO_SECTOR_ADAPTER` and `admissible` is
 *    `false`, whatever else the envelope got right;
 *  - the metric must exist in the canonical library **and** be declared by that library for that sector. The
 *    library already carries `sector` on every definition, so `AU_CAPACITY_UTILISATION` cannot be cited as a
 *    Hospitality metric and `HM_REVPAR` cannot be cited as an Auto one. That check is the cross-sector misuse
 *    guard, and it is derived from existing authority rather than invented here.
 *
 * ## Rights and provenance
 *
 * The rights posture is delegated to `W11-EF`'s `evaluateArchiveRights` rather than reimplemented: an absent
 * declaration is UNKNOWN, UNKNOWN is not permission, `OPERATOR_ASSERTED` needs a basis, and the two that matter
 * are literal types — `independentSourceRightsVerification: 'NOT_CLAIMED'` and `redistribution: 'NOT_AUTHORISED'`
 * — so no envelope can promote an operator's word into a rights review or a publication right.
 *
 * `OPERATOR_ASSERTED` is carried forward deliberately as **accountability, not authentication**. It records who
 * said it. It does not corroborate it.
 *
 * ## Sector adapters: implemented, and deliberately empty
 *
 * `SECTOR_ADAPTERS` is a registry with **no production entries**. Hospitality's observation schema is `HOSP-OBS-V1`
 * and its validator is `validateObservation`; wiring it in as an adapter is a migration of a governed schema and
 * is not required to prove the envelope works, so it is left for the tranche that owns that schema. Auto has no
 * observation schema at all (see `docs/integration/W11-EH-SECTOR-NEUTRAL-EVIDENCE-2026-12-08.md` §4), so there is
 * nothing to adapt. A sector with no adapter fails closed with `NO_SECTOR_ADAPTER` — which is the correct answer
 * today for every sector, and remains the correct answer for Auto until its schema is authorised.
 */
import { OPERATING_METRICS, SECTOR_NAMES, type MetricDefinition, type MetricId, type MetricUnit, type SectorName } from '../../investment/contracts/operatingMetrics';
import { evaluateArchiveRights, EXTERNAL_REFERENCE_PREFIX, MIN_EXTERNAL_PRIMARY_BYTES, type ArchiveAcquisitionMethod, type ArchiveRightsEvaluation } from './externalArchive';
import type { SourceRightsDeclaration } from '../../investment/fundamentals/manifest';

/* ------------------------------------------------------------------ */
/* Vocabulary                                                          */
/* ------------------------------------------------------------------ */

export const EVIDENCE_ENVELOPE_SCHEMA = 'IIPS-EVIDENCE-ENVELOPE-V1' as const;

/**
 * Where an envelope stands. Closed.
 *
 * `ADMISSIBLE` is the only passing state, and it still means only "well-formed and sourced". It carries no
 * claim that the envelope satisfies any sector, that an engine may consume it, or that anything is verified.
 */
export const ENVELOPE_STATES = Object.freeze(['ADMISSIBLE', 'REFUSED'] as const);
export type EnvelopeState = (typeof ENVELOPE_STATES)[number];

/**
 * The sector's verdict, kept deliberately separate from the envelope's own state.
 *
 * A well-formed envelope for a sector that has no adapter is `NOT_EVALUATED`, not `ACCEPTED`. Collapsing these
 * two into one boolean is exactly how "evidence arrived" becomes "evidence counts", which is the conflation this
 * tranche exists to prevent.
 */
export const SECTOR_ACCEPTANCE = Object.freeze(['ACCEPTED_BY_ADAPTER', 'NOT_EVALUATED'] as const);
export type SectorAcceptance = (typeof SECTOR_ACCEPTANCE)[number];

export type EnvelopeCode =
  /* shape */
  | 'SCHEMA_UNSUPPORTED'
  | 'SECTOR_UNKNOWN'
  | 'SECTOR_ADAPTER_MISSING'
  | 'ISSUER_UNIDENTIFIED'
  | 'METRIC_UNKNOWN'
  | 'METRIC_NOT_OF_SECTOR'
  | 'OBSERVATION_UNIT_INVALID'
  | 'OBSERVATION_UNIT_MISMATCH'
  | 'OBSERVATION_VALUE_MISSING'
  | 'OBSERVATION_VALUE_NOT_NUMERIC'
  | 'OBSERVATION_VALUE_OUT_OF_RANGE'
  | 'PERIOD_MISSING'
  | 'PERIOD_MALFORMED'
  | 'PERIOD_INVERTED'
  | 'PERIOD_EXCEEDS_TWELVE_MONTHS'
  | 'LOCATOR_MISSING'
  /* source */
  | 'SOURCE_REFERENCE_ABSENT'
  | 'SOURCE_REFERENCE_NOT_EXTERNAL'
  | 'SOURCE_DIGEST_UNRECORDED'
  | 'SOURCE_BYTES_BELOW_FLOOR'
  /* rights and provenance */
  | 'RIGHTS_NOT_ESTABLISHED'
  | 'PROVENANCE_NOT_RECORDED'
  | 'INDEPENDENT_VERIFICATION_CLAIMED'
  | 'REDISTRIBUTION_CLAIMED';

export type EnvelopeSeverity = 'REJECT' | 'WARN';

export interface EnvelopeFinding {
  readonly code: EnvelopeCode;
  readonly path: string;
  readonly detail: string;
  readonly severity: EnvelopeSeverity;
}

const reject = (code: EnvelopeCode, path: string, detail: string): EnvelopeFinding => ({ code, path, detail, severity: 'REJECT' });
const warn = (code: EnvelopeCode, path: string, detail: string): EnvelopeFinding => ({ code, path, detail, severity: 'WARN' });

/* ------------------------------------------------------------------ */
/* The envelope                                                        */
/* ------------------------------------------------------------------ */

/** An accounting period, identified the way the platform already identifies one: by its two ends. */
export interface EnvelopePeriod {
  /** `YYYY-MM-DD`, inclusive. */
  readonly start: string;
  /** `YYYY-MM-DD`, inclusive. */
  readonly end: string;
}

/**
 * What a document establishes, stated as a value with a unit over a period.
 *
 * `value` is a number because a governed metric is a number. The `unit` is the metric's own unit and must agree
 * with the canonical definition — a value expressed in a different unit is not the same claim, so it is refused
 * rather than converted. Conversion is a derivation, and a derivation needs its own record.
 */
export interface EnvelopeObservation {
  readonly metricId: MetricId | string;
  readonly unit: MetricUnit | string;
  readonly value: number | null;
  readonly period: EnvelopePeriod | null;
  /** Where in the document the value is printed: page, note, table. A reviewer must be able to check it. */
  readonly locator: string;
}

/** The external document the observation rests on. All metadata; no bytes. */
export interface EnvelopeSource {
  /** `external:`-prefixed path relative to the configured archive root. Never an absolute path. */
  readonly externalRef: string;
  /** SHA-256 of the actual source bytes, 64 lower-case hex. Recomputed and checked by `W11-EF`. */
  readonly sha256: string;
  readonly bytes: number;
  /** How the operator obtained the file. Closed vocabulary; there is no automated member. */
  readonly acquisitionMethod: ArchiveAcquisitionMethod | string;
  readonly capturedAt: string;
  /** Free-text description of how the capture was made, e.g. "saved from IR page, 2026-12-08". */
  readonly captureProvenance: string;
}

export interface EvidenceEnvelope {
  readonly schema: typeof EVIDENCE_ENVELOPE_SCHEMA;
  readonly sector: SectorName | string;
  readonly issuer: { readonly issuerId: string; readonly legalName: string };
  readonly observation: EnvelopeObservation;
  readonly source: EnvelopeSource;
  readonly rights: SourceRightsDeclaration | null | undefined;
}

/* ------------------------------------------------------------------ */
/* Sector adapters                                                     */
/* ------------------------------------------------------------------ */

/**
 * What a sector must supply before an envelope can be judged admissible *for that sector*.
 *
 * `assertObservationAdmissible` is the adapter's own validator — the sector-specific schema. The envelope checks
 * everything that is not about a sector; the adapter checks everything that is. Keeping the second function
 * empty for a sector is how that sector stays closed rather than silently permissive.
 */
export interface SectorEvidenceAdapter {
  readonly sector: SectorName;
  /** The sector's observation schema id, so an envelope can name which schema judged it. */
  readonly observationSchema: string;
  /** Metric ids this sector recognises. Must be a subset of the canonical library, checked at registration. */
  readonly metricIds: readonly MetricId[];
  /** Additional sector-specific validation. Returns rejection reasons; empty means the adapter is satisfied. */
  readonly assertObservationAdmissible: (envelope: EvidenceEnvelope) => readonly string[];
}

/**
 * Registered adapters, keyed by sector.
 *
 * **Empty on purpose.** No sector has an adapter in this tranche: Hospitality's governed schema is `HOSP-OBS-V1`
 * and migrating it here is a separate decision, and Auto has no observation schema at all. Registering an adapter
 * is therefore the point at which a sector becomes evaluable, and it is an act that must be authorised rather
 * than a place to paste a schema that happens to compile.
 */
export const SECTOR_ADAPTERS: ReadonlyMap<SectorName, SectorEvidenceAdapter> = new Map<SectorName, SectorEvidenceAdapter>();

/** Look up an adapter. Absence is a fact to report, not an error to swallow. */
export function adapterFor(sector: string): SectorEvidenceAdapter | null {
  return SECTOR_ADAPTERS.get(sector as SectorName) ?? null;
}

/* ------------------------------------------------------------------ */
/* Validation                                                          */
/* ------------------------------------------------------------------ */

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;
const SHA256_HEX = /^[0-9a-f]{64}$/;

/** Whole days in a period, inclusive of both ends. Used only to bound a period, never to align one. */
function daysBetween(start: string, end: string): number {
  const a = Date.parse(`${start}T00:00:00Z`);
  const b = Date.parse(`${end}T00:00:00Z`);
  return Math.round((b - a) / 86_400_000) + 1;
}

export interface EnvelopeEvaluation {
  /** `ADMISSIBLE` means well-formed and sourced. It never means "satisfies the sector". */
  readonly state: EnvelopeState;
  /** The sector's verdict, always reported alongside the state and never merged into it. */
  readonly sectorAcceptance: SectorAcceptance;
  readonly findings: readonly EnvelopeFinding[];
  /** Which sector adapter judged this, or `null` when none exists. */
  readonly judgedBy: string | null;
  /** Echoed so a reader never has to reconstruct it: this envelope is not a sector acceptance. */
  readonly satisfiesSector: false;
  /**
   * The only field a consumer may gate on. True **only** when the envelope is well-formed *and* a sector adapter
   * accepted it. `state` alone is never sufficient, and this field exists so that a caller cannot mistake
   * "the record is well-made" for "the record may be used".
   */
  readonly usable: boolean;
}

/**
 * Validate an envelope.
 *
 * Order is deliberate: sector, then metric, then unit, then value, then period, then source, then rights. Cheap
 * structural refusals come before anything that would look like a judgment about the evidence itself, so an
 * operator fixing a malformed record is told the shape is wrong before being told the claim is unsupported.
 *
 * The `sectorAcceptance` verdict is computed **after** the envelope's own state, from the adapter registry. An
 * envelope can therefore be `ADMISSIBLE` and still carry `NOT_EVALUATED` — the ordinary case today — and a caller
 * that reads only `state` cannot mistake one for the other because `satisfiesSector` is the literal `false`.
 */
export function validateEvidenceEnvelope(envelope: EvidenceEnvelope): EnvelopeEvaluation {
  const findings: EnvelopeFinding[] = [];

  /* 0. Schema. */
  if (envelope === null || typeof envelope !== 'object') {
    return {
      state: 'REFUSED',
      sectorAcceptance: 'NOT_EVALUATED',
      findings: [reject('SCHEMA_UNSUPPORTED', 'schema', 'no envelope was supplied')],
      judgedBy: null,
      satisfiesSector: false,
      usable: false,
    };
  }
  if (envelope.schema !== EVIDENCE_ENVELOPE_SCHEMA) {
    findings.push(reject('SCHEMA_UNSUPPORTED', 'schema', `"${String(envelope.schema)}" is not ${EVIDENCE_ENVELOPE_SCHEMA}`));
  }

  /* 1. Sector — must be one the platform actually has. */
  const sectorKnown = (SECTOR_NAMES as readonly string[]).includes(String(envelope.sector));
  if (!sectorKnown) {
    findings.push(reject('SECTOR_UNKNOWN', 'sector', `"${String(envelope.sector)}" is not one of the ${SECTOR_NAMES.length} governed sectors`));
  }

  /* 2. Issuer — an envelope with no issuer is an assertion about nobody. */
  if (
    envelope.issuer === null ||
    typeof envelope.issuer !== 'object' ||
    typeof envelope.issuer.issuerId !== 'string' ||
    envelope.issuer.issuerId.trim().length === 0 ||
    typeof envelope.issuer.legalName !== 'string' ||
    envelope.issuer.legalName.trim().length === 0
  ) {
    findings.push(reject('ISSUER_UNIDENTIFIED', 'issuer', 'the envelope names no identified issuer'));
  }

  /* 3. Metric — must exist, and must be the sector's own metric.
   *
   * This is the cross-sector misuse guard. The canonical library already tags every definition with its sector,
   * so asserting the metric belongs to the envelope's sector is a check against existing authority rather than a
   * rule invented here. It is also the reason an Auto envelope cannot cite `HM_REVPAR` and a Hospitality envelope
   * cannot cite `AU_CAPACITY_UTILISATION`.
   */
  const observation = envelope.observation;
  const metric = typeof observation?.metricId === 'string' ? OPERATING_METRICS[observation.metricId as MetricId] : undefined;
  if (metric === undefined) {
    findings.push(reject('METRIC_UNKNOWN', 'observation.metricId', `"${String(observation?.metricId)}" is not in the canonical metric library`));
  } else if (sectorKnown && metric.sector !== envelope.sector) {
    findings.push(
      reject(
        'METRIC_NOT_OF_SECTOR',
        'observation.metricId',
        `${metric.id} is a ${metric.sector} metric; the envelope declares ${String(envelope.sector)} — a metric does not travel between sectors by being cited`,
      ),
    );
  }

  /* 4. Unit — must agree with the canonical definition. A conversion is a derivation; it is not done here. */
  if (metric !== undefined) {
    if (typeof observation.unit !== 'string' || observation.unit.trim().length === 0) {
      findings.push(reject('OBSERVATION_UNIT_INVALID', 'observation.unit', 'no unit was recorded'));
    } else if (observation.unit !== metric.unit) {
      findings.push(
        reject(
          'OBSERVATION_UNIT_MISMATCH',
          'observation.unit',
          `${metric.id} is defined in ${metric.unit}, the envelope says ${observation.unit} — a value in another unit is a different claim`,
        ),
      );
    }
  }

  /* 5. Value — a number, inside the metric's own admissibility range. */
  if (observation?.value === null || observation?.value === undefined) {
    findings.push(reject('OBSERVATION_VALUE_MISSING', 'observation.value', 'no value was recorded; a missing value is not zero'));
  } else if (typeof observation.value !== 'number' || !Number.isFinite(observation.value)) {
    findings.push(reject('OBSERVATION_VALUE_NOT_NUMERIC', 'observation.value', `"${String(observation.value)}" is not a finite number`));
  } else if (metric !== undefined) {
    const { min, max } = metric.range;
    if ((min !== null && observation.value < min) || (max !== null && observation.value > max)) {
      findings.push(
        reject(
          'OBSERVATION_VALUE_OUT_OF_RANGE',
          'observation.value',
          `${observation.value} lies outside ${metric.id}'s admissible range [${String(min)}, ${String(max)}] ${metric.unit}`,
        ),
      );
    }
  }

  /* 6. Period — present, well-formed, ordered, and not longer than a year.
   *
   * Twelve months is the outer bound only. It is NOT an alignment rule: whether two periods are comparable is
   * the sector schema's business, and it is exactly the check that `W11-DZ` found Maruti's 80.7% failing when a
   * capacity figure dated after the period end was divided by production. Nothing here substitutes for it.
   */
  const period = observation?.period;
  if (period === null || period === undefined) {
    findings.push(reject('PERIOD_MISSING', 'observation.period', 'no period was recorded; a value outside a period cannot be checked'));
  } else if (
    typeof period.start !== 'string' ||
    typeof period.end !== 'string' ||
    !ISO_DATE.test(period.start) ||
    !ISO_DATE.test(period.end) ||
    Number.isNaN(Date.parse(`${period.start}T00:00:00Z`)) ||
    Number.isNaN(Date.parse(`${period.end}T00:00:00Z`))
  ) {
    findings.push(reject('PERIOD_MALFORMED', 'observation.period', `"${String(period.start)}"–"${String(period.end)}" is not two ISO dates`));
  } else if (Date.parse(`${period.start}T00:00:00Z`) > Date.parse(`${period.end}T00:00:00Z`)) {
    findings.push(reject('PERIOD_INVERTED', 'observation.period', 'the period ends before it begins'));
  } else {
    const days = daysBetween(period.start, period.end);
    if (days > 366) {
      findings.push(reject('PERIOD_EXCEEDS_TWELVE_MONTHS', 'observation.period', `${days} days is longer than a fiscal year`));
    }
  }

  /* 7. Locator — a reviewer must be able to find the number in the document. */
  if (typeof observation?.locator !== 'string' || observation.locator.trim().length === 0) {
    findings.push(reject('LOCATOR_MISSING', 'observation.locator', 'no page or table locator was recorded'));
  }

  /* 8. Source — the external reference, the digest, the size. The bytes themselves live outside the tree. */
  const source = envelope.source;
  if (source === null || typeof source !== 'object') {
    findings.push(reject('SOURCE_REFERENCE_ABSENT', 'source', 'the envelope cites no source document'));
  } else {
    if (typeof source.externalRef !== 'string' || !source.externalRef.startsWith(EXTERNAL_REFERENCE_PREFIX)) {
      findings.push(
        reject(
          'SOURCE_REFERENCE_NOT_EXTERNAL',
          'source.externalRef',
          `a source reference must start with "${EXTERNAL_REFERENCE_PREFIX}"; a bare path would be read as repository-relative`,
        ),
      );
    }
    if (typeof source.sha256 !== 'string' || !SHA256_HEX.test(source.sha256)) {
      findings.push(reject('SOURCE_DIGEST_UNRECORDED', 'source.sha256', `"${String(source.sha256)}" is not 64 lower-case hex characters`));
    }
    if (typeof source.bytes !== 'number' || !Number.isInteger(source.bytes) || source.bytes < MIN_EXTERNAL_PRIMARY_BYTES) {
      findings.push(
        reject(
          'SOURCE_BYTES_BELOW_FLOOR',
          'source.bytes',
          `${String(source.bytes)} bytes is below the ${MIN_EXTERNAL_PRIMARY_BYTES}-byte floor, or not recorded at all`,
        ),
      );
    }
    if (typeof source.captureProvenance !== 'string' || source.captureProvenance.trim().length === 0) {
      findings.push(reject('PROVENANCE_NOT_RECORDED', 'source.captureProvenance', 'how the file was captured is not recorded'));
    }
  }

  /* 9. Rights — delegated to W11-EF so there is exactly one implementation of this rule, not two. */
  const rights = evaluateArchiveRights(envelope.rights, source?.acquisitionMethod);
  for (const finding of rights.findings) {
    if (finding.severity === 'REJECT') {
      findings.push(reject('RIGHTS_NOT_ESTABLISHED', 'rights', `${finding.code}: ${finding.detail}`));
    }
  }
  /* The two that must never be claimed. They are literal types on `rights`, so a value here can only have arrived
   * by a cast or by untrusted JSON — which is exactly when a runtime check earns its keep. */
  const anyRights = envelope.rights as unknown as Record<string, unknown> | null | undefined;
  if (anyRights?.independentSourceRightsVerification !== undefined && anyRights.independentSourceRightsVerification !== 'NOT_CLAIMED') {
    findings.push(
      reject(
        'INDEPENDENT_VERIFICATION_CLAIMED',
        'rights.independentSourceRightsVerification',
        'no record may claim an independent source-rights review; an operator assertion is accountability, not authentication',
      ),
    );
  }
  if (anyRights?.redistribution !== undefined && anyRights.redistribution !== 'NOT_AUTHORISED') {
    findings.push(
      reject('REDISTRIBUTION_CLAIMED', 'rights.redistribution', 'no record may authorise redistribution or publication of the source'),
    );
  }

  /* 9b. Here is where the two verdicts must NOT be merged.
   *
   * A missing adapter is a fact about the *platform*, not a defect in the envelope. If it were allowed to set
   * `state` to REFUSED, then `ADMISSIBLE` would be unreachable until every sector had an adapter — and the
   * distinction this module exists to draw would collapse into a single always-false boolean. So adapter findings
   * are held apart and reported under `sectorAcceptance`, while `state` describes only the envelope itself.
   *
   * Fail-closed is preserved, and it is preserved where it belongs: in `usable`, which is false unless a sector
   * adapter actually accepted the record. Every consumer must gate on `usable`, never on `state`.
   */
  const state: EnvelopeState = findings.some((finding) => finding.severity === 'REJECT') ? 'REFUSED' : 'ADMISSIBLE';

  const adapterFindings: EnvelopeFinding[] = [];
  const adapter = sectorKnown ? adapterFor(String(envelope.sector)) : null;
  if (sectorKnown && adapter === null) {
    adapterFindings.push(
      reject(
        'SECTOR_ADAPTER_MISSING',
        'sector',
        `no observation adapter is registered for ${String(envelope.sector)}; a well-formed envelope is not a sector-accepted observation, and may not be consumed`,
      ),
    );
  }
  if (adapter !== null && metric !== undefined && !adapter.metricIds.includes(metric.id)) {
    adapterFindings.push(
      reject('METRIC_NOT_OF_SECTOR', 'observation.metricId', `${metric.id} is not among the metrics ${adapter.sector} recognises`),
    );
  }
  if (adapter !== null) {
    for (const reason of adapter.assertObservationAdmissible(envelope)) {
      adapterFindings.push(reject('SECTOR_ADAPTER_MISSING', 'observation', `${adapter.observationSchema}: ${reason}`));
    }
  }

  const sectorAcceptance: SectorAcceptance =
    adapter !== null && state === 'ADMISSIBLE' && adapterFindings.length === 0 ? 'ACCEPTED_BY_ADAPTER' : 'NOT_EVALUATED';

  return {
    state,
    sectorAcceptance,
    findings: [...findings, ...adapterFindings],
    judgedBy: adapter?.observationSchema ?? null,
    satisfiesSector: false,
    usable: state === 'ADMISSIBLE' && sectorAcceptance === 'ACCEPTED_BY_ADAPTER',
  };
}

/* ------------------------------------------------------------------ */
/* Sector readiness — reported, not assumed                            */
/* ------------------------------------------------------------------ */

/**
 * What a sector would still need before an envelope could be judged for it.
 *
 * This exists so "Auto intake is not implemented" can be stated as a list of missing artefacts rather than as a
 * silence, and so the next tranche starts from the requirements rather than re-deriving them. Every field is
 * derived from what the platform actually contains; none of it is a recommendation.
 */
export interface SectorReadiness {
  readonly sector: SectorName;
  readonly adapterRegistered: boolean;
  readonly observationSchemaId: string | null;
  /** Canonical metric ids the library declares for this sector, so a reader can see what a schema would cover. */
  readonly canonicalMetricIds: readonly MetricId[];
  /** Blocked REQUIRED inputs for the sector, in the mapping registry's own vocabulary. */
  readonly blockedMetricIds: readonly MetricId[];
  readonly blockingCodes: readonly string[];
  /** Named artefacts that do not exist yet. Empty means the sector is evaluable. */
  readonly missingArtefacts: readonly string[];
}

/**
 * Report a sector's readiness from the registry and the canonical library.
 *
 * `blockedMetricIds` and `blockingCodes` are supplied by the caller rather than imported from the mapping
 * registry: `mapping.ts` is a 5,000-line qualified-input registry whose statuses are themselves governed, and
 * importing it here to answer a readiness question would couple this module to a decision surface it does not
 * own. The caller that knows the mapping passes what it knows; this function does not guess.
 */
export function describeSectorReadiness(
  sector: SectorName,
  blocked: readonly { readonly metricId: MetricId; readonly status: string }[] = [],
): SectorReadiness {
  const adapter = adapterFor(sector);
  const canonical = (Object.values(OPERATING_METRICS) as MetricDefinition[]).filter((definition) => definition.sector === sector);

  const missing: string[] = [];
  if (!adapter) missing.push('sector observation adapter (SectorEvidenceAdapter registration)');
  if (canonical.length === 0) missing.push('at least one canonical metric definition for the sector');

  return {
    sector,
    adapterRegistered: adapter !== null,
    observationSchemaId: adapter?.observationSchema ?? null,
    canonicalMetricIds: canonical.map((definition) => definition.id),
    blockedMetricIds: blocked.map((entry) => entry.metricId),
    blockingCodes: blocked.map((entry) => entry.status),
    missingArtefacts: missing,
  };
}

/** Re-exported so a caller assembling an envelope does not have to reach into two modules for the rights shape. */
export type { ArchiveAcquisitionMethod, ArchiveRightsEvaluation };
