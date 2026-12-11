/**
 * `C-1` compatibility evidence — `V1`..`V5` schema identity.
 *
 * **Provenance.** This suite is *prospective, independent* evidence created under the `C-1` disposition recorded in
 * the implementation-authority packet. It does not reconstruct, recompute or claim any historical digest: the
 * digests used by the earlier `dataset-schema-v2/v4/v5.test.ts` assertions were never retained, and none is
 * asserted here. What this file proves is the invariant `C-1` actually names — that the `V1`..`V5` permits are
 * exactly the historical sets, that no `V6`-only identifier can appear in any of them, that the current schema
 * pointer has not moved off `V5`, and that the bound-nil transitions are unchanged.
 *
 * It is deliberately separate from the pre-existing schema suites so that the `C-1` proof surface is never again
 * the surface that a later schema addition has to edit. If a future schema changes one of the numbers below, this
 * suite fails and the change must be argued rather than absorbed.
 */
import assert from 'node:assert/strict';
import test from 'node:test';

import {
  CURRENT_DATASET_SCHEMA,
  ITEMS_INTRODUCED_BY_V2,
  ITEMS_INTRODUCED_BY_V4,
  ITEMS_INTRODUCED_BY_V5,
  ITEMS_INTRODUCED_BY_V6,
  LEGACY_DATASET_SCHEMA,
  LINE_ITEM_IDS,
  NIL_BOUND_DATASET_SCHEMA,
  SUPPORTED_DATASET_SCHEMAS,
  V4_DATASET_SCHEMA,
  V5_DATASET_SCHEMA,
  V6_DATASET_SCHEMA,
  itemsPermittedBy,
  requiresBoundNil,
} from '../../src/investment/contracts/lineItems';
import type { DatasetSchema } from '../../src/investment/contracts/lineItems';
import {
  METRIC_IDS,
  METRICS_INTRODUCED_BY_V5,
  METRICS_INTRODUCED_BY_V6,
  metricsPermittedBy,
} from '../../src/investment/contracts/operatingMetrics';

const V2 = 'IIPS_INVESTMENT_FUNDAMENTALS_V2' as DatasetSchema;
const V3 = NIL_BOUND_DATASET_SCHEMA;
const V1 = LEGACY_DATASET_SCHEMA;

/** The historical permits, as published before Phase A. Each number is an invariant, not a registry total. */
const HISTORICAL_ITEM_COUNTS: readonly (readonly [DatasetSchema, number])[] = [
  [V1, 52],
  [V2, 53],
  [V3, 53],
  [V4_DATASET_SCHEMA, 54],
  [V5_DATASET_SCHEMA, 57],
];

const HISTORICAL_METRIC_COUNTS: readonly (readonly [DatasetSchema, number])[] = [
  [V1, 33],
  [V2, 33],
  [V3, 33],
  [V4_DATASET_SCHEMA, 40],
  [V5_DATASET_SCHEMA, 51],
];

test('C-1: every V1..V5 line-item permit is exactly the historical count', () => {
  for (const [schema, count] of HISTORICAL_ITEM_COUNTS) {
    assert.equal(itemsPermittedBy(schema).length, count, `${schema} must permit ${count} closed items`);
  }
  assert.equal(itemsPermittedBy(V6_DATASET_SCHEMA).length, 61, 'V6 is the only schema that may exceed the V5 set');
});

test('C-1: every V1..V5 metric permit is exactly the historical count', () => {
  for (const [schema, count] of HISTORICAL_METRIC_COUNTS) {
    assert.equal(metricsPermittedBy(schema).length, count, `${schema} must permit ${count} canonical metrics`);
  }
  // W11-DB added HC_RECURRING_REVENUE_PCT and CM_PRICE_CONTRIBUTION_PCT (PA 009 / PA 029): V6 now
  // permits 61 = 51 historical + 10 V6-only. V1..V5 are untouched, which is the invariant this test owns.
  assert.equal(metricsPermittedBy(V6_DATASET_SCHEMA).length, 61, 'V6 is the only schema that may exceed the V5 set');
});

test('C-1: permitted sets are closed subsets of the canonical registries', () => {
  const itemRegistry = new Set<string>(LINE_ITEM_IDS);
  const metricRegistry = new Set<string>(METRIC_IDS);
  for (const schema of [V1, V2, V3, V4_DATASET_SCHEMA, V5_DATASET_SCHEMA] as const) {
    for (const id of itemsPermittedBy(schema)) {
      assert.equal(itemRegistry.has(id), true, `${schema} permits unknown line item ${id}`);
    }
    for (const id of metricsPermittedBy(schema)) {
      assert.equal(metricRegistry.has(id), true, `${schema} permits unknown metric ${id}`);
    }
    // No duplicates: a permit is a set, not a list with repeats.
    assert.equal(new Set(itemsPermittedBy(schema)).size, itemsPermittedBy(schema).length, `${schema} item permits must be unique`);
    assert.equal(new Set(metricsPermittedBy(schema)).size, metricsPermittedBy(schema).length, `${schema} metric permits must be unique`);
  }
});

test('C-1: no V6-only identifier can appear in a V1..V5 permit', () => {
  assert.ok(ITEMS_INTRODUCED_BY_V6.length > 0, 'the V6 item set must be non-empty for this test to mean anything');
  assert.ok(METRICS_INTRODUCED_BY_V6.length > 0, 'the V6 metric set must be non-empty for this test to mean anything');
  for (const schema of [V1, V2, V3, V4_DATASET_SCHEMA, V5_DATASET_SCHEMA] as const) {
    const items = new Set<string>(itemsPermittedBy(schema));
    const metrics = new Set<string>(metricsPermittedBy(schema));
    for (const id of ITEMS_INTRODUCED_BY_V6) {
      assert.equal(items.has(id), false, `${schema} must not permit V6 line item ${id}`);
    }
    for (const id of METRICS_INTRODUCED_BY_V6) {
      assert.equal(metrics.has(id), false, `${schema} must not permit V6 metric ${id}`);
    }
  }
  // And the reverse: every V6 identifier is genuinely permitted at V6, so the sets are a real gate.
  const v6Items = new Set<string>(itemsPermittedBy(V6_DATASET_SCHEMA));
  const v6Metrics = new Set<string>(metricsPermittedBy(V6_DATASET_SCHEMA));
  for (const id of ITEMS_INTRODUCED_BY_V6) assert.equal(v6Items.has(id), true, `V6 must permit ${id}`);
  for (const id of METRICS_INTRODUCED_BY_V6) assert.equal(v6Metrics.has(id), true, `V6 must permit ${id}`);
});

test('C-1: the older-permit cascades are unchanged item by item', () => {
  // Every item introduced by V2 / V4 / V5 remains permitted from its own schema upward, and not before it.
  const v1 = new Set<string>(itemsPermittedBy(V1));
  for (const id of ITEMS_INTRODUCED_BY_V2) assert.equal(v1.has(id), false, `${id} must not appear at V1`);
  for (const id of ITEMS_INTRODUCED_BY_V2) assert.equal(itemsPermittedBy(V2).includes(id), true, `${id} must appear at V2`);

  for (const id of ITEMS_INTRODUCED_BY_V4) {
    assert.equal(itemsPermittedBy(V3).includes(id), false, `${id} must not appear at V3`);
    assert.equal(itemsPermittedBy(V4_DATASET_SCHEMA).includes(id), true, `${id} must appear at V4`);
  }

  for (const id of ITEMS_INTRODUCED_BY_V5) {
    assert.equal(itemsPermittedBy(V4_DATASET_SCHEMA).includes(id), false, `${id} must not appear at V4`);
    assert.equal(itemsPermittedBy(V5_DATASET_SCHEMA).includes(id), true, `${id} must appear at V5`);
  }

  for (const id of METRICS_INTRODUCED_BY_V5) {
    assert.equal(metricsPermittedBy(V4_DATASET_SCHEMA).includes(id), false, `${id} must not appear at V4`);
    assert.equal(metricsPermittedBy(V5_DATASET_SCHEMA).includes(id), true, `${id} must appear at V5`);
  }
});

test('C-1: CURRENT_DATASET_SCHEMA is still V5 and V6 stays opt-in', () => {
  assert.equal(CURRENT_DATASET_SCHEMA, V5_DATASET_SCHEMA);
  assert.equal(CURRENT_DATASET_SCHEMA, 'IIPS_INVESTMENT_FUNDAMENTALS_V5');
  assert.equal(SUPPORTED_DATASET_SCHEMAS.includes(V6_DATASET_SCHEMA), true, 'V6 must be representable');
  assert.equal(SUPPORTED_DATASET_SCHEMAS.includes(V5_DATASET_SCHEMA), true, 'V5 must remain supported');
  // Representable is not current: nothing may treat V6 as the default.
  assert.notEqual(CURRENT_DATASET_SCHEMA, V6_DATASET_SCHEMA);
});

test('C-1: the approved bound-nil transitions are unchanged', () => {
  const expected: readonly (readonly [DatasetSchema, boolean])[] = [
    [V1, false],
    [V2, false],
    [V3, true],
    [V4_DATASET_SCHEMA, true],
    [V5_DATASET_SCHEMA, true],
    [V6_DATASET_SCHEMA, true],
  ];
  for (const [schema, required] of expected) {
    assert.equal(requiresBoundNil(schema), required, `${schema} requiresBoundNil must be ${required}`);
  }
});

test('C-1: the registry totals are larger than the V5 permits, and only because of V6', () => {
  // The historical V5 permits are a strict subset of the registry; the surplus is exactly the V6 set.
  const v5Items = new Set<string>(itemsPermittedBy(V5_DATASET_SCHEMA));
  const itemSurplus = LINE_ITEM_IDS.filter((id) => !v5Items.has(id));
  assert.deepEqual([...itemSurplus].sort(), [...ITEMS_INTRODUCED_BY_V6].sort(), 'the item surplus must be exactly the V6 set');

  const v5Metrics = new Set<string>(metricsPermittedBy(V5_DATASET_SCHEMA));
  const metricSurplus = METRIC_IDS.filter((id) => !v5Metrics.has(id));
  assert.deepEqual([...metricSurplus].sort(), [...METRICS_INTRODUCED_BY_V6].sort(), 'the metric surplus must be exactly the V6 set');
});
