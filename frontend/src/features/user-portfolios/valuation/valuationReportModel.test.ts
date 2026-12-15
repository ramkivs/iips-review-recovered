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

  it('is stable across repeated calls (deterministic exports)', () => {
    expect(priceText(137.256)).toBe(priceText(137.256));
    expect(priceText(1.123456789)).toBe(priceText(1.123456789));
  });
});
