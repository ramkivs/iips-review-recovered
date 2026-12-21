import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { bandScore, generateReport } from './generate-report';
import { HDFC_LOCAL_PILOT, localHdfcQ2Score } from '../hdfc-bank-pilot-2026-12-13/local_hdfc_q2_score';
import { ICICI_LOCAL_PILOT, scoreIcici } from '../icici-bank-pilot-2026-12-13/local_icici_q2_score';

test('report reproduces frozen pilot results and remains generated exactly', () => {
  const before = JSON.stringify([HDFC_LOCAL_PILOT, ICICI_LOCAL_PILOT]);
  const report = generateReport();
  assert.equal(readFileSync(`${__dirname}/OFFLINE-SENSITIVITY-REPORT.md`, 'utf8'), report);
  assert.equal(JSON.stringify([HDFC_LOCAL_PILOT, ICICI_LOCAL_PILOT]), before);
  assert.equal(localHdfcQ2Score(HDFC_LOCAL_PILOT).composite, 69.6);
  assert.equal(scoreIcici().composite, 74.8);
  assert.match(report, /\*\*Composite\*\* \| \*\*69\.6\*\* \| \*\*74\.8\*\*/);
  assert.match(report, /UNVALIDATED_FOR_INTERIM/);
  assert.match(report, /not a like-for-like ranking/);
});
test('equality rules differ across frozen metric boundaries', () => {
  assert.equal(bandScore('BM-001', 1.8, 'profitability'), 75);
  assert.equal(bandScore('BM-001', 1.801, 'profitability'), 90);
  assert.equal(bandScore('BM-004', 45, 'funding-quality'), 75);
  assert.equal(bandScore('BM-004', 45.001, 'funding-quality'), 90);
  assert.equal(bandScore('BM-005', 0.999, 'asset-quality'), 90);
  assert.equal(bandScore('BM-005', 1, 'asset-quality'), 75);
  assert.equal(bandScore('BM-006', 2.499, 'asset-quality'), 45);
  assert.equal(bandScore('BM-006', 2.5, 'asset-quality'), 15);
  assert.equal(bandScore('BM-014', 12.999, 'capital-strength'), 70);
  assert.equal(bandScore('BM-014', 13, 'capital-strength'), 85);
});
test('synthetic probes show rounded HDFC and ICICI composite impacts', () => {
  const report = generateReport();
  assert.match(report, /\| ROA \(BM-001\) \| 1\.800 \| 69\.6 \(0\.0\) \/ 69\.6 \(0\.0\) \/ 70\.8 \(\+1\.2\)/);
  assert.match(report, /\| NIM \(BM-003\) \| 4\.000 \|.*\| 73\.9 \(-0\.9\) \/ 74\.8 \(0\.0\) \/ 74\.8 \(0\.0\)/);
  assert.equal((report.match(/^\| .* \(BM-\d+\) \| \d+\.\d{3} \|/gm) ?? []).length, 28);
});
