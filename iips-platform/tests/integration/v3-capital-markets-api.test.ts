/**
 * `G-3.CapitalMarkets` — the opt-in `apiVersion '3.0'` route for
 * `sector.capital-markets` (IES-008 v3.0.0).
 *
 * Verifies, through the governed adapter:
 *   - registry posture: `VERIFIED` under VR capital-markets-2026-12-22 with LIMITATIONS
 *     carried, not certified, live-qualifiable and routable (live+routing flip §16.689);
 *   - the frozen reference subject scores 79.6 Buy with the NON-STANDARD capital-markets
 *     pillar set (earnings-quality/growth/profitability/franchise/operating-efficiency —
 *     no quality/risk keys; the app's governed CSIP axis mapping reads
 *     quality <- earnings-quality, risk <- earnings-quality from the same live pillars);
 *   - the v3 host emits an authoritative evidenceRef (GDS-09), mirroring the other v3
 *     hosts, so the governed Screen producer accepts a v3 member;
 *   - missing inputs fail closed (CM-002 required, no neutral default);
 *   - no silent fallback: the `1.0` route still answers from its own generation.
 *
 * Every input below is the frozen v1.1 Replay Baseline reference construction
 * (test construction, not issuer data).
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';

import { EngineApiAdapter, type EngineApiRequest } from '../../src/integration/EngineApiAdapter';
import { getEngineEntry, getEngineEntryByVersion, getEngineEntryV2, getEngineEntryV3 } from '../../src/integration/EngineRegistry';

const adapter = new EngineApiAdapter();

/** Frozen v1.1 Replay Baseline input for sector.capital-markets (CM-00x codes). */
const CAPITAL_MARKETS: Record<string, unknown> = {
  'CM-001': 5000, 'CM-002': 22, 'CM-003': 0.6, 'CM-004': 45,
  'CM-005': 85, 'CM-006': 12, 'CM-008': 800,
};

type Response = ReturnType<EngineApiAdapter['execute']>;

const run = (inputs: Record<string, unknown>, top: Partial<EngineApiRequest> = {}): Response =>
  adapter.execute({ apiVersion: '3.0', engineId: 'sector.capital-markets', requestId: 'cm-v3', inputs, ...top });

const pillarsOf = (response: Response): Record<string, number | null> => {
  assert.equal(response.state, 'COMPLETED', String(response.reason));
  return response.pillars as Record<string, number | null>;
};

test('registry: sector.capital-markets v3.0.0 is VERIFIED with limitations carried, live-qualified and routable (SS16.689)', () => {
  const entry = getEngineEntryV3('sector.capital-markets');
  assert.ok(entry);
  assert.equal(entry.ies, 'IES-008');
  assert.equal(entry.verificationStatus, 'VERIFIED');
  assert.match(entry.frozenBaseline ?? entry.readinessCertificate ?? '', /VR capital-markets-2026-12-22/);
  assert.equal(entry.liveQualificationAllowed, true);
  assert.equal(entry.routingEligible, true);
  assert.deepEqual([...entry.capabilities], ['metrics', 'scoring', 'calibration']);
  assert.equal(getEngineEntryByVersion('sector.capital-markets', '3.0.0'), entry);
  /* The earlier generations are untouched by the enrolment. */
  assert.equal(getEngineEntry('sector.capital-markets')?.engineVersion, '1.0.0');
  assert.equal(getEngineEntryV2('sector.capital-markets')?.engineVersion, '2.0.0');
});

test("execute '3.0' scores the frozen reference subject with the non-standard pillar set", () => {
  const response = run(CAPITAL_MARKETS);
  assert.deepEqual(pillarsOf(response), {
    'earnings-quality': 90, growth: 82.5, profitability: 78, franchise: 57.5, 'operating-efficiency': 90,
  });
  assert.equal(response.composite, 79.6);
  assert.equal(response.verdict, 'Buy');
  assert.equal(response.engineVersion, '3.0.0');
  assert.equal(response.verificationStatus, 'VERIFIED');
  assert.deepEqual(response.notApplicableFields, []);
  assert.ok(response.snapshotRef);
  assert.deepEqual(run(CAPITAL_MARKETS), response, 'the same request must give the same response');
});

test('the v3 host emits an authoritative evidenceRef (GDS-09, same pattern as the other v3 hosts)', () => {
  const response = run(CAPITAL_MARKETS);
  assert.equal(typeof response.evidenceRef, 'string');
  assert.match(String(response.evidenceRef), /^ev_sector\.capital-markets_/);
  assert.equal(response.provenance.evidenceId, response.evidenceRef);
});

test('missing inputs fail closed — no neutral default', () => {
  const response = run({});
  assert.equal(response.state, 'FAILED');
  assert.match(String(response.reason), /missing-or-invalid required field CM-002/);
  assert.equal(response.composite, undefined);
  assert.equal(response.engineVersion, '3.0.0', 'a refusal is attributed to v3, never answered by another generation');
});

test("the '1.0' route still answers from v1.0.0 (no silent swap)", () => {
  const response = adapter.execute({ apiVersion: '1.0', engineId: 'sector.capital-markets', requestId: 'cm-v1', inputs: CAPITAL_MARKETS });
  assert.equal(response.state, 'COMPLETED', String(response.reason));
  assert.equal(response.engineVersion, '1.0.0');
});
