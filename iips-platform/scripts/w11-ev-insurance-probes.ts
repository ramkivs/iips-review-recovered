#!/usr/bin/env tsx
/**
 * W11-EV-INSURANCE — NA-governance probes for the sector.insurance E-06 entry (SS16.637).
 *
 * Read-only probes against the running InsuranceScoreEngineV3 (frozen v3.0.0):
 *   1. IN-R1 / IN-R2: IM-006 and IM-008 varied across their legal ranges on complete synthetic
 *      life and non-life records — every pillar and the composite must be bit-identical
 *      (both inputs are outside the scored path; profitability reads the constant bandRoe(9)).
 *   2. Refusal proofs on the sealed-corpus shapes: a life record without IM-001 (LICI position:
 *      IM-001 NOT_DISCLOSED, freeze lock SS16.569) and a non-life record without IM-005
 *      (ICICIGI position: persistency NOT_DISCLOSED x3 vintages) must throw the engine's named
 *      missing-field refusals today — the two NA-governance gaps the draft PA act SS16.637 closes.
 *   3. IN-R3 (draft): empirical/structural bound for the proposed life IM-001 renormalisation
 *      (underwriting = expense band alone): delta = 0.30 x 0.6 x |combined rung - expense rung|.
 *   4. IN-R4 (draft): empirical bound for the proposed non-life IM-005 renormalisation
 *      (persistency pillar omitted, profitability renormalised to bandRoe(9) alone, composite
 *      denominator 0.65), computed as a reference implementation against the engine's full-form
 *      non-life scoring with persistency representatives supplied at every rung.
 *
 * Writes docs/integration/artifacts/w11-ev-insurance-e06-2026-12-22/insurance-na-probes-2026-12-22.json.
 */
import { createHash } from 'node:crypto';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { loadInsuranceCalibrationV3 } from '../src/sector-engines/insurance/calibration/InsuranceCalibrationV3';
import { InsuranceScoreEngineV3 } from '../src/sector-engines/insurance/scoring/InsuranceScoreEngineV3';

const REPO = resolve(__dirname, '../..');
const calibration: any = loadInsuranceCalibrationV3();
const engine: any = new InsuranceScoreEngineV3(calibration);

const r2 = (x: number): number => Math.round(x * 10) / 10;
const LIFE_SYNTH: Record<string, unknown> = {
  'IM-001': 95, 'IM-002': 2.11, 'IM-003': 56828, 'IM-004': 10011, 'IM-005': 74.84, 'IM-007': 12.42,
};
const NL_SYNTH: Record<string, unknown> = { 'IM-001': 102.8, 'IM-002': 2.69, 'IM-005': 80, 'IM-007': 30.8 };
const NL_RAW = { subSegment: 'general', notApplicableFields: ['IM-003', 'IM-004'] };

const scoreLife = (m: Record<string, unknown>) => engine.score(m, { subSegment: 'life' });
const scoreNl = (m: Record<string, unknown>) => engine.score(m, NL_RAW);

// 1. IN-R1 / IN-R2: IM-006 / IM-008 never reach a pillar.
const baseLife = scoreLife({ ...LIFE_SYNTH });
const baseNl = scoreNl({ ...NL_SYNTH });
let inR1Combos = 0;
let inR1MaxDelta = 0;
for (const im006 of [0, 776876, 2000000]) {
  for (const im008 of [0, 9, 25]) {
    const l = scoreLife({ ...LIFE_SYNTH, 'IM-006': im006, 'IM-008': im008 });
    const n = scoreNl({ ...NL_SYNTH, 'IM-006': im006, 'IM-008': im008 });
    for (const [got, base] of [[l, baseLife], [n, baseNl]] as const) {
      inR1Combos += 1;
      const dComposite = Math.abs(got.composite - base.composite);
      let dPillar = 0;
      for (const k of Object.keys(base.pillars)) {
        const gv = (got.pillars as any)[k];
        const bv = (base.pillars as any)[k];
        if (gv !== null && bv !== null) dPillar = Math.max(dPillar, Math.abs(gv - bv));
        else if (gv !== bv) dPillar = 999;
      }
      inR1MaxDelta = Math.max(inR1MaxDelta, dComposite, dPillar);
    }
  }
}
if (inR1MaxDelta !== 0) throw new Error(`IN-R1 probe: unscored inputs moved a pillar (delta ${inR1MaxDelta})`);

// 2. Refusal proofs on the sealed-corpus shapes.
const refusals: Record<string, string> = {};
try { scoreLife({ 'IM-002': 2.11, 'IM-003': 56828, 'IM-004': 10011, 'IM-005': 74.84, 'IM-007': 12.42 }); refusals.lifeIM001 = 'NO THROW (unexpected)'; }
catch (e) { refusals.lifeIM001 = String((e as Error).message); }
try { scoreNl({ 'IM-001': 102.8, 'IM-002': 2.69, 'IM-007': 30.8 }); refusals.nonLifeIM005 = 'NO THROW (unexpected)'; }
catch (e) { refusals.nonLifeIM005 = String((e as Error).message); }
if (!refusals.lifeIM001.includes('IM-001') || !refusals.nonLifeIM005.includes('IM-005')) {
  throw new Error(`unexpected refusal shapes: ${JSON.stringify(refusals)}`);
}

// 3. IN-R3 (draft): life IM-001 renormalisation bound. Expense rungs on the sealed LIC prints.
const expenseFamily: string = calibration.expenseRatioFamily;
const expenseRungs = (calibration.bandScores[expenseFamily] as Array<Array<string | number>>).map((b) => b[b.length - 1] as number);
const licExpenseValues = [15.53, 15.57, 12.42, 11.91]; // FY23 comparative + FY24-FY26 sealed prints
const licExpenseRungs = licExpenseValues.map((v) => engine.band(expenseFamily, v) as number);
const combinedRungs = [15, 45, 65, 75, 90]; // bandCombined table, engine source
let inR3Empirical = 0;
for (const c of combinedRungs) for (const e of licExpenseRungs) {
  inR3Empirical = Math.max(inR3Empirical, r2(0.3 * 0.6 * Math.abs(c - e)));
}
let inR3Structural = 0;
for (const c of combinedRungs) for (const e of expenseRungs) {
  inR3Structural = Math.max(inR3Structural, r2(0.3 * 0.6 * Math.abs(c - e)));
}

// 4. IN-R4 (draft): non-life IM-005 renormalisation bound (reference implementation).
const bandRoe9 = 60; // bandRoe(9): >=9 rung, engine source table
const nlRecords = [
  { id: 'ICICIGI-FY23', 'IM-001': 104.5, 'IM-002': 2.51, 'IM-007': 30.0 },
  { id: 'ICICIGI-FY24', 'IM-001': 103.3, 'IM-002': 2.62, 'IM-007': 30.0 },
  { id: 'ICICIGI-FY25', 'IM-001': 102.8, 'IM-002': 2.69, 'IM-007': 30.8 },
  { id: 'ICICIGI-FY26', 'IM-001': 103.4, 'IM-002': 2.67, 'IM-007': 32.0 },
];
const persistReps: Array<{ rung: number; value: number }> = [
  { rung: 40, value: 65 }, { rung: 60, value: 75 }, { rung: 75, value: 85 }, { rung: 90, value: 95 },
];
let inR4Empirical = 0;
const inR4Detail: Array<{ record: string; persistRung: number; fullComposite: number; naComposite: number; delta: number }> = [];
for (const rec of nlRecords) {
  for (const rep of persistReps) {
    const full = scoreNl({ 'IM-001': rec['IM-001'], 'IM-002': rec['IM-002'], 'IM-005': rep.value, 'IM-007': rec['IM-007'] });
    const naComposite = r2((full.pillars.underwriting * 0.3 + full.pillars.solvency * 0.2 + bandRoe9 * 0.15) / 0.65);
    const delta = r2(Math.abs(full.composite - naComposite));
    inR4Empirical = Math.max(inR4Empirical, delta);
    inR4Detail.push({ record: rec.id, persistRung: rep.rung, fullComposite: full.composite, naComposite, delta });
  }
}

const summary: any = {
  probeId: 'insurance-na-probes-2026-12-22',
  engine: 'InsuranceScoreEngineV3 (insurance-calibration-3.0.0), frozen v3.0.0 as-is',
  inR1: { subject: 'IM-006/IM-008 unscored in every generation', combosProbed: inR1Combos, maxPillarDelta: inR1MaxDelta, bound: 0 },
  inR2: {
    subject: 'profitability reads constant bandRoe(9); IM-008 never reaches the pillar',
    combosProbed: inR1Combos, maxPillarDelta: inR1MaxDelta,
    formulaBound: r2(0.6 * 60 * 0.15),
    formula: '0.6 x ROE-band score range (90-30=60) x 0.15 profitability weight = 5.4 (gate treatment SS16.637 draft R3); empirical-vs-constant maximum is 2.7',
    bound: 5.4,
  },
  refusalProofs: refusals,
  inR3Draft: {
    subject: 'proposed life IM-001 NOT_APPLICABLE renormalisation (underwriting = expense band alone)',
    licExpenseValuesPct: licExpenseValues, licExpenseRungs, expenseFamilyRungs: [...new Set(expenseRungs)].sort((a, b) => a - b),
    empiricalMaxDeltaComposite: inR3Empirical, structuralMaxDeltaComposite: inR3Structural,
  },
  inR4Draft: {
    subject: 'proposed non-life IM-005 NOT_APPLICABLE renormalisation (persistency omitted; profitability = bandRoe(9); denominator 0.65)',
    empiricalMaxDeltaComposite: inR4Empirical, detail: inR4Detail,
  },
  sealedCorpusShapes: {
    life: 'LICI FY23-FY26 (FY23 comparative faces in custodied FY24 book extracts)',
    nonLife: 'ICICIGI FY23-FY26 (FY23 comparative faces in custodied FY24 book extracts)',
    floors: '8 observations / 2 fiscal years / 6 band families / life+non-life / genuine NA — met exactly at 8 records',
  },
};
const canonical = (value: unknown): unknown => {
  if (Array.isArray(value)) return value.map(canonical);
  if (value !== null && typeof value === 'object') {
    return Object.fromEntries(Object.entries(value as Record<string, unknown>)
      .filter(([, v]) => v !== undefined).sort(([a, b]) => (a < b ? -1 : a > b ? 1 : 0)).map(([k, v]) => [k, canonical(v)]));
  }
  return value;
};
summary.digest = createHash('sha256').update(JSON.stringify(canonical(summary))).digest('hex');
const OUT = 'docs/integration/artifacts/w11-ev-insurance-e06-2026-12-22/insurance-na-probes-2026-12-22.json';
mkdirSync(dirname(resolve(REPO, OUT)), { recursive: true });
writeFileSync(resolve(REPO, OUT), `${JSON.stringify(summary, null, 1)}\n`, 'utf8');
console.log(`IN-R1/R2: ${inR1Combos} combos, max delta ${inR1MaxDelta} (bound filed: IN-R1 0 / IN-R2 5.4)`);
console.log(`refusals: life IM-001 -> "${refusals.lifeIM001}" | non-life IM-005 -> "${refusals.nonLifeIM005}"`);
console.log(`IN-R3 draft: empirical ${inR3Empirical}, structural ${inR3Structural} (LIC expense rungs ${licExpenseRungs.join('/')})`);
console.log(`IN-R4 draft: empirical max ${inR4Empirical}`);
console.log(`digest ${summary.digest} -> ${OUT}`);
