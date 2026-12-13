/** Offline-only historical W-28 comparison of one W11 exact capture.
 * All responses below are replayed from memory, never from a service. The file's
 * provenance is NOT authenticated and a successful replay is NOT a new capture.
 */
import { createHash } from 'node:crypto';
import {
  canonicalJson, captureOwnerBoundPortfolio, EXACT_CAPTURE_SCHEMA, SANITIZED_SUMMARY_SCHEMA,
  type CaptureTransport,
} from '../user-portfolio/capture/ownerBoundPortfolioCapture';
import { measureCoverage, type RegistrySnapshot } from './coverageMeasurement';

function record(value: unknown): Record<string, unknown> {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) throw new Error('INVALID_CAPTURE');
  return value as Record<string, unknown>;
}
const same = (a: unknown, b: unknown): boolean => canonicalJson(a) === canonicalJson(b);
const utc = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,7})?Z$/;
const ops = ['portfolio.list', 'portfolio.get', 'portfolio.revisions', 'portfolio.get'] as const;

/** Compare exact bytes to the companion summary. This is an integrity cross-check,
 * not authentication: both files could have been replaced together. */
export function verifyCaptureSummary(bytes: Uint8Array, input: unknown, summaryInput: unknown): void {
  const capture = record(input); const summary = record(summaryInput);
  const exact = record(summary.exactCapture); const portfolio = record(summary.portfolio);
  const mirror = record(capture.irrMirror); const view = record(mirror.firstView);
  const captureObservation = record(capture.consumerObservation); const summaryObservation = record(summary.consumerObservation);
  const consistency = record(summary.consistency);
  const hash = createHash('sha256').update(bytes).digest('hex');
  if (summary.schema !== SANITIZED_SUMMARY_SCHEMA || summary.outcome !== 'CONSISTENT_CAPTURE' ||
      typeof capture.captureId !== 'string' || !capture.captureId || summary.captureId !== capture.captureId ||
      exact.written !== true || exact.bytes !== bytes.byteLength || exact.sha256 !== hash ||
      consistency.consistent !== true || portfolio.revision !== view.revision ||
      portfolio.holdingsArrayLength !== (Array.isArray(view.holdings) ? view.holdings.length : -1) ||
      portfolio.holdingsCountReported !== view.totalHoldingsCount ||
      summaryObservation.firstReadStartedAtUtc !== captureObservation.firstReadStartedAtUtc ||
      summaryObservation.finalReadCompletedAtUtc !== captureObservation.finalReadCompletedAtUtc) throw new Error('INVALID_CAPTURE');
}

/** Returns aggregate counts only. It does not prove who produced the input file. */
export async function replaySavedCapture(input: unknown, registry: RegistrySnapshot) {
  const doc = record(input);
  if (doc.schema !== EXACT_CAPTURE_SCHEMA || doc.outcome !== 'CONSISTENT_CAPTURE') throw new Error('INVALID_CAPTURE');
  const selection = record(doc.selection);
  const mirror = record(doc.irrMirror);
  const observed = record(doc.consumerObservation);
  const consistency = record(doc.consistency);
  const portfolioId = selection.portfolioId;
  if (typeof portfolioId !== 'string' || !portfolioId.trim() || consistency.consistent !== true ||
      typeof observed.firstReadStartedAtUtc !== 'string' || !utc.test(observed.firstReadStartedAtUtc) ||
      !Number.isFinite(Date.parse(observed.firstReadStartedAtUtc)) ||
      typeof observed.finalReadCompletedAtUtc !== 'string' || !utc.test(observed.finalReadCompletedAtUtc) ||
      !Number.isFinite(Date.parse(observed.finalReadCompletedAtUtc)) ||
      Date.parse(observed.finalReadCompletedAtUtc) < Date.parse(observed.firstReadStartedAtUtc) ||
      !Array.isArray(doc.reads) || doc.reads.length !== ops.length) throw new Error('INVALID_CAPTURE');
  const reads = doc.reads.map(record);
  for (let i = 0; i < ops.length; i++) {
    if (reads[i].sequence !== i + 1 || reads[i].operation !== ops[i] || reads[i].responseProtocolVersion !== 1 ||
        !Object.prototype.hasOwnProperty.call(reads[i], 'wireResult') || reads[i].wireResult == null) throw new Error('INVALID_CAPTURE');
  }

  // Replay only the captured wire results through the existing adapter/consistency checks.
  // An injected, closed in-memory transport is mandatory; it never calls IPC or a vendor.
  let index = 0;
  const transport: CaptureTransport = async (op, payload) => {
    const n = index++;
    if (n >= ops.length || op !== ops[n] || !same(payload ?? null, reads[n].requestPayload)) throw new Error('INVALID_CAPTURE');
    return { kind: 'SUCCESS', frame: { v: 1, ok: true, op, result: reads[n].wireResult }, bytesReceived: 1 };
  };
  const replay = await captureOwnerBoundPortfolio({
    env: { IIPS_G2_IPC_ENDPOINT: '/w28-in-memory-not-a-socket', IIPS_G3_IPC_BINDING_PROVISIONED: 'true' },
    platform: 'linux', portfolioId, transport, maxAttempts: 1, retryDelayMs: 0,
  });
  const accepted = replay.accepted;
  if (index !== ops.length || replay.outcome !== 'CONSISTENT_CAPTURE' || accepted === null ||
      !same(accepted.firstView, mirror.firstView) || !same(accepted.secondView, mirror.secondView) ||
      !same(accepted.matchingHistoryEntry, mirror.matchingRevisionEntry) ||
      selection.listedPortfolioCount !== accepted.listedPortfolioCount) throw new Error('INVALID_CAPTURE');
  // A separate local summary hash can corroborate file integrity, but this tool
  // cannot authenticate the source or prove the saved file describes current holdings.
  const view = accepted.firstView;
  const measured = measureCoverage(view.holdings, new Map([[view.portfolioId, view]]), registry);
  const latest = accepted.consistency.observations.find(x => x.id === 'CAPTURED_REVISION_IS_LATEST_IN_HISTORY');
  const nonEmptyDigest = accepted.consistency.observations.find(x => x.id === 'PROVENANCE_DIGEST_NON_EMPTY');
  return {
    classification: 'OWNER-LOCAL AGGREGATES; DO NOT PUBLISH WITHOUT REVIEW',
    comparison: 'SAVED_CAPTURE_VS_HISTORICAL_MANIFEST',
    captureOriginAuthenticated: false,
    notANewCapture: true,
    revision: view.revision,
    capturedAtConsumerClock: observed.finalReadCompletedAtUtc,
    latestInRecordedHistoryAtCapture: latest?.value === true,
    nonEmptyProvenanceDigest: nonEmptyDigest?.value === true,
    historicalManifestSha256: registry.manifestSha256,
    runtimeRegistryEquivalenceEstablished: false,
    summary: measured.summary,
  };
}
