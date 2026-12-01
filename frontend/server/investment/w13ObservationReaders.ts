/**
 * W13 — read-only adapters for the W06 files saved by the Snapshot-to-Live host step.
 *
 * W06 stores one quote response and one freshness response beside each other under
 * `output/observations/<sanitized-row-id>/`. Its summary binds that directory to a portfolio
 * row. The current IRR routes wrap successful bodies in `{ data: ... }`; older captured
 * readers also emitted top-level views with identity in `requested` (quotes) or `query`
 * (freshness). This module accepts both contracts, but never pairs files by symbol, directory
 * order, or securityId alone when the W06 summary is available.
 */
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';

import { validateCanonicalDhanIdentity, type DhanExchangeSegment } from '../market-data/dhanCanonicalIdentity';
import type { DhanQuoteView } from '../market-data/dhanMarketDataRoutes';
import type {
  RevisionCoverageReaders,
  RevisionFreshnessReadOutcome,
  RevisionQuoteReadOutcome,
} from '../market-data/dhanRevisionCoverage';
import type { IpdFreshnessStatus } from '../market-data/dhanMarketDataTransport';

const W06_SUMMARY_FILE = 'w06-observation-summary.json';
const QUOTE_FILE = 'quote-response.json';
const FRESHNESS_FILE = 'freshness-response.json';

type ObservationKind = 'quote' | 'freshness';

type CanonicalScope = {
  readonly companyId: string;
  readonly exchangeSegment: DhanExchangeSegment;
  readonly securityId: string;
};

type ResponseIdentity = {
  readonly companyId: string | null;
  readonly exchangeSegment: string | null;
  readonly securityId: string | null;
  readonly portfolioId: string | null;
  readonly domain: string | null;
  readonly domainConflicting: boolean;
  readonly malformed: boolean;
  readonly conflicting: boolean;
};

type JsonFileRead =
  | { readonly kind: 'ok'; readonly value: unknown }
  | { readonly kind: 'missing' }
  | { readonly kind: 'unreadable' }
  | { readonly kind: 'malformed' };

interface W06SummaryRow {
  readonly rowId: string;
  readonly companyId: string;
  readonly exchangeSegment: string | null;
  readonly securityId: string | null;
}

interface W06Summary {
  readonly portfolioId: string;
  readonly rows: readonly W06SummaryRow[];
}

interface ObservationBundle {
  readonly directoryName: string;
  readonly directoryPath: string;
  readonly summaryRow: W06SummaryRow | null;
  readonly quoteFile: JsonFileRead;
  readonly freshnessFile: JsonFileRead;
  readonly quoteIdentity: ResponseIdentity | null;
  readonly freshnessIdentity: ResponseIdentity | null;
}

type Inventory =
  | {
      readonly ok: true;
      readonly directoryNames: ReadonlySet<string>;
      readonly summary: W06Summary | null;
      readonly legacyBundles: readonly ObservationBundle[];
    }
  | { readonly ok: false; readonly code: string; readonly message: string };

type BundleLookup =
  | { readonly ok: true; readonly bundle: ObservationBundle }
  | { readonly ok: false; readonly code: string; readonly message: string; readonly identityFailure: boolean };

/** Inputs that tie W06 observations to the exact captured portfolio. */
export interface W13ObservationReaderOptions {
  readonly observationsDir: string;
  readonly portfolioId: string;
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function hasOwn(record: Record<string, unknown>, key: string): boolean {
  return Object.prototype.hasOwnProperty.call(record, key);
}

function readJsonFile(path: string): JsonFileRead {
  let text: string;
  try {
    text = readFileSync(path, 'utf8');
  } catch (error) {
    if (isPlainObject(error) && error.code === 'ENOENT') return { kind: 'missing' };
    return { kind: 'unreadable' };
  }
  try {
    return { kind: 'ok', value: JSON.parse(text) as unknown };
  } catch {
    return { kind: 'malformed' };
  }
}

function sanitizeW06RowId(rowId: string): string | null {
  const safeName = rowId.replace(/[^A-Za-z0-9._-]/g, '_');
  return safeName === '' || safeName === '.' || safeName === '..' ? null : safeName;
}

function parseW06Summary(value: unknown): W06Summary | null {
  if (!isPlainObject(value) || typeof value.portfolioId !== 'string' || value.portfolioId.trim() === '') {
    return null;
  }
  const rawRows = Array.isArray(value.rows)
    ? value.rows
    : isPlainObject(value.rows)
      ? [value.rows]
      : null;
  if (rawRows === null) return null;

  const rows: W06SummaryRow[] = [];
  for (const row of rawRows) {
    if (!isPlainObject(row) || typeof row.rowId !== 'string' || row.rowId.trim() === '' || typeof row.companyId !== 'string') {
      return null;
    }
    const exchangeSegment = row.exchangeSegment === null || row.exchangeSegment === undefined
      ? null
      : typeof row.exchangeSegment === 'string'
        ? row.exchangeSegment
        : null;
    if (row.exchangeSegment !== null && row.exchangeSegment !== undefined && exchangeSegment === null) return null;

    const storedSecurityId = row.storedSecurityId === null || row.storedSecurityId === undefined
      ? null
      : typeof row.storedSecurityId === 'string'
        ? row.storedSecurityId.trim() || null
        : undefined;
    const canonicalSecurityId = row.securityId === null || row.securityId === undefined
      ? null
      : typeof row.securityId === 'string'
        ? row.securityId.trim() || null
        : undefined;
    if (storedSecurityId === undefined || canonicalSecurityId === undefined) return null;
    if (storedSecurityId !== null && canonicalSecurityId !== null && storedSecurityId !== canonicalSecurityId) return null;

    rows.push({
      rowId: row.rowId,
      companyId: row.companyId.trim(),
      exchangeSegment,
      securityId: storedSecurityId ?? canonicalSecurityId,
    });
  }
  return { portfolioId: value.portfolioId.trim(), rows };
}

function uniqueObjects(values: readonly unknown[]): Record<string, unknown>[] {
  const objects: Record<string, unknown>[] = [];
  const seen = new Set<Record<string, unknown>>();
  for (const value of values) {
    if (!isPlainObject(value) || seen.has(value)) continue;
    seen.add(value);
    objects.push(value);
  }
  return objects;
}

function normalizedSegment(value: string): string {
  switch (value.trim()) {
    case 'NSE':
    case 'NSE_EQ':
      return 'NSE_EQ';
    case 'BSE':
    case 'BSE_EQ':
      return 'BSE_EQ';
    default:
      return value.trim();
  }
}

function fieldValue(
  sources: readonly Record<string, unknown>[],
  keys: readonly string[],
  normalize: (value: string) => string = (value) => value.trim(),
): { readonly value: string | null; readonly malformed: boolean; readonly conflicting: boolean } {
  const found: string[] = [];
  for (const source of sources) {
    for (const key of keys) {
      if (!hasOwn(source, key) || source[key] === null || source[key] === undefined) continue;
      if (typeof source[key] !== 'string') return { value: null, malformed: true, conflicting: false };
      found.push(normalize(source[key] as string));
    }
  }
  const distinct = [...new Set(found)];
  return {
    value: distinct[0] ?? null,
    malformed: distinct.some((value) => value === ''),
    conflicting: distinct.length > 1,
  };
}

function responseIdentity(root: unknown, kind: ObservationKind): ResponseIdentity | null {
  if (!isPlainObject(root)) return null;
  const data = isPlainObject(root.data) ? root.data : null;
  const nestedRequest = kind === 'quote' ? root.requested : root.query;
  const nestedDataRequest = data === null ? undefined : kind === 'quote' ? data.requested : data.query;
  const requestedQuote = kind === 'quote' && isPlainObject(root.requested) && isPlainObject(root.requested.quote)
    ? root.requested.quote
    : undefined;
  const quote = kind === 'quote' && data !== null && isPlainObject(data.quote)
    ? data.quote
    : kind === 'quote' && isPlainObject(root.quote)
      ? root.quote
      : requestedQuote;
  const sources = uniqueObjects([nestedRequest, root, nestedDataRequest, data, quote]);

  const companyId = fieldValue(sources, ['companyId']);
  const securityId = fieldValue(sources, ['securityId']);
  const exchangeSegment = fieldValue(sources, ['exchangeSegment'], normalizedSegment);
  const exchange = fieldValue(sources, ['exchange'], normalizedSegment);
  const portfolioId = fieldValue(sources, ['portfolioId']);
  const domain = fieldValue(sources, ['domain']);
  const segmentValues = [exchangeSegment.value, exchange.value].filter((value): value is string => value !== null);
  const segmentConflict = new Set(segmentValues).size > 1;

  return {
    companyId: companyId.value,
    exchangeSegment: exchangeSegment.value ?? exchange.value,
    securityId: securityId.value,
    portfolioId: portfolioId.value,
    domain: domain.value,
    domainConflicting: domain.conflicting,
    malformed:
      companyId.malformed || securityId.malformed || exchangeSegment.malformed || exchange.malformed ||
      portfolioId.malformed || domain.malformed,
    conflicting:
      companyId.conflicting || securityId.conflicting || exchangeSegment.conflicting || exchange.conflicting ||
      portfolioId.conflicting || domain.conflicting || segmentConflict,
  };
}

function hasCompleteCanonicalIdentity(identity: ResponseIdentity | null): boolean {
  return identity !== null && !identity.malformed && !identity.conflicting &&
    identity.companyId !== null && identity.exchangeSegment !== null && identity.securityId !== null;
}

function compareIdentity(
  identity: ResponseIdentity | null,
  scope: CanonicalScope,
  portfolioId: string,
): 'match' | 'unrelated' | 'mismatch' | 'missing' | 'malformed' {
  if (identity === null) return 'missing';
  if (identity.malformed) return 'malformed';
  if (identity.conflicting) return 'mismatch';
  if (identity.securityId !== null && identity.securityId !== scope.securityId) return 'unrelated';
  if (
    (identity.companyId !== null && identity.companyId !== scope.companyId) ||
    (identity.exchangeSegment !== null && identity.exchangeSegment !== scope.exchangeSegment) ||
    (identity.portfolioId !== null && identity.portfolioId !== portfolioId)
  ) {
    return 'mismatch';
  }
  return identity.securityId === null ? 'missing' : 'match';
}

function loadResponseFile(directoryPath: string, kind: ObservationKind): JsonFileRead {
  return readJsonFile(join(directoryPath, kind === 'quote' ? QUOTE_FILE : FRESHNESS_FILE));
}

function responseIdentityFromFile(file: JsonFileRead, kind: ObservationKind): ResponseIdentity | null {
  return file.kind === 'ok' ? responseIdentity(file.value, kind) : null;
}

function makeBundle(
  directoryName: string,
  directoryPath: string,
  summaryRow: W06SummaryRow | null,
): ObservationBundle {
  const quoteFile = loadResponseFile(directoryPath, 'quote');
  const freshnessFile = loadResponseFile(directoryPath, 'freshness');
  return {
    directoryName,
    directoryPath,
    summaryRow,
    quoteFile,
    freshnessFile,
    quoteIdentity: responseIdentityFromFile(quoteFile, 'quote'),
    freshnessIdentity: responseIdentityFromFile(freshnessFile, 'freshness'),
  };
}

function failure(
  code: string,
  message: string,
  identityFailure = false,
): BundleLookup {
  return { ok: false, code, message, identityFailure };
}

function observationIdentityMismatchMessage(scope: CanonicalScope): string {
  return `W06 observations for securityId ${scope.securityId} do not match the captured companyId and exchangeSegment.`;
}

/** Builds the observation inventory once; the input path is always treated as read-only. */
function loadInventory(observationsDir: string): Inventory {
  let rootStat;
  try {
    rootStat = statSync(observationsDir);
  } catch (error) {
    if (isPlainObject(error) && error.code === 'ENOENT') {
      return { ok: false, code: 'OBSERVATIONS_DIR_MISSING', message: 'The W06 observations directory does not exist.' };
    }
    return { ok: false, code: 'OBSERVATIONS_DIR_UNREADABLE', message: 'The W06 observations directory could not be read.' };
  }
  if (!rootStat.isDirectory()) {
    return { ok: false, code: 'OBSERVATIONS_DIR_INVALID', message: 'The W06 observations path is not a directory.' };
  }

  let entries;
  try {
    entries = readdirSync(observationsDir, { withFileTypes: true });
  } catch {
    return { ok: false, code: 'OBSERVATIONS_DIR_UNREADABLE', message: 'The W06 observations directory could not be listed.' };
  }
  const directoryNames = new Set(entries.filter((entry) => entry.isDirectory()).map((entry) => entry.name));
  const summaryResult = readJsonFile(join(dirname(observationsDir), W06_SUMMARY_FILE));
  if (summaryResult.kind === 'unreadable') {
    return { ok: false, code: 'W06_SUMMARY_UNREADABLE', message: 'The W06 observation summary could not be read.' };
  }
  if (summaryResult.kind === 'malformed') {
    return { ok: false, code: 'W06_SUMMARY_MALFORMED', message: 'The W06 observation summary is not valid JSON.' };
  }
  const summary = summaryResult.kind === 'ok' ? parseW06Summary(summaryResult.value) : null;
  if (summaryResult.kind === 'ok' && summary === null) {
    return { ok: false, code: 'W06_SUMMARY_MALFORMED', message: 'The W06 observation summary does not contain a valid portfolio identity and row list.' };
  }

  const legacyBundles = summary === null
    ? [...directoryNames].sort().map((directoryName) => {
        const directoryPath = join(observationsDir, directoryName);
        return makeBundle(directoryName, directoryPath, null);
      })
    : [];
  return { ok: true, directoryNames, summary, legacyBundles };
}

/**
 * Returns the injected W13 readers. The quote and freshness response always come from the
 * same W06 row directory; summary identity is checked against the captured portfolio tuple.
 */
export function createW13ObservationReaders(options: W13ObservationReaderOptions): RevisionCoverageReaders {
  const observationsDir = resolve(options.observationsDir);
  const portfolioId = options.portfolioId.trim();
  let cachedInventory: Inventory | null = null;
  const bundleCache = new Map<string, BundleLookup>();

  const inventory = (): Inventory => {
    if (cachedInventory === null) cachedInventory = loadInventory(observationsDir);
    return cachedInventory;
  };

  const keyFor = (scope: CanonicalScope): string =>
    `${scope.companyId}\u0000${scope.exchangeSegment}\u0000${scope.securityId}`;

  const locateBundle = (scope: CanonicalScope): BundleLookup => {
    const key = keyFor(scope);
    const cached = bundleCache.get(key);
    if (cached !== undefined) return cached;
    if (portfolioId === '') {
      const outcome = failure('CAPTURE_PORTFOLIO_ID_MISSING', 'W13 observation matching requires the exact captured portfolioId.');
      bundleCache.set(key, outcome);
      return outcome;
    }

    const loaded = inventory();
    if (!loaded.ok) {
      const outcome = failure(loaded.code, loaded.message);
      bundleCache.set(key, outcome);
      return outcome;
    }

    if (loaded.summary !== null) {
      const summary = loaded.summary;
      if (summary.portfolioId !== portfolioId) {
        const outcome = failure(
          'CAPTURE_PORTFOLIO_MISMATCH',
          `W06 summary portfolioId ${summary.portfolioId} does not match captured portfolioId ${portfolioId}.`,
          true,
        );
        bundleCache.set(key, outcome);
        return outcome;
      }
      const sameSecurity = summary.rows.filter((row) => row.securityId === scope.securityId);
      const exactRows = sameSecurity.filter(
        (row) => row.companyId === scope.companyId && row.exchangeSegment === scope.exchangeSegment,
      );
      if (exactRows.length === 0) {
        const outcome = sameSecurity.length > 0
          ? failure('CAPTURED_IDENTITY_MISMATCH', observationIdentityMismatchMessage(scope), true)
          : failure('NO_MATCHING_W06_ROW', `No W06 summary row matches captured securityId ${scope.securityId}.`);
        bundleCache.set(key, outcome);
        return outcome;
      }

      // Repeated holdings of the same exact identity share the first row's pair. The W06
      // summary preserves input order, so this is deterministic and does not infer by label.
      const row = exactRows[0]!;
      const directoryName = sanitizeW06RowId(row.rowId);
      if (directoryName === null) {
        const outcome = failure('W06_ROW_ID_INVALID', 'The matching W06 summary row has an unusable filesystem row id.');
        bundleCache.set(key, outcome);
        return outcome;
      }
      const collidingRows = summary.rows.filter((candidate) => sanitizeW06RowId(candidate.rowId) === directoryName);
      if (collidingRows.length > 1) {
        const outcome = failure('W06_ROW_DIRECTORY_AMBIGUOUS', 'Multiple W06 summary rows resolve to the same sanitized observation directory.', true);
        bundleCache.set(key, outcome);
        return outcome;
      }
      if (!loaded.directoryNames.has(directoryName)) {
        const outcome = failure('MISSING_OBSERVATION_DIRECTORY', `The W06 row directory ${directoryName} is missing.`);
        bundleCache.set(key, outcome);
        return outcome;
      }
      const outcome: BundleLookup = {
        ok: true,
        bundle: makeBundle(directoryName, join(observationsDir, directoryName), row),
      };
      bundleCache.set(key, outcome);
      return outcome;
    }

    // Compatibility for older W06 directories without a summary: only a matching explicit
    // request identity in `requested`/`query` or at the response top level can select a pair.
    // The two files must still share one directory. If an enveloped freshness body omits its
    // query, it is usable only beside a quote whose full canonical request identity matches.
    const candidates: { readonly bundle: ObservationBundle; readonly quote: string; readonly freshness: string }[] = [];
    let sawIdentityMismatch = false;
    let sawIncompleteIdentity = false;
    for (const bundle of loaded.legacyBundles) {
      const quoteMatch = compareIdentity(bundle.quoteIdentity, scope, portfolioId);
      const freshnessMatch = compareIdentity(bundle.freshnessIdentity, scope, portfolioId);
      if (quoteMatch === 'mismatch' || freshnessMatch === 'mismatch') sawIdentityMismatch = true;

      const quoteIsFullMatch = quoteMatch === 'match' && hasCompleteCanonicalIdentity(bundle.quoteIdentity);
      const freshnessIsFullMatch = freshnessMatch === 'match' && hasCompleteCanonicalIdentity(bundle.freshnessIdentity);
      const hasMatchingIdentity = quoteIsFullMatch || freshnessIsFullMatch;
      if (!hasMatchingIdentity) {
        if (quoteMatch === 'match' || freshnessMatch === 'match') sawIncompleteIdentity = true;
        continue;
      }
      const contradictoryPartner =
        (quoteMatch === 'match' && freshnessMatch === 'unrelated') ||
        (freshnessMatch === 'match' && quoteMatch === 'unrelated');
      if (contradictoryPartner) {
        sawIdentityMismatch = true;
        continue;
      }
      candidates.push({ bundle, quote: quoteMatch, freshness: freshnessMatch });
    }

    let selected = candidates;
    const bothMatched = candidates.filter((candidate) => candidate.quote === 'match' && candidate.freshness === 'match');
    if (bothMatched.length > 0) selected = bothMatched;
    if (selected.length === 1) {
      const outcome: BundleLookup = { ok: true, bundle: selected[0]!.bundle };
      bundleCache.set(key, outcome);
      return outcome;
    }
    if (selected.length > 1) {
      const outcome = failure('AMBIGUOUS_CAPTURED_OBSERVATION', 'More than one W06 row contains this captured identity; refusing to guess which quote/freshness pair to use.', true);
      bundleCache.set(key, outcome);
      return outcome;
    }

    const outcome = sawIdentityMismatch
      ? failure('CAPTURED_IDENTITY_MISMATCH', observationIdentityMismatchMessage(scope), true)
      : sawIncompleteIdentity
        ? failure('CAPTURED_IDENTITY_MISSING', `W06 responses for securityId ${scope.securityId} do not provide a complete captured companyId/exchangeSegment/securityId tuple.`, true)
        : failure('NO_MATCHING_W06_ROW', `No W06 response pair matches captured securityId ${scope.securityId}.`);
    bundleCache.set(key, outcome);
    return outcome;
  };

  const identityError = (
    identity: ResponseIdentity | null,
    scope: CanonicalScope,
    kind: ObservationKind,
    hasSummaryIdentity: boolean,
    partnerIdentity: ResponseIdentity | null,
  ): { readonly code: string; readonly message: string; readonly identityFailure: boolean } | null => {
    if (kind === 'freshness' && (identity?.domainConflicting === true || (identity?.domain !== null && identity?.domain !== undefined && identity.domain !== 'D01_QUOTES'))) {
      return {
        code: 'FRESHNESS_DOMAIN_MISMATCH',
        message: 'Captured freshness request identity does not use the required D01_QUOTES domain.',
        identityFailure: true,
      };
    }
    if (identity?.portfolioId !== null && identity?.portfolioId !== undefined && identity.portfolioId !== portfolioId) {
      return {
        code: 'CAPTURE_PORTFOLIO_MISMATCH',
        message: `Captured ${kind} response portfolioId does not match the exact captured portfolio.`,
        identityFailure: true,
      };
    }
    const match = compareIdentity(identity, scope, portfolioId);
    if (match === 'malformed') {
      return {
        code: kind === 'quote' ? 'MALFORMED_QUOTE_RESPONSE' : 'MALFORMED_FRESHNESS_RESPONSE',
        message: `The captured ${kind} response contains invalid identity fields.`,
        identityFailure: false,
      };
    }
    if (match === 'mismatch') {
      return {
        code: kind === 'quote' ? 'QUOTE_IDENTITY_MISMATCH' : 'FRESHNESS_IDENTITY_MISMATCH',
        message: `${kind === 'quote' ? 'Quote' : 'Freshness'} response identity does not match the captured companyId, exchangeSegment, securityId, and portfolio.`,
        identityFailure: true,
      };
    }
    if (match === 'unrelated') {
      return {
        code: kind === 'quote' ? 'QUOTE_IDENTITY_MISMATCH' : 'FRESHNESS_IDENTITY_MISMATCH',
        message: `${kind === 'quote' ? 'Quote' : 'Freshness'} response securityId does not match the captured securityId.`,
        identityFailure: true,
      };
    }
    if (match === 'missing' && !hasSummaryIdentity) {
      const partnerMatch = compareIdentity(partnerIdentity, scope, portfolioId);
      if (partnerMatch !== 'match') {
        return {
          code: kind === 'quote' ? 'QUOTE_IDENTITY_MISSING' : 'FRESHNESS_IDENTITY_MISSING',
          message: `The captured ${kind} response has no request identity that can be matched to the captured portfolio.`,
          identityFailure: true,
        };
      }
    }
    return null;
  };

  const readQuote = async (scope: {
    readonly companyId: string;
    readonly securityId: string;
    readonly exchangeSegment?: DhanExchangeSegment;
  }): Promise<RevisionQuoteReadOutcome> => {
    const validated = validateCanonicalDhanIdentity(
      {
        companyId: scope.companyId,
        securityId: scope.securityId,
        exchangeSegment: scope.exchangeSegment,
      },
      'quote',
    );
    if (!validated.ok) {
      return {
        ok: false,
        code: 'INVALID_CAPTURED_IDENTITY',
        message: validated.message,
        identityFailure: true,
      };
    }
    const canonical: CanonicalScope = {
      companyId: validated.companyId,
      securityId: validated.securityId,
      exchangeSegment: validated.exchangeSegment,
    };
    const located = locateBundle(canonical);
    if (!located.ok) {
      const code = located.code === 'NO_MATCHING_W06_ROW' ? 'NO_CAPTURED_QUOTE' : located.code;
      return { ok: false, code, message: located.message, identityFailure: located.identityFailure };
    }
    const { bundle } = located;
    if (bundle.quoteFile.kind === 'missing') {
      return { ok: false, code: 'MISSING_QUOTE_FILE', message: `W06 row ${bundle.directoryName} has no ${QUOTE_FILE}.`, identityFailure: false };
    }
    if (bundle.quoteFile.kind === 'unreadable') {
      return { ok: false, code: 'UNREADABLE_QUOTE_FILE', message: `W06 row ${bundle.directoryName} ${QUOTE_FILE} could not be read.`, identityFailure: false };
    }
    if (bundle.quoteFile.kind === 'malformed' || !isPlainObject(bundle.quoteFile.value)) {
      return { ok: false, code: 'MALFORMED_QUOTE_RESPONSE', message: `W06 row ${bundle.directoryName} ${QUOTE_FILE} is not a JSON object.`, identityFailure: false };
    }

    const root = bundle.quoteFile.value;
    const partnerIdentity = bundle.freshnessIdentity;
    const responseIdentityValue = bundle.quoteIdentity;
    const identityProblem = identityError(responseIdentityValue, canonical, 'quote', bundle.summaryRow !== null, partnerIdentity);
    if (identityProblem !== null) return { ok: false, ...identityProblem };

    if (hasOwn(root, 'error')) {
      const errorValue = root.error;
      if (isPlainObject(errorValue)) {
        const code = typeof errorValue.code === 'string' && errorValue.code.trim() !== '' ? errorValue.code : 'CAPTURED_QUOTE_ERROR';
        const message = typeof errorValue.message === 'string' && errorValue.message.trim() !== '' ? errorValue.message : 'Captured W06 quote request returned an error.';
        return { ok: false, code, message, identityFailure: errorValue.identityFailure === true };
      }
      if (typeof errorValue === 'string' && errorValue.trim() !== '') {
        return { ok: false, code: errorValue, message: 'Captured W06 quote request returned an error.', identityFailure: false };
      }
      return { ok: false, code: 'MALFORMED_QUOTE_RESPONSE', message: 'Captured W06 quote response has a malformed error envelope.', identityFailure: false };
    }

    const payload = quotePayload(root);
    if (payload.kind === 'missing') {
      return { ok: false, code: 'MISSING_QUOTE_DATA', message: 'Captured W06 quote response has no quote data.', identityFailure: false };
    }
    if (payload.kind === 'malformed') {
      return { ok: false, code: 'MALFORMED_QUOTE_RESPONSE', message: 'Captured W06 quote response data is not an object.', identityFailure: false };
    }
    const view = payload.value;
    if (
      typeof view.freshness !== 'string' || view.freshness.trim() === '' ||
      typeof view.qualityState !== 'string' || view.qualityState.trim() === '' ||
      typeof view.providerQualification !== 'string' || view.providerQualification.trim() === '' ||
      !isNullableString(view.asOf) ||
      !isNullableString(view.receivedAt) ||
      !isNullableString(view.evaluatedAt) ||
      (view.securityId !== null && view.securityId !== undefined && typeof view.securityId !== 'string')
    ) {
      return { ok: false, code: 'MALFORMED_QUOTE_RESPONSE', message: 'Captured W06 quote view is missing required status, timestamp, identity, or qualification fields.', identityFailure: false };
    }
    if (!hasOwn(view, 'quote') || view.quote === null || view.quote === undefined) {
      return { ok: false, code: 'MISSING_QUOTE_DATA', message: 'Captured W06 quote view has no quote value.', identityFailure: false };
    }
    if (!isQuoteValue(view.quote)) {
      return { ok: false, code: 'MALFORMED_QUOTE_RESPONSE', message: 'Captured W06 quote value is missing required finite values or canonical display fields.', identityFailure: false };
    }
    return { ok: true, view: view as unknown as DhanQuoteView };
  };

  const readFreshness = async (query: {
    readonly domain: 'D01_QUOTES';
    readonly companyId: string;
    readonly exchangeSegment: string;
    readonly securityId: string;
  }): Promise<RevisionFreshnessReadOutcome> => {
    if (query.domain !== 'D01_QUOTES') {
      return { ok: false, code: 'INVALID_FRESHNESS_DOMAIN', message: 'W13 freshness observations must use D01_QUOTES.' };
    }
    const validated = validateCanonicalDhanIdentity(
      {
        companyId: query.companyId,
        securityId: query.securityId,
        exchangeSegment: query.exchangeSegment,
      },
      'quote',
    );
    if (!validated.ok) {
      return { ok: false, code: 'INVALID_CAPTURED_IDENTITY', message: validated.message };
    }
    const canonical: CanonicalScope = {
      companyId: validated.companyId,
      securityId: validated.securityId,
      exchangeSegment: validated.exchangeSegment,
    };
    const located = locateBundle(canonical);
    if (!located.ok) {
      const code = located.code === 'NO_MATCHING_W06_ROW' ? 'NO_CAPTURED_FRESHNESS' : located.code;
      return { ok: false, code, message: located.message };
    }
    const { bundle } = located;
    if (bundle.freshnessFile.kind === 'missing') {
      return { ok: false, code: 'MISSING_FRESHNESS_FILE', message: `W06 row ${bundle.directoryName} has no ${FRESHNESS_FILE}.` };
    }
    if (bundle.freshnessFile.kind === 'unreadable') {
      return { ok: false, code: 'UNREADABLE_FRESHNESS_FILE', message: `W06 row ${bundle.directoryName} ${FRESHNESS_FILE} could not be read.` };
    }
    if (bundle.freshnessFile.kind === 'malformed' || !isPlainObject(bundle.freshnessFile.value)) {
      return { ok: false, code: 'MALFORMED_FRESHNESS_RESPONSE', message: `W06 row ${bundle.directoryName} ${FRESHNESS_FILE} is not a JSON object.` };
    }

    const root = bundle.freshnessFile.value;
    const identityProblem = identityError(
      bundle.freshnessIdentity,
      canonical,
      'freshness',
      bundle.summaryRow !== null,
      bundle.quoteIdentity,
    );
    if (identityProblem !== null) {
      return { ok: false, code: identityProblem.code, message: identityProblem.message };
    }

    if (hasOwn(root, 'error')) {
      const errorValue = root.error;
      if (isPlainObject(errorValue)) {
        return {
          ok: false,
          code: typeof errorValue.code === 'string' && errorValue.code.trim() !== '' ? errorValue.code : 'CAPTURED_FRESHNESS_ERROR',
          message: typeof errorValue.message === 'string' && errorValue.message.trim() !== '' ? errorValue.message : 'Captured W06 freshness request returned an error.',
        };
      }
      if (typeof errorValue === 'string' && errorValue.trim() !== '') {
        return { ok: false, code: errorValue, message: 'Captured W06 freshness request returned an error.' };
      }
      return { ok: false, code: 'MALFORMED_FRESHNESS_RESPONSE', message: 'Captured W06 freshness response has a malformed error envelope.' };
    }

    const payload = freshnessPayload(root);
    if (payload.kind === 'missing') {
      return { ok: false, code: 'MISSING_FRESHNESS_DATA', message: 'Captured W06 freshness response has no freshness data.' };
    }
    if (payload.kind === 'malformed') {
      return { ok: false, code: 'MALFORMED_FRESHNESS_RESPONSE', message: 'Captured W06 freshness response data is not an object.' };
    }
    const status = payload.value;
    if (!isFreshnessStatus(status)) {
      return { ok: false, code: 'MALFORMED_FRESHNESS_RESPONSE', message: 'Captured W06 freshness view is missing required status fields or contains invalid values.' };
    }
    if (status.domain !== query.domain) {
      return { ok: false, code: 'FRESHNESS_DOMAIN_MISMATCH', message: `Captured freshness domain ${status.domain} does not match requested domain ${query.domain}.` };
    }

    // When both routes name the provider observation timestamp, require them to identify the
    // same quote. The files are already paired by summary row and canonical scope above.
    const quotePayloadResult = bundle.quoteFile.kind === 'ok' && isPlainObject(bundle.quoteFile.value)
      ? quotePayload(bundle.quoteFile.value)
      : { kind: 'missing' as const };
    if (quotePayloadResult.kind === 'ok') {
      const quoteAsOf = quotePayloadResult.value.asOf;
      const freshnessAsOf = status.asOf;
      if (typeof quoteAsOf === 'string' && typeof freshnessAsOf === 'string' && !sameTimestamp(quoteAsOf, freshnessAsOf)) {
        return { ok: false, code: 'FRESHNESS_OBSERVATION_MISMATCH', message: 'Captured quote and freshness responses name different provider observation timestamps.' };
      }
    }

    return { ok: true, status: status as unknown as IpdFreshnessStatus };
  };

  return { readQuote, readFreshness };
}

function quotePayload(root: Record<string, unknown>):
  | { readonly kind: 'ok'; readonly value: Record<string, unknown> }
  | { readonly kind: 'missing' }
  | { readonly kind: 'malformed' } {
  if (hasOwn(root, 'data')) {
    if (root.data === null || root.data === undefined) return { kind: 'missing' };
    return isPlainObject(root.data) ? { kind: 'ok', value: root.data } : { kind: 'malformed' };
  }
  if (hasOwn(root, 'quote')) return { kind: 'ok', value: root };
  if (isPlainObject(root.requested) && hasOwn(root.requested, 'quote')) {
    return { kind: 'ok', value: root.requested };
  }
  return { kind: 'missing' };
}

function freshnessPayload(root: Record<string, unknown>):
  | { readonly kind: 'ok'; readonly value: Record<string, unknown> }
  | { readonly kind: 'missing' }
  | { readonly kind: 'malformed' } {
  if (hasOwn(root, 'data')) {
    if (root.data === null || root.data === undefined) return { kind: 'missing' };
    return isPlainObject(root.data) ? { kind: 'ok', value: root.data } : { kind: 'malformed' };
  }
  if (hasOwn(root, 'verdict')) return { kind: 'ok', value: root };
  if (isPlainObject(root.query) && hasOwn(root.query, 'verdict')) {
    return { kind: 'ok', value: root.query };
  }
  return { kind: 'missing' };
}

function isNullableString(value: unknown): value is string | null {
  return value === null || typeof value === 'string';
}

function isQuoteValue(value: unknown): value is Record<string, unknown> {
  if (!isPlainObject(value)) return false;
  const requiredStrings = ['companyId', 'symbol', 'exchange', 'currency'];
  const requiredNumbers = ['ltp', 'open', 'high', 'low', 'previousClose', 'volume', 'change', 'pctChange'];
  const optionalNumbers = ['vwap', 'turnover', 'tradeCount'];
  const depthValid = (depth: unknown): boolean => depth === null || (typeof depth === 'number' && Number.isFinite(depth));
  return requiredStrings.every((key) => typeof value[key] === 'string' && value[key].trim() !== '') &&
    requiredNumbers.every((key) => typeof value[key] === 'number' && Number.isFinite(value[key])) &&
    depthValid(value.bid) && depthValid(value.ask) &&
    optionalNumbers.every((key) => !hasOwn(value, key) || (typeof value[key] === 'number' && Number.isFinite(value[key])));
}

function isFreshnessStatus(value: Record<string, unknown>): boolean {
  const lastRefresh = isPlainObject(value.lastRefresh) ? value.lastRefresh : null;
  const lastFailure = lastRefresh?.lastFailure;
  const validLastFailure = lastFailure === null || (
    isPlainObject(lastFailure) &&
    typeof lastFailure.code === 'string' &&
    typeof lastFailure.priorPreserved === 'boolean'
  );
  return typeof value.domain === 'string' && value.domain.trim() !== '' &&
    typeof value.cacheState === 'string' && value.cacheState.trim() !== '' &&
    isNullableString(value.asOf) &&
    typeof value.timestampEvidence === 'string' &&
    isNullableString(value.receivedAt) &&
    typeof value.evaluatedAt === 'string' &&
    isNullableString(value.observationEvaluatedAt) &&
    typeof value.thresholdSeconds === 'number' && Number.isFinite(value.thresholdSeconds) &&
    (value.ageSeconds === null || (typeof value.ageSeconds === 'number' && Number.isFinite(value.ageSeconds))) &&
    typeof value.verdict === 'string' && value.verdict.trim() !== '' &&
    typeof value.staleConcessionActive === 'boolean' &&
    typeof value.suppressExecution === 'boolean' &&
    typeof value.eligibleForUse === 'boolean' &&
    lastRefresh !== null && typeof lastRefresh.outcome === 'string' &&
    validLastFailure;
}

function sameTimestamp(left: string, right: string): boolean {
  const leftMs = Date.parse(left);
  const rightMs = Date.parse(right);
  if (Number.isFinite(leftMs) && Number.isFinite(rightMs)) return leftMs === rightMs;
  return left === right;
}
