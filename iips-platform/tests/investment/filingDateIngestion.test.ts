import { test } from 'node:test';
import assert from 'node:assert/strict';
import { copyFileSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { loadInputBundle } from '../../src/investment/cli/ingest';
import { buildDatasetContent } from '../../src/investment/ingestion/builder';
import { extractPeriodValues, parseXbrlInstance } from '../../src/investment/ingestion/xbrl';
import { FIXTURES, referenceInputs } from './fixtures';

const AARAV = 'IN:EQISIN:IN0000000011';
const BODHI = 'IN:EQISIN:IN0000000029';
const HEADER = 'issuer_id,period_type,fiscal_year,period_start,period_end,statement_scope,taxonomy,basis,filing_ref,filed_at,source_scale,REVENUE_FROM_OPERATIONS';
const row = (filedAt: string): string =>
  `${AARAV},ANNUAL,2026,2025-04-01,2026-03-31,CONSOLIDATED,INDAS,AS_FILED,FIL-AARAV-FY26,${filedAt},CRORE,100`;

function csvWithFiledAt(filedAt: string) {
  return buildDatasetContent(referenceInputs({
    xbrlFiles: [],
    periodCsv: { name: 'periods.csv', text: `${HEADER}\n${row(filedAt)}` },
  }));
}

test('CSV blank, null, malformed, and impossible filing dates are admitted with a warning', () => {
  for (const filedAt of ['', 'null', 'not-a-date', '2026-02-30']) {
    const content = csvWithFiledAt(filedAt);
    const dateIssues = content.issues.filter((issue) => issue.code === 'FILING_DATE_UNKNOWN');
    assert.equal(dateIssues.length, 1, JSON.stringify({ filedAt, issues: content.issues }));
    assert.equal(dateIssues[0]!.severity, 'WARNING');
    assert.equal(content.periods.length, 1, `the row is admitted for ${JSON.stringify(filedAt)}`);
    assert.equal(content.periods[0]!.filedAt, filedAt);
  }
});

test('XBRL declarations with unknown filing dates are quarantined before extraction', () => {
  const base = referenceInputs().xbrlFiles[0]!;
  for (const filedAt of ['', 'null', 'not-a-date', '2026-02-30', null]) {
    const content = buildDatasetContent(referenceInputs({
      xbrlFiles: [{ ...base, filedAt: filedAt as unknown as string }],
    }));
    const dateIssues = content.issues.filter((issue) => issue.code === 'FILING_DATE_UNKNOWN');
    assert.equal(dateIssues.length, 1, JSON.stringify({ filedAt, issues: content.issues }));
    assert.equal(dateIssues[0]!.severity, 'ERROR');
    assert.equal(content.periods.some((period) => period.issuerId === BODHI), false);
  }
});

test('direct XBRL extraction refuses unknown filing dates instead of attaching them to facts', () => {
  const instance = parseXbrlInstance(referenceInputs().xbrlFiles[0]!.text);
  const options = {
    issuerId: BODHI,
    periodEnd: '2026-03-31',
    statementScope: 'CONSOLIDATED' as const,
    filingRef: 'FIL-BODHI-FY26-XBRL',
  };
  for (const filedAt of ['', 'null', 'not-a-date', '2026-02-30', null]) {
    assert.throws(
      () => extractPeriodValues(instance, { ...options, filedAt: filedAt as unknown as string }),
      /FILING_DATE_UNKNOWN/,
    );
  }
});

test('the CLI declaration loader preserves a null date long enough to quarantine it', () => {
  const root = mkdtempSync(join(tmpdir(), 'iid-filing-date-declaration-'));
  try {
    mkdirSync(join(root, 'xbrl'));
    copyFileSync(join(FIXTURES, 'roster.json'), join(root, 'roster.json'));
    copyFileSync(join(FIXTURES, 'xbrl', 'BODHI-FY26.xml'), join(root, 'xbrl', 'BODHI-FY26.xml'));
    writeFileSync(join(root, 'xbrl-filings.json'), JSON.stringify([{
      file: 'BODHI-FY26.xml',
      issuerId: BODHI,
      periodEnd: '2026-03-31',
      statementScope: 'CONSOLIDATED',
      filingRef: 'FIL-BODHI-FY26-XBRL',
      filedAt: null,
    }]));
    const content = buildDatasetContent(loadInputBundle(root).inputs);
    assert.equal(content.issues.filter((issue) => issue.code === 'FILING_DATE_UNKNOWN').length, 1);
    assert.equal(content.periods.some((period) => period.issuerId === BODHI), false);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('valid date-only and ISO filing timestamps remain accepted', () => {
  for (const filedAt of ['2026-05-16', '2026-05-16T18:00:00Z']) {
    const content = csvWithFiledAt(filedAt);
    assert.equal(content.issues.some((issue) => issue.code === 'FILING_DATE_UNKNOWN'), false);
    assert.equal(content.periods.length, 1);
    assert.equal(content.periods[0]!.filedAt, filedAt);
  }
});
