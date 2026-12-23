/**
 * The materials `E-06` intake scaffold. The files and figures written here are placeholders in a temporary
 * directory; they are not issuer data and never enter the repository.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

import { checkMaterialsIntake } from '../../scripts/lib/w11evMaterialsIntake';

const INTAKE = resolve(__dirname, '../../../evidence/real-issuer/W11-EV-MATERIALS-INTAKE');

const readJson = (dir: string, name: string): any => JSON.parse(readFileSync(join(dir, name), 'utf8'));
const writeJson = (dir: string, name: string, body: unknown): void => writeFileSync(join(dir, name), JSON.stringify(body));

/** A throw-away copy of the scaffold, cleared of real custody and records, with one placeholder report pinned. */
const staged = (): string => {
  const dir = mkdtempSync(join(tmpdir(), 'mat-intake-'));
  cpSync(INTAKE, dir, { recursive: true });
  rmSync(join(dir, 'raw'), { recursive: true, force: true });
  mkdirSync(join(dir, 'raw'));
  const bytes = 'placeholder, not a filing';
  writeFileSync(join(dir, 'raw/MAT-TATASTEEL-FY25.pdf'), bytes);
  const worksheet = readJson(dir, 'materials-intake-worksheet.json');
  for (const slot of worksheet.slots) {
    slot.sha256 = null;
    delete slot.custody;
  }
  worksheet.slots.find((s: any) => s.slotId === 'MAT-TATASTEEL-FY25').sha256 = createHash('sha256').update(bytes).digest('hex');
  writeJson(dir, 'materials-intake-worksheet.json', worksheet);
  writeJson(dir, 'materials-extraction.json', { records: [] });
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

/* Custody is on the operator's evidence branch, so this needs a clone that has it (CI checks out full history). */
test('W11-EV — the committed materials intake is consistent: every pinned file re-hashes and every record holds', () => {
  const report = checkMaterialsIntake(INTAKE);
  const worksheet = readJson(INTAKE, 'materials-intake-worksheet.json');
  const { records } = readJson(INTAKE, 'materials-extraction.json');
  assert.deepEqual(report.violations, []);
  assert.deepEqual(report.verifiedFiles, worksheet.slots.filter((s: any) => s.sha256).map((s: any) => s.slotId));
  assert.deepEqual(report.acceptedRecords, records.map((r: any) => r.slotId));
});

test('W11-EV — materials intake refuses a changed file', () => {
  const dir = staged();
  try {
    writeFileSync(join(dir, 'raw/MAT-TATASTEEL-FY25.pdf'), 'different bytes');
    const report = checkMaterialsIntake(dir);
    assert.equal(report.violations.length, 1, report.violations.join('\n'));
    assert.match(report.violations[0], /MAT-TATASTEEL-FY25.*hashes to/);
    assert.deepEqual(report.verifiedFiles, []);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('W11-EV — materials intake re-hashes a file held only on the evidence branch from its git object', () => {
  const dir = staged();
  try {
    execFileSync('git', ['init', '--quiet', dir]);
    const blob = execFileSync('git', ['-C', dir, 'hash-object', '-w', 'raw/MAT-TATASTEEL-FY25.pdf']).toString().trim();
    rmSync(join(dir, 'raw'), { recursive: true, force: true });
    const worksheet = readJson(dir, 'materials-intake-worksheet.json');
    const slot = worksheet.slots.find((s: any) => s.slotId === 'MAT-TATASTEEL-FY25');
    const check = (gitBlob: string) => {
      slot.custody = { branch: 'evidence/placeholder', gitBlob };
      writeJson(dir, 'materials-intake-worksheet.json', worksheet);
      return checkMaterialsIntake(dir);
    };

    const held = check(blob);
    assert.deepEqual(held.violations, []);
    assert.deepEqual(held.verifiedFiles, ['MAT-TATASTEEL-FY25']);

    const gone = check('0'.repeat(40));
    assert.deepEqual(gone.verifiedFiles, []);
    assert.match(gone.violations.join('\n'), /is absent and its git object is not here \(fetch evidence\/placeholder\)/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('W11-EV — materials intake takes one read under the OD-5 waiver and never counts it as two', () => {
  const dir = staged();
  try {
    const single = steelRecord(dir);
    single.reads.pop();
    const one = withRecords(dir, [single]);
    assert.deepEqual(one.violations, []);
    assert.equal(one.secondReadWaived, true);
    assert.deepEqual(one.acceptedRecords, ['MAT-TATASTEEL-FY25']);
    assert.deepEqual(one.singleReadRecords, ['MAT-TATASTEEL-FY25']);
    assert.deepEqual(one.coverage.subSegments, ['steel']);

    const two = withRecords(dir, [steelRecord(dir)]);
    assert.deepEqual(two.violations, []);
    assert.deepEqual(two.acceptedRecords, ['MAT-TATASTEEL-FY25']);
    assert.deepEqual(two.singleReadRecords, []);

    const differs = steelRecord(dir);
    differs.reads[1].values.financeCosts.value = 2;
    const copied = steelRecord(dir);
    copied.reads[1].reader = 'A';
    const steelNa = structuredClone(single);
    steelNa.reads[0].values.productionKt = { presence: 'NOT_APPLICABLE', value: null, reason: 'x' };

    for (const [record, expected] of [
      [differs, /financeCosts: the two reads disagree/],
      [copied, /two by different readers/],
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

test('W11-EV — materials intake requires two readers again if the OD-5 waiver or its basis is missing', () => {
  const dir = staged();
  try {
    const single = steelRecord(dir);
    single.reads.pop();
    const committed = readJson(dir, 'materials-intake-spec.json');
    const od5 = (spec: any): any => spec.paRulings.rulings.find((r: any) => r.id === 'OD-5');

    for (const withdraw of [
      (spec: any) => delete spec.paRulings,
      (spec: any) => (od5(spec).status = 'APPROVED'),
      (spec: any) => (od5(spec).waiver.basis.production = true),
      (spec: any) => (od5(spec).waiver.basis.singleUser = false),
      (spec: any) => (od5(spec).waiver.boundedTo = 'another-intake'),
    ]) {
      const spec = structuredClone(committed);
      withdraw(spec);
      writeJson(dir, 'materials-intake-spec.json', spec);
      const report = withRecords(dir, [single]);
      assert.equal(report.secondReadWaived, false);
      assert.deepEqual(report.acceptedRecords, []);
      assert.match(report.violations.join('\n'), /two reads by two different readers are required/);
    }
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
