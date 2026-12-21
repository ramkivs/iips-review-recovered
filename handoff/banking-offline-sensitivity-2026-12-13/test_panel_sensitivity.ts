import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { makePanelSensitivity } from './make-panel-sensitivity';

test('browser data exactly reproduces frozen scorer and nearest-boundary probes', () => {
  const file = `${__dirname}/../../frontend/src/features/personal-portfolio/localBankingSensitivity.generated.json`;
  const result = makePanelSensitivity();
  assert.deepEqual(JSON.parse(readFileSync(file, 'utf8')), result);
  assert.equal(result.thresholdStatus, 'UNVALIDATED_FOR_INTERIM');
  assert.deepEqual(result.banks.map(b=>b.baseline), [69.6, 74.8]);
  assert.deepEqual(result.banks.map(b=>b.metrics.length), [8,8]);
  const roa = result.banks[0]!.metrics.find(r=>r.id==='BM-001')!;
  assert.deepEqual([roa.current, roa.band, roa.boundary, roa.below, roa.at, roa.above], [1.78, 75, 1.8, 69.6, 69.6, 70.8]);
  const nim = result.banks[1]!.metrics.find(r=>r.id==='BM-003')!;
  assert.deepEqual([nim.current,nim.band,nim.boundary,nim.below,nim.at,nim.above], [4.18,85,4,73.9,74.8,74.8]);
});
