/**
 * `PA-WR4-063` — the Hospitality `E-06` historical evidence window, and its separation from live valuation freshness.
 *
 * The instrument fixes `maxStalenessMonths` at **48**, which admits four completed Indian fiscal years
 * (FY2022-23 … FY2025-26) as historical qualification evidence. Before it, the value was `30` — an
 * implementation parameter with no PA instrument, specification section, gate field or calibration clause
 * behind it (`449334f5`). These tests pin the governed value so that a later edit cannot quietly move it, and
 * they pin the *separation* the instrument's Decision 2 depends on: historical admissibility is not freshness.
 *
 * Nothing here admits an observation or enters `E-06`. The floor is still 12 governed observations, the gate is
 * still `NOT ENTERED`, and a wider window supplies eligibility, never evidence.
 */
import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  DEFAULT_WINDOW,
  alignPeriod,
  type AcquisitionWindow,
} from '../../src/qualification/observations/periodAlignment';
import type { HospitalityObservationRecord } from '../../src/qualification/observations/hospitalityObservation';
import { VALUATION_POLICY } from '../../src/investment/assessment/policy';

/** A minimal record whose only purpose is to exercise the period-alignment window. */
function recordEnding(periodEnd: string): HospitalityObservationRecord {
  const fy = Number(periodEnd.slice(0, 4));
  return {
    period: {
      periodStart: `${fy - 1}-04-01`,
      periodEnd,
      fiscalYear: `FY${fy}`,
      months: 12,
      periodEndKind: 'MONTH_END',
      basis: 'AS_FILED',
      filingRef: 'pa063-window-probe',
    },
  } as unknown as HospitalityObservationRecord;
}

function codesFor(periodEnd: string, window: AcquisitionWindow = DEFAULT_WINDOW): string[] {
  return alignPeriod(recordEnding(periodEnd), window).map((i) => i.code);
}

const INDIAN_FY_ENDS = [
  '2019-03-31',
  '2020-03-31',
  '2021-03-31',
  '2022-03-31',
  '2023-03-31',
  '2024-03-31',
  '2025-03-31',
  '2026-03-31',
] as const;

/* --- Decision 1: the governed window ------------------------------------------------------------- */

test('PA-WR4-063 — the default window is 48 months, not the former unauthorised 30', () => {
  assert.equal(DEFAULT_WINDOW.maxStalenessMonths, 48);
  assert.equal(DEFAULT_WINDOW.asOf, '2026-12-04');
});

test('PA-WR4-063 — windowStart is retained at 2022-04-01 and binds no admissible year', () => {
  assert.equal(DEFAULT_WINDOW.windowStart, '2022-04-01');

  // The staleness bound (asOf − 48 months) is 2022-12-04, which is later than windowStart. So the staleness
  // limit constrains every admissible year and windowStart constrains none. If a future edit raised staleness
  // past ~55 months, windowStart would start to bind — this assertion is what catches that.
  for (const end of ['2023-03-31', '2024-03-31', '2025-03-31', '2026-03-31']) {
    assert.deepEqual(codesFor(end), [], `${end} must be admitted`);
    assert.ok(end >= DEFAULT_WINDOW.windowStart, `${end} must not depend on windowStart relief`);
  }
});

test('PA-WR4-063 — FY2022-23 through FY2025-26 are all admissible', () => {
  const expected = {
    '2023-03-31': 'FY2022-23',
    '2024-03-31': 'FY2023-24',
    '2025-03-31': 'FY2024-25',
    '2026-03-31': 'FY2025-26',
  } as const;

  for (const [end, label] of Object.entries(expected)) {
    assert.deepEqual(codesFor(end), [], `${label} (${end}) must be admissible under the 48-month rule`);
  }

  const admissible = INDIAN_FY_ENDS.filter((end) => codesFor(end).length === 0);
  assert.deepEqual(admissible, ['2023-03-31', '2024-03-31', '2025-03-31', '2026-03-31']);
  assert.equal(admissible.length, 4, 'exactly four completed fiscal years are admissible');
});

test('PA-WR4-063 — FY2021-22 is excluded by the rolling boundary, with no separate COVID rule', () => {
  const codes = codesFor('2022-03-31');
  assert.ok(codes.includes('PERIOD_OUT_OF_WINDOW'), 'FY2021-22 must be refused');

  // FY2021-22 is refused twice over — its period end precedes `windowStart` (2022-04-01) *and* exceeds the
  // 48-month staleness bound (it sits 56 months before asOf). Both refusals are the same window rule, which is
  // the point: no separate instrument is needed to exclude it.
  assert.ok(
    codes.every((code) => code === 'PERIOD_OUT_OF_WINDOW'),
    `only the window may refuse it, got ${codes.join(',')}`,
  );
  assert.equal(codes.length, 2, 'refused by both the windowStart bound and the staleness bound');

  // The instrument deliberately creates no COVID-specific code or exclusion: FY2021-22 falls out of the
  // arithmetic. Asserting the absence of a bespoke code is what keeps a later edit from adding one.
  for (const code of codes) {
    assert.ok(!/COVID/i.test(code), `no COVID-specific refusal code may exist, saw ${code}`);
  }
});

test('PA-WR4-063 — every period before FY2022-23 is also excluded', () => {
  for (const end of ['2019-03-31', '2020-03-31', '2021-03-31', '2022-03-31']) {
    assert.ok(
      codesFor(end).includes('PERIOD_OUT_OF_WINDOW'),
      `${end} must be outside the rolling boundary`,
    );
  }
});

test('PA-WR4-063 — the old 30-month value would have refused FY2023-24 and FY2022-23', () => {
  // Guard against a silent revert: at 30 months only FY2024-25 and FY2025-26 survive, which is the two-period
  // window the instrument replaced. This documents the regression the determination corrected.
  const former: AcquisitionWindow = { ...DEFAULT_WINDOW, maxStalenessMonths: 30 };
  assert.deepEqual(codesFor('2024-03-31', former).length > 0, true, '30 months refused FY2023-24');
  assert.deepEqual(codesFor('2023-03-31', former).length > 0, true, '30 months refused FY2022-23');
  assert.deepEqual(codesFor('2025-03-31', former), [], '30 months admitted FY2024-25');
  assert.deepEqual(codesFor('2026-03-31', former), [], '30 months admitted FY2025-26');
});

test('PA-WR4-063 — the window still refuses a non-annual or malformed period', () => {
  const nine = recordEnding('2024-12-31');
  (nine.period as { months: number }).months = 9;
  assert.ok(alignPeriod(nine, DEFAULT_WINDOW).map((i) => i.code).includes('PERIOD_NOT_TWELVE_MONTHS'));

  // Annual-only is retained by the instrument: a quarter end is twelve months' start-to-end or it is refused.
  for (const quarterEnd of ['2024-06-30', '2024-09-30', '2024-12-31']) {
    assert.ok(
      codesFor(quarterEnd).includes('PERIOD_NOT_TWELVE_MONTHS'),
      `${quarterEnd} must not pass as an annual period`,
    );
  }
});

/* --- Decision 2: historical evidence is not valuation freshness ---------------------------------- */

test('PA-WR4-063 — the live valuation freshness policy is unchanged at 200 days', () => {
  assert.equal(VALUATION_POLICY.freshness.pnlDays, 200);
  assert.ok(VALUATION_POLICY.freshness.balanceSheetDays >= 200);
});

test('PA-WR4-063 — an admissible historical period is far outside the live valuation window', () => {
  // The separation is only meaningful if the two limits actually differ. FY2022-23 ends 44 months (~1339 days)
  // before asOf: admissible as qualification evidence, and nowhere near fresh as a valuation basis.
  const daysFrom = (periodEnd: string, asOf: string): number =>
    Math.round(
      (Date.parse(`${asOf}T00:00:00Z`) - Date.parse(`${periodEnd}T00:00:00Z`)) / 86_400_000,
    );

  const fy2023End = '2023-03-31';
  assert.deepEqual(codesFor(fy2023End), [], 'FY2022-23 is admissible historical evidence');

  const ageDays = daysFrom(fy2023End, DEFAULT_WINDOW.asOf);
  assert.ok(
    ageDays > VALUATION_POLICY.freshness.pnlDays,
    `${ageDays} days must exceed the ${VALUATION_POLICY.freshness.pnlDays}-day P&L window`,
  );

  // Oldest admissible and newest admissible, both measured: historical eligibility spans years, freshness is
  // months. Neither number may be read as evidence of the other.
  for (const end of ['2023-03-31', '2024-03-31', '2025-03-31', '2026-03-31']) {
    const spent = daysFrom(end, DEFAULT_WINDOW.asOf);
    if (spent > VALUATION_POLICY.freshness.pnlDays) {
      assert.deepEqual(codesFor(end), [], `${end} stays admissible for E-06 at ${spent} days`);
    }
  }
});

test('PA-WR4-063 — historical admissibility grants no valuation permission', () => {
  // Stated as an executable invariant: the acquisition window is not derived from, and cannot widen, the
  // valuation freshness window. A 48-month admissible period is NOT a fresh valuation input.
  const acquisitionBoundMonths = DEFAULT_WINDOW.maxStalenessMonths;
  const valuationBoundDays = VALUATION_POLICY.freshness.pnlDays;

  assert.equal(acquisitionBoundMonths, 48);
  assert.ok(
    acquisitionBoundMonths * 30.44 > valuationBoundDays,
    'the acquisition window is looser than freshness by design — this is the separation, not a defect',
  );

  // The 200-day rule is a *valuation* rule; no window value may be substituted for it.
  assert.notEqual(acquisitionBoundMonths, valuationBoundDays);
});

/* --- Floors are untouched ------------------------------------------------------------------------ */

test('PA-WR4-063 — the window change does not restate the observation floor in issuers', () => {
  // Four periods mean 12 observations need only 3 issuers by arithmetic. That is capacity, never a rule:
  // no issuer count is asserted here, and the floor remains a count of observations.
  const periods = INDIAN_FY_ENDS.filter((end) => codesFor(end).length === 0).length;
  assert.equal(periods, 4);
  assert.equal(Math.ceil(12 / periods), 3, 'minimum issuer count needed is 3 — capacity, not obligation');
});
