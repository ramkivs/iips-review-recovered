/**
 * Phase-0 Technology wave — issuer qualification runs for the IT-services intake acts
 * (A1 subsegment amendment, C1 debt/EBITDA re-run, D1 freshness census, B1 disclosed-absence NA,
 * and the PA 049 Option A usageGrowth contract flip), executed 2026-12-22.
 *
 * Usage (from `iips-platform/`):  npx tsx scripts/w11-phase0-it-services-qualification.ts
 *
 * Four qualification runs over committed evidence only — no network, no synthesis:
 *   01 before-rel1-2024-06-30          REL-1 input (null subSegment, no borrowings) at the REL-1 clock
 *   02 after-a1-c1-fy24-2024-06-30     A1 roster + merged borrowings input, FY24 pinned (C1/B1/flip proof)
 *   03 after-refresh-fy26-2026-06-30   A1 + merged input, FY26 selected, fresh (91 days)
 *   04 s4r6-clock-2026-11-18           A1 + merged input at the S4-R6 adoption clock (staleness census)
 *
 * Outputs land in `evidence/real-issuer/A1-INFOSYS-SUBSEGMENT-2026-12-22/runs/`.
 * The harness never modifies REL-1, S4-R2 or S4-R3; it reads them and writes only inside the A1 bundle.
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
const ISSUER = 'IN:CIN:L85110KA1981PLC013115';
const ENGINE = 'sector.technology';

const text = (path: string): TextFile => ({ name: path.split('/').pop() ?? path, text: readFileSync(path, 'utf8') });
const sha256 = (path: string): string => createHash('sha256').update(readFileSync(path)).digest('hex');

function buildContent(rosterPath: string, periodsPath: string) {
  const roster = JSON.parse(readFileSync(rosterPath, 'utf8')) as {
    issuers: DatasetInputs['issuers'];
    securities: DatasetInputs['securities'];
    listings: DatasetInputs['listings'];
  };
  const inputs: DatasetInputs = {
    issuers: roster.issuers,
    securities: roster.securities,
    listings: roster.listings,
    corporateActions: JSON.parse(readFileSync(resolve(REL1, 'dataset-v1/corporateActions.json'), 'utf8')),
    prices: JSON.parse(readFileSync(resolve(REL1, 'dataset-v1/prices.json'), 'utf8')),
    periodCsv: text(periodsPath),
    xbrlFiles: [],
    operatingMetricsCsv: null,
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
): RunResult {
  const content = buildContent(rosterPath, periodsPath);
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
  mkdirSync(RUNS, { recursive: true });
  writeFileSync(resolve(RUNS, `${name}.json`), `${JSON.stringify(payload, null, 2)}\n`, 'utf8');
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
// PA 046 guard: grossMargin is never derived and never carries a value — MISSING at fresh clocks
// (absence of TM_GROSS_MARGIN_PCT), STALE at the S4-R6 clock (freshness refuses before the source
// is probed). Either way: no Schedule III substitution, no value, no codes from a derivation path.
for (const runResult of [before, fy24, fresh26, s4r6]) {
  const f = fieldOf(runResult, 'grossMargin');
  const ok = (f.outcome === 'MISSING' || f.outcome === 'STALE') && f.value === null && f.codes.every((c) => !c.startsWith('FIELD_DERIV'));
  check(`PA046 grossMargin guard (${runResult.name})`, ok, `outcome=${f.outcome} value=${String(f.value)} codes=[${f.codes.join(', ')}]`);
}
// D1: staleness census at the S4-R6 clock.
const staleAtS4R6 = s4r6.report.engines[0]!.fields.filter((f) => f.outcome === 'STALE').map((f) => f.field);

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
  '  this dataset carries no observed_at-bearing records (operatingMetrics and prices are empty), so',
  '  there is nothing to re-stamp. Clearing the 200-day P&L window at this clock needs a statement',
  '  with periodEnd >= 2026-05-02 (Q1 FY27) and an in-window R-6 price — operator-owed inputs.',
  '  No backdating was performed (S4-R6 adoption rule).',
  '',
  `Run summaries: before required=${before.report.engines[0]!.requiredInputs} blocking=[${before.blocking.join(', ')}]`,
  `                fy24   required=${fy24.report.engines[0]!.requiredInputs} blocking=[${fy24.blocking.join(', ')}]`,
  `                fresh26 required=${fresh26.report.engines[0]!.requiredInputs} blocking=[${fresh26.blocking.join(', ')}]`,
  `                s4r6   required=${s4r6.report.engines[0]!.requiredInputs} blocking=[${s4r6.blocking.join(', ')}]`,
  '',
];
writeFileSync(resolve(RUNS, '06-verification.txt'), lines.join('\n'), 'utf8');

const failed = checks.filter((line) => line.startsWith('FAIL'));
for (const line of checks) console.log(line);
console.log(`\n${checks.length - failed.length}/${checks.length} checks passed; runs written to ${relative(RUNS)}/`);
if (failed.length > 0) process.exitCode = 1;
