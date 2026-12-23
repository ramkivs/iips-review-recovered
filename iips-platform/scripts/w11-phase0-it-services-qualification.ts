/**
 * Phase-0 Technology wave — issuer qualification runs for the IT-services intake acts
 * (A1 subsegment amendment, C1 debt/EBITDA re-run, D1 freshness census, B1 disclosed-absence NA,
 * and the PA 049 Option A usageGrowth contract flip), executed 2026-12-22.
 *
 * Usage (from `iips-platform/`):  npx tsx scripts/w11-phase0-it-services-qualification.ts [--check]
 *   --check  runs every check without rewriting the committed run files.
 *
 * Seven qualification runs over committed evidence only — no network, no synthesis:
 *   01 before-rel1-2024-06-30          REL-1 input (null subSegment, no borrowings) at the REL-1 clock
 *   02 after-a1-c1-fy24-2024-06-30     A1 roster + merged borrowings input, FY24 pinned (C1/B1/flip proof)
 *   03 after-refresh-fy26-2026-06-30   A1 + merged input, FY26 selected, fresh (91 days)
 *   04 s4r6-clock-2026-11-18           A1 + merged input at the S4-R6 adoption clock (staleness census)
 *   05 c1-probe-s4r2-input             C1 contrast on the verbatim S4-R2 input (FY24 pinned)
 *   07 refresh-capture-2026-12-22      D1 operator capture (refresh inputs, dataset schema V5) at the
 *                                      capture clock — Q2-target resolution census (quarterly target
 *                                      support, operator ruling 2026-12-22)
 *   08 refresh-last-fresh-2026-10-17   Same inputs at the last clock where the FY26 P&L statement is
 *                                      fresh (200-day boundary) — PIT honesty for captured metrics
 *
 * Outputs land in `evidence/real-issuer/A1-INFOSYS-SUBSEGMENT-2026-12-22/runs/`.
 * The harness never modifies REL-1, S4-R2 or S4-R3; it reads them and writes only inside the A1 bundle.
 * Refresh inputs live in `ingest-input-refresh-2026-12-22/` (operator-supplied, captured 2026-12-22).
 */
import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

import { buildDatasetContent, type DatasetInputs, type TextFile } from '../src/investment/ingestion/builder';
import { qualifyIssuerToEngines, type IssuerEngineQualificationReport } from '../src/investment/qualification';

const REPO = resolve(__dirname, '..', '..');
const REL1 = resolve(REPO, 'evidence/real-issuer/REL-1-INFOSYS-2026-11-06');
const S4R2 = resolve(REPO, 'evidence/real-issuer/S4-R2-INFOSYS-BORROWINGS-2026-11-17');
const BUNDLE = resolve(REPO, 'evidence/real-issuer/A1-INFOSYS-SUBSEGMENT-2026-12-22');
const RUNS = resolve(BUNDLE, 'runs');
const CHECK_ONLY = process.argv.includes('--check');
const ISSUER = 'IN:CIN:L85110KA1981PLC013115';
const ENGINE = 'sector.technology';

const text = (path: string): TextFile => ({ name: path.split('/').pop() ?? path, text: readFileSync(path, 'utf8') });
const sha256 = (path: string): string => createHash('sha256').update(readFileSync(path)).digest('hex');

interface BuildOptions {
  /** Declared dataset schema (refresh inputs carry V5-only items/metrics/issuer attributes). */
  readonly schema?: DatasetInputs['datasetSchema'];
  readonly pricesPath?: string;
  readonly metricsPath?: string;
}

function buildContent(rosterPath: string, periodsPath: string, build: BuildOptions = {}) {
  const roster = JSON.parse(readFileSync(rosterPath, 'utf8')) as {
    issuers: DatasetInputs['issuers'];
    securities: DatasetInputs['securities'];
    listings: DatasetInputs['listings'];
  };
  const inputs: DatasetInputs = {
    ...(build.schema === undefined ? {} : { datasetSchema: build.schema }),
    issuers: roster.issuers,
    securities: roster.securities,
    listings: roster.listings,
    corporateActions: JSON.parse(readFileSync(resolve(REL1, 'dataset-v1/corporateActions.json'), 'utf8')),
    prices: JSON.parse(readFileSync(build.pricesPath ?? resolve(REL1, 'dataset-v1/prices.json'), 'utf8')),
    periodCsv: text(periodsPath),
    xbrlFiles: [],
    operatingMetricsCsv: build.metricsPath === undefined ? null : text(build.metricsPath),
  };
  return buildDatasetContent(inputs);
}

interface RunResult {
  readonly name: string;
  readonly report: IssuerEngineQualificationReport;
  readonly blocking: string[];
}

function run(
  name: string,
  rosterPath: string,
  periodsPath: string,
  asOf: string,
  periodEnd?: string,
  build?: BuildOptions,
): RunResult {
  const content = buildContent(rosterPath, periodsPath, build);
  const report = qualifyIssuerToEngines({
    content,
    issuerId: ISSUER,
    asOf,
    engineIds: [ENGINE],
    ...(periodEnd === undefined ? {} : { periodEnd }),
  });
  const engine = report.engines[0]!;
  const blocking = engine.fields
    .filter((field) => {
      if (field.requirement !== 'REQUIRED') return false;
      return field.outcome !== 'RESOLVED' && field.outcome !== 'NOT_APPLICABLE' && field.outcome !== 'WAIVED';
    })
    .map((field) => field.field);
  const payload = {
    note: 'Readiness only: no score, verdict or recommendation; no engine executed.',
    run: name,
    asOf,
    periodEnd: periodEnd ?? null,
    inputs: {
      roster: { path: relative(rosterPath), sha256: sha256(rosterPath) },
      periods: { path: relative(periodsPath), sha256: sha256(periodsPath) },
    },
    requiredInputs: engine.requiredInputs,
    requiredResolved: engine.requiredResolved,
    blockingRequiredFields: blocking,
    fields: Object.fromEntries(
      engine.fields.map((field) => [
        field.field,
        { requirement: field.requirement, outcome: field.outcome, value: field.value, unit: field.unit, codes: [...field.codes] },
      ]),
    ),
    summary: report.summary,
    report,
  };
  if (!CHECK_ONLY) {
    mkdirSync(RUNS, { recursive: true });
    writeFileSync(resolve(RUNS, `${name}.json`), `${JSON.stringify(payload, null, 2)}\n`, 'utf8');
  }
  return { name, report, blocking };
}

const relative = (path: string): string => path.replace(`${REPO}/`, '');

const REL1_ROSTER = resolve(REL1, 'ingest-input/roster.json');
const REL1_PERIODS = resolve(REL1, 'ingest-input/periods.csv');
const A1_ROSTER = resolve(BUNDLE, 'ingest-input/roster.json');
const A1_PERIODS = resolve(BUNDLE, 'ingest-input/periods.csv');
const S4R2_PERIODS = resolve(S4R2, 'ingest-input/periods.csv');

const before = run('01-before-rel1-2024-06-30', REL1_ROSTER, REL1_PERIODS, '2024-06-30');
const fy24 = run('02-after-a1-c1-fy24-2024-06-30', A1_ROSTER, A1_PERIODS, '2024-06-30', '2024-03-31');
const fresh26 = run('03-after-refresh-fy26-2026-06-30', A1_ROSTER, A1_PERIODS, '2026-06-30');
const s4r6 = run('04-s4r6-clock-2026-11-18', A1_ROSTER, A1_PERIODS, '2026-11-18');

// C1 contrast on the exact S4-R2 input (borrowings present, pre-A1 roster) at the same FY24-pinned clock.
const s4r2Probe = run('05-c1-probe-s4r2-input-2024-06-30', A1_ROSTER, S4R2_PERIODS, '2024-06-30', '2024-03-31');

// D1 refresh capture — operator inputs gathered 2026-12-22, staged under ingest-input-refresh-2026-12-22/
// (archetype, FY25/FY26 bound-nil borrowings, lease liabilities, RD expense, Q2 FY27 statement row with
// shares, TM_TOP10_CUSTOMER_PCT + TM_GROSS_MARGIN_PCT records, one fresh close). Dataset schema V5 is an
// explicit build act: the refresh carries V5-only items (RD_EXPENSE_RECOGNISED, SHARES_OUTSTANDING),
// V5 metrics (TM_*) and the V5 issuer archetype attribute. observed_at = capture date, never backdated.
const REFRESH = resolve(BUNDLE, 'ingest-input-refresh-2026-12-22');
const REFRESH_ROSTER = resolve(REFRESH, 'roster.json');
const REFRESH_PERIODS = resolve(REFRESH, 'periods.csv');
const REFRESH_BUILD: BuildOptions = {
  schema: 'IIPS_INVESTMENT_FUNDAMENTALS_V5',
  pricesPath: resolve(REFRESH, 'prices.json'),
  metricsPath: resolve(REFRESH, 'operating-metrics.csv'),
};
const capture = run('07-refresh-capture-2026-12-22', REFRESH_ROSTER, REFRESH_PERIODS, '2026-12-22', undefined, REFRESH_BUILD);
// Last clock at which the FY26 annual target is inside the 200-day P&L window (2026-03-31 + 200d).
const lastFresh = run('08-refresh-last-fresh-2026-10-17', REFRESH_ROSTER, REFRESH_PERIODS, '2026-10-17', undefined, REFRESH_BUILD);

const fieldOf = (result: RunResult, field: string) => {
  const engine = result.report.engines[0]!;
  return engine.fields.find((candidate) => candidate.field === field)!;
};

const checks: string[] = [];
const check = (label: string, pass: boolean, detail: string): void => {
  checks.push(`${pass ? 'PASS' : 'FAIL'} — ${label}: ${detail}`);
};

// A1: the governed subSegment selector resolves to it-services.
{
  const f = fieldOf(fy24, 'subsegment');
  check('A1 subsegment', f.outcome === 'RESOLVED' && f.value === 'it-services', `outcome=${f.outcome} value=${String(f.value)} codes=[${f.codes.join(', ')}]`);
}
// B1: disclosed-absence NA for the it-services family at a fresh clock; identity-first refusal before A1.
for (const runResult of [fy24, fresh26]) {
  for (const field of ['nrr', 'recurringRevenuePct'] as const) {
    const f = fieldOf(runResult, field);
    check(`B1 ${field} NA (${runResult.name})`, f.outcome === 'NOT_APPLICABLE' && f.codes.includes('FIELD_SUBSECTOR_NOT_APPLICABLE'), `outcome=${f.outcome} codes=[${f.codes.join(', ')}]`);
  }
}
{
  const f = fieldOf(before, 'nrr');
  check('B1 pre-A1 identity-first refusal', f.outcome === 'SELECTOR_UNRESOLVED', `outcome=${f.outcome} codes=[${f.codes.join(', ')}]`);
}
// Flip: usageGrowth is evaluated but never blocking.
for (const runResult of [before, fy24, fresh26, s4r6]) {
  const f = fieldOf(runResult, 'usageGrowth');
  check(`PA049 flip non-blocking (${runResult.name})`, f.requirement === 'OPTIONAL' && !runResult.blocking.includes('usageGrowth'), `requirement=${f.requirement} outcome=${f.outcome} blocking=${runResult.blocking.includes('usageGrowth')}`);
}
check('PA049 denominator', fy24.report.engines[0]!.requiredInputs === 13, `requiredInputs=${fy24.report.engines[0]!.requiredInputs}`);
// C1: bound-nil borrowings vs debtEbitda, on both inputs, verbatim.
{
  const f = fieldOf(fy24, 'debtEbitda');
  const probe = fieldOf(s4r2Probe, 'debtEbitda');
  check('C1 debtEbitda (merged input, FY24-pinned)', f.outcome === 'RESOLVED', `outcome=${f.outcome} codes=[${f.codes.join(', ')}]`);
  check('C1 debtEbitda (S4-R2 input, FY24-pinned)', probe.outcome === 'RESOLVED', `outcome=${probe.outcome} codes=[${probe.codes.join(', ')}]`);
  const pre = fieldOf(before, 'debtEbitda');
  check('C1 before-state (REL-1, borrowings absent)', pre.outcome !== 'RESOLVED', `outcome=${pre.outcome} codes=[${pre.codes.join(', ')}]`);
}
// PA 046 Option A guard (operator ruling 2026-12-22): an absent TM_GROSS_MARGIN_PCT at a fresh
// clock is explicitly NOT_APPLICABLE with FIELD_METRIC_NOT_REPORTED (by-nature filer with no
// disclosed grossProfit or COST_OF_REVENUE/COST_OF_SERVICES — no Schedule III substitution, no
// zero, no value); the S4-R6 clock refuses freshness before the source is probed, so it stays
// STALE. In every case: no codes from a derivation path.
for (const runResult of [before, fy24, fresh26]) {
  const f = fieldOf(runResult, 'grossMargin');
  const ok =
    f.outcome === 'NOT_APPLICABLE' &&
    f.codes.includes('FIELD_METRIC_NOT_REPORTED') &&
    f.value === null &&
    f.codes.every((c) => !c.startsWith('FIELD_DERIV'));
  check(`PA046 Option A NA guard (${runResult.name})`, ok, `outcome=${f.outcome} value=${String(f.value)} codes=[${f.codes.join(', ')}]`);
}
{
  const f = fieldOf(s4r6, 'grossMargin');
  const ok = f.outcome === 'STALE' && f.value === null && f.codes.every((c) => !c.startsWith('FIELD_DERIV'));
  check('PA046 freshness-before-probe guard (04-s4r6-clock-2026-11-18)', ok, `outcome=${f.outcome} value=${String(f.value)} codes=[${f.codes.join(', ')}]`);
}
// D1: staleness census at the S4-R6 clock.
const staleAtS4R6 = s4r6.report.engines[0]!.fields.filter((f) => f.outcome === 'STALE').map((f) => f.field);

// D1 refresh capture (operator inputs, 2026-12-22): staged inputs + the quarterly-target clock
// (operator ruling 2026-12-22: quarterly/TTM target support approved and implemented).
{
  // Capture clock: the freshest governed period at or before 2026-12-22 is Q2 FY27 (periodEnd
  // 2026-09-30, inside the 200-day P&L window), so roster-bound and disclosed-metric fields
  // resolve. The remaining blockers are exactly the thin Q2 row — it carries revenue and shares
  // but no P&L/BS/cash-flow lines yet — plus the annual-only YoY guard on revenueGrowth.
  const expectedCaptureBlockers = ['revenueGrowth', 'ebitdaMargin', 'debtEbitda', 'evRevenue', 'fcfYield', 'rdIntensity', 'capexIntensity'];
  const captureBlockersMatch =
    capture.blocking.length === expectedCaptureBlockers.length &&
    expectedCaptureBlockers.every((field) => capture.blocking.includes(field));
  check(
    'D1 capture clock resolves on the Q2 target (run07)',
    captureBlockersMatch && fieldOf(capture, 'subsegment').outcome === 'RESOLVED',
    `blocking=[${capture.blocking.join(', ')}] subsegment=${fieldOf(capture, 'subsegment').outcome} codes=[${fieldOf(capture, 'subsegment').codes.join(', ')}]`,
  );
  {
    const f = fieldOf(capture, 'grossMargin');
    check(
      'PA046 disclosed value resolves at capture (run07 grossMargin)',
      f.outcome === 'RESOLVED' && typeof f.value === 'number' && Math.abs(f.value - 31.07) < 1e-9 && f.codes.length === 0,
      `outcome=${f.outcome} value=${String(f.value)} codes=[${f.codes.join(', ')}]`,
    );
  }
  {
    const f = fieldOf(capture, 'customerConcentration');
    check(
      'D1 disclosed metric resolves at capture (run07 customerConcentration)',
      f.outcome === 'RESOLVED' && typeof f.value === 'number' && Math.abs(f.value - 19.8) < 1e-9 && f.codes.length === 0,
      `outcome=${f.outcome} value=${String(f.value)} codes=[${f.codes.join(', ')}]`,
    );
  }
  // Last P&L-fresh clock: roster-bound fields resolve from the refresh roster.
  {
    const f = fieldOf(lastFresh, 'subsegment');
    check('D1 refresh subsegment (run08)', f.outcome === 'RESOLVED' && f.value === 'it-services', `outcome=${f.outcome} value=${String(f.value)} codes=[${f.codes.join(', ')}]`);
  }
  {
    const f = fieldOf(lastFresh, 'archetype');
    check('D1 refresh archetype (run08)', f.outcome === 'RESOLVED' && f.value === 'managed-services', `outcome=${f.outcome} value=${String(f.value)} codes=[${f.codes.join(', ')}]`);
  }
  // B1 disclosed-absence NA still holds at a fresh clock under the refresh roster.
  for (const field of ['nrr', 'recurringRevenuePct'] as const) {
    const f = fieldOf(lastFresh, field);
    check(`D1 B1 ${field} NA (run08)`, f.outcome === 'NOT_APPLICABLE' && f.codes.includes('FIELD_SUBSECTOR_NOT_APPLICABLE'), `outcome=${f.outcome} codes=[${f.codes.join(', ')}]`);
  }
  // Point-in-time honesty: metrics captured 2026-12-22 refuse at the earlier clock rather than
  // being evaluated as if observed before their capture (no observed_at re-stamping, ever).
  {
    const f = fieldOf(lastFresh, 'customerConcentration');
    check('D1 metrics are point-in-time (run08 customerConcentration)', f.outcome === 'INVALID' && f.codes.includes('FIELD_OBSERVED_IN_FUTURE'), `outcome=${f.outcome} codes=[${f.codes.join(', ')}]`);
  }
  // PA 046 at the last-fresh clock: the FY26 record exists but was captured 2026-12-22, after
  // 2026-10-17, so point-in-time honesty refuses it (INVALID, observed-in-future) — never
  // re-stamped, never derived, no value.
  {
    const f = fieldOf(lastFresh, 'grossMargin');
    const ok =
      f.outcome === 'INVALID' &&
      f.value === null &&
      f.codes.includes('FIELD_OBSERVED_IN_FUTURE') &&
      f.codes.every((c) => !c.startsWith('FIELD_DERIV'));
    check(`PA046 point-in-time guard (${lastFresh.name})`, ok, `outcome=${f.outcome} value=${String(f.value)} codes=[${f.codes.join(', ')}]`);
  }
  // At the Q2 target the thin quarter row carries no borrowings/R&D lines yet, so both
  // derivations block honestly on the missing inputs (never a zero, never a prior-period carry).
  {
    const f = fieldOf(lastFresh, 'debtEbitda');
    check('D1 debtEbitda blocked on the thin Q2 row (run08)', f.outcome === 'DERIVATION_BLOCKED' && f.codes.includes('FIELD_DERIVATION_INPUT_MISSING'), `outcome=${f.outcome} codes=[${f.codes.join(', ')}]`);
  }
  {
    const f = fieldOf(lastFresh, 'rdIntensity');
    check('D1 rdIntensity blocked on the thin Q2 row (run08)', f.outcome === 'DERIVATION_BLOCKED' && f.codes.includes('FIELD_DERIVATION_INPUT_MISSING'), `outcome=${f.outcome} codes=[${f.codes.join(', ')}]`);
  }
  check('D1 refresh denominator (run08)', lastFresh.report.engines[0]!.requiredInputs === 13, `requiredInputs=${lastFresh.report.engines[0]!.requiredInputs}`);
  for (const runResult of [capture, lastFresh]) {
    const f = fieldOf(runResult, 'usageGrowth');
    check(`PA049 flip non-blocking (${runResult.name})`, f.requirement === 'OPTIONAL' && !runResult.blocking.includes('usageGrowth'), `requirement=${f.requirement} outcome=${f.outcome} blocking=${runResult.blocking.includes('usageGrowth')}`);
  }
}

const lines = [
  'A1 / B1 / C1 / D1 / PA 049 flip — qualification verification (2026-12-22)',
  'Readiness only: no score, verdict, recommendation or engine execution.',
  '',
  ...checks,
  '',
  `D1 staleness census at the S4-R6 clock (2026-11-18, FY26 periodEnd 2026-03-31 = 232 days):`,
  `  STALE fields (${staleAtS4R6.length}): ${staleAtS4R6.join(', ')}`,
  `  debtEbitda at the S4-R6 clock: outcome=${fieldOf(s4r6, 'debtEbitda').outcome} codes=[${fieldOf(s4r6, 'debtEbitda').codes.join(', ')}]`,
  '  Refresh boundaries: freshness reads periodEnd (resolve.ts stalenessRefusal), not observed_at;',
  '  runs 01-04 carry no observed_at-bearing records (operatingMetrics and prices are empty), so there',
  '  is nothing to re-stamp there. Target selection (qualify.ts, operator ruling 2026-12-22) now takes',
  '  the freshest governed period at or before the clock across ANNUAL/TTM/QUARTER (annual wins ties),',
  '  so runs 01-05 — which carry no quarter rows — keep their exact annual-target behaviour, while a',
  '  quarter row can now clear a window an annual periodEnd cannot. No backdating was performed',
  '  (S4-R6 adoption rule).',
  '',
  `D1 refresh capture (operator inputs gathered 2026-12-22, staged in ingest-input-refresh-2026-12-22/):`,
  `  run07 @2026-12-22 (capture clock): blocking=${capture.blocking.length}/13 on the Q2 FY27 target (periodEnd`,
  `    2026-09-30, 83 days old — inside the 200-day P&L window): subsegment + archetype RESOLVED, B1 NA x2,`,
  `    grossMargin RESOLVED 31.07 (PA 046 Option A value path — disclosed FY26 margin), customerConcentration`,
  `    RESOLVED 19.8. The ${capture.blocking.length} blockers are the thin Q2 row (revenue + shares only — no P&L/BS/cash-flow`,
  `    lines staged for the quarter yet) plus revenueGrowth, whose YoY derivation refuses a quarter target`,
  `    against an annual prior by design.`,
  `  run08 @2026-10-17 (last P&L-fresh clock): Q2 target still selected; metric-backed fields refuse`,
  `    point-in-time (observed_at 2026-12-22 is after that clock — grossMargin INVALID/observed-in-future);`,
  `    debtEbitda/rdIntensity block on the still-owed Q2 statement lines and RD_DEVELOPMENT_CAPITALISED.`,
  `  Remaining owed: a full Q2 FY27 statement transcription (or the FY27 annual, periodEnd 2027-03-31) for`,
  `    the P&L/BS/cash-flow lines; RD_DEVELOPMENT_CAPITALISED (or its disclosed bound nil — AR 2025-26`,
  `    Annexure 7 is STANDALONE R&D only, so consolidated capitalised development stays NOT ESTABLISHED,`,
  `    never 0); inputs a-f (FY26 D&A/OCF/capex/cash, Q2 filed_at, NSE price verification) are staged.`,
  `  No backdating: observed_at = capture date (2026-12-22) for every staged metric; past-clock runs refuse`,
  `    rather than evaluate observations that did not yet exist.`,
  '',
  `Run summaries: before required=${before.report.engines[0]!.requiredInputs} blocking=[${before.blocking.join(', ')}]`,
  `                fy24   required=${fy24.report.engines[0]!.requiredInputs} blocking=[${fy24.blocking.join(', ')}]`,
  `                fresh26 required=${fresh26.report.engines[0]!.requiredInputs} blocking=[${fresh26.blocking.join(', ')}]`,
  `                s4r6   required=${s4r6.report.engines[0]!.requiredInputs} blocking=[${s4r6.blocking.join(', ')}]`,
  `                capture required=${capture.report.engines[0]!.requiredInputs} blocking=[${capture.blocking.join(', ')}]`,
  `                lastFresh required=${lastFresh.report.engines[0]!.requiredInputs} blocking=[${lastFresh.blocking.join(', ')}]`,
  '',
];
if (!CHECK_ONLY) writeFileSync(resolve(RUNS, '06-verification.txt'), lines.join('\n'), 'utf8');

const failed = checks.filter((line) => line.startsWith('FAIL'));
for (const line of checks) console.log(line);
console.log(`\n${checks.length - failed.length}/${checks.length} checks passed; ${CHECK_ONLY ? 'check only, nothing written' : `runs written to ${relative(RUNS)}/`}`);
if (failed.length > 0) process.exitCode = 1;
