/**
 * W11-DF — period alignment and data-quality rules for hospitality observations.
 *
 * The verification gate demands two fiscal years and a 12-month window per observation (`W-R4`, `V-04`,
 * `V-09`). Fiscal calendars disagree: Indian issuers close 31 March, European groups 31 December, some
 * groups use 52/53-week years. None of that is a reason to guess. Every rule below either aligns the period
 * provably or rejects the record with a named code — there is no "close enough" path, because a period
 * stretched by a month silently moves every annual figure that feeds a band.
 */
import {
  digestOfInputs,
  isIsoDate,
  monthsBetween,
  type HospitalityObservationRecord,
  type ObservationIssue,
  type ObservationIssueCode,
} from './hospitalityObservation';

export interface AcquisitionWindow {
  /** The as-of date the acquisition is run against. Nothing after it is admissible. */
  readonly asOf: string;
  /** Earliest admissible period end. Older periods are refused rather than pooled. */
  readonly windowStart: string;
  /** Maximum age, in months, of an admissible period end relative to `asOf`. */
  readonly maxStalenessMonths: number;
}

/**
 * The admissibility window. `maxStalenessMonths` is **governed**, not a tuning constant.
 *
 * `PA-WR4-063` (determined 2026-12-04) fixes it at **48 months** and admits four completed Indian fiscal years
 * — FY2022-23 through FY2025-26 — as historical qualification evidence. Before that instrument the value was
 * `30`, an implementation parameter introduced at `449334f5` with no PA instrument, specification section, gate
 * field or calibration clause behind it; the two-period window it produced was arithmetic, never a rule.
 *
 * `windowStart` stays at `2022-04-01` because it is not the binding bound: at 48 months the staleness limit
 * evaluates to 2022-12-04, which is later, so staleness constrains every admissible year and this field binds
 * nothing. Raising the staleness limit past 55 months would make it bind — hence 48 is effectively terminal.
 *
 * Widening the window admits periods; it does not supply evidence, and it grants no valuation freshness. See
 * `PA-WR4-063` §2: a period old enough to be admissible here is still refused as a live valuation basis by
 * `freshness-policy/1.0.0`'s 200-day P&L window.
 */
export const DEFAULT_WINDOW: AcquisitionWindow = Object.freeze({
  asOf: '2026-12-04',
  windowStart: '2022-04-01',
  maxStalenessMonths: 48,
});

export const issue = (code: ObservationIssueCode, path: string, detail: string): ObservationIssue => ({ code, path, detail });

/**
 * Align a period: 12 months, month-end or week-end, inside the window and not stale.
 *
 * `periodEndKind` exists because a 52/53-week retailer-style year is *not* a 12-month month-end period, and
 * pretending it is would let a 53-week year through as if it were 12 months. Week-end periods are accepted
 * only with `months === 12`, and their length is recorded, not normalised.
 */
export function alignPeriod(
  record: Pick<HospitalityObservationRecord, 'period'>,
  window: AcquisitionWindow = DEFAULT_WINDOW,
): ObservationIssue[] {
  const issues: ObservationIssue[] = [];
  const period = record.period;

  if (!isIsoDate(period.periodStart) || !isIsoDate(period.periodEnd)) {
    return [issue('PERIOD_MALFORMED', 'period', `periodStart=${String(period.periodStart)} periodEnd=${String(period.periodEnd)}`)];
  }
  if (Date.parse(period.periodStart) >= Date.parse(period.periodEnd)) {
    issues.push(issue('PERIOD_MALFORMED', 'period', 'periodStart is not before periodEnd'));
  }
  if (!/^FY\d{4}$/.test(period.fiscalYear)) {
    issues.push(issue('PERIOD_MALFORMED', 'period.fiscalYear', `"${period.fiscalYear}" is not FYnnnn`));
  }

  const months = monthsBetween(period.periodStart, period.periodEnd);
  if (period.months !== 12 || months !== 12) {
    issues.push(
      issue(
        'PERIOD_NOT_TWELVE_MONTHS',
        'period.months',
        `declared ${period.months}, calendar span ${months} — a partial year cannot be pooled with an annual one`,
      ),
    );
  }
  if (period.periodEndKind !== 'MONTH_END' && period.periodEndKind !== 'WEEK_END') {
    issues.push(issue('PERIOD_MALFORMED', 'period.periodEndKind', `"${String(period.periodEndKind)}"`));
  }
  if (Date.parse(period.periodEnd) > Date.parse(window.asOf)) {
    issues.push(issue('PERIOD_OUT_OF_WINDOW', 'period.periodEnd', `${period.periodEnd} is after asOf ${window.asOf}`));
  }
  if (Date.parse(period.periodEnd) < Date.parse(window.windowStart)) {
    issues.push(issue('PERIOD_OUT_OF_WINDOW', 'period.periodEnd', `${period.periodEnd} is before windowStart ${window.windowStart}`));
  }
  const ageMonths = monthsBetween(period.periodEnd, window.asOf) - 1;
  if (ageMonths > window.maxStalenessMonths) {
    issues.push(issue('PERIOD_OUT_OF_WINDOW', 'period.periodEnd', `${ageMonths} months stale against a ${window.maxStalenessMonths}-month limit`));
  }
  if (period.basis === 'RESTATED' && typeof period.restatementOf !== 'string') {
    issues.push(issue('PERIOD_MALFORMED', 'period.restatementOf', 'a restated period must name the period it supersedes'));
  }
  if (period.basis === 'AS_FILED' && period.restatementOf !== undefined) {
    issues.push(issue('PERIOD_MALFORMED', 'period.restatementOf', 'an as-filed period cannot supersede anything'));
  }
  if (typeof period.filingRef !== 'string' || period.filingRef.length === 0) {
    issues.push(issue('SOURCE_REF_UNRESOLVED', 'period.filingRef', 'the period names no filing'));
  }
  return issues;
}

/**
 * Select the record of record for each issuer: the latest admissible period end, with a restatement winning
 * over an as-filed figure for the same period end.
 *
 * Anything that is not selected is not deleted — it stays in the corpus as superseded history and is reported
 * as such. This matters: the `V-12` no-inflation check needs the earlier periods to exist.
 */
export interface PeriodSelection {
  readonly selected: readonly HospitalityObservationRecord[];
  readonly superseded: readonly { readonly recordId: string; readonly by: string }[];
  readonly duplicateIssuerPeriods: readonly string[];
}

export function selectRecordsOfRecord(records: readonly HospitalityObservationRecord[]): PeriodSelection {
  const byIssuer = new Map<string, HospitalityObservationRecord[]>();
  for (const record of records) {
    const key = record.issuer.lei;
    byIssuer.set(key, [...(byIssuer.get(key) ?? []), record]);
  }

  const selected: HospitalityObservationRecord[] = [];
  const superseded: { recordId: string; by: string }[] = [];
  const duplicateIssuerPeriods: string[] = [];

  for (const [lei, group] of byIssuer) {
    const byPeriodEnd = new Map<string, HospitalityObservationRecord[]>();
    for (const record of group) {
      byPeriodEnd.set(record.period.periodEnd, [...(byPeriodEnd.get(record.period.periodEnd) ?? []), record]);
    }

    const winners: HospitalityObservationRecord[] = [];
    for (const [periodEnd, samePeriod] of byPeriodEnd) {
      if (samePeriod.length > 1) {
        const restated = samePeriod.filter((record) => record.period.basis === 'RESTATED');
        if (restated.length > 1) {
          duplicateIssuerPeriods.push(`${lei}@${periodEnd}`);
          continue;
        }
        if (restated.length === 1) {
          const winner = restated[0];
          winners.push(winner);
          for (const loser of samePeriod.filter((record) => record !== winner)) superseded.push({ recordId: loser.recordId, by: winner.recordId });
          continue;
        }
        duplicateIssuerPeriods.push(`${lei}@${periodEnd}`);
        continue;
      }
      winners.push(samePeriod[0]);
    }

    winners.sort((a, b) => Date.parse(b.period.periodEnd) - Date.parse(a.period.periodEnd));
    if (winners.length === 0) continue;
    selected.push(winners[0]);
    for (const older of winners.slice(1)) superseded.push({ recordId: older.recordId, by: winners[0].recordId });
  }

  selected.sort((a, b) => (a.issuer.lei < b.issuer.lei ? -1 : a.issuer.lei > b.issuer.lei ? 1 : 0));
  return { selected, superseded, duplicateIssuerPeriods };
}

/** Plausible ranges for each engine input. A value outside these is a data error, not a low score. */
export const FIELD_RANGES: Readonly<Record<string, { readonly min: number; readonly max: number }>> = Object.freeze({
  occupancy: { min: 0, max: 100 },
  revpar: { min: 0, max: 1_000_000 },
  revparGrowth: { min: -100, max: 500 },
  gopMargin: { min: -200, max: 100 },
  ebitdaMargin: { min: -200, max: 100 },
  feeMix: { min: 0, max: 100 },
  demandQualityMix: { min: 0, max: 100 },
  /* Negative is a valid financial condition, not a data error: a net-cash balance sheet produces a negative
     net-debt/EBITDA. The positive-only bound silently converted net cash into VALUE_OUT_OF_RANGE, which reads
     as a torn figure. Gross and net bases are distinguished by the observation's basis note, not by sign. */
  debtEbitda: { min: -100, max: 100 },
  roic: { min: -200, max: 500 },
});

/**
 * Data-quality rules that sit *after* schema validation and *before* scoring: the ones that catch a unit
 * error or a torn figure which is individually well-formed.
 */
export function dataQualityIssues(record: HospitalityObservationRecord): ObservationIssue[] {
  const issues: ObservationIssue[] = [];

  for (const input of record.inputs) {
    /* Estimation and vendor provenance are checked *before* the value test: an imputed figure has no value to
       range-check, and skipping it there would let exactly the values W-R4 excludes slip through unexamined. */
    if (input.observation.presence === 'IMPUTED') {
      issues.push(issue('ESTIMATED_VALUE', `inputs.${input.field}`, 'an imputed value may be read but may never enter a verified observation'));
    }
    if (input.observation.source?.kind === 'VENDOR_ENTRY') {
      issues.push(issue('VENDOR_DERIVED_VALUE', `inputs.${input.field}`, 'vendor-derived figures are excluded by W-R4'));
    }
    const range = FIELD_RANGES[input.field];
    const value = input.observation.presence === 'PRESENT' ? input.observation.value : null;
    if (range === undefined || value === null) continue;
    if (value < range.min || value > range.max) {
      issues.push(issue('VALUE_OUT_OF_RANGE', `inputs.${input.field}`, `${value} outside [${range.min}, ${range.max}] — check the unit before the score`));
    }
    if (input.unit.trim().length === 0) {
      issues.push(issue('UNIT_MISSING', `inputs.${input.field}.unit`, 'a number with no unit is not an observation'));
    }
    const expectedUnit = ['occupancy', 'revparGrowth', 'gopMargin', 'ebitdaMargin', 'feeMix', 'demandQualityMix', 'roic'].includes(input.field)
      ? '%'
      : input.field === 'debtEbitda'
        ? 'x'
        : 'currency-per-room';
    if (input.field !== 'revpar' && input.unit !== expectedUnit) {
      issues.push(issue('UNIT_MISMATCH', `inputs.${input.field}.unit`, `"${input.unit}" where "${expectedUnit}" is required`));
    }
    if (input.field === 'revpar' && !/^[A-Z]{3}\/room$/i.test(input.unit)) {
      issues.push(issue('UNIT_MISMATCH', `inputs.${input.field}.unit`, `"${input.unit}" is not a currency-per-room unit`));
    }
  }

  /* The digest binds the outputs to the exact inputs; a re-serialised but different input set fails here. */
  if (record.outputs.inputDigest !== digestOfInputs(record.inputs)) {
    issues.push(issue('OUTPUT_MISMATCH', 'outputs.inputDigest', 'the recorded input digest does not describe the recorded inputs'));
  }

  return issues;
}
