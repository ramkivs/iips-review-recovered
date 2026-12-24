/**
 * Batch-6 removal escape hatch — the fail-closed behaviour behind `DECLARED_UNUSED`.
 *
 * PA 030 Option A (`brandLoyalty`) and PA 016 Option A (`demandQualityMix`) left the REQUIRED
 * register on 2026-12-24. The historical replay suites drive the RuntimeCoordinator with the
 * fields passed raw, so they stay green WITHOUT a new fixture — the `inputs.ts:263` strip only
 * exists on the qualification-governed dispatch path (`prepareEngineExecution`). This file pins
 * that path's two halves, which were previously untested:
 *
 *   1. resolve.ts short-circuits a `DECLARED_UNUSED` row to `NOT_EVALUATED` with no codes, so the
 *      field never reaches the engine inputs; and
 *   2. the certified v1.0.0 engines fail closed (Consumer) or hold their frozen neutral default
 *      (Hospitality) when the removed input is absent — no new default is introduced here.
 */
import { describe, test } from 'node:test';
import assert from 'node:assert/strict';

import { qualifyIssuerToEngines } from '../../src/investment/qualification';
import { ConsumerScoreEngine } from '../../src/sector-engines/consumer/scoring/ConsumerScoreEngine';
import { loadConsumerCalibration } from '../../src/sector-engines/consumer/calibration/ConsumerCalibration';
import type { ConsumerInput } from '../../src/sector-engines/consumer/metrics/ConsumerMetrics';
import { HospitalityScoreEngine } from '../../src/sector-engines/hospitality/scoring/HospitalityScoreEngine';
import { loadHospitalityCalibration } from '../../src/sector-engines/hospitality/calibration/HospitalityCalibration';
import type { HospitalityInput } from '../../src/sector-engines/hospitality/metrics/HospitalityMetrics';
import { AS_OF, dataset, fieldOf, FY26, issuer, period } from './w10Fixtures';

const CONSUMER_ID = 'IN:EQISIN:IN0000000901';

const CONSUMER_INPUT: ConsumerInput = {
  segment: 'staples',
  businessModel: 'branded',
  revenueGrowth: 8,
  priceContribution: 55,
  brandLoyalty: 78,
  marginResilience: 0.7,
  dtcShare: 12,
  fcfYield: 3.5,
  innovationIntensity: 4,
  privateLabelExposure: 18,
  ebitdaMargin: 21,
  debtEbitda: 1.2,
  peRatio: 42,
  roic: 12,
};

const HOSPITALITY_INPUT: HospitalityInput = {
  businessModel: 'owned',
  occupancy: 72,
  adr: 9000,
  revpar: 6300,
  revparGrowth: 6,
  gopMargin: 32,
  ebitdaMargin: 20,
  feeMix: 45,
  demandQualityMix: 65,
  debtEbitda: 2.4,
  roic: 9,
};

function consumerContent() {
  return dataset({
    datasetSchema: 'IIPS_INVESTMENT_FUNDAMENTALS_V5',
    issuers: [issuer({ issuerId: CONSUMER_ID, legalName: 'Consumer Test Ltd', sector: 'Consumer', subSegment: 'staples' })],
    periods: [period({ issuerId: CONSUMER_ID, fiscal: FY26, values: {} })],
    operatingMetrics: [],
  });
}

describe('Batch-6 removals on the qualification-governed path', () => {
  test('brandLoyalty resolves NOT_EVALUATED with no codes on the certified v1 profile', () => {
    const report = qualifyIssuerToEngines({
      content: consumerContent(),
      issuerId: CONSUMER_ID,
      asOf: AS_OF,
      engineIds: ['sector.consumer'],
    });
    const field = fieldOf(report, 'sector.consumer', 'brandLoyalty');
    assert.equal(field.requirement, 'DECLARED_UNUSED');
    assert.equal(field.status, 'UNMAPPED'); // status is frozen; only the requirement flipped
    assert.equal(field.outcome, 'NOT_EVALUATED');
    assert.deepEqual(field.codes, []);
    assert.equal(field.value, null);
  });

  test('Consumer v1.0.0 fails closed when the removed input is absent', () => {
    const engine = new ConsumerScoreEngine(loadConsumerCalibration());
    assert.throws(
      () => engine.score({ ...CONSUMER_INPUT, brandLoyalty: undefined as never }),
      /no band for CM-007-brand-loyalty value undefined/,
      'the frozen band lookup must refuse an absent input, never default it',
    );
  });

  test('Hospitality v1.0.0 scores the absent input exactly at its weakest declared band', () => {
    const calibration = loadHospitalityCalibration();
    const engine = new HospitalityScoreEngine(calibration);
    const absent = engine.score({ ...HOSPITALITY_INPUT, demandQualityMix: undefined as never });
    const atWeakFloor = engine.score({ ...HOSPITALITY_INPUT, demandQualityMix: calibration.demandQualityBands.weak.minPct });
    // The frozen v1.0.0 family has no throw for this input: absence lands on the certified weak
    // band (minPct 0 → score 40) — the neutral default the certified calibration declares, not a
    // value invented at dispatch time. The qualification layer never demands the field again.
    assert.deepEqual(absent, atWeakFloor);
    // revpar 6300 → HM-007 band 75; demand pillar = 0.7 × 75 + 0.3 × weak(40) = 64.5.
    assert.equal(absent.pillars.demandRevpar, 0.7 * 75 + 0.3 * 40);
  });
});
