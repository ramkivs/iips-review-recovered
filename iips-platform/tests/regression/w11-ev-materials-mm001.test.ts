/**
 * `MM-001` derivation for the materials intake. The synthetic series below are not market data.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

import { deriveMm001, mm001Document, priceIndex } from '../../scripts/lib/w11evMaterialsMm001';

const INTAKE = resolve(__dirname, '../../../evidence/real-issuer/W11-EV-MATERIALS-INTAKE');
const readJson = (dir: string, name: string): any => JSON.parse(readFileSync(join(dir, name), 'utf8'));

test('W11-EV — MM-001 is the share of the 60 months to period end at or below the fiscal-year average', () => {
  // 84 months from April 2019. The 24 before FY26's window are huge and must not count; the window holds 1..60.
  const values = Array.from({ length: 84 }, (_, i) => (i < 24 ? 1e6 : i - 23));
  assert.deepEqual(priceIndex('2019-04', values, 'FY26'), { average: 54.5, monthsAtOrBelow: 54, index: 90 });
  // A flat series is at its own average in every month, although twelve 100.3s average 100.29999999999997.
  assert.equal(priceIndex('2019-04', Array(84).fill(100.3), 'FY24').monthsAtOrBelow, 60);
  assert.throws(() => priceIndex('2019-05', values, 'FY24'), /does not cover/);
});

test('W11-EV — the recorded materials MM-001 equals a re-derivation from the recorded series reads', () => {
  assert.deepEqual(readJson(INTAKE, 'materials-mm001.json'), JSON.parse(JSON.stringify(mm001Document(INTAKE))));
  const reads = readJson(INTAKE, 'materials-series-reads.json');
  const pinned = new Set(readJson(INTAKE, 'materials-intake-worksheet.json').slots.filter((s: any) => s.sha256).map((s: any) => s.slotId));
  for (const series of reads.series) {
    assert.equal(series.values.length, 84, series.id);
    assert.ok(series.values.every(Number.isFinite), series.id);
    assert.ok(pinned.has(series.slotId), `${series.id}: ${series.slotId} is not pinned`);
  }
});

test('W11-EV — the Vedanta basket leaves out power and refuses a revenue line it has no rule for', () => {
  const vedanta = deriveMm001(INTAKE).filter((r) => r.subSegment === 'diversified');
  assert.equal(vedanta.length, 2);
  for (const record of vedanta) {
    assert.ok(record.leftOut!.some((l) => l.line === 'Power'), record.slotId);
    assert.ok(!record.basket!.some((l) => l.line === 'Power'), record.slotId);
    assert.ok(Math.abs(record.basket!.reduce((sum, l) => sum + l.weightPct, 0) - 100) < 0.01, record.slotId);
  }

  const dir = mkdtempSync(join(tmpdir(), 'mat-mm001-'));
  try {
    cpSync(INTAKE, dir, { recursive: true });
    const extraction = readJson(dir, 'materials-extraction.json');
    const record = extraction.records.find((r: any) => r.slotId === 'MAT-VEDL-FY25');
    record.reads[0].values.revenueByCommodity.value['Unpriced line'] = 1;
    writeFileSync(join(dir, 'materials-extraction.json'), JSON.stringify(extraction));
    assert.throws(() => deriveMm001(dir), /neither priced nor excluded/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
