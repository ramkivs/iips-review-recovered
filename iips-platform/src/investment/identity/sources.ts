/**
 * IID-1 — versioned identity source files (eligible roster, listing map, corporate-action table).
 *
 * Every file is content-addressed: its "version" is the sha256 digest of its canonical content, so a
 * silently edited roster cannot masquerade as the same roster. Loading is fail-closed and total: one
 * structural defect rejects the file set, because a partially trusted roster is exactly how a wrong
 * identity gets manufactured.
 *
 * Files live in the existing local data domain as plain JSON — no database, no new store:
 *   ${IIPS_DATA_DIR}/investment/identity/eligible-roster.json
 *   ${IIPS_DATA_DIR}/investment/identity/listing-map.json
 *   ${IIPS_DATA_DIR}/investment/identity/corporate-actions.json
 */
import { existsSync, readFileSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';

import { digestOf } from '../fundamentals/canonical';
import {
  IdError,
  EXCHANGES,
  INSTRUMENT_TYPES,
  isKnownListingSeries,
  isListingSeriesForExchange,
  isValidCin,
  isValidIsin,
  listingId as composeListingId,
  listingSeriesForExchange,
  parseIssuerId,
  parseListingId,
  parseSecurityId,
  type ListingSeries,
} from '../contracts/ids';
import type { CorporateActionRecord } from '../fundamentals/types';
import {
  IDENTITY_SCHEMA,
  type CorporateActionCoverageRecord,
  type CorporateActionTable,
  type EligibleRoster,
  type IdentitySources,
  type IndustryClassification,
  type ListingMap,
  type ListingMapEntry,
  type RosterIssuer,
  type RosterSecurity,
} from './types';

export interface SourceIssue {
  readonly file: 'eligible-roster.json' | 'listing-map.json' | 'corporate-actions.json';
  readonly code: string;
  readonly subject: string;
  readonly detail: string;
}

export type SourceLoadResult =
  | { readonly available: true; readonly sources: IdentitySources }
  | { readonly available: false; readonly issues: readonly SourceIssue[] };

const CORPORATE_ACTION_TYPES = new Set<string>([
  'SPLIT',
  'BONUS',
  'CONSOLIDATION',
  'RIGHTS',
  'BUYBACK_TENDER',
  'BUYBACK_OPEN_MARKET',
  'MERGER',
  'DEMERGER',
  'SYMBOL_CHANGE',
  'NAME_CHANGE',
  'DELISTING',
  'PREFERENCE_REDEMPTION',
  'CAPITAL_REDUCTION',
]);

const ISO_DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

function isIsoCalendarDate(value: string): boolean {
  if (!ISO_DATE_PATTERN.test(value)) return false;
  const parsed = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}

function isIsoInstant(value: string): boolean {
  return /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})$/.test(value) &&
    isIsoCalendarDate(value.slice(0, 10)) && Number.isFinite(Date.parse(value));
}

function issue(
  file: SourceIssue['file'],
  code: string,
  subject: string,
  detail: string,
): SourceIssue {
  return { file, code, subject, detail };
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function describeValueKind(value: unknown): string {
  if (value === null) return 'null';
  if (Array.isArray(value)) return 'array';
  return typeof value;
}

function tryParseJson(
  text: string,
  file: SourceIssue['file'],
  issues: SourceIssue[],
): { readonly ok: true; readonly value: unknown } | { readonly ok: false } {
  try {
    return { ok: true, value: JSON.parse(text) as unknown };
  } catch (error) {
    issues.push(issue(file, 'INVALID_JSON', file, error instanceof Error ? error.message : String(error)));
    return { ok: false };
  }
}

function readRootObject(
  text: string,
  file: SourceIssue['file'],
  issues: SourceIssue[],
): Record<string, unknown> | null {
  const parsed = tryParseJson(text, file, issues);
  if (!parsed.ok) return null;
  if (!isPlainObject(parsed.value)) {
    issues.push(
      issue(
        file,
        'INVALID_ROOT_TYPE',
        file,
        `expected a top-level JSON object, received ${describeValueKind(parsed.value)}`,
      ),
    );
    return null;
  }
  return parsed.value;
}

function readRequiredArray(
  record: Record<string, unknown>,
  key: string,
  file: SourceIssue['file'],
  subject: string,
  issues: SourceIssue[],
): readonly unknown[] | null {
  if (!Object.prototype.hasOwnProperty.call(record, key) || record[key] === undefined) {
    issues.push(issue(file, 'MISSING_REQUIRED_ARRAY', subject, `required array "${key}" is missing`));
    return null;
  }
  const value = record[key];
  if (!Array.isArray(value)) {
    issues.push(
      issue(
        file,
        'INVALID_ARRAY_TYPE',
        subject,
        `field "${key}" must be an array, received ${describeValueKind(value)}`,
      ),
    );
    return null;
  }
  return value;
}

function readString(record: Record<string, unknown>, key: string): string | null {
  const value = record[key];
  return typeof value === 'string' && value.trim() !== '' ? value.trim() : null;
}

/** Validate top-level listing-map container structure without requiring a loaded roster. */
function precheckListingMapContainer(text: string): readonly SourceIssue[] {
  const file = 'listing-map.json' as const;
  const issues: SourceIssue[] = [];
  const root = readRootObject(text, file, issues);
  if (root === null) return issues;
  if (root.schemaVersion !== IDENTITY_SCHEMA) {
    issues.push(issue(file, 'SCHEMA_MISMATCH', file, `expected ${IDENTITY_SCHEMA}`));
    return issues;
  }
  const entries = readRequiredArray(root, 'entries', file, 'entries', issues);
  if (entries !== null && entries.length === 0) {
    issues.push(
      issue(
        file,
        'EMPTY_LISTING_MAP',
        'entries',
        'listing-map.json must contain at least one listing entry; empty placeholder listing maps are not operational identity data',
      ),
    );
  }
  return issues;
}

/** Validate top-level corporate-actions container structure without requiring a loaded roster. */
function precheckCorporateActionContainer(text: string): readonly SourceIssue[] {
  const file = 'corporate-actions.json' as const;
  const issues: SourceIssue[] = [];
  const root = readRootObject(text, file, issues);
  if (root === null) return issues;
  if (root.schemaVersion !== IDENTITY_SCHEMA) {
    issues.push(issue(file, 'SCHEMA_MISMATCH', file, `expected ${IDENTITY_SCHEMA}`));
    return issues;
  }
  readRequiredArray(root, 'actions', file, 'actions', issues);
  return issues;
}

/** Validate the roster structurally and semantically. Returns the accepted roster plus issues. */
export function validateRoster(text: string): { roster: EligibleRoster | null; issues: readonly SourceIssue[] } {
  const file = 'eligible-roster.json' as const;
  const issues: SourceIssue[] = [];
  const root = readRootObject(text, file, issues);
  if (root === null) return { roster: null, issues };

  if (root.schemaVersion !== IDENTITY_SCHEMA) {
    issues.push(issue(file, 'SCHEMA_MISMATCH', file, `expected ${IDENTITY_SCHEMA}`));
    return { roster: null, issues };
  }

  const rosterLabel = readString(root, 'rosterLabel');
  if (rosterLabel === null) {
    issues.push(
      issue(
        file,
        'MISSING_ROSTER_LABEL',
        'rosterLabel',
        'rosterLabel is required and must be a non-empty string',
      ),
    );
  }

  const rawIssuers = readRequiredArray(root, 'issuers', file, 'issuers', issues);
  const rawSecurities = readRequiredArray(root, 'securities', file, 'securities', issues);
  if (rawIssuers !== null && rawIssuers.length === 0) {
    issues.push(
      issue(
        file,
        'EMPTY_ROSTER_ISSUERS',
        'issuers',
        'eligible-roster.json must contain at least one issuer; empty placeholder rosters are not operational identity data',
      ),
    );
  }
  if (rawSecurities !== null && rawSecurities.length === 0) {
    issues.push(
      issue(
        file,
        'EMPTY_ROSTER_SECURITIES',
        'securities',
        'eligible-roster.json must contain at least one security; empty placeholder rosters are not operational identity data',
      ),
    );
  }
  if (rawIssuers === null || rawSecurities === null) {
    return { roster: null, issues };
  }

  const issuers: RosterIssuer[] = [];
  const seenIssuerIds = new Set<string>();
  const seenCins = new Map<string, string>();
  const seenEquityIsins = new Map<string, string>();

  for (const [index, raw] of rawIssuers.entries()) {
    if (!isPlainObject(raw)) {
      issues.push(
        issue(
          file,
          'INVALID_RECORD_TYPE',
          `issuers[${index}]`,
          `issuer record must be a JSON object, received ${describeValueKind(raw)}`,
        ),
      );
      continue;
    }
    const record = raw;
    const subject = readString(record, 'issuerId') ?? `issuers[${index}]`;
    const issuerIdRaw = readString(record, 'issuerId');
    if (issuerIdRaw === null) {
      issues.push(issue(file, 'ISSUER_ID_MISSING', subject, 'issuerId is required'));
      continue;
    }
    let issuerId: string;
    try {
      issuerId = parseIssuerId(issuerIdRaw);
    } catch (error) {
      issues.push(
        issue(file, error instanceof IdError ? error.code : 'ISSUER_ID_INVALID', subject, String((error as Error).message)),
      );
      continue;
    }
    if (seenIssuerIds.has(issuerId)) {
      issues.push(issue(file, 'DUPLICATE_ISSUER', subject, 'issuer appears more than once'));
      continue;
    }
    seenIssuerIds.add(issuerId);

    const cin = readString(record, 'cin');
    const equityIsin = readString(record, 'equityIsin');
    const basis: RosterIssuer['issuerKeyBasis'] = issuerId.startsWith('IN:CIN:') ? 'CIN' : 'EQUITY_ISIN';
    if (basis === 'CIN') {
      if (cin === null || !isValidCin(cin)) {
        issues.push(issue(file, 'CIN_INVALID', subject, 'a CIN-keyed issuer requires a structurally valid CIN'));
        continue;
      }
      if (issuerId !== `IN:CIN:${cin.toUpperCase()}`) {
        issues.push(issue(file, 'ISSUER_KEY_CONFLICT', subject, `issuerId does not match its CIN ${cin}`));
        continue;
      }
      const previous = seenCins.get(cin.toUpperCase());
      if (previous !== undefined && previous !== issuerId) {
        issues.push(issue(file, 'ISSUER_KEY_CONFLICT', subject, `CIN ${cin} is claimed by ${previous} as well`));
        continue;
      }
      seenCins.set(cin.toUpperCase(), issuerId);
    } else {
      if (equityIsin === null || !isValidIsin(equityIsin)) {
        issues.push(issue(file, 'ISIN_INVALID', subject, 'an equity-ISIN-keyed issuer requires a valid ISIN'));
        continue;
      }
      if (issuerId !== `IN:EQISIN:${equityIsin.toUpperCase()}`) {
        issues.push(issue(file, 'ISSUER_KEY_CONFLICT', subject, `issuerId does not match its equity ISIN ${equityIsin}`));
        continue;
      }
    }
    if (equityIsin !== null) {
      const previous = seenEquityIsins.get(equityIsin.toUpperCase());
      if (previous !== undefined && previous !== issuerId) {
        issues.push(
          issue(file, 'ISSUER_KEY_CONFLICT', subject, `equity ISIN ${equityIsin} is claimed by ${previous} as well`),
        );
        continue;
      }
      seenEquityIsins.set(equityIsin.toUpperCase(), issuerId);
    }

    const status = readString(record, 'status') ?? 'ELIGIBLE';
    if (status !== 'ELIGIBLE' && status !== 'EXCLUDED') {
      issues.push(issue(file, 'INVALID_STATUS', subject, `status "${status}" is not ELIGIBLE|EXCLUDED`));
      continue;
    }
    if (record.foreignIssuer !== undefined && typeof record.foreignIssuer !== 'boolean') {
      issues.push(issue(file, 'INVALID_FIELD_TYPE', subject, 'foreignIssuer must be a boolean when supplied'));
      continue;
    }
    issuers.push({
      issuerId,
      legalName: readString(record, 'legalName') ?? issuerId,
      cin: cin === null ? null : cin.toUpperCase(),
      equityIsin: equityIsin === null ? null : equityIsin.toUpperCase(),
      issuerKeyBasis: basis,
      sector: readString(record, 'sector') ?? 'UNCLASSIFIED',
      subSegment: readString(record, 'subSegment'),
      status,
      statusReason: readString(record, 'statusReason'),
      foreignIssuer: record.foreignIssuer === true,
    });
  }

  const issuerById = new Map(issuers.map((issuer) => [issuer.issuerId, issuer]));
  const securities: RosterSecurity[] = [];
  const seenSecurityIds = new Set<string>();
  const seenIsins = new Map<string, string>();

  for (const [index, raw] of rawSecurities.entries()) {
    if (!isPlainObject(raw)) {
      issues.push(
        issue(
          file,
          'INVALID_RECORD_TYPE',
          `securities[${index}]`,
          `security record must be a JSON object, received ${describeValueKind(raw)}`,
        ),
      );
      continue;
    }
    const record = raw;
    const subject = readString(record, 'securityId') ?? `securities[${index}]`;
    const securityIdRaw = readString(record, 'securityId');
    const isinRaw = readString(record, 'isin');
    if (securityIdRaw === null || isinRaw === null) {
      issues.push(issue(file, 'SECURITY_INCOMPLETE', subject, 'securityId and isin are required'));
      continue;
    }
    if (!isValidIsin(isinRaw)) {
      issues.push(issue(file, 'ISIN_INVALID', subject, `"${isinRaw}" is not a valid ISIN`));
      continue;
    }
    let securityId: string;
    try {
      securityId = parseSecurityId(securityIdRaw);
    } catch (error) {
      issues.push(issue(file, 'SECURITY_ID_INVALID', subject, String((error as Error).message)));
      continue;
    }
    if (securityId !== `IN:ISIN:${isinRaw.toUpperCase()}`) {
      issues.push(issue(file, 'ISSUER_KEY_CONFLICT', subject, 'securityId does not match its ISIN'));
      continue;
    }
    if (seenSecurityIds.has(securityId)) {
      issues.push(issue(file, 'DUPLICATE_SECURITY', subject, 'security appears more than once'));
      continue;
    }
    seenSecurityIds.add(securityId);
    const duplicateIsin = seenIsins.get(isinRaw.toUpperCase());
    if (duplicateIsin !== undefined) {
      issues.push(issue(file, 'DUPLICATE_ISIN', subject, `ISIN already belongs to ${duplicateIsin}`));
      continue;
    }
    seenIsins.set(isinRaw.toUpperCase(), securityId);

    const issuerIdRaw = readString(record, 'issuerId');
    if (issuerIdRaw === null || !issuerById.has(issuerIdRaw)) {
      issues.push(issue(file, 'UNKNOWN_ISSUER', subject, `issuer "${String(issuerIdRaw)}" is not in the roster`));
      continue;
    }
    const instrumentType = readString(record, 'instrumentType') ?? 'EQUITY';
    if (!(INSTRUMENT_TYPES as readonly string[]).includes(instrumentType)) {
      issues.push(issue(file, 'INVALID_INSTRUMENT_TYPE', subject, `"${instrumentType}" is not a known instrument class`));
      continue;
    }
    const status = readString(record, 'status') ?? (instrumentType === 'EQUITY' ? 'ASSESSABLE' : 'OUT_OF_SCOPE');
    if (status !== 'ASSESSABLE' && status !== 'OUT_OF_SCOPE' && status !== 'INELIGIBLE') {
      issues.push(issue(file, 'INVALID_STATUS', subject, `status "${status}" is not a known security status`));
      continue;
    }
    if (status === 'ASSESSABLE' && instrumentType !== 'EQUITY') {
      issues.push(
        issue(file, 'ASSESSABLE_NON_EQUITY', subject, `a ${instrumentType} security may not be marked ASSESSABLE in v1`),
      );
      continue;
    }
    // Governed NSE 4-tier industry classification. Absent/null loads as UNVERIFIED (the resolver
    // refuses assessability); present-but-malformed refuses the whole file — a half-stated
    // classification is worse than none, because a tier can never be repaired by inference.
    const industryRaw = record.industryClassification;
    let industryClassification: IndustryClassification | null = null;
    if (industryRaw !== undefined && industryRaw !== null) {
      const tier = (value: unknown): string | null =>
        typeof value === 'string' && value.trim() !== '' && value.trim().length <= 128 ? value.trim() : null;
      const ic = isPlainObject(industryRaw) ? industryRaw : null;
      const macroEconomy = ic === null ? null : tier(ic.macroEconomy);
      const icSector = ic === null ? null : tier(ic.sector);
      const icIndustry = ic === null ? null : tier(ic.industry);
      const icBasic = ic === null ? null : tier(ic.basicIndustry);
      const icAsOf = ic === null ? null : readString(ic, 'classificationAsOf');
      if (
        ic === null ||
        ic.taxonomy !== 'NSE_INDUSTRY_CLASSIFICATION' ||
        icAsOf === null ||
        !isIsoCalendarDate(icAsOf) ||
        macroEconomy === null ||
        icSector === null ||
        icIndustry === null ||
        icBasic === null
      ) {
        issues.push(
          issue(
            file,
            'INDUSTRY_CLASSIFICATION_INVALID',
            subject,
            'industryClassification must be {taxonomy:"NSE_INDUSTRY_CLASSIFICATION", classificationAsOf:YYYY-MM-DD, macroEconomy, sector, industry, basicIndustry} with all four tiers non-empty',
          ),
        );
        continue;
      }
      industryClassification = {
        taxonomy: 'NSE_INDUSTRY_CLASSIFICATION',
        classificationAsOf: icAsOf,
        macroEconomy,
        sector: icSector,
        industry: icIndustry,
        basicIndustry: icBasic,
      };
    }
    securities.push({
      securityId,
      issuerId: issuerIdRaw,
      isin: isinRaw.toUpperCase(),
      instrumentType,
      status,
      statusReason: readString(record, 'statusReason'),
      industryClassification,
    });
  }

  // An issuer that declares an equity ISIN must actually own a security with that ISIN (AC-1.5).
  for (const issuer of issuers) {
    if (issuer.equityIsin === null) continue;
    const owns = securities.some(
      (security) => security.issuerId === issuer.issuerId && security.isin === issuer.equityIsin,
    );
    if (!owns) {
      issues.push(
        issue(
          file,
          'ISSUER_KEY_CONFLICT',
          issuer.issuerId,
          `declares equity ISIN ${issuer.equityIsin} but no security with that ISIN belongs to it`,
        ),
      );
    }
  }

  if (issues.length > 0 || rosterLabel === null) return { roster: null, issues };
  return {
    roster: {
      schemaVersion: IDENTITY_SCHEMA,
      rosterLabel,
      issuers,
      securities,
    },
    issues,
  };
}

/**
 * The SOURCE-MAPPING BOUNDARY for raw listing series tokens (W04 D4-c).
 *
 * Exchanges publish their series/group as a padded and sometimes lower-cased field — BSE emits group
 * `'B '`, and a host export can emit `'b'`. This function is the ONLY place such a raw token is turned
 * into a canonical series, and all it does is `trim` + upper-case: it never widens the vocabulary, never
 * maps one series onto another and never rescues an unknown token. A raw value that does not canonicalise
 * to a series valid FOR that exchange returns `null`, which the caller reports and refuses.
 *
 * The returned object keeps `rawSeries` VERBATIM, so the listing that is admitted for `'B '` records
 * `rawSeries: 'B '` as provenance: the canonical `ListingId` says `B`, and the evidence still shows
 * exactly what the source said.
 *
 * This deliberately does NOT relax the contract parser. `parseListingId`/`listingId` in
 * `contracts/ids.ts` stay byte-exact, so `IN:BSE:500209:B :EQUITY` is never a valid canonical listing —
 * only a value normalized here and then composed through `listingId()` can become one.
 */
export function normalizeSourceListingSeries(
  exchange: string,
  rawSeries: string,
): { readonly series: ListingSeries; readonly rawSeries: string } | null {
  if (typeof rawSeries !== 'string') return null;
  const canonical = rawSeries.trim().toUpperCase();
  if (canonical === '') return null;
  if (!isKnownListingSeries(canonical)) return null;
  if (!isListingSeriesForExchange(exchange, canonical)) return null;
  return { series: canonical, rawSeries };
}

/** Raw series/group fields a source export may carry on a listing entry, in precedence order. */
const RAW_SERIES_FIELDS = ['series', 'group'] as const;

export function validateListingMap(
  text: string,
  roster: EligibleRoster,
): { listingMap: ListingMap | null; issues: readonly SourceIssue[] } {
  const file = 'listing-map.json' as const;
  const issues: SourceIssue[] = [];
  const root = readRootObject(text, file, issues);
  if (root === null) return { listingMap: null, issues };

  if (root.schemaVersion !== IDENTITY_SCHEMA) {
    issues.push(issue(file, 'SCHEMA_MISMATCH', file, `expected ${IDENTITY_SCHEMA}`));
    return { listingMap: null, issues };
  }

  const rawEntries = readRequiredArray(root, 'entries', file, 'entries', issues);
  if (rawEntries === null) return { listingMap: null, issues };
  if (rawEntries.length === 0) {
    issues.push(
      issue(
        file,
        'EMPTY_LISTING_MAP',
        'entries',
        'listing-map.json must contain at least one listing entry; empty placeholder listing maps are not operational identity data',
      ),
    );
    return { listingMap: null, issues };
  }

  const securityById = new Map(roster.securities.map((security) => [security.securityId, security]));
  const entries: ListingMapEntry[] = [];
  const byKey = new Map<string, ListingMapEntry[]>();

  for (const [index, raw] of rawEntries.entries()) {
    if (!isPlainObject(raw)) {
      issues.push(
        issue(
          file,
          'INVALID_RECORD_TYPE',
          `entries[${index}]`,
          `listing entry must be a JSON object, received ${describeValueKind(raw)}`,
        ),
      );
      continue;
    }
    const record = raw;
    const subject = readString(record, 'listingId') ?? `entries[${index}]`;
    const listingIdRaw = readString(record, 'listingId');
    if (listingIdRaw === null) {
      issues.push(issue(file, 'LISTING_ID_MISSING', subject, 'listingId is required'));
      continue;
    }
    let listingId: string;
    try {
      listingId = parseListingId(listingIdRaw);
    } catch (error) {
      issues.push(
        issue(file, error instanceof IdError ? error.code : 'LISTING_ID_INVALID', subject, String((error as Error).message)),
      );
      continue;
    }
    const parts = listingId.split(':');
    const exchange = parts[1]!;
    const symbol = parts[2]!;
    const series = parts[3]!;
    const instrumentType = parts[4]!;
    if (!(EXCHANGES as readonly string[]).includes(exchange)) {
      issues.push(issue(file, 'EXCHANGE_NOT_SUPPORTED', subject, exchange));
      continue;
    }
    // Exchange and series are validated together (W04 D4-c): `A`/`B` are BSE series, never NSE; `BE`/`BZ`/
    // `N1`/`W1`/`SM`/`IT`/`MT` are NSE series, never BSE; `EQ` is accepted on BSE only as grandfathered
    // historical compatibility.
    if (!isKnownListingSeries(series)) {
      issues.push(issue(file, 'INVALID_SERIES', subject, series));
      continue;
    }
    if (!isListingSeriesForExchange(exchange, series)) {
      issues.push(
        issue(
          file,
          'INVALID_SERIES_FOR_EXCHANGE',
          subject,
          `series ${series} is not a ${exchange} listing series (allowed: ${(listingSeriesForExchange(exchange) ?? []).join(', ')})`,
        ),
      );
      continue;
    }
    if (listingId !== composeListingId({ exchange: exchange as never, symbol, series: series as never, instrumentType: instrumentType as never })) {
      issues.push(issue(file, 'LISTING_ID_INVALID', subject, 'listingId is not in canonical form'));
      continue;
    }

    const securityIdRaw = readString(record, 'securityId');
    const security = securityIdRaw === null ? undefined : securityById.get(securityIdRaw);
    if (security === undefined) {
      issues.push(issue(file, 'UNKNOWN_SECURITY', subject, `security "${String(securityIdRaw)}" is not in the roster`));
      continue;
    }
    if (security.instrumentType !== instrumentType) {
      issues.push(
        issue(file, 'INSTRUMENT_MISMATCH', subject, `listing declares ${instrumentType} but the security is ${security.instrumentType}`),
      );
      continue;
    }
    const effectiveFrom = readString(record, 'effectiveFrom');
    const effectiveToRaw = record.effectiveTo;
    if (effectiveToRaw !== undefined && effectiveToRaw !== null && typeof effectiveToRaw !== 'string') {
      issues.push(issue(file, 'INVALID_DATE', subject, 'effectiveTo must be a YYYY-MM-DD date string or null'));
      continue;
    }
    const effectiveTo = readString(record, 'effectiveTo');
    if (effectiveFrom === null) {
      issues.push(issue(file, 'EFFECTIVE_FROM_MISSING', subject, 'effectiveFrom is required'));
      continue;
    }
    if (!isIsoCalendarDate(effectiveFrom)) {
      issues.push(issue(file, 'INVALID_DATE', subject, `effectiveFrom "${effectiveFrom}" is not a valid YYYY-MM-DD date`));
      continue;
    }
    if (effectiveTo !== null && !isIsoCalendarDate(effectiveTo)) {
      issues.push(issue(file, 'INVALID_DATE', subject, `effectiveTo "${effectiveTo}" is not a valid YYYY-MM-DD date`));
      continue;
    }
    if (effectiveTo !== null && effectiveTo < effectiveFrom) {
      issues.push(issue(file, 'WINDOW_INVERTED', subject, `${effectiveFrom}..${effectiveTo}`));
      continue;
    }

    // Raw source series/group token (`'B '` from BSE). Normalized at THIS boundary only; the canonical
    // listing id above is never rewritten, and a raw value that does not agree with the id fails closed.
    const rawSeriesField = RAW_SERIES_FIELDS.map((field) => record[field]).find(
      (value): value is string => typeof value === 'string' && value !== '',
    );
    let rawSeries: string | undefined;
    if (rawSeriesField !== undefined) {
      const normalized = normalizeSourceListingSeries(exchange, rawSeriesField);
      if (normalized === null) {
        issues.push(
          issue(
            file,
            'SERIES_NOT_VALID_FOR_EXCHANGE',
            subject,
            `raw source series "${rawSeriesField}" does not normalize to a ${exchange} listing series`,
          ),
        );
        continue;
      }
      if (normalized.series !== series) {
        issues.push(
          issue(
            file,
            'SERIES_CONFLICT',
            subject,
            `raw source series "${rawSeriesField}" normalizes to ${normalized.series} but the listing id declares ${series}`,
          ),
        );
        continue;
      }
      if (normalized.rawSeries !== series) rawSeries = normalized.rawSeries;
    }

    const variantsRaw = record.seriesVariants;
    let seriesVariants: string[] | undefined;
    if (variantsRaw !== undefined) {
      if (!Array.isArray(variantsRaw)) {
        issues.push(issue(file, 'INVALID_SERIES_VARIANTS', subject, 'seriesVariants must be an array of broker-observation series strings'));
        continue;
      }
      const cleaned: string[] = [];
      const seen = new Set<string>();
      let ok = true;
      for (const member of variantsRaw) {
        if (typeof member !== 'string') {
          issues.push(issue(file, 'INVALID_SERIES_VARIANTS', subject, 'each seriesVariants member must be a string'));
          ok = false;
          break;
        }
        const variant = member.trim().toUpperCase();
        if (!/^[A-Z0-9]{1,4}$/.test(variant)) {
          issues.push(issue(file, 'INVALID_SERIES_VARIANTS', subject, `broker series variant "${member}" is not a 1-4 character alphanumeric code`));
          ok = false;
          break;
        }
        if (variant === series) {
          issues.push(issue(file, 'INVALID_SERIES_VARIANTS', subject, 'a seriesVariants member equals the listing own series; declared variants must differ from it'));
          ok = false;
          break;
        }
        if (seen.has(variant)) {
          issues.push(issue(file, 'INVALID_SERIES_VARIANTS', subject, `duplicate seriesVariants member "${variant}"`));
          ok = false;
          break;
        }
        seen.add(variant);
        cleaned.push(variant);
      }
      if (!ok) continue;
      // Intentionally NOT restricted to LISTING_SERIES — the union of the governed PER-EXCHANGE sets
      // (W04 D4-c). A variant exists precisely because a broker may emit a series code that is not this
      // listing's governed series: ASK Automotive's governed NSE `EQ` listing admits an observed `B`.
      // Since W04 D4-c `B` IS a governed BSE series and therefore lies INSIDE the union, so membership
      // of the union is not — and must not become — the admission rule. The rule stays per-listing and
      // owner-declared (1-4 alphanumerics, never the listing's own series, no duplicates) and is never
      // inferred; an NSE listing still cannot BECOME a `B` listing on the strength of a declaration.
      seriesVariants = cleaned;
    }

    /*
     * SYMBOL VARIANTS — the symbol counterpart of `seriesVariants`, validated with the same discipline.
     *
     * ASKAUTOLTD: the accepted BSE listing is the scrip listing `IN:BSE:544022:B:EQUITY` (governed
     * symbol `544022`), while the broker reports the NSE trading symbol `ASKAUTOLTD`. An owner-declared
     * variant lets an observation whose ISIN already identified exactly one security resolve to that
     * security's single BSE listing instead of failing on symbol spelling alone.
     *
     * Rules mirror `seriesVariants`: an array of non-empty strings, 1-32 characters from the listing
     * symbol alphabet, never equal to the listing's own symbol, no duplicates. Membership is NOT
     * inferred from anything and a listing with no declaration never matches a variant observation.
     */
    const symbolVariantsRaw = record.symbolVariants;
    let symbolVariants: string[] | undefined;
    if (symbolVariantsRaw !== undefined) {
      if (!Array.isArray(symbolVariantsRaw)) {
        issues.push(issue(file, 'INVALID_SYMBOL_VARIANTS', subject, 'symbolVariants must be an array of broker-observation symbol strings'));
        continue;
      }
      const cleanedSymbols: string[] = [];
      const seenSymbols = new Set<string>();
      let ok = true;
      for (const member of symbolVariantsRaw) {
        if (typeof member !== 'string') {
          issues.push(issue(file, 'INVALID_SYMBOL_VARIANTS', subject, 'each symbolVariants member must be a string'));
          ok = false;
          break;
        }
        const variant = member.trim().toUpperCase();
        if (!/^[A-Z0-9&\-]{1,32}$/.test(variant)) {
          issues.push(issue(file, 'INVALID_SYMBOL_VARIANTS', subject, `broker symbol variant "${member}" is not a 1-32 character listing symbol`));
          ok = false;
          break;
        }
        if (variant === symbol) {
          issues.push(issue(file, 'INVALID_SYMBOL_VARIANTS', subject, 'a symbolVariants member equals the listing own symbol; declared variants must differ from it'));
          ok = false;
          break;
        }
        if (seenSymbols.has(variant)) {
          issues.push(issue(file, 'INVALID_SYMBOL_VARIANTS', subject, `duplicate symbolVariants member "${variant}"`));
          ok = false;
          break;
        }
        seenSymbols.add(variant);
        cleanedSymbols.push(variant);
      }
      if (!ok) continue;
      symbolVariants = cleanedSymbols;
    }

    // Governed BSE scrip code: BSE-venue only, six digits, and equal to the governed symbol (the
    // symbol of a BSE listing IS the scrip code). Absent loads as UNVERIFIED (resolver refuses
    // assessability); a malformed or misplaced value refuses the file.
    const bseScripRaw = record.bseScripCode;
    let bseScripCode: string | undefined;
    if (bseScripRaw !== undefined && bseScripRaw !== null) {
      if (typeof bseScripRaw !== 'string' || !/^\d{6}$/.test(bseScripRaw)) {
        issues.push(issue(file, 'BSE_SCRIP_INVALID', subject, `bseScripCode "${String(bseScripRaw)}" is not a six-digit BSE scrip code`));
        continue;
      }
      if (exchange !== 'BSE') {
        issues.push(issue(file, 'BSE_SCRIP_ON_NON_BSE', subject, 'bseScripCode is a BSE venue identifier and must not appear on a non-BSE listing'));
        continue;
      }
      if (bseScripRaw !== symbol) {
        issues.push(issue(file, 'BSE_SCRIP_SYMBOL_MISMATCH', subject, `bseScripCode ${bseScripRaw} does not equal the governed BSE symbol ${symbol}`));
        continue;
      }
      bseScripCode = bseScripRaw;
    }

    const entry: ListingMapEntry = {
      listingId,
      securityId: security.securityId,
      issuerId: security.issuerId,
      exchange,
      symbol,
      series,
      instrumentType,
      effectiveFrom,
      effectiveTo,
      sourceRef: readString(record, 'sourceRef') ?? 'listing-map',
      ...(rawSeries === undefined ? {} : { rawSeries }),
      ...(seriesVariants === undefined ? {} : { seriesVariants }),
      ...(symbolVariants === undefined ? {} : { symbolVariants }),
      ...(bseScripCode === undefined ? {} : { bseScripCode }),
    };
    entries.push(entry);
    const bucket = byKey.get(listingId) ?? [];
    bucket.push(entry);
    byKey.set(listingId, bucket);
  }

  // Two windows of the SAME listing must not overlap: that would be two identities for one key.
  for (const [key, bucket] of byKey) {
    const sorted = [...bucket].sort((a, b) => a.effectiveFrom.localeCompare(b.effectiveFrom));
    for (let i = 1; i < sorted.length; i += 1) {
      const previous = sorted[i - 1]!;
      const current = sorted[i]!;
      const previousEnd = previous.effectiveTo ?? '9999-12-31';
      if (current.effectiveFrom <= previousEnd) {
        issues.push(
          issue(file, 'AMBIGUOUS_LISTING', key, `overlapping windows ${previous.effectiveFrom}..${previousEnd} and ${current.effectiveFrom}..`),
        );
      }
    }
  }

  if (issues.length > 0) return { listingMap: null, issues };
  return { listingMap: { schemaVersion: IDENTITY_SCHEMA, entries }, issues };
}

export function validateCorporateActionTable(
  text: string,
  roster: EligibleRoster,
): { table: CorporateActionTable | null; issues: readonly SourceIssue[] } {
  const file = 'corporate-actions.json' as const;
  const issues: SourceIssue[] = [];
  const root = readRootObject(text, file, issues);
  if (root === null) return { table: null, issues };

  if (root.schemaVersion !== IDENTITY_SCHEMA) {
    issues.push(issue(file, 'SCHEMA_MISMATCH', file, `expected ${IDENTITY_SCHEMA}`));
    return { table: null, issues };
  }

  // Explicit `actions: []` IS contractually permitted when no corporate actions exist;
  // missing or non-array `actions` fails closed.
  const rawActions = readRequiredArray(root, 'actions', file, 'actions', issues);
  if (rawActions === null) return { table: null, issues };
  const coverageDeclared = Object.prototype.hasOwnProperty.call(root, 'coverage');
  const rawCoverage = !coverageDeclared ? [] : Array.isArray(root.coverage) ? root.coverage : null;
  if (rawCoverage === null) {
    issues.push(issue(file, 'INVALID_ARRAY_TYPE', 'coverage', 'optional coverage field must be an array when supplied'));
    return { table: null, issues };
  }
  const coverageResult = validateCorporateActionCoverage(rawCoverage, roster);
  issues.push(...coverageResult.issues);
  const actionsResult = validateCorporateActionRecords(rawActions, new Set(roster.issuers.map((issuer) => issuer.issuerId)));
  issues.push(...actionsResult.issues);
  if (actionsResult.table === null || issues.length > 0) return { table: null, issues };
  // Preserve the legacy table shape when the optional coverage member was absent. Adding a defaulted
  // `coverage: []` here would change the content version and identity binding of untouched source files.
  return {
    table: coverageDeclared
      ? { ...actionsResult.table, coverage: coverageResult.coverage }
      : actionsResult.table,
    issues,
  };
}

function validateCorporateActionCoverage(
  rawCoverage: readonly unknown[],
  roster: EligibleRoster,
): { readonly coverage: readonly CorporateActionCoverageRecord[]; readonly issues: readonly SourceIssue[] } {
  const file = 'corporate-actions.json' as const;
  const issues: SourceIssue[] = [];
  const coverage: CorporateActionCoverageRecord[] = [];
  const seen = new Set<string>();
  for (const [index, raw] of rawCoverage.entries()) {
    const subject = `coverage[${index}]`;
    if (!isPlainObject(raw)) {
      issues.push(issue(file, 'INVALID_RECORD_TYPE', subject, 'coverage record must be an object'));
      continue;
    }
    const issuerId = readString(raw, 'issuerId');
    const securityId = readString(raw, 'securityId');
    const coveredFrom = readString(raw, 'coveredFrom');
    const coveredThrough = readString(raw, 'coveredThrough');
    const checkedAt = readString(raw, 'checkedAt');
    const sourceRef = readString(raw, 'sourceRef');
    const status = readString(raw, 'status');
    if (issuerId === null || securityId === null || coveredFrom === null || coveredThrough === null || checkedAt === null || sourceRef === null || status === null) {
      issues.push(issue(file, 'COVERAGE_INCOMPLETE', subject, 'issuerId, securityId, coveredFrom, coveredThrough, checkedAt, sourceRef, and status are required'));
      continue;
    }
    const security = roster.securities.find((entry) => entry.securityId === securityId && entry.issuerId === issuerId && entry.instrumentType === 'EQUITY');
    if (roster.issuers.every((entry) => entry.issuerId !== issuerId) || security === undefined) {
      issues.push(issue(file, 'COVERAGE_IDENTITY_MISMATCH', subject, 'coverage issuer/security pair must identify one roster equity security'));
      continue;
    }
    if (!isIsoCalendarDate(coveredFrom) || !isIsoCalendarDate(coveredThrough) || coveredFrom > coveredThrough) {
      issues.push(issue(file, 'COVERAGE_DATE_INVALID', subject, 'coverage window must be ordered valid YYYY-MM-DD dates'));
      continue;
    }
    if (!isIsoInstant(checkedAt) || checkedAt.slice(0, 10) < coveredThrough) {
      issues.push(issue(file, 'COVERAGE_CHECK_TIME_INVALID', subject, 'checkedAt must be an ISO instant on or after coveredThrough'));
      continue;
    }
    if (status !== 'COMPLETE') {
      issues.push(issue(file, 'COVERAGE_NOT_COMPLETE', subject, 'only explicit COMPLETE coverage is admissible for W-33'));
      continue;
    }
    const key = `${issuerId}\u0000${securityId}`;
    if (seen.has(key)) {
      issues.push(issue(file, 'COVERAGE_DUPLICATE', subject, 'only one exact issuer/security coverage row is permitted'));
      continue;
    }
    seen.add(key);
    coverage.push({ issuerId, securityId, coveredFrom, coveredThrough, checkedAt, sourceRef, status: 'COMPLETE' });
  }
  return { coverage, issues };
}

/** Shared fail-closed record validation for identity files and dataset ingestion. No JSON round-trip:
 * non-finite runtime numbers must be rejected, not converted to null before validation. */
export function validateCorporateActionRecords(
  rawActions: readonly unknown[],
  issuerIds: ReadonlySet<string>,
): { table: CorporateActionTable | null; issues: readonly SourceIssue[] } {
  const file = 'corporate-actions.json' as const;
  const issues: SourceIssue[] = [];
  const actions: CorporateActionRecord[] = [];
  const seen = new Set<string>();

  for (const [index, raw] of rawActions.entries()) {
    if (!isPlainObject(raw)) {
      issues.push(
        issue(
          file,
          'INVALID_RECORD_TYPE',
          `actions[${index}]`,
          `corporate action record must be a JSON object, received ${describeValueKind(raw)}`,
        ),
      );
      continue;
    }
    const record = raw;
    const subject = readString(record, 'actionId') ?? `actions[${index}]`;
    const actionId = readString(record, 'actionId');
    const type = readString(record, 'type');
    const effectiveDate = readString(record, 'effectiveDate');
    const subjectIssuerId = readString(record, 'subjectIssuerId');
    if (actionId === null || type === null || effectiveDate === null || subjectIssuerId === null) {
      issues.push(issue(file, 'ACTION_INCOMPLETE', subject, 'actionId, type, effectiveDate and subjectIssuerId are required'));
      continue;
    }
    if (!isIsoCalendarDate(effectiveDate)) {
      issues.push(issue(file, 'INVALID_DATE', subject, `effectiveDate "${effectiveDate}" is not a valid YYYY-MM-DD date`));
      continue;
    }
    if (seen.has(actionId)) {
      issues.push(issue(file, 'DUPLICATE_ACTION', subject, 'actionId appears more than once'));
      continue;
    }
    seen.add(actionId);
    if (!CORPORATE_ACTION_TYPES.has(type)) {
      issues.push(issue(file, 'UNKNOWN_ACTION_TYPE', subject, type));
      continue;
    }
    if (!issuerIds.has(subjectIssuerId)) {
      issues.push(issue(file, 'UNKNOWN_ISSUER', subject, `subject issuer ${subjectIssuerId} is not in the roster`));
      continue;
    }
    if (record.perShareComparable !== undefined && typeof record.perShareComparable !== 'boolean') {
      issues.push(issue(file, 'INVALID_FIELD_TYPE', subject, 'perShareComparable must be a boolean'));
      continue;
    }
    const adjustmentFactorRaw = record.adjustmentFactor;
    if (
      adjustmentFactorRaw !== undefined &&
      adjustmentFactorRaw !== null &&
      (typeof adjustmentFactorRaw !== 'number' || !Number.isFinite(adjustmentFactorRaw))
    ) {
      issues.push(issue(file, 'INVALID_FACTOR', subject, 'adjustmentFactor must be a finite number or null'));
      continue;
    }
    const adjustmentFactor = typeof adjustmentFactorRaw === 'number' ? adjustmentFactorRaw : null;
    if (adjustmentFactor !== null && adjustmentFactor <= 0) {
      issues.push(issue(file, 'INVALID_FACTOR', subject, 'adjustmentFactor must be greater than zero'));
      continue;
    }
    const rawSuccessors = readRequiredArray(record, 'successors', file, `${subject}.successors`, issues);
    if (rawSuccessors === null) {
      continue;
    }
    let successorInvalid = false;
    const successors = rawSuccessors.map((successor) => {
      if (!isPlainObject(successor)) {
        successorInvalid = true;
        return { issuerId: '', ratio: Number.NaN };
      }
      return {
        issuerId: readString(successor, 'issuerId') ?? '',
        ratio: typeof successor.ratio === 'number' && Number.isFinite(successor.ratio) ? successor.ratio : Number.NaN,
      };
    });
    if (successorInvalid || successors.some((successor) => successor.issuerId === '' || !Number.isFinite(successor.ratio))) {
      issues.push(issue(file, 'SUCCESSOR_INVALID', subject, 'each successor needs an issuerId and a numeric ratio'));
      continue;
    }
    if (successors.some((successor) => successor.ratio <= 0) ||
        new Set(successors.map((successor) => successor.issuerId)).size !== successors.length) {
      issues.push(issue(file, 'SUCCESSOR_INVALID', subject, 'successor ratios must be positive and issuerIds distinct'));
      continue;
    }
    if (successors.length > 0) {
      const total = successors.reduce((sum, successor) => sum + successor.ratio, 0);
      if (Math.abs(total - 1) > 1e-6) {
        issues.push(issue(file, 'SUCCESSOR_WEIGHTS_DO_NOT_RECONCILE', subject, `ratios sum to ${total}, expected 1`));
        continue;
      }
    }
    if ((type === 'MERGER' || type === 'DEMERGER') && successors.length === 0) {
      issues.push(issue(file, 'SUCCESSORS_REQUIRED', subject, `${type} requires successor mappings`));
      continue;
    }
    actions.push({
      actionId,
      type: type as CorporateActionRecord['type'],
      effectiveDate,
      subjectIssuerId,
      subjectSecurityId: readString(record, 'subjectSecurityId'),
      perShareComparable: record.perShareComparable === true,
      adjustmentFactor,
      factorBasis: readString(record, 'factorBasis'),
      successors,
      sourceRef: readString(record, 'sourceRef') ?? 'corporate-actions',
    });
  }

  if (issues.length > 0) return { table: null, issues };
  return { table: { schemaVersion: IDENTITY_SCHEMA, actions }, issues };
}

export interface IdentitySourceTexts {
  readonly roster: string;
  readonly listingMap: string;
  readonly corporateActions: string;
  readonly dataClass?: IdentitySources['rosterDataClass'];
}

/** Validate and version all three files. Any issue in any file rejects the whole set. */
export function loadIdentitySources(texts: IdentitySourceTexts): SourceLoadResult {
  const issues: SourceIssue[] = [];
  const rosterResult = validateRoster(texts.roster);
  issues.push(...rosterResult.issues);
  if (rosterResult.roster === null) {
    issues.push(...precheckListingMapContainer(texts.listingMap));
    issues.push(...precheckCorporateActionContainer(texts.corporateActions));
    return { available: false, issues };
  }
  const roster = rosterResult.roster;

  const listingResult = validateListingMap(texts.listingMap, roster);
  issues.push(...listingResult.issues);
  const actionResult = validateCorporateActionTable(texts.corporateActions, roster);
  issues.push(...actionResult.issues);
  if (listingResult.listingMap === null || actionResult.table === null) return { available: false, issues };

  const rosterDigest = digestOf(roster);
  const listingMapDigest = digestOf(listingResult.listingMap);
  const corporateActionTableDigest = digestOf(actionResult.table);

  return {
    available: true,
    sources: {
      roster,
      listingMap: listingResult.listingMap,
      corporateActionTable: actionResult.table,
      versions: {
        rosterVersion: rosterDigest,
        listingMapVersion: listingMapDigest,
        corporateActionTableVersion: corporateActionTableDigest,
        rosterDigest,
        listingMapDigest,
        corporateActionTableDigest,
      },
      rosterDataClass:
        texts.dataClass ??
        (/synthetic/i.test(roster.rosterLabel) ? 'SYNTHETIC_FIXTURE' : 'OPERATOR_SUPPLIED'),
      sourceSummary: {
        issuerCount: roster.issuers.length,
        securityCount: roster.securities.length,
        listingCount: listingResult.listingMap.entries.length,
        corporateActionCount: actionResult.table.actions.length,
        corporateActionsEmpty: actionResult.table.actions.length === 0,
      },
    },
  };
}

export const IDENTITY_DIR_SUBDIR = 'identity' as const;
export const IDENTITY_FILE_NAMES = Object.freeze({
  roster: 'eligible-roster.json',
  listingMap: 'listing-map.json',
  corporateActions: 'corporate-actions.json',
});

/** `${IIPS_DATA_DIR}/investment/identity`. */
export function resolveIdentityDir(dataRoot?: string): string {
  const root = dataRoot ?? process.env.IIPS_DATA_DIR ?? resolve(process.cwd(), '.iips-data');
  return join(resolve(root), 'investment', IDENTITY_DIR_SUBDIR);
}

/** Load the three identity files from disk. Missing or unreadable files fail closed with bounded issues. */
export function loadIdentitySourcesFromDir(dir: string = resolveIdentityDir()): SourceLoadResult {
  const entries = [
    ['roster', IDENTITY_FILE_NAMES.roster, join(dir, IDENTITY_FILE_NAMES.roster)],
    ['listingMap', IDENTITY_FILE_NAMES.listingMap, join(dir, IDENTITY_FILE_NAMES.listingMap)],
    ['corporateActions', IDENTITY_FILE_NAMES.corporateActions, join(dir, IDENTITY_FILE_NAMES.corporateActions)],
  ] as const;

  const fsIssues: SourceIssue[] = [];
  const texts: Partial<Record<'roster' | 'listingMap' | 'corporateActions', string>> = {};

  for (const [key, fileName, filePath] of entries) {
    if (!existsSync(filePath)) {
      fsIssues.push(
        issue(fileName, 'IDENTITY_SOURCE_MISSING', fileName, `missing required identity source file: ${fileName}`),
      );
      continue;
    }
    try {
      const stat = statSync(filePath);
      if (!stat.isFile()) {
        fsIssues.push(
          issue(
            fileName,
            'IDENTITY_SOURCE_UNREADABLE',
            fileName,
            `identity source path is not a regular file: ${fileName}`,
          ),
        );
        continue;
      }
      texts[key] = readFileSync(filePath, 'utf8');
    } catch {
      fsIssues.push(
        issue(fileName, 'IDENTITY_SOURCE_UNREADABLE', fileName, `identity source file could not be read: ${fileName}`),
      );
    }
  }

  if (fsIssues.length > 0) {
    return { available: false, issues: fsIssues };
  }

  return loadIdentitySources({
    roster: texts.roster!,
    listingMap: texts.listingMap!,
    corporateActions: texts.corporateActions!,
  });
}
