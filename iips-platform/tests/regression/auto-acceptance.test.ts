/**
 * IES-017 WP-3 — Automobile Engine acceptance (the sector suite for the certified v1.0.0 generation).
 *
 * Reproduces the 4 frozen expected outputs, runs the 5 frozen validation scenarios, and exercises
 * bands/calibration/overrides/evidence/ontology/replay deterministically. For the five reconciliation rows
 * this suite closes (AU-003, AU-004, AU-005, AU-006, AU-008) it also asserts the governed chain
 * filed input -> resolved value -> frozen band, including the refusals.
 *
 * Scope: the frozen v1.0.0 assets are read, never written. Nothing here is evidence about v2.0.0 or v3.0.0,
 * about AU-002 or AU-007 (both blocked on v1.0.0), or about any real issuer: every dataset below is a test
 * construction. AU-001 is exercised as an engine input only; its restriction still needs a real issuer.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { AutoEngine, AUTO_ENGINE_ID, AUTO_ONTOLOGY_METADATA } from '../../src/sector-engines/auto/AutoEngine';
import { loadAutoCalibration } from '../../src/sector-engines/auto/calibration/AutoCalibration';
import { AutoScoreEngine } from '../../src/sector-engines/auto/scoring/AutoScoreEngine';
import { Container } from '../../src/di/Container';
import { createClock } from '../../src/infrastructure/Clock';
import { createIdProvider } from '../../src/infrastructure/IdProvider';
import { PluginLoader } from '../../src/plugin-loader/PluginLoader';
import { SnapshotService } from '../../src/snapshot/SnapshotService';
import { SnapshotStore } from '../../src/snapshot/SnapshotStore';
import { ReplayService } from '../../src/replay/ReplayService';
import { RuntimeCoordinator } from '../../src/runtime/RuntimeCoordinator';
import { EvidencePipeline } from '../../src/framework/evidence/EvidencePipeline';
import { V5_DATASET_SCHEMA } from '../../src/investment/contracts/lineItems';
import { allFieldMappings } from '../../src/investment/qualification/mapping';
import { qualifyIssuerToEngines } from '../../src/investment/qualification/qualify';
import {
  AS_OF,
  FILING_PRIOR,
  FY25,
  FY26,
  dataset,
  fieldOf,
  filed,
  issuer,
  metricRecord,
  nil,
  period,
  tradingPeriodValues,
} from '../investment/w10Fixtures';

const ASSET_DIR = path.resolve(__dirname, '../../src/sector-engines/auto/');
const readAsset = (name: string): any => JSON.parse(fs.readFileSync(path.join(ASSET_DIR, name), 'utf8'));
const golden = readAsset('automobile-golden-reference-1.0.0.json');
const expected = readAsset('automobile-expected-outputs-1.0.0.json');
const fixtures = readAsset('automobile-validation-fixtures-1.0.0.json');

const calibration = loadAutoCalibration();
const scorer = new AutoScoreEngine(calibration);
const PILLARS = ['quality', 'growth', 'risk', 'profitability', 'capitalEfficiency', 'valuation'] as const;
const weights = calibration.weights as unknown as Record<(typeof PILLARS)[number], number>;

function harness() {
  const clock = createClock('fixed');
  const id = createIdProvider('deterministic');
  const evidence = new EvidencePipeline(clock);
  const container = new Container({ clock, idProvider: id, evidenceService: evidence });
  const plugins = new PluginLoader(container);
  const store = new SnapshotStore();
  const runtime = new RuntimeCoordinator(container, plugins, new SnapshotService(clock, id), store, new ReplayService(store));
  container.register('runtimeCoordinator', runtime);
  plugins.load(new AutoEngine());
  plugins.initialize(AUTO_ENGINE_ID);
  return runtime;
}

function execute(inputs: Record<string, unknown>) {
  return harness().execute(AUTO_ENGINE_ID, { requestId: 'au-acc', inputs: inputs as never });
}

/** Run one input and return the governed result metadata, failing loudly if the engine did not complete. */
function run(inputs: Record<string, unknown>): any {
  const { result } = execute(inputs);
  assert.equal(result.state, 'COMPLETED');
  return result.metadata;
}

const provider = (id: string): Record<string, unknown> => {
  const found = golden.providers.find((p: { id: string }) => p.id === id);
  assert.ok(found, `no golden provider ${id}`);
  return found;
};

const close = (actual: number, wanted: number, label: string): void => {
  assert.ok(Math.abs(actual - wanted) < 1e-9, `${label}: ${actual} !== ${wanted}`);
};

/** Frozen ladders are lower-inclusive / upper-exclusive: each pair sits on, or just under, a threshold. */
const assertLadder = (metricId: string, ladder: readonly (readonly [number, number])[]): void => {
  for (const [value, score] of ladder) assert.equal(scorer.band(metricId, value), score, `${metricId} = ${value}`);
};

/** One input whose six pillars all differ, so a change of pillar weights cannot go unnoticed. */
const SPREAD = {
  'AU-001': 60_000, 'AU-002': 20, 'AU-003': 1, 'AU-004': 30, 'AU-005': 25, 'AU-006': 1, 'AU-007': 1, 'AU-008': 1.7,
} as const;

test('IES017-WP3-ACC1: all 4 frozen expected outputs reproduced exactly (golden regression)', () => {
  assert.equal(golden.providers.length, 4);
  assert.deepEqual(
    golden.providers.map((p: { id: string }) => p.id),
    expected.expected.map((e: { providerId: string }) => e.providerId),
  );
  for (const p of golden.providers) {
    const got = run(p);
    const exp = expected.expected.find((e: { providerId: string }) => e.providerId === p.id);
    assert.equal(got.composite, exp.composite, `${p.id} composite`);
    assert.equal(got.verdict, exp.verdict, `${p.id} verdict`);
    assert.equal(got.calibrationVersion, exp.calibrationVersion, `${p.id} calibration version`);
    assert.deepEqual(got.overridesApplied, exp.overrides, `${p.id} overrides`);
    assert.deepEqual(Object.keys(got.pillars).sort(), Object.keys(exp.pillars).sort(), `${p.id} pillar set`);
    for (const [name, value] of Object.entries(exp.pillars)) {
      // The frozen file publishes pillars to 2 dp; only the composite is rounded by the engine.
      assert.equal(Number(got.pillars[name].toFixed(2)), value, `${p.id} ${name}`);
    }
  }
});

test('IES017-WP3-ACC2: every frozen validation scenario AUC-01..AUC-05 holds', () => {
  const replayScenario = (s: any): void => {
    const got = run(provider(s.provider));
    assert.equal(got.verdict, s.expectedVerdict, `${s.id} verdict`);
    assert.equal(got.composite, s.composite, `${s.id} composite`);
    if (s.override !== undefined) assert.ok(got.overridesApplied.includes(s.override), `${s.id} override`);
  };
  const checks: Record<string, (s: any) => void> = {
    'AUC-01': replayScenario,
    'AUC-02': replayScenario,
    'AUC-03': replayScenario,
    'AUC-04': replayScenario,
    'AUC-05': () => {
      // Two inputs where the summation order changes the published composite, so Option-A is observable.
      const cases = [
        [{ 'AU-001': 1, 'AU-002': 1, 'AU-003': 1, 'AU-004': 12, 'AU-005': 1, 'AU-006': 1, 'AU-007': 1, 'AU-008': 1.7 }, 48.4, 48.3],
        [SPREAD, 61.8, 61.9],
      ] as const;
      for (const [input, leftToRight, rightToLeft] of cases) {
        const got = run({ ...input });
        const sum = (names: readonly (typeof PILLARS)[number][]): number => {
          let total = 0;
          for (const name of names) total += got.pillars[name] * weights[name];
          return total;
        };
        assert.notEqual(sum(PILLARS), sum([...PILLARS].reverse()));
        assert.equal(got.composite, leftToRight);
        assert.equal(Math.round(sum([...PILLARS].reverse()) * 10) / 10, rightToLeft);
      }
    },
  };
  // A scenario added to the frozen fixtures without a check here must fail, not pass silently.
  assert.deepEqual(fixtures.scenarios.map((s: { id: string }) => s.id), Object.keys(checks));
  for (const scenario of fixtures.scenarios) checks[scenario.id]!(scenario);
});

test('IES017-WP3-ACC3: calibration is the frozen v1.0.0 profile and its weights sum to one', () => {
  assert.equal(calibration.version, '1.0.0');
  assert.equal(calibration.profileId, 'automobile-calibration-1.0.0');
  assert.equal(new AutoEngine().identity.engineVersion, '1.0.0');
  close(Object.values(weights).reduce((a, b) => a + b, 0), 1, 'weights');
  // The engine reads the top-level weights; a declared segment does not move the score.
  assert.equal(new Set(PILLARS.map((name) => run({ ...SPREAD }).pillars[name])).size, PILLARS.length);
  for (const segment of ['oem', 'supplier']) assert.equal(run({ ...SPREAD, segment }).composite, 61.8);
  // 58.05 is exactly half-way: it goes to the even digit, not up.
  const half = { 'AU-001': 120_000, 'AU-002': 8, 'AU-003': 12, 'AU-004': 12, 'AU-005': 1, 'AU-006': 1, 'AU-007': 1, 'AU-008': 1.7 };
  assert.equal(run(half).composite, 58);
});

test('IES017-WP3-ACC4: AU-003 revenue growth ladder is half of Growth', () => {
  assertLadder('AU-003', [[-5, 40], [9.99, 40], [10, 60], [17.99, 60], [18, 71.6], [24.99, 71.6], [25, 90]]);
  for (const value of [5, 12, 20, 30]) {
    const got = run({ ...provider('AU-001'), 'AU-003': value });
    close(got.pillars.growth, 71.6 * 0.5 + scorer.band('AU-003', value) * 0.5, `growth at AU-003=${value}`);
  }
});

test('IES017-WP3-ACC5: AU-004 EBITDA margin ladder is 0.6 of Profitability', () => {
  assertLadder('AU-004', [[9.99, 40], [10, 60], [14.99, 60], [15, 71.6], [21.99, 71.6], [22, 90]]);
  for (const value of [5, 12, 18, 30]) {
    const got = run({ ...provider('AU-001'), 'AU-004': value });
    close(got.pillars.profitability, scorer.band('AU-004', value) * 0.6 + 71.6 * 0.4, `profitability at AU-004=${value}`);
  }
});

test('IES017-WP3-ACC6: AU-005 market share ladder is half of Quality', () => {
  assertLadder('AU-005', [[19.99, 40], [20, 60], [34.99, 60], [35, 71.6], [54.99, 71.6], [55, 90]]);
  for (const value of [5, 25, 45, 70]) {
    const got = run({ ...provider('AU-001'), 'AU-005': value });
    close(got.pillars.quality, 71.6 * 0.5 + scorer.band('AU-005', value) * 0.5, `quality at AU-005=${value}`);
  }
});

test('IES017-WP3-ACC7: AU-006 R&D intensity ladder is all of Capital Efficiency and 0.4 of Risk', () => {
  assertLadder('AU-006', [[0, 40], [4.99, 40], [5, 60], [7.99, 60], [8, 71.6], [11.99, 71.6], [12, 90]]);
  for (const value of [2, 6, 9, 15]) {
    const got = run({ ...provider('AU-001'), 'AU-006': value });
    assert.equal(got.pillars.capitalEfficiency, scorer.band('AU-006', value));
    close(got.pillars.risk, 71.6 * 0.6 + scorer.band('AU-006', value) * 0.4, `risk at AU-006=${value}`);
  }
});

test('IES017-WP3-ACC8: AU-008 Debt/EBITDA ladder is inverted and trips the leverage alert above 3.5', () => {
  assertLadder('AU-008', [[0, 90], [1.49, 90], [1.5, 75], [1.99, 75], [2, 71.6], [3.99, 71.6], [4, 40]]);
  const base = provider('AU-001');
  for (const value of [1, 1.7, 3, 5]) {
    const got = run({ ...base, 'AU-008': value });
    close(got.pillars.risk, scorer.band('AU-008', value) * 0.6 + 71.6 * 0.4, `risk at AU-008=${value}`);
    close(got.pillars.valuation, scorer.band('AU-008', value) * 0.5 + 71.6 * 0.5, `valuation at AU-008=${value}`);
  }
  const atAlert = run({ ...base, 'AU-008': 3.5 });
  assert.deepEqual(atAlert.overridesApplied, []);
  assert.equal(atAlert.verdict, 'Buy');
  const above = run({ ...base, 'AU-008': 3.51 });
  assert.equal(above.composite, atAlert.composite);
  assert.deepEqual(above.overridesApplied, ['leverage-alert']);
  assert.equal(above.verdict, 'Watch');
});

test('IES017-WP3-ACC9: override precedence applied deterministically', () => {
  const strong = { 'AU-001': 200_000, 'AU-002': 20, 'AU-003': 30, 'AU-004': 30, 'AU-005': 60, 'AU-006': 15, 'AU-007': 30, 'AU-008': 1 };
  const cases: readonly (readonly [Record<string, boolean>, string, readonly string[]])[] = [
    [{}, 'Strong Buy', []],
    [{ governance: true }, 'Avoid', ['governance']],
    [{ recall: true }, 'Avoid', ['recall']],
    [{ supplyShock: true }, 'Watch', ['supply-shock']],
    // A later, weaker cap never lifts an earlier, stronger one.
    [{ governance: true, recall: true, supplyShock: true }, 'Avoid', ['governance', 'recall', 'supply-shock']],
  ];
  for (const [flags, verdict, overrides] of cases) {
    const got = run({ ...strong, ...flags });
    assert.equal(got.verdict, verdict, JSON.stringify(flags));
    assert.deepEqual(got.overridesApplied, overrides, JSON.stringify(flags));
    assert.equal(got.composite, 90, 'an override changes the verdict, never the composite');
  }
});

test('IES017-WP3-ACC10: ontology, evidence and replay are deterministic', () => {
  assert.deepEqual(
    Object.values(AUTO_ONTOLOGY_METADATA),
    ['Conviction', 'Confidence', 'Quality', 'Growth', 'Risk', 'Profitability', 'Capital Efficiency', 'Valuation'],
  );
  const a = execute(provider('AU-001'));
  const b = execute(provider('AU-001'));
  assert.ok(a.result.evidenceRef);
  assert.ok(a.result.snapshotRef);
  assert.equal(a.result.evidenceRef, b.result.evidenceRef);
  assert.equal(JSON.stringify(a.result.metadata), JSON.stringify(b.result.metadata));

  const runtime = harness();
  const exec = runtime.execute(AUTO_ENGINE_ID, { requestId: 'au-replay', inputs: provider('AU-001') as never });
  const replayed = runtime.replay(exec.result.snapshotRef!)!;
  assert.equal(replayed.reproduced, true);
  assert.equal(replayed.byteIdentical, true);
});

/* ------------------------------------------------------------------ */
/* The governed path for AU-003, AU-004, AU-005, AU-006 and AU-008     */
/* ------------------------------------------------------------------ */

const ISSUER_ID = 'IN:EQISIN:IN0000000303';
const CLOSED_ROWS = ['AU-003', 'AU-004', 'AU-005', 'AU-006', 'AU-008'] as const;

interface Filed {
  revenue?: number;
  priorRevenue?: number | null;
  ebitda?: number;
  share?: number | null;
  shareScope?: 'STANDALONE';
  capitalisedRd?: 'omitted' | 'nil';
  debt?: null;
}

/** A filed FY26 issuer: growth 25 %, margin 16 %, share 40 %, R&D 60 + 30 on revenue 1,000, gross debt / EBITDA 2.5x. */
function resolve(options: Filed = {}) {
  const trading = (fiscal: typeof FY26, revenue: number) =>
    tradingPeriodValues({
      fiscal,
      revenue,
      ebitda: options.ebitda ?? 160,
      netProfit: 60,
      capex: 40,
      grossDebt: options.debt === null ? null : { shortTerm: 100, currentMaturities: 50, longTerm: 250, leases: 0 },
    });
  const current = trading(FY26, options.revenue ?? 1_000);
  const capitalised =
    options.capitalisedRd === 'omitted'
      ? {}
      : {
          RD_DEVELOPMENT_CAPITALISED:
            options.capitalisedRd === 'nil'
              ? { ...nil(FY26.periodEnd, 'No development cost was capitalised'), nilBinding: { section: 'CF', class: 'CASH_FLOW', scope: 'CONSOLIDATED_GROUP' } as const }
              : filed(30, FY26.periodEnd),
        };
  const content = dataset({
    datasetSchema: V5_DATASET_SCHEMA,
    issuers: [issuer({ issuerId: ISSUER_ID, legalName: 'Test Auto Co', sector: 'Auto', subSegment: 'oem' })],
    periods: [
      period({
        issuerId: ISSUER_ID,
        fiscal: FY26,
        values: { ...current.values, RD_EXPENSE_RECOGNISED: filed(60, FY26.periodEnd), ...capitalised },
        derived: current.derived,
      }),
      ...(options.priorRevenue === null
        ? []
        : [period({ issuerId: ISSUER_ID, fiscal: FY25, ref: FILING_PRIOR, ...trading(FY25, options.priorRevenue ?? 800) })]),
    ],
    operatingMetrics:
      options.share === null
        ? []
        : [
            metricRecord({
              issuerId: ISSUER_ID,
              metricId: 'AU_MARKET_SHARE',
              value: options.share ?? 40,
              periodEnd: FY26.periodEnd,
              ...(options.shareScope === undefined ? {} : { scope: options.shareScope }),
            }),
          ],
  });
  const report = qualifyIssuerToEngines({ content, issuerId: ISSUER_ID, asOf: AS_OF, engineIds: [AUTO_ENGINE_ID] });
  return (field: (typeof CLOSED_ROWS)[number]) => fieldOf(report, AUTO_ENGINE_ID, field);
}

test('IES017-WP3-ACC11: each row has one reproducible source, and its value lands on the frozen band', () => {
  const sources = Object.fromEntries(
    allFieldMappings()
      .filter((m) => m.engineId === AUTO_ENGINE_ID && (CLOSED_ROWS as readonly string[]).includes(m.field))
      .map((m) => [m.field, { status: m.status, source: m.source }]),
  );
  assert.deepEqual(sources, {
    'AU-003': { status: 'DERIVED', source: { kind: 'DERIVATION', derivationId: 'REVENUE_GROWTH_YOY_PCT' } },
    'AU-004': { status: 'DERIVED', source: { kind: 'DERIVATION', derivationId: 'EBITDA_MARGIN_PCT' } },
    'AU-005': { status: 'MAPPED', source: { kind: 'OPERATING_METRIC', metricId: 'AU_MARKET_SHARE' } },
    'AU-006': { status: 'DERIVED', source: { kind: 'DERIVATION', derivationId: 'RD_INTENSITY_PCT' } },
    'AU-008': { status: 'DERIVED', source: { kind: 'DERIVATION', derivationId: 'GROSS_DEBT_TO_EBITDA_X' } },
  });

  const row = resolve();
  const wanted = {
    'AU-003': { value: 25, unit: 'PERCENT', band: 90 },
    'AU-004': { value: 16, unit: 'PERCENT', band: 71.6 },
    'AU-005': { value: 40, unit: 'PERCENT', band: 71.6 },
    'AU-006': { value: 9, unit: 'PERCENT', band: 71.6 },
    'AU-008': { value: 2.5, unit: 'TIMES', band: 71.6 },
  } as const;
  for (const field of CLOSED_ROWS) {
    const got = row(field);
    assert.equal(got.outcome, 'RESOLVED', `${field}: ${got.note}`);
    assert.equal(got.value, wanted[field].value, field);
    assert.equal(got.unit, wanted[field].unit, field);
    assert.deepEqual(got.codes, [], field);
    assert.equal(scorer.band(field, got.value as number), wanted[field].band, field);
  }

  // PA 056: capitalised development counts, and a bound nil is a real zero.
  assert.equal(resolve({ capitalisedRd: 'nil' })('AU-006').value, 6);
});

test('IES017-WP3-ACC12: a row that cannot be established refuses with a named code and no value', () => {
  const refusals = [
    { field: 'AU-003', options: { priorRevenue: 0 }, outcome: 'DERIVATION_BLOCKED', code: 'FIELD_ZERO_DENOMINATOR' },
    { field: 'AU-003', options: { priorRevenue: null }, outcome: 'DERIVATION_BLOCKED', code: 'FIELD_DERIVATION_INPUT_MISSING' },
    { field: 'AU-004', options: { revenue: 0 }, outcome: 'DERIVATION_BLOCKED', code: 'FIELD_ZERO_DENOMINATOR' },
    { field: 'AU-005', options: { share: null }, outcome: 'MISSING', code: 'FIELD_METRIC_ABSENT' },
    { field: 'AU-005', options: { shareScope: 'STANDALONE' }, outcome: 'SCOPE_MISMATCH', code: 'FIELD_SCOPE_MISMATCH' },
    { field: 'AU-006', options: { capitalisedRd: 'omitted' }, outcome: 'DERIVATION_BLOCKED', code: 'FIELD_DERIVATION_INPUT_MISSING' },
    { field: 'AU-006', options: { revenue: 0 }, outcome: 'DERIVATION_BLOCKED', code: 'FIELD_ZERO_DENOMINATOR' },
    { field: 'AU-008', options: { ebitda: -50 }, outcome: 'DERIVATION_BLOCKED', code: 'FIELD_NEGATIVE_BASE' },
    { field: 'AU-008', options: { debt: null }, outcome: 'DERIVATION_BLOCKED', code: 'FIELD_DERIVATION_INPUT_MISSING' },
  ] as const;
  for (const refusal of refusals) {
    const got = resolve(refusal.options)(refusal.field);
    const label = `${refusal.field} ${JSON.stringify(refusal.options)}`;
    assert.deepEqual([got.outcome, got.codes, got.value], [refusal.outcome, [refusal.code], null], label);
  }
});
