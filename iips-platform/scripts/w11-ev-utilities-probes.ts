#!/usr/bin/env tsx
/**
 * W11-EV-UTILITIES — NA-governance probes for the sector.utilities E-06 entry (SS16.639 audit).
 *
 * Read-only probes against the running UtilitiesScoreEngineV3 (frozen v3.0.0) on the sealed-leg
 * shapes (evidence/real-issuer/W11-EV-UTILITIES-INTAKE/utl-extraction.json, SS16.572/573 locks):
 *   1. Refusal chain on the sealed shapes as extracted (ffoDebt / ebitdaMargin / debtEbitda only):
 *      omEfficiency -> peRatio -> (regulated-electric) rateBaseGrowth -> saidi. Every sealed leg
 *      refuses today; JSW (ipp-merchant, rateBaseGrowth+saidi NOT_APPLICABLE) scores once the two
 *      always-required market/operating fields are supplied representatively.
 *   2. Posture invariance: regulatoryPosture is validated but never read into a composite
 *      (constructive/neutral/adversarial score identically through the engine).
 *   3. UT-R1 enumeration: segment x NA-field lawfulness today, incl. the multi-utility saidi
 *      FIELD_SELECTOR_UNRESOLVED refusal (V6 hasElectricDistribution attribute not implemented).
 *   4. Draft PA-act bounds (reference renormalisation replication, verified == engine on supplied
 *      shapes): UT-R2 omEfficiency NA (quality renormalised), UT-R3 saidi NA for regulated-electric
 *      (existing NA quality formula admitted by guard), UT-R4 rateBaseGrowth NA for regulated-electric
 *      (growth pillar omitted, Candidate 24-B pattern), UT-R5 peRatio NA (valuation pillar omitted).
 *      Bounds are empirical maxima over the 9 sealed shapes x representative rung grids, with the
 *      combined all-NA variant reported separately.
 *
 * Writes docs/integration/artifacts/w11-ev-utilities-e06-2026-12-22/utilities-na-probes-2026-12-22.json.
 */
import { createHash } from 'node:crypto';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { loadUtilitiesCalibrationV3 } from '../src/sector-engines/utilities/calibration/UtilitiesCalibrationV3';
import { UtilitiesScoreEngineV3 } from '../src/sector-engines/utilities/scoring/UtilitiesScoreEngineV3';

const REPO = resolve(__dirname, '../..');
const calibration: any = loadUtilitiesCalibrationV3();
const engine: any = new UtilitiesScoreEngineV3(calibration);
const OUT = 'docs/integration/artifacts/w11-ev-utilities-e06-2026-12-22/utilities-na-probes-2026-12-22.json';

const r1h2e = (x: number): number => {
  const scaled = x * 10;
  const floor = Math.floor(scaled);
  const frac = scaled - floor;
  if (frac === 0.5) return (floor % 2 === 0 ? floor : floor + 1) / 10;
  return Math.round(scaled) / 10;
};
const r2 = (x: number): number => Math.round(x * 100) / 100;

function band(family: string, value: number): number {
  const bands = calibration.bandScores[family];
  for (const b of bands) {
    const [op, lo, hi] = b as any[];
    if (op === 'gt' && value > lo) return hi;
    if (op === 'gte' && value >= lo) return hi;
    if (op === 'lt' && value < lo) return hi;
    if (op === 'range' && value >= lo && value <= hi) return b[3];
  }
  throw new Error(`no band ${family} ${value}`);
}

// Sealed shapes from utl-extraction.json (SS16.572): derived canonical values as extracted.
const SEALED: Record<string, { segment: string; na: string[]; ffoDebt: number; ebitdaMargin: number; debtEbitda: number }> = {
  'TOR-FY24': { segment: 'regulated-electric', na: [], ffoDebt: 25.925865112269612, ebitdaMargin: 21.80166718778812, debtEbitda: 2.239602845355612 },
  'TOR-FY25': { segment: 'regulated-electric', na: [], ffoDebt: 52.20277317252252, ebitdaMargin: 23.019639430372095, debtEbitda: 1.2663341388805731 },
  'TOR-FY26': { segment: 'regulated-electric', na: [], ffoDebt: 38.181479074916375, ebitdaMargin: 23.71795370532672, debtEbitda: 1.6036261331666146 },
  'CES-FY24': { segment: 'regulated-electric', na: [], ffoDebt: 12.498764687218802, ebitdaMargin: 27.665181652757738, debtEbitda: 4.037595658711558 },
  'CES-FY25': { segment: 'regulated-electric', na: [], ffoDebt: 11.712042456986344, ebitdaMargin: 27.351304877692495, debtEbitda: 4.468123416852321 },
  'CES-FY26': { segment: 'regulated-electric', na: [], ffoDebt: 12.011245438589114, ebitdaMargin: 27.4616765427253, debtEbitda: 4.180319158887247 },
  'JSW-FY24': { segment: 'ipp-merchant', na: ['rateBaseGrowth', 'saidi'], ffoDebt: 9.238725403406775, ebitdaMargin: 50.96435545812216, debtEbitda: 5.393659074913048 },
  'JSW-FY25': { segment: 'ipp-merchant', na: ['rateBaseGrowth', 'saidi'], ffoDebt: 5.391292807956451, ebitdaMargin: 52.255991499643706, debtEbitda: 8.176584925549923 },
  'JSW-FY26': { segment: 'ipp-merchant', na: ['rateBaseGrowth', 'saidi'], ffoDebt: 5.499041013035413, ebitdaMargin: 58.476556692642184, debtEbitda: 6.961699055346507 },
};

const tryScore = (input: Record<string, unknown>): { ok: true; composite: number; pillars: any } | { ok: false; error: string } => {
  try {
    const r = engine.score(input);
    return { ok: true, composite: r.composite, pillars: r.pillars };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : String(e) };
  }
};
const base = (id: string): Record<string, unknown> => {
  const s = SEALED[id];
  return { segment: s.segment, regulatoryPosture: 'neutral', notApplicableFields: [...s.na], ffoDebt: s.ffoDebt, ebitdaMargin: s.ebitdaMargin, debtEbitda: s.debtEbitda };
};

// --- 1. Refusal chain on sealed shapes ---------------------------------------
const refusalChain: Record<string, unknown> = {};
for (const id of Object.keys(SEALED)) {
  const steps: string[] = [];
  let cur = base(id);
  let r = tryScore(cur);
  if (!r.ok) steps.push(`as-sealed -> ${r.error}`);
  cur = { ...cur, omEfficiency: 20 };
  r = tryScore(cur);
  if (!r.ok) steps.push(`+omEfficiency(20) -> ${r.error}`);
  cur = { ...cur, peRatio: 15 };
  r = tryScore(cur);
  if (!r.ok) steps.push(`+peRatio(15) -> ${r.error}`);
  if (!SEALED[id].na.includes('rateBaseGrowth')) {
    cur = { ...cur, rateBaseGrowth: 6 };
    r = tryScore(cur);
    if (!r.ok) steps.push(`+rateBaseGrowth(6) -> ${r.error}`);
  }
  if (!SEALED[id].na.includes('saidi')) {
    cur = { ...cur, saidi: 150 };
    r = tryScore(cur);
    if (!r.ok) steps.push(`+saidi(150) -> ${r.error}`);
  }
  refusalChain[id] = { steps, final: r.ok ? `SCORES composite ${r.composite} (representative-supplied)` : `still refuses: ${(r as any).error}` };
}

// --- 2. Posture invariance -----------------------------------------------------
const jswPostures: Record<string, number> = {};
for (const posture of ['constructive', 'neutral', 'adversarial']) {
  const r = tryScore({ ...base('JSW-FY24'), regulatoryPosture: posture, omEfficiency: 20, peRatio: 15 });
  jswPostures[posture] = r.ok ? r.composite : NaN;
}

// --- 3. UT-R1 enumeration: segment x NA lawfulness today ----------------------
const probeNA = (segment: string, na: string[]): string => {
  const input: Record<string, unknown> = {
    segment, regulatoryPosture: 'neutral', ffoDebt: 15, omEfficiency: 20, ebitdaMargin: 30, debtEbitda: 4, peRatio: 15,
  };
  if (!na.includes('rateBaseGrowth')) input.rateBaseGrowth = 6;
  if (!na.includes('saidi')) input.saidi = 150;
  if (na.length) input.notApplicableFields = na;
  const r = tryScore(input);
  return r.ok ? `LAWFUL (composite ${r.composite})` : r.error;
};
const enumeration: Record<string, string> = {};
for (const seg of ['regulated-electric', 'gas-distribution', 'water-utilities', 'ipp-merchant', 'multi-utility']) {
  enumeration[`${seg} + saidi NA`] = probeNA(seg, ['saidi']);
  enumeration[`${seg} + rateBaseGrowth NA`] = probeNA(seg, ['rateBaseGrowth']);
}

// --- 4. Draft-treatment bounds (reference replication) -------------------------
interface Shape {
  id: string; segment: string; sEb: number; sFfo: number; sLev: number;
  sOm?: number; sSaidi?: number; sRb?: number; sVal?: number;
}
const shapes: Shape[] = Object.keys(SEALED).map((id) => {
  const s = SEALED[id];
  return {
    id, segment: s.segment,
    sEb: band('UM-001-ebitda-margin', s.ebitdaMargin),
    sFfo: band('UM-008-ffo-debt', s.ffoDebt),
    sLev: band('UM-003-leverage', s.debtEbitda),
  };
});

// Reference composite under a supply/NA configuration; mirrors engine pillar algebra incl. r1h2e.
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

// Verify replication == engine on fully-supplied shapes (regulated) and NA-pair shapes (ipp).
const verify: Record<string, number> = {};
for (const sh of shapes) {
  const supplied: Shape = { ...sh, sOm: 75, sSaidi: 75, sRb: 75, sVal: 75 };
  const eng = tryScore({
    ...base(sh.id), omEfficiency: 20, peRatio: 15,
    ...(sh.segment === 'ipp-merchant' ? {} : { rateBaseGrowth: 6, saidi: 150 }),
  });
  const ref = sh.segment === 'ipp-merchant'
    ? referenceComposite(supplied, { om: true, saidi: false, rateBase: false, pe: true })
    : referenceComposite(supplied, { om: true, saidi: true, rateBase: true, pe: true });
  verify[sh.id] = eng.ok ? r2(Math.abs(eng.composite - ref)) : -1;
}
const replicationMaxDelta = Math.max(...Object.values(verify));

// Draft bounds: each treatment alone vs fully-supplied, over rung grids. Combined = all four NA.
const OM_RUNGS = [40, 60, 75, 90];
const SAIDI_RUNGS = [40, 60, 75, 90];
const RB_RUNGS = [40, 60, 75, 90];
const PE_RUNGS = [30, 55, 75, 90];
function boundFor(treatment: 'om' | 'saidi' | 'rateBase' | 'pe'): { bound: number; worst: string } {
  let max = 0; let worst = '';
  for (const sh0 of shapes) {
    const isIpp = sh0.segment === 'ipp-merchant';
    if (treatment === 'saidi' && isIpp) continue;
    if (treatment === 'rateBase' && isIpp) continue;
    for (const sOm of OM_RUNGS) for (const sSaidi of SAIDI_RUNGS) for (const sRb of RB_RUNGS) for (const sVal of PE_RUNGS) {
      const sh: Shape = { ...sh0, sOm, sSaidi, sRb, sVal };
      const full = referenceComposite(sh, { om: true, saidi: !isIpp, rateBase: !isIpp, pe: true });
      const cfg = { om: true, saidi: !isIpp, rateBase: !isIpp, pe: true };
      if (treatment === 'om') cfg.om = false;
      if (treatment === 'saidi') cfg.saidi = false;
      if (treatment === 'rateBase') cfg.rateBase = false;
      if (treatment === 'pe') cfg.pe = false;
      const d = Math.abs(full - referenceComposite(sh, cfg));
      if (d > max) { max = d; worst = `${sh.id} sOm=${sOm} sSaidi=${sSaidi} sRb=${sRb} sVal=${sVal}`; }
    }
  }
  return { bound: r2(max), worst };
}
const combinedBound = (() => {
  let max = 0; let worst = '';
  for (const sh0 of shapes) {
    const isIpp = sh0.segment === 'ipp-merchant';
    for (const sOm of OM_RUNGS) for (const sSaidi of SAIDI_RUNGS) for (const sRb of RB_RUNGS) for (const sVal of PE_RUNGS) {
      const sh: Shape = { ...sh0, sOm, sSaidi, sRb, sVal };
      const full = referenceComposite(sh, { om: true, saidi: !isIpp, rateBase: !isIpp, pe: true });
      const na = referenceComposite(sh, { om: false, saidi: false, rateBase: false, pe: false });
      const d = Math.abs(full - na);
      if (d > max) { max = d; worst = `${sh.id} sOm=${sOm} sSaidi=${sSaidi} sRb=${sRb} sVal=${sVal}`; }
    }
  }
  return { bound: r2(max), worst };
})();

// UT-R1 multi-utility hypothetical: delta if saidi NA were admitted (reference) vs supplied.
const utR1MultiBound = (() => {
  let max = 0; let worst = '';
  const w = calibration.segments['multi-utility'].weights;
  for (const sh0 of shapes) {
    for (const sSaidi of SAIDI_RUNGS) {
      const sh: Shape = { ...sh0, segment: 'multi-utility', sOm: 75, sSaidi, sRb: 75, sVal: 75 };
      const full = referenceComposite(sh, { om: true, saidi: true, rateBase: true, pe: true });
      const na = referenceComposite(sh, { om: true, saidi: false, rateBase: true, pe: true });
      const d = Math.abs(full - na);
      if (d > max) { max = d; worst = `${sh.id} sSaidi=${sSaidi}`; }
    }
  }
  void w;
  return { bound: r2(max), worst };
})();

const canonical = (o: any): any =>
  Array.isArray(o) ? o.map(canonical) : o && typeof o === 'object'
    ? Object.fromEntries(Object.keys(o).sort().map((k) => [k, canonical(o[k])]))
    : o;

const summary: any = {
  probeId: 'utilities-na-probes-2026-12-22',
  engine: 'UtilitiesScoreEngineV3 (utilities-calibration-3.0.0), frozen v3.0.0 as-is',
  sealedShapes: Object.keys(SEALED),
  refusalChain,
  postureInvariance: { jsWfy24ByPosture: jswPostures, note: 'regulatoryPosture validated (existence) but never read into engine composite' },
  utR1Enumeration: enumeration,
  replicationCheck: { maxDeltaVsEngine: replicationMaxDelta, perShape: verify },
  draftBounds: {
    'UT-R2-omEfficiency': boundFor('om'),
    'UT-R3-saidi-regulated': boundFor('saidi'),
    'UT-R4-rateBase-regulated': boundFor('rateBase'),
    'UT-R5-peRatio': boundFor('pe'),
    combinedAllNA: combinedBound,
    utR1MultiUtilitySaidiHypothetical: utR1MultiBound,
  },
  countBlocker: { sealedRecords: 9, floor: 12, note: 'FY23 comparatives printed in custodied FY24 books (extraction: TOR-FY23 FFO/debt 36.77%, CES-FY23 14.60% from comparatives) would take the set to 12 exactly (draft R5)' },
};
summary.digest = createHash('sha256').update(JSON.stringify(canonical(summary))).digest('hex');

mkdirSync(dirname(resolve(REPO, OUT)), { recursive: true });
writeFileSync(resolve(REPO, OUT), `${JSON.stringify(summary, null, 1)}\n`, 'utf8');
console.log(JSON.stringify({ refusalFinal: Object.fromEntries(Object.entries(refusalChain).map(([k, v]: any) => [k, v.final])), posture: jswPostures, enumeration, replicationMaxDelta, draftBounds: summary.draftBounds }, null, 1));
console.log(`digest ${summary.digest} -> ${OUT}`);
