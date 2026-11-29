/**
 * W05 — baseline selection in `run-census-reconciliation` for W05-CENSUS-CAPTURE-V2 bundles.
 *
 * SYNTHETIC FIXTURES ONLY. No real operator evidence bundle is read or modified here. These tests
 * pin the correction of the incompatibility between Census Capture V2 (which writes BOTH
 * w04-census-expected.json = historical 64-row baseline AND current-census-expected.json = current
 * 65-row expectation) and the STEP2 driver (which used to enforce the historical 64 against the
 * current 65):
 *
 *   - V2 bundles: current-census-expected.json is REQUIRED, validated (contractVersion, total,
 *     categories, baselineDeltaRows) and enforced against census-rows.json; w04-census-expected.json
 *     is retained and independently validated as historical evidence (shape + internal consistency +
 *     declared-delta consistency) but is never the pass/fail bar and is never mutated.
 *   - Legacy revision-1 bundles (no V2 declaration): unchanged behaviour — w04-census-expected.json,
 *     when present, is strictly enforced.
 */
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { cpSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { run } from '../../src/investment/cli/run-census-reconciliation';
import type { CensusHoldingRow } from '../../src/investment/lifecycle/censusReconciliation';
import { IDENTITY_FIXTURES } from './identityFixture';

const V2 = 'W05-CENSUS-CAPTURE-V2';

function row(overrides: Partial<CensusHoldingRow> & { holdingId: string }): CensusHoldingRow {
  return {
    portfolioId: 'PORT-SYNTHETIC',
    portfolioRevision: 'rev-test-v2',
    symbol: null,
    isin: null,
    exchange: null,
    quantity: 1,
    storedSecurityIdentity: null,
    category: 'MISSING_OR_UNRESOLVED',
    ...overrides,
  };
}

/** 65 synthetic current-census rows: 1 QUALIFIED + 64 MISSING_OR_UNRESOLVED. */
function currentRows(): CensusHoldingRow[] {
  const rows: CensusHoldingRow[] = [
    row({ holdingId: 'C-0001', isin: 'IN0000000011', symbol: 'SYNTHA', exchange: 'NSE', storedSecurityIdentity: 'IN0000000011', category: 'QUALIFIED' }),
  ];
  for (let index = 2; index <= 65; index += 1) {
    rows.push(row({ holdingId: `C-${String(index).padStart(4, '0')}`, symbol: `SYNTH${index}`, exchange: 'NSE' }));
  }
  return rows;
}

const CURRENT_CATEGORIES = { QUALIFIED: 1, AMBIGUOUS: 0, MISSING_OR_UNRESOLVED: 64, EXPIRED_OR_INELIGIBLE: 0, UNAVAILABLE: 0 };
const W04_CATEGORIES = { QUALIFIED: 1, AMBIGUOUS: 0, MISSING_OR_UNRESOLVED: 63, EXPIRED_OR_INELIGIBLE: 0, UNAVAILABLE: 0 };

function writeJson(path: string, value: unknown): void {
  writeFileSync(path, `${JSON.stringify(value, null, 2)}\n`, 'utf8');
}

interface Capture {
  readonly code: number;
  readonly out: string;
  readonly err: string;
}

function captureRun(argv: readonly string[]): Capture {
  const originalOut = process.stdout.write;
  const originalErr = process.stderr.write;
  let out = '';
  let err = '';
  process.stdout.write = ((chunk: string | Uint8Array): boolean => {
    out += typeof chunk === 'string' ? chunk : Buffer.from(chunk).toString('utf8');
    return true;
  }) as typeof process.stdout.write;
  process.stderr.write = ((chunk: string | Uint8Array): boolean => {
    err += typeof chunk === 'string' ? chunk : Buffer.from(chunk).toString('utf8');
    return true;
  }) as typeof process.stderr.write;
  try {
    return { code: run(argv), out, err };
  } finally {
    process.stdout.write = originalOut;
    process.stderr.write = originalErr;
  }
}

interface V2Bundle {
  readonly root: string;
  readonly bundle: string;
  readonly out: string;
}

/** Builds a synthetic V2 bundle: 65 current rows + current expectation (65) + W04 baseline (64) + V2 provenance. */
function buildV2Bundle(name: string, options: { rows?: CensusHoldingRow[]; omitCurrent?: boolean; currentDoc?: unknown; w04Doc?: unknown; provenance?: unknown } = {}): V2Bundle {
  const root = mkdtempSync(join(tmpdir(), `w05-v2-baseline-${name}-`));
  const bundle = join(root, 'bundle');
  const out = join(root, 'out');
  mkdirSync(join(bundle, 'identity-sources'), { recursive: true });
  for (const file of ['eligible-roster.json', 'listing-map.json', 'corporate-actions.json']) {
    cpSync(join(IDENTITY_FIXTURES, file), join(bundle, 'identity-sources', file));
  }
  writeJson(join(bundle, 'census-rows.json'), options.rows ?? currentRows());
  if (!options.omitCurrent) {
    writeJson(join(bundle, 'current-census-expected.json'), options.currentDoc ?? {
      contractVersion: V2,
      total: 65,
      categories: CURRENT_CATEGORIES,
      categoryAsserted: false,
      categorySource: 'none',
      baselineDeltaRows: 1,
      note: 'synthetic test expectation for THIS capture; the historical baseline lives in w04-census-expected.json',
    });
  }
  if (options.w04Doc !== undefined) {
    writeJson(join(bundle, 'w04-census-expected.json'), options.w04Doc);
  } else {
    writeJson(join(bundle, 'w04-census-expected.json'), {
      total: 64,
      categories: W04_CATEGORIES,
      source: 'HISTORICAL W04 revision-1 census record (synthetic test fixture) - evidence only',
    });
  }
  writeJson(join(bundle, 'provenance.json'), options.provenance ?? {
    contractVersion: V2,
    asOf: '2026-09-15',
    route: '/api/investment/coverage?asOf=2026-09-15',
    w04Baseline: { total: 64, categories: W04_CATEGORIES, deltaRows: 1 },
    note: 'synthetic V2 bundle — not a real capture',
  });
  return { root, bundle, out };
}

/** sha256 of every file under a directory, relative path -> hash (to prove no mutation). */
function snapshotTree(dir: string): Record<string, string> {
  const snapshot: Record<string, string> = {};
  const walk = (current: string): void => {
    for (const name of readdirSync(current).sort()) {
      const path = join(current, name);
      if (statSync(path).isDirectory()) walk(path);
      else snapshot[path.slice(dir.length + 1)] = createHash('sha256').update(readFileSync(path)).digest('hex');
    }
  };
  walk(dir);
  return snapshot;
}

describe('W05 — V2 baseline selection in run-census-reconciliation (synthetic fixtures)', () => {
  test('a valid V2 65-row bundle reconciles against the CURRENT expectation, with the 64-row baseline retained untouched', () => {
    const { bundle, out } = buildV2Bundle('valid');
    const before = snapshotTree(bundle);
    const result = captureRun([bundle, '--out', out, '--expect-count', '65']);
    assert.equal(result.code, 0, result.err);
    assert.match(result.out, /reconciliation ok — 65 rows/);
    const after = snapshotTree(bundle);
    assert.deepEqual(after, before, 'no input bundle file was created, mutated or deleted');
    assert.ok(existsSync(join(bundle, 'w04-census-expected.json')), 'historical baseline retained');
    const w04 = JSON.parse(readFileSync(join(bundle, 'w04-census-expected.json'), 'utf8')) as { total: number };
    assert.equal(w04.total, 64, 'the historical baseline still says 64 — it was not substituted or overwritten');
  });

  test('a V2 bundle declared only by current-census-expected.json (no provenance contractVersion) is treated as V2', () => {
    const { bundle, out } = buildV2Bundle('declared-by-file', {
      provenance: { asOf: '2026-09-15', note: 'no contractVersion in provenance — the file itself declares V2' },
    });
    const result = captureRun([bundle, '--out', out, '--expect-count', '65']);
    assert.equal(result.code, 0, result.err);
  });

  test('a V2 bundle missing current-census-expected.json is refused before reconciliation begins', () => {
    const { bundle, out } = buildV2Bundle('missing-current', { omitCurrent: true });
    const result = captureRun([bundle, '--out', out]);
    assert.equal(result.code, 1);
    assert.match(result.err, /declares W05-CENSUS-CAPTURE-V2 but current-census-expected\.json is missing/);
    assert.ok(!existsSync(join(out, 'reconciliation-result.json')), 'nothing was reconciled or written');
  });

  test('a current row-count mismatch (rows 64 vs current expectation 65) stops the run — the historical 64 is NOT substituted', () => {
    const rows = currentRows().slice(0, 64);
    const { bundle, out } = buildV2Bundle('row-mismatch', { rows });
    const result = captureRun([bundle, '--out', out]);
    assert.equal(result.code, 1);
    assert.match(result.err, /row count 64 does not match the current-census expectation total 65/);
    assert.ok(!/W04 record total/.test(result.err), 'the historical W04 bar is not applied to a V2 bundle');
  });

  test('a current category-count mismatch stops the run with the category named', () => {
    const { bundle, out } = buildV2Bundle('category-mismatch', {
      currentDoc: {
        contractVersion: V2,
        total: 65,
        categories: { ...CURRENT_CATEGORIES, QUALIFIED: 2, MISSING_OR_UNRESOLVED: 63 },
        baselineDeltaRows: 1,
      },
    });
    const result = captureRun([bundle, '--out', out]);
    assert.equal(result.code, 1);
    assert.match(result.err, /category QUALIFIED: bundle has 1, the current-census expectation expects 2/);
  });

  test('an incorrect declared baseline delta is refused (65 current - 64 historical = 1, not 2)', () => {
    const { bundle, out } = buildV2Bundle('bad-delta', {
      currentDoc: { contractVersion: V2, total: 65, categories: CURRENT_CATEGORIES, baselineDeltaRows: 2 },
    });
    const result = captureRun([bundle, '--out', out]);
    assert.equal(result.code, 1);
    assert.match(result.err, /declared baselineDeltaRows 2 is inconsistent: current total 65 minus historical total 64 is 1/);
  });

  test('a corrupted historical baseline (valid JSON, wrong shape) is refused — independent validation, even in a V2 bundle', () => {
    const { bundle, out } = buildV2Bundle('w04-corrupt-shape', { w04Doc: { categories: W04_CATEGORIES } });
    const result = captureRun([bundle, '--out', out]);
    assert.equal(result.code, 1);
    assert.match(result.err, /w04-census-expected\.json \(historical W04 baseline, evidence only\) must be/);
  });

  test('an internally inconsistent historical baseline (categories do not sum to total) is refused', () => {
    const { bundle, out } = buildV2Bundle('w04-corrupt-sum', {
      w04Doc: { total: 64, categories: { ...W04_CATEGORIES, MISSING_OR_UNRESOLVED: 60 } },
    });
    const result = captureRun([bundle, '--out', out]);
    assert.equal(result.code, 1);
    assert.match(result.err, /internally inconsistent: categories sum to 61 but total is 64/);
  });

  test('a V2 bundle whose w04 file disagrees with provenance.w04Baseline.total is refused', () => {
    const { bundle, out } = buildV2Bundle('prov-disagree', {
      provenance: { contractVersion: V2, asOf: '2026-09-15', w04Baseline: { total: 63, categories: W04_CATEGORIES, deltaRows: 2 } },
    });
    const result = captureRun([bundle, '--out', out]);
    assert.equal(result.code, 1);
    assert.match(result.err, /provenance\.json w04Baseline\.total 63 disagrees with w04-census-expected\.json total 64/);
  });

  test('a malformed current expectation (wrong contractVersion) is refused before reconciliation', () => {
    const { bundle, out } = buildV2Bundle('wrong-contract', {
      currentDoc: { contractVersion: 'W05-CENSUS-CAPTURE-V1', total: 65, categories: CURRENT_CATEGORIES, baselineDeltaRows: 1 },
    });
    const result = captureRun([bundle, '--out', out]);
    assert.equal(result.code, 1);
    assert.match(result.err, /current-census-expected\.json must declare contractVersion "W05-CENSUS-CAPTURE-V2"/);
  });

  test('legacy revision-1 bundle (no V2 declaration): w04-census-expected.json matching the rows still reconciles', () => {
    const { bundle, out } = buildV2Bundle('legacy-ok');
    // strip the V2 declaration entirely: no current file, no contractVersion in provenance
    const fs = require('node:fs') as typeof import('node:fs');
    fs.rmSync(join(bundle, 'current-census-expected.json'));
    writeJson(join(bundle, 'provenance.json'), { asOf: '2026-09-15', note: 'legacy revision-1 synthetic bundle' });
    writeJson(join(bundle, 'w04-census-expected.json'), { total: 65, categories: CURRENT_CATEGORIES });
    const result = captureRun([bundle, '--out', out]);
    assert.equal(result.code, 0, result.err);
    assert.match(result.out, /reconciliation ok — 65 rows/);
  });

  test('legacy revision-1 bundle with a mismatched W04 record is still strictly refused (legacy behaviour preserved)', () => {
    const { bundle, out } = buildV2Bundle('legacy-mismatch');
    const fs = require('node:fs') as typeof import('node:fs');
    fs.rmSync(join(bundle, 'current-census-expected.json'));
    writeJson(join(bundle, 'provenance.json'), { asOf: '2026-09-15', note: 'legacy revision-1 synthetic bundle' });
    // historical record says 64, the rows are 65 — under legacy rules this is a hard stop
    const result = captureRun([bundle, '--out', out]);
    assert.equal(result.code, 1);
    assert.match(result.err, /does not match the W04 census record/);
    assert.match(result.err, /row count 65 does not match the W04 record total 64/);
  });

  test('input-digest verification still runs before baseline selection in a V2 bundle (tamper is refused)', () => {
    const { bundle, out } = buildV2Bundle('v2-tamper');
    const rowsPath = join(bundle, 'census-rows.json');
    const digests = {
      algorithm: 'SHA-256',
      files: {
        'census-rows.json': { sha256: createHash('sha256').update(readFileSync(rowsPath)).digest('hex'), bytes: readFileSync(rowsPath).byteLength },
        'current-census-expected.json': { sha256: '0'.repeat(64), bytes: 1 },
      },
    };
    writeJson(join(bundle, 'input-digests.json'), digests);
    const result = captureRun([bundle, '--out', out]);
    assert.equal(result.code, 1);
    assert.match(result.err, /digest mismatch for current-census-expected\.json/);
    assert.ok(!/current-census expectation/.test(result.err), 'the digest refusal fires before any baseline comparison');
  });
});
