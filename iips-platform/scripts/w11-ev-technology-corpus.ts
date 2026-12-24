#!/usr/bin/env tsx
/**
 * Builds the frozen sector.technology E-06 dataset (12 IT services company-years) from the committed intake reads
 * and scores each record with the live TechnologyScoreEngineV3. A missing figure, a disagreement between the two
 * reads or an unlisted document throws.
 *
 * Run from `iips-platform/`:  npx tsx scripts/w11-ev-technology-corpus.ts
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

import { ISSUER_QUALIFICATION_MAPPING_VERSION } from '../src/investment/qualification/types';
import {
  loadTechnologyCalibrationV3,
  TECHNOLOGY_V3_FIELDS,
  type TechnologyV3Metric,
} from '../src/sector-engines/technology/calibration/TechnologyCalibrationV3';
import { TechnologyScoreEngineV3 } from '../src/sector-engines/technology/scoring/TechnologyScoreEngineV3';
import { digestOf } from './lib/w11deGate';
import { technologyMetrics, technologyV3Input } from './lib/w11evTechnologyIntake';

const REPO = resolve(__dirname, '../..');
const INTAKE = 'evidence/real-issuer/W11-EV-TECHNOLOGY-INTAKE';
export const DATASET_PATH = 'docs/integration/artifacts/w11-de-2026-12-04/technology-e06-frozen-dataset.json';

const PERIOD_END: Record<string, string> = { FY24: '2024-03-31', FY25: '2025-03-31', FY26: '2026-03-31' };
/** Every record sits in one band on these two; they stay scored (waiver of 2026-12-23, to 2027-12-23). */
const WAIVED = ['TM-003', 'TM-011'];

export function buildTechnologyDataset() {
  const read = (name: string): any => JSON.parse(readFileSync(resolve(REPO, INTAKE, name), 'utf8'));
  const extraction = read('technology-extraction.json');
  const worksheet = read('technology-intake-worksheet.json');
  const files = new Map<string, any>([...worksheet.expectedFiles, ...worksheet.releaseFiles].map((file: any) => [file.fileName, file]));
  const calibration = loadTechnologyCalibrationV3();
  const engine = new TechnologyScoreEngineV3(calibration);
  const families = Object.keys(TECHNOLOGY_V3_FIELDS) as TechnologyV3Metric[];
  const bands = new Map(families.map((family) => [family, new Set<number>()]));

  const slate = worksheet.primaryIssuers.flatMap((issuer: any) => issuer.fiscalYears.map((year: string) => `TECH-${issuer.nseSymbol}-${year}`));
  if (extraction.records.map((r: any) => r.slotId).sort().join() !== slate.sort().join()) throw new Error('records do not match the issuer slate');

  let compared = 0;
  const records = extraction.records.map((record: any) => {
    const [, symbol, fiscalYear] = record.slotId.split('-');
    const recordId = `${symbol}-${fiscalYear}`;
    const issuer = worksheet.primaryIssuers.find((entry: any) => entry.nseSymbol === symbol);
    const price = extraction.closingPrices[symbol][fiscalYear];
    if (price.isin !== record.identity.isin) throw new Error(`${recordId}: ISIN differs from the price file`);

    if (record.reads.length !== 2) throw new Error(`${recordId}: expected two reads`);
    const [figures, second] = record.reads.map((entry: any) => entry.values);
    for (const field of new Set([...Object.keys(figures), ...Object.keys(second)])) {
      if (figures[field]?.presence !== second[field]?.presence || figures[field]?.value !== second[field]?.value) {
        throw new Error(`${recordId} ${field}: the two reads differ`);
      }
      if (figures[field].presence === 'PRESENT') compared += 1;
    }

    const documents = [
      `TECH-${recordId}.pdf`,
      price.document,
      ...Object.values<any>(figures).flatMap((cell) => [cell.document, ...(cell.quarters ?? []).map((quarter: any) => quarter.document)]),
    ].filter((name) => name !== undefined);

    const input = technologyV3Input(technologyMetrics(record, extraction.closingPrices));
    const result = engine.score(input);
    for (const family of families) bands.get(family)!.add(engine.band(family, input[TECHNOLOGY_V3_FIELDS[family]] as number));

    /* Sensitivity only: the same record with the printed exceptional charge added back to profit. */
    let excludingExceptionalItems = null;
    if (figures.exceptionalItem.presence === 'PRESENT') {
      const adjusted = structuredClone(record);
      adjusted.reads[0].values.profitBeforeTax.value += figures.exceptionalItem.value;
      const without = engine.score(technologyV3Input(technologyMetrics(adjusted, extraction.closingPrices)));
      excludingExceptionalItems = { chargeAddedBack: figures.exceptionalItem.value, composite: without.composite, verdict: without.verdict };
    }

    return {
      recordId,
      issuer: issuer.issuer,
      identity: { isin: record.identity.isin, nseSymbol: symbol },
      fiscalYear,
      periodEnd: PERIOD_END[fiscalYear],
      statementScope: 'CONSOLIDATED',
      subSegment: result.subsegment,
      documents: [...new Set(documents)].map((name) => {
        const file = files.get(name);
        if (!/^[0-9a-f]{64}$/.test(file?.sha256 ?? '')) throw new Error(`${recordId}: ${name} is not a hashed file`);
        return { file: name, sha256: file.sha256 };
      }),
      figures,
      price: { close: price.close, tradeDate: price.date },
      inputs: Object.fromEntries(families.map((family) => [family, input[TECHNOLOGY_V3_FIELDS[family]]])),
      upperBoundInputs: figures.topTenCustomersPct.presence === 'UPPER_BOUND' ? ['TM-010'] : [],
      notApplicableFields: result.notApplicableFields,
      pillars: result.pillars,
      omittedPillars: result.omittedPillars,
      composite: result.composite,
      verdict: result.verdict,
      overridesApplied: result.overridesApplied,
      sensitivity: { excludingExceptionalItems },
    };
  });

  /* A family is exercised when two records fall on different sides of one of its thresholds. */
  const bandFamiliesExercised = families.filter((family) => bands.get(family)!.size > 1);
  if (bandFamiliesExercised.join() !== families.filter((family) => !WAIVED.includes(family)).join()) {
    throw new Error(`band families exercised on both sides: ${bandFamiliesExercised.join(', ')}`);
  }

  const body = {
    datasetId: 'technology-e06-frozen-dataset',
    status: 'FROZEN',
    frozenAt: '2026-12-23',
    engineId: 'sector.technology',
    engineVersion: '3.0.0',
    calibrationVersion: calibration.version,
    mappingVersion: ISSUER_QUALIFICATION_MAPPING_VERSION,
    authority: 'User decisions of 2026-12-23 (tracker 16.663-16.665)',
    source: {
      directory: INTAKE,
      files: ['technology-extraction.json', 'technology-intake-worksheet.json'],
      rawFiles: { branch: worksheet.corpusStatus.rawFiles.branch, commit: worksheet.corpusStatus.rawFiles.commit },
    },
    formulas: {
      ebitda: 'reported profit before tax + finance costs + depreciation and amortisation',
      debt: 'current and non-current borrowings and lease liabilities',
      enterpriseValue: 'close x shares + debt - cash - current investments + non-controlling interest + preference capital - associates and joint ventures',
      'TM-001': '100 x EBITDA / revenue from operations',
      'TM-002': 'growth of revenue from operations over the prior year, %',
      'TM-003': 'debt / EBITDA',
      'TM-004': 'enterprise value / EBITDA',
      'TM-005': '100 x (operating cash flow - capital expenditure) / market capitalisation',
      'TM-008': '100 x (1 - cost of sales / revenue from operations), cost as the company prints it',
      'TM-010': 'share of revenue from the ten largest customers, %',
      'TM-011': '100 x capital expenditure / revenue from operations',
    },
    bandFamiliesExercised,
    waivedBandFamilies: WAIVED,
    audit: {
      reader: 'agent',
      independent: false,
      samplePercent: 100,
      agreementPercent: 100,
      figuresCompared: compared,
      method: 'Every printed figure was read twice: from the page, then by a script that finds the row label. Both reads were made by the same agent.',
    },
    limitations: [
      'The audit is the same agent checking its own read. As a check against other documents, 70 of 72 FY24 and FY25 figures match the next annual report; the two that differ are Persistent FY24 cash flow lines it later re-presented, and neither version moves a band.',
      'TM-003 and TM-011 are scored, but every record sits in their best band, so their thresholds are untested (waiver to 2027-12-23).',
      'TM-010 for Tech Mahindra FY25 and FY26 is an upper bound worked out from printed quarterly shares, not a printed yearly figure. Any share from 10 to 25 scores the same.',
      'recurringRevenuePct and nrr are NOT_APPLICABLE by ruling B1 of 2026-12-21 for IT services companies that do not disclose them. HCLTech prints subscription revenue for its software arm only.',
      'HCLTech sells software products: 9.2 % of FY26 revenue from external customers (annual report p428). It is scored as one IT services company.',
      'EBITDA includes one-time charges. The four FY26 records carry the score without them.',
      'TM-008 follows each company\'s own cost line: Infosys includes depreciation and the other three do not. Moving their depreciation into cost changes no band. HCLTech FY26 would fall just below 30 only if its one-time labour-code charge were added to cost as well.',
      'Tech Mahindra share counts exclude 94,235,629 shares held by its benefit trust. Counting them would move FY25 TM-004 and TM-005 into other bands.',
    ],
    records,
  };
  return { ...body, digest: digestOf(body) };
}

if (require.main === module) {
  const dataset = buildTechnologyDataset();
  writeFileSync(resolve(REPO, DATASET_PATH), `${JSON.stringify(dataset, null, 1)}\n`);
  console.log(`dataset ${dataset.digest} (${dataset.records.length} records, ${dataset.audit.figuresCompared} figures read twice)`);
  for (const r of dataset.records) {
    const without = r.sensitivity.excludingExceptionalItems;
    console.log(`  ${r.recordId.padEnd(16)} ${String(r.composite).padStart(5)} ${r.verdict.padEnd(11)}${without ? ` without one-time charge ${without.composite} ${without.verdict}` : ''}`);
  }
}
