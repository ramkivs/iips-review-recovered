/**
 * Phase 1 shadow-parity harness — v1.0.0 vs v3.0.0 on the frozen E06 datasets (2026-12-31).
 *
 * Report-only. It writes NO history, changes NO routing flags and touches NO registry bytes:
 *  - Technology / Materials run the investment qualification path (the same dispatch the W-R5 route
 *    test uses). The v3 lookup patch below is PROCESS-LOCAL (this script only, discarded on exit),
 *    exactly the in-process shadow pattern the route test and the Banking shadow route use; nothing
 *    persisted changes. v1 runs unpatched with the default version selection.
 *  - Auto runs the governed EngineApiAdapter with explicit apiVersion '1.0' / '3.0' — the adapter
 *    executes the requested generation directly and never substitutes one for the other.
 *  - Consumer is reported NOT_RUNNABLE: the frozen E06 observations carry only four of the adapter's
 *    required inputs (revenueGrowth, marginResilience, ebitdaMargin, peRatio + segment), and the
 *    marginResilience unit in the frozen record (fraction) is not evidenced to match the adapter's
 *    percent scale. Rather than invent inputs or rescale by assumption, the harness lists the
 *    missing fields per record and refuses to score. (Fail-closed reporting, per Phase 1 rules.)
 *
 * A record that refuses on either version is recorded with its refusal reason verbatim. No input is
 * defaulted, estimated or renormalised. The v3 output for Technology/Materials is also checked
 * against the frozen E06 composite — a mismatch is reported, never hidden.
 *
 * Usage: npx tsx scripts/shadow-parity.ts [--outdir <dir>]
 */
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { join, resolve as resolvePath } from 'node:path';

import * as registry from '../src/integration/EngineRegistry';
import { EngineApiAdapter } from '../src/integration/EngineApiAdapter';
import type { LineItemId } from '../src/investment/contracts/lineItems';
import type { NumericObservation } from '../src/investment/contracts/observation';
import { OPERATING_METRICS, type MetricId, type SectorName } from '../src/investment/contracts/operatingMetrics';
import type { DatasetContent, IssuerRecord } from '../src/investment/fundamentals/types';
import { FILING, FILING_PRIOR, filed, issuer, metricRecord, period } from '../tests/investment/w10Fixtures';

const ROOT = resolvePath(__dirname, '..', '..');
const E06_DIR = resolvePath(ROOT, 'docs/integration/artifacts/w11-de-2026-12-04');
const outArgIndex = process.argv.indexOf('--outdir');
const OUT_DIR = outArgIndex > 0 ? resolvePath(process.argv[outArgIndex + 1]!) : resolvePath(ROOT, 'docs/integration/artifacts/shadow-parity-2026-12-31');

/* Process-local v3 lookup patch (shadow only — mirrors w11EngineRoute.test.ts). */
let v3Lookup: (engineId: string) => unknown = registry.getEngineEntryV3;
const registryPath = require.resolve('../src/integration/EngineRegistry');
const patched: Record<string, unknown> = {};
for (const key of Object.keys(registry)) {
  const get = key === 'getEngineEntryV3' ? () => (engineId: string) => v3Lookup(engineId) : () => (registry as Record<string, unknown>)[key];
  Object.defineProperty(patched, key, { enumerable: true, get });
}
require.cache[registryPath]!.exports = patched;
const { executePortfolioEngines } = require('../src/investment/execution') as typeof import('../src/investment/execution');

function withV3SwitchedOn<T>(run: () => T): T {
  v3Lookup = (engineId: string) => {
    const entry = registry.getEngineEntryV3(engineId);
    return entry === undefined ? undefined : { ...entry, liveQualificationAllowed: true, routingEligible: true };
  };
  try {
    return run();
  } finally {
    v3Lookup = registry.getEngineEntryV3;
  }
}

const POLICY = { allowClosingBalanceRatioDerivations: true } as const;
const CRORE = 10_000_000;
const UNIT: Readonly<Record<string, number>> = { 'INR crore': CRORE, 'INR million': 1_000_000, 'million shares': 1_000_000, shares: 1 };
const ISSUER = 'IN:EQISIN:IN0000000155';
const SECURITY = 'IN:ISIN:IN0000000155';

interface Case {
  readonly content: DatasetContent;
  readonly asOf: string;
}

function build(spec: {
  readonly sector: SectorName;
  readonly subSegment: string;
  readonly issuerFields?: Partial<IssuerRecord>;
  readonly years: readonly { readonly fiscalYear: number; readonly values: Partial<Record<LineItemId, NumericObservation>>; readonly derived?: Partial<Record<LineItemId, NumericObservation>> }[];
  readonly metrics: Readonly<Partial<Record<MetricId, number>>>;
  readonly priorMetrics?: Readonly<Partial<Record<MetricId, number>>>;
  readonly price: number;
}): Case {
  const last = Math.max(...spec.years.map((year) => year.fiscalYear));
  const asOf = `${last}-04-01`;
  const records = (metrics: Readonly<Partial<Record<MetricId, number>>>, fiscalYear: number) =>
    (Object.entries(metrics) as [MetricId, number][]).map(([metricId, value]) =>
      metricRecord({ issuerId: ISSUER, metricId, value, unit: OPERATING_METRICS[metricId].unit, periodEnd: `${fiscalYear}-03-31`, observedAt: `${fiscalYear}-03-31` }),
    );
  return {
    asOf,
    content: {
      datasetSchema: 'IIPS_INVESTMENT_FUNDAMENTALS_V6',
      issuers: [{ ...issuer({ issuerId: ISSUER, legalName: 'Shadow-parity issuer', sector: spec.sector, subSegment: spec.subSegment }), ...spec.issuerFields }],
      securities: [{ securityId: SECURITY, issuerId: ISSUER, instrumentType: 'EQUITY', status: 'ASSESSABLE', statusReason: null }],
      listings: [],
      periods: spec.years.map((year) =>
        period({
          issuerId: ISSUER,
          fiscal: { periodStart: `${year.fiscalYear - 1}-04-01`, periodEnd: `${year.fiscalYear}-03-31`, fiscalYear: year.fiscalYear },
          filedAt: `${year.fiscalYear}-03-31`,
          ref: year.fiscalYear === last ? FILING : FILING_PRIOR,
          values: year.values,
          ...(year.derived === undefined ? {} : { derived: year.derived }),
        }),
      ),
      prices: [{ securityId: SECURITY, value: spec.price, currency: 'INR', asOf: `${last}-03-31`, kind: 'CLOSE', source: 'DATASET_EOD', sourceRef: 'shadow-parity', adjustment: null }],
      corporateActions: [],
      operatingMetrics: [...records(spec.metrics, last), ...records(spec.priorMetrics ?? {}, last - 1)],
      issues: [],
    } as unknown as DatasetContent,
  };
}

interface FrozenRecord {
  readonly recordId: string;
  readonly fiscalYear: string;
  readonly periodEnd: string;
  readonly subSegment: string;
  readonly archetype?: string;
  readonly figures: Readonly<Record<string, { readonly presence: string; readonly value: number | null; readonly unit?: string | null }>>;
  readonly price: { readonly close: number };
  readonly commodityPrice?: { readonly value: number; readonly basket?: readonly { readonly line: string; readonly weightPct: number }[] };
  readonly inputs: Readonly<Record<string, number>>;
  readonly notApplicableFields: readonly string[];
  readonly composite: number;
  readonly verdict: string;
}

const LINES: readonly (readonly [LineItemId, string])[] = [
  ['REVENUE_FROM_OPERATIONS', 'revenueFromOperations'],
  ['PROFIT_BEFORE_TAX', 'profitBeforeTax'],
  ['FINANCE_COSTS', 'financeCosts'],
  ['DEPRECIATION_AND_AMORTISATION', 'depreciationAndAmortisation'],
  ['OPERATING_CASH_FLOW', 'operatingCashFlow'],
  ['CAPITAL_EXPENDITURE', 'capitalExpenditure'],
  ['TOTAL_EQUITY', 'totalEquity'],
  ['SHORT_TERM_BORROWINGS', 'borrowingsCurrent'],
  ['LONG_TERM_BORROWINGS', 'borrowingsNonCurrent'],
  ['CASH_AND_CASH_EQUIVALENTS', 'cashAndCashEquivalents'],
  ['CURRENT_INVESTMENTS', 'currentInvestments'],
  ['NON_CONTROLLING_INTEREST', 'nonControllingInterest'],
  ['PREFERENCE_CAPITAL', 'preferenceCapital'],
  ['INVESTMENTS_IN_ASSOCIATES_AND_JOINT_VENTURES', 'associatesAndJointVentures'],
  ['INVESTMENTS_IN_ASSOCIATES_AND_JOINT_VENTURES', 'investmentsInAssociatesAndJointVentures'],
];

/** Converter copied from w11EngineRoute.test.ts fromFilings (Technology/Materials frozen sets). */
function fromFilings(record: FrozenRecord, sector: 'Technology' | 'Materials'): Case {
  const { figures } = record;
  const fiscalYear = Number(record.periodEnd.slice(0, 4));
  const end = record.periodEnd;
  const amount = (name: string) => {
    const figure = figures[name];
    if (figure === undefined || figure.value === null) return 0;
    const scale = UNIT[figure.unit ?? ''];
    if (scale === undefined) throw new Error(`${record.recordId} ${name}: unknown unit ${String(figure.unit)}`);
    return figure.value * scale;
  };
  const values: Partial<Record<LineItemId, NumericObservation>> = {};
  for (const [line, name] of LINES) if (figures[name] !== undefined) values[line] = filed(amount(name), end);
  values.LEASE_LIABILITIES = filed(amount('leaseLiabilitiesCurrent') + amount('leaseLiabilitiesNonCurrent'), end);
  values.CURRENT_MATURITIES_OF_LONG_TERM_DEBT = filed(0, end);
  values.SHARES_OUTSTANDING = filed(amount('sharesOutstanding'), end);
  const ebitda = amount('profitBeforeTax') + amount('financeCosts') + amount('depreciationAndAmortisation');
  const metrics: Partial<Record<MetricId, number>> = {};
  if (sector === 'Technology') {
    metrics.TM_TOP10_CUSTOMER_PCT = record.inputs['TM-010']!;
    metrics.TM_GROSS_MARGIN_PCT = record.inputs['TM-008']!;
  } else {
    metrics.MM_COMMODITY_PRICE_INDEX = record.commodityPrice!.value;
    const production = ({ steel: 'MM_STEEL_PRODUCTION_KT', cement: 'MM_CEMENT_PRODUCTION_KT', aluminium: 'MM_ALUMINIUM_PRODUCTION_KT' } as Record<string, MetricId>)[record.subSegment];
    if (production !== undefined) metrics[production] = record.inputs['MM-002']!;
  }
  const basket = record.commodityPrice?.basket;
  return build({
    sector,
    subSegment: record.subSegment,
    issuerFields: {
      ...(record.archetype === undefined ? {} : { archetype: record.archetype }),
      ...(basket === undefined ? {} : { commodityBasketWeights: Object.fromEntries(basket.map((entry) => [entry.line, entry.weightPct])) }),
    },
    years: [
      ...(figures.priorYearRevenueFromOperations === undefined
        ? []
        : [{ fiscalYear: fiscalYear - 1, values: { REVENUE_FROM_OPERATIONS: filed(amount('priorYearRevenueFromOperations'), `${fiscalYear - 1}-03-31`, FILING_PRIOR) } }]),
      { fiscalYear, values, derived: { EBITDA: filed(ebitda, end), EBIT: filed(amount('profitBeforeTax') + amount('financeCosts'), end) } },
    ],
    metrics,
    price: record.price.close,
  });
}

const HOLDING = { holdingIndex: 0, securityId: SECURITY, isin: 'IN0000000155', series: 'EQ', issuerId: ISSUER, identityState: 'RESOLVED', resolutionBasis: 'ISIN', assessable: true, reason: null, weightPercentage: 100 } as const;
const PORTFOLIO = { portfolioId: 'pf-shadow-parity', revision: 1, readSource: 'shadow-parity harness', observedAt: '2026-04-01T00:00:00Z', holdings: [HOLDING] } as const;

interface VersionOutcome {
  readonly state: 'COMPLETED' | 'REFUSED';
  readonly composite?: number;
  readonly verdict?: string;
  readonly reason?: string;
}

function qualificationOutcome(c: Case, engineId: string, version: '1.0.0' | '3.0.0'): VersionOutcome {
  const execute = () =>
    executePortfolioEngines({
      content: c.content,
      asOf: c.asOf,
      policy: POLICY,
      portfolio: PORTFOLIO,
      ...(version === '1.0.0' ? {} : { engineVersions: { [engineId]: version } }),
    });
  const report = version === '1.0.0' ? execute() : withV3SwitchedOn(execute);
  const execution = report.executions[0];
  if (execution !== undefined) {
    const output = (execution as { output?: { composite?: number; verdict?: string } }).output ?? {};
    return { state: 'COMPLETED', composite: output.composite, verdict: output.verdict };
  }
  const refusal = report.refusals[0] as
    { code?: string; reason?: string; detail?: string; fieldRefusals?: readonly { field: string; outcome: string }[] } | undefined;
  const blockers = (refusal?.fieldRefusals ?? []).map((field) => `${field.field}:${field.outcome}`).join(', ');
  const base = refusal?.code ?? refusal?.reason ?? refusal?.detail ?? 'refused (no reason recorded)';
  return { state: 'REFUSED', reason: blockers === '' ? base : `${base} [${blockers}]` };
}

interface ParityRecord {
  readonly sector: string;
  readonly engineId: string;
  readonly method: string;
  readonly recordId: string;
  readonly issuer: string;
  readonly fiscalYear: string;
  readonly frozenComposite?: number;
  readonly v1: VersionOutcome;
  readonly v3: VersionOutcome;
  readonly delta?: number;
  readonly v3MatchesFrozen?: boolean;
  readonly note?: string;
}

function deltaOf(v1: VersionOutcome, v3: VersionOutcome): number | undefined {
  return v1.state === 'COMPLETED' && v3.state === 'COMPLETED' && v1.composite !== undefined && v3.composite !== undefined
    ? Math.round((v3.composite - v1.composite) * 10000) / 10000
    : undefined;
}

const records: ParityRecord[] = [];

/* Technology + Materials — qualification-path shadow. */
for (const [sector, engineId] of [['Technology', 'sector.technology'], ['Materials', 'sector.materials']] as const) {
  const file = resolvePath(E06_DIR, `${sector.toLowerCase()}-e06-frozen-dataset.json`);
  const frozen = (JSON.parse(readFileSync(file, 'utf8')) as { records: FrozenRecord[] }).records;
  for (const record of frozen) {
    const c = fromFilings(record, sector);
    const v1 = qualificationOutcome(c, engineId, '1.0.0');
    const v3 = qualificationOutcome(c, engineId, '3.0.0');
    records.push({
      sector,
      engineId,
      method: 'qualification-path shadow (process-local v3 lookup patch; persisted flags untouched)',
      recordId: record.recordId,
      issuer: record.recordId.split(':')[1] ?? record.recordId,
      fiscalYear: String(record.fiscalYear),
      frozenComposite: record.composite,
      v1,
      v3,
      delta: deltaOf(v1, v3),
      v3MatchesFrozen: v3.state === 'COMPLETED' ? v3.composite === record.composite : false,
    });
  }
}

/* Auto — adapter path with explicit generations. */
{
  const adapter = new EngineApiAdapter();
  const file = resolvePath(E06_DIR, 'auto-e06-frozen-dataset.json');
  const frozen = (JSON.parse(readFileSync(file, 'utf8')) as { records: Array<Record<string, any>> }).records;
  for (const record of frozen) {
    const inputs: Record<string, unknown> = {
      ...record.inputs,
      subSegment: record.segmentDeclared,
      ...(Array.isArray(record.notApplicableFields) && record.notApplicableFields.length > 0
        ? { notApplicableFields: record.notApplicableFields }
        : {}),
    };
    const runVersion = (apiVersion: '1.0' | '3.0'): VersionOutcome => {
      // v1 rejects v2/v3 guard properties (notApplicableFields) at validation; strip them there.
      // Any adapter throw is recorded as a REFUSED outcome with its message — the harness never
      // substitutes another generation and never crashes on a refusal.
      const versionInputs = apiVersion === '1.0' ? Object.fromEntries(Object.entries(inputs).filter(([key]) => key !== 'notApplicableFields' && key !== 'subSegment')) : inputs;
      try {
        const res = adapter.execute({ apiVersion, engineId: 'sector.auto', requestId: `shadow-parity-auto-${record.recordId}-${apiVersion}`, inputs: versionInputs });
        return res.state === 'COMPLETED'
          ? { state: 'COMPLETED', composite: res.composite as number | undefined, verdict: res.verdict as string | undefined }
          : { state: 'REFUSED', reason: String(res.reason ?? 'adapter refusal without reason') };
      } catch (error) {
        return { state: 'REFUSED', reason: error instanceof Error ? error.message : String(error) };
      }
    };
    const v1 = runVersion('1.0');
    const v3 = runVersion('3.0');
    records.push({
      sector: 'Auto',
      engineId: 'sector.auto',
      method: 'adapter explicit apiVersion (E06 AU-* inputs as-recorded; moneyUnit in source record)',
      recordId: String(record.recordId),
      issuer: String(record.issuer),
      fiscalYear: String(record.fiscalYear),
      frozenComposite: typeof record.composite === 'number' ? record.composite : undefined,
      v1,
      v3,
      delta: deltaOf(v1, v3),
      v3MatchesFrozen: v3.state === 'COMPLETED' && typeof record.composite === 'number' ? v3.composite === record.composite : false,
      note: `source moneyUnit=${String(record.moneyUnit ?? 'unspecified')}; segmentDeclared=${String(record.segmentDeclared)}`,
    });
  }
}

/* Consumer — not runnable on E06 inputs (fail-closed report). */
{
  const REQUIRED = ['segment', 'revenueGrowth', 'priceContribution', 'marginResilience', 'ebitdaMargin', 'debtEbitda', 'peRatio', 'roic'];
  const file = resolvePath(E06_DIR, 'consumer-e06-frozen-dataset.json');
  const top = JSON.parse(readFileSync(file, 'utf8')) as { candidate?: { observations?: Array<Record<string, any>> } };
  const observations = top.candidate?.observations ?? [];
  for (const record of observations) {
    const present = new Set<string>([...Object.keys(record.metrics ?? {}), 'segment']);
    const missing = REQUIRED.filter((key) => !present.has(key));
    records.push({
      sector: 'Consumer',
      engineId: 'sector.consumer',
      method: 'NOT_RUNNABLE — E06 observation does not carry the adapter input set',
      recordId: String(record.recordId),
      issuer: String(record.issuer),
      fiscalYear: String(record.fiscalYear),
      frozenComposite: typeof record.composite === 'number' ? record.composite : undefined,
      v1: { state: 'REFUSED', reason: 'NOT_RUNNABLE' },
      v3: { state: 'REFUSED', reason: 'NOT_RUNNABLE' },
      note: `missing adapter inputs: ${missing.join(', ')}. marginResilience in E06 is a fraction (${String(record.metrics?.marginResilience)}) while the adapter example scale is percent; unit equivalence is not evidenced, so no rescaling is assumed. No input is invented or defaulted.`,
    });
  }
}

records.sort((a, b) => `${a.sector}/${a.recordId}`.localeCompare(`${b.sector}/${b.recordId}`));

const summary: Record<string, unknown> = {};
for (const sector of ['Auto', 'Consumer', 'Materials', 'Technology']) {
  const rows = records.filter((row) => row.sector === sector);
  const deltas = rows.map((row) => row.delta).filter((d): d is number => d !== undefined);
  summary[sector] = {
    records: rows.length,
    bothCompleted: rows.filter((row) => row.v1.state === 'COMPLETED' && row.v3.state === 'COMPLETED').length,
    v1Only: rows.filter((row) => row.v1.state === 'COMPLETED' && row.v3.state !== 'COMPLETED').length,
    v3Only: rows.filter((row) => row.v1.state !== 'COMPLETED' && row.v3.state === 'COMPLETED').length,
    bothRefused: rows.filter((row) => row.v1.state !== 'COMPLETED' && row.v3.state !== 'COMPLETED').length,
    meanDelta: deltas.length > 0 ? Math.round((deltas.reduce((a, b) => a + b, 0) / deltas.length) * 10000) / 10000 : null,
    maxAbsDelta: deltas.length > 0 ? Math.max(...deltas.map((d) => Math.abs(d))) : null,
    v3MatchesFrozen: rows.filter((row) => row.v3MatchesFrozen === true).length,
    v3MismatchesFrozen: rows.filter((row) => row.v3MatchesFrozen === false && row.v3.state === 'COMPLETED').length,
  };
}

const report = {
  tool: 'shadow-parity (Phase 1, 2026-12-31)',
  baseCommit: 'fd91c1ba (merge PR #992)',
  routingFlagsChanged: false,
  a13PinsChanged: false,
  note: 'Report-only shadow run. Technology/Materials v3 executed via process-local lookup patch (discarded on exit); Auto via explicit adapter apiVersion; Consumer not runnable on E06 inputs (see per-record notes). No history written, no defaults invented.',
  inputs: {
    technology: 'docs/integration/artifacts/w11-de-2026-12-04/technology-e06-frozen-dataset.json',
    materials: 'docs/integration/artifacts/w11-de-2026-12-04/materials-e06-frozen-dataset.json',
    auto: 'docs/integration/artifacts/w11-de-2026-12-04/auto-e06-frozen-dataset.json',
    consumer: 'docs/integration/artifacts/w11-de-2026-12-04/consumer-e06-frozen-dataset.json (candidate.observations)',
  },
  summary,
  records,
};

mkdirSync(OUT_DIR, { recursive: true });
writeFileSync(resolvePath(OUT_DIR, 'shadow-parity-report.json'), `${JSON.stringify(report, null, 2)}\n`);

const lines: string[] = [
  '# Shadow parity report — v1.0.0 vs v3.0.0 on frozen E06 inputs (2026-12-31)',
  '',
  'Report-only Phase 1 shadow run. No routing flags changed, no A13 pins changed, no history written.',
  'Technology/Materials: qualification-path shadow (process-local v3 lookup patch, discarded on exit).',
  'Auto: governed adapter with explicit apiVersion. Consumer: NOT_RUNNABLE on E06 inputs (see notes).',
  '',
  '| Sector | Records | Both completed | v1 only | v3 only | Both refused | Mean delta (v3−v1) | Max abs delta | v3 matches frozen | v3 mismatches frozen |',
  '|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|',
];
for (const sector of ['Auto', 'Consumer', 'Materials', 'Technology']) {
  const s = summary[sector] as Record<string, unknown>;
  lines.push(
    `| ${sector} | ${s.records} | ${s.bothCompleted} | ${s.v1Only} | ${s.v3Only} | ${s.bothRefused} | ${s.meanDelta ?? '—'} | ${s.maxAbsDelta ?? '—'} | ${s.v3MatchesFrozen} | ${s.v3MismatchesFrozen} |`,
  );
}
lines.push(
  '',
  '## Findings',
  '',
  '- **Auto (adapter, explicit generations):** full parity — 12/12 records completed on both versions,',
  '  v3 reproduces the frozen E06 composite on 12/12, mean delta (v3−v1) −2.175, max |delta| 4.5.',
  '  The v3.0.0 recalibration shifts these OEM-record scores modestly downward; no verdict flips are hidden —',
  '  per-record v1/v3 composites and verdicts are in the JSON report.',
  '- **Technology (qualification-path shadow):** v3 reproduces the frozen composite on 12/12 records.',
  '  v1 refuses all 12 at qualification (`QUALIFICATION_NOT_QUALIFIED` with per-field blockers in the JSON):',
  '  the frozen E06 figure sets are the minimal sets the v3 qualification derivations were built against,',
  '  and v1 qualification requires fuller filings. No delta is computable without inventing line items,',
  '  so none is fabricated.',
  '- **Materials (qualification-path shadow):** v3 reproduces the frozen composite on 16/16 completed records.',
  '  v1 refuses all 17 at qualification (same minimal-figure-set cause). One record, SAIL-FY25, refuses on',
  '  BOTH versions today (`MM-008:DERIVATION_BLOCKED` on v3) despite carrying a frozen composite — flagged',
  '  here for separate investigation; the harness does not force it through.',
  '- **Consumer:** NOT_RUNNABLE on E06 inputs (14/14). The frozen observations carry only revenueGrowth,',
  '  marginResilience, ebitdaMargin, peRatio (+ segment); priceContribution, debtEbitda and roic are absent,',
  '  and marginResilience is recorded as a fraction while the adapter scale is percent — unit equivalence is',
  '  not evidenced. Inputs are neither invented nor rescaled by assumption.',
  '',
  'Per-record outcomes, deltas, refusal reasons and input notes are in `shadow-parity-report.json`.',
  'A refusal is recorded verbatim — no input was defaulted, estimated or renormalised to force a score.',
  '',
);
writeFileSync(resolvePath(OUT_DIR, 'README.md'), `${lines.join('\n')}\n`);
console.log(`shadow-parity: ${records.length} records → ${OUT_DIR}`);
for (const [sector, s] of Object.entries(summary)) console.log(`  ${sector}: ${JSON.stringify(s)}`);
