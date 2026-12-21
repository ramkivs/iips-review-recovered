import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { ICICI_LOCAL_PILOT, scoreIcici, sideBySide } from './local_icici_q2_score';

test('fixed ICICI snapshot scores unchanged reported values without annualisation', () => {
  const s = scoreIcici();
  assert.equal(s.composite, 74.8);
  assert.deepEqual(s.pillars, { 'asset-quality': 82.5, profitability: 88.5, 'funding-quality': 75, 'capital-strength': 85, growth: 50, 'operating-efficiency': 50, valuation: 50 });
  assert.deepEqual(s.ratios.map(r => r.value), [2.26, 16.6, 4.18, 36.1, 1.2, 0.3, 16.01, 16.68]);
  assert.equal(s.policy.roe.annualisation_basis, 'UNCONFIRMED');
  assert.equal(s.policy.allow_silent_annualisation, false);
  assert.equal(s.policy.nim.basis_status, 'BASIS_USER_ATTESTED');
  assert.equal(s.policy.npa.peer_basis_match, 'CAVEATED');
  assert.equal(s.identity.association, 'MANUAL_UNVERIFIED');
});
test('fixed snapshot refuses missing, duplicate, altered and nonfinite values and wrong scope', () => {
  const s = ICICI_LOCAL_PILOT;
  const bad = [
    { ...s, ratios: s.ratios.slice(1) },
    { ...s, ratios: [...s.ratios.slice(0, 7), s.ratios[0]!] },
    { ...s, ratios: s.ratios.map((r, i) => i === 0 ? { ...r, value: 1.95 } : r) },
    { ...s, ratios: s.ratios.map((r, i) => i === 0 ? { ...r, value: NaN } : r) },
    { ...s, scope: 'CONSOLIDATED' }, { ...s, asOfEod: '2026-12-14' },
  ];
  for (const item of bad) assert.throws(() => scoreIcici(item));
});
test('comparison preserves HDFC and tracked JSON is generated from fixed scorer', () => {
  const comparison = sideBySide();
  assert.equal(comparison.hdfc.composite, 69.6);
  assert.equal(comparison.hdfc.pillars.profitability, 73.5);
  assert.equal(comparison.icici.composite, 74.8);
  const generated = JSON.parse(readFileSync(`${__dirname}/local-provisional-comparison.json`, 'utf8'));
  assert.deepEqual(generated, comparison);
});
