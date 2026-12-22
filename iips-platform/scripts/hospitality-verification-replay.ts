/**
 * Read-only reproducible verification replay for `sector.hospitality` under `PA-W11-VER-01` Rev 3.
 *
 * Scope & non-claims:
 *  - Strictly read-only by default (prints deterministic JSON to stdout; only writes a file when
 *    `--out <path>` is explicitly passed). Never mutates any frozen dataset, gate artifact,
 *    verification record, registry file, or source filing.
 *  - Emits no wall-clock timestamp so two separate Node processes produce byte-identical output.
 *  - Strictly segregates real-issuer evidence (12 frozen `observation.json` artifacts) from
 *    synthetic/golden diagnostic machinery replays (never counted toward `V-08`–`V-12` real-data
 *    pass conditions).
 *  - Performs no certification, no waiver, no adjudication override, and no gate-state mutation.
 *
 * Usage (from `iips-platform/`):
 *   npx tsx scripts/hospitality-verification-replay.ts
 *   npx tsx scripts/hospitality-verification-replay.ts --determinism-only
 *   npx tsx scripts/hospitality-verification-replay.ts --out ../handoff/hospitality-e06-2026-12-16/hospitality-verification-replay-2026-12-16.json
 */
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';

import {
  HospitalityScoreEngineV3,
} from '../src/sector-engines/hospitality/scoring/HospitalityScoreEngineV3';
import { HospitalityScoreEngine } from '../src/sector-engines/hospitality/scoring/HospitalityScoreEngine';
import {
  loadHospitalityCalibrationV3,
  type HospitalityCalibrationProfileV3,
} from '../src/sector-engines/hospitality/calibration/HospitalityCalibrationV3';
import { loadHospitalityCalibration } from '../src/sector-engines/hospitality/calibration/HospitalityCalibration';
import type { HospitalityInput } from '../src/sector-engines/hospitality/metrics/HospitalityMetrics';
import {
  CERTIFIED_ENGINES_V3,
  getEngineEntryV3,
  isCertifiedV3Engine,
} from '../src/integration/EngineRegistry';
import { EngineApiAdapter } from '../src/integration/EngineApiAdapter';
import { allFieldMappings } from '../src/investment/qualification/mapping';
import { qualifyIssuerToEngines } from '../src/investment/qualification';
import { missing, nilByDisclosure, type NumericObservation } from '../src/investment/contracts/observation';
import { V6_DATASET_SCHEMA, type LineItemId } from '../src/investment/contracts/lineItems';
import type { DatasetContent } from '../src/investment/fundamentals/types';
import {
  AS_OF,
  FILING,
  FY26,
  dataset,
  filed,
  imputed,
  issuer,
  period,
  tradingPeriodValues,
} from '../tests/investment/w10Fixtures';
import { buildPinManifestCurrentV14, livePinManifestArtifact, stableStringify } from './lib/w11dcEvidence';
import {
  GATE_ARTIFACT,
  REVISION_3_GATE_ARTIFACT,
  REVISION_4_GATE_ARTIFACT,
  REVISION_5_GATE_ARTIFACT,
  STATE_ARTIFACT,
  TEMPLATE_ARTIFACT,
  archivedRevision1Gate,
  archivedRevision3Gate,
  archivedRevision4Gate,
  archivedRevision5Gate,
  digestOf,
  stateViolations,
} from './lib/w11deGate';

const REPO = resolve(__dirname, '..', '..');
const D = 'docs/integration/artifacts/w11-de-2026-12-04';

const PROTECTED_FILES = [
  `${D}/e06-frozen-dataset.json`,
  `${D}/consumer-e06-frozen-dataset.json`,
  `${D}/verification-state.json`,
  `${D}/verification-gate.json`,
  `${D}/verification-gate-rev1-1c4d3be5.json`,
  `${D}/verification-gate-rev1-ee15b76e.json`,
  `${D}/verification-gate-rev2-waiver.json`,
  `${D}/verification-record-template.json`,
  `${D}/verification-record-hospitality-2026-12-16.json`,
  'docs/integration/artifacts/w10-reconciliation-2026-12-04/field-reconciliation.csv',
  'iips-platform/src/integration/EngineRegistry.ts',
  'iips-platform/scripts/lib/w11deGate.ts',
  'iips-platform/src/investment/qualification/mapping.ts',
] as const;

const OBSERVATION_DIRS = [
  'docs/integration/artifacts/w11-ev-observation-chalet-fy2024-2026-12-12',
  'docs/integration/artifacts/w11-ev-observation-chalet-fy2025-2026-12-12',
  'docs/integration/artifacts/w11-ev-observation-eih-fy2023-2026-12-12',
  'docs/integration/artifacts/w11-ev-observation-eih-fy2024-2026-12-12',
  'docs/integration/artifacts/w11-ev-observation-eih-fy2025-2026-12-12',
  'docs/integration/artifacts/w11-ev-observation-ihcl-fy2025-2026-12-12',
  'docs/integration/artifacts/w11-ev-observation-ihcl-fy2026-2026-12-12',
  'docs/integration/artifacts/w11-ev-observation-lemon-tree-fy2021-2026-12-17',
  'docs/integration/artifacts/w11-ev-observation-lemon-tree-fy2023-2026-12-12',
  'docs/integration/artifacts/w11-ev-observation-lemon-tree-fy2024-2026-12-12',
  'docs/integration/artifacts/w11-ev-observation-lemon-tree-fy2025-2026-12-12',
  'docs/integration/artifacts/w11-ev-observation-royal-orchid-fy2024-2026-12-12',
  'docs/integration/artifacts/w11-ev-observation-royal-orchid-fy2025-2026-12-12',
  'docs/integration/artifacts/w11-ev-observation-sinclairs-fy2026-2026-12-17',
] as const;

const IDENTITY_FILES = [
  'docs/integration/artifacts/w11-dj-identity-02-2026-12-04/identity-verification.json',
  'evidence/real-issuer/W11-HOSP-GLEIF-LEI/CHALET-335800Q9XDG5J8BS1M67.json',
  'evidence/real-issuer/W11-HOSP-GLEIF-LEI/EIH-3358004YVEN5OJGKKS69.json',
  'evidence/real-issuer/W11-HOSP-GLEIF-LEI/LEMON_TREE-335800QFBWIUBBCRJN72.json',
  'evidence/real-issuer/W11-HOSP-GLEIF-LEI/ROYAL_ORCHID-9845007AOB4D99CUB667.json',
] as const;

const FAMILY_TO_FIELD: Readonly<Record<string, keyof HospitalityInput>> = {
  'HM-005-occupancy': 'occupancy',
  'HM-007-revpar': 'revpar',
  'HM-008-gop': 'gopMargin',
  'HM-011-ebitda-margin': 'ebitdaMargin',
  'HM-009-revpar-growth': 'revparGrowth',
  'HM-012-roic': 'roic',
  'HM-010-fee-mix': 'feeMix',
  'HM-003-leverage': 'debtEbitda',
};

const FAMILY_ORDER = [
  'HM-005-occupancy',
  'HM-007-revpar',
  'HM-008-gop',
  'HM-011-ebitda-margin',
  'HM-009-revpar-growth',
  'HM-012-roic',
  'HM-010-fee-mix',
  'HM-003-leverage',
] as const;

const HOSPITALITY_BASE: HospitalityInput = {
  businessModel: 'owned',
  occupancy: 72,
  adr: 9000,
  revpar: 6300,
  revparGrowth: 6,
  gopMargin: 32,
  ebitdaMargin: 20,
  feeMix: 45,
  demandQualityMix: 65,
  debtEbitda: 2.4,
  roic: 9,
};

function sha256File(relPath: string): { sha256: string; bytes: number } {
  const full = resolve(REPO, relPath);
  const buf = readFileSync(full);
  return {
    sha256: createHash('sha256').update(buf).digest('hex'),
    bytes: buf.length,
  };
}

function sha256Text(text: string): string {
  return createHash('sha256').update(text, 'utf8').digest('hex');
}

function readJson<T = Record<string, unknown>>(relPath: string): T {
  return JSON.parse(readFileSync(resolve(REPO, relPath), 'utf8')) as T;
}

function gitBlob(relPath: string): string {
  return execFileSync('git', ['hash-object', relPath], { cwd: REPO, encoding: 'utf8' }).trim();
}

function gitHead(): string {
  return execFileSync('git', ['rev-parse', 'HEAD'], { cwd: REPO, encoding: 'utf8' }).trim();
}

function evalBand(bands: ReadonlyArray<ReadonlyArray<string | number>>, value: number): number {
  for (const b of bands) {
    const op = b[0] as string;
    if (op === 'gt' && value > (b[1] as number)) return b[2] as number;
    if (op === 'lt' && value < (b[1] as number)) return b[2] as number;
    if (op === 'range' && value >= (b[1] as number) && value <= (b[2] as number)) return b[3] as number;
  }
  throw new Error(`no band for value ${value}`);
}

interface RawObservationArtifact {
  workItem: string;
  date: string;
  protocol?: string;
  perimeter?: Record<string, unknown>;
  identity?: { lei?: string | null; cin?: string; filingCin?: string; gleifRegisteredAs?: string };
  document: {
    docId: string;
    archivePath: string;
    sha256: string;
    bytes: number;
    locator?: string;
  };
  businessModel: HospitalityInput['businessModel'];
  extractions: ReadonlyArray<{
    field: string;
    value: number;
    unit?: string;
    basis?: string;
  }>;
  missingObservations?: ReadonlyArray<{ field: string; reason: string }>;
  nilByDisclosureObservations?: ReadonlyArray<{ field: string; reason: string; presence?: string }>;
  notApplicableObservations?: ReadonlyArray<{
    field: string;
    genuine?: boolean;
    reason?: string;
    note?: string;
  }>;
  seal: {
    sealBlock: {
      recordId: string;
      sealedAt: string;
      recordDigest: string;
      documentSetDigest?: string;
      extractionSetDigest?: string;
      provenanceDigest?: string;
      quotesVerified?: number;
      quotesUnverified?: number;
    };
  };
  outputs: {
    pillars: Record<string, number>;
    composite: number;
    notApplicable: readonly string[];
    verdict: string;
    qualifiedVerdict: string;
    coverage: { present: number; required: number; ratio: number; missingFields: readonly string[] };
  };
  validation?: { admissible?: boolean; issues?: readonly unknown[] };
  audit?: { agreementPercent?: number; digestsReproduce?: boolean; engineAgrees?: boolean; rehearsal?: boolean };
  digest: string;
}

function observationToInput(obs: RawObservationArtifact): HospitalityInput {
  const rec: Record<string, unknown> = { businessModel: obs.businessModel };
  for (const ex of obs.extractions) {
    rec[ex.field] = ex.value;
  }
  return rec as unknown as HospitalityInput;
}

function canonicalWithoutKeys(obj: Record<string, unknown>, omit: readonly string[]): string {
  const copy: Record<string, unknown> = {};
  for (const k of Object.keys(obj)) {
    if (!omit.includes(k)) copy[k] = obj[k];
  }
  return digestOf(copy);
}

function main(): void {
  const args = process.argv.slice(2);
  const determinismOnly = args.includes('--determinism-only');
  const outIdx = args.indexOf('--out');
  const outPath = outIdx >= 0 ? args[outIdx + 1] : undefined;
  if (outIdx >= 0 && !outPath) {
    throw new Error('--out requires a file path');
  }

  const cal31 = loadHospitalityCalibrationV3();
  const cal30 = readJson<HospitalityCalibrationProfileV3>(
    'iips-platform/src/sector-engines/hospitality/hospitality-calibration-3.0.0.json',
  );
  const cal10 = loadHospitalityCalibration();
  const eng31 = new HospitalityScoreEngineV3(cal31);
  const eng30 = new HospitalityScoreEngineV3(cal30);
  const eng10 = new HospitalityScoreEngine(cal10);

  const observations = OBSERVATION_DIRS.map((dir) => {
    const relPath = `${dir}/observation.json`;
    const artifact = readJson<RawObservationArtifact>(relPath);
    return { dir, relPath, artifact };
  });

  // --- Determinism payload (V-01) ---
  const base31 = eng31.score(HOSPITALITY_BASE);
  const base30 = eng30.score(HOSPITALITY_BASE);
  const base10 = eng10.score(HOSPITALITY_BASE);
  const realScores = observations.map(({ artifact }) => {
    const input = observationToInput(artifact);
    const s31 = eng31.score(input);
    const s30 = eng30.score(input);
    const matchesSealed =
      s31.composite === artifact.outputs.composite &&
      stableStringify(s31.pillars) === stableStringify(artifact.outputs.pillars) &&
      stableStringify([...s31.notApplicable].sort()) ===
        stableStringify([...artifact.outputs.notApplicable].sort());
    const matches30 =
      s31.composite === s30.composite &&
      stableStringify(s31.pillars) === stableStringify(s30.pillars) &&
      stableStringify([...s31.notApplicable].sort()) === stableStringify([...s30.notApplicable].sort());
    const allFiniteInRange = [
      s31.composite,
      ...Object.values(s31.pillars),
    ].every((v) => typeof v === 'number' && Number.isFinite(v) && v >= 0 && v <= 100);
    return {
      recordId: artifact.seal.sealBlock.recordId,
      businessModel: artifact.businessModel,
      v31: s31,
      sealedComposite: artifact.outputs.composite,
      matchesSealed,
      matchesCal30: matches30,
      allFiniteInRange,
    };
  });

  const determinismPayload = {
    head: gitHead(),
    baseObservation: { v31: base31, v30: base30, v10: base10 },
    realObservations: realScores,
  };
  const determinismDigest = sha256Text(stableStringify(determinismPayload));

  if (determinismOnly) {
    process.stdout.write(`${stableStringify({ determinismDigest, determinismPayload })}\n`);
    return;
  }

  // --- Provenance & integrity ---
  const gate = readJson<Record<string, unknown>>(GATE_ARTIFACT);
  const state = readJson<Record<string, unknown>>(STATE_ARTIFACT);
  const frozen = readJson<Record<string, unknown>>(`${D}/e06-frozen-dataset.json`);
  const waiver = readJson<Record<string, unknown>>(`${D}/verification-gate-rev2-waiver.json`);
  const vrPath = `${D}/verification-record-hospitality-2026-12-17-v3.json`;
  const vr = readJson<Record<string, unknown>>(vrPath);
  const frozenV1 = readJson<Record<string, unknown>>(`${D}/e06-frozen-dataset-v1-9c8d3610.json`);
  const rev1ArchivedMeta = archivedRevision1Gate();
  const rev1ArchivedFull = readJson<Record<string, unknown>>(`${D}/verification-gate-rev1-1c4d3be5.json`);
  const rev1ArchivedOmit = [...((rev1ArchivedFull.specificationDigestScope as string[]) ?? []), 'digest'];
  const rev1PreSplit = readJson<Record<string, unknown>>(`${D}/verification-gate-rev1-ee15b76e.json`);
  const rev3ArchivedMeta = archivedRevision3Gate();
  const rev3ArchivedFull = readJson<Record<string, unknown>>(REVISION_3_GATE_ARTIFACT);
  const rev3ArchivedOmit = [...((rev3ArchivedFull.specificationDigestScope as string[]) ?? []), 'digest'];
  const rev4ArchivedMeta = archivedRevision4Gate();
  const rev4ArchivedFull = readJson<Record<string, unknown>>(REVISION_4_GATE_ARTIFACT);
  const rev4ArchivedOmit = [...((rev4ArchivedFull.specificationDigestScope as string[]) ?? []), 'digest'];
  const rev5ArchivedMeta = archivedRevision5Gate();
  const rev5ArchivedFull = readJson<Record<string, unknown>>(REVISION_5_GATE_ARTIFACT);
  const rev5ArchivedOmit = [...((rev5ArchivedFull.specificationDigestScope as string[]) ?? []), 'digest'];
  const template = readJson<Record<string, unknown>>(TEMPLATE_ARTIFACT);

  const gateOmit = [...((gate.specificationDigestScope as string[]) ?? []), 'digest'];
  const canonicalChecks = {
    verificationGateRev6: {
      recorded: gate.digest,
      recomputed: canonicalWithoutKeys(gate, gateOmit),
      match: gate.digest === canonicalWithoutKeys(gate, gateOmit),
    },
    verificationGateRev5Archived: {
      recorded: rev5ArchivedMeta.digest,
      recomputed: canonicalWithoutKeys(rev5ArchivedFull, rev5ArchivedOmit),
      match:
        rev5ArchivedMeta.digest === canonicalWithoutKeys(rev5ArchivedFull, rev5ArchivedOmit) &&
        rev5ArchivedFull.digest === rev5ArchivedMeta.digest,
    },
    verificationGateRev4Archived: {
      recorded: rev4ArchivedMeta.digest,
      recomputed: canonicalWithoutKeys(rev4ArchivedFull, rev4ArchivedOmit),
      match:
        rev4ArchivedMeta.digest === canonicalWithoutKeys(rev4ArchivedFull, rev4ArchivedOmit) &&
        rev4ArchivedFull.digest === rev4ArchivedMeta.digest,
    },
    verificationGateRev3Archived: {
      recorded: rev3ArchivedMeta.digest,
      recomputed: canonicalWithoutKeys(rev3ArchivedFull, rev3ArchivedOmit),
      match:
        rev3ArchivedMeta.digest === canonicalWithoutKeys(rev3ArchivedFull, rev3ArchivedOmit) &&
        rev3ArchivedFull.digest === rev3ArchivedMeta.digest,
    },
    verificationGateRev1Archived: {
      recorded: rev1ArchivedMeta.digest,
      recomputed: canonicalWithoutKeys(rev1ArchivedFull, rev1ArchivedOmit),
      match:
        rev1ArchivedMeta.digest === canonicalWithoutKeys(rev1ArchivedFull, rev1ArchivedOmit) &&
        rev1ArchivedFull.digest === rev1ArchivedMeta.digest,
    },
    verificationGateRev1PreSplit: {
      recorded: rev1PreSplit.digest,
      recomputed: canonicalWithoutKeys(rev1PreSplit, ['digest']),
      match: rev1PreSplit.digest === canonicalWithoutKeys(rev1PreSplit, ['digest']),
    },
    verificationGateRev2Waiver: {
      recorded: waiver.digest,
      recomputed: canonicalWithoutKeys(waiver, ['digest']),
      match: waiver.digest === canonicalWithoutKeys(waiver, ['digest']),
    },
    e06FrozenDataset: {
      recorded: frozen.datasetDigest,
      recomputed: canonicalWithoutKeys(frozen, ['datasetDigest']),
      match: frozen.datasetDigest === canonicalWithoutKeys(frozen, ['datasetDigest']),
    },
    e06FrozenDatasetV1Archived: {
      recorded: frozenV1.datasetDigest,
      recomputed: canonicalWithoutKeys(frozenV1, ['datasetDigest']),
      match: frozenV1.datasetDigest === canonicalWithoutKeys(frozenV1, ['datasetDigest']),
    },
    verificationRecordTemplate: {
      recorded: template.digest,
      recomputed: canonicalWithoutKeys(template, ['digest']),
      match: template.digest === canonicalWithoutKeys(template, ['digest']),
    },
    verificationRecordHospitality: {
      recorded: vr.digest,
      recomputed: canonicalWithoutKeys(vr, ['digest']),
      match: vr.digest === canonicalWithoutKeys(vr, ['digest']),
    },
  };

  const manifestRev13 = readJson<{ digest: string; revision: number; entries: ReadonlyArray<{ path: string; sha256: string }> }>(
    livePinManifestArtifact().path,
  );
  const manifestLive = buildPinManifestCurrentV14();
  const manifestPinChecks = manifestRev13.entries.map((entry) => {
    const actual = sha256File(entry.path);
    return {
      path: entry.path,
      expectedSha256: entry.sha256,
      actualSha256: actual.sha256,
      match: entry.sha256 === actual.sha256,
    };
  });

  const frozenEntries = (frozen.observations as ReadonlyArray<{
    recordId: string;
    artifactDigest: string;
    recordDigest: string;
    sourceSha256: string;
  }>) ?? [];

  const pdfProvenance = observations.map(({ relPath, artifact }) => {
    const p = artifact.document.archivePath;
    const exists = existsSync(resolve(REPO, p));
    const disk = exists ? sha256File(p) : null;
    const { digest: _ignored, ...withoutDigest } = artifact as unknown as Record<string, unknown>;
    void _ignored;
    const obsDigestInsertionOrder = sha256Text(JSON.stringify(withoutDigest));
    const frozenRow = frozenEntries.find((e) => e.recordId === artifact.seal.sealBlock.recordId);
    return {
      recordId: artifact.seal.sealBlock.recordId,
      observationPath: relPath,
      observationRawSha256: sha256File(relPath).sha256,
      observationDigestRecorded: artifact.digest,
      observationDigestMatch: obsDigestInsertionOrder === artifact.digest,
      matchesFrozenDatasetRow:
        frozenRow !== undefined &&
        frozenRow.artifactDigest === artifact.digest &&
        frozenRow.recordDigest === artifact.seal.sealBlock.recordDigest &&
        frozenRow.sourceSha256 === artifact.document.sha256,
      recordDigest: artifact.seal.sealBlock.recordDigest,
      workItem: artifact.workItem,
      docId: artifact.document.docId,
      archivePath: p,
      exists,
      expectedBytes: artifact.document.bytes,
      actualBytes: disk?.bytes ?? null,
      bytesMatch: disk !== null && disk.bytes === artifact.document.bytes,
      expectedSha256: artifact.document.sha256,
      actualSha256: disk?.sha256 ?? null,
      sha256Match: disk !== null && disk.sha256 === artifact.document.sha256,
      quotesVerified: artifact.seal.sealBlock.quotesVerified ?? null,
      quotesUnverified: artifact.seal.sealBlock.quotesUnverified ?? null,
      protocol: artifact.protocol ?? null,
    };
  });

  // --- V-02 / V-03: 72 boundary probes ---
  const ratifiedLadder = [...cal31.ratification.ratifiedScores].sort((a, b) => a - b);
  const ratifiedSet = new Set(ratifiedLadder);
  const eps = 1e-6;
  const boundaryProbes: Array<{
    family: string;
    cut: number;
    below: number;
    at: number;
    above: number;
    allInLadder: boolean;
    monotoneDirection: 'non-decreasing' | 'non-increasing' | 'violation';
  }> = [];
  const inclusiveOverlaps: Array<{ family: string; cut: number; matchingRows: number; winnerScore: number }> = [];

  for (const family of FAMILY_ORDER) {
    const bands = cal31.bandScores[family] as unknown as Array<Array<string | number>>;
    const cuts = Array.from(
      new Set(
        bands.flatMap((b) => (b[0] === 'range' ? [b[1] as number, b[2] as number] : [b[1] as number])),
      ),
    ).sort((a, b) => a - b);
    const higherIsBetter = family !== 'HM-003-leverage';
    for (const cut of cuts) {
      const below = evalBand(bands, cut - eps);
      const at = evalBand(bands, cut);
      const above = evalBand(bands, cut + eps);
      const allInLadder = ratifiedSet.has(below) && ratifiedSet.has(at) && ratifiedSet.has(above);
      const okMono = higherIsBetter ? below <= at && at <= above : below >= at && at >= above;
      boundaryProbes.push({
        family,
        cut,
        below,
        at,
        above,
        allInLadder,
        monotoneDirection: okMono
          ? higherIsBetter
            ? 'non-decreasing'
            : 'non-increasing'
          : 'violation',
      });
      const matchesAtCut = bands.filter((b) => {
        if (b[0] === 'gt') return cut > (b[1] as number);
        if (b[0] === 'lt') return cut < (b[1] as number);
        return cut >= (b[1] as number) && cut <= (b[2] as number);
      });
      if (matchesAtCut.length > 1) {
        inclusiveOverlaps.push({
          family,
          cut,
          matchingRows: matchesAtCut.length,
          winnerScore: at,
        });
      }
    }
  }

  const realExactCutHits: Array<{ recordId: string; family: string; field: string; value: number; score: number }> = [];
  for (const { artifact } of observations) {
    for (const family of FAMILY_ORDER) {
      const field = FAMILY_TO_FIELD[family];
      const ex = artifact.extractions.find((e) => e.field === field);
      if (!ex) continue;
      const bands = cal31.bandScores[family] as unknown as Array<Array<string | number>>;
      const cuts = new Set(
        bands.flatMap((b) => (b[0] === 'range' ? [b[1] as number, b[2] as number] : [b[1] as number])),
      );
      if (cuts.has(ex.value)) {
        realExactCutHits.push({
          recordId: artifact.seal.sealBlock.recordId,
          family,
          field,
          value: ex.value,
          score: evalBand(bands, ex.value),
        });
      }
    }
  }

  // --- V-05: posture & metadata drift ---
  const acceptanceRev10 = readJson<{ engines: ReadonlyArray<Record<string, unknown>>; digest: string }>(
    'docs/integration/artifacts/w11-de-pa-w11-ver-01-rev7-2026-12-21/v3-acceptance-evidence-rev10.json',
  );
  const accHosp = acceptanceRev10.engines.find((e) => e.engineId === 'sector.hospitality') ?? {};
  const regEntry = getEngineEntryV3('sector.hospitality');
  const regBlob = gitBlob('iips-platform/src/integration/EngineRegistry.ts');
  const v05 = {
    calibration31Governance: {
      version: cal31.version,
      status: cal31.governance.status,
      liveQualificationAllowed: cal31.governance.liveQualificationAllowed,
      certified: cal31.governance.certified,
    },
    calibration30Governance: {
      version: cal30.version,
      status: cal30.governance.status,
      liveQualificationAllowed: cal30.governance.liveQualificationAllowed,
      certified: cal30.governance.certified,
    },
    registryV3Count: CERTIFIED_ENGINES_V3.length,
    registryHospitalityEntry: regEntry,
    isCertifiedV3Hospitality: isCertifiedV3Engine('sector.hospitality'),
    engineRegistryGitBlob: regBlob,
    engineRegistryMatchesNp12ApprovedBlob: regBlob === 'd3a5e0cfe6f543498c91468c43896c3741059f5e',
    acceptanceRev10HospitalityHeader: {
      engineFile: accHosp.engineFile,
      calibrationFile: accHosp.calibrationFile,
      calibrationVersion: accHosp.calibrationVersion,
      calibrationFileMismatch:
        accHosp.calibrationVersion === '3.1.0' &&
        !String(accHosp.calibrationFile).endsWith('hospitality-calibration-3.1.0.json'),
    },
  };

  // --- V-06: weight sums & model counts ---
  const weightSums = Object.entries(cal31.businessModels).map(([model, prof]) => {
    const sum = Object.values(prof.weights).reduce((a, b) => a + b, 0);
    return { model, sum: Number(sum.toFixed(12)), exactOne: Math.abs(sum - 1) <= 1e-12 };
  });
  const realModelCounts: Record<string, number> = {};
  for (const { artifact } of observations) {
    realModelCounts[artifact.businessModel] = (realModelCounts[artifact.businessModel] ?? 0) + 1;
  }

  // --- V-07: PA 014 (EBITDA x2) & PA 017 (ROIC x2) ---
  const v1GopBands = cal10.bandScores['HM-008-gop'] as unknown as Array<Array<string | number>>;
  const v1RevGrowthBands = cal10.bandScores['HM-009-revpar-growth'] as unknown as Array<Array<string | number>>;
  const v3EbitdaBands = cal31.bandScores['HM-011-ebitda-margin'] as unknown as Array<Array<string | number>>;
  const v3RoicBands = cal31.bandScores['HM-012-roic'] as unknown as Array<Array<string | number>>;

  const v07Real = observations.map(({ artifact }) => {
    const eb = artifact.extractions.find((e) => e.field === 'ebitdaMargin')?.value ?? null;
    const ro = artifact.extractions.find((e) => e.field === 'roic')?.value ?? null;
    const ebV1 = eb === null ? null : evalBand(v1GopBands, eb * 2);
    const ebV3 = eb === null ? null : evalBand(v3EbitdaBands, eb);
    const roV1 = ro === null ? null : evalBand(v1RevGrowthBands, ro * 2);
    const roV3 = ro === null ? null : evalBand(v3RoicBands, ro);
    return {
      recordId: artifact.seal.sealBlock.recordId,
      ebitdaMargin: eb,
      ebitdaV1DoubledOnGop: ebV1,
      ebitdaV3UndoubledOnHm011: ebV3,
      ebitdaDelta: ebV1 !== null && ebV3 !== null ? ebV3 - ebV1 : null,
      roic: ro,
      roicV1DoubledOnRevparGrowth: roV1,
      roicV3UndoubledOnHm012: roV3,
      roicDelta: roV1 !== null && roV3 !== null ? roV3 - roV1 : null,
    };
  });

  const v07 = {
    baseObservationSynthetic: {
      note: 'SYNTHETIC BASE OBSERVATION (w11dcEvidence.ts) — NOT real-issuer evidence',
      ebitdaMargin: HOSPITALITY_BASE.ebitdaMargin,
      roic: HOSPITALITY_BASE.roic,
      v1Profitability: base10.pillars.profitability,
      v3Profitability: base31.pillars.profitability,
      v1CapitalRisk: base10.pillars.capitalRisk,
      v3CapitalRisk: base31.pillars.capitalRisk,
      v1Composite: base10.composite,
      v3Composite: base31.composite,
      ebitdaBandV1: evalBand(v1GopBands, HOSPITALITY_BASE.ebitdaMargin * 2),
      ebitdaBandV3: evalBand(v3EbitdaBands, HOSPITALITY_BASE.ebitdaMargin),
      roicBandV1: evalBand(v1RevGrowthBands, HOSPITALITY_BASE.roic * 2),
      roicBandV3: evalBand(v3RoicBands, HOSPITALITY_BASE.roic),
    },
    realObservations: v07Real,
    summary: {
      ebitdaPopulated: v07Real.filter((r) => r.ebitdaMargin !== null).length,
      ebitdaStrictlyLowered: v07Real.filter((r) => (r.ebitdaDelta ?? 0) < 0).length,
      ebitdaEqual: v07Real.filter((r) => r.ebitdaDelta === 0).length,
      ebitdaInflated: v07Real.filter((r) => (r.ebitdaDelta ?? 0) > 0).length,
      roicPopulated: v07Real.filter((r) => r.roic !== null).length,
      roicStrictlyLowered: v07Real.filter((r) => (r.roicDelta ?? 0) < 0).length,
      roicEqual: v07Real.filter((r) => r.roicDelta === 0).length,
      roicInflated: v07Real.filter((r) => (r.roicDelta ?? 0) > 0).length,
    },
  };

  // --- V-08: ratified-ladder conformance on real data ---
  const rungCounts: Record<string, number> = {};
  for (const rung of ratifiedLadder) rungCounts[String(rung)] = 0;
  let outOfLadderCount = 0;
  let totalEmittedCells = 0;

  const scoreMatrix = observations.map(({ artifact }) => {
    const cells: Record<string, { state: string; value?: number; score?: number; reason?: string }> = {};
    for (const family of FAMILY_ORDER) {
      const field = FAMILY_TO_FIELD[family];
      const ex = artifact.extractions.find((e) => e.field === field);
      if (ex) {
        const bands = cal31.bandScores[family] as unknown as Array<Array<string | number>>;
        const score = evalBand(bands, ex.value);
        totalEmittedCells++;
        if (ratifiedSet.has(score)) {
          rungCounts[String(score)]++;
        } else {
          outOfLadderCount++;
        }
        cells[family] = { state: 'PRESENT', value: ex.value, score };
      } else {
        const na = artifact.notApplicableObservations?.find((n) => n.field === field);
        if (na) {
          cells[family] = { state: 'NOT_APPLICABLE', reason: na.reason ?? 'UNKNOWN' };
        } else {
          const miss = artifact.missingObservations?.find((m) => m.field === field);
          cells[family] = { state: 'MISSING', reason: miss?.reason ?? 'NOT_RECORDED' };
        }
      }
    }
    return {
      recordId: artifact.seal.sealBlock.recordId,
      businessModel: artifact.businessModel,
      composite: artifact.outputs.composite,
      cells,
    };
  });

  const emittedUnique = ratifiedLadder.filter((r) => rungCounts[String(r)] > 0);
  const missingRungs = ratifiedLadder.filter((r) => rungCounts[String(r)] === 0);
  const v08 = {
    ratifiedLadder,
    calibrationReachableRungs: Array.from(
      new Set(boundaryProbes.flatMap((p) => [p.below, p.at, p.above])),
    ).sort((a, b) => a - b),
    totalCells: observations.length * FAMILY_ORDER.length,
    totalEmittedCells,
    outOfLadderCount,
    rungCounts,
    emittedUnique,
    emittedCount: emittedUnique.length,
    missingRungs,
    missingRungTriggers: {
      '30': 'HM-003-leverage: debtEbitda > 5 (max observed in frozen set: see v09.families)',
      '35': 'HM-005-occupancy: occupancy < 60 (min observed in frozen set: see v09.families)',
    },
    scoreMatrix,
  };

  // --- V-09: observation audit & two-sided band-family coverage ---
  const familyCoverage = FAMILY_ORDER.map((family) => {
    const field = FAMILY_TO_FIELD[family];
    const bands = cal31.bandScores[family] as unknown as Array<Array<string | number>>;
    const cuts = Array.from(
      new Set(
        bands.flatMap((b) => (b[0] === 'range' ? [b[1] as number, b[2] as number] : [b[1] as number])),
      ),
    ).sort((a, b) => a - b);
    const values: Array<{ recordId: string; value: number; score: number }> = [];
    let missingCount = 0;
    let genuineNaCount = 0;
    let nilCount = 0;
    for (const { artifact } of observations) {
      const ex = artifact.extractions.find((e) => e.field === field);
      if (ex) {
        values.push({
          recordId: artifact.seal.sealBlock.recordId,
          value: ex.value,
          score: evalBand(bands, ex.value),
        });
      } else {
        const na = artifact.notApplicableObservations?.find((n) => n.field === field && n.genuine === true);
        if (na) genuineNaCount++;
        else if (artifact.nilByDisclosureObservations?.some((n) => n.field === field)) nilCount++;
        else missingCount++;
      }
    }
    const nums = values.map((v) => v.value);
    const min = nums.length > 0 ? Math.min(...nums) : null;
    const max = nums.length > 0 ? Math.max(...nums) : null;
    const cutChecks = cuts.map((cut) => {
      const lt = nums.filter((v) => v < cut).length;
      const eq = nums.filter((v) => v === cut).length;
      const gt = nums.filter((v) => v > cut).length;
      return { cut, lt, eq, gt, strictlyBothSides: lt > 0 && gt > 0 };
    });
    const distinctScores = Array.from(new Set(values.map((v) => v.score))).sort((a, b) => a - b);
    return {
      family,
      field,
      populated: values.length,
      missing: missingCount,
      genuineNotApplicable: genuineNaCount,
      nilByDisclosure: nilCount,
      min,
      max,
      cuts,
      cutChecks,
      distinctScores,
      twoSidedStrict: cutChecks.some((c) => c.strictlyBothSides),
      multiBandEmitted: distinctScores.length >= 2,
    };
  });

  // Duplicate workItem labels & empty issuerLei
  const workItemMap: Record<string, string[]> = {};
  for (const { artifact } of observations) {
    const wi = artifact.workItem;
    if (!workItemMap[wi]) workItemMap[wi] = [];
    workItemMap[wi].push(artifact.seal.sealBlock.recordId);
  }
  const duplicateWorkItems = Object.entries(workItemMap)
    .filter(([, ids]) => ids.length > 1)
    .map(([workItem, recordIds]) => ({ workItem, recordIds }));

  const frozenObs = (frozen.observations as ReadonlyArray<{ recordId: string; issuerLei: string }>) ?? [];
  const emptyLeiRecords = frozenObs.filter((o) => !o.issuerLei || o.issuerLei.trim() === '').map((o) => o.recordId);
  const ihclIdentity = readJson<{
    claimedIdentity?: Record<string, unknown>;
    digest?: string;
    determination?: Record<string, unknown>;
  }>('docs/integration/artifacts/w11-dj-identity-02-2026-12-04/identity-verification.json');

  // eih-fy2025 Note 31 sensitivity arithmetic from W11-EV-INDEPENDENT-AUDIT-2026-12-12.md §7.2 & §7.4(a)
  const pbt = 9487.16;
  const exceptional = -1320.75;
  const finCosts = 230.89;
  const pbtExExc = pbt - exceptional; // 10807.91
  const taxRate = (2434.48 + 479.75) / pbtExExc;
  const avgIc = ((54093.08 + 2340.40 + 183.83 + 2435.32) + (47438.15 + 2502.20 + 148.42 + 1959.87)) / 2;
  const finIncLocator = 811.40 + 38.20 + 0.12 + 288.85;
  const finIncNote31 = 811.40 + 2.62 + 0.08 + 288.85;
  const ebitSealed = pbtExExc + finCosts - finIncLocator;
  const ebitNote31 = pbtExExc + finCosts - finIncNote31;
  const nopatSealed = ebitSealed * (1 - taxRate);
  const nopatNote31 = ebitNote31 * (1 - taxRate);
  const roicSealedCalc = (nopatSealed / avgIc) * 100;
  const roicNote31Calc = (nopatNote31 / avgIc) * 100;
  const eihFy2025Obs = observations.find((o) => o.artifact.seal.sealBlock.recordId === 'EIH-FY2026-OBSERVATION-01')?.artifact;
  const eihFy2025SealedRoic = eihFy2025Obs?.extractions.find((e) => e.field === 'roic')?.value ?? null;

  // Stale ihcl-fy2025 perimeter note check
  const ihcl25Note = String(
    observations.find((o) => o.artifact.seal.sealBlock.recordId === 'IHCL-FY2025-OBSERVATION-01')?.artifact.perimeter?.note ?? '',
  );
  const ihcl26FeeMixNote = String(
    observations.find((o) => o.artifact.seal.sealBlock.recordId === 'IHCL-FY2026-OBSERVATION-01')?.artifact.perimeter?.feeMix ?? '',
  );

  const v09 = {
    distinctIssuers: new Set(
      observations.map(({ artifact }) => {
        const id = artifact.identity?.lei ?? artifact.identity?.cin ?? artifact.seal.sealBlock.recordId.split('-FY')[0];
        return id;
      }),
    ).size,
    observations: observations.length,
    familiesPopulated: familyCoverage.filter((f) => f.populated > 0).length,
    familiesTwoSidedStrict: familyCoverage.filter((f) => f.twoSidedStrict).length,
    familiesMultiBandEmitted: familyCoverage.filter((f) => f.multiBandEmitted).length,
    familiesSingleSidedPopulated: familyCoverage.filter((f) => f.populated > 0 && !f.twoSidedStrict).map((f) => f.family),
    familiesUnpopulated: familyCoverage.filter((f) => f.populated === 0).map((f) => f.family),
    familyCoverage,
    duplicateWorkItems,
    emptyIssuerLeiInFrozenDataset: emptyLeiRecords,
    ihclAuthoritativeIdentityCrossRef: {
      artifact: 'docs/integration/artifacts/w11-dj-identity-02-2026-12-04/identity-verification.json',
      digest: ihclIdentity.digest,
      claimedIdentity: ihclIdentity.claimedIdentity,
    },
    ihclFy2025StalePerimeterNote: {
      ihclFy2025Note: ihcl25Note,
      ihclFy2026ActualFeeMixPerimeter: ihcl26FeeMixNote,
      contradictionPresent: ihcl25Note.includes('FY2026 record whose feeMix is standalone') && ihcl26FeeMixNote.startsWith('CONSOLIDATED'),
    },
    eihFy2025Note31AuditArithmetic: {
      note: 'Recomputed from published printed figures in W11-EV-INDEPENDENT-AUDIT-2026-12-12.md §7.2 & §7.4(a); NOT a fresh PDF extraction (pypdf absent locally). Note: audit §7.4(a) erroneously estimated ~0.06 pt; exact arithmetic is deltaRoicPctPts below.',
      financeIncomeLocatorSum: Number(finIncLocator.toFixed(6)),
      financeIncomeNote31Sum: Number(finIncNote31.toFixed(6)),
      financeIncomeDeltaInrMillion: Number((finIncLocator - finIncNote31).toFixed(6)),
      averageInvestedCapitalInrMillion: Number(avgIc.toFixed(6)),
      effectiveTaxRate: Number(taxRate.toFixed(10)),
      ebitSealed: Number(ebitSealed.toFixed(6)),
      ebitNote31: Number(ebitNote31.toFixed(6)),
      nopatSealed: Number(nopatSealed.toFixed(6)),
      nopatNote31: Number(nopatNote31.toFixed(6)),
      roicSealedInArtifact: eihFy2025SealedRoic,
      roicSealedRecomputed: Number(roicSealedCalc.toFixed(10)),
      roicNote31Recomputed: Number(roicNote31Calc.toFixed(10)),
      deltaRoicPctPts: Number((roicNote31Calc - roicSealedCalc).toFixed(10)),
      bandSealed: evalBand(v3RoicBands, roicSealedCalc),
      bandNote31: evalBand(v3RoicBands, roicNote31Calc),
      bandUnchanged: evalBand(v3RoicBands, roicSealedCalc) === evalBand(v3RoicBands, roicNote31Calc),
    },
  };

  // --- V-10: real-data refusal posture vs synthetic machinery replay ---
  let realPresent = 0;
  let realMissing = 0;
  let realGenuineNa = 0;
  let realNilByDisclosure = 0;
  let realRoicNonPositivePbt = 0;
  const realRoicValues: Array<{ recordId: string; roic: number }> = [];
  for (const { artifact } of observations) {
    for (const family of FAMILY_ORDER) {
      const field = FAMILY_TO_FIELD[family];
      const ex = artifact.extractions.find((e) => e.field === field);
      if (ex) {
        realPresent++;
        if (field === 'roic') realRoicValues.push({ recordId: artifact.seal.sealBlock.recordId, roic: ex.value });
      } else if (artifact.notApplicableObservations?.some((n) => n.field === field && n.genuine === true)) {
        realGenuineNa++;
      } else if (artifact.nilByDisclosureObservations?.some((n) => n.field === field)) {
        realNilByDisclosure++;
      } else {
        realMissing++;
        if (field === 'roic' && artifact.missingObservations?.some((m) => m.field === 'roic' && m.reason === 'NEGATIVE_BASE')) {
          realRoicNonPositivePbt++;
        }
      }
    }
  }

  const HOSP_SYNTH_ID = 'IN:EQISIN:IN0000000112';
  const hospSynthIssuer = issuer({
    issuerId: HOSP_SYNTH_ID,
    legalName: 'Synthetic Hospitality Fixture Co',
    sector: 'Hospitality',
    subSegment: 'upscale',
  });
  const CLOSING = { allowClosingBalanceRatioDerivations: true } as const;

  function makeRoicDataset(
    overrides: Partial<Record<string, NumericObservation | undefined>>,
    opts?: { debt?: { st: number; cm: number; lt: number; lease: number }; schema?: DatasetContent['datasetSchema'] },
  ): DatasetContent {
    const { values, derived } = tradingPeriodValues({
      fiscal: { periodEnd: FY26.periodEnd },
      revenue: 3000,
      ebitda: 900,
      netProfit: 450,
      grossDebt: opts?.debt
        ? { shortTerm: opts.debt.st, currentMaturities: opts.debt.cm, longTerm: opts.debt.lt, leases: opts.debt.lease }
        : { shortTerm: 100, currentMaturities: 50, longTerm: 200, leases: 50 },
      capex: 100,
    });
    const v = { ...(values as Record<string, NumericObservation>) };
    v.PROFIT_BEFORE_TAX = filed(1000, FY26.periodEnd);
    v.FINANCE_COSTS = filed(0, FY26.periodEnd);
    v.TAX_EXPENSE = filed(250, FY26.periodEnd);
    v.TOTAL_EQUITY = filed(2000, FY26.periodEnd);
    v.CASH_AND_CASH_EQUIVALENTS = filed(200, FY26.periodEnd);
    for (const [k, val] of Object.entries(overrides)) {
      if (val === undefined) delete v[k];
      else v[k] = val;
    }
    return dataset({
      datasetSchema: opts?.schema ?? V6_DATASET_SCHEMA,
      issuers: [hospSynthIssuer],
      periods: [
        period({
          issuerId: HOSP_SYNTH_ID,
          fiscal: FY26,
          values: v as Partial<Record<LineItemId, NumericObservation>>,
          derived: derived as Partial<Record<LineItemId, NumericObservation>>,
        }),
      ],
    });
  }

  function runQualField(content: DatasetContent, field: string, policy?: Record<string, boolean>) {
    const report = qualifyIssuerToEngines({
      content,
      issuerId: HOSP_SYNTH_ID,
      asOf: AS_OF,
      engineIds: ['sector.hospitality'],
      ...(policy ? { policy } : {}),
    });
    const eng = report.engines[0]!;
    const f = eng.fields.find((x) => x.field === field)!;
    return {
      field,
      outcome: f.outcome,
      codes: [...f.codes],
      value: f.value,
      note: f.note,
    };
  }

  const syntheticRefusals = {
    note: 'SYNTHETIC MACHINERY REPLAY ONLY — NOT real-issuer evidence; verifies resolve.ts refusal codes for V-10',
    roicPositiveBaseline: runQualField(makeRoicDataset({}), 'roic', CLOSING),
    roicPbtZero: runQualField(makeRoicDataset({ PROFIT_BEFORE_TAX: filed(0, FY26.periodEnd) }), 'roic', CLOSING),
    roicPbtNegative: runQualField(makeRoicDataset({ PROFIT_BEFORE_TAX: filed(-500, FY26.periodEnd) }), 'roic', CLOSING),
    roicEffectiveTaxAboveOne: runQualField(makeRoicDataset({ TAX_EXPENSE: filed(1500, FY26.periodEnd) }), 'roic', CLOSING),
    roicEffectiveTaxNegative: runQualField(makeRoicDataset({ TAX_EXPENSE: filed(-100, FY26.periodEnd) }), 'roic', CLOSING),
    roicMissingTax: runQualField(makeRoicDataset({ TAX_EXPENSE: undefined }), 'roic', CLOSING),
    roicImputedPbt: runQualField(makeRoicDataset({ PROFIT_BEFORE_TAX: imputed(1000, FY26.periodEnd) }), 'roic', CLOSING),
    roicInvestedCapitalZero: runQualField(
      makeRoicDataset({ TOTAL_EQUITY: filed(0, FY26.periodEnd), CASH_AND_CASH_EQUIVALENTS: filed(400, FY26.periodEnd) }),
      'roic',
      CLOSING,
    ),
    roicInvestedCapitalNegative: runQualField(
      makeRoicDataset({ TOTAL_EQUITY: filed(0, FY26.periodEnd), CASH_AND_CASH_EQUIVALENTS: filed(600, FY26.periodEnd) }),
      'roic',
      CLOSING,
    ),
    roicPolicyGateClosed: runQualField(makeRoicDataset({}), 'roic'),
    feeMixMissing: runQualField(
      makeRoicDataset({ MANAGEMENT_AND_FRANCHISE_FEE_REVENUE: missing('NOT_REPORTED', { periodEnd: FY26.periodEnd }) }),
      'feeMix',
    ),
    feeMixUnboundNilV6: runQualField(
      makeRoicDataset({
        MANAGEMENT_AND_FRANCHISE_FEE_REVENUE: nilByDisclosure(FILING, {
          periodEnd: FY26.periodEnd,
          statement: 'Note X: Management fee income — Nil',
          filingRef: FILING.ref,
        }),
      }),
      'feeMix',
    ),
    feeMixWrongClassNilV6: runQualField(
      makeRoicDataset({
        MANAGEMENT_AND_FRANCHISE_FEE_REVENUE: nilByDisclosure(FILING, {
          periodEnd: FY26.periodEnd,
          statement: 'Note X: Borrowings — Nil',
          filingRef: FILING.ref,
          nilBinding: { section: 'BS', class: 'BORROWINGS', scope: 'CONSOLIDATED_GROUP' },
        }),
      }),
      'feeMix',
    ),
    feeMixBoundNilV6: runQualField(
      makeRoicDataset({
        MANAGEMENT_AND_FRANCHISE_FEE_REVENUE: nilByDisclosure(FILING, {
          periodEnd: FY26.periodEnd,
          statement: 'Note X: Management fee income — Nil',
          filingRef: FILING.ref,
          nilBinding: { section: 'PNL', class: 'INCOME', scope: 'CONSOLIDATED_GROUP' },
        }),
      }),
      'feeMix',
    ),
  };

  let executeMixedLiveError: string | null = null;
  try {
    const adapter = new EngineApiAdapter();
    adapter.executeMixed({
      engineId: 'sector.hospitality',
      executionScope: 'LIVE_QUALIFICATION',
      engineVersionMode: 'BATCH4_V2_MIXED',
      input: HOSPITALITY_BASE,
    } as never);
  } catch (err) {
    executeMixedLiveError = err instanceof Error ? err.message : String(err);
  }

  /* Real-issuer qualification replays using exact audited figures from PR #849 (LTHL FY2021) & PR #850 (Sinclairs FY2026). */
  const lthlFy21Fiscal = {
    fiscalYear: 2021,
    kind: 'ANNUAL' as const,
    periodStart: '2020-04-01',
    periodEnd: '2021-03-31',
    months: 12,
  };
  const lthlFiling = { kind: 'FILING' as const, ref: 'LTHL-AR-FY2021' };
  const lthlIssuer = issuer({ issuerId: 'IN-LEMON-TREE-HOTELS-LIMITED', legalName: 'Lemon Tree Hotels Limited', sector: 'Hospitality', subSegment: 'managed' });
  const lthlConsBase = period({
    issuerId: lthlIssuer.issuerId,
    fiscal: lthlFy21Fiscal,
    values: {
      REVENUE_FROM_OPERATIONS: filed(25_172.04, '2021-03-31'),
      MANAGEMENT_AND_FRANCHISE_FEE_REVENUE: filed(311.80, '2021-03-31'),
      PROFIT_BEFORE_TAX: filed(-21_874.42, '2021-03-31'),
      FINANCE_COSTS: filed(19_045.72, '2021-03-31'),
      TAX_EXPENSE: filed(-3_220.25, '2021-03-31'),
      TOTAL_EQUITY: filed(153_496.83, '2021-03-31'),
      CASH_AND_CASH_EQUIVALENTS: filed(12_745.72, '2021-03-31'),
      SHORT_TERM_BORROWINGS: filed(5_955.98, '2021-03-31'),
      CURRENT_MATURITIES_OF_LONG_TERM_DEBT: filed(11_219.48, '2021-03-31'),
      LONG_TERM_BORROWINGS: filed(151_351.15, '2021-03-31'),
      LEASE_LIABILITIES: filed(46_795.50, '2021-03-31'),
    },
  });
  const lthlConsRep = qualifyIssuerToEngines({
    content: dataset({ datasetSchema: V6_DATASET_SCHEMA, issuers: [lthlIssuer], periods: [lthlConsBase] }),
    issuerId: lthlIssuer.issuerId,
    asOf: '2021-06-15',
    engineIds: ['sector.hospitality'],
    policy: CLOSING,
  });
  const lthlSaBase = period({
    issuerId: lthlIssuer.issuerId,
    fiscal: lthlFy21Fiscal,
    values: {
      REVENUE_FROM_OPERATIONS: filed(7_991.57, '2021-03-31'),
      MANAGEMENT_AND_FRANCHISE_FEE_REVENUE: filed(2_042.47, '2021-03-31'),
    },
  });
  const lthlSaRep = qualifyIssuerToEngines({
    content: dataset({
      datasetSchema: V6_DATASET_SCHEMA,
      issuers: [lthlIssuer],
      periods: [{ ...lthlSaBase, period: { ...lthlSaBase.period, statementScope: 'STANDALONE' } }],
    }),
    issuerId: lthlIssuer.issuerId,
    asOf: '2021-06-15',
    engineIds: ['sector.hospitality'],
    policy: { requiredStatementScope: 'STANDALONE' },
  });
  const sincIssuer = issuer({ issuerId: 'IN-SINCLAIRS-HOTELS-LIMITED', legalName: 'Sinclairs Hotels Limited', sector: 'Hospitality', subSegment: 'owned' });
  const sincFiling = { kind: 'FILING' as const, ref: 'SINCLAIRS-AR-FY2026' };
  const sincNilBorrow = (stmt: string) =>
    nilByDisclosure(sincFiling, {
      periodEnd: '2026-03-31',
      statement: stmt,
      filingRef: sincFiling.ref,
      nilBinding: { section: 'BS', class: 'BORROWINGS', scope: 'STANDALONE_COMPANY' },
    });
  const sincBase = period({
    issuerId: sincIssuer.issuerId,
    fiscal: FY26,
    values: {
      REVENUE_FROM_OPERATIONS: filed(5_923.91, '2026-03-31'),
      EBITDA: filed(2_215.39, '2026-03-31'),
      SHORT_TERM_BORROWINGS: sincNilBorrow('No borrowings (Note 36 p.62; CARO 3(ix)(a) p.30)'),
      CURRENT_MATURITIES_OF_LONG_TERM_DEBT: sincNilBorrow('No borrowings (Note 19 p.53; Note 36 p.62)'),
      LONG_TERM_BORROWINGS: sincNilBorrow('No borrowings / term loans (CARO 3(ix)(a)/(c) p.30; Note 36 p.62)'),
      LEASE_LIABILITIES: filed(3_438.78, '2026-03-31'),
      CASH_AND_CASH_EQUIVALENTS: filed(57.46, '2026-03-31'),
      TOTAL_EQUITY: filed(12_116.65, '2026-03-31'),
    },
  });
  const sincRep = qualifyIssuerToEngines({
    content: dataset({
      datasetSchema: V6_DATASET_SCHEMA,
      issuers: [sincIssuer],
      periods: [{ ...sincBase, period: { ...sincBase.period, statementScope: 'STANDALONE' } }],
    }),
    issuerId: sincIssuer.issuerId,
    asOf: '2026-08-11',
    engineIds: ['sector.hospitality'],
    policy: { requiredStatementScope: 'STANDALONE' },
  });
  const pickField = (rep: ReturnType<typeof qualifyIssuerToEngines>, f: string) => {
    const found = rep.engines[0]?.fields.find((x) => x.field === f);
    return found ? { field: f, outcome: found.outcome, codes: found.codes, value: found.value } : null;
  };
  const realIssuerQualificationReplays = {
    lthlFy2021Consolidated: {
      source: 'LTHL_Annual_Report_2020_21.pdf (PR #849)',
      asOf: '2021-06-15',
      roic: pickField(lthlConsRep, 'roic'),
      feeMix: pickField(lthlConsRep, 'feeMix'),
    },
    lthlFy2021StandaloneNote20: {
      source: 'LTHL_Annual_Report_2020_21.pdf SA Note 20 p.223 (2,042.47 / 7,991.57)',
      asOf: '2021-06-15',
      feeMix: pickField(lthlSaRep, 'feeMix'),
    },
    sinclairsFy2026StandaloneSoleEntity: {
      source: 'Sinclairs_Annual_Report_2025-26.pdf (PR #850; 3 bound NIL_BY_DISCLOSURE borrowings + 3,438.78 Ind AS 116 leases)',
      asOf: '2026-08-11',
      debtEbitda: pickField(sincRep, 'debtEbitda'),
    },
  };
  void lthlFiling;

  const v10 = {
    realDataCounts: {
      present: realPresent,
      missing: realMissing,
      genuineNotApplicable: realGenuineNa,
      structuredNilByDisclosureInputs: realNilByDisclosure,
      roicPopulatedCount: realRoicValues.length,
      roicMin: Math.min(...realRoicValues.map((r) => r.roic)),
      roicMax: Math.max(...realRoicValues.map((r) => r.roic)),
      roicNonPositivePbtCount: realRoicNonPositivePbt,
    },
    realIssuerQualificationReplays,
    syntheticRefusals,
    liveQualificationGuardCheck: {
      isCertifiedV3Hospitality: isCertifiedV3Engine('sector.hospitality'),
      executeMixedLiveError,
    },
  };

  // --- V-11: HM-R2 residual verification ---
  const dqValues = [0, 39, 40, 60, 80, 100];
  const hmR2Grid: Array<{
    calibration: '3.1.0' | '3.0.0';
    businessModel: string;
    revpar: number | null;
    baselineComposite: number;
    maxDelta: number;
  }> = [];
  for (const [label, eng] of [
    ['3.1.0', eng31] as const,
    ['3.0.0', eng30] as const,
  ]) {
    for (const model of Object.keys(cal31.businessModels)) {
      for (const rev of [4000, undefined] as const) {
        const base = eng.score({
          businessModel: model as HospitalityInput['businessModel'],
          occupancy: 75,
          revpar: rev,
          revparGrowth: 10,
          ebitdaMargin: 30,
          debtEbitda: 2.5,
          roic: 12,
          feeMix: 20,
        } as unknown as HospitalityInput).composite;
        const maxDelta = Math.max(
          ...dqValues.map((dq) =>
            Math.abs(
              eng.score({
                businessModel: model as HospitalityInput['businessModel'],
                occupancy: 75,
                revpar: rev,
                revparGrowth: 10,
                ebitdaMargin: 30,
                debtEbitda: 2.5,
                roic: 12,
                feeMix: 20,
                demandQualityMix: dq,
              } as unknown as HospitalityInput).composite - base,
            ),
          ),
        );
        hmR2Grid.push({ calibration: label, businessModel: model, revpar: rev ?? null, baselineComposite: base, maxDelta });
      }
    }
  }
  const hmR2RealSweep = observations.map(({ artifact }) => {
    const input = observationToInput(artifact);
    const base = eng31.score(input).composite;
    const maxDelta = Math.max(
      ...dqValues.map((dq) =>
        Math.abs(eng31.score({ ...input, demandQualityMix: dq } as HospitalityInput).composite - base),
      ),
    );
    return { recordId: artifact.seal.sealBlock.recordId, baselineComposite: base, maxDelta };
  });
  const dqMapping = allFieldMappings().find(
    (m) => m.engineId === 'sector.hospitality' && m.field === 'demandQualityMix',
  );
  /* Programmatic RD-02 bounded-waiver composite spread for HM-010-fee-mix unexercised > 15% band. */
  const feeModels: readonly HospitalityInput['businessModel'][] = ['owned', 'leased', 'managed', 'asset-light', 'franchised'];
  const feeBands = cal31.bandScores['HM-010-fee-mix'] as unknown as Array<Array<string | number>>;
  const feeBandLow = evalBand(feeBands, 5);
  const feeBandHigh = evalBand(feeBands, 60);
  const rd02FeeMixBound = {
    exercisedRung: feeBandLow,
    unexercisedRungs: Array.from(new Set(feeBands.map((b) => (b[0] === 'range' ? b[3] : b[2]) as number))).filter((s) => s > feeBandLow).sort((a, b) => a - b),
    bandSpreadPts: feeBandHigh - feeBandLow,
    perModelFullCoverage: feeModels.map((model) => {
      const weight = cal31.businessModels[model].weights.earningsQuality;
      const low = eng31.score({ ...HOSPITALITY_BASE, businessModel: model, feeMix: 5 }).composite;
      const high = eng31.score({ ...HOSPITALITY_BASE, businessModel: model, feeMix: 60 }).composite;
      return {
        model,
        earningsQualityWeight: weight,
        exactCompositeBoundPts: Number((weight * (feeBandHigh - feeBandLow)).toFixed(4)),
        probeLowComposite: low,
        probeHighComposite: high,
        probeDeltaPts: Number((high - low).toFixed(4)),
      };
    }),
    maxFullCoverageBoundPts: Math.max(
      ...feeModels.map((m) =>
        Number((cal31.businessModels[m].weights.earningsQuality * (feeBandHigh - feeBandLow)).toFixed(4)),
      ),
    ),
    degenerateSinglePillarBoundPts: feeBandHigh - feeBandLow,
    realizedCohortImpactPts: observations.every(({ artifact }) => {
      const ex = artifact.extractions.find((e) => e.field === 'feeMix');
      return ex === undefined || ex.value < 15;
    }) ? 0 : null,
  };

  const v11 = {
    gridMaxDeltaOverall: Math.max(...hmR2Grid.map((g) => g.maxDelta)),
    realSweepMaxDeltaOverall: Math.max(...hmR2RealSweep.map((r) => r.maxDelta)),
    grid: hmR2Grid,
    realSweep: hmR2RealSweep,
    rd02FeeMixBound,
    v1MappingRow: dqMapping
      ? {
          engineId: dqMapping.engineId,
          field: dqMapping.field,
          requirement: dqMapping.requirement,
          status: dqMapping.status,
        }
      : null,
    stateHmR2: ((state.residualDispositions as ReadonlyArray<Record<string, unknown>>) ?? []).find(
      (r) => r.id === 'HM-R2',
    ),
    gateRev3HmR2Treatment: ((gate.residualTreatments as ReadonlyArray<Record<string, unknown>>) ?? []).find(
      (r) => r.id === 'HM-R2',
    ),
  };

  // --- V-12: v1.0.0 parity & no score inflation ---
  const v1ScoreSet = Array.from(
    new Set([
      ...Object.values(cal10.bandScores).flatMap((rows) =>
        (rows as unknown as Array<Array<string | number>>).map((r) =>
          (r[0] === 'range' ? r[3] : r[2]) as number,
        ),
      ),
      ...Object.values(cal10.demandQualityBands).map((b) => b.score),
    ]),
  ).sort((a, b) => a - b);

  const v12RawReal = observations.map(({ artifact }) => {
    const input = observationToInput(artifact);
    const v3 = eng31.score(input);
    let v1Composite: number | null = null;
    let v1Error: string | null = null;
    try {
      v1Composite = eng10.score(input).composite;
    } catch (err) {
      v1Error = err instanceof Error ? err.message : String(err);
    }
    const missingForV1 = [
      'occupancy',
      'revpar',
      'gopMargin',
      'ebitdaMargin',
      'revparGrowth',
      'feeMix',
      'debtEbitda',
      'roic',
    ].filter((f) => !artifact.extractions.some((e) => e.field === f));
    return {
      recordId: artifact.seal.sealBlock.recordId,
      v3Composite: v3.composite,
      v1Composite,
      v1Error,
      missingScoredBandFields: missingForV1,
    };
  });

  // Populated-cell paired band comparison (v1 vs v3.1.0)
  const v12PopulatedCells: Array<{
    recordId: string;
    family: string;
    field: string;
    value: number;
    v1BandScore: number;
    v3BandScore: number;
    delta: number;
  }> = [];
  for (const { artifact } of observations) {
    for (const family of FAMILY_ORDER) {
      const field = FAMILY_TO_FIELD[family];
      const ex = artifact.extractions.find((e) => e.field === field);
      if (!ex) continue;
      const v3Band = evalBand(cal31.bandScores[family] as unknown as Array<Array<string | number>>, ex.value);
      let v1Band: number;
      if (field === 'ebitdaMargin') {
        v1Band = evalBand(v1GopBands, ex.value * 2);
      } else if (field === 'roic') {
        v1Band = evalBand(v1RevGrowthBands, ex.value * 2);
      } else {
        v1Band = evalBand(cal10.bandScores[family] as unknown as Array<Array<string | number>>, ex.value);
      }
      v12PopulatedCells.push({
        recordId: artifact.seal.sealBlock.recordId,
        family,
        field,
        value: ex.value,
        v1BandScore: v1Band,
        v3BandScore: v3Band,
        delta: v3Band - v1Band,
      });
    }
  }

  // Diagnostic-only golden reference fixtures (all 9 inputs populated)
  const golden = readJson<{ providers: ReadonlyArray<HospitalityInput & { id: string; name: string }> }>(
    'iips-platform/src/sector-engines/hospitality/hospitality-golden-reference-1.0.0.json',
  );
  const v12GoldenDiagnostic = golden.providers.map((p) => {
    const s1 = eng10.score(p);
    const s3 = eng31.score(p);
    const s30 = eng30.score(p);
    // Also evaluate v1.0.0 with demandQualityMix forced to match sRev band (isolating Option C retirement)
    const revBandScore = evalBand(cal10.bandScores['HM-007-revpar'] as unknown as Array<Array<string | number>>, p.revpar);
    const s1NoDqDrag = eng10.score({
      ...p,
      demandQualityMix: revBandScore === 90 ? 85 : revBandScore === 75 ? 65 : revBandScore === 60 ? 45 : 10,
    });
    return {
      id: p.id,
      name: p.name,
      businessModel: p.businessModel,
      revpar: p.revpar,
      demandQualityMix: p.demandQualityMix,
      v1Composite: s1.composite,
      v1DemandRevpar: s1.pillars.demandRevpar,
      v1NoDqDragComposite: s1NoDqDrag.composite,
      v30Composite: s30.composite,
      v31Composite: s3.composite,
      v31DemandRevpar: s3.pillars.demandRevpar,
      deltaV31MinusV1: Number((s3.composite - s1.composite).toFixed(4)),
      deltaV31MinusV1NoDqDrag: Number((s3.composite - s1NoDqDrag.composite).toFixed(4)),
    };
  });

  // Exact rational round-half-to-even (1 decimal) check for IEEE-754 weightSum drift on all 12 real records + golden fixtures
  function exactRationalR1h2e(num: bigint, den: bigint): number {
    // Round (num * 10) / den half-to-even, then divide by 10
    const scaled = num * 10n;
    const q = scaled / den;
    const r = scaled % den;
    const twiceR = r * 2n;
    const rounded = twiceR > den || (twiceR === den && q % 2n !== 0n) ? q + 1n : q;
    return Number(rounded) / 10;
  }

  function exactCompositeV3(
    pillars: { occupancy: number; demandRevpar: number; growth: number; profitability: number; earningsQuality: number; capitalRisk: number },
    notApplicable: readonly string[],
    model: HospitalityInput['businessModel'],
  ): number {
    const w = cal31.businessModels[model].weights;
    const pairs: Array<[number, number, string]> = [
      [pillars.occupancy, w.occupancy, 'occupancy'],
      [pillars.demandRevpar, w.demand, 'demand-revpar'],
      [pillars.growth, w.growth, 'growth'],
      [pillars.profitability, w.profitability, 'profitability'],
      [pillars.earningsQuality, w.earningsQuality, 'earnings-quality'],
      [pillars.capitalRisk, w.capitalRisk, 'capital-risk'],
    ];
    let num = 0n;
    let den = 0n;
    for (const [score, weight, name] of pairs) {
      if (weight === 0 || notApplicable.includes(name)) continue;
      // scores are at most 1 decimal (x10 exact integer); weights are multiples of 0.05 (x100 exact integer)
      const sInt = BigInt(Math.round(score * 10));
      const wInt = BigInt(Math.round(weight * 100));
      num += sInt * wInt;
      den += 10n * wInt;
    }
    return den === 0n ? 0 : exactRationalR1h2e(num, den);
  }

  const realExactRationalChecks = observations.map(({ artifact }) => {
    const s3 = eng31.score(observationToInput(artifact));
    const exact = exactCompositeV3(s3.pillars, s3.notApplicable, artifact.businessModel);
    return {
      recordId: artifact.seal.sealBlock.recordId,
      engineComposite: s3.composite,
      exactRationalComposite: exact,
      match: s3.composite === exact,
    };
  });

  const v12 = {
    v1PublishedScoreSet: v1ScoreSet,
    ratifiedLadder,
    laddersEqualAsSets: stableStringify(v1ScoreSet) === stableStringify(ratifiedLadder),
    rawRealPairedThrows: v12RawReal.filter((r) => r.v1Error !== null).length,
    rawRealPairedTotal: v12RawReal.length,
    rawRealPaired: v12RawReal,
    populatedCellPairedSummary: {
      totalCells: v12PopulatedCells.length,
      strictlyLower: v12PopulatedCells.filter((c) => c.delta < 0).length,
      equal: v12PopulatedCells.filter((c) => c.delta === 0).length,
      inflated: v12PopulatedCells.filter((c) => c.delta > 0).length,
    },
    populatedCellDrops: v12PopulatedCells.filter((c) => c.delta !== 0),
    realExactRationalR1h2eCheck: {
      allMatch: realExactRationalChecks.every((r) => r.match),
      rows: realExactRationalChecks,
    },
    goldenReferenceDiagnostic: {
      note: 'SYNTHETIC GOLDEN FIXTURES (hospitality-golden-reference-1.0.0.json) — DIAGNOSTIC ONLY, NOT real-issuer evidence. Shows both raw v3.1.0 - v1.0.0 (which includes PA-W11-VER-02 Option C retirement of demandQualityMix 0.3 drag/lift, e.g. HP-003 +0.5) and v3.1.0 - v1.0.0 with demandQualityMix aligned to RevPAR band (isolating PA 014 / PA 017 SM-14 resolved the IEEE-754 weightSum tie-break on HP-008 by skipping division when |weightSum - 1| <= 1e-12, so HP-008 now rounds 73.05 -> 73.0 exact half-to-even with 0/12 change on real-issuer observations).',
      rows: v12GoldenDiagnostic.map((row) => {
        const p = golden.providers.find((x) => x.id === row.id)!;
        const s3 = eng31.score(p);
        return { ...row, v31ExactRationalComposite: exactCompositeV3(s3.pillars, s3.notApplicable, p.businessModel) };
      }),
      anyRawInflated: v12GoldenDiagnostic.some((r) => r.deltaV31MinusV1 > 0),
      anyInflatedExcludingDqRetirement: v12GoldenDiagnostic.some((r) => r.deltaV31MinusV1NoDqDrag > 0),
    },
  };

  // --- V-13: Tier A checks on disk ---
  const e06Entry = state.e06Entry as { parentGateRevision?: number; parentGateDigest?: string; waiverRevision?: number };
  const vrOutcome = (vr.outcome as { verdict?: string; registryEligible?: boolean; approvedAt?: string }) ?? {};
  const freezeScript = readFileSync(resolve(REPO, 'iips-platform/scripts/w11-de-e06-freeze.ts'), 'utf8');
  const naScript = readFileSync(resolve(REPO, 'iips-platform/scripts/w11-ev-na-machinery-check.ts'), 'utf8');
  const rev2Script = readFileSync(resolve(REPO, 'iips-platform/scripts/w11-de-rev2-check.ts'), 'utf8');

  const report = {
    schema: 'HOSPITALITY-VERIFICATION-REPLAY-V1',
    head: gitHead(),
    nodeVersion: process.version,
    statusPosture: {
      verdict: vrOutcome.verdict ?? null,
      registryEligible: vrOutcome.registryEligible ?? null,
      approvedAt: vrOutcome.approvedAt ?? null,
      gateRevision: gate.revision,
      stateViolations: stateViolations(state as never),
      nonClaim:
        'Read-only replay only. Performs no certification, no waiver, no adjudication override, and no mutation of frozen datasets, gate states, or EngineRegistry.',
    },
    protectedFiles: PROTECTED_FILES.map((p) => ({ path: p, ...sha256File(p) })),
    identityFiles: IDENTITY_FILES.map((p) => ({ path: p, ...sha256File(p) })),
    canonicalChecks,
    manifestRev13: {
      revision: manifestRev13.revision,
      digestRecorded: manifestRev13.digest,
      digestMatchesLiveBuilder: manifestRev13.digest === manifestLive.digest,
      pinsTotal: manifestPinChecks.length,
      pinsMatched: manifestPinChecks.filter((p) => p.match).length,
      hospitalityPins: manifestPinChecks.filter((p) => p.path.includes('/hospitality/')),
    },
    pdfProvenanceSummary: {
      total: pdfProvenance.length,
      allExist: pdfProvenance.every((p) => p.exists),
      allBytesMatch: pdfProvenance.every((p) => p.bytesMatch),
      allSha256Match: pdfProvenance.every((p) => p.sha256Match),
      allObservationDigestsMatch: pdfProvenance.every((p) => p.observationDigestMatch),
      allMatchFrozenDatasetRows: pdfProvenance.every((p) => p.matchesFrozenDatasetRow),
      distinctPdfSha256: new Set(pdfProvenance.map((p) => p.actualSha256)).size,
      distinctRecordDigests: new Set(pdfProvenance.map((p) => p.recordDigest)).size,
      totalQuotesUnverified: pdfProvenance.reduce((a, p) => a + (p.quotesUnverified ?? 0), 0),
    },
    pdfProvenance,
    v01: {
      determinismDigest,
      calibration31FileSha256: sha256File(
        'iips-platform/src/sector-engines/hospitality/hospitality-calibration-3.1.0.json',
      ).sha256,
      calibration30FileSha256: sha256File(
        'iips-platform/src/sector-engines/hospitality/hospitality-calibration-3.0.0.json',
      ).sha256,
      allFiniteInRange: realScores.every((r) => r.allFiniteInRange),
      allMatchSealedOutputs: realScores.every((r) => r.matchesSealed),
      allMatchCal30Outputs: realScores.every((r) => r.matchesCal30),
      realScores,
    },
    v02_v03: {
      cutsTotal: boundaryProbes.length,
      probesTotal: boundaryProbes.length * 3,
      probesAllInLadder: boundaryProbes.every((p) => p.allInLadder),
      probesMonotoneViolations: boundaryProbes.filter((p) => p.monotoneDirection === 'violation').length,
      inclusiveOverlaps,
      realExactCutHits,
    },
    v05,
    v06: {
      weightSums,
      allSumToOne: weightSums.every((w) => w.exactOne),
      realModelCounts,
    },
    v07,
    v08,
    v09,
    v10,
    v11,
    v12,
    v13TierAConfirmation: {
      a1StateParentGateRevision: e06Entry.parentGateRevision,
      a1StateParentGateDigest: e06Entry.parentGateDigest,
      a1FreezeScriptUsesArchivedRev1: freezeScript.includes('parentGateRevision: archivedRev1.revision'),
      a2NaScriptFixedRelativePaths:
        naScript.includes("../src/qualification/observations/hospitalityObservation") &&
        naScript.includes("resolve(__dirname, '../..')"),
      a3Rev2ScriptUsesArchivedRev1AndExitsNonZero:
        rev2Script.includes('archivedRevision1Gate()') && rev2Script.includes('process.exit(1)'),
    },
  };

  const json = `${stableStringify(report)}\n`;
  if (outPath) {
    const abs = resolve(outPath);
    mkdirSync(dirname(abs), { recursive: true });
    writeFileSync(abs, json, 'utf8');
    const digest = sha256Text(json);
    const bytes = statSync(abs).size;
    process.stdout.write(`wrote ${outPath} (${bytes} bytes, sha256=${digest})\n`);
  } else {
    process.stdout.write(json);
  }
}

main();
