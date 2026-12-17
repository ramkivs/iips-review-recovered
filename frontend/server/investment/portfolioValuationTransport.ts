/**
 * Portfolio valuation — the HTTP read (`DUV-3`: POST, decided 2026-12-11).
 *
 * WHY POST
 *   This read triggers market-data consumption and can spend vendor budget. `GET` implies a
 *   safe, idempotent, side-effect-free read; this route is none of those, because a first open
 *   outside IPD's 900 s window dispatches a quote request per identity. The precedent is
 *   already in the codebase: `POST /api/dhan/quotes` (a read that spends) versus
 *   `GET /api/dhan/freshness` (a cache peek). `POST` is therefore not a stylistic choice; it
 *   is the honest verb for a call with a cost.
 *
 * WHAT THIS ROUTE DOES NOT DO
 *   - It does not write. No portfolio revision changes; no IPD write is issued.
 *   - It does not cache its own result. IRR may not add a result store (§8.2), and the only
 *     cache in the path is IPD's quote cache.
 *   - It does not swallow the fact that the read costs. The response carries the read
 *     counters so a caller can see what was dispatched (§8.6, A16).
 *   - It never returns a credential, a daemon URL, a trace id or a raw provider payload.
 *     `dhanTrace` ids live on the boundary entries, which stay server-side.
 *
 * THE PRECONDITION ORDER MATTERS
 *   Owner context first, then portfolio selection, then the portfolio read, then market data.
 *   A request that cannot establish whose portfolio it is must fail BEFORE any vendor budget
 *   is touched — which is why the owner check precedes everything and answers 503.
 *
 * THE EVIDENCE-BACKED CURRENT-LISTING INPUT (NSE series transition)
 *   Before the engine is handed each holding, `selectQuoteSecurityId` may replace the REQUEST
 *   identity with the owner-filed current series (for example `ISIN:<isin>:BE`) — and only
 *   on affirmative, in-force evidence for that holding's own (ISIN, exchange). When the file
 *   governs an identity but cannot attest a single current series (stale, ambiguous, no window
 *   in force, structurally defective), the request is WITHHELD: the stored identity still
 *   reaches the engine so the row keeps its identity, but the dispatch guard refuses to send
 *   anything for it. Every dispatch re-passes the decision against a fresh clock, so expiry
 *   or an exchange-local date flip mid-read refuses instead of spending. The response's
 *   `evidence` block discloses the control state, the file digest, the decision instant and
 *   the per-row transitions/withholds — never a path, reference or file content. The stored
 *   holding, its stored facts and the row key are never rewritten; an ABSENT (never
 *   configured) file leaves every request exactly as before. See `currentListingEvidence.ts`.
 */

import type http from 'node:http';
import { createHash } from 'node:crypto';

import {
  buildPortfolioValuationView,
  type PortfolioValuationView,
  type PortfolioValuationViewRowInput,
} from './portfolioValuationView';
import {
  createInProcessValuationReaders,
  identityKeyOf,
  type ValuationReaders,
} from './portfolioValuationReaders';
import { measurePositionValuation, type PositionValuationInput } from './positionValuation';
import { resolveRequestedPortfolio, type SelectablePortfolio } from './portfolioValuationSelection';
import { validateCanonicalDhanIdentity } from '../market-data/dhanCanonicalIdentity';
import {
  buildEvidenceDisclosure,
  evidenceDisclosureReasonText,
  loadCurrentListingEvidence,
  selectQuoteSecurityId,
  withEvidenceDispatchPolicy,
  type CurrentListingEvidenceLoad,
  type EvidenceDisclosure,
  type EvidenceDisclosureRow,
  type EvidenceDispatchRecord,
} from './currentListingEvidence';

/** The route path. One route, one verb. */
export const PORTFOLIO_VALUATION_PATH = '/api/investment/valuation';

/** Only POST is admitted: the call spends vendor budget. */
export const PORTFOLIO_VALUATION_METHODS: readonly string[] = ['POST'];

const MAX_BODY_BYTES = 16 * 1024;

/** One holding as the route receives it from the portfolio read. */
export interface ValuationHoldingInput {
  readonly rowId: string;
  readonly symbol: string | null;
  readonly companyId: string | null;
  readonly securityId: string | null;
  readonly quantity: number;
  readonly storedCurrentPrice: number;
  readonly storedMarketValue: number;
  readonly storedWeightPercentage: number;
  readonly active: boolean;
  /** The governed listing resolution's segment, when one exists. */
  readonly governedSegment: 'NSE_EQ' | 'BSE_EQ' | null;
  /**
   * The stored broker row's own `exchange` ('NSE'|'BSE'), NOT a segment. Mapping happens
   * exactly once, in `storedRowSegmentFor`, so a segment can never be mapped twice or guessed.
   * Used only as rung 2 of the ladder.
   */
  readonly storedRowExchange?: 'NSE' | 'BSE' | null;
  readonly isin?: string | null;
  readonly sourceBroker?: string | null;
  readonly lineageDigest?: string | null;
}

/** Everything the route needs from the outside world, injected so it is testable. */
export interface PortfolioValuationRouteDeps {
  readonly env?: Readonly<Record<string, string | undefined>>;
  /** Whether the server-owned owner context is established. */
  readonly isOwnerContextEstablished?: () => boolean;
  /** Lists owner-scoped portfolio summaries. */
  readonly listPortfolios?: () => Promise<readonly SelectablePortfolio[]>;
  /** Reads one portfolio's holdings. */
  readonly readPortfolio?: (portfolioId: string) => Promise<{
    readonly revision: number;
    readonly provenanceDigest: string;
    readonly capturedAt: string;
    readonly holdings: readonly ValuationHoldingInput[];
  }>;
  /** Builds the market-data readers for ONE read. */
  readonly createReaders?: (params: { readId: string }) => ValuationReaders;
  /**
   * The evidence-backed current-listing input behind the NSE series transition. Defaults to
   * the documented data-domain file (`currentListingEvidence.ts`); injected so tests are
   * deterministic. The load result is used verbatim: ABSENT or UNUSABLE leaves every stored
   * identity untouched, and only affirmative, in-force evidence for a holding's own
   * (ISIN, exchange) changes the identity the request carries.
   */
  readonly loadCurrentListingEvidence?: (options: { readonly asOf: string }) => CurrentListingEvidenceLoad;
  /** The read clock. Also dates the evidence decision, so one read has one instant. */
  readonly now?: () => Date;
}

function sendJson(res: http.ServerResponse, status: number, body: unknown): void {
  res.writeHead(status, {
    'content-type': 'application/json; charset=utf-8',
    // A valuation is a point-in-time read of a spending call; it must never be cached.
    'cache-control': 'no-store',
  });
  res.end(JSON.stringify(body));
}

function readBody(req: http.IncomingMessage): Promise<string> {
  return new Promise((resolve, reject) => {
    let data = '';
    req.on('data', (chunk: Buffer) => {
      data += chunk.toString('utf8');
      if (data.length > MAX_BODY_BYTES) {
        reject(new Error('body too large'));
        req.destroy();
      }
    });
    req.on('end', () => resolve(data));
    req.on('error', reject);
  });
}

/** Maps `G2HoldingView.exchange` ('NSE'|'BSE') to the segment. Never guesses. */
export function storedRowSegmentFor(exchange: unknown): 'NSE_EQ' | 'BSE_EQ' | null {
  if (exchange === 'NSE') return 'NSE_EQ';
  if (exchange === 'BSE') return 'BSE_EQ';
  return null;
}

/**
 * The response shape. Deliberately a thin wrapper: the view is the contract, and this adds
 * only the read counters and the selection provenance the screen needs to be honest about
 * what it paid for.
 */
export interface PortfolioValuationResponse {
  readonly ok: true;
  readonly view: PortfolioValuationView;
  readonly selection: {
    readonly portfolioId: string;
    readonly reason: 'MOST_RECENTLY_UPDATED' | 'ONLY_PORTFOLIO' | 'REQUESTED';
    readonly candidates: number;
  };
  /** A16's four counters, plus the transport state. Never a single "calls" number. */
  readonly read: {
    readonly transportConfigured: boolean;
    readonly rateLimited: boolean;
    readonly identitiesAttempted: number;
    readonly identitiesServed: number;
    readonly identitiesRefused: number;
    readonly identitiesOtherUnavailable: number;
    readonly identitiesNotAttempted: number;
    readonly quoteDispatches: number;
    /** Local-boundary dispatch does not establish whether a vendor/provider request occurred. */
    readonly providerRequestCount: 'UNKNOWN';
  };
  /**
   * The current-listing control disclosure: state (ABSENT / USABLE / STALE / UNUSABLE),
   * the evidence file's sha256 (binds every decision on this read to one version of the
   * control), the decision instant, issue codes, and the rows that transitioned or were
   * withheld. Carries no path, no evidence reference and no file content — ever.
   */
  readonly evidence: EvidenceDisclosure;
}

export async function handlePortfolioValuationRequest(
  req: http.IncomingMessage,
  res: http.ServerResponse,
  deps: PortfolioValuationRouteDeps = {},
): Promise<void> {
  // --- verb gate. Checked before anything else, so a GET cannot trigger a spend.
  if ((req.method ?? 'GET') !== 'POST') {
    res.setHeader('allow', PORTFOLIO_VALUATION_METHODS.join(', '));
    sendJson(res, 405, {
      error: {
        code: 'METHOD_NOT_ALLOWED',
        message: 'the portfolio valuation read spends vendor budget and is therefore POST only',
      },
    });
    return;
  }

  // --- owner precondition. Before any list, any portfolio read, any vendor call.
  const ownerEstablished = deps.isOwnerContextEstablished
    ? deps.isOwnerContextEstablished()
    : true;
  if (!ownerEstablished) {
    sendJson(res, 503, {
      error: {
        code: 'OWNER_CONTEXT_UNAVAILABLE',
        message: 'the server-owned owner binding is not established; no portfolio was read',
      },
    });
    return;
  }

  // --- body. An unreadable body is a request fault, not an empty portfolio.
  let requestedPortfolioId: string | null = null;
  try {
    const text = (await readBody(req)).trim();
    if (text !== '') {
      const parsed: unknown = JSON.parse(text);
      if (parsed !== null && typeof parsed === 'object') {
        const raw = (parsed as { portfolioId?: unknown }).portfolioId;
        if (raw !== undefined && raw !== null) {
          if (typeof raw !== 'string' || raw.trim() === '') {
            sendJson(res, 400, {
              error: { code: 'MALFORMED_REQUEST', message: 'portfolioId must be a non-empty string when supplied' },
            });
            return;
          }
          requestedPortfolioId = raw.trim();
        }
      }
    }
  } catch {
    sendJson(res, 400, {
      error: { code: 'MALFORMED_REQUEST', message: 'the request body is not valid JSON' },
    });
    return;
  }

  if (deps.listPortfolios === undefined || deps.readPortfolio === undefined) {
    // No port configured: say so rather than pretending the portfolio is empty.
    sendJson(res, 503, {
      error: {
        code: 'PORTFOLIO_SOURCE_UNAVAILABLE',
        message: 'the portfolio read is not configured; no portfolio was read and no market data was requested',
      },
    });
    return;
  }

  let summaries: readonly SelectablePortfolio[];
  try {
    summaries = await deps.listPortfolios();
  } catch {
    sendJson(res, 503, {
      error: {
        code: 'PORTFOLIO_SOURCE_UNAVAILABLE',
        message: 'the owner-scoped portfolio list could not be read; no market data was requested',
      },
    });
    return;
  }

  const selection = resolveRequestedPortfolio({ requestedPortfolioId, summaries });
  if (!selection.ok) {
    // No portfolio is a disclosure, not an empty result and not a zero.
    const status = selection.code === 'NO_PORTFOLIOS' ? 409 : 409;
    sendJson(res, status, {
      error: { code: selection.code, message: selection.message },
    });
    return;
  }

  let portfolio: Awaited<ReturnType<NonNullable<PortfolioValuationRouteDeps['readPortfolio']>>>;
  try {
    portfolio = await deps.readPortfolio(selection.portfolioId);
  } catch {
    sendJson(res, 503, {
      error: {
        code: 'PORTFOLIO_READ_UNAVAILABLE',
        message: 'the portfolio could not be read; no market data was requested',
      },
    });
    return;
  }

  if (!Array.isArray(portfolio.holdings)) {
    sendJson(res, 500, {
      error: { code: 'MALFORMED_PORTFOLIO', message: 'the portfolio read returned no holdings array' },
    });
    return;
  }

  // --- build the engine inputs. The route does NOT resolve identities; it uses what it was
  // given and lets the engine classify what cannot be resolved.
  const readId = `valuation-${Date.now().toString(36)}-${createHash('sha256')
    .update(`${selection.portfolioId}:${portfolio.revision}:${portfolio.provenanceDigest}`)
    .digest('hex')
    .slice(0, 12)}`;

  const positions: PositionValuationInput[] = [];
  /** Everything a view row needs EXCEPT the engine entry, which only exists after the read. */
  const viewInputSkeleton: Omit<PortfolioValuationViewRowInput, 'valuation'>[] = [];

  // --- the evidence-backed current-listing input (NSE series transition). Loaded once for
  // this read and dated by this read's clock. ABSENT (never configured) leaves every stored
  // identity exactly as before; a file that governs an identity but cannot attest a single
  // current series (stale, ambiguous, no window in force, structurally defective) WITHHOLDS
  // it — the stored identity still reaches the engine so the row keeps its identity, but
  // the dispatch guard below refuses to send it. Only affirmative, in-force evidence for
  // the holding's own (ISIN, exchange) changes the identity the request carries. The stored
  // holding, its stored facts and the row key are never rewritten.
  const asOf = (deps.now ?? (() => new Date()))().toISOString();
  const evidence = deps.loadCurrentListingEvidence
    ? deps.loadCurrentListingEvidence({ asOf })
    : loadCurrentListingEvidence({ asOf, ...(deps.env !== undefined ? { env: deps.env } : {}) });

  /** Per-request-identity dispatch records, re-checked with a fresh clock at every dispatch. */
  const evidenceRecords = new Map<string, EvidenceDispatchRecord>();
  /** The rows that transitioned or were withheld — the response's evidence disclosure. */
  const evidenceDisclosureRows: EvidenceDisclosureRow[] = [];

  for (const holding of portfolio.holdings) {
    const segment = holding.governedSegment ?? storedRowSegmentFor(holding.storedRowExchange) ?? undefined;
    // ONE shared validated representation: the stored identity is normalized exactly as
    // the engine will (trim; securityId keeps the ISIN's letter case) BEFORE selection and
    // before the dispatch record is keyed, so the guard lookup cannot miss a scope the
    // engine accepts — whitespace or letter case in company/security ids included.
    const storedValidation = validateCanonicalDhanIdentity(
      {
        companyId: holding.companyId ?? '',
        securityId: holding.securityId ?? '',
        ...(segment === undefined ? {} : { exchangeSegment: segment }),
      },
      'quote',
    );
    const storedForSelection = storedValidation.ok ? storedValidation.securityId : (holding.securityId ?? null);
    const requestIdentity = selectQuoteSecurityId({
      storedSecurityId: storedForSelection,
      exchangeSegment: segment ?? null,
      evidence,
    });
    if (requestIdentity.kind === 'TRANSITIONED' || requestIdentity.kind === 'WITHHELD') {
      evidenceDisclosureRows.push({
        ordinal: positions.length,
        decision: requestIdentity.kind,
        reason: requestIdentity.reason,
        detail: evidenceDisclosureReasonText(requestIdentity.reason),
        securityId: requestIdentity.securityId,
      });
    }
    // Key the record on the FINAL validated dispatch identity — the exact representation
    // the engine hands the guard. Duplicate rows resolving to one identity share the
    // record; rows that disagree about the decision mark it conflicted (both refused).
    const finalValidation = validateCanonicalDhanIdentity(
      {
        companyId: holding.companyId ?? '',
        securityId: requestIdentity.securityId ?? '',
        ...(segment === undefined ? {} : { exchangeSegment: segment }),
      },
      'quote',
    );
    if (finalValidation.ok) {
      const key = identityKeyOf({
        companyId: finalValidation.companyId,
        securityId: finalValidation.securityId,
        exchangeSegment: finalValidation.exchangeSegment,
      });
      const ordinal = positions.length;
      const existing = evidenceRecords.get(key);
      if (existing === undefined) {
        evidenceRecords.set(key, {
          decision: requestIdentity,
          evidence,
          storedSecurityId: storedForSelection,
          exchangeSegment: segment ?? null,
          ordinals: [ordinal],
        });
      } else if (
        existing.decision.kind !== requestIdentity.kind ||
        existing.decision.reason !== requestIdentity.reason ||
        existing.decision.securityId !== requestIdentity.securityId
      ) {
        evidenceRecords.set(key, { ...existing, conflict: true, ordinals: [...existing.ordinals, ordinal] });
      } else {
        evidenceRecords.set(key, { ...existing, ordinals: [...existing.ordinals, ordinal] });
      }
    }
    positions.push({
      rowId: holding.rowId,
      companyId: holding.companyId ?? '',
      // The engine refuses a missing segment as IDENTITY_UNRESOLVED; it is never defaulted.
      ...(segment === undefined ? {} : { exchangeSegment: segment }),
      // The REQUEST identity: the stored D114 value, unless in-force current-listing
      // evidence retires it for this read (e.g. ISIN:<isin>:BE). Never a guess, never an alias.
      securityId: requestIdentity.securityId,
      quantity: holding.quantity,
      storedCurrentPrice: holding.storedCurrentPrice,
      storedMarketValue: holding.storedMarketValue,
      storedWeightPercentage: holding.storedWeightPercentage,
      active: holding.active,
    });
    viewInputSkeleton.push({
      exchange: {
        governedSegment: holding.governedSegment,
        storedRowSegment: storedRowSegmentFor(holding.storedRowExchange),
      },
      symbol: holding.symbol,
      companyId: holding.companyId,
      securityId: holding.securityId,
      isin: holding.isin ?? null,
      sourceBroker: holding.sourceBroker ?? null,
      lineageDigest: holding.lineageDigest ?? null,
    });
  }

  // --- market data. A FRESH reader for this read only, and it is bound to this read cycle
  // (the lifecycle contract U5 depends on). The evidence dispatch guard wraps it: no quote
  // request reaches the boundary without re-passing the evidence decision at that instant
  // (expiry, exchange-local date flip, build-time withhold all refuse before any spend).
  const baseReaders =
    deps.createReaders?.({ readId }) ??
    createInProcessValuationReaders({ readId, ...(deps.env !== undefined ? { env: deps.env } : {}) });
  baseReaders.beginRead(readId);
  const readers = withEvidenceDispatchPolicy(baseReaders, evidenceRecords, {
    ...(deps.now !== undefined ? { now: deps.now } : {}),
  });

  const capture = {
    portfolioId: selection.portfolioId,
    revision: portfolio.revision,
    provenanceDigest: portfolio.provenanceDigest,
    capturedAt: portfolio.capturedAt,
  };

  const measured = await measurePositionValuation(capture, positions, readers.readers);
  if (!measured.ok) {
    sendJson(res, 422, { error: { code: measured.code, message: measured.message } });
    return;
  }

  // --- attach engine entries and the reader's truthful per-identity outcome, in order.
  // The engine status is the valuation dimension; the boundary call supplies quote outcome and
  // execution status separately. This keeps RATE_LIMITED and NOT_ATTEMPTED out of valuation labels.
  const diagnostics = readers.diagnostics();

  // Every evidence refusal — pre-dispatch OR post-read discard — must be disclosed
  // truthfully against EACH row sharing the identity. The FINAL result governs: a row
  // planned as TRANSITIONED that was withheld is rewritten to WITHHELD with the discarded
  // plan preserved under `planned`, so the disclosure never claims a request was used
  // when it was not. Duplicate holdings each get their own truthful row.
  const rowsByOrdinal = new Map(evidenceDisclosureRows.map((row) => [row.ordinal, row]));
  for (const call of diagnostics.calls) {
    if (typeof call.failureCode !== 'string' || !call.failureCode.startsWith('EVIDENCE_')) continue;
    const record = evidenceRecords.get(identityKeyOf(call));
    // EVIDENCE_RECORD_MISSING has no record and therefore no ordinal; that row's own
    // readError carries the reason.
    if (record === undefined) continue;
    for (const ordinal of record.ordinals) {
      const existing = rowsByOrdinal.get(ordinal);
      if (existing === undefined) {
        const row: EvidenceDisclosureRow = {
          ordinal,
          decision: 'WITHHELD',
          reason: call.failureCode,
          detail: evidenceDisclosureReasonText(call.failureCode),
          securityId: call.securityId,
        };
        rowsByOrdinal.set(ordinal, row);
        evidenceDisclosureRows.push(row);
      } else if (existing.decision === 'TRANSITIONED') {
        const replacement: EvidenceDisclosureRow = {
          ordinal,
          decision: 'WITHHELD',
          reason: call.failureCode,
          detail: evidenceDisclosureReasonText(call.failureCode),
          securityId: existing.securityId,
          planned: {
            decision: 'TRANSITIONED',
            reason: existing.reason,
            securityId: existing.securityId ?? '',
          },
        };
        evidenceDisclosureRows[evidenceDisclosureRows.indexOf(existing)] = replacement;
        rowsByOrdinal.set(ordinal, replacement);
      }
      // An existing WITHHELD row already states the final result — keep it.
    }
  }

  const callsByIdentity = new Map(diagnostics.calls.map((call) => [identityKeyOf(call), call]));
  const wired: PortfolioValuationViewRowInput[] = viewInputSkeleton.map((input, index) => {
    const exchangeSegment = input.exchange.governedSegment ?? input.exchange.storedRowSegment ?? '';
    // The call was made under the IDENTITY THE ENGINE VALIDATED — which the series
    // transition may have changed (an evidence-backed BE request) while the skeleton keeps
    // the stored identity for the row key. Join on the engine entry's securityId so a
    // transitioned row still finds its own truthful boundary account; when the engine
    // refused the identity there is no call under any key, exactly as before.
    const engineEntry = measured.report.positions[index]!;
    const requestedSecurityId =
      typeof engineEntry.securityId === 'string' && engineEntry.securityId !== ''
        ? engineEntry.securityId
        : input.securityId;
    const call = input.companyId && requestedSecurityId && exchangeSegment
      ? callsByIdentity.get(identityKeyOf({ companyId: input.companyId, securityId: requestedSecurityId, exchangeSegment }))
      : undefined;
    return {
      ...input,
      valuation: measured.report.positions[index]!,
      ...(call ? {
        boundaryEntry: {
          outcome: call.quoteOutcome === 'NOT_REQUESTED' ? 'UNAVAILABLE' : call.quoteOutcome,
          failureCode: call.failureCode,
          dispatched: call.dispatched,
          notAttempted: call.notAttempted,
        },
      } : {}),
    };
  });

  const built = buildPortfolioValuationView(measured.report, wired);
  if (!built.ok) {
    sendJson(res, 500, { error: { code: built.code, message: built.message } });
    return;
  }

  // --- A16's four counters are calculated from reader call records, not inference from W13 statuses.
  const served = diagnostics.calls.filter((call) => call.quoteOutcome === 'CURRENT' || call.quoteOutcome === 'STALE').length;
  const refused = diagnostics.calls.filter((call) => call.dispatched && call.failureCode === 'RATE_LIMITED').length;
  const otherUnavailable = diagnostics.calls.filter((call) =>
    call.dispatched && call.quoteOutcome !== 'CURRENT' && call.quoteOutcome !== 'STALE' && call.failureCode !== 'RATE_LIMITED',
  ).length;
  const notAttempted = diagnostics.calls.filter((call) => call.notAttempted).length;

  const body: PortfolioValuationResponse = {
    ok: true,
    view: built.view,
    selection: {
      portfolioId: selection.portfolioId,
      // A caller-supplied id is reported as such, not as a default it did not use.
      reason: requestedPortfolioId !== null ? 'REQUESTED' : selection.reason,
      candidates: selection.candidates,
    },
    read: {
      transportConfigured: diagnostics.transportConfigured,
      rateLimited: diagnostics.rateLimited,
      identitiesAttempted: diagnostics.quoteDispatches,
      identitiesServed: served,
      identitiesRefused: refused,
      identitiesOtherUnavailable: otherUnavailable,
      identitiesNotAttempted: notAttempted,
      quoteDispatches: diagnostics.quoteDispatches,
      providerRequestCount: 'UNKNOWN',
    },
    evidence: buildEvidenceDisclosure({ evidence, decidedAt: asOf, rows: evidenceDisclosureRows }),
  };

  sendJson(res, 200, body);
}
