/**
 * The materials `E-06` intake scaffold. The files and figures written here are placeholders in a temporary
 * directory; they are not issuer data and never enter the repository.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

import { checkMaterialsIntake } from '../../scripts/lib/w11evMaterialsIntake';

const INTAKE = resolve(__dirname, '../../../evidence/real-issuer/W11-EV-MATERIALS-INTAKE');

const readJson = (dir: string, name: string): any => JSON.parse(readFileSync(join(dir, name), 'utf8'));
const writeJson = (dir: string, name: string, body: unknown): void => writeFileSync(join(dir, name), JSON.stringify(body));

/** A throw-away copy of the scaffold with the repository recorded private and one steel report pinned. */
const staged = (): string => {
  const dir = mkdtempSync(join(tmpdir(), 'mat-intake-'));
  cpSync(INTAKE, dir, { recursive: true });
  rmSync(join(dir, 'raw'), { recursive: true, force: true });
  mkdirSync(join(dir, 'raw'));
  const bytes = 'placeholder, not a filing';
  writeFileSync(join(dir, 'raw/MAT-TATASTEEL-FY25.pdf'), bytes);
  const worksheet = readJson(dir, 'materials-intake-worksheet.json');
  worksheet.repositoryPrivate = { confirmed: true, confirmedOn: 'test' };
  worksheet.slots.find((s: any) => s.slotId === 'MAT-TATASTEEL-FY25').sha256 = createHash('sha256').update(bytes).digest('hex');
  writeJson(dir, 'materials-intake-worksheet.json', worksheet);
  return dir;
};

const steelRecord = (dir: string): any => {
  const spec = readJson(dir, 'materials-intake-spec.json');
  const values = Object.fromEntries(
    spec.extractionFields
      .filter((f: any) => f.appliesTo === 'all')
      .map((f: any) => [f.field, { presence: 'PRESENT', value: 1, unit: 'placeholder', page: 1 }]),
  );
  return {
    slotId: 'MAT-TATASTEEL-FY25',
    identity: { cin: 'placeholder' },
    reads: [
      { reader: 'A', values },
      { reader: 'B', values: structuredClone(values) },
    ],
  };
};

const withRecords = (dir: string, records: unknown[]) => {
  writeJson(dir, 'materials-extraction.json', { records });
  return checkMaterialsIntake(dir);
};

test('W11-EV — the committed materials intake is consistent and claims nothing', () => {
  const report = checkMaterialsIntake(INTAKE);
  const worksheet = readJson(INTAKE, 'materials-intake-worksheet.json');
  assert.deepEqual(report.violations, []);
  if (worksheet.slots.every((s: any) => !s.sha256)) {
    assert.equal(report.awaitingFiles.length, 22);
    assert.deepEqual(report.acceptedRecords, []);
    assert.ok(report.floorShortfalls.includes('observations 0/12'));
  }
});

test('W11-EV — materials intake refuses content before the repository is private, and a changed file', () => {
  const dir = staged();
  try {
    const worksheet = readJson(dir, 'materials-intake-worksheet.json');
    worksheet.repositoryPrivate.confirmed = false;
    writeJson(dir, 'materials-intake-worksheet.json', worksheet);
    writeFileSync(join(dir, 'raw/MAT-TATASTEEL-FY25.pdf'), 'different bytes');
    const report = checkMaterialsIntake(dir);
    assert.equal(report.violations.length, 2, report.violations.join('\n'));
    assert.match(report.violations[0], /not recorded as private/);
    assert.match(report.violations[1], /MAT-TATASTEEL-FY25.*hashes to/);
    assert.deepEqual(report.verifiedFiles, []);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('W11-EV — materials intake accepts a record only when two readers agree', () => {
  const dir = staged();
  try {
    const good = withRecords(dir, [steelRecord(dir)]);
    assert.deepEqual(good.violations, []);
    assert.deepEqual(good.acceptedRecords, ['MAT-TATASTEEL-FY25']);
    assert.deepEqual(good.coverage.subSegments, ['steel']);

    const differs = steelRecord(dir);
    differs.reads[1].values.financeCosts.value = 2;
    const oneReader = steelRecord(dir);
    oneReader.reads[1].reader = 'A';
    const steelNa = steelRecord(dir);
    for (const read of steelNa.reads) read.values.productionKt = { presence: 'NOT_APPLICABLE', value: null, reason: 'x' };

    for (const [record, expected] of [
      [differs, /financeCosts: the two reads disagree/],
      [oneReader, /two different readers/],
      [steelNa, /NOT_APPLICABLE is ratified only/],
    ] as const) {
      const report = withRecords(dir, [record]);
      assert.deepEqual(report.acceptedRecords, []);
      assert.match(report.violations.join('\n'), expected);
    }
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
