/**
 * sector.technology v1.0.0 must never be readable as a v3 result: v3.0.0 answers only on apiVersion '3.0' and never
 * falls back to v1.0.0, and no v1 response or listing carries a v3 status or routing field.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

import { ApiValidationError, EngineApiAdapter } from '../../src/integration/EngineApiAdapter';
import { CERTIFIED_ENGINES, CERTIFIED_ENGINES_V2, CERTIFIED_ENGINES_V3 } from '../../src/integration/EngineRegistry';

const TECH = 'sector.technology';
const V3_ONLY_KEYS = ['verificationStatus', 'verificationGate', 'liveQualificationAllowed', 'routingEligible', 'notApplicableFields', 'omittedPillars'];

const adapter = new EngineApiAdapter();
const baseline = JSON.parse(
  readFileSync(resolve(__dirname, '../../../program-v1.1-certification/PROGRAM_v1.1_REPLAY_BASELINE.json'), 'utf8'),
) as { sectors: Array<{ engineId: string; input: Record<string, unknown> }> };
const inputFor = (engineId: string) => baseline.sectors.find((s) => s.engineId === engineId)!.input;

function assertNoV3Fields(value: unknown, where: string): void {
  if (value === 'VERIFIED') assert.fail(`${where} is 'VERIFIED'`);
  if (value === null || typeof value !== 'object') return;
  for (const [key, child] of Object.entries(value)) {
    assert.ok(!V3_ONLY_KEYS.includes(key), `${where}.${key} is a v3 field`);
    assertNoV3Fields(child, `${where}.${key}`);
  }
}
const refuses422 = (apiVersion: string, engineId: string) =>
  assert.throws(
    () => adapter.execute({ apiVersion, engineId, requestId: 'iso', inputs: inputFor(TECH) }),
    (e: unknown) => e instanceof ApiValidationError && e.status === 422,
    `${engineId} on apiVersion ${apiVersion}`,
  );

test('Technology v1.0.0 answers only on 1.0; 3.0 refuses a v1 input instead of falling back', () => {
  assert.equal(CERTIFIED_ENGINES.find((e) => e.engineId === TECH)?.engineVersion, '1.0.0');
  assert.ok(!CERTIFIED_ENGINES_V2.some((e) => e.engineId === TECH));
  assert.equal(CERTIFIED_ENGINES_V3.find((e) => e.engineId === TECH)?.verificationStatus, 'PENDING_VERIFICATION');
  const v3 = adapter.execute({ apiVersion: '3.0', engineId: TECH, requestId: 'iso', inputs: inputFor(TECH) });
  assert.deepEqual([v3.state, v3.engineVersion, v3.composite], ['FAILED', '3.0.0', undefined]);
  for (const apiVersion of ['2.0', '1', '1.0.0', '3.0.0', '']) refuses422(apiVersion, TECH);
});

test('no v1.0.0 engine response carries a v3 status or routing field', () => {
  for (const { engineId } of CERTIFIED_ENGINES) {
    const result = adapter.execute({ apiVersion: '1.0', engineId, requestId: 'iso', inputs: inputFor(engineId) });
    assert.equal(result.state, 'COMPLETED', engineId);
    assert.equal(result.engineVersion, '1.0.0', engineId);
    assertNoV3Fields(result, engineId);
  }
});

test('listings keep the generations apart', () => {
  assertNoV3Fields(adapter.listEngines('1.0'), 'list 1.0');
  assert.deepEqual(adapter.listEngines('3.0').engines.filter((e) => e.engineId === TECH).map((e) => e.engineVersion), ['3.0.0']);
});

test('sector aliases never return a Technology score', () => {
  for (const alias of ['IT', 'Realty', 'Real Estate']) for (const v of ['1.0', '2.0', '3.0']) refuses422(v, alias);
});
