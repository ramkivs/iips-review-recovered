/**
 * Report-model tests for returned price precision.
 *
 * The parser accepts more than two fraction digits; every surface that prints a
 * per-unit price must therefore show the returned value as-is instead of
 * rounding it (137.256 must never appear as 137.26). Totals keep the server's
 * round-2 2-decimal contract — only per-unit prices carry full precision.
 */
import { describe, expect, it } from 'vitest';
import { priceText } from './valuationReportModel';

describe('priceText — returned price precision', () => {
  it('keeps every returned fraction digit and pads whole numbers to two decimals', () => {
    expect(priceText(137.256)).toBe('137.256');
    expect(priceText(137.25)).toBe('137.25');
    expect(priceText(240)).toBe('240.00');
    expect(priceText(0.5)).toBe('0.50');
    expect(priceText(-137.256)).toBe('-137.256');
  });

  it('never silently rounds beyond the parser contract — raw string past 8 decimals', () => {
    expect(priceText(1.123456789)).toBe('1.123456789');
    expect(priceText(1.123456789123)).toBe('1.123456789123');
  });

  it('strips IEEE-754 arithmetic noise from quantity × unit-price products', () => {
    expect(priceText(3854.9999999999995)).toBe('3,855.00');
    expect(priceText(4372.799999999999)).toBe('4,372.80');
    expect(priceText(7463.499999999999)).toBe('7,463.50');
    expect(priceText(10127.699999999999)).toBe('10,127.70');
    expect(priceText(2517.5499999999997)).toBe('2,517.55');
    expect(priceText(9999.999999999998)).toBe('10,000.00');
    expect(priceText(-3854.9999999999995)).toBe('-3,855.00');
  });

  it('never formats scientific notation to 0.00 — the exact string is shown', () => {
    expect(priceText(1e-9)).toBe('1e-9');
    expect(priceText(1.5e-7)).toBe('1.5e-7');
    expect(priceText(-2.5e-10)).toBe('-2.5e-10');
    expect(priceText(1e21)).toBe('1e+21');
  });

  it('is stable across repeated calls (deterministic exports)', () => {
    expect(priceText(137.256)).toBe(priceText(137.256));
    expect(priceText(1.123456789)).toBe(priceText(1.123456789));
  });
});
