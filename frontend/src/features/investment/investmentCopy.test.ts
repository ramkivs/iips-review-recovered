import { describe, expect, it } from 'vitest';
import { formatCoveragePercent } from './investmentCopy';

describe('required-field coverage percentage presentation', () => {
  it.each([
    [0, '0%'],
    [0.5, '50%'],
    [1, '100%'],
    [0.825, '82.5%'],
  ])('formats fraction %s as %s', (fraction, expected) => {
    expect(formatCoveragePercent(fraction)).toBe(expected);
  });
});
