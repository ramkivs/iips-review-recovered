/**
 * W12 DEP-9 (Option B) — the sector population of an ingestion bundle, as **exported by IPD**.
 *
 * THE RULE THIS MODULE ENFORCES (`W12-DEP9-UNMEASURABLE-SECTOR-POPULATION-2026-12-08`, IPD §8.2 and
 * the owner's Option B decision of 2026-12-08):
 *
 *   Valuation ingestion consumes the IPD-exported measurability denominator and counts. It never
 *   independently reconstructs the population from the roster, and it never reports a denominator it
 *   derived itself.
 *
 * The IPD Mapping-2 export report (`IPD_IRR_IDENTITY_SOURCE_EXPORT_V1`) carries the partition under
 * `coverage.sectors`: `totalIssuers` (the denominator — the exported population, never the master,
 * never the measurable subset), `measurableIssuerCount` (a ratified canonical sector is present),
 * `unmeasurableIssuerCount` (the part that is not — `OWNER_APPROVED_UNCLASSIFIED` plus
 * `UNDECIDED_NULL`), and the underlying counters. The values are computed fail-closed by IPD
 * (`OUTPUT_INVARIANT_VIOLATION` ⇒ no artifacts), so consuming them here is consuming a checked
 * partition.
 *
 * WHAT THIS MODULE DOES
 *
 * - Reads `sector-population.json` from the ingestion bundle. The file is either the
 *   `coverage.sectors` object of the IPD report verbatim, or that same object nested under a
 *   `coverage` key (an extracted report fragment). Both forms carry the IPD-exported numbers; IRR
 *   does not re-derive them. An optional `source` block echoing the export's provenance
 *   (`repository`, `mappingVersion`, `reportSchema`) is accepted and carried through untouched.
 * - Validates the partition fail-closed: every count a non-negative safe integer;
 *   `measurableIssuerCount + unmeasurableIssuerCount === totalIssuers`;
 *   `measurableIssuerCount === ownerApprovedMappings + rel1AcceptedPreserved`;
 *   `unmeasurableIssuerCount === explicitlyUnclassified + undecidedNull`.
 * - Cross-checks the declaration against the roster being ingested and REFUSES on any
 *   contradiction. This check is not a reconstruction — the reported numbers always come from the
 *   file; the roster is only consulted to refuse a bundle whose own bytes disagree with the
 *   partition it claims. A roster cannot widen, shrink or re-derive the declared population.
 * - Admits the governed absence states (`'UNCLASSIFIED'` and `null`, kept distinct) so the run is
 *   no longer refused outright — but only together with a valid declaration, and always with the
 *   population reported beside the measurable coverage.
 *
 * WHAT THIS MODULE NEVER DOES
 *
 * - It never zero-fills an unmeasurable holding, never assigns it a sector, never widens the frozen
 *   thirteen-sector vocabulary and never coerces `null` into `'UNCLASSIFIED'` or either absence
 *   state into a sector or into each other.
 * - It never lets an unmeasurable holding reach a sector-specific calculation: measurability is
 *   decided by the same vocabulary authority (`isSectorName`) everywhere.
 * - When absence states are present and no declaration is supplied, it refuses — fail closed, not
 *   fail silent, and never a default denominator.
 *
 * A bundle with no absence-state issuers needs no declaration and ingests exactly as it did before
 * this change; when one is supplied it is still validated, so a contradictory declaration never
 * rides along silently.
 */
import { isSectorName } from '../contracts/operatingMetrics';
import { governedAbsenceState, findInvalidIssuerSectors, type UnvalidatedIssuer } from './sectorValidation';

/** The file an ingestion bundle carries to declare its IPD-exported sector population. */
export const SECTOR_POPULATION_FILE_NAME = 'sector-population.json';

/**
 * The IRR-side schema marker for the declaration. The *values* are IPD's; the marker only names the
 * file shape IRR accepts so a stray JSON is refused rather than read as a population.
 */
export const SECTOR_POPULATION_SCHEMA = 'IRR_SECTOR_POPULATION_V1';

export type UnmeasurableSectorState = 'UNCLASSIFIED' | 'NULL';

/** Failure with a stable, greppable code. Nothing is written when one of these is thrown. */
export class SectorPopulationError extends Error {
  readonly code: string;
  constructor(code: string, detail: string) {
    super(`${code}: ${detail}`);
    this.name = 'SectorPopulationError';
    this.code = code;
  }
}

/** Provenance echoed from the IPD export. Optional; carried through, never interpreted. */
export interface SectorPopulationSource {
  readonly repository: string;
  readonly mappingVersion: string;
  readonly reportSchema: string;
}

/**
 * The IPD-exported measurability partition, consumed as-is.
 *
 * `totalIssuers` is the denominator: holdings in the exported population. It is never the master,
 * never the withheld set and never the measurable subset, and it is never recomputed here.
 */
export interface SectorPopulation {
  readonly schemaVersion: typeof SECTOR_POPULATION_SCHEMA;
  readonly source: SectorPopulationSource | null;
  readonly totalIssuers: number;
  readonly measurableIssuerCount: number;
  readonly unmeasurableIssuerCount: number;
  readonly ownerApprovedMappings: number;
  readonly rel1AcceptedPreserved: number;
  readonly explicitlyUnclassified: number;
  readonly undecidedNull: number;
}

function fail(code: string, detail: string): never {
  throw new SectorPopulationError(code, detail);
}

function readCount(raw: unknown, name: string): number {
  if (typeof raw !== 'number' || !Number.isSafeInteger(raw) || raw < 0) {
    fail('SECTOR_POPULATION_COUNT', `${name} must be a non-negative safe integer, received ${String(raw)}.`);
  }
  return raw;
}

/**
 * Parses and validates the declaration. Throws `SectorPopulationError` on any violation; the run
 * stops and nothing is written.
 */
export function parseSectorPopulation(text: string, source: string): SectorPopulation {
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch (error) {
    fail('SECTOR_POPULATION_UNREADABLE', `${source}: not valid JSON — ${error instanceof Error ? error.message : String(error)}. Nothing was written.`);
  }
  if (parsed === null || typeof parsed !== 'object' || Array.isArray(parsed)) {
    fail('SECTOR_POPULATION_SHAPE', `${source}: expected an object carrying ${SECTOR_POPULATION_SCHEMA} fields (the IPD export report's coverage.sectors object). Nothing was written.`);
  }
  const root = parsed as Record<string, unknown>;

  // Accept the bare `coverage.sectors` object, or the same object nested under `coverage` (an
  // extracted report fragment). Both are the IPD-exported numbers; nothing else is accepted.
  let fields: Record<string, unknown> = root;
  if (root.coverage !== undefined) {
    if (root.coverage === null || typeof root.coverage !== 'object' || Array.isArray(root.coverage)) {
      fail('SECTOR_POPULATION_SHAPE', `${source}: "coverage" must be an object carrying "sectors". Nothing was written.`);
    }
    const sectors = (root.coverage as Record<string, unknown>).sectors;
    if (sectors === null || typeof sectors !== 'object' || Array.isArray(sectors)) {
      fail('SECTOR_POPULATION_SHAPE', `${source}: "coverage.sectors" must be the object the IPD export writes. Nothing was written.`);
    }
    fields = sectors as Record<string, unknown>;
  }

  const schemaVersion = fields.schemaVersion ?? root.schemaVersion ?? SECTOR_POPULATION_SCHEMA;
  if (schemaVersion !== SECTOR_POPULATION_SCHEMA && root.coverage === undefined && root.schemaVersion !== SECTOR_POPULATION_SCHEMA) {
    fail('SECTOR_POPULATION_SCHEMA', `${source}: schemaVersion must be ${JSON.stringify(SECTOR_POPULATION_SCHEMA)}, received ${JSON.stringify(schemaVersion)}. Nothing was written.`);
  }

  let sourceEcho: SectorPopulationSource | null = null;
  const rawSource = root.source ?? fields.source;
  if (rawSource !== undefined) {
    if (rawSource === null || typeof rawSource !== 'object' || Array.isArray(rawSource)) {
      fail('SECTOR_POPULATION_SOURCE', `${source}: "source" must be an object with repository, mappingVersion and reportSchema. Nothing was written.`);
    }
    const candidate = rawSource as Record<string, unknown>;
    for (const key of ['repository', 'mappingVersion', 'reportSchema'] as const) {
      if (typeof candidate[key] !== 'string' || (candidate[key] as string).length === 0) {
        fail('SECTOR_POPULATION_SOURCE', `${source}: "source.${key}" must be a non-empty string. Nothing was written.`);
      }
    }
    sourceEcho = {
      repository: candidate.repository as string,
      mappingVersion: candidate.mappingVersion as string,
      reportSchema: candidate.reportSchema as string,
    };
  }

  const totalIssuers = readCount(fields.totalIssuers, 'totalIssuers');
  const measurableIssuerCount = readCount(fields.measurableIssuerCount, 'measurableIssuerCount');
  const unmeasurableIssuerCount = readCount(fields.unmeasurableIssuerCount, 'unmeasurableIssuerCount');
  const ownerApprovedMappings = readCount(fields.ownerApprovedMappings, 'ownerApprovedMappings');
  const rel1AcceptedPreserved = readCount(fields.rel1AcceptedPreserved, 'rel1AcceptedPreserved');
  const explicitlyUnclassified = readCount(fields.explicitlyUnclassified, 'explicitlyUnclassified');
  const undecidedNull = readCount(fields.undecidedNull, 'undecidedNull');

  // The fail-closed invariant, restated consumer-side. IPD already refuses a census that does not
  // partition; this refuses one that arrived damaged or hand-edited. Never corrected, never rounded.
  if (measurableIssuerCount + unmeasurableIssuerCount !== totalIssuers) {
    fail(
      'SECTOR_POPULATION_INVARIANT',
      `${source}: measurableIssuerCount ${measurableIssuerCount} + unmeasurableIssuerCount ${unmeasurableIssuerCount} ` +
        `does not equal totalIssuers ${totalIssuers}. Nothing was written.`,
    );
  }
  if (measurableIssuerCount !== ownerApprovedMappings + rel1AcceptedPreserved) {
    fail(
      'SECTOR_POPULATION_INVARIANT',
      `${source}: measurableIssuerCount ${measurableIssuerCount} does not equal ownerApprovedMappings ${ownerApprovedMappings} ` +
        `+ rel1AcceptedPreserved ${rel1AcceptedPreserved}. Nothing was written.`,
    );
  }
  if (unmeasurableIssuerCount !== explicitlyUnclassified + undecidedNull) {
    fail(
      'SECTOR_POPULATION_INVARIANT',
      `${source}: unmeasurableIssuerCount ${unmeasurableIssuerCount} does not equal explicitlyUnclassified ${explicitlyUnclassified} ` +
        `+ undecidedNull ${undecidedNull}. Nothing was written.`,
    );
  }

  return Object.freeze({
    schemaVersion: SECTOR_POPULATION_SCHEMA,
    source: sourceEcho,
    totalIssuers,
    measurableIssuerCount,
    unmeasurableIssuerCount,
    ownerApprovedMappings,
    rel1AcceptedPreserved,
    explicitlyUnclassified,
    undecidedNull,
  });
}

/** One admitted holding that cannot be measured: its id, its name and its distinct absence state. */
export interface AdmittedUnmeasurableIssuer {
  readonly issuerId: string;
  readonly legalName: string;
  readonly state: UnmeasurableSectorState;
}

function legalNameOf(issuer: UnvalidatedIssuer): string {
  return typeof issuer.legalName === 'string' && issuer.legalName.length > 0 ? issuer.legalName : '<no legalName>';
}

function issuerIdOf(issuer: UnvalidatedIssuer, index: number): string {
  return typeof issuer.issuerId === 'string' && issuer.issuerId.length > 0
    ? issuer.issuerId
    : `<no usable issuerId at roster index ${index}>`;
}

/** What the census found in the roster. Used to REFUSE contradictions — never to report numbers. */
interface RosterCensus {
  readonly total: number;
  readonly measurable: number;
  readonly explicitlyUnclassified: number;
  readonly undecidedNull: number;
}

function censusRoster(issuers: readonly UnvalidatedIssuer[]): RosterCensus {
  let measurable = 0;
  let explicitlyUnclassified = 0;
  let undecidedNull = 0;
  for (const issuer of issuers) {
    const value = issuer === null || typeof issuer !== 'object' ? undefined : (issuer as UnvalidatedIssuer).sector;
    if (isSectorName(value)) measurable += 1;
    else if (value === 'UNCLASSIFIED') explicitlyUnclassified += 1;
    else if (value === null) undecidedNull += 1;
  }
  return { total: issuers.length, measurable, explicitlyUnclassified, undecidedNull };
}

/**
 * Cross-check: the roster must not contradict the declared partition.
 *
 * Every mismatch is named in one error; nothing is repaired. This is the only place the roster is
 * counted, and it exists to refuse a bundle whose bytes disagree with the population it claims —
 * the reported numbers themselves always come from the declaration.
 */
export function assertPopulationMatchesRoster(
  population: SectorPopulation,
  issuers: readonly UnvalidatedIssuer[],
  source: string,
): void {
  const census = censusRoster(issuers);
  const mismatches: string[] = [];
  const check = (label: string, declared: number, actual: number): void => {
    if (declared !== actual) mismatches.push(`${label}: declaration says ${declared}, roster holds ${actual}`);
  };
  check('totalIssuers', population.totalIssuers, census.total);
  check('measurableIssuerCount', population.measurableIssuerCount, census.measurable);
  check('explicitlyUnclassified', population.explicitlyUnclassified, census.explicitlyUnclassified);
  check('undecidedNull', population.undecidedNull, census.undecidedNull);
  if (mismatches.length > 0) {
    fail(
      'SECTOR_POPULATION_MISMATCH',
      `${source}: the roster contradicts ${SECTOR_POPULATION_FILE_NAME} (the IPD-exported partition).\n` +
        mismatches.map((line) => `  ${line}`).join('\n') +
        `\nThe denominator is consumed from the declaration, never re-derived; the two must agree. ` +
        `Correct the input or re-export the population from IPD. Nothing was written.`,
    );
  }
}

export interface GovernedRosterAdmission {
  /** The declared population, or `null` when the bundle carried none. */
  readonly population: SectorPopulation | null;
  /** Every admitted unmeasurable issuer, in roster order, each with its distinct state. */
  readonly unmeasurable: readonly AdmittedUnmeasurableIssuer[];
}

/**
 * The valuation-ingestion gate for one roster (`S3-D1` narrowed by the Option B decision).
 *
 * Defective values (a typo, a padded or mis-cased sector, any non-vocabulary string) are still
 * refused exactly as before — this is not a relaxation of the vocabulary. The two governed absence
 * states are no longer refused; they are admitted as the named unmeasurable population, but only
 * together with a valid IPD-exported `sector-population.json`, failing closed otherwise.
 */
export function admitGovernedRoster(
  issuers: unknown,
  source: string,
  population: SectorPopulation | null,
): GovernedRosterAdmission {
  if (!Array.isArray(issuers)) {
    fail('SECTOR_POPULATION_ROSTER', `invalid roster in ${source}: "issuers" must be an array. Nothing was written.`);
  }
  const list = issuers as readonly UnvalidatedIssuer[];

  // Defective values: refused by the same authority that always refused them, minus the two
  // governed absence states, which are admitted below. Never repaired, never suggested a sector.
  const invalid = findInvalidIssuerSectors(list).filter((entry) => {
    const raw = list[entry.index];
    const value = raw === null || typeof raw !== 'object' ? undefined : (raw as UnvalidatedIssuer).sector;
    return governedAbsenceState(value) === null;
  });
  if (invalid.length > 0) {
    const lines = invalid.map((entry) => `  [${entry.index}] ${entry.issuerId} (${entry.legalName}): sector is ${entry.received} — ${entry.reason}`);
    fail(
      'INVALID_SECTOR',
      `invalid sector in ${source}: ${invalid.length} of ${list.length} issuer(s) carry a value that is neither a canonical ` +
        `sector nor a governed absence state.\n${lines.join('\n')}\nNo dataset was written.`,
    );
  }

  const unmeasurable: AdmittedUnmeasurableIssuer[] = [];
  list.forEach((issuer, index) => {
    if (issuer === null || typeof issuer !== 'object') return; // non-object rows were caught above
    const value = (issuer as UnvalidatedIssuer).sector;
    const state = governedAbsenceState(value);
    if (state !== null) {
      unmeasurable.push({ issuerId: issuerIdOf(issuer as UnvalidatedIssuer, index), legalName: legalNameOf(issuer as UnvalidatedIssuer), state });
    }
  });

  if (unmeasurable.length > 0 && population === null) {
    const named = unmeasurable.map((entry) => `  ${entry.issuerId} (${entry.legalName}): ${entry.state}`).join('\n');
    fail(
      'GOVERNED_ABSENCE_REQUIRES_POPULATION_REPORT',
      `${source}: ${unmeasurable.length} of ${list.length} issuer(s) carry a governed absence state and no ${SECTOR_POPULATION_FILE_NAME} was supplied.\n` +
        `${named}\n` +
        `An unmeasurable holding is admitted only as an explicitly reported population, with the denominator the IPD ` +
        `export declares — never by refusing the run and never by counting it as measured (or as zero). Supply ` +
        `${SECTOR_POPULATION_FILE_NAME} (the IPD Mapping-2 export report's coverage.sectors object) in the input ` +
        `directory and re-run. Nothing was written.`,
    );
  }

  if (population !== null) {
    assertPopulationMatchesRoster(population, list, source);
  }

  return Object.freeze({ population, unmeasurable: Object.freeze(unmeasurable) });
}
