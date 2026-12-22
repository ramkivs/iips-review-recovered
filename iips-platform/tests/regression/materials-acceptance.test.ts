/**
 * IES-020 WP-3 — Materials & Metals Engine acceptance (the sector suite for the certified v1.0.0 generation).
 *
 * Reproduces the 4 frozen expected outputs (materials-metals-expected-outputs-1.0.0.json) from the golden
 * dataset, runs all 10 frozen validation scenarios (materials-metals-validation-fixtures-1.0.0.json), and
 * exercises bands/calibration/overrides/evidence/ontology/replay deterministically. For the four
 * reconciliation rows this suite closes (MM-003, MM-005, MM-006, subsegment) it also asserts the governed
 * chain filed input -> resolved value -> frozen band, including the refusals.
 *
 * Scope: the frozen v1.0.0 assets are read, never written. Nothing here is evidence about v2.0.0 or v3.0.0,
 * about MM-002 or MM-007 (both blocked), or about any real issuer: every dataset below is a test construction.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as fs from 'node:fs';
import * as path from 'node:path';
import {
  MaterialsEngine,
  MATERIALS_ENGINE_ID,
  MATERIALS_ONTOLOGY_METADATA,
} from '../../src/sector-engines/materials/MaterialsEngine';
import { loadMaterialsCalibration } from '../../src/sector-engines/materials/calibration/MaterialsCalibration';
import { MaterialsScoreEngine } from '../../src/sector-engines/materials/scoring/MaterialsScoreEngine';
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
  FY26,
  dataset,
  fieldOf,
  issuer,
  metricRecord,
  period,
  tradingPeriodValues,
} from '../investment/w10Fixtures';

const ASSET_DIR = path.resolve(__dirname, '../../src/sector-engines/materials/');
const readAsset = (name: string): any => JSON.parse(fs.readFileSync(path.join(ASSET_DIR, name), 'utf8'));
const golden = readAsset('materials-metals-golden-reference-1.0.0.json');
const expected = readAsset('materials-metals-expected-outputs-1.0.0.json');
const fixtures = readAsset('materials-metals-validation-fixtures-1.0.0.json');

const calibration = loadMaterialsCalibration();
const scorer = new MaterialsScoreEngine(calibration);

function makeRuntime() {
  const clock = createClock('fixed');
  const id = createIdProvider('deterministic');
  const evidence = new EvidencePipeline(clock);
  const container = new Container({ clock, idProvider: id, evidenceService: evidence });
  const plugins = new PluginLoader(container);
  const snap = new SnapshotService(clock, id);
  const store = new SnapshotStore();
  const replay = new ReplayService(store);
  const runtime = new RuntimeCoordinator(container, plugins, snap, store, replay);
  container.register('runtimeCoordinator', runtime);
  return { plugins, runtime, store, replay };
}

function harness() {
  const h = makeRuntime();
  h.plugins.load(new MaterialsEngine());
  h.plugins.initialize(MATERIALS_ENGINE_ID);
  return h;
}

function execute(inputs: Record<string, unknown>) {
  return harness().runtime.execute(MATERIALS_ENGINE_ID, { requestId: 'mm-acc', inputs: inputs as never });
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

/** Frozen ladders are lower-inclusive / upper-exclusive (G4): each pair sits on, or just under, a threshold. */
const assertLadder = (metricId: string, ladder: readonly (readonly [number, number])[]): void => {
  for (const [value, score] of ladder) {
    assert.equal(scorer.band(metricId, value), score, `${metricId} = ${value}`);
  }
};

/** One input whose six pillars all differ, so a change of segment weights cannot go unnoticed. */
const SPREAD = {
  'MM-001': 80,
  'MM-002': 500,
  'MM-003': 9,
  'MM-004': 55,
  'MM-005': 8.5,
  'MM-006': 30,
  'MM-007': 2,
  'MM-008': 27,
  archetype: 'integrated',
} as const;

test('IES020-WP3-ACC1: all 4 frozen expected outputs reproduced exactly (golden regression)', () => {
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
      // The frozen file publishes pillars to 2 dp; only the composite is rounded by the engine (G4).
      assert.equal(Number(got.pillars[name].toFixed(2)), value, `${p.id} ${name}`);
    }
  }
});

test('IES020-WP3-ACC2: every frozen validation scenario MMC-01..MMC-10 holds', () => {
  const replayScenario = (s: any): void => {
    const got = run(provider(s.provider));
    assert.equal(got.verdict, s.expectedVerdict, `${s.id} verdict`);
    assert.equal(got.composite, s.composite, `${s.id} composite`);
    if (s.override !== undefined) assert.ok(got.overridesApplied.includes(s.override), `${s.id} override`);
  };
  const checks: Record<string, (s: any) => void> = {
    'MMC-01': replayScenario,
    'MMC-02': replayScenario,
    'MMC-03': replayScenario,
    'MMC-04': replayScenario,
    'MMC-05': () => {
      assert.deepEqual(Object.keys(calibration.segments), ['steel', 'cement', 'aluminium', 'diversified']);
      for (const [name, segment] of Object.entries(calibration.segments)) {
        close(Object.values(segment.weights).reduce((a, b) => a + b, 0), 1, `${name} weights`);
      }
    },
    'MMC-06': () => {
      assert.equal(calibration.archetypeRisk.integrated, 1.0);
      assert.equal(calibration.archetypeRisk.producer, 1.1);
      // The multiplier is applied to the Risk pillar's weight: the pillar score itself does not move.
      const integrated = run({ ...SPREAD, subsegment: 'steel' });
      const producer = run({ ...SPREAD, subsegment: 'steel', archetype: 'producer' });
      assert.equal(producer.pillars.risk, integrated.pillars.risk);
      assert.equal(integrated.composite, 66);
      assert.equal(producer.composite, 67.1);
    },
    'MMC-07': () => {
      const sweep = [0, 1, 2, 3, 5, 8, 9, 10, 11, 14, 15, 20, 25, 30, 35, 40, 50, 60, 75, 100, 1000, 2500, 4000, 9000];
      const direction: Record<string, 1 | -1> = {
        'MM-001': 1, 'MM-002': 1, 'MM-003': 1, 'MM-004': 1, 'MM-005': -1, 'MM-006': 1, 'MM-007': 1, 'MM-008': -1,
      };
      for (const [metricId, sign] of Object.entries(direction)) {
        const scores = sweep.map((v) => scorer.band(metricId, v));
        for (let i = 1; i < scores.length; i++) {
          assert.ok((scores[i] - scores[i - 1]) * sign >= 0, `${metricId} changes direction at ${sweep[i]}`);
        }
        assert.ok(new Set(scores).size > 1, `${metricId} ladder never moves`);
      }
    },
    'MMC-08': () => {
      // cement weights put SPREAD exactly on a half: 66.25 goes to the even digit, not up.
      const got = run({ ...SPREAD, subsegment: 'cement' });
      const weights = calibration.segments.cement!.weights as unknown as Record<string, number>;
      const raw = ['quality', 'growth', 'risk', 'profitability', 'capitalEfficiency', 'valuation'].reduce(
        (sum, name) => sum + got.pillars[name] * weights[name]!,
        0,
      );
      assert.equal(raw, 66.25);
      assert.equal(got.composite, 66.2);
    },
    'MMC-09': () => {
      assert.equal(calibration.version, '1.0.0');
      assert.equal(calibration.profileId, 'materials-metals-calibration-1.0.0');
      assert.equal(new MaterialsEngine().identity.engineVersion, '1.0.0');
    },
    'MMC-10': () => {
      const dimensions = Object.values(MATERIALS_ONTOLOGY_METADATA);
      assert.equal(calibration.ontologyDimensions, 8);
      assert.equal(new Set(dimensions).size, 8);
      for (const d of ['Conviction', 'Confidence', 'Quality', 'Growth', 'Risk', 'Profitability', 'Capital Efficiency', 'Valuation']) {
        assert.ok((dimensions as readonly string[]).includes(d), `missing ${d}`);
      }
    },
  };
  // A scenario added to the frozen fixtures without a check here must fail, not pass silently.
  assert.deepEqual(fixtures.scenarios.map((s: { id: string }) => s.id), Object.keys(checks));
  for (const scenario of fixtures.scenarios) checks[scenario.id]!(scenario);
});

test('IES020-WP3-ACC3: MM-003 EBITDA margin ladder feeds Growth and Profitability', () => {
  assertLadder('MM-003', [[7.99, 40], [8, 60], [10.99, 60], [11, 74.9], [14.99, 74.9], [15, 90]]);
  const base = provider('MM-001');
  for (const value of [5, 9, 12, 20]) {
    const got = run({ ...base, 'MM-003': value });
    const blend = scorer.band('MM-003', value) * 0.5 + 74.9 * 0.5;
    close(got.pillars.growth, blend, `growth at MM-003=${value}`);
    close(got.pillars.profitability, blend, `profitability at MM-003=${value}`);
  }
});

test('IES020-WP3-ACC4: MM-005 Debt/EBITDA ladder is inverted and trips the leverage alert above 9', () => {
  assertLadder('MM-005', [[2.99, 90], [3, 74.9], [7.99, 74.9], [8, 60], [8.99, 60], [9, 40]]);
  const base = provider('MM-001');
  for (const value of [2, 5, 8.5, 9.5]) {
    const got = run({ ...base, 'MM-005': value });
    close(got.pillars.risk, scorer.band('MM-005', value) * 0.7 + 74.9 * 0.3, `risk at MM-005=${value}`);
  }
  const atAlert = run({ ...base, 'MM-005': 9 });
  assert.deepEqual(atAlert.overridesApplied, []);
  assert.equal(atAlert.verdict, 'Buy');
  const above = run({ ...base, 'MM-005': 9.01 });
  assert.equal(above.composite, atAlert.composite);
  assert.deepEqual(above.overridesApplied, ['leverage-alert']);
  assert.equal(above.verdict, 'Watch');
});

test('IES020-WP3-ACC5: MM-006 reserve life ladder is the whole of Capital Efficiency', () => {
  assertLadder('MM-006', [[9.99, 40], [10, 60], [14.99, 60], [15, 74.9], [24.99, 74.9], [25, 90]]);
  const base = provider('MM-001');
  for (const value of [5, 12, 20, 30]) {
    assert.equal(run({ ...base, 'MM-006': value }).pillars.capitalEfficiency, scorer.band('MM-006', value));
  }
});

test('IES020-WP3-ACC6: subsegment selects the segment weights (Calibration Resolution Order)', () => {
  const composites: Record<string, number> = { steel: 66, cement: 66.2, aluminium: 64.2, diversified: 65.6 };
  const pillars = run({ ...SPREAD, subsegment: 'steel' }).pillars;
  for (const [subsegment, composite] of Object.entries(composites)) {
    const got = run({ ...SPREAD, subsegment });
    assert.deepEqual(got.pillars, pillars, `${subsegment}: pillar scores do not depend on the segment`);
    assert.equal(got.composite, composite, `${subsegment} composite`);
  }
  // Frozen v1.0.0 fallback: no subsegment reads the first segment. The governed path never gets this far,
  // because an unresolved subsegment refuses (ACC10).
  assert.equal(run({ ...SPREAD }).composite, composites.steel);
});

test('IES020-WP3-ACC7: override precedence applied deterministically (D10)', () => {
  const strong = provider('MM-002');
  const cases: readonly (readonly [Record<string, boolean>, string, readonly string[]])[] = [
    [{}, 'Strong Buy', []],
    [{ governance: true }, 'Avoid', ['governance']],
    [{ commodityShock: true }, 'Watch', ['commodity-shock']],
    [{ operationalDisruption: true }, 'Watch', ['operational-disruption']],
    // A later, weaker cap never lifts an earlier, stronger one.
    [{ governance: true, commodityShock: true }, 'Avoid', ['governance', 'commodity-shock']],
  ];
  for (const [flags, verdict, overrides] of cases) {
    const got = run({ ...strong, ...flags });
    assert.equal(got.verdict, verdict, JSON.stringify(flags));
    assert.deepEqual(got.overridesApplied, overrides, JSON.stringify(flags));
    assert.equal(got.composite, 90.9, 'an override changes the verdict, never the composite');
  }
});

test('IES020-WP3-ACC8: evidence generated via shared pipeline; execution is replay-deterministic', () => {
  const once = () => execute(provider('MM-001'));
  const a = once();
  const b = once();
  assert.ok(a.result.evidenceRef);
  assert.ok(a.result.snapshotRef);
  assert.equal(a.result.evidenceRef, b.result.evidenceRef);
  assert.equal(JSON.stringify(a.result.metadata), JSON.stringify(b.result.metadata));

  const { runtime } = harness();
  const exec = runtime.execute(MATERIALS_ENGINE_ID, { requestId: 'mm-replay', inputs: provider('MM-001') as never });
  const replayed = runtime.replay(exec.result.snapshotRef!)!;
  assert.equal(replayed.reproduced, true);
  assert.equal(replayed.byteIdentical, true);
});

/* ------------------------------------------------------------------ */
/* The governed path for MM-003, MM-005, MM-006 and subsegment         */
/* ------------------------------------------------------------------ */

const ISSUER_ID = 'IN:EQISIN:IN0000000302';
const CLOSED_ROWS = ['MM-003', 'MM-005', 'MM-006', 'subsegment'] as const;

/** A filed FY26 issuer: margin 12.5 %, gross debt / EBITDA 8.0x, reserve life 18 years, steel. */
function resolve(
  options: { revenue?: number; ebitda?: number; reserveLife?: number | null; subSegment?: string; debt?: null } = {},
) {
  const content = dataset({
    datasetSchema: V5_DATASET_SCHEMA,
    issuers: [
      issuer({
        issuerId: ISSUER_ID,
        legalName: 'Test Materials Co',
        sector: 'Materials',
        subSegment: options.subSegment ?? 'steel',
      }),
    ],
    periods: [
      period({
        issuerId: ISSUER_ID,
        fiscal: FY26,
        ...tradingPeriodValues({
          fiscal: FY26,
          revenue: options.revenue ?? 1_000,
          ebitda: options.ebitda ?? 125,
          netProfit: 50,
          capex: 40,
          grossDebt: options.debt === null ? null : { shortTerm: 200, currentMaturities: 100, longTerm: 700, leases: 0 },
        }),
      }),
    ],
    operatingMetrics:
      options.reserveLife === null
        ? []
        : [
            metricRecord({
              issuerId: ISSUER_ID,
              metricId: 'MM_RESERVE_LIFE',
              value: options.reserveLife ?? 18,
              unit: 'YEARS',
              periodEnd: FY26.periodEnd,
            }),
          ],
  });
  const report = qualifyIssuerToEngines({
    content,
    issuerId: ISSUER_ID,
    asOf: AS_OF,
    engineIds: [MATERIALS_ENGINE_ID],
  });
  return (field: (typeof CLOSED_ROWS)[number]) => fieldOf(report, MATERIALS_ENGINE_ID, field);
}

test('IES020-WP3-ACC9: each row has one reproducible source, and its value lands on the frozen band', () => {
  const sources = Object.fromEntries(
    allFieldMappings()
      .filter((m) => m.engineId === MATERIALS_ENGINE_ID && (CLOSED_ROWS as readonly string[]).includes(m.field))
      .map((m) => [m.field, { status: m.status, source: m.source }]),
  );
  assert.deepEqual(sources, {
    'MM-003': { status: 'DERIVED', source: { kind: 'DERIVATION', derivationId: 'EBITDA_MARGIN_PCT' } },
    'MM-005': { status: 'DERIVED', source: { kind: 'DERIVATION', derivationId: 'GROSS_DEBT_TO_EBITDA_X' } },
    'MM-006': { status: 'MAPPED', source: { kind: 'OPERATING_METRIC', metricId: 'MM_RESERVE_LIFE' } },
    subsegment: {
      status: 'MAPPED',
      source: { kind: 'ISSUER_SUBSECTOR', vocabulary: Object.keys(calibration.segments) },
    },
  });

  const row = resolve();
  const wanted = {
    'MM-003': { value: 12.5, unit: 'PERCENT' },
    'MM-005': { value: 8, unit: 'TIMES' },
    'MM-006': { value: 18, unit: 'YEARS' },
    subsegment: { value: 'steel', unit: 'ENUM' },
  } as const;
  for (const field of CLOSED_ROWS) {
    assert.equal(row(field).outcome, 'RESOLVED', field);
    assert.equal(row(field).value, wanted[field].value, field);
    assert.equal(row(field).unit, wanted[field].unit, field);
    assert.deepEqual(row(field).codes, [], field);
  }
  assert.equal(scorer.band('MM-003', row('MM-003').value as number), 74.9);
  assert.equal(scorer.band('MM-005', row('MM-005').value as number), 60);
  assert.equal(scorer.band('MM-006', row('MM-006').value as number), 74.9);
});

test('IES020-WP3-ACC10: a row that cannot be established refuses with a named code and no value', () => {
  const refusals = [
    { field: 'MM-003', options: { revenue: 0 }, outcome: 'DERIVATION_BLOCKED', code: 'FIELD_ZERO_DENOMINATOR' },
    { field: 'MM-005', options: { ebitda: -50 }, outcome: 'DERIVATION_BLOCKED', code: 'FIELD_NEGATIVE_BASE' },
    { field: 'MM-005', options: { debt: null }, outcome: 'DERIVATION_BLOCKED', code: 'FIELD_DERIVATION_INPUT_MISSING' },
    { field: 'MM-006', options: { reserveLife: null }, outcome: 'MISSING', code: 'FIELD_METRIC_ABSENT' },
    { field: 'subsegment', options: { subSegment: 'copper' }, outcome: 'SELECTOR_UNRESOLVED', code: 'FIELD_SELECTOR_UNRESOLVED' },
    { field: 'subsegment', options: { subSegment: '' }, outcome: 'SELECTOR_UNRESOLVED', code: 'FIELD_SELECTOR_UNRESOLVED' },
  ] as const;
  for (const refusal of refusals) {
    const got = resolve(refusal.options)(refusal.field);
    const label = `${refusal.field} ${JSON.stringify(refusal.options)}`;
    assert.equal(got.outcome, refusal.outcome, label);
    assert.deepEqual(got.codes, [refusal.code], label);
    assert.equal(got.value, null, label);
  }
});
