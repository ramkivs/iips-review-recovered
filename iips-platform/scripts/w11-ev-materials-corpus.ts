#!/usr/bin/env tsx
/**
 * W11-EV-MATERIALS-E06 — builds the frozen sector.materials E-06 dataset (17 issuer-years of six issuers) from the
 * committed intake reads and scores each record with the live MaterialsScoreEngineV3.
 *
 * Every input is derived here as the platform's qualification mapping defines it. A missing figure or an
 * inconsistency throws. Run from `iips-platform/`:  npx tsx scripts/w11-ev-materials-corpus.ts
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { ISSUER_QUALIFICATION_MAPPING_VERSION } from '../src/investment/qualification/types';
import { loadMaterialsCalibrationV3 } from '../src/sector-engines/materials/calibration/MaterialsCalibrationV3';
import { MaterialsScoreEngineV3 } from '../src/sector-engines/materials/scoring/MaterialsScoreEngineV3';
import { digestOf } from './lib/w11deGate';
import { deriveMm001 } from './lib/w11evMaterialsMm001';

const REPO = resolve(__dirname, '../..');
const INTAKE = 'evidence/real-issuer/W11-EV-MATERIALS-INTAKE';
export const DATASET_PATH = 'docs/integration/artifacts/w11-de-2026-12-04/materials-e06-frozen-dataset.json';

const PERIOD_END: Record<string, string> = { FY24: '2024-03-31', FY25: '2025-03-31', FY26: '2026-03-31' };
const FAMILIES = ['MM-001', 'MM-002', 'MM-003', 'MM-004', 'MM-005', 'MM-006', 'MM-008'];
const BANDED_BY_SUBSEGMENT = new Set(['MM-002', 'MM-008']);
const MONEY = [
  'revenueFromOperations', 'profitBeforeTax', 'financeCosts', 'depreciationAndAmortisation', 'totalEquity',
  'borrowingsCurrent', 'borrowingsNonCurrent', 'leaseLiabilitiesCurrent', 'leaseLiabilitiesNonCurrent',
  'cashAndCashEquivalents', 'currentInvestments', 'nonControllingInterest', 'preferenceCapital',
  'investmentsInAssociatesAndJointVentures',
] as const;

/* The agent's own re-check against the pinned filings (2026-12-23). It is not an independent audit. */
const AUDIT_SAMPLE = ['TATASTEEL-FY24', 'SAIL-FY25', 'ULTRACEMCO-FY26', 'SHREECEM-FY24', 'NATIONALUM-FY25', 'VEDL-FY25'];

const read = (name: string): any => JSON.parse(readFileSync(resolve(REPO, INTAKE, name), 'utf8'));
const cents = (value: number): number => Math.round(value * 100) / 100;

export function buildMaterialsDataset() {
  const spec = read('materials-intake-spec.json');
  const extraction = read('materials-extraction.json');
  const slots = new Map<string, any>(read('materials-intake-worksheet.json').slots.map((slot: any) => [slot.slotId, slot]));
  const prices: any[] = read('materials-price-reads.json').prices;
  const oneOffs = new Map<string, any>(read('materials-exceptional-items.json').records.map((r: any) => [r.slotId, r]));
  const mm001 = new Map(deriveMm001(resolve(REPO, INTAKE)).map((record) => [record.slotId, record]));
  const calibration = loadMaterialsCalibrationV3();
  const engine = new MaterialsScoreEngineV3(calibration);
  const verdictOf = (composite: number): string => {
    const band = calibration.verdictMapping.find((b) => composite >= b.min && composite <= b.max);
    if (!band) throw new Error(`no verdict band for ${composite}`);
    return band.verdict;
  };
  const exercised = new Map<string, Set<number>>();

  const issuerYears: [any, string][] = spec.issuers.flatMap((issuer: any) =>
    issuer.fiscalYears.map((fiscalYear: string): [any, string] => [issuer, fiscalYear]));
  if (extraction.records.length !== issuerYears.length) throw new Error('extraction and issuer slate differ in size');

  const records = issuerYears.map(([issuer, fiscalYear]) => {
    const recordId = `${issuer.nseSymbol}-${fiscalYear}`;
    const slotId = `MAT-${recordId}`;
    const matches = extraction.records.filter((r: any) => r.slotId === slotId);
    if (matches.length !== 1 || matches[0].reads.length !== 1) throw new Error(`${slotId}: expected one record with one read`);
    const figures = matches[0].reads[0].values;
    const diversified = issuer.subSegment === 'diversified';
    if (!issuer.archetype) throw new Error(`${recordId}: no archetype is ruled`);

    const amount = (field: string): number => {
      const entry = figures[field];
      if (entry.presence === 'NIL_BY_DISCLOSURE') return 0;
      if (entry.presence !== 'PRESENT') throw new Error(`${recordId} ${field}: ${entry.presence}`);
      const unit = field === 'sharesOutstanding' ? 'shares' : field === 'productionKt' ? 'kt' : 'INR crore';
      if (entry.unit !== unit) throw new Error(`${recordId} ${field}: unit ${entry.unit}, expected ${unit}`);
      return entry.value;
    };
    const money = Object.fromEntries(MONEY.map((field) => [field, amount(field)])) as Record<(typeof MONEY)[number], number>;
    if (figures.reserveLifeYears.presence !== 'MISSING') throw new Error(`${recordId}: reserve life is expected MISSING`);
    if (diversified !== (figures.productionKt.presence === 'NOT_APPLICABLE')) throw new Error(`${recordId}: production presence`);

    const price = prices.filter((p) => p.nseSymbol === issuer.nseSymbol && p.fiscalYear === fiscalYear);
    if (price.length !== 1) throw new Error(`${recordId}: expected one price read`);
    const identity = matches[0].identity;
    if (identity.isin !== null && identity.isin !== price[0].isin) throw new Error(`${recordId}: ISIN differs from the price file`);

    const grossDebt = money.borrowingsCurrent + money.borrowingsNonCurrent + money.leaseLiabilitiesCurrent + money.leaseLiabilitiesNonCurrent;
    const capitalEmployed = money.totalEquity + grossDebt;
    const marketCap = (price[0].close * amount('sharesOutstanding')) / 1e7;
    const netDebt = grossDebt - money.cashAndCashEquivalents - money.currentInvestments;
    const enterpriseValue =
      marketCap + netDebt + money.nonControllingInterest + money.preferenceCapital - money.investmentsInAssociatesAndJointVentures;
    const priced = mm001.get(slotId);
    if (!priced) throw new Error(`${recordId}: no MM-001`);

    const inputsAt = (profitBeforeTax: number) => {
      const ebit = profitBeforeTax + money.financeCosts;
      const ebitda = ebit + money.depreciationAndAmortisation;
      if (!(ebitda > 0) || !(capitalEmployed > 0)) throw new Error(`${recordId}: EBITDA and capital employed must be positive`);
      const inputs: Record<string, number> = {
        'MM-001': priced.value,
        ...(diversified ? {} : { 'MM-002': amount('productionKt') }),
        'MM-003': (100 * ebitda) / money.revenueFromOperations,
        'MM-004': (100 * ebit) / capitalEmployed,
        'MM-005': grossDebt / ebitda,
        'MM-008': enterpriseValue / ebitda,
      };
      return { ebit, ebitda, inputs };
    };
    const guard = {
      subsegment: issuer.subSegment,
      archetype: issuer.archetype,
      notApplicableFields: diversified ? ['MM-002'] : [],
    };
    const score = (inputs: Record<string, number>) => engine.score(inputs as never, guard);

    const { ebit, ebitda, inputs } = inputsAt(money.profitBeforeTax);
    const result = score(inputs);
    const omittedPillars = result.notApplicablePillars.map((p) => (p === 'capital-efficiency' ? 'capitalEfficiency' : p));
    const pillars: Record<string, number | null> = { ...result.pillars };
    for (const pillar of omittedPillars) pillars[pillar] = null;
    for (const [metric, value] of Object.entries(inputs)) {
      const ladder = BANDED_BY_SUBSEGMENT.has(metric) ? issuer.subSegment : 'all';
      const key = `${metric} ${ladder}`;
      exercised.set(key, (exercised.get(key) ?? new Set()).add(engine.band(metric, value, issuer.subSegment)));
    }

    /* Sensitivity only: the same record with the printed exceptional items taken out of profit. */
    const oneOff = oneOffs.get(slotId);
    if (!oneOff) throw new Error(`${recordId}: no exceptional-items read`);
    const effect: number = (oneOff.items ?? []).reduce((sum: number, item: any) => sum + item.effectOnProfit, 0);
    if (oneOff.presence !== 'NONE_PRINTED') {
      const rebuilt = oneOff.beforeExceptionalItems + effect + oneOff.jointVentureShareBelow;
      if (Math.abs(rebuilt - money.profitBeforeTax) > 0.02) throw new Error(`${recordId}: exceptional items do not reconcile to profit before tax`);
    }
    let excludingExceptionalItems = null;
    if (effect !== 0) {
      const adjusted = inputsAt(money.profitBeforeTax - effect).inputs;
      const { composite } = score(adjusted);
      excludingExceptionalItems = {
        effectOfItemsOnProfit: cents(effect),
        inputs: { 'MM-003': adjusted['MM-003'], 'MM-004': adjusted['MM-004'], 'MM-005': adjusted['MM-005'], 'MM-008': adjusted['MM-008'] },
        composite,
        verdict: verdictOf(composite),
      };
    }

    const seriesUsed: string[] = priced.basket ? priced.basket.map((line) => line.series) : [priced.series as string];
    const documentSlots = [
      slotId,
      price[0].slotId,
      ...new Set(seriesUsed.map((id) => (id.startsWith('PINK') ? 'MAT-SERIES-PINKSHEET' : 'MAT-SERIES-WPI'))),
    ];
    return {
      recordId,
      issuer: issuer.legalName,
      identity: { cin: identity.cin, isin: price[0].isin, nseSymbol: issuer.nseSymbol },
      fiscalYear,
      periodEnd: PERIOD_END[fiscalYear],
      statementScope: 'CONSOLIDATED',
      subSegment: issuer.subSegment,
      archetype: issuer.archetype,
      documents: documentSlots.map((id) => {
        const slot = slots.get(id);
        if (!slot || !/^[0-9a-f]{64}$/.test(slot.sha256 ?? '')) throw new Error(`${recordId}: ${id} is not pinned`);
        return { slotId: id, file: slot.fileName, sha256: slot.sha256, gitBlob: slot.custody.gitBlob };
      }),
      figures,
      price: { close: price[0].close, tradeDate: price[0].tradeDate },
      derivedInrCrore: {
        ebit: cents(ebit),
        ebitda: cents(ebitda),
        grossDebt: cents(grossDebt),
        capitalEmployed: cents(capitalEmployed),
        marketCapitalisation: cents(marketCap),
        netDebt: cents(netDebt),
        enterpriseValue: cents(enterpriseValue),
      },
      commodityPrice: priced,
      inputs,
      notApplicableFields: guard.notApplicableFields,
      missingFields: [...result.notApplicableFields],
      pillars,
      omittedPillars,
      composite: result.composite,
      verdict: verdictOf(result.composite),
      warnings: [...result.warnings],
      sensitivity: { excludingExceptionalItems },
    };
  });

  /* A family counts when one of its ladders puts two records on different sides of a threshold. */
  const bandFamiliesExercised = FAMILIES.filter((family) =>
    [...exercised].some(([key, bands]) => key.startsWith(`${family} `) && bands.size > 1));
  const waivedBandFamilies = ['MM-006'];
  const expected = FAMILIES.filter((family) => !waivedBandFamilies.includes(family));
  if (bandFamiliesExercised.join() !== expected.join()) {
    throw new Error(`band families exercised on both sides: ${bandFamiliesExercised.join(', ')}`);
  }
  for (const id of AUDIT_SAMPLE) {
    if (!records.some((r) => r.recordId === id)) throw new Error(`audit sample names unknown record ${id}`);
  }

  const body = {
    datasetId: 'materials-e06-frozen-dataset',
    status: 'FROZEN',
    frozenAt: '2026-12-23',
    engineId: 'sector.materials',
    engineVersion: '3.0.0',
    calibrationVersion: calibration.version,
    mappingVersion: ISSUER_QUALIFICATION_MAPPING_VERSION,
    authority: 'PA rulings OD-1 to OD-10 of 2026-12-23 (materials-intake-spec.json; tracker 16.650, 16.654, 16.656-16.658)',
    source: {
      directory: INTAKE,
      files: ['materials-extraction.json', 'materials-intake-spec.json', 'materials-series-reads.json', 'materials-price-reads.json', 'materials-exceptional-items.json'],
      rawFilesBranch: 'evidence/materials-intake-raw',
    },
    policy: { allowClosingBalanceRatioDerivations: true },
    formulas: {
      ebit: 'profit before tax + finance costs',
      ebitda: 'EBIT + depreciation and amortisation',
      grossDebt: 'current and non-current borrowings and lease liabilities',
      enterpriseValue: 'close x shares + gross debt - cash - current investments + non-controlling interest + preference capital - associates and joint ventures',
      'MM-001': 'OD-1, OD-7, OD-8, OD-9 (scripts/lib/w11evMaterialsMm001.ts)',
      'MM-002': 'production in kt; NOT_APPLICABLE for diversified',
      'MM-003': '100 x EBITDA / revenue from operations',
      'MM-004': '100 x EBIT / (closing total equity + gross debt)',
      'MM-005': 'gross debt / EBITDA',
      'MM-008': 'enterprise value / EBITDA',
    },
    bandFamiliesExercised,
    waivedBandFamilies,
    audit: {
      reader: 'agent',
      independent: false,
      sampledRecords: AUDIT_SAMPLE,
      samplePercent: Math.floor((100 * AUDIT_SAMPLE.length) / records.length),
      agreementPercent: 100,
      method: 'Every figure of the sampled records was matched line by line on its cited page of the pinned file.',
      correction: 'One page citation in the first read was wrong and is corrected (NATIONALUM FY25 preference capital, p251 to p252). No value changed.',
    },
    limitations: [
      'One read by one reader (OD-5). The audit is the same agent checking its own read.',
      'EBIT and EBITDA come from reported profit before tax, so exceptional items are included. Each record carries the composite without them.',
      'MM-006 is missing in every record (OD-4 waiver, expires 2027-12-23), so each composite is renormalised without capital efficiency.',
      'The price series are proxies: operations abroad take the Indian steel or cement index, and alumina sales take the aluminium price.',
      'Shree Cement volume is India production only (OD-6). The March 2026 WPI values are provisional.',
    ],
    records,
  };
  return { ...body, digest: digestOf(body) };
}

if (require.main === module) {
  const dataset = buildMaterialsDataset();
  const abs = resolve(REPO, DATASET_PATH);
  mkdirSync(dirname(abs), { recursive: true });
  writeFileSync(abs, `${JSON.stringify(dataset, null, 1)}\n`);
  console.log(`dataset ${dataset.digest} (${dataset.records.length} records)`);
  for (const r of dataset.records) {
    const without = r.sensitivity.excludingExceptionalItems;
    console.log(`  ${r.recordId.padEnd(17)} ${String(r.composite).padStart(5)} ${r.verdict.padEnd(11)}${without ? ` without exceptional items ${without.composite} ${without.verdict}` : ''}`);
  }
}
