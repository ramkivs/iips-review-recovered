/**
 * Technology engine (IES-015 / sector.technology) status verification — the Phase-0 analog of the
 * per-sector verification scripts built for earlier sectors (healthcare/hospitality/consumer
 * `*-verification-replay.ts`, `consumer-e06-current-status.ts`, `w11-wr4-readiness-check.ts`).
 *
 * Read-only. Prints a deterministic JSON status report to stdout and exits non-zero on any failed
 * check. No certification, no gate mutation, no frozen-artifact writes. Wall-clock free.
 *
 * Covers, with live probes rather than restated memory:
 *  1. Transport/adapter posture — apiVersion '1.0' execute (golden TE-001), loud refusal on a
 *     non-numeric band input, documented missing-metric path, list entry, and no fallback: apiVersion '3.0'
 *     refuses a v1.0.0 input under engine version 3.0.0 (unverified, not routable).
 *  2. PA 046 Option A qualification behavior — absent TM_GROSS_MARGIN_PCT is explicitly
 *     NOT_APPLICABLE [FIELD_METRIC_NOT_REPORTED]; every disclosed value keeps the PERCENT unit,
 *     range and point-in-time guards (post-dated / out-of-range / wrong-unit / other-period all
 *     refuse and are never relabelled NA).
 *  3. Mapping status — 13 technology field rows, grossMargin MAPPED with
 *     engineOmissionSafety SAFE_RENORM_OR_IGNORED, rdIntensity MAPPED (execution stays blocked
 *     until RD_DEVELOPMENT_CAPITALISED is established — never 0), nrr present.
 *  4. Reconciliation status — field-reconciliation.csv carries 115 rows (the colour totals
 *     are pinned by w10-reconciliation-check, not here) with the grossMargin row closed A → G under Option A; the official gates re-run green
 *     (w10-reconciliation-check, w11-dc-check, w11-phase0 harness 32/32,
 *     w10-pa046-grossmargin.test.ts, roster lint).
 *  5. Records — tracker §16.612 / next free §16.613, PA046 bundle ruling, A1 refresh staging
 *     (TM_GROSS_MARGIN_PCT 30.18, Q2 filed_at 2026-10-23, NSE ₹1,115.00).
 *
 * Usage (from iips-platform/):  npx tsx scripts/technology-engine-status.ts
 */
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

import { EngineApiAdapter } from '../src/integration/EngineApiAdapter';
import { allFieldMappings } from '../src/investment/qualification/mapping';
import { qualifyIssuerToEngines } from '../src/investment/qualification';
import { AS_OF, FY26, dataset, issuer, metricRecord, period, fieldOf } from '../tests/investment/w10Fixtures';
import type { MetricUnit, OperatingMetricRecord } from '../src/investment/contracts/operatingMetrics';

const PKG = resolve(__dirname, '..');
const REPO = resolve(__dirname, '../..');

let checks = 0;
const failures: string[] = [];
function check(label: string, ok: boolean): void {
  checks += 1;
  if (!ok) failures.push(label);
}
function read(relFromRepo: string): string {
  return readFileSync(resolve(REPO, relFromRepo), 'utf8');
}
function run(label: string, args: string[]): void {
  // Windows: npx resolves to npx.cmd, which execFileSync cannot spawn without a shell (ENOENT).
  const isWin = process.platform === 'win32';
  try {
    execFileSync(isWin ? 'npx.cmd' : 'npx', args, {
      cwd: PKG,
      encoding: 'utf8',
      stdio: 'pipe',
      timeout: 180_000,
      ...(isWin ? { shell: true } : {}),
    });
    check(label, true);
  } catch (err) {
    const e = err as { stdout?: string; stderr?: string; message?: string };
    failures.push(`${label} :: ${(e.stderr || e.stdout || e.message || '').slice(-400)}`);
    checks += 1;
  }
}

/* ---------- 1. Transport / adapter posture (in-process; same calls the :8787 route makes) ---- */

const golden = JSON.parse(
  readFileSync(resolve(PKG, 'src/sector-engines/technology/technology-golden-reference-1.0.0.json'), 'utf8'),
) as { providers: Array<Record<string, unknown> & { id: string; name: string }> };
const te001 = golden.providers.find((p) => p.id === 'TE-001')!;
const { id: _id, name: _name, ...te001Inputs } = te001;
void _id;
void _name;

const adapter = new EngineApiAdapter();
type ExecResult = {
  state: string;
  engineVersion?: string;
  verdict?: string;
  composite?: number;
  provenance?: { calibrationProfile?: string; calibrationVersion?: string; deterministic?: boolean };
  reason?: string;
};

const execA = adapter.execute({
  apiVersion: '1.0',
  engineId: 'sector.technology',
  requestId: 'tech-status-te001',
  inputs: te001Inputs,
} as never) as ExecResult;
check('execute TE-001 completes', execA.state === 'COMPLETED');
check('execute TE-001 engineVersion 1.0.0', execA.engineVersion === '1.0.0');
check('execute TE-001 composite matches frozen expected 76.3', execA.composite === 76.3);
check('execute TE-001 verdict Buy', execA.verdict === 'Buy');
check(
  'execute TE-001 provenance pins technology-calibration-1.0.0',
  execA.provenance?.calibrationProfile === 'technology-calibration-1.0.0' &&
    execA.provenance?.calibrationVersion === '1.0.0' &&
    execA.provenance?.deterministic === true,
);

const execB = adapter.execute({
  apiVersion: '1.0',
  engineId: 'sector.technology',
  requestId: 'tech-status-bad',
  inputs: { ...te001Inputs, ebitdaMargin: 'abc' },
} as never) as ExecResult;
check('non-numeric band input fails loudly', execB.state === 'FAILED');
check('refusal names the TM family (TM-001)', String(execB.reason ?? '').includes('TM-001'));

const execC = adapter.execute({
  apiVersion: '1.0',
  engineId: 'sector.technology',
  requestId: 'tech-status-partial',
  inputs: { ebitdaMargin: 24 },
} as never) as ExecResult;
check('missing-metric path executes (documented, never throws)', execC.state === 'COMPLETED');
check('missing-metric path composite pin 11.2', execC.composite === 11.2);

const v3OnV1Inputs = adapter.execute({
  apiVersion: '3.0',
  engineId: 'sector.technology',
  requestId: 'tech-status-v3',
  inputs: te001Inputs,
} as never) as ExecResult & { engineVersion?: string };
check(
  'apiVersion 3.0 refuses a v1.0.0 input as engine 3.0.0 and never falls back to v1.0.0',
  v3OnV1Inputs.state === 'FAILED' && v3OnV1Inputs.engineVersion === '3.0.0' && v3OnV1Inputs.composite === undefined,
);

const list = adapter.listEngines('1.0') as { engines: Array<{ engineId: string; engineVersion?: string; calibrationVersion?: string }> };
const techEntry = list.engines.find((e) => e.engineId === 'sector.technology');
check('listEngines(1.0) contains sector.technology', techEntry !== undefined);
check('list entry engineVersion 1.0.0', techEntry?.engineVersion === '1.0.0');
check('list entry calibrationVersion 1.0.0', techEntry?.calibrationVersion === '1.0.0');

/* ---------- 2. PA 046 Option A qualification behavior -------------------------------------- */

const ISSUER = 'IN:TEST:TECH-STATUS-01';
function request(metrics: readonly OperatingMetricRecord[]) {
  return qualifyIssuerToEngines({
    content: dataset({
      issuers: [issuer({ issuerId: ISSUER, legalName: 'Technology status probe', sector: 'Technology', subSegment: 'it-services' })],
      periods: [period({ issuerId: ISSUER, fiscal: FY26, values: {} })],
      operatingMetrics: metrics,
      datasetSchema: 'IIPS_INVESTMENT_FUNDAMENTALS_V5',
    }),
    issuerId: ISSUER,
    asOf: AS_OF,
    engineIds: ['sector.technology'],
    policy: { allowClosingBalanceRatioDerivations: true },
  });
}
const gm = (m: readonly OperatingMetricRecord[]) => fieldOf(request(m), 'sector.technology', 'grossMargin');

const absent = gm([]);
check('absent TM_GROSS_MARGIN_PCT → NOT_APPLICABLE', absent.outcome === 'NOT_APPLICABLE');
check('absent carries exactly FIELD_METRIC_NOT_REPORTED', [...absent.codes].join(',') === 'FIELD_METRIC_NOT_REPORTED');
check('absent value is null (never a zero)', absent.value === null);

const disclosed = gm([metricRecord({ issuerId: ISSUER, metricId: 'TM_GROSS_MARGIN_PCT', value: 30.18, periodEnd: FY26.periodEnd })]);
check('disclosed 30.18 resolves', disclosed.outcome === 'RESOLVED');
check('disclosed keeps PERCENT unit and no codes', disclosed.value === 30.18 && disclosed.unit === 'PERCENT' && disclosed.codes.length === 0);

const postdated = gm([
  metricRecord({ issuerId: ISSUER, metricId: 'TM_GROSS_MARGIN_PCT', value: 30.18, periodEnd: FY26.periodEnd, observedAt: '2026-12-22' }),
]);
check('post-dated disclosed refuses (absence never masks a future record)',
  postdated.outcome !== 'NOT_APPLICABLE' && postdated.outcome !== 'RESOLVED' && postdated.value === null);

const range500 = gm([metricRecord({ issuerId: ISSUER, metricId: 'TM_GROSS_MARGIN_PCT', value: 500, periodEnd: FY26.periodEnd })]);
check('out-of-range disclosed refuses (range guard stays active)',
  range500.outcome !== 'NOT_APPLICABLE' && range500.outcome !== 'RESOLVED' && range500.value === null);

const wrongUnit = gm([
  metricRecord({ issuerId: ISSUER, metricId: 'TM_GROSS_MARGIN_PCT', value: 30.18, periodEnd: FY26.periodEnd, unit: 'NUMBER' as MetricUnit }),
]);
check('wrong-unit disclosed refuses (unit guard stays active)',
  wrongUnit.outcome !== 'NOT_APPLICABLE' && wrongUnit.outcome !== 'RESOLVED' && wrongUnit.value === null);

const otherPeriod = gm([metricRecord({ issuerId: ISSUER, metricId: 'TM_GROSS_MARGIN_PCT', value: 30.18, periodEnd: '2025-03-31' })]);
check('other-period-only record falls through with its own code (never relabelled NA)',
  otherPeriod.outcome !== 'NOT_APPLICABLE' && otherPeriod.value === null);

const rd = fieldOf(request([]), 'sector.technology', 'rdIntensity');
check('rdIntensity stays non-resolved while RD_DEVELOPMENT_CAPITALISED is NOT ESTABLISHED', rd.outcome !== 'RESOLVED');

/* ---------- 3. Mapping status -------------------------------------------------------------- */

const techMappings = allFieldMappings().filter((m) => m.engineId === 'sector.technology');
check('technology mapping roster has 23 rows (13 engine inputs + selectors + derived)', techMappings.length === 23);
const gmRow = techMappings.find((m) => m.field === 'grossMargin') as
  | { status?: string; applicability?: { kind?: string; metricId?: string; engineOmissionSafety?: string } }
  | undefined;
check('grossMargin row MAPPED', gmRow?.status === 'MAPPED');
check('grossMargin applicability is the METRIC_ABSENT Option A rule', gmRow?.applicability?.kind === 'METRIC_ABSENT' &&
  gmRow?.applicability?.metricId === 'TM_GROSS_MARGIN_PCT');
check('grossMargin omission SAFE_RENORM_OR_IGNORED (PA 046 Option A engine safety)',
  gmRow?.applicability?.engineOmissionSafety === 'SAFE_RENORM_OR_IGNORED');
const rdRow = techMappings.find((m) => m.field === 'rdIntensity');
check('rdIntensity row DERIVED via RD_INTENSITY_PCT (blocked on NOT-ESTABLISHED input, never 0)', rdRow?.status === 'DERIVED');
check('nrr row present (nt1 → nrr confirmed)', techMappings.some((m) => m.field === 'nrr'));

/* ---------- 4. Reconciliation status + official gates -------------------------------------- */

const csv = read('docs/integration/artifacts/w10-reconciliation-2026-12-04/field-reconciliation.csv');
/** Quote-aware CSV line split — reason/remaining_action fields embed commas. */
function splitCsvLine(line: string): string[] {
  const out: string[] = [];
  let cur = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (inQuotes) {
      if (ch === '"' && line[i + 1] === '"') { cur += '"'; i++; }
      else if (ch === '"') inQuotes = false;
      else cur += ch;
    } else if (ch === '"') inQuotes = true;
    else if (ch === ',') { out.push(cur); cur = ''; }
    else cur += ch;
  }
  out.push(cur);
  return out;
}
const lines = csv.split('\n').filter((l) => l.length > 0);
const header = splitCsvLine(lines[0]!);
const engineIdx = header.indexOf('engine');
const inputIdx = header.indexOf('input_id');
const colourIdx = header.indexOf('colour');
const reasonIdx = header.indexOf('reason');
check('CSV has engine/input_id/colour columns', engineIdx >= 0 && inputIdx >= 0 && colourIdx >= 0);
const rows = lines.slice(1).map(splitCsvLine).filter((c) => (c[engineIdx] ?? '').startsWith('sector.'));
const tally = { total: rows.length, G: 0, A: 0, R: 0 } as { total: number; G: number; A: number; R: number };
for (const c of rows) {
  const s = (c[colourIdx] ?? '').trim();
  if (s === 'G') tally.G += 1;
  else if (s === 'A') tally.A += 1;
  else if (s === 'R') tally.R += 1;
}
check('CSV has 115 rows, each coloured G, A or R', tally.total === 115 && tally.G + tally.A + tally.R === 115);
const techRows = rows.filter((c) => (c[engineIdx] ?? '') === 'sector.technology');
check('technology roster has 13 CSV rows', techRows.length === 13);
const gmCsv = rows.find((c) => (c[inputIdx] ?? '').trim() === 'grossMargin');
check('CSV grossMargin colour closed A → G under Option A',
  (gmCsv?.[colourIdx] ?? '').trim() === 'G' && (gmCsv?.[reasonIdx] ?? '').includes('Option A'));
const rdCsv = rows.find((c) => (c[inputIdx] ?? '').trim() === 'rdIntensity');
check('CSV rdIntensity colour G (owed execution disclosed, not dropped)', (rdCsv?.[colourIdx] ?? '').trim() === 'G');

run('w10-reconciliation-check PASS (registry ↔ CSV ↔ doc)', ['tsx', 'scripts/w10-reconciliation-check.ts']);
run('w11-dc-check PASS (post-PA-046-Option-A pins)', ['tsx', 'scripts/w11-dc-check.ts']);
run('w11-phase0 harness 32/32', ['tsx', 'scripts/w11-phase0-it-services-qualification.ts', '--check']);
run('w10-pa046-grossmargin.test.ts green', ['tsx', '--test', 'tests/investment/w10-pa046-grossmargin.test.ts']);
run('roster lint green', ['tsx', 'scripts/lint-roster-sectors.ts']);

/* ---------- 5. Records & staged D1 inputs -------------------------------------------------- */

const tracker = read('IIPS_V3_E2E_MASTER_TRACKER_AND_IRR_IPD_DECISION_REGISTER_2026-10-13.md');
check('tracker records the four-rulings §16.612', tracker.includes('## 16.612'));
check('tracker next free line §16.613', tracker.includes('**Next free line: §16.613.**'));

const pa046Intake = JSON.parse(read('evidence/real-issuer/PA046-PERSISTENT-GROSSMARGIN-2026-12-22/intake-request.json')) as Record<string, unknown>;
check('PA046 bundle carries the operator ruling', pa046Intake.ruling !== undefined);
check('PA046 operator-answer records the ruling', read('evidence/real-issuer/PA046-PERSISTENT-GROSSMARGIN-2026-12-22/operator-answer.md').includes('Ruling received'));
check('A1 README §8 records execution', read('evidence/real-issuer/A1-INFOSYS-SUBSEGMENT-2026-12-22/README.md').includes('## 8'));
check('D1 staged TM_GROSS_MARGIN_PCT 30.18', read('evidence/real-issuer/A1-INFOSYS-SUBSEGMENT-2026-12-22/ingest-input-refresh-2026-12-22/operating-metrics.csv').includes('TM_GROSS_MARGIN_PCT,30.18'));
check('D1 staged Q2 filed_at 2026-10-23', read('evidence/real-issuer/A1-INFOSYS-SUBSEGMENT-2026-12-22/ingest-input-refresh-2026-12-22/periods.csv').includes('2026-10-23'));
check('D1 price NSE-verified ₹1,115.00', read('evidence/real-issuer/A1-INFOSYS-SUBSEGMENT-2026-12-22/ingest-input-refresh-2026-12-22/prices.json').includes('1115'));

/* ---------- Report ------------------------------------------------------------------------- */

const report = {
  schema: 'technology-engine-status/1',
  engineId: 'sector.technology',
  ies: 'IES-015',
  posture: {
    generation: "v1.0.0 by default; v3.0.0 (IT services only) is registered PENDING_VERIFICATION, opt-in on apiVersion '3.0'; no v2.0.0 (422)",
    transport: "apiVersion '1.0'",
    goldenPin: { provider: 'TE-001', composite: execA.composite, verdict: execA.verdict },
    grossMargin: 'PA 046 Option A: METRIC_ABSENT → NOT_APPLICABLE [FIELD_METRIC_NOT_REPORTED]; disclosed keeps PERCENT/range/PIT guards',
    rdIntensity: 'DERIVED via RD_INTENSITY_PCT but execution blocked — RD_DEVELOPMENT_CAPITALISED NOT ESTABLISHED (Annexure 7 standalone-only), never 0',
    reconciliation: `CSV ${tally.total} | G ${tally.G} | A ${tally.A} | R ${tally.R}`,
  },
  checks,
  failed: failures.length,
  failures,
  status: failures.length === 0 ? 'PASS' : 'FAIL',
};
process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
process.exit(failures.length === 0 ? 0 : 1);
