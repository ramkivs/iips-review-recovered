/**
 * W20 monetary-coverage runner — the missing half of the Section K gate.
 *
 * WHY THIS EXISTS
 *   `evaluateMonetaryCoverageGate` is a pure function with NO caller: not a route, not a report,
 *   not a CLI. Every W20 conversation so far has therefore ended the same way — the gate could be
 *   reasoned about but never *evaluated on a real capture*. This CLI closes that.
 *
 *   It is deliberately a runner, not a new code path. It reuses, unchanged, the same pieces the
 *   shipped route uses: `createPortfolioValuationSources` (the D03 v2 IPC list + owner-binding
 *   precondition), `createInProcessValuationReaders` (one quote + one freshness per identity, no
 *   retry, no refresh — the W-29 boundary), and `measurePositionValuation` (the engine). The only
 *   thing added is the call to the gate. The shared current-listing policy governs every dispatch.
 *
 * THE POINT: SPLIT THE MEASUREMENT FROM THE POLICY DECISION
 *   A measurement is expensive and irreversible within the 900 s window. θM is a policy number
 *   that may be decided at leisure. This CLI therefore does two separable things:
 *
 *     run     — measure ONE capture and persist the `PositionValuationReport` verbatim
 *     replay  — evaluate the gate over a PERSISTED report, at any θM, with ZERO spend
 *
 *   So θM can be decided *after* the run and applied for free. That is the whole reason the two
 *   are separated: nobody should have to guess a policy number before knowing what the data says,
 *   and nobody should have to spend again to change their mind.
 *
 * WHAT THIS DOES NOT DO
 *   - It does not invent θM. Without `--thetaM` the gate returns BLOCKED/THETA_M_UNESTABLISHED,
 *     which is the honest answer and is recorded as such.
 *   - It does not change the gate, the engine, the readers or the boundary. If the gate's
 *     arithmetic is wrong, this CLI will faithfully report a wrong number (see `--explain`).
 *   - It does not retry, refresh, batch or re-request. One identity, one quote, one freshness.
 *
 * USAGE
 *   tsx server/investment/cli/w20-gate.ts run    --out <dir> [--portfolio <id>] [--thetaM <n>]
 *   tsx server/investment/cli/w20-gate.ts replay --report <report.json> [--thetaM <n>] [--out <dir>]
 *
 * Exit codes: 0 gate PASS, 1 gate FAIL or BLOCKED, 2 usage/IO error.
 */
import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';

import {
  evaluateMonetaryCoverageGate,
  type W20MonetaryCoverageGateOutput,
} from '../w20MonetaryCoverageGate.js';
import type { PositionValuationReport } from '../positionValuation.js';
import { createInProcessValuationReaders } from '../portfolioValuationReaders.js';
import { createPortfolioValuationSources } from '../portfolioValuationSources.js';
import { buildW20TargetDiagnostic } from '../w20TargetDiagnostic.js';
import { loadCurrentListingEvidence } from '../currentListingEvidence.js';
import { measureW20WithEvidence } from '../w20ValuationEvidence.js';

function arg(name: string): string | null {
  const index = process.argv.indexOf(`--${name}`);
  return index === -1 ? null : (process.argv[index + 1] ?? null);
}

function flag(name: string): boolean {
  return process.argv.includes(`--${name}`);
}

function num(name: string): number | null {
  const raw = arg(name);
  if (raw === null) return null;
  const value = Number(raw);
  return Number.isFinite(value) ? value : null;
}

function writeJson(path: string, value: unknown): void {
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, `${JSON.stringify(value, null, 2)}\n`, 'utf8');
}

/**
 * A short, human-readable account of WHY the gate landed where it did.
 *
 * This exists because a bare `BLOCKED` is unhelpful at 09:20 on a trading day. The operator needs
 * to know whether the blocker is coverage (run again / warm more), θM (a decision, free to apply),
 * currency (a data property), or the schema (a bug).
 */
function explain(gate: W20MonetaryCoverageGateOutput): string[] {
  const lines: string[] = [];
  const { population, aggregates, reasonCodes } = gate;

  lines.push(`population: eligible=${population.eligible}, valued=${population.valued}, unknownExposure=${population.unknownExposure}, inactive=${population.inactive}`);

  if (reasonCodes.includes('THETA_M_UNESTABLISHED')) {
    lines.push('BLOCKED on theta-M only: the measurement is sufficient to evaluate the gate, but no threshold has been decided.');
    lines.push('  -> apply one for free: replay --report <saved report.json> --thetaM <value>. No spend.');
  }
  if (reasonCodes.includes('DENOMINATOR_INDETERMINATE')) {
    if (population.unknownExposure > 0) {
      lines.push(`BLOCKED on coverage: ${population.unknownExposure} eligible holding(s) carry unknown exposure.`);
      lines.push('  -> the gate needs unknownInE === 0, i.e. every eligible holding valued on ONE capture.');
      lines.push('  -> the report IS saved. Later rounds are free for anything already cached (900 s).');
    } else {
      lines.push('BLOCKED on the denominator: unknownInE is 0 but the denominator is not exact/positive.');
      lines.push('  -> this is NOT a coverage problem. Check malformed valued rows and a zero/negative total.');
    }
  }
  if (reasonCodes.includes('NO_SINGLE_CURRENCY')) {
    lines.push('BLOCKED on currency: valued positions span more than one currency, and no cross-currency aggregation exists.');
  }
  if (reasonCodes.includes('EMPTY_POPULATION')) {
    lines.push('BLOCKED: the eligible population is empty. This is NOT_APPLICABLE, never 100%.');
  }
  if (reasonCodes.includes('SCHEMA_OR_REFUSAL')) {
    lines.push('BLOCKED on schema/refusal: the report was malformed or producer-refused. This is a defect, not a data condition.');
  }

  if (gate.result !== 'BLOCKED' && aggregates.coverageRatioUnrounded !== null) {
    lines.push(`ratio: ${aggregates.coverageRatioUnrounded} (numerator ${String(aggregates.numeratorUnrounded)} / denominator ${String(aggregates.denominatorUnrounded)})`);
    // The structural note that matters: when the denominator is exact, numerator and denominator
    // are the SAME sum, so the ratio is 1.0 by construction. Saying so prevents the number being
    // read as a measurement of anything.
    if (aggregates.denominatorExact) {
      lines.push('NOTE: denominatorExact means every eligible row is valued, so numerator and denominator are the same sum.');
      lines.push('      The ratio is therefore 1.0 BY CONSTRUCTION, not by evidence of good coverage.');
    }
  }
  return lines;
}

function report(gate: W20MonetaryCoverageGateOutput, label: string): number {
  const lines = explain(gate);
  process.stdout.write(`\n=== W20 MONETARY-COVERAGE GATE (${label}) ===\n`);
  process.stdout.write(`result: ${gate.result}\n`);
  process.stdout.write(`reasonCodes: ${gate.reasonCodes.length === 0 ? '(none)' : gate.reasonCodes.join(', ')}\n`);
  process.stdout.write(`thetaM: ${gate.thetaM.status === 'ESTABLISHED' ? String(gate.thetaM.value) : 'UNESTABLISHED'}\n`);
  process.stdout.write(`presentation: ${gate.aggregates.coverageRatioPresentationPct === null ? 'null (indeterminate is never a percentage)' : `${gate.aggregates.coverageRatioPresentationPct}%`}\n`);
  for (const line of lines) process.stdout.write(`  ${line}\n`);
  process.stdout.write(`\n`);
  return gate.result === 'PASS' ? 0 : 1;
}

async function run(): Promise<number> {
  const outDir = arg('out');
  if (outDir === null) {
    process.stderr.write('usage: w20-gate.ts run --out <dir> [--portfolio <id>] [--thetaM <n>]\n');
    return 2;
  }
  const thetaM = num('thetaM');
  const requested = arg('portfolio');

  // W20 is a separate process, not the running screen. Never silently use its cwd
  // when the owner's current-listing data domain was not explicitly supplied.
  if (!process.env.IIPS_DATA_DIR?.trim()) {
    process.stderr.write('W20 requires IIPS_DATA_DIR for current-listing evidence. No market data requested.\n');
    return 2;
  }
  const evidenceAsOf = new Date().toISOString();
  const evidence = loadCurrentListingEvidence({ asOf: evidenceAsOf, env: process.env });
  if (evidence.state !== 'USABLE') {
    process.stderr.write(`W20 current-listing evidence is ${evidence.state}; no market data requested.\n`);
    return 2;
  }

  // The SAME sources the route uses. No second selection mechanism, no new owner mechanism.
  const sources = createPortfolioValuationSources({ env: process.env });

  /**
   * Owner-binding failures arrive as exceptions from the shared port, not as result codes.
   *
   * The route maps these to `503 OWNER_CONTEXT_UNAVAILABLE`; a CLI has no status line, so without
   * this the operator gets a raw stack trace at 09:20 and cannot tell a precondition failure
   * (nothing was read, nothing was spent) from a real fault. Naming it is the whole difference
   * between "fix your configuration" and "the code is broken".
   */
  const explainPortFailure = (error: unknown): string => {
    const message = error instanceof Error ? error.message : String(error);
    if (/owner context/i.test(message)) {
      return (
        'OWNER CONTEXT UNAVAILABLE - the owner binding is not established.\n' +
        '  Nothing was read and NO market data was requested.\n' +
        '  This is a precondition failure, not a measurement: fix the binding ' +
        '(IIPS_G3_IPC_BINDING_PROVISIONED and the IPD G3 IPC provider), then re-run.\n' +
        '  Do NOT treat this as a W20 result.'
      );
    }
    if (/IPC|pipe|ENOENT|ECONNREFUSED/i.test(message)) {
      return (
        `PORTFOLIO SOURCE UNAVAILABLE - the IPD G3 IPC provider did not answer.\n` +
        `  ${message}\n` +
        '  Nothing was read and no market data was requested. Start the IPD IPC provider and retry.'
      );
    }
    return message;
  };

  let portfolioId: string;
  if (requested !== null) {
    portfolioId = requested;
  } else {
    let summaries: Awaited<ReturnType<typeof sources.listPortfolios>>;
    try {
      summaries = await sources.listPortfolios();
    } catch (error) {
      process.stderr.write(`${explainPortFailure(error)}\n`);
      return 2;
    }
    if (summaries.length === 0) {
      process.stderr.write('no portfolio on this owner binding. Nothing measured, nothing spent.\n');
      return 2;
    }
    // Deterministic choice, reported rather than silent: most recently updated.
    const sorted = [...summaries].sort((a, b) => (a.lastUpdated < b.lastUpdated ? 1 : a.lastUpdated > b.lastUpdated ? -1 : 0));
    portfolioId = sorted[0]!.portfolioId;
    process.stdout.write(`portfolio: ${portfolioId} (most recently updated of ${summaries.length}; pass --portfolio to override)\n`);
  }

  let portfolio: Awaited<ReturnType<typeof sources.readPortfolio>>;
  try {
    portfolio = await sources.readPortfolio(portfolioId);
  } catch (error) {
    process.stderr.write(`${explainPortFailure(error)}\n`);
    return 2;
  }
  const readId = `w20-${Date.now().toString(36)}-${createHash('sha256')
    .update(`${portfolioId}:${portfolio.revision}:${portfolio.provenanceDigest}`)
    .digest('hex')
    .slice(0, 12)}`;

  const storedPositions = portfolio.holdings.map((holding) => {
    const segment = holding.governedSegment ?? storedSegmentFor(holding.storedRowExchange) ?? undefined;
    return {
      rowId: holding.rowId,
      companyId: holding.companyId ?? '',
      ...(segment === undefined ? {} : { exchangeSegment: segment }),
      securityId: holding.securityId,
      quantity: holding.quantity,
      storedCurrentPrice: holding.storedCurrentPrice,
      storedMarketValue: holding.storedMarketValue,
      storedWeightPercentage: holding.storedWeightPercentage,
      active: holding.active,
    };
  });

  const baseReaders = createInProcessValuationReaders({ readId, env: process.env });
  baseReaders.beginRead(readId);

  const capture = {
    portfolioId,
    revision: portfolio.revision,
    provenanceDigest: portfolio.provenanceDigest,
    capturedAt: portfolio.capturedAt,
  };

  const { positions, policy: evidencePolicy, readers, measured } = await measureW20WithEvidence({
    capture, stored: storedPositions, evidence, decidedAt: evidenceAsOf, baseReaders,
  });
  if (!measured.ok) {
    process.stderr.write(`engine refused: ${measured.code} — ${measured.message}\n`);
    return 2;
  }

  // Persist FIRST. Whatever the gate says, the expensive measurement is now durable and replayable.
  const reportPath = join(outDir, `w13-report-${capture.revision}-${readId}.json`);
  writeJson(reportPath, measured.report);

  const diagnostics = readers.diagnostics();
  const summary = {
    readId,
    capture,
    evaluatedAt: measured.report.evaluatedAt,
    quoteDispatches: diagnostics.quoteDispatches,
    transportConfigured: diagnostics.transportConfigured,
    rateLimited: diagnostics.rateLimited,
    totals: measured.report.totals,
    evidence: evidencePolicy.disclosure(diagnostics),
    reportPath,
  };
  writeJson(join(outDir, `w20-measurement-${readId}.json`), summary);
  process.stdout.write(`report saved: ${reportPath}\n`);

  // Additive, best-effort local projection: never re-reads the market or changes the gate.
  // Do not print error details, which may contain sensitive local paths.
  try {
    const roundArg = arg('round');
    const round = roundArg !== null && /^[1-9][0-9]*$/.test(roundArg) && Number.isSafeInteger(Number(roundArg)) ? Number(roundArg) : null;
    const diagnostic = buildW20TargetDiagnostic({
      readId, round, positions: storedPositions, requestPositions: positions, report: measured.report, diagnostics,
      reportSha256: createHash('sha256').update(readFileSync(reportPath)).digest('hex'),
    });
    const diagnosticPath = join(outDir, `w20-target-diagnostic-${readId}.json`);
    writeJson(diagnosticPath, diagnostic);
    process.stdout.write(`sanitized target diagnostic saved: ${diagnosticPath}\n`);
  } catch {
    process.stderr.write('Warning: sanitized target diagnostic could not be written; report and gate remain unchanged.\n');
  }

  const gate = evaluateMonetaryCoverageGate(measured.report, thetaM === null ? {} : { thetaM });
  writeJson(join(outDir, `w20-gate-${readId}.json`), gate);
  return report(gate, readId);
}

/**
 * Re-derive the stored-row venue exactly as the route does.
 *
 * Duplicated deliberately rather than imported: the route's helper is module-private and this CLI
 * must not become a reason to widen it. The values are the two the engine accepts, and an unknown
 * exchange yields `undefined` so the engine classifies the row as unresolved rather than guessing.
 */
function storedSegmentFor(exchange: string | null | undefined): 'NSE_EQ' | 'BSE_EQ' | null {
  if (exchange === null || exchange === undefined) return null;
  if (exchange === 'NSE') return 'NSE_EQ';
  if (exchange === 'BSE') return 'BSE_EQ';
  return null;
}

function replay(): number {
  const reportPath = arg('report');
  if (reportPath === null) {
    process.stderr.write('usage: w20-gate.ts replay --report <report.json> [--thetaM <n>] [--out <dir>]\n');
    return 2;
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(readFileSync(reportPath, 'utf8'));
  } catch (error) {
    process.stderr.write(`cannot read report: ${String(error)}\n`);
    return 2;
  }

  /*
   * SHAPE GUARD, before the gate is entered.
   *
   * The gate is fail-closed for `schema` and `positions` but dereferences `report.capture` and
   * `report.evaluatedAt` while building its audit base — so a truncated or hand-edited file throws
   * a TypeError instead of returning BLOCKED. Crashing on bad input is not the same as refusing it,
   * and at 09:20 on a trading day the difference is whether the operator gets a reason or a stack
   * trace. This guard is deliberately conservative: it checks only what could throw, and leaves
   * every judgement about the report's CONTENT to the gate.
   */
  if (
    typeof parsed !== 'object' || parsed === null ||
    typeof (parsed as { capture?: unknown }).capture !== 'object' ||
    (parsed as { capture?: unknown }).capture === null ||
    typeof (parsed as { evaluatedAt?: unknown }).evaluatedAt !== 'string' ||
    // `totals` is dereferenced unguarded by the gate's consistency cross-check
    // (`report.totals.positions`), so a null totals block is a crash, not a refusal.
    typeof (parsed as { totals?: unknown }).totals !== 'object' ||
    (parsed as { totals?: unknown }).totals === null ||
    !Array.isArray((parsed as { positions?: unknown }).positions)
  ) {
    process.stderr.write(
      `report is not a usable W13 position-valuation report: ${reportPath}\n` +
      '  expected an object with `capture` (object), `evaluatedAt` (string),\n' +
      '  `totals` (object) and `positions` (array).\n' +
      '  Nothing was evaluated and nothing was spent.\n',
    );
    return 2;
  }
  const reportFile = parsed as PositionValuationReport;

  const thetaM = num('thetaM');
  const gate = evaluateMonetaryCoverageGate(reportFile, thetaM === null ? {} : { thetaM });

  const outDir = arg('out');
  if (outDir !== null) {
    writeJson(join(outDir, `w20-gate-replay-${Date.now().toString(36)}.json`), gate);
  }
  const code = report(gate, thetaM === null ? 'replay, theta-M unestablished' : `replay, thetaM=${String(thetaM)}`);
  if (thetaM === null) {
    process.stdout.write('No --thetaM supplied. The gate is BLOCKED on theta-M by design; that is the honest answer.\n');
    process.stdout.write('Supplying a value costs nothing and spends nothing.\n\n');
  }
  return code;
}

async function main(): Promise<number> {
  const mode = process.argv[2] ?? '';
  if (mode === 'run') return run();
  if (mode === 'replay') return replay();
  process.stderr.write('usage:\n  w20-gate.ts run    --out <dir> [--portfolio <id>] [--thetaM <n>]\n  w20-gate.ts replay --report <report.json> [--thetaM <n>] [--out <dir>]\n');
  return 2;
}

if (flag('help')) {
  process.stdout.write('see the module header for the full contract\n');
  process.exit(0);
}

main()
  .then((code) => { process.exitCode = code; })
  .catch((error: unknown) => {
    process.stderr.write(`w20-gate failed: ${String(error)}\n`);
    process.exitCode = 2;
  });
