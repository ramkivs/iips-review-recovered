/**
 * IID-0 — financial-period contract.
 *
 * The attributes here are the ones that make periods comparable at all (design of record Part II §R-2).
 * Every normalised period carries all of them; a missing attribute is a normalisation defect, not a
 * default that silently applies.
 */
import { missing, notComputable, present, type Observation, type SourceRef } from './observation';

export type StatementScope = 'CONSOLIDATED' | 'STANDALONE';
export type PeriodType = 'ANNUAL' | 'QUARTER' | 'TTM';
export type QuarterForm = 'YTD' | 'DISCRETE';
export type ReportingCurrency = 'INR';
export type Scale = 'UNIT' | 'THOUSAND' | 'LAKH' | 'MILLION' | 'CRORE';

export const SCALE_FACTOR: Readonly<Record<Scale, number>> = Object.freeze({
  UNIT: 1,
  THOUSAND: 1_000,
  LAKH: 100_000,
  MILLION: 1_000_000,
  CRORE: 10_000_000,
});

/** Decimal exponents for the same scales, used without floating-point multiplication. */
export const SCALE_EXPONENT: Readonly<Record<Scale, number>> = Object.freeze({
  UNIT: 0,
  THOUSAND: 3,
  LAKH: 5,
  MILLION: 6,
  CRORE: 7,
});

export interface ScaleApplied {
  readonly from: Scale;
  readonly to: Scale;
  readonly factor: number;
}

export interface PeriodIdentity {
  readonly fiscalYear: number;
  readonly periodType: PeriodType;
  readonly periodStart: string;
  readonly periodEnd: string;
  readonly statementScope: StatementScope;
  /** Quarterly only. Absent for annual and TTM. */
  readonly quarterForm?: QuarterForm;
  /** 1-4 for a quarter. Absent for annual and TTM. */
  readonly quarterIndex?: number;
}

/** Fiscal year is labelled by the year in which it ENDS: FY2026 = 2025-04-01 … 2026-03-31. */
export function fiscalYearLabel(periodEnd: string): number {
  return Number(periodEnd.slice(0, 4));
}

/** A stable key for one period of one issuer, independent of array order. */
export function periodKey(issuerId: string, period: PeriodIdentity): string {
  const form = period.periodType === 'QUARTER' ? `Q${String(period.quarterIndex ?? 0)}${period.quarterForm ?? ''}` : period.periodType;
  return `${issuerId}|${period.statementScope}|${period.periodStart}|${period.periodEnd}|${form}`;
}

/**
 * Scale a filed decimal by shifting its decimal point, rather than multiplying two binary floats.
 *
 * The CSV parser has already removed thousands separators. This parser accepts ordinary decimal
 * notation (including a sign, a leading decimal point, and an optional exponent), shifts the digits
 * by the scale exponent, and only then converts the resulting decimal string to the numeric observation
 * type. Invalid or non-finite results are NaN so the caller can fail closed.
 */
export function scaleDecimalToInr(raw: string, from: Scale): { value: number; scaleApplied: ScaleApplied } {
  const match = /^([+-]?)(?:(\d+)(?:\.(\d*))?|\.(\d+))(?:[eE]([+-]?\d+))?$/.exec(raw.trim());
  let value = Number.NaN;
  if (match !== null) {
    const integer = match[2] ?? '';
    const fraction = match[3] ?? match[4] ?? '';
    const explicitExponent = match[5] === undefined ? 0 : Number(match[5]);
    const shift = SCALE_EXPONENT[from] + explicitExponent - fraction.length;
    if (Number.isSafeInteger(explicitExponent) && Number.isSafeInteger(shift) && Math.abs(shift) <= 10_000) {
      // Removing leading zeroes keeps the shift bounded while preserving every significant digit.
      const digits = `${integer}${fraction}`.replace(/^0+(?=\d)/, '');
      if (digits.length > 0 && !/^0+$/.test(digits)) {
        const sign = match[1] === '-' ? '-' : '';
        let shifted: string;
        if (shift >= 0) {
          shifted = `${digits}${'0'.repeat(shift)}`;
        } else {
          const places = -shift;
          shifted = digits.length <= places
            ? `0.${'0'.repeat(places - digits.length)}${digits}`
            : `${digits.slice(0, digits.length - places)}.${digits.slice(digits.length - places)}`;
        }
        value = Number(`${sign}${shifted}`);
      } else {
        value = 0;
      }
    }
  }
  const factor = SCALE_FACTOR[from];
  return { value, scaleApplied: { from, to: 'UNIT', factor } };
}

/**
 * Legacy numeric scaling retained for existing admitted inputs and callers.
 * New filing ingestion must opt into scaleDecimalToInr for exact decimal parsing.
 */
export function scaleToInr(value: number, from: Scale): { value: number; scaleApplied: ScaleApplied } {
  const factor = SCALE_FACTOR[from];
  return { value: value * factor, scaleApplied: { from, to: 'UNIT', factor } };
}

export interface CumulativeQuarter {
  readonly value: number;
  readonly fiscalYear: number;
  readonly quarterIndex: number;
  readonly statementScope: StatementScope;
  readonly quarterForm: QuarterForm;
}

/**
 * Convert a cumulative-YTD figure to a discrete quarter.
 *
 * Allowed only when the arithmetic is sound: Q1 YTD is already discrete; Q2-Q4 need the immediately
 * preceding YTD of the SAME fiscal year at the SAME scope. Anything else is `NOT_COMPUTABLE` with
 * `DERIVATION_NOT_SUPPORTED` — an annual result is never used to back out Q4 by subtraction.
 */
export function toDiscreteQuarter(
  current: CumulativeQuarter,
  previous?: CumulativeQuarter,
  source?: SourceRef,
): Observation<number> {
  if (current.quarterForm === 'DISCRETE') {
    return source === undefined
      ? notComputable('DERIVATION_NOT_SUPPORTED')
      : present(current.value, source, { basis: 'AS_FILED' });
  }
  if (current.quarterIndex === 1) {
    return source === undefined
      ? notComputable('DERIVATION_NOT_SUPPORTED')
      : present(current.value, source, { basis: 'DERIVED' });
  }
  if (previous === undefined) return notComputable('DERIVATION_NOT_SUPPORTED');
  if (previous.quarterForm !== 'YTD' || previous.fiscalYear !== current.fiscalYear) {
    return notComputable('DERIVATION_NOT_SUPPORTED');
  }
  if (previous.statementScope !== current.statementScope) return notComputable('SCOPE_MISMATCH');
  if (previous.quarterIndex !== current.quarterIndex - 1) return notComputable('DERIVATION_NOT_SUPPORTED');
  if (source === undefined) return notComputable('DERIVATION_NOT_SUPPORTED');
  return present(current.value - previous.value, source, { basis: 'DERIVED' });
}

/**
 * Trailing twelve months from four discrete quarters. Requires four consecutive DISCRETE quarters at
 * one scope, in one fiscal year; anything less is withheld rather than approximated.
 */
export function ttmFromQuarters(quarters: readonly Observation<number>[], source?: SourceRef): Observation<number> {
  if (quarters.length !== 4) return notComputable('INSUFFICIENT_HISTORY');
  let total = 0;
  for (const quarter of quarters) {
    if (quarter.presence !== 'PRESENT' || quarter.value === null) {
      return notComputable(quarter.reason ?? 'INSUFFICIENT_HISTORY');
    }
    total += quarter.value;
  }
  if (source === undefined) return notComputable('DERIVATION_NOT_SUPPORTED');
  return present(total, source, { basis: 'DERIVED' });
}

/** A period whose scope cannot be established is not comparable, and says so. */
export function scopeOf(period: { statementScope?: StatementScope }): Observation<StatementScope> {
  return period.statementScope === undefined ? missing('SCOPE_MISMATCH') : present(period.statementScope, { kind: 'DATASET', ref: 'period' });
}
