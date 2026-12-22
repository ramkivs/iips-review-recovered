#!/usr/bin/env tsx
/**
 * W11-EV-INSURANCE-E06 — the sealed sector.insurance E-06 corpus (Rev-10 gate entry, PA act 2026-12-22).
 *
 * Builds the 8-record staged dataset (LICI life FY23-FY26 + ICICIGI non-life FY23-FY26) under one
 * dataset digest and computes the reproducible bounds for residuals IN-R1..IN-R4, from the custodied
 * extracts bound by the LIC freeze (fp 042493c8…, SS16.569) and the ICICIGI freezeNonLife
 * (fp 3c4d4f10…, SS16.584). FY23 records are read from the comparative columns of the custodied FY24
 * books (ratified R4) — no new custody, no operator push. Every scored record is run through the live
 * InsuranceScoreEngineV3 in its governed shape:
 *   LIC life      IM-001 NOT_APPLICABLE (R1) — underwriting reads the expense band alone (IN-R3)
 *   ICICIGI gen.  IM-003/IM-004 pair + IM-005 NOT_APPLICABLE (R2) — persistency omitted,
 *                 profitability = bandRoe(9), composite over 0.65 (IN-R4)
 *
 * Writes docs/integration/artifacts/w11-de-2026-12-04/insurance-e06-staged-dataset.json and
 * docs/integration/artifacts/w11-ev-insurance-e06-2026-12-22/insurance-e06-summary-2026-12-22.json.
 * Read-only against the sealed extractions/manifests: asserts, never edits, its sources.
 */
import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { loadInsuranceCalibrationV3 } from '../src/sector-engines/insurance/calibration/InsuranceCalibrationV3';
import { InsuranceScoreEngineV3 } from '../src/sector-engines/insurance/scoring/InsuranceScoreEngineV3';

const REPO = resolve(__dirname, '../..');
const SEALED_AT = '2026-12-22';
const DATASET_PATH = 'docs/integration/artifacts/w11-de-2026-12-04/insurance-e06-staged-dataset.json';
const SUMMARY_PATH =
  'docs/integration/artifacts/w11-ev-insurance-e06-2026-12-22/insurance-e06-summary-2026-12-22.json';
const LIC_EXTRACTION = 'evidence/real-issuer/W11-EV-INSURANCE-INTAKE/lici-extraction.json';
const LIC_MANIFEST = 'evidence/real-issuer/W11-EV-INSURANCE-INTAKE/lici-corpus-manifest.json';
const LIC_FY24_EXTRACT = 'evidence/real-issuer/W11-EV-INSURANCE-INTAKE/lici_fy24_extracts.txt';
const INS_EXTRACTION = 'evidence/real-issuer/W11-EV-INSURANCE-NONLIFE-INTAKE/insnl-extraction.json';
const INS_OPERATOR_MANIFEST =
  'evidence/real-issuer/W11-EV-INSURANCE-NONLIFE-INTAKE/insnl-operator-manifest.json';
const INS_FY24_EXTRACT =
  'evidence/real-issuer/W11-EV-INSURANCE-NONLIFE-INTAKE/insnl_icicigi_fy24_extracts.txt';
const PROBES_ARTIFACT =
  'docs/integration/artifacts/w11-ev-insurance-e06-2026-12-22/insurance-na-probes-2026-12-22.json';

const calibration: any = loadInsuranceCalibrationV3();
const engine: any = new InsuranceScoreEngineV3(calibration);

const readJson = (rel: string): any => JSON.parse(readFileSync(resolve(REPO, rel), 'utf8'));
const readText = (rel: string): string => readFileSync(resolve(REPO, rel), 'utf8');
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
const r1dp = (x: number): number => Math.round(x * 10) / 10;
const assertEq = (label: string, a: unknown, b: unknown): void => {
  if (JSON.stringify(a) !== JSON.stringify(b)) {
    throw new Error(`ASSERT ${label}: ${JSON.stringify(a)} != ${JSON.stringify(b)}`);
  }
};
const assertIncludes = (label: string, haystack: string, needle: string): void => {
  if (!haystack.includes(needle)) throw new Error(`ASSERT ${label}: extract lacks ${JSON.stringify(needle)}`);
};

const licExtraction = readJson(LIC_EXTRACTION);
const licManifest = readJson(LIC_MANIFEST);
const insExtraction = readJson(INS_EXTRACTION);
const insOperator = readJson(INS_OPERATOR_MANIFEST);
const licFy24Extract = readText(LIC_FY24_EXTRACT);
const insFy24Extract = readText(INS_FY24_EXTRACT);
const probes = readJson(PROBES_ARTIFACT);

/* Sealed values (SS16.637 audit; FY24-FY26 tie to the extraction JSONs below, FY23 to the FY24-book
 * comparatives asserted against the custodied extracts). */
const LIC: Record<string, Record<string, number>> = {
  FY23: { 'IM-002': 1.87, 'IM-003': 56682, 'IM-004': 9156, 'IM-005': 77.09, 'IM-007': 15.53 },
  FY24: { 'IM-002': 1.98, 'IM-003': 56970, 'IM-004': 9583, 'IM-005': 77.66, 'IM-007': 15.57 },
  FY25: { 'IM-002': 2.11, 'IM-003': 56828, 'IM-004': 10011, 'IM-005': 74.84, 'IM-007': 12.42 },
  FY26: { 'IM-002': 2.35, 'IM-003': 66961, 'IM-004': 14179, 'IM-005': 74.64, 'IM-007': 11.91 },
};
const ICICIGI: Record<string, Record<string, number>> = {
  FY23: { 'IM-001': 104.5, 'IM-002': 2.51, 'IM-007': 30.0 },
  FY24: { 'IM-001': 103.3, 'IM-002': 2.62, 'IM-007': 30.0 },
  FY25: { 'IM-001': 102.8, 'IM-002': 2.69, 'IM-007': 30.8 },
  FY26: { 'IM-001': 103.4, 'IM-002': 2.67, 'IM-007': 32.0 },
};
const LIC_CONTEXT_EV: Record<string, number | null> = { FY23: null, FY24: 727344, FY25: 776876, FY26: 789185 };

/* Document binding from the sealed manifests (hash-verified custody): FY23 records ride the FY24 book. */
const licDocs = Object.fromEntries(
  (licManifest.documentBinding as any[]).map((d) => [d.fiscalYear, { file: d.file, sha256: d.sha256, bytes: d.bytes, pages: d.pages }]),
);
const insDocFor = (fy: string): any => {
  const bookFy = fy === 'FY23' ? 'FY24' : fy;
  const hit = (insOperator.documents as any[]).find((d) => String(d.worksheetSlotId ?? '').endsWith(bookFy));
  if (!hit) throw new Error(`operator manifest: no document for ${fy}`);
  return hit;
};

/* Cross-check FY24-FY26 sealed values against the extraction JSONs of record. */
const licItem = (field: string): any => licExtraction.items.find((i: any) => i.field === field);
const insItem = (field: string): any => insExtraction.items.find((i: any) => i.field === field);
for (const fy of ['FY24', 'FY25', 'FY26']) {
  assertEq(`LIC IM-002 ${fy}`, licItem('IM-002').values[fy], LIC[fy]['IM-002']);
  assertEq(`LIC IM-003 ${fy}`, licItem('IM-003').values[fy], LIC[fy]['IM-003']);
  assertEq(`LIC IM-004 ${fy}`, licItem('IM-004').values[fy], LIC[fy]['IM-004']);
  assertEq(`LIC IM-007 ${fy}`, licItem('IM-007').values[fy], LIC[fy]['IM-007']);
  assertEq(`LIC IM-005 premium-13th ${fy}`, licItem('IM-005').valuesPremiumBasisPct[fy]['13th'], LIC[fy]['IM-005']);
  assertEq(`ICICIGI IM-001 ${fy}`, insItem('IM-001').valuesPct[fy], ICICIGI[fy]['IM-001']);
  assertEq(`ICICIGI IM-002 ${fy}`, insItem('IM-002').valuesX[fy], ICICIGI[fy]['IM-002']);
  assertEq(`ICICIGI IM-007 ${fy}`, insItem('IM-007').valuesPctPrinted[fy], ICICIGI[fy]['IM-007']);
}
/* FY23 comparatives must print in the custodied FY24 extracts. */
for (const needle of [
  'increased from 1.87 as at March 31st 2023',
  '56,682 crore',
  '9,156',
  '77.09',
  '15.53% in FY 2023',
]) {
  assertIncludes(`LIC FY23 comparative`, licFy24Extract, needle);
}
for (const needle of ['104.5% for FY2023', '2.62 2.51', 'Expenses of Management to Gross Direct Premium Ratio 30% 30%']) {
  assertIncludes(`ICICIGI FY23 comparative`, insFy24Extract, needle);
}

const licLocator = (field: string, fy: string): string => {
  const item = licItem(field);
  const loc = (item.locators ?? []).find((l: any) => (l.period ?? l.vintage) === fy);
  if (fy === 'FY23') return 'FY24 book comparative column (see FY23 provenance note)';
  return loc ? `${loc.source} (PDF p.${loc.pdfPage}${loc.printedPage ? `, printed p.${loc.printedPage}` : ''})` : 'extraction of record';
};
const FY23_LOCATORS: Record<string, Record<string, string>> = {
  LIC: {
    'IM-002': "FY24 book: 'increased from 1.87 as at March 31st 2023 to 1.98' (Directors' Report); solvency table 1.98/1.87",
    'IM-003': "FY24 book MD&A (xii): 'total APE increased by 0.51% from 56,682 crore'; annex table 56,970.00/56,682.00",
    'IM-004': "FY24 book: 'VNB stands at 9,583 Crores compared to 9,156 Crores the previous year'; 'VoNB for FY 2023 were 9,156 crore and 16.2%'",
    'IM-005': 'FY24 book MD&A (xi) persistency table, FY2023 row 77.09 (13th month, premium basis); highlights 77.66%/77.09%',
    'IM-007': "FY24 book: 'increased from 15.53% in FY 2023 to 15.57% in FY 2024'; EoM/GDPI ratio 15.57%/15.53%",
  },
  ICICIGI: {
    'IM-001': "FY24 book MD&A p.73: 'Combined ratio stood at 103.3% for FY2024, compared to 104.5% for FY2023'",
    'IM-002': 'FY24 book p.314: solvency ratio actual (B/A) 2.62 (FY24) / 2.51 (FY23)',
    'IM-007': 'FY24 book analytical ratios p.244: Expenses of Management to Gross Direct Premium Ratio 30% 30% (FY24/FY23)',
  },
};

interface BuiltRecord {
  recordId: string;
  issuer: string;
  fiscalYear: string;
  subSegmentDeclared: string;
  notApplicableFields: string[];
  inputs: Record<string, number>;
  pillars: Record<string, number | null>;
  composite: number;
  provenance: Record<string, unknown>;
}

const records: BuiltRecord[] = [];
const scoreRecord = (rec: BuiltRecord): void => {
  const result = engine.score(
    { ...rec.inputs },
    { subSegment: rec.subSegmentDeclared, notApplicableFields: [...rec.notApplicableFields] },
  );
  rec.pillars = result.pillars;
  rec.composite = result.composite;
  assertEq(`${rec.recordId} NA echo`, [...result.notApplicableFields], rec.notApplicableFields);
};

for (const fy of ['FY23', 'FY24', 'FY25', 'FY26']) {
  const docFy = fy === 'FY23' ? 'FY24' : fy;
  const fieldProv: Record<string, unknown> = {};
  for (const [field, value] of Object.entries(LIC[fy])) {
    fieldProv[field] = {
      value,
      locator: fy === 'FY23' ? FY23_LOCATORS.LIC[field] : licLocator(field, fy),
      basis: field === 'IM-005' ? 'premium-basis 13th month (canonical; policy basis non-canonical)' : 'DISCLOSED_AS_REPORTED',
    };
  }
  const rec: BuiltRecord = {
    recordId: `LIC-${fy}`,
    issuer: 'LIC',
    fiscalYear: fy,
    subSegmentDeclared: 'life',
    notApplicableFields: ['IM-001'],
    inputs: { ...LIC[fy] },
    pillars: {},
    composite: 0,
    provenance: {
      source:
        fy === 'FY23'
          ? 'LICI FY24 book comparative column (custodied FY24 extract; R4 comparative admission)'
          : `LICI ${fy} book (sealed extraction, LIC freeze SS16.569)`,
      document: licDocs[docFy],
      ...(fy === 'FY23' ? { derivedFromComparative: true } : {}),
      fields: fieldProv,
      notApplicable: {
        'IM-001': 'NOT_DISCLOSED / N_A_LIFE_INSURER — no combined-ratio print exists for a life insurer; freeze lock (no proxy). Scored under R1 (IN-R3).',
      },
      contextUnscored: {
        'IM-006': LIC_CONTEXT_EV[fy] === null ? null : { valueINRcr: LIC_CONTEXT_EV[fy], locator: licLocator('IM-006', fy), note: 'embedded value; unscored in every generation (IN-R1)' },
        'IM-008': fy === 'FY23' ? null : { note: 'investment yield context-only (unmapped); unscored (IN-R1/IN-R2)' },
      },
    },
  };
  scoreRecord(rec);
  records.push(rec);
}

for (const fy of ['FY23', 'FY24', 'FY25', 'FY26']) {
  const doc = insDocFor(fy);
  const fieldProv: Record<string, unknown> = {};
  for (const [field, value] of Object.entries(ICICIGI[fy])) {
    const item = insItem(field);
    const loc = fy === 'FY23' ? undefined : (item.locators ?? []).find((l: any) => (l.period ?? l.vintage) === fy);
    fieldProv[field] = {
      value,
      locator: fy === 'FY23' ? FY23_LOCATORS.ICICIGI[field] : loc ? `${loc.source} (PDF p.${loc.pdfPage})` : 'extraction of record',
      basis: 'DISCLOSED_AS_REPORTED entity regulatory print (FORM B-RA + annexures)',
    };
  }
  const rec: BuiltRecord = {
    recordId: `ICICIGI-${fy}`,
    issuer: 'ICICIGI',
    fiscalYear: fy,
    subSegmentDeclared: 'general',
    notApplicableFields: ['IM-003', 'IM-004', 'IM-005'],
    inputs: { ...ICICIGI[fy] },
    pillars: {},
    composite: 0,
    provenance: {
      source:
        fy === 'FY23'
          ? 'ICICIGI FY24 book comparative column (custodied FY24 extract; R4 comparative admission)'
          : `ICICIGI ${fy} annual report (sealed extraction, freezeNonLife SS16.584)`,
      document: { file: doc.operator_file, sha256: doc.sha256, bytes: doc.bytes },
      ...(fy === 'FY23' ? { derivedFromComparative: true } : {}),
      fields: fieldProv,
      notApplicable: {
        'IM-003': 'NOT_APPLICABLE — APE is a life-only construct (PA 001/002 archetype lock; never fabricated)',
        'IM-004': 'NOT_APPLICABLE — VNB is a life-only construct (paired with IM-003)',
        'IM-005': 'NOT_DISCLOSED x4 vintages (zero-hit sweeps; never substituted). Scored under R2 (IN-R4).',
      },
      contextUnscored: {
        'IM-006': null,
        'IM-008': null,
      },
    },
  };
  scoreRecord(rec);
  records.push(rec);
}

/* ---- Residual bounds, recomputed over the sealed corpus ---- */

/* IN-R1: IM-006/IM-008 varied across legal ranges on every sealed record — max pillar delta. */
let inR1Combos = 0;
let inR1MaxDelta = 0;
for (const rec of records) {
  const base = engine.score({ ...rec.inputs }, { subSegment: rec.subSegmentDeclared, notApplicableFields: [...rec.notApplicableFields] });
  for (const im006 of [0, 776876, 2000000]) {
    for (const im008 of [0, 9, 25]) {
      const got = engine.score(
        { ...rec.inputs, 'IM-006': im006, 'IM-008': im008 },
        { subSegment: rec.subSegmentDeclared, notApplicableFields: [...rec.notApplicableFields] },
      );
      inR1Combos += 1;
      inR1MaxDelta = Math.max(inR1MaxDelta, Math.abs(got.composite - base.composite));
      for (const k of Object.keys(base.pillars)) {
        const gv = got.pillars[k];
        const bv = base.pillars[k];
        if (gv !== null && bv !== null) inR1MaxDelta = Math.max(inR1MaxDelta, Math.abs(gv - bv));
        else if (gv !== bv) inR1MaxDelta = 999;
      }
    }
  }
}
if (inR1MaxDelta !== 0) throw new Error(`IN-R1 recompute: unscored inputs moved a pillar (delta ${inR1MaxDelta})`);

/* IN-R2: filed bound is the treatment formula; empirical one/two-rung maximum carried from the probes. */
assertEq('IN-R2 probes formulaBound', probes.inR2.formulaBound, 5.4);
const inR2Bound = r1dp(0.6 * (90 - 30) * 0.15);

/* IN-R3: delta(composite) = 0.30 x 0.6 x |combined rung - expense rung| over the LIC expense prints. */
const expenseFamily: string = calibration.expenseRatioFamily;
const expenseRungsAll = (calibration.bandScores[expenseFamily] as Array<Array<string | number>>).map((b) => b[b.length - 1] as number);
const licExpenseRungs = ['FY23', 'FY24', 'FY25', 'FY26'].map((fy) => engine.band(expenseFamily, LIC[fy]['IM-007']) as number);
const combinedRungs = [15, 45, 65, 75, 90];
let inR3Empirical = 0;
for (const c of combinedRungs) for (const e of licExpenseRungs) inR3Empirical = Math.max(inR3Empirical, r1dp(0.3 * 0.6 * Math.abs(c - e)));
let inR3Structural = 0;
for (const c of combinedRungs) for (const e of expenseRungsAll) inR3Structural = Math.max(inR3Structural, r1dp(0.3 * 0.6 * Math.abs(c - e)));
assertEq('IN-R3 empirical == structural', inR3Empirical, inR3Structural);
assertEq('IN-R3 bound', inR3Empirical, 13.5);

/* IN-R4: full-form (pair-only, IM-005 at every rung representative) vs R2 omission, per ICICIGI record. */
const persistReps: Array<{ rung: number; value: number }> = [
  { rung: 40, value: 65 },
  { rung: 60, value: 75 },
  { rung: 75, value: 85 },
  { rung: 90, value: 95 },
];
let inR4Empirical = 0;
const inR4Detail: Array<{ record: string; persistRung: number; fullComposite: number; naComposite: number; delta: number }> = [];
for (const fy of ['FY23', 'FY24', 'FY25', 'FY26']) {
  const base = ICICIGI[fy];
  for (const rep of persistReps) {
    const full = engine.score(
      { ...base, 'IM-005': rep.value },
      { subSegment: 'general', notApplicableFields: ['IM-003', 'IM-004'] },
    );
    const na = engine.score({ ...base }, { subSegment: 'general', notApplicableFields: ['IM-003', 'IM-004', 'IM-005'] });
    assertEq(`IN-R4 reference formula ${fy}/${rep.rung}`, na.composite, r1dp((full.pillars.underwriting * 0.3 + full.pillars.solvency * 0.2 + 60 * 0.15) / 0.65));
    const delta = r1dp(Math.abs(full.composite - na.composite));
    inR4Empirical = Math.max(inR4Empirical, delta);
    inR4Detail.push({ record: `ICICIGI-${fy}`, persistRung: rep.rung, fullComposite: full.composite, naComposite: na.composite, delta });
  }
}
assertEq('IN-R4 bound', inR4Empirical, 7.6);

/* ---- Floors ---- */
const familiesExercised = [
  ...new Set(records.flatMap((r) => Object.keys(r.inputs))),
].length;
assertEq('families exercised', familiesExercised, 6);
assertEq('observation count', records.length, 8);

const datasetBody = {
  datasetId: 'insurance-e06-staged-dataset',
  status: 'STAGED_AT_FLOOR',
  sealedAt: SEALED_AT,
  engineId: 'sector.insurance',
  calibrationVersion: '3.0.0',
  authority:
    'INSURANCE-E06-ACT-2026-12-22 (R1 life IM-001 NOT_APPLICABLE; R2 non-life IM-005 NOT_APPLICABLE with paired IM-003/IM-004; R3 IN-R1 BOUNDED 0 + IN-R2 BOUNDED 5.4; R4 FY23 comparatives admitted from custodied FY24 books) + SS16.637 audit/probes (insurance-na-probes-2026-12-22) + LIC freeze SS16.569 (fp 042493c8…) + ICICIGI freezeNonLife SS16.584 (fp 3c4d4f10…); tracker SS16.638',
  floors: {
    required: { observations: 8, fiscalYears: 2, families: 6, lines: ['life', 'non-life'] },
    actual: {
      observations: records.length,
      fiscalYears: ['FY23', 'FY24', 'FY25', 'FY26'],
      familiesExercised: 6,
      subSegments: ['life', 'general'],
      genuineNotApplicableRecords: records.length,
      genuineNotApplicableFieldInstances: records.reduce((s, r) => s + r.notApplicableFields.length, 0),
    },
    blockers: [] as string[],
  },
  records,
  exclusions: [
    {
      issuer: 'NIACL',
      disposition: 'EXCLUDED_QUARANTINED',
      detail: 'Backup carrier inactive/unpushed (SS16.584); zero slots outside the core fingerprint — not counted toward the floor.',
    },
    {
      issuer: 'Star Health / GIC Re',
      disposition: 'EXCLUDED_QUARANTINED',
      detail: 'Quarantined zero slots outside the core fingerprint (SS16.584) — not counted toward the floor.',
    },
  ],
  limitations: [
    {
      id: 'NL30-FORM-ABSENCE',
      detail: 'NL-30 standalone return not publicly posted; carried fail-closed. EV-2 interim evidence rests on AR FORM B-RA + analytical annexures (PA call, SS16.584) — the NL-30 leg remains outstanding for the spec, not for this E-06 set.',
    },
    {
      id: 'ENTITY-VS-CONSOLIDATED',
      detail: 'E-06 insurance scope states CONSOLIDATED; canonicals are entity regulatory prints (the only filed basis) — scope flag carried for the calibration owner (SS16.584). No consolidated print was substituted.',
    },
    {
      id: 'IM001-HEADLINE-BASIS',
      detail: 'ICICIGI IM-001 canonical = vintage headline as reported (1/n basis from FY25 under the IRDAI long-term mandate); n-basis and CAT-excl sensitivities frozen non-canonical in the extraction — no blending.',
    },
    {
      id: 'FY23-COMPARATIVE-SINGLE-VINTAGE',
      detail: 'FY23 records are read from the comparative columns of the custodied FY24 books (R4): each FY23 print is single-vintage (no FY23-book custody) and is asserted against the FY24 extract text at generation.',
    },
  ],
  residuals: {
    'IN-R1': {
      disposition: 'BOUNDED',
      bound: 0,
      boundBasis: {
        treatment: 'IM-006/IM-008 are unscored in every generation; corpus observations record them only as unscored context',
        recomputedCombos: inR1Combos,
        maxPillarDelta: inR1MaxDelta,
      },
    },
    'IN-R2': {
      disposition: 'BOUNDED',
      bound: inR2Bound,
      boundBasis: {
        treatment: 'profitability reads the constant bandRoe(9)=60; IM-008 never reaches the pillar',
        formula: '0.6 x ROE-band score range (90-30=60) x 0.15 profitability weight',
        empiricalVsConstantMaximum: 2.7,
        empiricalSource: 'insurance-na-probes-2026-12-22 (IN-R1/IN-R2 sweep, 18 combos, max pillar delta 0)',
      },
    },
    'IN-R3': {
      disposition: 'BOUNDED',
      bound: inR3Empirical,
      boundBasis: {
        treatment: 'R1 life: IM-001 NOT_APPLICABLE renormalisation (underwriting = expense band alone in place of 0.6*combined + 0.4*expense)',
        formula: '0.30 x 0.6 x |combined rung - expense rung|',
        licExpenseRungs,
        empiricalMaxDeltaComposite: inR3Empirical,
        structuralMaxDeltaComposite: inR3Structural,
      },
    },
    'IN-R4': {
      disposition: 'BOUNDED',
      bound: inR4Empirical,
      boundBasis: {
        treatment: 'R2 non-life: IM-005 NOT_APPLICABLE renormalisation (persistency pillar omitted; profitability = bandRoe(9) alone; composite over 0.65)',
        perRecordPersistRungDelta: inR4Detail,
      },
    },
  },
  boundaries:
    'Sealed extractions untouched (LIC fp 042493c8…, ICICIGI fp 3c4d4f10…); corpus spec IES-007 untouched by this generator (status flips only via the verification record act); raw PDF custody on the evidence branch untouched; FY23 comparatives admitted from custodied FY24 books under R4 — no new custody and no operator push.',
};
const digest = digestOf(datasetBody);
const dataset = { ...datasetBody, digest };
mkdirSync(dirname(resolve(REPO, DATASET_PATH)), { recursive: true });
writeFileSync(resolve(REPO, DATASET_PATH), `${JSON.stringify(dataset, null, 2)}\n`);

const summary = {
  summaryId: 'insurance-e06-summary',
  status: 'STAGED_AT_FLOOR',
  sealedAt: SEALED_AT,
  datasetPath: DATASET_PATH,
  datasetDigest: digest,
  observations: records.length,
  composites: Object.fromEntries(records.map((r) => [r.recordId, r.composite])),
  floorsActual: datasetBody.floors.actual,
  blockers: datasetBody.floors.blockers,
  residuals: {
    'IN-R1': { bound: 0, combos: inR1Combos },
    'IN-R2': { bound: inR2Bound, empiricalVsConstantMaximum: 2.7 },
    'IN-R3': { bound: inR3Empirical, empiricalEqualsStructural: inR3Empirical === inR3Structural },
    'IN-R4': { bound: inR4Empirical },
  },
  readinessVerdict: 'READY_FOR_REV10_FREEZE',
};
mkdirSync(dirname(resolve(REPO, SUMMARY_PATH)), { recursive: true });
writeFileSync(resolve(REPO, SUMMARY_PATH), `${JSON.stringify(summary, null, 2)}\n`);
console.log(`insurance corpus staged: ${records.length} records, digest ${digest.slice(0, 16)}...`);
console.log(`composites: ${Object.entries(summary.composites).map(([k, v]) => `${k}=${v}`).join(' ')}`);
console.log(`bounds: IN-R1 0, IN-R2 ${inR2Bound}, IN-R3 ${inR3Empirical}, IN-R4 ${inR4Empirical}`);
console.log(`dataset -> ${DATASET_PATH}`);
console.log(`summary -> ${SUMMARY_PATH}`);
