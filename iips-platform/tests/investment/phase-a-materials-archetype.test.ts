/**
 * `G-2c` — Materials archetype resolver branch (`PA-PH-A-20`).
 *
 * The grant is deliberately narrow: it makes `sector.materials::archetype` resolvable on the governed path and
 * nothing else. This suite therefore proves the resolution contract only — never a score, a band, an engine edit
 * or an engine qualification. The frozen v2.0.0 scorer keeps its `?? integrated` fallback byte-for-byte; the
 * fallback simply stays unreachable, because the row must resolve before execution is attempted.
 */
import assert from 'node:assert/strict';
import test from 'node:test';

import { V5_DATASET_SCHEMA, V6_DATASET_SCHEMA } from '../../src/investment/contracts/lineItems';
import type { DatasetSchema } from '../../src/investment/contracts/lineItems';
import { allFieldMappings } from '../../src/investment/qualification/mapping';
import { qualifyIssuerToEngines } from '../../src/investment/qualification/qualify';
import { AS_OF, FY26, fieldOf, issuer, period } from './w10Fixtures';

const MATERIALS_ID = 'IN:EQISIN:IN0000000301';
const V4 = 'IIPS_INVESTMENT_FUNDAMENTALS_V4' as DatasetSchema;

function materialsContent(options: {
  readonly datasetSchema?: DatasetSchema;
  readonly archetype?: string | null;
  readonly revenueMixPct?: Readonly<Record<string, number>>;
  readonly subSegment?: string;
}) {
  const base = issuer({
    issuerId: MATERIALS_ID,
    legalName: 'Test Materials Co',
    sector: 'Materials',
    subSegment: options.subSegment ?? 'steel',
  });
  const withArchetype =
    options.archetype === undefined
      ? base
      : { ...base, archetype: options.archetype as string | null };
  const withMix =
    options.revenueMixPct === undefined
      ? withArchetype
      : { ...withArchetype, revenueMixPct: options.revenueMixPct };
  return {
    datasetSchema: options.datasetSchema ?? V5_DATASET_SCHEMA,
    issuers: [withMix],
    securities: [],
    listings: [],
    periods: [period({ issuerId: MATERIALS_ID, fiscal: FY26, values: {} })],
    prices: [],
    corporateActions: [],
    operatingMetrics: [],
    issues: [],
  };
}

function archetypeField(options: Parameters<typeof materialsContent>[0]) {
  const report = qualifyIssuerToEngines({
    content: materialsContent(options),
    issuerId: MATERIALS_ID,
    asOf: AS_OF,
    engineIds: ['sector.materials'],
  });
  return { report, field: fieldOf(report, 'sector.materials', 'archetype') };
}

test('G-2c: a declared producer resolves to the closed enum the frozen scorer keys on', () => {
  const { report, field } = archetypeField({ archetype: 'producer' });
  assert.equal(field.outcome, 'RESOLVED');
  assert.equal(field.value, 'producer');
  assert.equal(field.unit, 'ENUM');
  assert.deepEqual(field.codes, []);
  assert.equal(field.requirement, 'REQUIRED');
  assert.equal(field.status, 'MAPPED');
  // The enum is the archetypeRisk key set of the frozen calibration, not a free string.
  assert.equal(
    ['integrated', 'producer', 'processor', 'hybrid'].includes(String(field.value)),
    true,
    'the resolved value must be one of the four frozen archetypeRisk keys',
  );
  assert.equal(report.engines[0]!.engineId, 'sector.materials');
});

test('G-2c: all four approved archetypes resolve exactly', () => {
  for (const archetype of ['integrated', 'producer', 'processor', 'hybrid'] as const) {
    const { field } = archetypeField({ archetype });
    assert.equal(field.outcome, 'RESOLVED', `${archetype} must resolve`);
    assert.equal(field.value, archetype);
    assert.deepEqual(field.codes, []);
  }
});

test('G-2c: case and separator variants normalise to the closed vocabulary', () => {
  const cases: readonly (readonly [string, string])[] = [
    ['Producer', 'producer'],
    ['PRODUCER', 'producer'],
    ['  processor  ', 'processor'],
    ['Integrated', 'integrated'],
    ['hybrid', 'hybrid'],
  ];
  for (const [raw, expected] of cases) {
    const { field } = archetypeField({ archetype: raw });
    assert.equal(field.outcome, 'RESOLVED', `${raw} must resolve`);
    assert.equal(field.value, expected, `${raw} must normalise to ${expected}`);
  }
});

test('G-2c: an unlisted archetype fails closed with FIELD_SELECTOR_UNRESOLVED', () => {
  for (const raw of ['refiner', 'upstream', 'diversified', '']) {
    const { field } = archetypeField({ archetype: raw });
    if (raw === '') {
      // An empty string carries no classification at all; it is absent, not invalid.
      assert.equal(field.outcome, 'SELECTOR_UNRESOLVED');
      assert.deepEqual(field.codes, ['FIELD_SELECTOR_UNRESOLVED']);
      continue;
    }
    assert.equal(field.outcome, 'SELECTOR_UNRESOLVED', `${raw} must refuse`);
    assert.deepEqual(field.codes, ['FIELD_SELECTOR_UNRESOLVED']);
    assert.equal(field.value, null);
  }
});

test('G-2c: an absent archetype fails closed and is never defaulted to integrated', () => {
  const { report, field } = archetypeField({});
  assert.equal(field.outcome, 'SELECTOR_UNRESOLVED');
  assert.deepEqual(field.codes, ['FIELD_SELECTOR_UNRESOLVED']);
  assert.equal(field.value, null);
  assert.doesNotMatch(String(field.note), /resolved to 'integrated'/, 'absence must never resolve as integrated');
  const engine = report.engines[0]!;
  assert.equal(engine.state, 'NOT_QUALIFIED');
  assert.equal(engine.fields.some((entry) => entry.field === 'archetype' && entry.outcome === 'RESOLVED'), false);
});

test('G-2c: a V4 dataset refuses with FIELD_SOURCE_UNSUPPORTED (declared and absent alike)', () => {
  for (const archetype of ['producer', undefined] as const) {
    const { field } = archetypeField({ datasetSchema: V4, archetype });
    assert.equal(field.outcome, 'UNSUPPORTED', 'V4 cannot represent the attribute');
    assert.deepEqual(field.codes, ['FIELD_SOURCE_UNSUPPORTED']);
  }
});

test('G-2c: V5 and opt-in V6 both accept the archetype', () => {
  for (const datasetSchema of [V5_DATASET_SCHEMA, V6_DATASET_SCHEMA] as const) {
    const { field } = archetypeField({ datasetSchema, archetype: 'processor' });
    assert.equal(field.outcome, 'RESOLVED', `${datasetSchema} must accept the attribute`);
    assert.equal(field.value, 'processor');
  }
});

test('G-2c: revenueMixPct is never substituted for a Materials archetype', () => {
  // Mix present, archetype absent: the mix must NOT be promoted into an archetype.
  const absent = archetypeField({ revenueMixPct: { producer: 70, processor: 30 } });
  assert.equal(absent.field.outcome, 'SELECTOR_UNRESOLVED');
  assert.deepEqual(absent.field.codes, ['FIELD_SELECTOR_UNRESOLVED']);

  // Mix present but disagreeing with the declared archetype: no cross-field rule exists for materials,
  // so the declared archetype stands and no FIELD_CROSS_FIELD_VIOLATION is invented.
  const declared = archetypeField({ archetype: 'hybrid', revenueMixPct: { producer: 70, processor: 30 } });
  assert.equal(declared.field.outcome, 'RESOLVED');
  assert.equal(declared.field.value, 'hybrid');
  assert.deepEqual(declared.field.codes, []);
});

test('G-2c: the Materials engine stays NOT_QUALIFIED while its required inputs are unresolved', () => {
  const { report } = archetypeField({ archetype: 'producer' });
  const engine = report.engines[0]!;
  assert.equal(engine.state, 'NOT_QUALIFIED', 'archetype resolution is not engine qualification');
  assert.ok(
    engine.requiredResolved < engine.requiredInputs,
    'other required inputs remain unresolved, so the engine cannot be qualified',
  );

  const mappings = allFieldMappings().filter((candidate) => candidate.engineId === 'sector.materials');
  const blocked = mappings
    .filter((candidate) => candidate.requirement === 'REQUIRED' && (candidate.status === 'UNMAPPED' || candidate.status === 'CONFLICT'))
    .map((candidate) => `${candidate.field}:${candidate.status}`)
    .sort();
  // G-2c observed four blockers. W11-DO (G-3.Materials, 2026-12-08) granted MM-004 and MM-008 only; MM-002
  // (Batch 3) and MM-007 (Batch 6, the rejected inverted-quartile row) remained blocked. The Batch-6
  // cut-over (2026-12-24) moved MM-007 to DECLARED_UNUSED under PA-PH-A-19 Option B, leaving only MM-002;
  // PA-B4-QUAL-01 (2026-12-24) then promoted MM-002 to MAPPED (subsegment-routed V5 kt metrics), so no
  // structurally blocked REQUIRED materials row remains.
  assert.deepEqual(blocked, []);
});

test('G-2c: the mapping row no longer records a resolver deviation, and no band or engine value moved', () => {
  const row = allFieldMappings().find(
    (candidate) => candidate.engineId === 'sector.materials' && candidate.field === 'archetype',
  );
  assert.ok(row, 'the materials archetype row must exist');
  assert.equal(row.status, 'MAPPED');
  assert.equal(row.requirement, 'REQUIRED');
  assert.doesNotMatch(row.calibrationImplication, /DEVIATION/);
  assert.match(row.calibrationImplication, /G-2c/);
  assert.match(row.calibrationImplication, /FIELD_SOURCE_UNSUPPORTED/);
  assert.match(row.calibrationImplication, /FIELD_SELECTOR_UNRESOLVED/);
  // The row must describe the branch that now exists: 4-enum materials vocabulary, no mix cross-check.
  assert.match(row.transformation, /4-enum materials/);
  assert.doesNotMatch(row.transformation, /9-enum Technology/);
  assert.match(row.evidenceSource, /revenueMixPct is not consulted for materials/);
  // The multiplier is a frozen calibration value, quoted but never changed by this grant.
  assert.equal(row.units.engineUnit, 'ENUM');
  assert.match(row.units.scale, /1\.0 \/ 1\.1 \/ 1\.0 \/ 1\.0/);
});
