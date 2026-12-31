/** Focused tests for the personal, non-production IID-61 review projection. */
import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { join } from 'node:path';

import {
  createLocalReviewSnapshot,
  LOCAL_REVIEW_FIELD_DISPOSITIONS,
  LOCAL_REVIEW_SCRATCH_DIR,
} from '../../src/investment/testing/localReviewSnapshot';
import {
  financialCoverageFromReadPort,
  investmentCoverageFromReadPort,
} from '../../src/investment/identity/runtime';
import { DatasetIntegrityError } from '../../src/investment/fundamentals/errors';
import { buildManifest } from '../../src/investment/fundamentals/manifest';
import type { NumericObservation } from '../../src/investment/contracts/observation';
import { snapshotFileHashes, snapshotFromContent } from '../../src/investment/port/localSnapshotStore';
import { referenceContent } from './fixtures';

const ARTIFACTS_PRESENT = existsSync(LOCAL_REVIEW_SCRATCH_DIR) && existsSync(LOCAL_REVIEW_FIELD_DISPOSITIONS);
const snapshot = ARTIFACTS_PRESENT
  ? createLocalReviewSnapshot({ now: '2026-12-26T00:00:00.000Z' })
  : null;
const integrationOptions = { skip: snapshot === null ? 'locked IID-61 output artifacts are not present' : false };

function observationAt(
  port: ReturnType<typeof createLocalReviewSnapshot>['port'],
  issuerId: string,
  periodEnd: string,
  scope: string,
  field: string,
): NumericObservation | undefined {
  const period = port.periodsFor(issuerId).find(
    (entry) => entry.period.periodEnd === periodEnd && entry.period.statementScope === scope,
  );
  return (period?.values as unknown as Record<string, NumericObservation | undefined> | undefined)?.[field];
}

describe('local non-production review snapshot', () => {
  test('serves verified in-memory content without requiring a dataset directory', () => {
    const content = referenceContent();
    const manifest = buildManifest(content, {
      provider: 'synthetic-test-fixture',
      licence: 'synthetic-test-fixture',
      now: '2026-12-26T00:00:00.000Z',
      importRunId: 'local-review-snapshot-unit-test',
      files: snapshotFileHashes(content),
    });
    const port = snapshotFromContent(content, manifest);
    assert.equal(port.manifest().contentDigest, manifest.contentDigest);
    assert.ok(port.listIssuers().length > 0);
  });

  test('reconciles the locked 54-issuer counts and keeps canonical admission disabled', integrationOptions, () => {
    assert.ok(snapshot !== null);
    assert.deepEqual(
      {
        issuers: snapshot.summary.issuerCount,
        periods: snapshot.summary.periodCount,
        fieldRows: snapshot.summary.fieldRowCount,
        cleared: snapshot.summary.clearedCandidateRows,
        present: snapshot.summary.presentObservations,
        missing: snapshot.summary.missingObservations,
        nullRows: snapshot.summary.nullRows,
        quarantined: snapshot.summary.quarantinedRows,
        outside: snapshot.summary.outsideClearedViewRows,
        conflicts: snapshot.summary.conflictIssuerCount,
        signWarnings: snapshot.summary.signWarningRows,
      },
      {
        issuers: 54,
        periods: 54,
        fieldRows: 3050,
        cleared: 1777,
        present: 1777,
        missing: 923,
        nullRows: 1031,
        quarantined: 242,
        outside: 350,
        conflicts: 7,
        signWarnings: 6,
      },
    );
    assert.equal(snapshot.port.listIssuers().length, 54);
    assert.equal(snapshot.content.periods.length, 54);
    assert.equal(snapshot.manifest.quality, 'partial');
    assert.equal(snapshot.manifest.datasetSchema, 'IIPS_INVESTMENT_FUNDAMENTALS_V5');
    assert.equal(snapshot.manifest.sourceRights?.state, 'UNKNOWN');
    assert.equal(snapshot.canonicalValuesAccepted, 0);
    assert.equal(snapshot.authoritative, false);
    assert.equal(snapshot.summary.canonicalValuesAccepted, 0);
    assert.equal(snapshot.summary.authoritative, false);
    assert.equal(existsSync(join(LOCAL_REVIEW_SCRATCH_DIR, 'sector-population.json')), false);
    assert.equal(Object.prototype.hasOwnProperty.call(snapshot.manifest, 'sectorPopulation'), false);
  });

  test('keeps BANKBARODA withheld owner profit MISSING and null in both projections', integrationOptions, () => {
    assert.ok(snapshot !== null);
    const row = snapshot.reviewRegister.find(
      (entry) => entry.symbol === 'BANKBARODA' && entry.field === 'NET_PROFIT_ATTRIBUTABLE_TO_OWNERS',
    );
    assert.ok(row !== undefined);
    assert.equal(row.phase2ClearStatus, 'QUARANTINED');
    assert.deepEqual(row.preview, { inClearedView: true, presence: 'MISSING', value: null });
    assert.equal(Object.prototype.hasOwnProperty.call(row, 'raw_xml_value_inr'), false);
    const observation = observationAt(
      snapshot.port,
      row.issuerId,
      row.periodEnd,
      row.scope,
      row.field,
    );
    assert.equal(observation?.presence, 'MISSING');
    assert.equal(observation?.value, null);
  });

  test('never surfaces any of the six sign warnings as PRESENT', integrationOptions, () => {
    assert.ok(snapshot !== null);
    const warnings = snapshot.reviewRegister.filter(
      (row) => row.signRuleDisposition === 'QUARANTINE_POSITIVE_MAGNITUDE_SIGN',
    );
    assert.equal(warnings.length, 6);
    for (const row of warnings) {
      assert.notEqual(row.preview.presence, 'PRESENT', `${row.symbol}/${row.field}`);
      assert.equal(row.preview.value, null, `${row.symbol}/${row.field}`);
      if (!row.preview.inClearedView) {
        assert.equal(row.preview.presence, 'NOT_IN_PREVIEW');
        assert.equal(snapshot.port.periodsFor(row.issuerId).length, 0);
        continue;
      }
      assert.equal(row.preview.presence, 'MISSING');
      const filed = observationAt(snapshot.port, row.issuerId, row.periodEnd, row.scope, row.field);
      assert.equal(filed?.presence, 'MISSING');
      assert.equal(filed?.value, null);
      const period = snapshot.port.periodsFor(row.issuerId).find(
        (entry) => entry.period.periodEnd === row.periodEnd && entry.period.statementScope === row.scope,
      );
      const derived = (period?.derived as unknown as Record<string, NumericObservation | undefined> | undefined)?.[row.field];
      assert.notEqual(derived?.presence === 'PRESENT' && derived.value !== null, true);
    }
  });

  test('keeps all seven rendered-conflict issuers outside the cleared view', integrationOptions, () => {
    assert.ok(snapshot !== null);
    const conflictRows = snapshot.reviewRegister.filter((row) => row.conflictQuarantine);
    assert.equal(conflictRows.length, 350);
    assert.equal(new Set(conflictRows.map((row) => row.symbol)).size, 7);
    const conflictIssuerIds = new Set(conflictRows.map((row) => row.issuerId));
    for (const row of conflictRows) {
      assert.equal(row.preview.inClearedView, false);
      assert.equal(row.preview.presence, 'NOT_IN_PREVIEW');
      assert.equal(row.preview.value, null);
    }
    for (const issuer of snapshot.port.listIssuers()) {
      assert.equal(conflictIssuerIds.has(issuer.issuerId), false);
    }
  });

  test('serves the same records through the read-only runtime wrappers', integrationOptions, () => {
    assert.ok(snapshot !== null);
    const financial = financialCoverageFromReadPort(snapshot.port);
    assert.equal(financial.datasetClass, 'UNKNOWN');
    const report = investmentCoverageFromReadPort('2026-12-26', snapshot.port);
    assert.equal(report.dataset.issuers, 54);
    assert.equal(report.dataset.quality, 'partial');
    assert.equal(report.dataset.datasetClass, 'UNKNOWN');
    assert.equal(report.identitySourcesAvailable, false);
    assert.match(report.identitySourceDetail ?? '', /not loaded/);
    assert.equal(report.counts.observed, 54);
  });

  test('refuses a snapshot whose manifest digest does not match the content', integrationOptions, () => {
    assert.ok(snapshot !== null);
    const tampered = {
      ...snapshot.manifest,
      contentDigest: `sha256:${'0'.repeat(64)}`,
      datasetVersion: `sha256:${'0'.repeat(64)}`,
    };
    assert.throws(() => snapshotFromContent(snapshot.content, tampered), DatasetIntegrityError);
  });
});
