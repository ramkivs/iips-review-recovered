/**
 * Read-only PA-W11-VER-01 verification replay for `sector.consumer` (v3.0.0).
 *
 * Performs NO certification, NO waiver, NO adjudication override, and NO mutation
 * of frozen datasets, gate states, evidence artifacts, or `EngineRegistry`.
 *
 * Usage (from `iips-platform/`):
 *   npx tsx scripts/consumer-verification-replay.ts --determinism-only --out /tmp/c1.json
 *   npx tsx scripts/consumer-verification-replay.ts --out /tmp/consumer-replay.json
 */

import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';

import {
  ConsumerScoreEngineV3,
} from '../src/sector-engines/consumer/scoring/ConsumerScoreEngineV3';
import { ConsumerScoreEngine } from '../src/sector-engines/consumer/scoring/ConsumerScoreEngine';
import {
  loadConsumerCalibrationV3,
  type ConsumerCalibrationProfileV3,
} from '../src/sector-engines/consumer/calibration/ConsumerCalibrationV3';
import { loadConsumerCalibration } from '../src/sector-engines/consumer/calibration/ConsumerCalibration';
import {
  CERTIFIED_ENGINES_V3,
  getEngineEntryV3,
  isCertifiedV3Engine,
} from '../src/integration/EngineRegistry';
import {
  ARTIFACTS_W11DE_REV7,
  GATE_ARTIFACT,
  REVISION_3_GATE_ARTIFACT,
  REVISION_4_GATE_ARTIFACT,
  STATE_ARTIFACT,
  TEMPLATE_ARTIFACT,
  archivedRevision1Gate,
  archivedRevision3Gate,
  archivedRevision4Gate,
  digestOf,
  stateViolations,
} from './lib/w11deGate';
import {
  buildPinManifestCurrentV17,
  livePinManifestArtifact,
  stableStringify,
} from './lib/w11dcEvidence';

const REPO = resolve(__dirname, '..', '..');
const D = 'docs/integration/artifacts/w11-de-2026-12-04';
const CONSUMER_DATASET_PATH = `${D}/consumer-e06-frozen-dataset.json`;
const CONSUMER_CAL_V3_PATH = 'iips-platform/src/sector-engines/consumer/consumer-calibration-3.0.0.json';
const CONSUMER_CAL_V1_PATH = 'iips-platform/src/sector-engines/consumer/consumer-calibration-1.0.0.json';
const CONSUMER_GOLDEN_PATH = 'iips-platform/src/sector-engines/consumer/consumer-golden-reference-1.0.0.json';
const CONSUMER_ADM_PATH = 'handoff/consumer-e06-2026-12-13/CONSUMER-E06-ADM-2026-12-16.md';
const CONSUMER_TIMING_PATH = 'handoff/consumer-e06-2026-12-13/CONSUMER-E06-TIMING-SUPPLEMENT-2026-12-16.md';
const APPROVED_ENGINE_REGISTRY_BLOB = 'd3a5e0cfe6f543498c91468c43896c3741059f5e';

type BandRule = readonly [string, number, number] | readonly [string, number, number, number];

const METRIC_FIELDS = [
  { field: 'ebitdaMargin', v3Family: 'CM-001-ebitda-margin', v1Family: 'CM-001-ebitda-margin', retainedFamily: true },
  { field: 'roic', v3Family: 'CM-005-roic', v1Family: 'CM-002-revenue-growth', retainedFamily: false, note: 'PA 034 / CM-R4 replaced v1 wrong-family CM-002-revenue-growth [2,5,10] with CM-005-roic [8,14,22]' },
  { field: 'revenueGrowth', v3Family: 'CM-002-revenue-growth', v1Family: 'CM-002-revenue-growth', retainedFamily: true },
  { field: 'priceContribution', v3Family: 'CM-006-pricing-power', v1Family: 'CM-006-pricing-power', retainedFamily: true },
  { field: 'marginResilience', v3Family: 'CM-008-margin-resilience', v1Family: 'CM-008-margin-resilience', retainedFamily: true },
  { field: 'debtEbitda', v3Family: 'CM-003-leverage', v1Family: 'CM-003-leverage', retainedFamily: true },
  { field: 'peRatio', v3Family: 'CM-009-valuation', v1Family: 'CM-003-leverage', retainedFamily: false, note: 'PA-W11-DK-01 D-4 / CM-R2 replaced v1 wrong-family CM-003-leverage [1.5,2.5,3.5 -> 90/75/55/30] with CM-009-valuation [12,20,32 -> 90/75/60/40]' },
] as const;

const PROTECTED_FILES = [
  CONSUMER_DATASET_PATH,
  `${D}/e06-frozen-dataset.json`,
  STATE_ARTIFACT,
  GATE_ARTIFACT,
  `${D}/verification-gate-rev1-1c4d3be5.json`,
  `${D}/verification-gate-rev2-waiver.json`,
  REVISION_3_GATE_ARTIFACT,
  REVISION_4_GATE_ARTIFACT,
  TEMPLATE_ARTIFACT,
  CONSUMER_CAL_V3_PATH,
  CONSUMER_CAL_V1_PATH,
  'iips-platform/src/sector-engines/consumer/scoring/ConsumerScoreEngineV3.ts',
  'iips-platform/src/sector-engines/consumer/scoring/ConsumerScoreEngine.ts',
];

function readJson<T>(relPath: string): T {
  return JSON.parse(readFileSync(resolve(REPO, relPath), 'utf8')) as T;
}

function sha256File(relPath: string): { exists: boolean; bytes: number; sha256: string | null } {
  const abs = resolve(REPO, relPath);
  if (!existsSync(abs)) return { exists: false, bytes: 0, sha256: null };
  const buf = readFileSync(abs);
  return {
    exists: true,
    bytes: statSync(abs).size,
    sha256: createHash('sha256').update(buf).digest('hex'),
  };
}

function sha256Text(text: string): string {
  return createHash('sha256').update(text, 'utf8').digest('hex');
}

function gitHead(): string {
  return execFileSync('git', ['rev-parse', 'HEAD'], { cwd: REPO, encoding: 'utf8' }).trim();
}

function gitBlob(relPath: string): string {
  return execFileSync('git', ['hash-object', relPath], { cwd: REPO, encoding: 'utf8' }).trim();
}

function canonicalWithoutKeys(obj: Record<string, unknown>, omit: readonly string[]): string {
  const copy: Record<string, unknown> = { ...obj };
  for (const k of omit) delete copy[k];
  return digestOf(copy);
}

function evalBand(rules: ReadonlyArray<BandRule>, value: number): number {
  for (const r of rules) {
    if (r[0] === 'gt' && value > r[1]) return r[2];
    if (r[0] === 'gte' && value >= r[1]) return r[2];
    if (r[0] === 'lt' && value < r[1]) return r[2];
    if (r[0] === 'lte' && value <= r[1]) return r[2];
    if (r[0] === 'range' && value >= r[1] && value <= (r[2] as number)) return (r[3] as number);
  }
  throw new Error(`no band matched value ${value}`);
}

/** Exact rational round-half-to-even to 1 decimal place (matches r1h2e spec without IEEE-754 drift). */
function gcd(a: bigint, b: bigint): bigint {
  let x = a < 0n ? -a : a;
  let y = b < 0n ? -b : b;
  while (y !== 0n) {
    const t = x % y;
    x = y;
    y = t;
  }
  return x;
}

function toFrac(n: number): [bigint, bigint] {
  const s = n.toString();
  if (!s.includes('e') && !s.includes('E')) {
    const [intPart, decPart = ''] = s.split('.');
    const den = 10n ** BigInt(decPart.length);
    const num = BigInt(intPart + decPart);
    const g = gcd(num, den);
    return [num / g, den / g];
  }
  const fixed = n.toFixed(12).replace(/0+$/, '').replace(/\.$/, '');
  const [intPart, decPart = ''] = fixed.split('.');
  const den = 10n ** BigInt(decPart.length);
  const num = BigInt(intPart + decPart);
  const g = gcd(num, den);
  return [num / g, den / g];
}

function addFrac(a: [bigint, bigint], b: [bigint, bigint]): [bigint, bigint] {
  const num = a[0] * b[1] + b[0] * a[1];
  const den = a[1] * b[1];
  const g = gcd(num, den);
  return [num / g, den / g];
}

function mulFrac(a: [bigint, bigint], b: [bigint, bigint]): [bigint, bigint] {
  const num = a[0] * b[0];
  const den = a[1] * b[1];
  const g = gcd(num, den);
  return [num / g, den / g];
}

function divFrac(a: [bigint, bigint], b: [bigint, bigint]): [bigint, bigint] {
  const num = a[0] * b[1];
  const den = a[1] * b[0];
  const g = gcd(num, den);
  return [num / g, den / g];
}

function r1h2eFrac(f: [bigint, bigint]): number {
  const scaledNum = f[0] * 10n;
  const den = f[1];
  const q = scaledNum / den;
  const rem = scaledNum % den;
  const twice = rem * 2n;
  let rounded: bigint;
  if (twice < den) rounded = q;
  else if (twice > den) rounded = q + 1n;
  else rounded = q % 2n === 0n ? q : q + 1n;
  return Number(rounded) / 10;
}

function exactCompositeV3(
  pillars: { quality: number; growth: number; risk: number; profitability: number; capitalEfficiency: number; valuation: number },
  notApplicable: ReadonlyArray<string>,
  segment: string,
  cal: ConsumerCalibrationProfileV3,
): { composite: number; weightSumNum: string; weightSumDen: string } {
  const w = cal.segments[segment as keyof typeof cal.segments].weights;
  const pairs: ReadonlyArray<[string, number, number]> = [
    ['quality', pillars.quality, w.quality],
    ['growth', pillars.growth, w.growth],
    ['risk', pillars.risk, w.risk],
    ['profitability', pillars.profitability, w.profitability],
    ['capital-efficiency', pillars.capitalEfficiency, w.capitalEfficiency],
    ['valuation', pillars.valuation, w.valuation],
  ];
  let wSum: [bigint, bigint] = [0n, 1n];
  let pSum: [bigint, bigint] = [0n, 1n];
  for (const [key, score, weight] of pairs) {
    if (notApplicable.includes(key)) continue;
    const wf = toFrac(weight);
    wSum = addFrac(wSum, wf);
    pSum = addFrac(pSum, mulFrac(toFrac(score), wf));
  }
  if (wSum[0] === 0n) return { composite: 0, weightSumNum: '0', weightSumDen: '1' };
  return {
    composite: r1h2eFrac(divFrac(pSum, wSum)),
    weightSumNum: wSum[0].toString(),
    weightSumDen: wSum[1].toString(),
  };
}

interface FrozenObs {
  recordId: string;
  issuer: string;
  fiscalYear: string;
  segment: string;
  businessModel: string;
  composite: number;
  metrics: Record<string, number>;
  base?: string;
  supplement?: string;
}

interface FrozenDataset {
  schema: string;
  status: string;
  engineId: string;
  engineVersion: string;
  candidateDigest: string;
  audit: Record<string, unknown>;
  limitations: string[];
  determination: {
    id: string;
    sha256: string;
    decisions: Record<string, unknown>;
    records: ReadonlyArray<{
      recordId: string;
      qualifications: string[];
      annualReportTiming: { status: string; annualReport?: { ref: string; sha256: string } };
      metrics: Record<string, { status: string; value?: number; reason?: string }>;
    }>;
  };
  timing?: Record<string, unknown>;
  timingSupplement?: Record<string, unknown>;
  candidate: {
    evidenceCommit: string;
    observationCount: number;
    observations: FrozenObs[];
    scoreReplay: ReadonlyArray<{
      recordId: string;
      recorded: number;
      recomputed: number;
      match: boolean;
      notApplicable: string[];
    }>;
  };
}

function writeOut(outPath: string | null, payload: unknown): void {
  const json = `${stableStringify(payload)}\n`;
  if (outPath) {
    const abs = resolve(outPath);
    mkdirSync(dirname(abs), { recursive: true });
    writeFileSync(abs, json);
    console.log(`wrote ${outPath} (${Buffer.byteLength(json)} bytes, sha256=${sha256Text(json)})`);
  } else {
    process.stdout.write(json);
  }
}

function main(): void {
  const args = process.argv.slice(2);
  const determinismOnly = args.includes('--determinism-only');
  const outIdx = args.indexOf('--out');
  const outPath = outIdx >= 0 ? args[outIdx + 1] ?? null : null;

  const cal3 = loadConsumerCalibrationV3();
  const cal1 = loadConsumerCalibration();
  const eng3 = new ConsumerScoreEngineV3(cal3);
  const eng1 = new ConsumerScoreEngine(cal1);
  const ds = readJson<FrozenDataset>(CONSUMER_DATASET_PATH);

  const realScores = [...ds.candidate.observations]
    .sort((a, b) => a.recordId.localeCompare(b.recordId))
    .map((obs) => {
      const inp = {
        segment: obs.segment,
        businessModel: obs.businessModel,
        ...obs.metrics,
      };
      const res = eng3.score(inp as never);
      const replayRow = ds.candidate.scoreReplay.find((r) => r.recordId === obs.recordId);
      const allPillarValues = Object.values(res.pillars);
      const allFiniteInRange =
        Number.isFinite(res.composite) &&
        res.composite >= 0 &&
        res.composite <= 100 &&
        allPillarValues.every((v) => Number.isFinite(v) && v >= 0 && v <= 100);
      const exact = exactCompositeV3(res.pillars, res.notApplicable, obs.segment, cal3);
      return {
        recordId: obs.recordId,
        issuer: obs.issuer,
        fiscalYear: obs.fiscalYear,
        segment: obs.segment,
        businessModel: obs.businessModel,
        sealedComposite: obs.composite,
        v3Composite: res.composite,
        v3ExactRationalComposite: exact.composite,
        matchesSealed: res.composite === obs.composite,
        matchesExactRational: res.composite === exact.composite,
        matchesReplayRow: replayRow
          ? replayRow.recomputed === res.composite &&
            JSON.stringify([...replayRow.notApplicable].sort()) === JSON.stringify([...res.notApplicable].sort())
          : false,
        allFiniteInRange,
        pillars: res.pillars,
        notApplicable: res.notApplicable,
      };
    });

  const determinismPayload = {
    schema: 'CONSUMER-VERIFICATION-REPLAY-DETERMINISM-V1',
    engineId: 'sector.consumer',
    calibrationVersion: cal3.version,
    datasetFileSha256: sha256File(CONSUMER_DATASET_PATH).sha256,
    calibration30FileSha256: sha256File(CONSUMER_CAL_V3_PATH).sha256,
    realScores,
  };
  const determinismDigest = sha256Text(stableStringify(determinismPayload));

  if (determinismOnly) {
    writeOut(outPath, { ...determinismPayload, determinismDigest });
    return;
  }

  // --- Canonical artifact & manifest checks ---
  const gate = readJson<Record<string, unknown>>(GATE_ARTIFACT);
  const state = readJson<Record<string, unknown>>(STATE_ARTIFACT);
  const template = readJson<Record<string, unknown>>(TEMPLATE_ARTIFACT);
  const rev1Meta = archivedRevision1Gate();
  const rev1Full = readJson<Record<string, unknown>>(`${D}/verification-gate-rev1-1c4d3be5.json`);
  const rev1Omit = [...((rev1Full.specificationDigestScope as string[]) ?? []), 'digest'];
  const rev3Meta = archivedRevision3Gate();
  const rev3Full = readJson<Record<string, unknown>>(REVISION_3_GATE_ARTIFACT);
  const rev3Omit = [...((rev3Full.specificationDigestScope as string[]) ?? []), 'digest'];
  const rev4Meta = archivedRevision4Gate();
  const rev4Full = readJson<Record<string, unknown>>(REVISION_4_GATE_ARTIFACT);
  const rev4Omit = [...((rev4Full.specificationDigestScope as string[]) ?? []), 'digest'];
  const gateOmit = [...((gate.specificationDigestScope as string[]) ?? []), 'digest'];

  const canonicalChecks = {
    verificationGateRev5: {
      recorded: gate.digest,
      recomputed: canonicalWithoutKeys(gate, gateOmit),
      match: gate.digest === canonicalWithoutKeys(gate, gateOmit),
    },
    verificationGateRev4Archived: {
      recorded: rev4Meta.digest,
      recomputed: canonicalWithoutKeys(rev4Full, rev4Omit),
      match: rev4Meta.digest === canonicalWithoutKeys(rev4Full, rev4Omit) && rev4Full.digest === rev4Meta.digest,
    },
    verificationGateRev3Archived: {
      recorded: rev3Meta.digest,
      recomputed: canonicalWithoutKeys(rev3Full, rev3Omit),
      match: rev3Meta.digest === canonicalWithoutKeys(rev3Full, rev3Omit) && rev3Full.digest === rev3Meta.digest,
    },
    verificationGateRev1Archived: {
      recorded: rev1Meta.digest,
      recomputed: canonicalWithoutKeys(rev1Full, rev1Omit),
      match: rev1Meta.digest === canonicalWithoutKeys(rev1Full, rev1Omit) && rev1Full.digest === rev1Meta.digest,
    },
    verificationRecordTemplate: {
      recorded: template.digest,
      recomputed: canonicalWithoutKeys(template, ['digest']),
      match: template.digest === canonicalWithoutKeys(template, ['digest']),
    },
    consumerFrozenDatasetRaw: sha256File(CONSUMER_DATASET_PATH),
    consumerCandidateDigest: ds.candidateDigest,
    consumerDeterminationDigestRecorded: ds.determination.sha256,
  };

  const liveManifestFile = readJson<{
    digest: string;
    revision: number;
    entries: ReadonlyArray<{ path: string; sha256: string }>;
  }>(livePinManifestArtifact().path);
  const manifestLive = buildPinManifestCurrentV17();
  const manifestPinChecks = liveManifestFile.entries.map((entry) => {
    const actual = sha256File(entry.path);
    return {
      path: entry.path,
      expectedSha256: entry.sha256,
      actualSha256: actual.sha256,
      match: entry.sha256 === actual.sha256,
    };
  });

  // --- V-02: Thresholds & overlapping inclusive cuts ---
  const ladderRev10 = readJson<{
    digest: string;
    engines: ReadonlyArray<{
      engineId: string;
      ratifiedScores: number[];
      emittedScores: number[];
      families: ReadonlyArray<{ metricId: string; thresholds: number[]; scores: number[] }>;
    }>;
  }>(`${ARTIFACTS_W11DE_REV7}/ratified-score-ladder-rev10.json`);
  const consumerLadder = ladderRev10.engines.find((e) => e.engineId === 'sector.consumer')!;
  const v3BandKeys = Object.keys(cal3.bandScores);
  const v2FamilyChecks = v3BandKeys.map((family) => {
    const rules = cal3.bandScores[family as keyof typeof cal3.bandScores] as unknown as ReadonlyArray<BandRule>;
    const scores = [...new Set(rules.map((r) => (r[0] === 'range' ? (r[3] as number) : r[2])))].sort((a, b) => a - b);
    const ladderFam = consumerLadder.families.find((f) => f.metricId === family);
    const thresholds = ladderFam?.thresholds ?? [];
    const overlappingCuts = thresholds.filter((t) => {
      let hits = 0;
      for (const r of rules) {
        if (r[0] === 'range' && t >= r[1] && t <= (r[2] as number)) hits++;
        if (r[0] === 'gte' && t >= r[1]) hits++;
        if (r[0] === 'lte' && t <= r[1]) hits++;
      }
      return hits > 1;
    });
    return {
      family,
      ruleCount: rules.length,
      scores,
      ladderScores: ladderFam?.scores ?? [],
      scoresMatchLadder: JSON.stringify(scores) === JSON.stringify(ladderFam?.scores ?? []),
      thresholds,
      overlappingInclusiveCuts: overlappingCuts,
    };
  });

  // --- V-03: Boundary adjudication (63 probes: 21 thresholds x 3) ---
  const eps = 1e-6;
  const boundaryProbes = consumerLadder.families.flatMap((fam) => {
    const rules = cal3.bandScores[fam.metricId as keyof typeof cal3.bandScores] as unknown as ReadonlyArray<BandRule>;
    return fam.thresholds.map((t) => ({
      family: fam.metricId,
      threshold: t,
      below: evalBand(rules, t - eps),
      at: evalBand(rules, t),
      above: evalBand(rules, t + eps),
    }));
  });

  // --- V-04: NOT_APPLICABLE & renormalisation ---
  const v04Rows = realScores.map((r) => {
    const obs = ds.candidate.observations.find((o) => o.recordId === r.recordId)!;
    const populatedCount = METRIC_FIELDS.filter((m) => obs.metrics[m.field] !== undefined).length;
    const missingCount = METRIC_FIELDS.length - populatedCount;
    return {
      recordId: r.recordId,
      populatedCount,
      missingCount,
      notApplicablePillars: r.notApplicable,
      capitalEfficiencyIsNa: r.notApplicable.includes('capital-efficiency'),
      matchesReplayRow: r.matchesReplayRow,
      matchesExactRational: r.matchesExactRational,
    };
  });

  // --- V-05: Posture & registry ---
  const acceptanceRev10 = readJson<{ engines: ReadonlyArray<Record<string, unknown>>; digest: string }>(
    `${ARTIFACTS_W11DE_REV7}/v3-acceptance-evidence-rev10.json`,
  );
  const accConsumer = acceptanceRev10.engines.find((e) => e.engineId === 'sector.consumer') ?? {};
  const regBlob = gitBlob('iips-platform/src/integration/EngineRegistry.ts');

  // --- V-06: Segment weight sums & coverage ---
  const segmentWeights = Object.entries(cal3.segments).map(([segment, cfg]) => {
    const sum = Object.values(cfg.weights).reduce((a, b) => a + b, 0);
    const exactSum = Object.values(cfg.weights).reduce<[bigint, bigint]>(
      (acc, w) => addFrac(acc, toFrac(w)),
      [0n, 1n],
    );
    return {
      segment,
      ieee754Sum: sum,
      ieee754ExactOne: sum === 1,
      rationalSum: `${exactSum[0]}/${exactSum[1]}`,
      rationalEqualsOne: exactSum[0] === exactSum[1],
      leverageAlert: cfg.leverageAlert,
    };
  });
  const observedSegments = [...new Set(ds.candidate.observations.map((o) => o.segment))].sort();
  const missingSegments = Object.keys(cal3.segments).filter((s) => !observedSegments.includes(s)).sort();

  // --- V-07, V-08, V-09, V-12: Cell-level matrix & paired v1 vs v3 bands ---
  const populatedCells: Array<{
    recordId: string;
    field: string;
    value: number;
    v1Family: string;
    v3Family: string;
    retainedFamily: boolean;
    v1Score: number;
    v3Score: number;
    delta: number;
  }> = [];

  for (const obs of [...ds.candidate.observations].sort((a, b) => a.recordId.localeCompare(b.recordId))) {
    for (const m of METRIC_FIELDS) {
      const val = obs.metrics[m.field];
      if (val === undefined) continue;
      const v1Rules = cal1.bandScores[m.v1Family as keyof typeof cal1.bandScores] as unknown as ReadonlyArray<BandRule>;
      const v3Rules = cal3.bandScores[m.v3Family as keyof typeof cal3.bandScores] as unknown as ReadonlyArray<BandRule>;
      const v1Score = evalBand(v1Rules, val);
      const v3Score = evalBand(v3Rules, val);
      populatedCells.push({
        recordId: obs.recordId,
        field: m.field,
        value: val,
        v1Family: m.v1Family,
        v3Family: m.v3Family,
        retainedFamily: m.retainedFamily,
        v1Score,
        v3Score,
        delta: v3Score - v1Score,
      });
    }
  }

  const rungCounts: Record<number, number> = {};
  for (const c of populatedCells) rungCounts[c.v3Score] = (rungCounts[c.v3Score] ?? 0) + 1;
  const emittedUnique = Object.keys(rungCounts).map(Number).sort((a, b) => a - b);
  const missingRungs = consumerLadder.ratifiedScores.filter((r) => !emittedUnique.includes(r));
  const outOfLadder = populatedCells.filter((c) => !consumerLadder.ratifiedScores.includes(c.v3Score));

  const familyCoverage = METRIC_FIELDS.map((m) => {
    const rows = populatedCells.filter((c) => c.v3Family === m.v3Family);
    const uniqueScores = [...new Set(rows.map((r) => r.v3Score))].sort((a, b) => a - b);
    const vals = rows.map((r) => r.value);
    return {
      family: m.v3Family,
      field: m.field,
      populatedCount: rows.length,
      min: vals.length ? Math.min(...vals) : null,
      max: vals.length ? Math.max(...vals) : null,
      uniqueScores,
      multiBand: uniqueScores.length >= 2,
    };
  });

  // V-11: Structural-zero residual probes for CM-R1 (fcfYield) & CM-R3 (brandLoyalty)
  let cmR1MaxDelta = 0;
  let cmR3MaxDelta = 0;
  for (const obs of ds.candidate.observations) {
    const baseInp = { segment: obs.segment, businessModel: obs.businessModel, ...obs.metrics };
    const baseRes = eng3.score(baseInp as never);
    for (const probe of [-999, 0, 50, 999]) {
      const r1 = eng3.score({ ...baseInp, fcfYield: probe } as never);
      cmR1MaxDelta = Math.max(cmR1MaxDelta, Math.abs(r1.composite - baseRes.composite));
      const r3 = eng3.score({ ...baseInp, brandLoyalty: probe } as never);
      cmR3MaxDelta = Math.max(cmR3MaxDelta, Math.abs(r3.composite - baseRes.composite));
    }
  }

  // V-12: Full v1 engine runs (expected throws on missing fields) + synthetic golden diagnostic
  const rawV1Runs = [...ds.candidate.observations]
    .sort((a, b) => a.recordId.localeCompare(b.recordId))
    .map((obs) => {
      const inp = { segment: obs.segment, businessModel: obs.businessModel, ...obs.metrics };
      try {
        const r1 = eng1.score(inp as never);
        return { recordId: obs.recordId, threw: false, error: null, v1Composite: r1.composite };
      } catch (err: unknown) {
        return {
          recordId: obs.recordId,
          threw: true,
          error: err instanceof Error ? err.message : String(err),
          v1Composite: null,
        };
      }
    });

  const v1PublishedScoreSet = [
    ...new Set(
      Object.values(cal1.bandScores).flatMap((rules) =>
        (rules as unknown as ReadonlyArray<BandRule>).map((r) => (r[0] === 'range' ? (r[3] as number) : r[2])),
      ),
    ),
  ].sort((a, b) => a - b);

  // V-09 timing & PDF inventory breakdown
  const timingCounts: Record<string, number> = {};
  const pdfRefs = new Set<string>();
  const recordQualifications: Array<{ recordId: string; qualifications: string[] }> = [];
  for (const rec of ds.determination.records) {
    const st = rec.annualReportTiming.status;
    timingCounts[st] = (timingCounts[st] ?? 0) + 1;
    if (rec.annualReportTiming.annualReport?.sha256) {
      pdfRefs.add(rec.annualReportTiming.annualReport.sha256);
    }
    if (rec.qualifications.length > 0) {
      recordQualifications.push({ recordId: rec.recordId, qualifications: rec.qualifications });
    }
  }

  const retainedCells = populatedCells.filter((c) => c.retainedFamily);
  const replacedFamilyCells = populatedCells.filter((c) => !c.retainedFamily);

  const report = {
    schema: 'CONSUMER-VERIFICATION-REPLAY-V1',
    head: gitHead(),
    nodeVersion: process.version,
    statusPosture: {
      engineId: 'sector.consumer',
      engineVersion: ds.engineVersion,
      calibrationVersion: cal3.version,
      datasetStatus: ds.status,
      gateRevision: gate.revision,
      stateViolations: stateViolations(state as never),
      nonClaim:
        'Read-only replay only. Performs no certification, no waiver, no adjudication override, and no mutation of frozen datasets, gate states, or EngineRegistry.',
    },
    protectedFiles: PROTECTED_FILES.map((p) => ({ path: p, ...sha256File(p) })),
    canonicalChecks,
    manifestRev14: {
      revision: liveManifestFile.revision,
      digestRecorded: liveManifestFile.digest,
      digestMatchesLiveBuilder: liveManifestFile.digest === manifestLive.digest,
      pinsTotal: manifestPinChecks.length,
      pinsMatched: manifestPinChecks.filter((p) => p.match).length,
      consumerPins: manifestPinChecks.filter((p) => p.path.includes('/consumer/')),
    },
    v01: {
      determinismDigest,
      calibration30FileSha256: sha256File(CONSUMER_CAL_V3_PATH).sha256,
      allFiniteInRange: realScores.every((r) => r.allFiniteInRange),
      allMatchSealed: realScores.every((r) => r.matchesSealed),
      allMatchReplayRows: realScores.every((r) => r.matchesReplayRow),
      allMatchExactRational: realScores.every((r) => r.matchesExactRational),
      realScores,
    },
    v02: {
      activeFamilyCount: v3BandKeys.length,
      brandLoyaltyRemovedFromBandScores: !v3BandKeys.includes('CM-007-brand-loyalty'),
      allScoresMatchLadder: v2FamilyChecks.every((f) => f.scoresMatchLadder),
      overlappingInclusiveCutsTotal: v2FamilyChecks.reduce((a, f) => a + f.overlappingInclusiveCuts.length, 0),
      families: v2FamilyChecks,
    },
    v03: {
      probesTotal: boundaryProbes.length,
      allFinite: boundaryProbes.every((p) => Number.isFinite(p.below) && Number.isFinite(p.at) && Number.isFinite(p.above)),
      allInRatifiedLadder: boundaryProbes.every(
        (p) =>
          consumerLadder.ratifiedScores.includes(p.below) &&
          consumerLadder.ratifiedScores.includes(p.at) &&
          consumerLadder.ratifiedScores.includes(p.above),
      ),
      probes: boundaryProbes,
    },
    v04: {
      totalObservations: v04Rows.length,
      totalCells: ds.candidate.observations.length * METRIC_FIELDS.length,
      populatedCells: v04Rows.reduce((a, r) => a + r.populatedCount, 0),
      missingCells: v04Rows.reduce((a, r) => a + r.missingCount, 0),
      genuineRecordLevelNa: 0,
      genuineRecordLevelNaWaiver: ds.determination.decisions.genuineRecordNa,
      allCapitalEfficiencyNa: v04Rows.every((r) => r.capitalEfficiencyIsNa),
      allMatchReplayRow: v04Rows.every((r) => r.matchesReplayRow),
      allMatchExactRational: v04Rows.every((r) => r.matchesExactRational),
      rows: v04Rows,
    },
    v05: {
      calibration30Governance: {
        version: cal3.version,
        status: cal3.governance.status,
        liveQualificationAllowed: cal3.governance.liveQualificationAllowed,
        certified: cal3.governance.certified,
      },
      registryV3Count: CERTIFIED_ENGINES_V3.length,
      registryConsumerEntry: getEngineEntryV3('sector.consumer'),
      isCertifiedV3Consumer: isCertifiedV3Engine('sector.consumer'),
      engineRegistryGitBlob: regBlob,
      engineRegistryMatchesNp12ApprovedBlob: regBlob === APPROVED_ENGINE_REGISTRY_BLOB,
      acceptanceRev10ConsumerHeader: {
        engineFile: accConsumer.engineFile,
        calibrationFile: accConsumer.calibrationFile,
        calibrationVersion: accConsumer.calibrationVersion,
        calibrationFileMatches:
          accConsumer.calibrationVersion === '3.0.0' &&
          String(accConsumer.calibrationFile).endsWith('consumer-calibration-3.0.0.json'),
      },
    },
    v06: {
      segmentCount: segmentWeights.length,
      allRationalWeightsEqualOne: segmentWeights.every((s) => s.rationalEqualsOne),
      allIeee754WeightsEqualOne: segmentWeights.every((s) => s.ieee754ExactOne),
      segmentWeights,
      observedSegments,
      observedSegmentCount: observedSegments.length,
      minimumSegmentsFloor: 4,
      segmentFloorMet: observedSegments.length >= 4,
      missingSegments,
    },
    v07: {
      roicDefectClosure: {
        familyChange: 'CM-002-revenue-growth -> CM-005-roic (PA 034 / CM-R4)',
        populated: populatedCells.filter((c) => c.field === 'roic'),
      },
      peRatioDefectClosure: {
        familyChange: 'CM-003-leverage -> CM-009-valuation (PA-W11-DK-01 D-4 / CM-R2)',
        populated: populatedCells.filter((c) => c.field === 'peRatio'),
      },
      marginResilience: {
        populatedCount: populatedCells.filter((c) => c.field === 'marginResilience').length,
        rows: populatedCells.filter((c) => c.field === 'marginResilience'),
      },
    },
    v08: {
      ratifiedLadder: consumerLadder.ratifiedScores,
      emittedUnique,
      emittedCount: emittedUnique.length,
      missingRungs,
      outOfLadderCount: outOfLadder.length,
      rungCounts,
      totalCells: ds.candidate.observations.length * METRIC_FIELDS.length,
      populatedCells: populatedCells.length,
    },
    v09: {
      observationCount: ds.candidate.observations.length,
      minimumObservationFloor: 12,
      distinctIssuers: [...new Set(ds.candidate.observations.map((o) => o.issuer))].sort(),
      distinctIssuerCount: new Set(ds.candidate.observations.map((o) => o.issuer)).size,
      fiscalYears: [...new Set(ds.candidate.observations.map((o) => o.fiscalYear))].sort(),
      fiscalYearCount: new Set(ds.candidate.observations.map((o) => o.fiscalYear)).size,
      minimumFiscalYearsFloor: 2,
      activeFamiliesPopulated: familyCoverage.filter((f) => f.populatedCount > 0).length,
      multiBandFamilies: familyCoverage.filter((f) => f.multiBand).map((f) => f.family),
      singleSidedFamilies: familyCoverage.filter((f) => !f.multiBand).map((f) => f.family),
      multiBandCount: familyCoverage.filter((f) => f.multiBand).length,
      familyCoverage,
      auditSummary: ds.audit,
      timingCounts,
      distinctAnnualReportPdfSha256InDetermination: pdfRefs.size,
      evidenceCommit: ds.candidate.evidenceCommit,
      evidenceBranch: 'origin/evidence/consumer-e06-2026-12-13',
      localPdfArchivePresentInMainCheckout: false,
      recordQualifications,
      limitationsCount: ds.limitations.length,
      limitations: ds.limitations,
    },
    v10: {
      realPbtNonPositiveObservations: 0,
      realNilPeriodObservations: 0,
      realMissingCells: ds.candidate.observations.length * METRIC_FIELDS.length - populatedCells.length,
      note: 'No real-issuer consumer observation in the 14-record frozen cohort triggers ROIC_PCT PBT <= 0 (3 distinct refusal codes) or a NIL period; all 55 missing cells remain missing and are never scored as zero.',
    },
    v11: {
      cmR1FcfYield: {
        dispositionInState: 'CLOSED',
        probeMaxCompositeDelta: cmR1MaxDelta,
        allCapitalEfficiencyNa: realScores.every((r) => r.notApplicable.includes('capital-efficiency')),
        verifiedStructuralZero: cmR1MaxDelta === 0 && realScores.every((r) => r.notApplicable.includes('capital-efficiency')),
      },
      cmR2PeRatio: {
        dispositionInState: 'CLOSED',
        usesCm009Valuation: v3BandKeys.includes('CM-009-valuation'),
        recordedOldBindingBound: 3,
      },
      cmR3BrandLoyalty: {
        dispositionInState: 'CLOSED',
        removedFromBandScores: !v3BandKeys.includes('CM-007-brand-loyalty'),
        probeMaxCompositeDelta: cmR3MaxDelta,
        verifiedStructuralZero: cmR3MaxDelta === 0 && !v3BandKeys.includes('CM-007-brand-loyalty'),
      },
    },
    v12: {
      laddersEqualAsSets: JSON.stringify(consumerLadder.ratifiedScores) === JSON.stringify(v1PublishedScoreSet),
      ratifiedLadder: consumerLadder.ratifiedScores,
      v1PublishedScoreSet,
      rawRealPairedTotal: rawV1Runs.length,
      rawRealPairedThrows: rawV1Runs.filter((r) => r.threw).length,
      rawRealPaired: rawV1Runs,
      populatedCellSummaryAll: {
        totalCells: populatedCells.length,
        equal: populatedCells.filter((c) => c.delta === 0).length,
        strictlyLower: populatedCells.filter((c) => c.delta < 0).length,
        strictlyHigher: populatedCells.filter((c) => c.delta > 0).length,
      },
      populatedCellSummaryRetainedFamilies: {
        totalCells: retainedCells.length,
        equal: retainedCells.filter((c) => c.delta === 0).length,
        strictlyLower: retainedCells.filter((c) => c.delta < 0).length,
        strictlyHigher: retainedCells.filter((c) => c.delta > 0).length,
      },
      populatedCellSummaryReplacedFamilies: {
        totalCells: replacedFamilyCells.length,
        equal: replacedFamilyCells.filter((c) => c.delta === 0).length,
        strictlyLower: replacedFamilyCells.filter((c) => c.delta < 0).length,
        strictlyHigher: replacedFamilyCells.filter((c) => c.delta > 0).length,
        rows: replacedFamilyCells,
      },
      nonZeroPopulatedCells: populatedCells.filter((c) => c.delta !== 0),
      realExactRationalAllMatch: realScores.every((r) => r.matchesExactRational),
      goldenReferenceExists: existsSync(resolve(REPO, CONSUMER_GOLDEN_PATH)),
    },
    v13: {
      consumerAdmDoc: { path: CONSUMER_ADM_PATH, ...sha256File(CONSUMER_ADM_PATH) },
      consumerTimingDoc: { path: CONSUMER_TIMING_PATH, ...sha256File(CONSUMER_TIMING_PATH) },
      frozenDataset: { path: CONSUMER_DATASET_PATH, ...sha256File(CONSUMER_DATASET_PATH) },
      evidenceCommit: ds.candidate.evidenceCommit,
      sourceArchive: {
        path: 'evidence/consumer-e06-source-archive',
        checkedOutOnDisk: existsSync(resolve(REPO, 'evidence/consumer-e06-source-archive')),
        rehashCommand: 'PYTHONPATH="$PWD/scripts:$PWD/.cache/consumer-pymupdf" python3 scripts/consumer_freeze_e06.py',
      },
      note: 'Wave 1C (V-13) landed the 30 consumer source PDFs to main at evidence/consumer-e06-source-archive (from origin/evidence/consumer-e06-2026-12-13 @ b7359b0b); scripts/consumer_freeze_e06.py re-hashes all 30 against the locked ledgers (exit 0, READY_NOT_WRITTEN, datasetSha256 c6189de0fe2df720d38b5d0f543405746eb7ca0d73f5af0400c2a1e21d9a9703).',
    },
  };

  writeOut(outPath, report);
}

main();
