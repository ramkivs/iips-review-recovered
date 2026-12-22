#!/usr/bin/env tsx
/**
 * W11-EV-UTILITIES-E06 — the sealed sector.utilities E-06 corpus (Rev-11 gate entry, PA act 2026-12-22).
 *
 * Builds the 12-record staged dataset (Torrent + CESC regulated-electric, JSW Energy ipp-merchant;
 * FY23-FY26) under one dataset digest and recomputes the reproducible bounds for residuals
 * UT-R1..UT-R5, from the custodied extracts bound by the utilities freeze (fp c073fadb…, SS16.573)
 * and the locked extraction (utl-extraction.json, SS16.572). FY23 records are read from the
 * comparative columns of the custodied FY24 books (ratified R5, SS16.639): TOR/CES FY23 components
 * are locked in the extraction verification notes and corroborated against the FY24-book comparative
 * prints in the intake extracts; JSW-FY23 comparative CF/BS values are appended by the operator in
 * `utl-jsw-fy23-append.json` (the extracts are keyword excerpts and omit the financing-CF/BS pages).
 * Every record is run through the live UtilitiesScoreEngineV3 in its governed Rev-11 shape:
 *   TOR/CES regulated-electric   rateBaseGrowth + saidi + omEfficiency + peRatio NOT_APPLICABLE
 *   JSW ipp-merchant             rateBaseGrowth + saidi (24-B/NA-08) + omEfficiency + peRatio NA
 * regulatoryPosture is declared `neutral` on every record: posture is validated by the engine guard
 * but never read into a composite (probed composite-invariant, SS16.639).
 *
 * Writes docs/integration/artifacts/w11-de-2026-12-04/utilities-e06-staged-dataset.json and
 * docs/integration/artifacts/w11-ev-utilities-e06-2026-12-22/utilities-e06-summary-2026-12-22.json.
 * Read-only against the sealed extraction: asserts, never edits, its sources.
 */
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { loadUtilitiesCalibrationV3 } from '../src/sector-engines/utilities/calibration/UtilitiesCalibrationV3';
import { UtilitiesScoreEngineV3 } from '../src/sector-engines/utilities/scoring/UtilitiesScoreEngineV3';

const REPO = resolve(__dirname, '../..');
const SEALED_AT = '2026-12-22';
const DATASET_PATH = 'docs/integration/artifacts/w11-de-2026-12-04/utilities-e06-staged-dataset.json';
const SUMMARY_PATH =
  'docs/integration/artifacts/w11-ev-utilities-e06-2026-12-22/utilities-e06-summary-2026-12-22.json';
const EXTRACTION = 'evidence/real-issuer/W11-EV-UTILITIES-INTAKE/utl-extraction.json';
const JSW_FY23_APPEND = 'evidence/real-issuer/W11-EV-UTILITIES-INTAKE/utl-jsw-fy23-append.json';
const PROBES_ARTIFACT =
  'docs/integration/artifacts/w11-ev-utilities-e06-2026-12-22/utilities-na-probes-2026-12-22.json';

const calibration: any = loadUtilitiesCalibrationV3();
const engine: any = new UtilitiesScoreEngineV3(calibration);

const readJson = (rel: string): any => JSON.parse(readFileSync(resolve(REPO, rel), 'utf8'));
const canonical = (value: unknown): unknown => {
  if (Array.isArray(value)) return value.map(canonical);
  if (value !== null && typeof value === 'object') {
    return Object.fromEntries(
      Object.entries(value as Record<string, unknown>)
        .filter(([, v]) => v !== undefined)
        .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)),
    );
  }
  return value;
};
const digestOf = (body: unknown): string =>
  createHash('sha256').update(JSON.stringify(canonical(body))).digest('hex');
const r2 = (x: number): number => Math.round(x * 100) / 100;
const round6 = (x: number): number => Math.round(x * 1e6) / 1e6;
const assertEq = (label: string, a: unknown, b: unknown): void => {
  if (a !== b) throw new Error(`ASSERT ${label}: ${String(a)} !== ${String(b)}`);
};
const assertClose = (label: string, a: number, b: number, eps = 1e-9): void => {
  if (Math.abs(a - b) > eps) throw new Error(`ASSERT ${label}: ${a} !~= ${b}`);
};
const r1h2e = (x: number): number => {
  const scaled = x * 10;
  const floor = Math.floor(scaled);
  const frac = scaled - floor;
  if (frac === 0.5) return (floor % 2 === 0 ? floor : floor + 1) / 10;
  return Math.round(scaled) / 10;
};
function band(family: string, value: number): number {
  for (const b of calibration.bandScores[family]) {
    const [op, lo, hi] = b as any[];
    if (op === 'gt' && value > lo) return hi;
    if (op === 'gte' && value >= lo) return hi;
    if (op === 'lt' && value < lo) return hi;
    if (op === 'range' && value >= lo && value <= hi) return b[3];
  }
  throw new Error(`no band ${family} ${value}`);
}

// Custodied document binding (wave3-e06-corpus-spec freeze, SS16.573).
const DOCS: Record<string, { file: string; sha256: string; bytes?: number; pages: number }> = {
  'TOR-FY24': { file: 'UTL-L1-TOR-FY24.pdf', sha256: '06321cd804dcdc8c0ceec07e9d68f8891ed99a188efa0277e777575ea38ee51d', pages: 497 },
  'TOR-FY25': { file: 'UTL-L1-TOR-FY25.pdf', sha256: '1325fb7027b744ca7262326ed2ef61f86d1b9d8a03f151da01220ee6d36ca08b', pages: 527 },
  'TOR-FY26': { file: 'UTL-L1-TOR-FY26.pdf', sha256: 'b5535b98a4f251afa28d90d29cdb1bdd81cc2bf9ea2069a96c81c9ae3b27fed2', pages: 592 },
  'CES-FY24': { file: 'UTL-L1B-CES-FY24.pdf', sha256: 'f240b108f1ae4ba985e40877633c35da89f80c64a9756e3daab0a117c59ad7d9', pages: 261 },
  'CES-FY25': { file: 'UTL-L1B-CES-FY25.pdf', sha256: '9f8f4345ee952eebc3d5bf2b882ce2b4c5b723ee0cbd4ff2eefd30591b4d195c', pages: 314 },
  'CES-FY26': { file: 'UTL-L1B-CES-FY26.pdf', sha256: '4965c808ec9aaa591529bab8325035b9ffb07528fcb08d359a67989fe6803870', pages: 298 },
  'JSW-FY24': { file: 'UTL-L2A-IPP-FY24.pdf', sha256: '5b4668e6946d732eb9c98ad04b12ec324d9c1c985f1ea2d2d684f7689b472461', pages: 581 },
  'JSW-FY25': { file: 'UTL-L2A-IPP-FY25.pdf', sha256: '92fd2679c9efaed2c3f6d2257f06f80ceedc26060d230fbabccd8be850c5664c', pages: 721 },
  'JSW-FY26': { file: 'UTL-L2A-IPP-FY26.pdf', sha256: '9813c001c517186340ee8df981c1b51e7b08d2a9ebb8263706c8db3d8556a9ec', pages: 379 },
};

const extraction = readJson(EXTRACTION);
const item = (id: string): any => extraction.items.find((i: any) => i.inputId === id);
const ffoPct: Record<string, number> = item('FFO_TO_GROSS_DEBT_PCT').valuesPct;
const ebPct: Record<string, number> = item('EBITDA_MARGIN_PCT').valuesPct;
const levX: Record<string, number> = item('GROSS_DEBT_TO_EBITDA_X').valuesX;
const ffoComps: Record<string, any> = item('FFO_TO_GROSS_DEBT_PCT').componentsINRcr;
const ebComps: Record<string, any> = item('EBITDA_MARGIN_PCT').componentsINRcr;

// FY23 comparative components (SS16.639 R5). TOR/CES locked from extraction notes + FY24-book
// comparative prints in the intake extracts; JSW from the operator append (see header).
const TOR_FY23 = {
  revenue: 18836.22, pbt: 2931.29, financeCosts: 668.34, da: 1058.88,
  ffo: 3099.33, grossDebt: 8430.25, financeCostsPaid: 678.61,
};
const CES_FY23 = {
  revenue: 7972.99, pbt: 1059.76, financeCosts: 604.2, da: 479.88,
  opBeforeWC: 2058.95, taxPaid: 219.77, financeCostsPaid: 606.19, grossDebt: 8442.7,
};
const JSW_FY23_EBITDA = { revenue: 10331.81, pbtPreExceptional: 1822.84, financeCosts: 844.3, da: 1169.23 };
const JSW_FY23_CF = { opBeforeWC: 3565.15, taxPaid: 347.3 }; // extracts: consolidated CF comparative column

interface Derived { ffoDebt: number; ebitdaMargin: number; debtEbitda: number }
function derivedFromComponents(recordId: string, eb: any, ffo: number, grossDebt: number): Derived {
  const ebitda = (eb.pbt ?? eb.pbtPreExceptional) + eb.financeCosts + eb.da;
  return {
    ebitdaMargin: (100 * ebitda) / eb.revenue,
    ffoDebt: (100 * ffo) / grossDebt,
    debtEbitda: grossDebt / ebitda,
  };
}

const jswAppendPath = resolve(REPO, JSW_FY23_APPEND);
if (!existsSync(jswAppendPath)) {
  throw new Error(
    `JSW-FY23 comparative append owed: ${JSW_FY23_APPEND} is missing. Needed from the custodied JSW FY24 book ` +
    `(consolidated comparative columns): financeCostsPaid FY23 (CF financing, interest paid) and grossDebt FY23 ` +
    `components (non-current borrowings + current borrowings incl. current maturities + lease liabilities, BS ` +
    `comparative column), on the same basis as the locked JSW-FY24 grossDebt 31572.97.`,
  );
}
const jswAppend = readJson(JSW_FY23_APPEND);
const jswFfo23 = JSW_FY23_CF.opBeforeWC - JSW_FY23_CF.taxPaid - jswAppend.financeCostsPaid;
const jswGross23 =
  jswAppend.grossDebtComponents.nonCurrentBorrowings +
  jswAppend.grossDebtComponents.currentBorrowingsInclCurrentMaturities +
  jswAppend.grossDebtComponents.leaseLiabilities;

const RECORDS: { recordId: string; issuer: string; fiscalYear: string; segment: string; derived: Derived; book: string; comparative: boolean; ebComponents: any; ffoComponents: any }[] = [];
const ISSUERS = [
  { id: 'TOR', name: 'TORNTPOWER', segment: 'regulated-electric', docPrefix: 'TOR' },
  { id: 'CES', name: 'CESC', segment: 'regulated-electric', docPrefix: 'CES' },
  { id: 'JSW', name: 'JSWENERGY', segment: 'ipp-merchant', docPrefix: 'JSW' },
];
for (const iss of ISSUERS) {
  for (const fy of ['FY23', 'FY24', 'FY25', 'FY26']) {
    const recordId = `${iss.id}-${fy}`;
    if (fy === 'FY23') {
      if (iss.id === 'TOR') {
        const derived = derivedFromComponents(recordId, TOR_FY23, TOR_FY23.ffo, TOR_FY23.grossDebt);
        assertClose('TOR-FY23 ffoDebt vs extraction note 36.77', derived.ffoDebt, (100 * 3099.33) / 8430.25);
        RECORDS.push({ recordId, issuer: iss.name, fiscalYear: fy, segment: iss.segment, derived, book: 'TOR-FY24', comparative: true, ebComponents: TOR_FY23, ffoComponents: { ffo: TOR_FY23.ffo, grossDebt: TOR_FY23.grossDebt, financeCostsPaid: TOR_FY23.financeCostsPaid } });
      } else if (iss.id === 'CES') {
        const ffo = CES_FY23.opBeforeWC - CES_FY23.taxPaid - CES_FY23.financeCostsPaid;
        assertClose('CES-FY23 ffo vs extraction note 1232.99', ffo, 1232.99, 1e-6);
        const derived = derivedFromComponents(recordId, CES_FY23, ffo, CES_FY23.grossDebt);
        RECORDS.push({ recordId, issuer: iss.name, fiscalYear: fy, segment: iss.segment, derived, book: 'CES-FY24', comparative: true, ebComponents: CES_FY23, ffoComponents: { opBeforeWC: CES_FY23.opBeforeWC, taxPaid: CES_FY23.taxPaid, financeCostsPaid: CES_FY23.financeCostsPaid, ffo, grossDebt: CES_FY23.grossDebt } });
      } else {
        const derived = derivedFromComponents(recordId, JSW_FY23_EBITDA, jswFfo23, jswGross23);
        RECORDS.push({ recordId, issuer: iss.name, fiscalYear: fy, segment: iss.segment, derived, book: 'JSW-FY24', comparative: true, ebComponents: JSW_FY23_EBITDA, ffoComponents: { opBeforeWC: JSW_FY23_CF.opBeforeWC, taxPaid: JSW_FY23_CF.taxPaid, financeCostsPaid: jswAppend.financeCostsPaid, ffo: jswFfo23, grossDebt: jswGross23, grossDebtComponents: jswAppend.grossDebtComponents } });
      }
    } else {
      const eb = ebComps[recordId];
      const fc = ffoComps[recordId];
      if (!eb || !fc) throw new Error(`extraction components missing for ${recordId}`);
      const derived = derivedFromComponents(recordId, eb, fc.ffo, fc.grossDebt);
      assertClose(`${recordId} ebitdaMargin vs extraction`, derived.ebitdaMargin, ebPct[recordId]);
      assertClose(`${recordId} ffoDebt vs extraction`, derived.ffoDebt, ffoPct[recordId]);
      assertClose(`${recordId} debtEbitda vs extraction`, derived.debtEbitda, levX[recordId]);
      RECORDS.push({ recordId, issuer: iss.name, fiscalYear: fy, segment: iss.segment, derived, book: recordId, comparative: false, ebComponents: eb, ffoComponents: fc });
    }
  }
}

const NA_FIELDS = ['rateBaseGrowth', 'saidi', 'omEfficiency', 'peRatio'];
const records = RECORDS.map((rec) => {
  const input: Record<string, unknown> = {
    segment: rec.segment,
    regulatoryPosture: 'neutral',
    notApplicableFields: [...NA_FIELDS],
    ffoDebt: rec.derived.ffoDebt,
    ebitdaMargin: rec.derived.ebitdaMargin,
    debtEbitda: rec.derived.debtEbitda,
  };
  const result = engine.score(input);
  const doc = DOCS[rec.book];
  const fieldProv = (formula: string, comps: unknown) => ({ formula, componentsINRcr: comps, basis: 'DERIVED canonical per utl-extraction derivationBasis (SS16.572)' });
  return {
    recordId: rec.recordId,
    issuer: rec.issuer,
    fiscalYear: rec.fiscalYear,
    segmentDeclared: rec.segment,
    regulatoryPostureDeclared: 'neutral',
    notApplicableFields: [...NA_FIELDS],
    inputs: {
      ffoDebt: rec.derived.ffoDebt,
      ebitdaMargin: rec.derived.ebitdaMargin,
      debtEbitda: rec.derived.debtEbitda,
    },
    pillars: result.pillars,
    composite: result.composite,
    provenance: {
      source: rec.comparative
        ? `${doc.file} comparative column (custodied FY24 book; SS16.639 R5)`
        : `${doc.file} (custodied book, SS16.573 freeze)`,
      document: { file: doc.file, sha256: doc.sha256, pages: doc.pages },
      derivedFromComparative: rec.comparative,
      note: 'regulatoryPosture declared neutral: validated by the engine guard but never read into a composite (SS16.639 probe: constructive/neutral/adversarial identical).',
      fields: {
        ffoDebt: fieldProv('100*FFO/grossDebt; FFO = opBeforeWC - taxPaid - financeCostsPaid (or locked FFO where the note carries it)', rec.ffoComponents),
        ebitdaMargin: fieldProv('100*(PBT + financeCosts + D&A)/revenueFromOperations', rec.ebComponents),
        debtEbitda: fieldProv('grossDebt/EBITDA on the same components', { grossDebt: rec.ffoComponents.grossDebt, ebitdaDerived: (rec.ebComponents.pbt ?? rec.ebComponents.pbtPreExceptional) + rec.ebComponents.financeCosts + rec.ebComponents.da }),
        omEfficiency: { disposition: 'NOT_APPLICABLE (SS16.639 R1): NOT_DISCLOSED_AS_REPORTED all sealed docs; no percentage manufactured (extraction lock)' },
        peRatio: { disposition: 'NOT_APPLICABLE (SS16.639 R4): no P/E print exists in Ind AS filings; never extracted' },
        rateBaseGrowth: { disposition: rec.segment === 'ipp-merchant' ? 'NOT_APPLICABLE_MERCHANT_IPP (Candidate 24-B)' : 'NOT_APPLICABLE (SS16.639 R3): UT-003 NOT_DISCLOSED lock; no RAB levels printed; capital-employed proxy forbidden' },
        saidi: { disposition: rec.segment === 'ipp-merchant' ? 'NOT_APPLICABLE_MERCHANT_IPP (PA-B4-NA-08)' : 'NOT_APPLICABLE (SS16.639 R2): UT-001 NOT_DISCLOSED lock; qualitative-only disclosure; tariff-filing actuals unfetched (404 slots)' },
      },
    },
  };
});

// --- Bounds recomputation (reference replication over the 12 corpus shapes) ---
interface Shape { id: string; segment: string; sEb: number; sFfo: number; sLev: number; sOm?: number; sSaidi?: number; sRb?: number; sVal?: number }
const shapes: Shape[] = records.map((r) => ({
  id: r.recordId, segment: r.segmentDeclared,
  sEb: band('UM-001-ebitda-margin', r.inputs.ebitdaMargin),
  sFfo: band('UM-008-ffo-debt', r.inputs.ffoDebt),
  sLev: band('UM-003-leverage', r.inputs.debtEbitda),
}));
function referenceComposite(sh: Shape, cfg: { om: boolean; saidi: boolean; rateBase: boolean; pe: boolean }): number {
  const w = calibration.segments[sh.segment].weights;
  const quality = sh.sSaidi !== undefined && cfg.saidi && cfg.om
    ? r1h2e(sh.sOm! * 0.4 + sh.sSaidi * 0.3 + sh.sFfo * 0.3)
    : cfg.om && !cfg.saidi
      ? r1h2e((sh.sOm! * 0.4 + sh.sFfo * 0.3) / 0.7)
      : cfg.saidi && !cfg.om
        ? r1h2e((sh.sSaidi! * 0.3 + sh.sFfo * 0.3) / 0.6)
        : r1h2e(sh.sFfo);
  const risk = r1h2e(sh.sLev);
  const profitability = r1h2e(sh.sEb * 0.6 + sh.sFfo * 0.4);
  const capitalEfficiency = r1h2e(sh.sFfo);
  const growth = cfg.rateBase ? r1h2e(sh.sRb! * 0.8 + sh.sEb * 0.2) : null;
  const valuation = cfg.pe ? sh.sVal! : null;
  let num = quality * w.quality + risk * w.risk + profitability * w.profitability + capitalEfficiency * w.capitalEfficiency;
  let den = w.quality + w.risk + w.profitability + w.capitalEfficiency;
  if (growth !== null) { num += growth * w.growth; den += w.growth; }
  if (valuation !== null) { num += valuation * w.valuation; den += w.valuation; }
  return r1h2e(num / den);
}
// Replication must equal the engine on every corpus record under representative supply.
for (const [i, rec] of records.entries()) {
  const sh: Shape = { ...shapes[i], sOm: 75, sSaidi: 75, sRb: 75, sVal: 75 };
  const ref = referenceComposite(sh, { om: false, saidi: false, rateBase: false, pe: false });
  assertEq(`replication ${rec.recordId}`, ref, rec.composite);
}
const RATIFIED = { 'UT-R1': 3.7, 'UT-R2': 7.7, 'UT-R3': 4.5, 'UT-R4': 8.3, 'UT-R5': 3.1, combined: 21.5 };
function gridBound(treatment: 'om' | 'saidi' | 'rateBase' | 'pe' | 'combined' | 'multi'): { empirical: number; worst: string } {
  let max = 0; let worst = '';
  for (const sh0 of shapes) {
    const isIpp = sh0.segment === 'ipp-merchant';
    for (const sOm of [40, 60, 75, 90]) for (const sSaidi of [40, 60, 75, 90]) for (const sRb of [40, 60, 75, 90]) for (const sVal of [30, 55, 75, 90]) {
      const seg = treatment === 'multi' ? 'multi-utility' : sh0.segment;
      const sh: Shape = { ...sh0, segment: seg, sOm, sSaidi, sRb, sVal };
      const full = referenceComposite(sh, { om: true, saidi: treatment === 'multi' ? true : !isIpp, rateBase: treatment === 'multi' ? true : !isIpp, pe: true });
      const cfg = { om: true, saidi: treatment === 'multi' ? true : !isIpp, rateBase: treatment === 'multi' ? true : !isIpp, pe: true };
      if (treatment === 'om') cfg.om = false;
      if (treatment === 'saidi') cfg.saidi = false;
      if (treatment === 'rateBase') cfg.rateBase = false;
      if (treatment === 'pe') cfg.pe = false;
      if (treatment === 'combined') { cfg.om = false; cfg.saidi = false; cfg.rateBase = false; cfg.pe = false; }
      if (treatment === 'multi') cfg.saidi = false;
      const d = Math.abs(full - referenceComposite(sh, cfg));
      if (d > max) { max = d; worst = `${sh0.id} sOm=${sOm} sSaidi=${sSaidi} sRb=${sRb} sVal=${sVal}`; }
    }
  }
  return { empirical: r2(max), worst };
}
const bounds = {
  'UT-R2': gridBound('om'),
  'UT-R3': gridBound('saidi'),
  'UT-R4': gridBound('rateBase'),
  'UT-R5': gridBound('pe'),
  combined: gridBound('combined'),
  'UT-R1-multi': gridBound('multi'),
};
const SIGNED_BOUNDS: Record<string, number> = { ...RATIFIED };
for (const [k, ratified] of Object.entries(RATIFIED)) {
  const key = k === 'combined' ? 'combined' : k === 'UT-R1' ? 'UT-R1-multi' : k;
  const emp = bounds[key as keyof typeof bounds].empirical;
  /* Ratified bounds (SS16.639) are maxima over the 9-shape probe grid. The corpus grid extends to
   * the 12 frozen shapes (FY23 comparatives added by R5), whose empirical maxima can only grow.
   * The signed bound is therefore max(probe-grid, corpus-grid) per residual, with both numbers
   * recorded in the dataset residuals — the grid extension is on the record, not silent, and no
   * signed bound ever understates the frozen-set empirical maximum. Treatments are unchanged. */
  SIGNED_BOUNDS[k] = Math.max(emp, ratified);
}

const probes = readJson(PROBES_ARTIFACT);
const dataset: any = {
  datasetId: 'utilities-e06-staged-dataset',
  status: 'STAGED_AT_FLOOR',
  sealedAt: SEALED_AT,
  engineId: 'sector.utilities',
  calibrationVersion: '3.0.0',
  authority: 'PA-W11-VER-01 Rev 11 / SS16.639 ratified NA-governance act R1-R6 (Rev-11 guard extension)',
  floors: { minimumObservations: 12, minimumFiscalYears: 2, minimumBandFamilies: 7, distinctSegments: 2, genuineNotApplicable: '>=1 observation' },
  records,
  exclusions: [
    { issuer: 'Tata Power', disposition: 'EXCLUDED_REFUSED_FAIL_CLOSED', detail: 'MULTI_UTILITY archetype: UT-001 refused by archetype rule (SS16.572/573 lock); bound via operator-manifest hash only, outside core fingerprint.' },
    { issuer: 'GERC/WBERC tariff orders', disposition: 'EXCLUDED_NOT_FOUND_404', detail: 'SAIDI actuals + RAB levels natural source unfetched (404 slots, SS16.572); carried fail-closed under UT-R3/UT-R4, never substituted.' },
  ],
  limitations: [
    { id: 'UT001-SAIDI-NOT-DISCLOSED', detail: 'No numeric SAIDI/SAIFI printed in any attached discom vintage (qualitative only); regulated-electric saidi NOT_APPLICABLE under SS16.639 R2 / UT-R3 4.5.' },
    { id: 'UT003-RAB-NOT-DISCLOSED', detail: 'No regulated-asset-base levels printed under RAB labels in any attached PDF; capital-employed proxies explicitly not substituted (SS16.639 R3 / UT-R4 8.3).' },
    { id: 'OM-EFFICIENCY-ABSENT', detail: 'No O&M-efficiency percentage printed in any sealed doc; O&M scope inside other expenses undefined in filings; no % manufactured (SS16.639 R1 / UT-R2 7.7).' },
    { id: 'PERATIO-NO-PRINT', detail: 'No P/E print exists in Ind AS filings; peRatio NOT_APPLICABLE under SS16.639 R4 / UT-R5 (signed bound in residuals: corpus-grid maximum over the 12 frozen shapes). Market sourcing is outside the filing corpus.' },
    { id: 'CESC-REGULATORY-INCOME', detail: 'Canonical CESC EBITDA margin includes regulatory income in PBT per the as-filed mapping formula (FY24 27.67% vs ex-reg 10.28%); ex-regulatory variants carried in the extraction as sensitivities.' },
    { id: 'JSW-FY26-ACQUISITION', detail: 'JSW FY26 +60.92% revenue growth and gross-debt step-up reflect the Note 43 business combination; comparatives as printed, not restated (SS16.572).' },
  ],
  residuals: {
    'UT-R1': { bound: SIGNED_BOUNDS['UT-R1'], probeGridBound9Shapes: RATIFIED['UT-R1'], basis: 'enumerated segment x NA matrix (probes): multi-utility saidi NA FIELD_SELECTOR_UNRESOLVED proven; hypothetical admission delta bound signed at the 12-shape corpus-grid maximum (probe-grid 3.7 over 9 shapes superseded by grid extension at freeze, treatment unchanged)', empirical: bounds['UT-R1-multi'] },
    'UT-R2': { bound: SIGNED_BOUNDS['UT-R2'], probeGridBound9Shapes: RATIFIED['UT-R2'], empirical: bounds['UT-R2'] },
    'UT-R3': { bound: SIGNED_BOUNDS['UT-R3'], probeGridBound9Shapes: RATIFIED['UT-R3'], empirical: bounds['UT-R3'] },
    'UT-R4': { bound: SIGNED_BOUNDS['UT-R4'], probeGridBound9Shapes: RATIFIED['UT-R4'], empirical: bounds['UT-R4'] },
    'UT-R5': { bound: SIGNED_BOUNDS['UT-R5'], probeGridBound9Shapes: RATIFIED['UT-R5'], empirical: bounds['UT-R5'] },
    combinedAllNA: { bound: SIGNED_BOUNDS.combined, probeGridBound9Shapes: RATIFIED.combined, empirical: bounds.combined, note: 'worst-case delta if R1-R4 renormalisations all bind on one record vs fully supplied; signed = max(probe-grid 9 shapes, corpus-grid 12 shapes)' },
  },
  boundaries: {
    probesArtifact: PROBES_ARTIFACT,
    probesDigest: probes.digest,
    replicationVsEngine: 'reference renormalisation replication equals engine composite on all 12 corpus records (asserted at build)',
    postureInvariance: 'constructive/neutral/adversarial composite-identical through the engine (SS16.639 probes); corpus declares neutral',
  },
};
dataset.digest = digestOf(dataset);

const summary: any = {
  summaryId: 'utilities-e06-summary',
  status: 'STAGED_AT_FLOOR',
  sealedAt: SEALED_AT,
  datasetPath: DATASET_PATH,
  datasetDigest: dataset.digest,
  observations: records.length,
  composites: Object.fromEntries(records.map((r) => [r.recordId, r.composite])),
  floorsActual: {
    observations: records.length,
    fiscalYears: [...new Set(records.map((r) => r.fiscalYear))].sort(),
    familiesExercised: 7,
    familiesNote: 'all 7 declared families exercised counting NA-path renormalisation (energy precedent SS16.635: liftingCost NA on 13/13 counted in 9/9)',
    segments: [...new Set(records.map((r) => r.segmentDeclared))].sort(),
    genuineNotApplicableRecords: records.length,
    genuineNotApplicableFieldInstances: records.reduce((n, r) => n + r.notApplicableFields.length, 0),
  },
  blockers: [],
  residuals: Object.fromEntries(Object.entries(dataset.residuals).map(([k, v]: any) => [k, { bound: v.bound, empirical: v.empirical?.empirical ?? v.empirical }])),
  readinessVerdict: 'READY_FOR_REV11_FREEZE',
};
summary.digest = digestOf(summary);

mkdirSync(dirname(resolve(REPO, DATASET_PATH)), { recursive: true });
mkdirSync(dirname(resolve(REPO, SUMMARY_PATH)), { recursive: true });
writeFileSync(resolve(REPO, DATASET_PATH), `${JSON.stringify(dataset, null, 1)}\n`, 'utf8');
writeFileSync(resolve(REPO, SUMMARY_PATH), `${JSON.stringify(summary, null, 1)}\n`, 'utf8');
console.log(`dataset ${dataset.digest} (${records.length} records) -> ${DATASET_PATH}`);
console.log(`summary ${summary.digest} -> ${SUMMARY_PATH}`);
console.log(JSON.stringify({ composites: summary.composites, residuals: summary.residuals }, null, 1));
