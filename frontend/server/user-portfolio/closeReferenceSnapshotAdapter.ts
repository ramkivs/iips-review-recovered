/**
 * Phase 2 Item 2 — retained-snapshot adapter for the completed daily-close reference.
 *
 * ONE governed source is wired: `EQUICORE_NSE_DAILY`, in retained-snapshot form. The
 * adapter reads ONE operator-exported JSON envelope (`{ snapshot, calendar }`) from a
 * server-side path (`IIPS_CLOSE_REFERENCE_SNAPSHOT_PATH`). It performs NO network
 * request, holds NO provider credential, and has NO fallback: a missing file, unreadable
 * file, malformed JSON, a source other than `EQUICORE_NSE_DAILY`, a BSE declaration
 * (EquiCore serves NSE only), or any structural defect returns `null`, which the
 * projector surfaces per row as `SOURCE_UNAVAILABLE`. Until an operator exports a
 * qualified snapshot and sets the path, this adapter is default-off and the production
 * panel keeps its honest "no qualified close source" state.
 *
 * This module validates STRUCTURE (types, formats, digests, date ordering). Per-row
 * SEMANTIC eligibility (finality, freshness, adjustment basis, corporate-action
 * coverage, exact identity/venue/listing, latest completed session) remains entirely
 * in `closeReferenceValuation.ts`, which is unchanged by this wiring. Publication /
 * freshness / adjustment / coverage enum strings are type-checked here and passed
 * through verbatim so the projector's runtime fail-closed vocabulary applies per row.
 *
 * The envelope is produced on the operator host from the existing digest-verified
 * EquiCore transport (`POST /api/equicore/eod-observation`, pinned-generation EOD
 * snapshot; `GET /api/equicore/calendar`). Producing it and recording the dated
 * receipt is the gated enablement step; this module only reads its result.
 */
import { readFile } from 'node:fs/promises';
import type {
  CloseReferenceSnapshot,
  CloseReferenceSnapshotAdapter,
  CompletedSessionCalendar,
  DailyCloseObservation,
} from './closeReferenceValuation.js';

export const CLOSE_REFERENCE_SNAPSHOT_PATH_ENV = 'IIPS_CLOSE_REFERENCE_SNAPSHOT_PATH';
export const CLOSE_REFERENCE_SNAPSHOT_SOURCE = 'EQUICORE_NSE_DAILY' as const;

const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const INSTANT_PATTERN = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,3})?Z$/;
const DIGEST_PATTERN = /^[a-f0-9]{64}$/i;

/** Server-owned snapshot path from the environment; names only in diagnostics, never echoed. */
export function resolveCloseReferenceSnapshotPath(
  env: Readonly<Record<string, string | undefined>>,
): string | null {
  const raw = env[CLOSE_REFERENCE_SNAPSHOT_PATH_ENV]?.trim();
  return raw ? raw : null;
}

export interface CloseReferenceSnapshotContext {
  readonly snapshot: CloseReferenceSnapshot;
  readonly calendar: CompletedSessionCalendar | null;
}

export interface CloseReferenceSnapshotFileAdapter extends CloseReferenceSnapshotAdapter {
  readonly source: typeof CLOSE_REFERENCE_SNAPSHOT_SOURCE;
  readContext(): Promise<CloseReferenceSnapshotContext | null>;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function isNonEmptyString(value: unknown): value is string {
  return typeof value === 'string' && value.trim() !== '';
}

function isStringArray(value: unknown): value is readonly string[] {
  return Array.isArray(value) && value.every((entry) => typeof entry === 'string');
}

function validDate(value: unknown): value is string {
  if (typeof value !== 'string' || !DATE_PATTERN.test(value)) return false;
  const time = Date.parse(`${value}T00:00:00.000Z`);
  return Number.isFinite(time) && new Date(time).toISOString().slice(0, 10) === value;
}

function validInstant(value: unknown): value is string {
  if (typeof value !== 'string' || !INSTANT_PATTERN.test(value)) return false;
  const time = Date.parse(value);
  return Number.isFinite(time) && new Date(time).toISOString().slice(0, 19) === value.slice(0, 19);
}

function validDigest(value: unknown): value is string {
  return typeof value === 'string' && DIGEST_PATTERN.test(value);
}

function parseObservation(value: unknown): DailyCloseObservation | null {
  if (!isRecord(value)) return null;
  if (value.source !== CLOSE_REFERENCE_SNAPSHOT_SOURCE) return null;
  if (!isNonEmptyString(value.companyId) || !isNonEmptyString(value.securityId) || !isNonEmptyString(value.listingId)) return null;
  if (value.exchange !== 'NSE' && value.exchange !== 'BSE') return null;
  if (!validDate(value.sessionDate)) return null;
  if (!(value.closePrice === null || (typeof value.closePrice === 'number' && Number.isFinite(value.closePrice)))) return null;
  if (!(value.currency === null || isNonEmptyString(value.currency))) return null;
  if (!(value.datasetVersion === null || isNonEmptyString(value.datasetVersion))) return null;
  if (!(value.contentDigest === null || validDigest(value.contentDigest))) return null;
  if (!(value.retrievedAt === null || validInstant(value.retrievedAt))) return null;
  if (typeof value.publication !== 'string' || typeof value.freshness !== 'string') return null;
  if (typeof value.adjustmentBasis !== 'string' || typeof value.corporateActionCoverage !== 'string') return null;
  if (!(value.corporateActionVersion === null || isNonEmptyString(value.corporateActionVersion))) return null;
  if (!isStringArray(value.limitations)) return null;
  return value as unknown as DailyCloseObservation;
}

function parseSnapshot(value: unknown): CloseReferenceSnapshot | null {
  if (!isRecord(value)) return null;
  if (value.source !== CLOSE_REFERENCE_SNAPSHOT_SOURCE) return null;
  if (!isNonEmptyString(value.datasetVersion) || !validDigest(value.contentDigest)) return null;
  if (!validInstant(value.capturedAt)) return null;
  if (!validDate(value.coveredFrom) || !validDate(value.coveredThrough) || value.coveredFrom > value.coveredThrough) return null;
  if (!Array.isArray(value.supportedExchanges) || !value.supportedExchanges.every((entry) => entry === 'NSE')) return null;
  if (!isStringArray(value.limitations)) return null;
  if (!Array.isArray(value.observations)) return null;
  const observations: DailyCloseObservation[] = [];
  for (const entry of value.observations) {
    const observation = parseObservation(entry);
    if (observation === null) return null;
    observations.push(observation);
  }
  return { ...(value as unknown as CloseReferenceSnapshot), supportedExchanges: [...value.supportedExchanges], observations };
}

function parseCalendar(value: unknown): CompletedSessionCalendar | null {
  if (!isRecord(value)) return null;
  if (!isNonEmptyString(value.calendarId) || !isNonEmptyString(value.version) || !isNonEmptyString(value.source)) return null;
  if (!validDigest(value.digest)) return null;
  if (!validDate(value.coveredFrom) || !validDate(value.coveredThrough) || value.coveredFrom > value.coveredThrough) return null;
  if (!Array.isArray(value.days)) return null;
  for (const day of value.days) {
    if (!isRecord(day)) return null;
    if (day.exchange !== 'NSE' && day.exchange !== 'BSE') return null;
    if (!validDate(day.date)) return null;
    if (typeof day.status !== 'string') return null;
    if (!(day.closesAt === null || validInstant(day.closesAt))) return null;
  }
  return value as unknown as CompletedSessionCalendar;
}

/** Validate one retained envelope. Any defect rejects the whole context — fail closed, never partial-parse. */
export function parseCloseReferenceEnvelope(value: unknown): CloseReferenceSnapshotContext | null {
  if (!isRecord(value)) return null;
  const snapshot = parseSnapshot(value.snapshot);
  if (snapshot === null) return null;
  if (!('calendar' in value) || value.calendar === null) return { snapshot, calendar: null };
  const calendar = parseCalendar(value.calendar);
  if (calendar === null) return null;
  return { snapshot, calendar };
}

/**
 * The one governed adapter: local retained snapshot only (`LOCAL_SNAPSHOT_ONLY`).
 * A `null` path is the default-off state and reads as unavailable, never as an error
 * to be retried against another source.
 */
export function createEquicoreCloseReferenceSnapshotAdapter(
  snapshotPath: string | null,
): CloseReferenceSnapshotFileAdapter {
  const readContext = async (): Promise<CloseReferenceSnapshotContext | null> => {
    if (snapshotPath === null) return null;
    let text: string;
    try {
      text = await readFile(snapshotPath, 'utf8');
    } catch {
      return null;
    }
    let parsed: unknown;
    try {
      parsed = JSON.parse(text);
    } catch {
      return null;
    }
    return parseCloseReferenceEnvelope(parsed);
  };
  return {
    source: CLOSE_REFERENCE_SNAPSHOT_SOURCE,
    access: 'LOCAL_SNAPSHOT_ONLY',
    readContext,
    readSnapshot: async () => (await readContext())?.snapshot ?? null,
  };
}
