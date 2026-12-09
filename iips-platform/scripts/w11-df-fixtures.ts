#!/usr/bin/env tsx
/**
 * W11-DF — regenerate the **self-test fixtures** for the observation pipeline.
 *
 * These two records exist to prove the machinery end-to-end — schema, provenance, digest, engine execution,
 * independent recomputation, coverage measurement, audit sampling — without a single real number entering the
 * evidence. They are marked `synthetic: true`, and the validator refuses them with `SYNTHETIC_RECORD` no matter
 * how well-formed they are. That rejection *is* the test.
 *
 * The fixture must never be counted as an observation. `scripts/w11-df-acquire.ts` reports them separately and
 * the admissibility count excludes them by construction.
 */
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

import { loadHospitalityCalibrationV3 } from '../src/sector-engines/hospitality/calibration/HospitalityCalibrationV3';
import { buildFixtureRecord, type FixtureSpec } from '../src/qualification/observations/fixtureSupport';

const REPO = resolve(__dirname, '../..');
const OUT = resolve(REPO, 'iips-platform/qualification/hospitality-batch-1/self-test-corpus');
const ARCHIVE = 'iips-platform/qualification/hospitality-batch-1/self-test-corpus/archive';

const calibration = loadHospitalityCalibrationV3();
const digestOf = (path: string): { sha256: string; bytes: number } => {
  const bytes = readFileSync(resolve(REPO, path));
  return { sha256: createHash('sha256').update(bytes).digest('hex'), bytes: bytes.length };
};

const annualReport = digestOf(`${ARCHIVE}/synthetic-annual-report.txt`);
const investorDeck = digestOf(`${ARCHIVE}/synthetic-investor-deck.txt`);

const documents = [
  {
    docId: 'ST-ANNUAL-2024',
    kind: 'ANNUAL_REPORT' as const,
    title: 'Synthetic annual report (self-test)',
    publisher: 'IIPS self-test corpus',
    publishedAt: '2024-06-30',
    retrievedAt: '2026-12-04',
    archivePath: `${ARCHIVE}/synthetic-annual-report.txt`,
    sha256: annualReport.sha256,
    bytes: annualReport.bytes,
    locator: 'synthetic note 1',
  },
  {
    docId: 'ST-DECK-2024',
    kind: 'INVESTOR_PRESENTATION' as const,
    title: 'Synthetic investor deck (self-test)',
    publisher: 'IIPS self-test corpus',
    publishedAt: '2024-07-15',
    retrievedAt: '2026-12-04',
    archivePath: `${ARCHIVE}/synthetic-investor-deck.txt`,
    sha256: investorDeck.sha256,
    bytes: investorDeck.bytes,
    locator: 'synthetic slide 4',
  },
];

const specs: FixtureSpec[] = [
  {
    recordId: 'ST-OWNED-FULL-FY2026',
    businessModel: 'owned',
    periodStart: '2025-04-01',
    periodEnd: '2026-03-31',
    fiscalYear: 'FY2026',
    values: {
      occupancy: 74,
      revpar: 5400,
      revparGrowth: 9.5,
      gopMargin: 28,
      ebitdaMargin: 26,
      feeMix: 32,
      demandQualityMix: 66,
      debtEbitda: 2.8,
      roic: 11.4,
    },
  },
  {
    recordId: 'ST-MANAGED-RENORMALISED-FY2026',
    businessModel: 'managed',
    periodStart: '2025-04-01',
    periodEnd: '2026-03-31',
    fiscalYear: 'FY2026',
    values: {
      /* No demand-quality mix disclosed: the demand-revpar pillar must renormalise over RevPAR alone. */
      occupancy: 58,
      revpar: 3100,
      revparGrowth: 2.1,
      gopMargin: 14,
      ebitdaMargin: 12,
      feeMix: 12,
      debtEbitda: 4.6,
      roic: 5.2,
    },
  },
  {
    recordId: 'ST-LEASED-CAPITAL-NA-FY2025',
    businessModel: 'leased',
    periodStart: '2024-04-01',
    periodEnd: '2025-03-31',
    fiscalYear: 'FY2025',
    values: {
      /* Neither leverage nor ROIC disclosed: capital-risk must be NOT_APPLICABLE, not a neutral default. */
      occupancy: 81,
      revpar: 8300,
      revparGrowth: 16.2,
      gopMargin: 36,
      ebitdaMargin: 34,
      feeMix: 52,
      demandQualityMix: 84,
    },
  },
];

for (const spec of specs) {
  const record = buildFixtureRecord(spec, documents, calibration);
  writeFileSync(resolve(OUT, `${spec.recordId}.json`), `${JSON.stringify(record, null, 2)}\n`, 'utf8');
  console.log(`${spec.recordId}: composite ${record.outputs.composite}, NA [${record.outputs.notApplicable.join(', ')}], digest ${record.digest.slice(0, 8)}`);
}
