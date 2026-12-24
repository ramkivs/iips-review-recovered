/**
 * The opt-in `apiVersion '3.0'` route for `sector.technology` (IES-015 v3.0.0, IT services only).
 * Every input below is a test construction, not issuer data.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';

import { EngineApiAdapter, type EngineApiRequest } from '../../src/integration/EngineApiAdapter';
import { getEngineEntry, getEngineEntryByVersion, getEngineEntryV2, getEngineEntryV3 } from '../../src/integration/EngineRegistry';

const adapter = new EngineApiAdapter();
const FIGURES: Record<string, unknown> = {
  ebitdaMargin: 26, revenueGrowth: 4, debtEbitda: 0.2, evRevenue: 14, fcfYield: 3, grossMargin: 31, customerConcentration: 20, capexIntensity: 2,
};
const BASE = { ...FIGURES, subsegment: 'it-services', notApplicableFields: ['nrr', 'recurringRevenuePct'] };

type Response = ReturnType<EngineApiAdapter['execute']>;
const run = (inputs: Record<string, unknown>, top: Partial<EngineApiRequest> = {}): Response =>
  adapter.execute({ apiVersion: '3.0', engineId: 'sector.technology', requestId: 'tm-v3', inputs, ...top });

function assertRefused(response: Response, reason: RegExp, label = ''): void {
  assert.equal(response.state, 'FAILED', label);
  assert.match(String(response.reason), reason, label);
  assert.equal(response.composite, undefined, label);
  assert.equal(response.engineVersion, '3.0.0', 'a refusal is attributed to v3, never answered by v1');
}

test('registry: v3.0.0 is VERIFIED, and neither live-qualified nor routable; there is no v2', () => {
  const entry = getEngineEntryV3('sector.technology');
  assert.ok(entry);
  assert.equal(entry.ies, 'IES-015');
  assert.equal(entry.calibrationProfile, 'technology-calibration-3.0.0');
  assert.deepEqual(
    [entry.verificationStatus, entry.verificationGate, entry.liveQualificationAllowed, entry.routingEligible],
    ['VERIFIED', 'PA-W11-VER-01', false, false],
  );
  assert.match(entry.readinessCertificate, /VR technology-2026-12-23/);
  assert.equal(getEngineEntryByVersion('sector.technology', '3.0.0'), entry);
  assert.equal(getEngineEntry('sector.technology')?.engineVersion, '1.0.0');
  assert.equal(getEngineEntryV2('sector.technology'), undefined);
});

test("execute '3.0' scores an IT services company and reports itself verified", () => {
  const response = run(BASE);
  assert.equal(response.state, 'COMPLETED', String(response.reason));
  assert.deepEqual(response.pillars, { quality: 60, growth: 40, risk: 84.75, profitability: 67.5, capitalEfficiency: 60, valuation: 60 });
  assert.equal(response.composite, 63.8);
  assert.equal(response.verdict, 'Accumulate');
  assert.equal(response.engineVersion, '3.0.0');
  assert.equal(response.verificationStatus, 'VERIFIED');
  assert.equal(response.provenance.calibrationProfile, 'technology-calibration-3.0.0');
  assert.deepEqual(response.notApplicableFields, ['nrr', 'recurringRevenuePct']);
  assert.deepEqual(response.omittedPillars, []);
  assert.ok(response.snapshotRef);
  assert.deepEqual(run(BASE), response, 'the same request must give the same response');
});

test('the top-level selector and declaration are honoured, and the archetype changes nothing', () => {
  const expected = run(BASE);
  assert.deepEqual(run(FIGURES, { subSegment: 'it-services', notApplicableFields: ['nrr', 'recurringRevenuePct'] }), expected);
  assert.equal(run(BASE, { archetype: 'foundry-manufacturing' }).composite, expected.composite);
});

test('debt/EBITDA at 2.5 caps the verdict at Watch', () => {
  const response = run({ ...BASE, debtEbitda: 2.5 });
  assert.equal(response.state, 'COMPLETED');
  assert.equal(response.verdict, 'Watch');
});

test('a missing figure, another subsegment or an incomplete declaration is refused', () => {
  for (const field of Object.keys(FIGURES)) {
    const { [field]: _gone, ...rest } = BASE as Record<string, unknown>;
    assertRefused(run(rest), new RegExp(`missing-or-invalid required field ${field}`), field);
  }
  assertRefused(run({ ...BASE, subsegment: 'software-saas' }), /subsegment-not-supported/);
  assertRefused(run(FIGURES), /selector-missing/);
  assertRefused(run({ ...BASE, notApplicableFields: ['nrr'] }), /na-guard-required/);
});
