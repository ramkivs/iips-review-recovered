#!/usr/bin/env tsx
/**
 * W11-EV-AUTO-E06 — builds the frozen sector.auto E-06 dataset (12 carmaker company-years) from the printed
 * inputs in `auto-observations.json`, scoring each record with the live AutoScoreEngineV3.
 *
 * Every component must equal the sum of its printed figures, and every derived value is recomputed here.
 * Any mismatch throws. Run from `iips-platform/`:  npx tsx scripts/w11-ev-auto-corpus.ts
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { loadAutoCalibrationV3 } from '../src/sector-engines/auto/calibration/AutoCalibrationV3';
import { AutoScoreEngineV3 } from '../src/sector-engines/auto/scoring/AutoScoreEngineV3';
import { digestOf } from './lib/w11deGate';

const REPO = resolve(__dirname, '../..');
const SOURCE = 'evidence/real-issuer/W11-EV-AUTO-INTAKE/auto-observations.json';
export const DATASET_PATH = 'docs/integration/artifacts/w11-de-2026-12-04/auto-e06-frozen-dataset.json';

const CIN: Record<string, string> = {
  'Hyundai Motor India': 'U29309TN1996PLC035377',
  'Maruti Suzuki': 'L34103DL1981PLC011375',
  'Tata Motors': 'L28920MH1945PLC004520',
  'Atul Auto': 'L54100GJ1986PLC016999',
};

interface Printed { readonly value: number; readonly printed: readonly string[]; readonly file: string; readonly page: string }

const parse = (text: string): number => {
  if (text === 'nil') return 0;
  if (text.endsWith(' million')) return Number(text.replace(' million', '')) * 1e6;
  const n = Number(text.replace(/[(),\s]/g, ''));
  return text.startsWith('(') ? -n : n;
};

export function buildAutoDataset() {
  const source = JSON.parse(readFileSync(resolve(REPO, SOURCE), 'utf8'));
  const engine = new AutoScoreEngineV3(loadAutoCalibrationV3());

  const records = source.rows.map((row: any) => {
    const sum = (name: string): number =>
      (row.inputs[name] ?? []).reduce((total: number, entry: Printed) => {
        const printed = entry.printed.reduce((s, text) => s + parse(text), 0);
        if (!Number.isFinite(printed) || Math.abs(printed - entry.value) > 0.005) {
          throw new Error(`${row.id} ${name}: printed ${entry.printed.join(' + ')} is not ${entry.value}`);
        }
        if (!/^[0-9a-f]{64}$/.test(source.files[entry.file] ?? '')) throw new Error(`${row.id}: no hash for ${entry.file}`);
        return total + entry.value;
      }, 0);

    const revenue = sum('revenue');
    const growthRevenue = revenue - sum('exciseDuty');
    const growthPrior = sum('priorRevenue') - sum('priorExciseDuty');
    const ebitda = sum('profitBeforeTax') + sum('financeCosts') + sum('depreciation');
    const share: readonly Printed[] = row.inputs.marketShare;
    if ((row.shareBasis === 'PRINTED') !== (share.length === 1)) throw new Error(`${row.id}: share basis does not match its inputs`);
    sum('marketShare');

    const inputs = {
      'AU-001': sum('production'),
      'AU-002': (100 * sum('production')) / sum('capacity'),
      'AU-003': (100 * (growthRevenue - growthPrior)) / growthPrior,
      'AU-004': (100 * ebitda) / revenue,
      'AU-005': share.length === 1 ? share[0].value : (100 * share[0].value) / share[1].value,
      'AU-006': (100 * sum('researchAndDevelopment')) / revenue,
      'AU-008': sum('debt') / ebitda,
    };
    const { composite, pillars } = engine.score({ ...inputs } as never, { subSegment: row.segment } as never);
    const files = [...new Set(Object.values(row.inputs as Record<string, Printed[]>).flat().map((entry) => entry.file))].sort();
    return {
      recordId: row.id,
      issuer: row.company,
      cin: CIN[row.company],
      fiscalYear: row.fiscalYear,
      segmentDeclared: row.segment,
      moneyUnit: row.moneyUnit,
      marketShareBasis: row.shareBasis,
      notApplicableFields: [],
      documents: files.map((file) => ({ file, sha256: source.files[file] })),
      components: row.inputs,
      inputs,
      pillars,
      composite,
      notes: row.notes,
    };
  });

  const body = {
    datasetId: 'auto-e06-frozen-dataset',
    status: 'FROZEN',
    frozenAt: '2026-12-23',
    engineId: 'sector.auto',
    calibrationVersion: '3.0.0',
    authority: 'PA-W11-SCORE-09 rulings D1-D12 and the PA first-read rulings of 2026-12-23 (tracker 16.646-16.649)',
    source: { file: SOURCE, rawFiles: `${source.sourceBranch} @ ${source.sourceCommit}` },
    scope: 'Carmakers (oem) only. Supplier scoring is not covered.',
    formulas: {
      'AU-002': '100 x production / capacity',
      'AU-003': '100 x (revenue - prior) / prior, both without excise duty where it was included',
      'AU-004': '100 x (profit before tax + finance costs + depreciation) / revenue',
      'AU-005': 'printed, or 100 x domestic units / industry domestic units from one filing',
      'AU-006': '100 x (expensed + capitalised R&D) / revenue',
      'AU-008': '(borrowings + leases) / (profit before tax + finance costs + depreciation)',
    },
    records,
  };
  return { ...body, digest: digestOf(body) };
}

if (require.main === module) {
  const dataset = buildAutoDataset();
  const abs = resolve(REPO, DATASET_PATH);
  mkdirSync(dirname(abs), { recursive: true });
  writeFileSync(abs, `${JSON.stringify(dataset, null, 1)}\n`);
  console.log(`dataset ${dataset.digest} (${dataset.records.length} records)`);
  for (const r of dataset.records) console.log(`  ${r.recordId.padEnd(13)} ${r.composite}`);
}
