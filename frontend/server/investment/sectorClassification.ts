/**
 * IID-4 — the canonical sector classification for an issuer a portfolio holds.
 *
 * WHY THIS EXISTS. The portfolio context block publishes sector exposure and sector coverage, so every
 * holding's sector has to be answered by ONE rule. There were two rules and they disagreed:
 *
 *   · the IDENTITY ROSTER (`identity/sources.ts`) maps an issuer whose roster record carries no sector to
 *     the literal string `'UNCLASSIFIED'`, and `RosterIssuer.sector` is an unconstrained `string` — it may
 *     carry any text, canonical or not;
 *   · the DATASET (`fundamentals/types.ts`) types the field as `IssuerSector = SectorName | 'UNCLASSIFIED' | null`,
 *     validated at ingestion against the frozen thirteen-sector vocabulary.
 *
 * Treating the roster's `'UNCLASSIFIED'` as a sector produced a historical defect: 59 of 65 measured
 * holdings in one owner snapshot had no sector at all, yet the block published
 * `countBasedSectorExposure.UNCLASSIFIED = 90.77` and a note claiming sector references covered `100.00%`
 * of measured weight. That snapshot is not a fixed future roster. A governed ABSENCE is not a sector.
 * `coverage/investmentCoverage.ts` says so in as many words, and `execution/inputs.ts` refuses an engine
 * for either absence state.
 *
 * THE RULE, in one place:
 *
 *   1. The DATASET answers first. It is the authority the rest of the product already uses for an issuer's
 *      sector (the assessment mint reads `datasetIssuer?.sector ?? rosterSector` and validates it with
 *      `isSectorName`), and it is validated at ingestion.
 *   2. The IDENTITY ROSTER is the fallback, for an issuer the dataset does not carry at all, or whose dataset
 *      record carries no decision (`null`).
 *   3. A POSITIVE value is a sector only when it passes the canonical `isSectorName` check. An off-vocabulary
 *      string is an absence, not a sector, and is never published as one.
 *   4. The two GOVERNED ABSENCE states — `null` and `'UNCLASSIFIED'` — are never sectors. A dataset record
 *      that says `'UNCLASSIFIED'` is a decision ("this issuer is not classified"), so the roster does not get
 *      to overrule it; the issuer stays unclassified.
 *
 * Nothing here guesses, coerces or defaults. An issuer whose sector cannot be established resolves to
 * `sector: null` with the absence state named, so the caller can disclose the gap instead of publishing it.
 */
import { isSectorName, type SectorName } from '../../../iips-platform/src/investment/contracts/operatingMetrics';
import type { IssuerSector } from '../../../iips-platform/src/investment/fundamentals/types';
import type { IdentitySources } from '../../../iips-platform/src/investment/identity/types';

/**
 * The literal the identity loader writes for an issuer whose roster record carries no sector.
 * It is an absence state, NOT a sector, and it is never published as one.
 */
export const GOVERNED_SECTOR_ABSENCE = 'UNCLASSIFIED';

/** Which source answered the sector question. */
export type SectorSource = 'DATASET' | 'ROSTER' | 'NONE';

/** Why no sector could be established. Never a sector; always named. */
export type SectorAbsence =
  /** The source does not carry the issuer at all. */
  | 'NO_RECORD'
  /** The source carries an explicit `null` — a recorded "no decision". */
  | 'NULL'
  /** The source carries the literal governed absence `'UNCLASSIFIED'`. */
  | 'UNCLASSIFIED'
  /** The source carries a string that is not in the frozen thirteen-sector vocabulary. */
  | 'OFF_VOCABULARY';

export interface SectorResolution {
  /** The canonical sector, or `null` when the issuer carries none. */
  readonly sector: SectorName | null;
  /** Which source answered. */
  readonly source: SectorSource;
  /** The absence state observed, when there is no sector. `null` when there is one. */
  readonly absence: SectorAbsence | null;
}

const NO_SECTOR = Object.freeze({ sector: null, source: 'NONE', absence: 'NO_RECORD' } as const);

/**
 * The canonical sector of a value, or `null`.
 *
 * Used wherever a sector arrives from a boundary that is not type-checked end to end — a JSON payload read
 * back from a store, for instance. An off-vocabulary string is not a sector; it is an absence, and it is
 * never published as one.
 */
export function canonicalSector(value: unknown): SectorName | null {
  return typeof value === 'string' && isSectorName(value) ? value : null;
}

/**
 * Classify one raw sector value against the canonical vocabulary.
 *
 * The value is `unknown` on purpose: the roster's sector is an unconstrained string and the dataset's is a
 * union that includes an off-vocabulary possibility at the type level, so the runtime check is the authority.
 */
export function classifySectorValue(value: unknown, source: SectorSource): SectorResolution {
  if (value === undefined) return { sector: null, source: 'NONE', absence: 'NO_RECORD' };
  if (value === null) return { sector: null, source, absence: 'NULL' };
  if (value === GOVERNED_SECTOR_ABSENCE) return { sector: null, source, absence: 'UNCLASSIFIED' };
  if (typeof value === 'string' && isSectorName(value)) return { sector: value, source, absence: null };
  return { sector: null, source, absence: 'OFF_VOCABULARY' };
}

/**
 * The two sector sources, indexed by issuer.
 *
 * `dataset` is the operator dataset's issuer→sector map (canonical, validated at ingestion). It is optional
 * because the dataset is not always present next to the identity files; when it is absent the roster alone
 * answers, and the caller discloses that.
 */
export interface SectorSources {
  /** The dataset's issuer→sector map. Absent when no dataset could be read. */
  readonly dataset?: ReadonlyMap<string, IssuerSector> | undefined;
  /** The identity roster's issuer→sector map (unconstrained strings). */
  readonly roster?: ReadonlyMap<string, string> | undefined;
}

/** Index the identity roster's issuers by issuer id. */
export function rosterSectorIndex(sources: IdentitySources): ReadonlyMap<string, string> {
  const index = new Map<string, string>();
  for (const issuer of sources.roster.issuers) index.set(issuer.issuerId, issuer.sector);
  return index;
}

/**
 * Resolve one issuer's sector under the canonical rule.
 *
 * The dataset answers first. A dataset record that carries no decision (`null`) falls through to the roster,
 * exactly as the assessment mint's `datasetIssuer?.sector ?? rosterSector` does. A dataset record that carries
 * `'UNCLASSIFIED'` is a decision not to classify, so it does NOT fall through: the issuer stays unclassified.
 */
export function resolveIssuerSector(issuerId: string | null, sources: SectorSources): SectorResolution {
  if (issuerId === null) return NO_SECTOR;
  const datasetValue = sources.dataset?.get(issuerId);
  if (datasetValue !== undefined && datasetValue !== null) {
    // A dataset record that says "unclassified" is authoritative; it is not a missing value.
    if (datasetValue === GOVERNED_SECTOR_ABSENCE) {
      return { sector: null, source: 'DATASET', absence: 'UNCLASSIFIED' };
    }
    const resolution = classifySectorValue(datasetValue, 'DATASET');
    if (resolution.sector !== null) return resolution;
    return resolution;
  }
  const rosterValue = sources.roster?.get(issuerId);
  if (rosterValue === undefined) return { sector: null, source: 'NONE', absence: 'NO_RECORD' };
  return classifySectorValue(rosterValue, 'ROSTER');
}

/** A resolver bound to two sources, for the per-holding use in a portfolio context. */
export type IssuerSectorResolver = (issuerId: string | null) => SectorResolution;

/** Bind `resolveIssuerSector` to a pair of indexed sources. */
export function createIssuerSectorResolver(sources: SectorSources): IssuerSectorResolver {
  return (issuerId) => resolveIssuerSector(issuerId, sources);
}

/** A one-line, human-readable account of a resolution — used in notes and reports. */
export function describeSectorResolution(resolution: SectorResolution): string {
  if (resolution.sector !== null) return `${resolution.sector} (from the ${resolution.source.toLowerCase()})`;
  switch (resolution.absence) {
    case 'UNCLASSIFIED':
      return `no sector (the ${resolution.source.toLowerCase()} records it as ${GOVERNED_SECTOR_ABSENCE})`;
    case 'NULL':
      return `no sector (the ${resolution.source.toLowerCase()} records no decision)`;
    case 'OFF_VOCABULARY':
      return `no sector (the ${resolution.source.toLowerCase()} carries a value outside the canonical sector vocabulary)`;
    case 'NO_RECORD':
    default:
      return 'no sector (no source carries the issuer)';
  }
}
