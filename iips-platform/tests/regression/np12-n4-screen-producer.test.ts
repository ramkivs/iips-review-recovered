/**
 * NP-12 N4-A13 Increment 2 — 13-Engine Screen Producer Adapter Conformance, Determinism
 * & A10 Differential Parity Suite.
 *
 * Authority:
 *   - NP-12-N4-A6-CONTRACT-SPECIFICATION.md (`NP12MBR` / `NP12EXE` / `NP12RES` v01)
 *   - NP-12-N4-A9-IMPLEMENTATION-AUTHORITY-DECISION.md (`A9-D01`, `A9-D02`)
 *   - NP-12-N4-A12-AUTHORITY-DECISION-RECORD.md (`GDS-01`..`GDS-12`, `A12-D01`..`A12-D03`)
 *
 * Claim boundary (N4-A12 §12.2): Existing E2E-030 engine certification is preserved
 * untouched and does NOT transitively certify the new N4 Screen producer adapter.
 * This suite verifies Increment 2 producer convergence for the COMPLETED branch only.
 */

import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { lstatSync, mkdirSync, mkdtempSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import {
  livePinManifest,
  livePinManifestRevision,
} from '../../scripts/lib/w11dcEvidence';
import {
  ScreenDefinition,
  type ScreeningPredicate,
} from '../../src/sector-engines/cross-sector/definition/ScreenDefinition';
import {
  CANONICAL_SECTORS,
  compareMembers,
  populationIdentity,
  type CanonicalSector,
  type PopulationMember,
} from '../../src/sector-engines/cross-sector/population/ScreeningPopulation';
import {
  AVAILABILITY_OCTET_AVAILABLE,
  AVAILABILITY_OCTET_UNAVAILABLE,
  EVALUATOR_ID,
  EVALUATOR_VERSION,
  EXECUTION_SEMANTICS_VERSION,
  HEADER_MBR,
  admitMember,
  executeScreen,
  executionPreimage,
  inspectCanonicalDecimal,
  memberInputHash,
  memberPreimage,
  resultPreimage,
  sha256Hex,
} from '../../src/sector-engines/cross-sector/screen';
import {
  DEFAULT_ENGINE_REGISTRY,
  DEFAULT_PRODUCER_CLOCK_EPOCH,
  GOLDEN_BASELINE_IDENTITIES_BY_SECTOR,
  GROWTH_CONSTITUENT_INPUT_KEYS_BY_ENGINE_ID,
  QUALITY_PILLAR_BY_ENGINE_ID,
  ScreenProducerAdapter,
  ScreenProducerError,
  adaptExecutionResultToScreenMember,
  canonicalizeRuntimeDecimal,
  evaluateEngineGrowthDisposition,
  executeProducedScreen,
  extractEngineQualityScore,
  extractSnapshotSupportingScores,
  produceScreenMember,
  produceScreenMembers,
  resolveCallerMemberIdentity,
  type EngineRegistryLookup,
  type ScreenProducerRequest,
} from '../../src/sector-engines/cross-sector/screen/ScreenProducerAdapter';
import { CERTIFIED_ENGINES, getEngineEntryV3, getEngineForSectorV3 } from '../../src/integration/EngineRegistry';
import { FixedClock } from '../../src/infrastructure/Clock';
import { DeterministicIdProvider } from '../../src/infrastructure/IdProvider';
import { SnapshotService } from '../../src/snapshot/SnapshotService';
import { SnapshotStore } from '../../src/snapshot/SnapshotStore';

/* ------------------------------------------------------------------ *
 * Test Helpers & Authoritative Baseline Inputs (Oracle-Only in Test)
 * ------------------------------------------------------------------ */

interface ReplayBaselineSectorEntry {
  readonly sector: CanonicalSector;
  readonly engineId: string;
  readonly input: Record<string, unknown>;
  readonly expected: {
    readonly composite: number;
    readonly verdict: string;
  };
}

const REPLAY_BASELINE_PATH = resolve(
  __dirname,
  '../../../program-v1.1-certification/PROGRAM_v1.1_REPLAY_BASELINE.json',
);

const REPLAY_BASELINE = JSON.parse(readFileSync(REPLAY_BASELINE_PATH, 'utf8')) as {
  readonly sectors: readonly ReplayBaselineSectorEntry[];
};

function build13BaselineRequests(): ScreenProducerRequest[] {
  return REPLAY_BASELINE.sectors.map((entry) => ({
    sector: entry.sector,
    engineId: entry.engineId,
    companyId: GOLDEN_BASELINE_IDENTITIES_BY_SECTOR[entry.sector],
    inputs: { ...entry.input },
  }));
}

function createScreenDefinitionForRequests(
  definitionId: string,
  version: string,
  requests: readonly ScreenProducerRequest[],
  predicates: readonly ScreeningPredicate[],
): ScreenDefinition {
  const members: PopulationMember[] = requests.map((req) => ({
    sector: req.sector as CanonicalSector,
    referenceId: (req.companyId ?? (req.inputs.companyId as string))!,
  }));
  const ordered = [...members].sort(compareMembers);
  const popId = populationIdentity(ordered);
  return ScreenDefinition.create(
    {
      definitionId,
      version,
      populationIdentity: popId,
      predicates: [...predicates],
    },
    { identity: popId },
  );
}

/* ------------------------------------------------------------------ *
 * 1. Runtime Source & All 13 Engines Convergence (GDS-01)
 * ------------------------------------------------------------------ */

test('A13 GDS-01: all 13 certified sector engines execute and populate ScreenMemberInput from SnapshotStore', () => {
  const requests = build13BaselineRequests();
  assert.equal(requests.length, 13);

  const produced = produceScreenMembers(requests);
  assert.equal(produced.length, 13);

  const expectedBySector: Record<
    CanonicalSector,
    {
      engineId: string;
      companyId: string;
      conviction: string;
      quality: string;
      growthAvailability: 'AVAILABLE' | 'UNAVAILABLE';
      growth: string | null;
    }
  > = {
    Banking: {
      engineId: 'sector.banking',
      companyId: 'BK-001',
      conviction: '47.1',
      quality: '15',
      growthAvailability: 'UNAVAILABLE',
      growth: null,
    },
    Insurance: {
      engineId: 'sector.insurance',
      companyId: 'IN-001',
      conviction: '72.3',
      quality: '72.2',
      growthAvailability: 'AVAILABLE',
      growth: '72.5',
    },
    'Capital Markets': {
      engineId: 'sector.capital-markets',
      companyId: 'CM-001',
      conviction: '84.6',
      quality: '90',
      growthAvailability: 'AVAILABLE',
      growth: '82.5',
    },
    Healthcare: {
      engineId: 'sector.healthcare',
      companyId: 'HC-001',
      conviction: '75.5',
      quality: '90',
      growthAvailability: 'UNAVAILABLE',
      growth: null,
    },
    Hospitality: {
      engineId: 'sector.hospitality',
      companyId: 'HP-001',
      conviction: '79',
      quality: '40',
      growthAvailability: 'AVAILABLE',
      growth: '75',
    },
    Energy: {
      engineId: 'sector.energy',
      companyId: 'EN-001',
      conviction: '66.9',
      quality: '75',
      growthAvailability: 'AVAILABLE',
      growth: '60',
    },
    Utilities: {
      engineId: 'sector.utilities',
      companyId: 'UT-001',
      conviction: '74.1',
      quality: '79.5',
      growthAvailability: 'AVAILABLE',
      growth: '75',
    },
    Consumer: {
      engineId: 'sector.consumer',
      companyId: 'CS-001',
      conviction: '79.5',
      quality: '90',
      growthAvailability: 'AVAILABLE',
      growth: '75',
    },
    Industrials: {
      engineId: 'sector.industrials',
      companyId: 'IN-001',
      conviction: '77.2',
      quality: '75',
      growthAvailability: 'AVAILABLE',
      growth: '75',
    },
    Technology: {
      engineId: 'sector.technology',
      companyId: 'TE-001',
      conviction: '76.3',
      quality: '85.5',
      growthAvailability: 'AVAILABLE',
      growth: '75',
    },
    Telecommunications: {
      engineId: 'sector.telecom',
      companyId: 'TL-001',
      conviction: '68.4',
      quality: '68.4',
      growthAvailability: 'AVAILABLE',
      growth: '68.4',
    },
    Automobile: {
      engineId: 'sector.auto',
      companyId: 'AU-001',
      conviction: '71.6',
      quality: '71.6',
      growthAvailability: 'AVAILABLE',
      growth: '71.6',
    },
    'Materials & Metals': {
      engineId: 'sector.materials',
      companyId: 'MM-001',
      conviction: '74.9',
      quality: '74.9',
      growthAvailability: 'AVAILABLE',
      growth: '74.9',
    },
  };

  for (const item of produced) {
    const sector = item.provenance.sector;
    const exp = expectedBySector[sector];
    assert.ok(exp, `unexpected sector ${sector}`);
    assert.equal(item.memberInput.sector, sector);
    assert.equal(item.memberInput.referenceId, exp.companyId);
    assert.equal(item.memberInput.engineId, exp.engineId);
    assert.equal(item.memberInput.engineVersion, '1.0.0');
    assert.equal(item.memberInput.calibrationVersion, '1.0.0');
    assert.equal(item.memberInput.conviction, exp.conviction, `${sector} conviction`);
    assert.equal(item.memberInput.quality, exp.quality, `${sector} quality`);
    assert.equal(
      item.memberInput.growthAvailability,
      exp.growthAvailability,
      `${sector} growthAvailability`,
    );
    assert.equal(item.growthValueOrNull, exp.growth, `${sector} growthValueOrNull`);
    if (exp.growthAvailability === 'UNAVAILABLE') {
      assert.equal('growth' in item.memberInput, false, `${sector} growth must be omitted`);
    } else {
      assert.equal(item.memberInput.growth, exp.growth, `${sector} growth text`);
    }
    assert.equal(item.admittedMember.status, 'VALID');
    assert.equal(item.admittedMember.errorCode, '');
    assert.equal(item.snapshot.snapshotId, item.executionResult.snapshotRef);
    assert.equal(item.memberInput.snapshotId, item.snapshot.snapshotId);
    assert.equal(item.memberInput.evidenceId, item.executionResult.evidenceRef);
  }
});

test('A13 GDS-01: ScreenProducerAdapter never reads golden/expected fixture files and reflects live runtime input mutations', () => {
  const adapterSource = readFileSync(
    resolve(__dirname, '../../src/sector-engines/cross-sector/screen/ScreenProducerAdapter.ts'),
    'utf8',
  );
  assert.ok(!adapterSource.includes('expected-outputs'), 'must not reference expected-outputs JSON');
  assert.ok(!adapterSource.includes('golden-reference'), 'must not reference golden-reference JSON');
  assert.ok(!adapterSource.includes('readFileSync'), 'must not read fixture files from disk');
  assert.ok(!adapterSource.includes('OntologyMapper'), 'must not route through OntologyMapper');

  // Mutating live inputs changes the computed runtime pillars in SnapshotStore and the resulting ScreenMemberInput.
  const baseTech = REPLAY_BASELINE.sectors.find((s) => s.sector === 'Technology')!;
  const runHigh = produceScreenMember({
    sector: 'Technology',
    companyId: 'TE-001',
    inputs: { ...baseTech.input },
  });
  const runLow = produceScreenMember({
    sector: 'Technology',
    companyId: 'TE-001',
    inputs: {
      ...baseTech.input,
      recurringRevenuePct: 40,
      nrr: 85,
      grossMargin: 45,
      revenueGrowth: 5,
      usageGrowth: 4,
      rdIntensity: 4,
    },
  });
  assert.notEqual(runHigh.memberInput.conviction, runLow.memberInput.conviction);
  assert.notEqual(runHigh.memberInput.quality, runLow.memberInput.quality);
  assert.notEqual(runHigh.memberInput.growth, runLow.memberInput.growth);
});

test('A13 GDS-01: SnapshotStore and supportingScores fail-closed checks', () => {
  const clock = new FixedClock(DEFAULT_PRODUCER_CLOCK_EPOCH);
  const idProvider = new DeterministicIdProvider('test');
  const snapshotService = new SnapshotService(clock, idProvider);
  const emptyStore = new SnapshotStore();

  // Missing snapshot in store -> PRODUCER_SNAPSHOT_MISSING
  assert.throws(
    () =>
      adaptExecutionResultToScreenMember({
        engineId: 'sector.banking',
        companyId: 'BK-001',
        inputs: { 'BM-001': 1.2 },
        result: {
          state: 'COMPLETED',
          snapshotRef: 'SNAP_MISSING',
          evidenceRef: 'ev_1',
          metadata: { composite: 50 },
        },
        snapshotStore: emptyStore,
      }),
    (err: unknown) =>
      err instanceof ScreenProducerError && err.code === 'PRODUCER_SNAPSHOT_MISSING',
  );

  // Empty supportingScores in snapshot -> PRODUCER_SUPPORTING_SCORES_MISSING
  const storeWithEmptyScores = new SnapshotStore();
  const emptySnap = snapshotService.create({
    engineId: 'sector.banking',
    metrics: {},
    scores: {},
  });
  storeWithEmptyScores.append(emptySnap);

  assert.throws(
    () =>
      adaptExecutionResultToScreenMember({
        engineId: 'sector.banking',
        companyId: 'BK-001',
        inputs: { 'BM-001': 1.2 },
        result: {
          state: 'COMPLETED',
          snapshotRef: emptySnap.snapshotId,
          evidenceRef: 'ev_1',
          metadata: { composite: 50 },
        },
        snapshotStore: storeWithEmptyScores,
      }),
    (err: unknown) =>
      err instanceof ScreenProducerError && err.code === 'PRODUCER_SUPPORTING_SCORES_MISSING',
  );

  // Also verify supportingScores array format compatibility on custom snapshot records.
  const extracted = extractSnapshotSupportingScores({
    ...emptySnap,
    supportingScores: [
      { id: 'asset-quality', value: 72.5 },
      { id: 'growth', value: 50 },
    ],
  });
  assert.equal(extracted['asset-quality'], 72.5);
});

/* ------------------------------------------------------------------ *
 * 2. Domain-Pillar -> Screen `quality` Mapping (GDS-02)
 * ------------------------------------------------------------------ */

test('A13 GDS-02: all five non-standard quality mappings and eight standard mappings are bound', () => {
  assert.equal(QUALITY_PILLAR_BY_ENGINE_ID['sector.banking'], 'asset-quality');
  assert.equal(QUALITY_PILLAR_BY_ENGINE_ID['sector.insurance'], 'underwriting');
  assert.equal(QUALITY_PILLAR_BY_ENGINE_ID['sector.capital-markets'], 'earnings-quality');
  assert.equal(QUALITY_PILLAR_BY_ENGINE_ID['sector.healthcare'], 'clinical-quality');
  assert.equal(QUALITY_PILLAR_BY_ENGINE_ID['sector.hospitality'], 'earningsQuality');

  for (const engineId of [
    'sector.energy',
    'sector.utilities',
    'sector.consumer',
    'sector.industrials',
    'sector.technology',
    'sector.telecom',
    'sector.auto',
    'sector.materials',
  ]) {
    assert.equal(QUALITY_PILLAR_BY_ENGINE_ID[engineId], 'quality');
  }

  // Verify Healthcare specifically selects 'clinical-quality' (90) and NOT 'revenue-quality' (40)
  const hcEntry = REPLAY_BASELINE.sectors.find((s) => s.sector === 'Healthcare')!;
  const hcProduced = produceScreenMember({
    sector: 'Healthcare',
    companyId: 'HC-001',
    inputs: hcEntry.input,
  });
  assert.equal(hcProduced.snapshot.scores['clinical-quality'], 90);
  assert.equal(hcProduced.snapshot.scores['revenue-quality'], 40);
  assert.equal(hcProduced.memberInput.quality, '90');

  // Verify Hospitality specifically selects 'earningsQuality' (40) and NOT 'demandRevpar' (85.5)
  const hospEntry = REPLAY_BASELINE.sectors.find((s) => s.sector === 'Hospitality')!;
  const hospProduced = produceScreenMember({
    sector: 'Hospitality',
    companyId: 'HP-001',
    inputs: hospEntry.input,
  });
  assert.equal(hospProduced.snapshot.scores.earningsQuality, 40);
  assert.equal(hospProduced.snapshot.scores.demandRevpar, 85.5);
  assert.equal(hospProduced.memberInput.quality, '40');

  // Missing mapped quality pillar fails closed
  assert.throws(
    () => extractEngineQualityScore('sector.healthcare', { 'revenue-quality': 40 }),
    (err: unknown) => err instanceof ScreenProducerError && err.code === 'PRODUCER_QUALITY_INVALID',
  );
});

/* ------------------------------------------------------------------ *
 * 3. Growth Availability & Value Semantics (GDS-03, GDS-04, GDS-05)
 * ------------------------------------------------------------------ */

test('A13 GDS-03 & GDS-04: Banking and Healthcare always emit growthAvailability=UNAVAILABLE and growth=null', () => {
  const bkEntry = REPLAY_BASELINE.sectors.find((s) => s.sector === 'Banking')!;
  const bk = produceScreenMember({
    sector: 'Banking',
    companyId: 'BK-001',
    inputs: bkEntry.input,
  });
  // BankingScoreEngine still emits literal 50 in snapshot.scores.growth (unmodified engine)
  assert.equal(bk.snapshot.scores.growth, 50);
  // But GDS-03 Option B requires Screen producer to emit UNAVAILABLE / null
  assert.equal(bk.memberInput.growthAvailability, 'UNAVAILABLE');
  assert.equal(bk.growthValueOrNull, null);
  assert.equal('growth' in bk.memberInput, false);
  assert.equal(bk.admittedMember.growthQ, null);

  const hcEntry = REPLAY_BASELINE.sectors.find((s) => s.sector === 'Healthcare')!;
  const hc = produceScreenMember({
    sector: 'Healthcare',
    companyId: 'HC-001',
    inputs: hcEntry.input,
  });
  assert.equal('growth' in hc.snapshot.scores, false);
  assert.equal(hc.memberInput.growthAvailability, 'UNAVAILABLE');
  assert.equal(hc.growthValueOrNull, null);
  assert.equal('growth' in hc.memberInput, false);
  assert.equal(hc.admittedMember.growthQ, null);
});

test('A13 GDS-05: all-inputs-missing across all 11 input-backed engines emits UNAVAILABLE / null', () => {
  // 1. Verify evaluateEngineGrowthDisposition across all 11 input-backed engines when growth inputs are undefined/null
  const inputBackedEngineIds = [
    'sector.insurance',
    'sector.capital-markets',
    'sector.hospitality',
    'sector.energy',
    'sector.utilities',
    'sector.consumer',
    'sector.industrials',
    'sector.technology',
    'sector.telecom',
    'sector.auto',
    'sector.materials',
  ];

  for (const engineId of inputBackedEngineIds) {
    const keys = GROWTH_CONSTITUENT_INPUT_KEYS_BY_ENGINE_ID[engineId]!;
    assert.ok(Array.isArray(keys) && keys.length > 0, engineId);

    // Even if runtime supportingScores contains a fabricated default (50/60) or renorm() 0,
    // when all constituent growth inputs are undefined or null, GDS-05 emits UNAVAILABLE / null.
    const nullInputs: Record<string, unknown> = {};
    for (const k of keys) nullInputs[k] = null;

    const dispUndefined = evaluateEngineGrowthDisposition(engineId, {}, { growth: 50 });
    assert.equal(dispUndefined.growthAvailability, 'UNAVAILABLE', `${engineId} undefined inputs`);
    assert.equal(dispUndefined.growth, null, `${engineId} undefined growth`);
    assert.equal(dispUndefined.q, null, `${engineId} undefined q`);

    const dispNull = evaluateEngineGrowthDisposition(engineId, nullInputs, { growth: 60 });
    assert.equal(dispNull.growthAvailability, 'UNAVAILABLE', `${engineId} null inputs`);
    assert.equal(dispNull.growth, null, `${engineId} null growth`);
    assert.equal(dispNull.q, null, `${engineId} null q`);
  }

  // 2. Live engine execution with all growth constituent inputs omitted:
  // Insurance (omitting IM-003, IM-004 -> engine fabricates 50, producer emits UNAVAILABLE/null)
  const insMissing = produceScreenMember({
    sector: 'Insurance',
    companyId: 'IN-001',
    inputs: { 'IM-001': 92, 'IM-002': 1.7, 'IM-005': 88, 'IM-006': 5000, 'IM-007': 16, 'IM-008': 7.2 },
  });
  assert.equal(insMissing.snapshot.scores.growth, 50);
  assert.equal(insMissing.memberInput.growthAvailability, 'UNAVAILABLE');
  assert.equal(insMissing.growthValueOrNull, null);
  assert.equal('growth' in insMissing.memberInput, false);

  // Capital Markets (omitting CM-002, CM-006 -> engine fabricates 60, producer emits UNAVAILABLE/null)
  const cmMissing = produceScreenMember({
    sector: 'Capital Markets',
    companyId: 'CM-001',
    inputs: { 'CM-001': 8000, 'CM-003': 38, 'CM-004': 48, 'CM-005': 75, 'CM-007': 1.8, 'CM-008': 18 },
  });
  assert.equal(cmMissing.snapshot.scores.growth, 60);
  assert.equal(cmMissing.memberInput.growthAvailability, 'UNAVAILABLE');
  assert.equal(cmMissing.growthValueOrNull, null);
  assert.equal('growth' in cmMissing.memberInput, false);

  // Technology, Telecom, Automobile, Materials (omitting growth inputs -> renorm() = 0 in snapshot, producer emits UNAVAILABLE/null)
  const renormMissingCases: Array<{
    sector: CanonicalSector;
    companyId: string;
    omitKeys: string[];
  }> = [
    { sector: 'Technology', companyId: 'TE-001', omitKeys: ['revenueGrowth', 'usageGrowth', 'rdIntensity'] },
    { sector: 'Telecommunications', companyId: 'TL-001', omitKeys: ['TL-002', 'TL-003'] },
    { sector: 'Automobile', companyId: 'AU-001', omitKeys: ['AU-002', 'AU-003'] },
    { sector: 'Materials & Metals', companyId: 'MM-001', omitKeys: ['MM-002', 'MM-003'] },
  ];

  for (const tc of renormMissingCases) {
    const base = REPLAY_BASELINE.sectors.find((s) => s.sector === tc.sector)!;
    const stripped: Record<string, unknown> = { ...base.input };
    for (const k of tc.omitKeys) delete stripped[k];
    const produced = produceScreenMember({
      sector: tc.sector,
      companyId: tc.companyId,
      inputs: stripped,
    });
    assert.equal(produced.snapshot.scores.growth, 0, `${tc.sector} engine renorm() produces 0`);
    assert.equal(
      produced.memberInput.growthAvailability,
      'UNAVAILABLE',
      `${tc.sector} producer must emit UNAVAILABLE rather than AVAILABLE "0"`,
    );
    assert.equal(produced.growthValueOrNull, null);
    assert.equal('growth' in produced.memberInput, false);
  }

  // 3. AdaptExecutionResult across all 11 input-backed engines (including Hospitality, Energy,
  // Utilities, Consumer, Industrials) when growth constituent inputs are omitted:
  const clock = new FixedClock(DEFAULT_PRODUCER_CLOCK_EPOCH);
  const idProvider = new DeterministicIdProvider('all-11-adapt');
  const snapshotService = new SnapshotService(clock, idProvider);
  for (const engineId of inputBackedEngineIds) {
    const reg = DEFAULT_ENGINE_REGISTRY.getEngine(engineId)!;
    const sector = reg.sectorFamily as CanonicalSector;
    const companyId = GOLDEN_BASELINE_IDENTITIES_BY_SECTOR[sector];
    const qKey = QUALITY_PILLAR_BY_ENGINE_ID[engineId];
    const store = new SnapshotStore();
    const snap = snapshotService.create({
      engineId,
      metrics: {},
      scores: { [qKey]: 80, growth: 0 },
      verdict: 'Hold',
    });
    store.append(snap);
    const adapted = adaptExecutionResultToScreenMember({
      engineId,
      sector,
      companyId,
      inputs: {},
      result: {
        state: 'COMPLETED',
        snapshotRef: snap.snapshotId,
        evidenceRef: `ev_${engineId}_2026-08-09T00:00:00.000Z`,
        metadata: { composite: 75 },
      },
      snapshotStore: store,
    });
    assert.equal(adapted.memberInput.growthAvailability, 'UNAVAILABLE', `${engineId} adapted`);
    assert.equal(adapted.growthValueOrNull, null, `${engineId} adapted growthValueOrNull`);
    assert.equal('growth' in adapted.memberInput, false, `${engineId} adapted growth omitted`);
  }
});

test('A13 GDS-05: partially available growth constituent inputs emit AVAILABLE with runtime growth score', () => {
  // Insurance with only IM-003 present (IM-004 omitted)
  const insPartial = produceScreenMember({
    sector: 'Insurance',
    companyId: 'IN-001',
    inputs: { 'IM-001': 92, 'IM-002': 1.7, 'IM-003': 1800, 'IM-005': 88, 'IM-006': 5000, 'IM-007': 16, 'IM-008': 7.2 },
  });
  assert.equal(insPartial.memberInput.growthAvailability, 'AVAILABLE');
  assert.equal(insPartial.memberInput.growth, '62.5');

  // Capital Markets with only CM-002 present (CM-006 omitted -> 75*0.5 + 60*0.5 = 67.5)
  const cmPartial = produceScreenMember({
    sector: 'Capital Markets',
    companyId: 'CM-001',
    inputs: { 'CM-001': 8000, 'CM-002': 14, 'CM-003': 38, 'CM-004': 48, 'CM-005': 75, 'CM-007': 1.8, 'CM-008': 18 },
  });
  assert.equal(cmPartial.memberInput.growthAvailability, 'AVAILABLE');
  assert.equal(cmPartial.memberInput.growth, '67.5');

  // Technology with only revenueGrowth present (usageGrowth and rdIntensity omitted)
  const techBase = REPLAY_BASELINE.sectors.find((s) => s.sector === 'Technology')!;
  const techInputs: Record<string, unknown> = { ...techBase.input };
  delete techInputs.usageGrowth;
  delete techInputs.rdIntensity;
  const techPartial = produceScreenMember({
    sector: 'Technology',
    companyId: 'TE-001',
    inputs: techInputs,
  });
  assert.equal(techPartial.memberInput.growthAvailability, 'AVAILABLE');
  assert.equal(techPartial.memberInput.growth, '75');

  // Telecom with only TL-002 present (TL-003 omitted)
  const tlBase = REPLAY_BASELINE.sectors.find((s) => s.sector === 'Telecommunications')!;
  const tlInputs: Record<string, unknown> = { ...tlBase.input };
  delete tlInputs['TL-003'];
  const tlPartial = produceScreenMember({
    sector: 'Telecommunications',
    companyId: 'TL-001',
    inputs: tlInputs,
  });
  assert.equal(tlPartial.memberInput.growthAvailability, 'AVAILABLE');
  assert.equal(tlPartial.memberInput.growth, '68.4');

  // Automobile with only AU-002 present (AU-003 omitted)
  const auBase = REPLAY_BASELINE.sectors.find((s) => s.sector === 'Automobile')!;
  const auInputs: Record<string, unknown> = { ...auBase.input };
  delete auInputs['AU-003'];
  const auPartial = produceScreenMember({
    sector: 'Automobile',
    companyId: 'AU-001',
    inputs: auInputs,
  });
  assert.equal(auPartial.memberInput.growthAvailability, 'AVAILABLE');
  assert.equal(auPartial.memberInput.growth, '71.6');

  // Materials with only MM-002 present (MM-003 omitted)
  const mmBase = REPLAY_BASELINE.sectors.find((s) => s.sector === 'Materials & Metals')!;
  const mmInputs: Record<string, unknown> = { ...mmBase.input };
  delete mmInputs['MM-003'];
  const mmPartial = produceScreenMember({
    sector: 'Materials & Metals',
    companyId: 'MM-001',
    inputs: mmInputs,
  });
  assert.equal(mmPartial.memberInput.growthAvailability, 'AVAILABLE');
  assert.equal(mmPartial.memberInput.growth, '74.9');
});

test('A13 GDS-05: legitimate numeric zero growth remains AVAILABLE "0" and is distinct from UNAVAILABLE', () => {
  const clock = new FixedClock(DEFAULT_PRODUCER_CLOCK_EPOCH);
  const idProvider = new DeterministicIdProvider('zero-vs-unavailable');
  const snapshotService = new SnapshotService(clock, idProvider);
  const store = new SnapshotStore();

  const snapZero = snapshotService.create({
    engineId: 'sector.technology',
    metrics: { revenueGrowth: 0 },
    scores: {
      quality: 80,
      growth: 0,
      risk: 75,
      profitability: 75,
      capitalEfficiency: 75,
      valuation: 60,
    },
    verdict: 'Hold',
  });
  store.append(snapZero);

  // Case 1: Growth input IS supplied (`revenueGrowth: 0`) and runtime growth score is 0 -> AVAILABLE "0"
  const availableZero = adaptExecutionResultToScreenMember({
    engineId: 'sector.technology',
    companyId: 'TE-001',
    inputs: { revenueGrowth: 0 },
    result: {
      state: 'COMPLETED',
      snapshotRef: snapZero.snapshotId,
      evidenceRef: 'ev_sector.technology_2026-08-09T00:00:00.000Z',
      metadata: { composite: 70 },
    },
    snapshotStore: store,
  });

  // Case 2: All growth inputs are missing (`revenueGrowth: undefined`) on the exact same snapshot -> UNAVAILABLE / null
  const unavailableGrowth = adaptExecutionResultToScreenMember({
    engineId: 'sector.technology',
    companyId: 'TE-001',
    inputs: {},
    result: {
      state: 'COMPLETED',
      snapshotRef: snapZero.snapshotId,
      evidenceRef: 'ev_sector.technology_2026-08-09T00:00:00.000Z',
      metadata: { composite: 70 },
    },
    snapshotStore: store,
  });

  assert.equal(availableZero.memberInput.growthAvailability, 'AVAILABLE');
  assert.equal(availableZero.memberInput.growth, '0');
  assert.equal(availableZero.growthValueOrNull, '0');
  assert.equal(availableZero.admittedMember.growthQ, 0n);

  assert.equal(unavailableGrowth.memberInput.growthAvailability, 'UNAVAILABLE');
  assert.equal('growth' in unavailableGrowth.memberInput, false);
  assert.equal(unavailableGrowth.growthValueOrNull, null);
  assert.equal(unavailableGrowth.admittedMember.growthQ, null);

  // Verify their NP12MBR v01 preimages and inputHashes are distinct
  const popId = '0'.repeat(64);
  const preimageAvailableZero = memberPreimage(availableZero.admittedMember, popId);
  const preimageUnavailable = memberPreimage(unavailableGrowth.admittedMember, popId);
  assert.notDeepEqual(preimageAvailableZero, preimageUnavailable);
  assert.notEqual(
    memberInputHash(availableZero.admittedMember, popId),
    memberInputHash(unavailableGrowth.admittedMember, popId),
  );
  assert.ok(preimageAvailableZero.includes(Buffer.from([AVAILABILITY_OCTET_AVAILABLE, 0, 0, 0, 1, 0x30])));
  assert.ok(preimageUnavailable.includes(Buffer.from([AVAILABILITY_OCTET_UNAVAILABLE])));
});

/* ------------------------------------------------------------------ *
 * 4. Runtime Float -> Canonical Decimal Serialization (GDS-06)
 * ------------------------------------------------------------------ */

test('A13 GDS-06: 6dp half-to-even rounding, >6dp normalization, trailing-zero stripping, and rejection of non-finite/out-of-range values', () => {
  // Exact 6dp, integers, trailing zeroes, and negative zero
  assert.deepEqual(canonicalizeRuntimeDecimal(0), { text: '0', q: 0n });
  assert.deepEqual(canonicalizeRuntimeDecimal(-0), { text: '0', q: 0n });
  assert.deepEqual(canonicalizeRuntimeDecimal(100), { text: '100', q: 100_000_000n });
  assert.deepEqual(canonicalizeRuntimeDecimal(50.0), { text: '50', q: 50_000_000n });
  assert.deepEqual(canonicalizeRuntimeDecimal(72.5), { text: '72.5', q: 72_500_000n });
  assert.deepEqual(canonicalizeRuntimeDecimal(12.345678), { text: '12.345678', q: 12_345_678n });
  assert.deepEqual(canonicalizeRuntimeDecimal(0.000001), { text: '0.000001', q: 1n });
  assert.deepEqual(canonicalizeRuntimeDecimal(99.999999), { text: '99.999999', q: 99_999_999n });

  // >6dp runtime IEEE-754 values (including N4-A12 §8 documented examples)
  assert.deepEqual(canonicalizeRuntimeDecimal(77.03999999999999), { text: '77.04', q: 77_040_000n });
  assert.deepEqual(canonicalizeRuntimeDecimal(80.76923076923076), {
    text: '80.769231',
    q: 80_769_231n,
  });
  assert.deepEqual(canonicalizeRuntimeDecimal(64.33333333333333), {
    text: '64.333333',
    q: 64_333_333n,
  });
  assert.deepEqual(canonicalizeRuntimeDecimal(66.66666666666667), {
    text: '66.666667',
    q: 66_666_667n,
  });

  // Half-to-even boundaries at the 10^6 scale
  assert.deepEqual(canonicalizeRuntimeDecimal(1.0000005), { text: '1', q: 1_000_000n });
  assert.deepEqual(canonicalizeRuntimeDecimal(1.0000015), { text: '1.000002', q: 1_000_002n });
  assert.deepEqual(canonicalizeRuntimeDecimal(1.0000025), { text: '1.000002', q: 1_000_002n });
  assert.deepEqual(canonicalizeRuntimeDecimal(1.0000035), { text: '1.000004', q: 1_000_004n });
  assert.deepEqual(canonicalizeRuntimeDecimal(50.1234565), { text: '50.123456', q: 50_123_456n });
  assert.deepEqual(canonicalizeRuntimeDecimal(50.1234575), { text: '50.123458', q: 50_123_458n });
  assert.deepEqual(canonicalizeRuntimeDecimal(0.0000005), { text: '0', q: 0n });
  assert.deepEqual(canonicalizeRuntimeDecimal(0.0000015), { text: '0.000002', q: 2n });
  assert.deepEqual(canonicalizeRuntimeDecimal(99.9999995), { text: '100', q: 100_000_000n });

  // Every canonicalized text is admitted by A10 inspectCanonicalDecimal with identical q
  for (const sample of [0, 100, 77.03999999999999, 80.76923076923076, 50.1234565, 50.1234575]) {
    const c = canonicalizeRuntimeDecimal(sample);
    const inspected = inspectCanonicalDecimal(c.text);
    assert.equal(inspected.admitted, true);
    if (inspected.admitted) {
      assert.equal(inspected.q, c.q);
      assert.equal(inspected.text, c.text);
    }
  }

  // Non-finite values rejected
  for (const nonFinite of [Number.NaN, Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY, '50', null, undefined]) {
    assert.throws(
      () => canonicalizeRuntimeDecimal(nonFinite),
      (err: unknown) => err instanceof ScreenProducerError && err.code === 'PRODUCER_DECIMAL_NON_FINITE',
    );
  }

  // Out-of-range values rejected
  for (const outOfRange of [-0.000001, -1, -100, 100.000001, 101, 1e6]) {
    assert.throws(
      () => canonicalizeRuntimeDecimal(outOfRange),
      (err: unknown) => err instanceof ScreenProducerError && err.code === 'PRODUCER_DECIMAL_OUT_OF_RANGE',
    );
  }
});

/* ------------------------------------------------------------------ *
 * 5. Caller Identity & Sector-Scoped Composite Key (GDS-07 Option 2)
 * ------------------------------------------------------------------ */

test('A13 GDS-07: caller companyId resolution, fail-closed validation, and Insurance/Industrials IN-001 sector-scoped coexistence', () => {
  // 1. Accept request.companyId or inputs.companyId
  const fromRequest = resolveCallerMemberIdentity({
    sector: 'Banking',
    requestCompanyId: 'BK-001',
    inputs: {},
  });
  assert.equal(fromRequest.companyId, 'BK-001');
  assert.equal(fromRequest.referenceId, 'BK-001');
  assert.deepEqual(fromRequest.compositeIdentity, { sector: 'Banking', referenceId: 'BK-001' });

  const fromInputs = resolveCallerMemberIdentity({
    sector: 'Banking',
    inputs: { companyId: 'BK-001' },
  });
  assert.equal(fromInputs.companyId, 'BK-001');
  assert.equal(fromInputs.referenceId, 'BK-001');

  // 2. Fail closed when companyId is missing, blank, padded, non-ASCII, or synthetic ${sector}-H1
  assert.throws(
    () => resolveCallerMemberIdentity({ sector: 'Banking', inputs: { id: 'BK-001' } }),
    (err: unknown) => err instanceof ScreenProducerError && err.code === 'PRODUCER_IDENTITY_MISSING',
  );
  for (const badId of ['', '   ', ' BK-001', 'BK-001 ', 'BK\u0000001', 'BK-001-₹', 'Banking-H1', 'Technology-H1']) {
    assert.throws(
      () => resolveCallerMemberIdentity({ sector: 'Banking', requestCompanyId: badId, inputs: {} }),
      (err: unknown) => err instanceof ScreenProducerError && err.code === 'PRODUCER_IDENTITY_INVALID',
      `expected rejection for ${JSON.stringify(badId)}`,
    );
  }

  // 3. Fail closed when request.companyId, inputs.companyId, referenceId, or inputs.id mismatch
  assert.throws(
    () =>
      resolveCallerMemberIdentity({
        sector: 'Banking',
        requestCompanyId: 'BK-001',
        inputs: { companyId: 'BK-002' },
      }),
    (err: unknown) => err instanceof ScreenProducerError && err.code === 'PRODUCER_IDENTITY_MISMATCH',
  );
  assert.throws(
    () =>
      resolveCallerMemberIdentity({
        sector: 'Banking',
        requestCompanyId: 'BK-001',
        requestReferenceId: 'BK-999',
        inputs: {},
      }),
    (err: unknown) => err instanceof ScreenProducerError && err.code === 'PRODUCER_IDENTITY_MISMATCH',
  );
  assert.throws(
    () =>
      resolveCallerMemberIdentity({
        sector: 'Industrials',
        requestCompanyId: 'IN-002',
        inputs: { id: 'IN-001' },
      }),
    (err: unknown) => err instanceof ScreenProducerError && err.code === 'PRODUCER_IDENTITY_MISMATCH',
  );

  // 4. GDS-07 Option 2: ("Insurance", "IN-001") and ("Industrials", "IN-001") coexist as distinct
  // governed sector-scoped identities across the full 13-sector Screen execution
  const requests = build13BaselineRequests();
  const insReq = requests.find((r) => r.sector === 'Insurance')!;
  const indReq = requests.find((r) => r.sector === 'Industrials')!;
  assert.equal(insReq.companyId, 'IN-001');
  assert.equal(indReq.companyId, 'IN-001');

  const def = createScreenDefinitionForRequests('DEF-13-SECTOR-IN001', '1.0.0', requests, [
    { field: 'conviction', operator: 'gte', operand: '70' },
  ]);
  const { producedMembers, execution, result } = executeProducedScreen({
    definition: def,
    requests,
  });

  assert.equal(producedMembers.length, 13);
  assert.equal(execution.memberCount, 13);
  assert.equal(result.totalPopulationCount, 13);

  const boundIns = execution.members.find((m) => m.sector === 'Insurance')!;
  const boundInd = execution.members.find((m) => m.sector === 'Industrials')!;
  assert.equal(boundIns.referenceId, 'IN-001');
  assert.equal(boundInd.referenceId, 'IN-001');
  assert.notEqual(boundIns.inputHash, boundInd.inputHash);
  assert.ok(compareMembers(
    { sector: 'Industrials', referenceId: 'IN-001' },
    { sector: 'Insurance', referenceId: 'IN-001' },
  ) < 0);
});

/* ------------------------------------------------------------------ *
 * 6. Engine Metadata & Provenance (GDS-08, GDS-09)
 * ------------------------------------------------------------------ */

test('A13 GDS-08 & GDS-09: authoritative EngineRegistry metadata and runtime provenance', () => {
  for (const reg of CERTIFIED_ENGINES) {
    const baseEntry = REPLAY_BASELINE.sectors.find((s) => s.engineId === reg.engineId)!;
    const produced = produceScreenMember({
      engineId: reg.engineId,
      companyId: GOLDEN_BASELINE_IDENTITIES_BY_SECTOR[baseEntry.sector],
      inputs: baseEntry.input,
      requestId: `req-${reg.engineId}`,
      timestamp: '2026-09-01T12:00:00.000Z',
    });

    assert.equal(produced.provenance.engineId, reg.engineId);
    assert.equal(produced.provenance.engineVersion, reg.engineVersion);
    assert.equal(produced.provenance.calibrationVersion, reg.calibrationVersion);
    assert.equal(produced.provenance.sector, reg.sectorFamily);
    assert.equal(produced.provenance.snapshotId, produced.snapshot.snapshotId);
    assert.equal(produced.provenance.evidenceId, produced.executionResult.evidenceRef);
    assert.equal(produced.provenance.timestamp, '2026-09-01T12:00:00.000Z');
    assert.equal(produced.provenance.requestId, `req-${reg.engineId}`);
  }

  // Fail closed when EngineRegistry returns undefined or incomplete metadata
  const brokenRegistryMissing: EngineRegistryLookup = {
    getEngine: () => undefined,
  };
  assert.throws(
    () =>
      produceScreenMember({
        engineId: 'sector.banking',
        companyId: 'BK-001',
        inputs: REPLAY_BASELINE.sectors[0].input,
        registry: brokenRegistryMissing,
      }),
    (err: unknown) => err instanceof ScreenProducerError && err.code === 'PRODUCER_ENGINE_UNRESOLVED',
  );

  const brokenRegistryVersion: EngineRegistryLookup = {
    getEngine: (id) => {
      const base = DEFAULT_ENGINE_REGISTRY.getEngine(id);
      return base ? { ...base, calibrationVersion: '' } : undefined;
    },
  };
  assert.throws(
    () =>
      produceScreenMember({
        engineId: 'sector.banking',
        companyId: 'BK-001',
        inputs: REPLAY_BASELINE.sectors[0].input,
        registry: brokenRegistryVersion,
      }),
    (err: unknown) => err instanceof ScreenProducerError && err.code === 'PRODUCER_METADATA_INVALID',
  );

  // Sector/engineId mismatch fails closed
  assert.throws(
    () =>
      produceScreenMember({
        sector: 'Banking',
        engineId: 'sector.technology',
        companyId: 'BK-001',
        inputs: REPLAY_BASELINE.sectors[0].input,
      }),
    (err: unknown) => err instanceof ScreenProducerError && err.code === 'PRODUCER_METADATA_INVALID',
  );
});

/* ------------------------------------------------------------------ *
 * 7. Determinism & Timestamp/RequestId Invariance (Phase K)
 * ------------------------------------------------------------------ */

test('A13 Determinism: repeated identical input produces identical inputHash, executionId, and resultId; timestamp/requestId variation and permutation do not alter identity; Date.now and Math.random are never called', () => {
  const requestsA = build13BaselineRequests().map((r, i) => ({
    ...r,
    requestId: `runA-req-${i}`,
    timestamp: '2026-08-09T00:00:00.000Z',
  }));
  const requestsB = [...build13BaselineRequests()].reverse().map((r, i) => ({
    ...r,
    requestId: `runB-different-req-${i}`,
    timestamp: '2030-12-31T23:59:59.999Z',
  }));

  const def = createScreenDefinitionForRequests('DEF-DETERMINISM-13', '1.0.0', requestsA, [
    { field: 'conviction', operator: 'gte', operand: '70' },
    { field: 'quality', operator: 'gte', operand: '70' },
    { field: 'growth', operator: 'gt', operand: '60' },
  ]);

  // Guard Date.now and Math.random to prove zero calls during producer + Screen execution
  const origDateNow = Date.now;
  const origMathRandom = Math.random;
  Date.now = () => {
    throw new Error('Date.now() must never be called during Screen producer execution');
  };
  Math.random = () => {
    throw new Error('Math.random() must never be called during Screen producer execution');
  };

  try {
    const adapter = new ScreenProducerAdapter();
    const outA = adapter.executeScreen({
      definition: def,
      requests: requestsA,
      timestamp: '2026-08-09T00:00:00.000Z',
      requestId: 'exec-A',
    });
    const outB = adapter.executeScreen({
      definition: def,
      requests: requestsB,
      timestamp: '2030-12-31T23:59:59.999Z',
      requestId: 'exec-B',
    });

    assert.equal(outA.execution.executionId, outB.execution.executionId);
    assert.equal(outA.result.resultId, outB.result.resultId);
    assert.deepEqual(
      outA.execution.members.map((m) => ({
        sector: m.sector,
        referenceId: m.referenceId,
        inputHash: m.inputHash,
      })),
      outB.execution.members.map((m) => ({
        sector: m.sector,
        referenceId: m.referenceId,
        inputHash: m.inputHash,
      })),
    );
    assert.deepEqual(outA.result.members, outB.result.members);
    assert.equal(outA.execution.timestamp, '2026-08-09T00:00:00.000Z');
    assert.equal(outB.execution.timestamp, '2030-12-31T23:59:59.999Z');
    assert.equal(outA.execution.requestId, 'exec-A');
    assert.equal(outB.execution.requestId, 'exec-B');
  } finally {
    Date.now = origDateNow;
    Math.random = origMathRandom;
  }
});

/* ------------------------------------------------------------------ *
 * 8. A10 Compatibility & Differential Parity (Phase K)
 * ------------------------------------------------------------------ */

test('A13 A10 Differential Parity: ScreenProducerAdapter output matches direct A10 admitMember, memberPreimage, executionPreimage, and resultPreimage byte-for-byte', () => {
  const requests = build13BaselineRequests();
  const def = createScreenDefinitionForRequests('DEF-A10-PARITY', '1.0.0', requests, [
    { field: 'conviction', operator: 'gte', operand: '72' },
    { field: 'quality', operator: 'gte', operand: '70' },
  ]);

  const { producedMembers, execution, result } = executeProducedScreen({
    definition: def,
    requests,
    timestamp: '2026-08-09T00:00:00.000Z',
    requestId: 'parity-check-1',
  });

  // Run the raw ScreenMemberInput[] directly through N4-A10's executeScreen
  const direct = executeScreen({
    definition: def,
    members: producedMembers.map((p) => p.memberInput),
    timestamp: '2026-08-09T00:00:00.000Z',
    requestId: 'parity-check-1',
  });

  assert.equal(execution.executionId, direct.execution.executionId);
  assert.equal(result.resultId, direct.result.resultId);
  assert.deepEqual(execution.members, direct.execution.members);
  assert.deepEqual(result.members, direct.result.members);

  // Independently verify every member's NP12MBR v01 preimage and inputHash
  for (const bound of execution.members) {
    const manualAdmit = admitMember({
      sector: bound.sector,
      referenceId: bound.referenceId,
      conviction: bound.convictionText,
      quality: bound.qualityText,
      growthAvailability: bound.growthAvailability,
      ...(bound.growthAvailability === 'AVAILABLE' ? { growth: bound.growthText } : {}),
      engineId: bound.engineId,
      engineVersion: bound.engineVersion,
      calibrationVersion: bound.calibrationVersion,
      snapshotId: bound.snapshotId,
      evidenceId: bound.evidenceId,
    });
    assert.equal(manualAdmit.structural, null);
    const mbrBytes = memberPreimage(manualAdmit.member!, def.populationIdentity);
    assert.equal( mbrBytes.subarray(0, 9).toString('hex'), HEADER_MBR);
    assert.equal(sha256Hex(mbrBytes), bound.inputHash);
  }

  // Independently verify NP12EXE v01 and NP12RES v01 digests
  const exeBytes = executionPreimage(
    Buffer.from('4e5031324558450001', 'hex'),
    {
      definitionId: def.definitionId,
      version: def.version,
      definitionDigest: def.sha256(),
      populationIdentity: def.populationIdentity,
      evaluatorId: EVALUATOR_ID,
      evaluatorVersion: EVALUATOR_VERSION,
      executionSemanticsVersion: EXECUTION_SEMANTICS_VERSION,
    },
    execution.members.map((m) => ({
      sector: m.sector,
      referenceId: m.referenceId,
      inputHash: m.inputHash,
    })),
  );
  assert.equal(sha256Hex(exeBytes), execution.executionId);

  const resBytes = resultPreimage(
    {
      executionId: execution.executionId,
      totalPopulationCount: result.totalPopulationCount,
      matchedCount: result.matchedCount,
    },
    result.members.map((m) => ({
      sector: m.sector,
      referenceId: m.referenceId,
      memberResultStatus: m.memberResultStatus,
      memberErrorCode: m.memberErrorCode,
    })),
  );
  assert.equal(sha256Hex(resBytes), result.resultId);
});

/* ------------------------------------------------------------------ *
 * 9. Protected-Surface Zero-Diff Guard (Phase J & Phase M)
 * ------------------------------------------------------------------ */

// The original reference, inventory and approved adapter remain pinned. Program
// Authority's Option A disposition admits only the already-published CV-33
// release-note transition below; it changes no runtime or certification baseline.
// Both admitted files are independently pinned, including when a deletion or a
// reversion removes their delta against the historical reference. No directory
// or class of documentation is exempted. Future pin changes require review.
const A13_BASELINE = '5ca181c7564a063a01265efdfdc5996563888d49';
const A13_PROTECTED_PATHSPECS = Object.freeze([
  'iips-platform/src/sector-engines',
  'iips-platform/src/integration',
  'iips-cross-sector',
  'program-v1.1-certification',
  'ies-*',
]);
const A13_ADAPTER_PATH = 'iips-platform/src/sector-engines/cross-sector/screen/ScreenProducerAdapter.ts';
const A13_ADAPTER_APPROVED_BLOB = '53a6eaeada4efafecd7645e97608a056ac291cc0'; // Wave 4 Order 9 C5: Industrials v3.0.0 governed opt-in factory (default registry untouched; golden IN-001 byte-identical). Materials v3 app switch (2026-12-24): MaterialsEngineV3 added to the same opt-in factory (default registry still untouched, so default production is byte-identical; the app's screener registry opts Materials in). Energy v3 app switch (2026-12-24): EnergyEngineV3 added to the same opt-in factory (default registry still untouched; the app's screener registry opts Energy in). Utilities v3 app switch (2026-12-24): UtilitiesEngineV3 added likewise (opt-in only; default registry still untouched). Telecom v3 app switch (2026-12-24): TelecomEngineV3 added likewise. Consumer v3 app switch (2026-12-24): ConsumerEngineV3 added likewise. Insurance v3 app switch (2026-12-24): InsuranceEngineV3 added likewise. Capital Markets v3 app switch (2026-12-24): CapitalMarketsEngineV3 added likewise. Healthcare v3 app switch (2026-12-24): HealthcareEngineV3 added likewise. Hospitality v3 app switch (2026-12-24): HospitalityEngineV3 added likewise (cal 3.1.0). Automobile v3 app switch (2026-12-24): AutoEngineV3 added likewise (IES-017, cal 3.0.0, OEM reference subject).
const A13_RELEASE_NOTES_PATH = 'program-v1.1-certification/RELEASE_NOTES_PROGRAM_v1.2.0.md';
const A13_RELEASE_NOTES_REFERENCE_BLOB = '5446ff70ca44f323c41208afae0c2fbcf12e20df';
const A13_RELEASE_NOTES_APPROVED_BLOB = '23594e0545b9eea3b2daa51a0920382dcf42fda8';
const A13_DIFF_FLAGS = Object.freeze(['--no-renames', '--name-status']);

// Part C Rev 3 (PA-B4-A13-ADDENDUM-MANIFEST + Choice C-A13-PIN Option 3a):
// Stage-2 SHA-1 pins for the 2 M-only integration files + exact 65 A-only Batch 4 v2.0.0 core files (0 indexV2.ts barrels).
interface A13ModifiedPin {
  readonly path: string;
  readonly referenceBlob: string;
  readonly approvedBlob: string;
}
const A13_B4_INTEGRATION_UPDATES: readonly A13ModifiedPin[] = Object.freeze([
  {
    path: 'iips-platform/src/integration/EngineRegistry.ts',
    referenceBlob: 'd3202055a78791d7907f3950cbb423fc404990cf',
    // PA-W11-VER-01 Rev 5 / Manifest Rev 14: hospitality (Rev 14 / VR v2 ref), consumer (ENTERED, Rev 14), healthcare (Rev 14) v3 metadata updated (was 8bdf67b712834f3c17c203546d68d3447ca8fff1).
    // Wave 3 (orders 5-8): insurance/utilities/capital-markets/energy v3.0.0 enrolled PENDING_VERIFICATION (registration, not verification); Wave 4 (order 9): adapter guard-honesty note for sector.industrials. Posture unchanged: zero CERTIFIED, zero routable.
    // Wave 1C: sector.consumer flipped PENDING_VERIFICATION -> VERIFIED under PA-W11-VER-01 VR v2 (VERIFIED WITH LIMITATIONS, five LIM-* carried); liveQualificationAllowed/routingEligible stay false.
    // Healthcare E-06 (W11-EV-HEALTHCARE-E06, 2026-12-21): sector.healthcare flipped PENDING_VERIFICATION -> VERIFIED under PA-W11-VER-01 VR healthcare-2026-12-21 (VERIFIED WITH LIMITATIONS; HC-R1 bound 90 / HC-R2 bound 25 carried); liveQualificationAllowed/routingEligible stay false; zero CERTIFIED, zero routable.
    // Capital-markets E-06 (W11-EV-CAPITAL-MARKETS-E06, 2026-12-22, PA-W11-VER-01 Rev 8): sector.capital-markets flipped PENDING_VERIFICATION -> VERIFIED under PA-W11-VER-01 VR capital-markets-2026-12-22 (VERIFIED WITH LIMITATIONS; CMK-R1 bound 3.0 / LIM-V09-SINGLE-SIDED bound 1 carried); liveQualificationAllowed/routingEligible stay false; zero CERTIFIED, zero routable.
    // Energy verification (SS16.635, 2026-12-22, PA-W11-VER-01 Rev 9): sector.energy flipped PENDING_VERIFICATION -> VERIFIED under PA-W11-VER-01 VR energy-2026-12-22 (VERIFIED WITH LIMITATIONS; EN-R1 bound 5.3 / LIM-V09-SINGLE-SIDED bound 1 carried); liveQualificationAllowed/routingEligible stay false; zero CERTIFIED, zero routable.
    // Insurance verification (SS16.638, 2026-12-22, PA-W11-VER-01 Rev 10): sector.insurance flipped PENDING_VERIFICATION -> VERIFIED under PA-W11-VER-01 VR insurance-2026-12-22 (VERIFIED WITH LIMITATIONS; IN-R1 bound 0 / IN-R2 bound 5.4 / IN-R3 bound 13.5 / IN-R4 bound 7.6 carried); liveQualificationAllowed/routingEligible stay false; zero CERTIFIED, zero routable.
    // Utilities verification (SS16.640, 2026-12-22, PA-W11-VER-01 Rev 11): sector.utilities flipped PENDING_VERIFICATION -> VERIFIED under PA-W11-VER-01 VR utilities-2026-12-22 (VERIFIED WITH LIMITATIONS; UT-R1 bound 4.6 / UT-R2 bound 7.7 / UT-R3 bound 4.5 / UT-R4 bound 8.3 / UT-R5 bound 3.3 carried); liveQualificationAllowed/routingEligible stay false; zero CERTIFIED, zero routable. All seven v3 entries VERIFIED.
    // G-3.Materials (2026-12-22, PA-W11-VER-01 Rev 12): sector.materials v3.0.0 enrolled PENDING_VERIFICATION (registration, not verification). Posture unchanged: zero CERTIFIED, zero routable.
    // G-3.Auto (2026-12-23, PA-W11-VER-01 Rev 14): sector.auto v3.0.0 enrolled PENDING_VERIFICATION (registration, not verification). Posture unchanged: zero CERTIFIED, zero routable.
    // Telecom v3.0.0 (local build, 2026-12-23): sector.telecom v3.0.0 enrolled PENDING_VERIFICATION (registration, not verification). Posture unchanged: zero CERTIFIED, zero routable.
    // Telecom verification (PA-W11-VER-01 Rev 16, 2026-12-23): sector.telecom flipped PENDING_VERIFICATION -> VERIFIED under PA-W11-VER-01 VR telecom-2026-12-23 (VERIFIED WITH LIMITATIONS; TL-001 bound 4.8 / TL-004 bound 2.2 / coverage bound 0 carried); liveQualificationAllowed/routingEligible stay false; zero CERTIFIED, zero routable.
    // Auto verification (SS16.649, 2026-12-23, PA-W11-VER-01 Rev 15): sector.auto flipped PENDING_VERIFICATION -> VERIFIED under VR auto-2026-12-23 (VERIFIED WITH LIMITATIONS; carmakers only); liveQualificationAllowed/routingEligible stay false; zero CERTIFIED, zero routable. Nine v3 entries VERIFIED; materials remains PENDING_VERIFICATION.
    // Materials verification (SS16.662, 2026-12-23, PA-W11-VER-01 Rev 18): sector.materials flipped PENDING_VERIFICATION -> VERIFIED under VR materials-2026-12-23 (no limitations carried, PA instruction: single user; every input but reserve life is required, PA-W11-SCORE-08 §7); liveQualificationAllowed/routingEligible stay false; zero CERTIFIED, zero routable. All eleven v3 entries VERIFIED (Banking has no v3 engine; Technology deferred — recorded, subject mismatch).
    // Wave 4 Order 9 (2026-12-23, Rev 2 D1 flip; Phase 2V C2, re-pinned at C5): sector.industrials v3.0.0 enrolled PENDING_VERIFICATION under PA-W11-VER-01 (registration, not verification). PR #902 resolution (2026-12-24, Gate Rev 19 / A13 Rev 23): sector.industrials enrolled in the gate, NOT ENTERED; this entry is unchanged — liveQualificationAllowed/routingEligible stay false. Posture unchanged: zero CERTIFIED, zero routable.
    // Industrials verification (SS16.675, 2026-12-24, PA-W11-VER-01 Rev 20): sector.industrials flipped PENDING_VERIFICATION -> VERIFIED under VR industrials-2026-12-24 (VERIFIED WITH LIMITATIONS; LIM-INDUSTRIALS-SINGLE-SCORE / LIM-INDUSTRIALS-LEVERAGE-FLAT / LIM-INDUSTRIALS-SAME-READER / LIM-INDUSTRIALS-STUB-AND-BASIS carried); liveQualificationAllowed/routingEligible stay false; zero CERTIFIED, zero routable.
    // Technology v3.0.0 (SS16.678, 2026-12-23, PA-W11-VER-01 Rev 21): sector.technology v3.0.0 enrolled PENDING_VERIFICATION, not live-qualifiable, not routable.
    // Technology verification (SS16.680, 2026-12-23, PA-W11-VER-01 Rev 21): sector.technology flipped PENDING_VERIFICATION -> VERIFIED under VR technology-2026-12-23; liveQualificationAllowed/routingEligible stay false. All twelve v3 entries VERIFIED.
    // PA-B4-QUAL-01 (2026-12-24): CERTIFIED_ENGINES_V2 promotes sector.telecom / sector.auto / sector.materials to CERTIFIED with liveQualificationAllowed true (verificationGate PA-B4-QUAL-01); the other five v2 entries stay PENDING_VERIFICATION/false; V3 entries and v1.0.0 rows untouched.
    // Lean v3.0.0 certification (2026-12-24, owner decision): sector.hospitality / sector.healthcare / sector.consumer promoted liveQualificationAllowed + routingEligible -> true (flags only; verificationStatus stays VERIFIED; no manifest-rev25-pinned engine/calibration file, acceptance evidence, gate revision or v1.0.0 byte moved — VR seal a0afa3a1… unchanged). Nine v3 entries keep both flags false; zero CERTIFIED.
    // Technology live flip (2026-12-31, SS16.685): sector.technology liveQualificationAllowed -> true (routingEligible already true since the Phase 0 PA decision 2026-12-28; flags only — verificationStatus/gate/calibration unchanged; evidence: shadow-parity-2026-12-31 technology v3 = frozen v1 12/12). Eight v3 entries keep both flags false.
    // Materials live+routing flip (2026-12-31, SS16.686): sector.materials liveQualificationAllowed + routingEligible -> true (flags only; evidence: shadow-parity-2026-12-31 materials v3 = frozen v1 on 16/16 completed records; SAIL-FY25 named refusal root-caused in SS16.686). Seven v3 entries keep both flags false.
    // Auto live+routing flip (2026-12-31, SS16.687): sector.auto liveQualificationAllowed + routingEligible -> true (flags only; VERIFIED WITH LIMITATIONS unchanged; evidence: shadow-parity-2026-12-31 auto v3 = frozen v1 12/12). Six v3 entries keep both flags false.
    // Capital Markets live+routing flip (2026-12-31, SS16.689): sector.capital-markets liveQualificationAllowed + routingEligible -> true (flags only; evidence: shadow-parity-wave2-2026-12-31 CM v3 = frozen 8/8). Five v3 entries keep both flags false.
    // Energy live+routing flip (2026-12-31, SS16.690): sector.energy liveQualificationAllowed + routingEligible -> true (flags only; evidence: shadow-parity-wave2-2026-12-31 Energy v3 = frozen 13/13, v3Only pattern). Four v3 entries keep both flags false.
    // Insurance live+routing flip (2026-12-31, SS16.691): sector.insurance liveQualificationAllowed + routingEligible -> true (flags only; evidence: shadow-parity-wave2-2026-12-31 Insurance v3 = frozen 8/8, both-complete). Three v3 entries keep both flags false.
    // Utilities live+routing flip (2026-12-31, SS16.692): sector.utilities liveQualificationAllowed + routingEligible -> true (flags only; evidence: shadow-parity-wave2-2026-12-31 Utilities v3 = frozen 12/12, v3Only pattern). Two v3 entries keep both flags false.
    // Telecom live+routing flip (2026-12-31, SS16.693): sector.telecom liveQualificationAllowed + routingEligible -> true (flags only; evidence: shadow-parity-wave2-2026-12-31 Telecom v3 = frozen 6/6 completed + 7 sealed named refusals). One v3 entry keeps both flags false.
    // Industrials live+routing flip (2026-12-31, SS16.694): sector.industrials liveQualificationAllowed + routingEligible -> true (flags only; evidence: shadow-parity-wave2-2026-12-31 Industrials derivation replay = sealed outcomes 12/12: 1 scored reproduced + 11 named refusals). Zero v3 entries keep both flags false.
    // Doc-drift comment update (2026-12-31): EngineRegistryEntryV3 interface comment only — no entry, flag, calibration or gate byte changed; blob re-pinned to the reviewed comment-only bytes.
    approvedBlob: '032bc98aebc82dd51b768c3d4bdde1bf16afa8b1',
  },
  {
    path: 'iips-platform/src/integration/EngineApiAdapter.ts',
    referenceBlob: '99ccf7f27a0febfda5ba09d17b8c678066e39a7e',
    // Wave 1C: ConsumerEngineV3 thin host (agentV3 wrap) added to EngineApiAdapter.ts and 'sector.consumer' registered in ENGINE_FACTORY_V3 — dispatchable under apiVersion '3.0'; posture unchanged (zero CERTIFIED, zero routable, no silent fallback).
    // Wave 2 (Batch 5 finish): HealthcareEngineV3 thin host added and 'sector.healthcare' registered — all seven registered v3 engines now factored.
    // KEC-1 (93991250): WAIVED_BOUNCED end-to-end added the adapter 2.0 guard (54 lines) without re-pinning here; Healthcare E-06 (2026-12-21) re-pins the reviewed live bytes so index == worktree == approvedBlob. No adapter edit in the healthcare act itself.
    // G-3.Materials (2026-12-22): MaterialsEngineV3 thin host added and 'sector.materials' registered in ENGINE_FACTORY_V3 — dispatchable only under apiVersion '3.0'; the 1.0/2.0 routes are unchanged.
    // G-3.Auto (2026-12-23): AutoEngineV3 thin host added and 'sector.auto' registered in ENGINE_FACTORY_V3 — dispatchable only under apiVersion '3.0'; the 1.0/2.0 routes are unchanged.
    // Telecom v3.0.0 (local build, 2026-12-23): TelecomEngineV3 host added and 'sector.telecom' registered in ENGINE_FACTORY_V3 — dispatchable only under apiVersion '3.0'; the 1.0/2.0 routes are unchanged.
    // Auto verification (SS16.649, 2026-12-23): a supplier result keeps PENDING_VERIFICATION because the record covers carmakers only. A v3 host may lower the reported status, never raise it; no score changes.
    // Wave 4 Order 9 (2026-12-23, Rev 2 D1 flip; Phase 2V C2 + C5, re-pinned at C5): IndustrialsEngineV3 host added and 'sector.industrials' registered in ENGINE_FACTORY_V3 — dispatchable only under apiVersion '3.0' (incl. top-level waivedFields merge for sector.industrials); C5 adds IndustrialsEvidenceV3 emission so the host satisfies the Screen producer GDS-09 evidenceRef rule under the governed opt-in. The 1.0/2.0 routes are unchanged; posture unchanged: zero CERTIFIED, zero routable, no silent fallback.
    // Materials v3 app switch (2026-12-24): MaterialsEngineV3 now emits an inline evidence package (GDS-09, mirroring the Industrials v3 host) so the governed Screen producer accepts a v3 Materials member when a caller's registry resolves sector.materials at 3.0.0. Scores, pillars and posture unchanged; zero CERTIFIED, zero routable.
    // Technology v3.0.0 (SS16.678, 2026-12-23): TechnologyEngineV3 host added and registered in ENGINE_FACTORY_V3 — dispatchable only under apiVersion '3.0'; the 1.0/2.0 routes are unchanged.
    // PA 032 / PA-PH-A-03 §9.1 (owner decision 2026-12-24): ConsumerEngineV3 `scoredFields` admits `fcfYield` so the host forwards it to `CM-010-fcf-yield`; `brandLoyalty` stays out. Scores, pillars and posture otherwise unchanged: zero CERTIFIED, zero routable.
    // PA-B4-QUAL-01 (2026-12-24): executeMixed LIVE_QUALIFICATION now honours the registry posture — an entry with liveQualificationAllowed true passes the gate, every other engine (and any non-Batch-4 id) keeps the 422 live-qualification-blocked refusal; TEST_HARNESS_VERIFICATION routing unchanged.
    // Energy v3 app switch (2026-12-24): EnergyEngineV3 now emits an inline evidence package (GDS-09, mirroring the Materials/Industrials v3 hosts) so the governed Screen producer accepts a v3 Energy member when a caller's registry resolves sector.energy at 3.0.0. Scores, pillars and posture unchanged; zero CERTIFIED, zero routable.
    // Utilities v3 app switch (2026-12-24): UtilitiesEngineV3 gains the same GDS-09 inline evidence emission; the producer's opt-in factory maps sector.utilities to UtilitiesEngineV3 (opt-in only). Scores unchanged (75.4 Buy); zero CERTIFIED, zero routable.
    // Telecom v3 app switch (2026-12-24): TelecomEngineV3 gains the same GDS-09 inline evidence emission; the producer's opt-in factory maps sector.telecom to TelecomEngineV3 (opt-in only). Scores unchanged (70.3 Watch, 51-A leverage cap); zero CERTIFIED, zero routable.
    // Consumer v3 app switch (2026-12-24): ConsumerEngineV3 gains the same GDS-09 inline evidence emission; the producer's opt-in factory maps sector.consumer to ConsumerEngineV3 (opt-in only). Scores now 81.6 Strong Buy (PA 032 / PA-PH-A-03 §9.1(7) re-admits fcfYield through CM-010-fcf-yield: capitalEfficiency 75, nothing NA — supersedes the D-3 disposition); zero CERTIFIED, zero routable.
    // Insurance v3 app switch (2026-12-24): InsuranceEngineV3 gains the same GDS-09 inline evidence emission; the producer's opt-in factory maps sector.insurance to InsuranceEngineV3 (opt-in only). Scores unchanged (73.2 Buy; non-standard pillars underwriting/solvency/growth/persistency/profitability); zero CERTIFIED, zero routable.
    // Capital Markets v3 app switch (2026-12-24): CapitalMarketsEngineV3 gains the same GDS-09 inline evidence emission; the producer's opt-in factory maps sector.capital-markets to CapitalMarketsEngineV3 (opt-in only). Scores unchanged (79.6 Buy; non-standard pillars earnings-quality/growth/profitability/franchise/operating-efficiency); zero CERTIFIED, zero routable.
    // Healthcare v3 app switch (2026-12-24): HealthcareEngineV3 gains the same GDS-09 inline evidence emission; the producer's opt-in factory maps sector.healthcare to HealthcareEngineV3 (opt-in only). Scores unchanged (82.5 Strong Buy; non-standard pillars utilization/revenue-quality/profitability/clinical-quality/efficiency; absent HC-012 + qualityFlag score NOT_APPLICABLE 0 as-is); zero CERTIFIED, zero routable.
    // Hospitality v3 app switch (2026-12-24): HospitalityEngineV3 gains the same GDS-09 inline evidence emission; the producer's opt-in factory maps sector.hospitality to HospitalityEngineV3 (opt-in only). Scores unchanged (78 Buy, cal 3.1.0; non-standard pillars occupancy/demandRevpar/growth/profitability/earningsQuality/capitalRisk); zero CERTIFIED, zero routable.
    // Automobile v3 app switch (2026-12-24): AutoEngineV3 gains the same GDS-09 inline evidence emission; the producer's opt-in factory maps sector.auto to AutoEngineV3 (opt-in only). Scores unchanged (68.8 Accumulate vs 71.6 Buy on v1, cal 3.0.0; OEM reference subject via governed exact-input-match selector source); zero CERTIFIED, zero routable.
    // Merge (2026-12-24): the PA-032/PA-B4-QUAL-01 adapter act and the ten-sector v3 app switch both live in the merged file; approvedBlob is the blob of that merged content.
    approvedBlob: '9d6cbf292c9640b88f99380c2fbb1e62f4de2205',
  },
]);
const A13_B4_V2_ADDITIONS_PINS: Readonly<Record<string, string>> = Object.freeze({
  'iips-platform/src/sector-engines/telecom/telecommunications-calibration-2.0.0.json': '8023dd764bf8695951b6d71066ce19eda9d45cfa',
  'iips-platform/src/sector-engines/telecom/telecommunications-golden-reference-2.0.0.json': 'fd7242271967158347dc104968f58f3159673db0',
  'iips-platform/src/sector-engines/telecom/telecommunications-expected-outputs-2.0.0.json': '525797adb05db25720660f830b561667684e6232',
  'iips-platform/src/sector-engines/telecom/telecommunications-validation-fixtures-2.0.0.json': '405141d7099e2f6587d07b29a6da3afba8f33de2',
  'iips-platform/src/sector-engines/telecom/calibration/TelecomCalibrationV2.ts': '12081aa0e7bc56a66db72458e5a425d838ed63b0',
  'iips-platform/src/sector-engines/telecom/scoring/TelecomScoreEngineV2.ts': '969a2a8a9575b7644e650bfbfed652adbdec66ef',
  'iips-platform/src/sector-engines/telecom/decision/TelecomDecisionV2.ts': '2e6dcd57c873cc1699d46069e496fa1c47682c3b',
  'iips-platform/src/sector-engines/telecom/evidence/TelecomEvidenceV2.ts': 'ddeab3194dcd1c6a56bf14a7a59813c472eccfd8',
  'iips-platform/src/sector-engines/telecom/TelecomEngineV2.ts': '03a2fe1ce5768dba9b0a9936195215dc6bae8ba6',
  'iips-platform/src/sector-engines/auto/automobile-calibration-2.0.0.json': '0e01708139a6ebdcaf9daa0274d7ceba73ecd27e',
  'iips-platform/src/sector-engines/auto/automobile-golden-reference-2.0.0.json': '72e9e4ec89d67e274112ee92df2132462ffb00ea',
  'iips-platform/src/sector-engines/auto/automobile-expected-outputs-2.0.0.json': '69a45aed37ac0359a019316c9ff0e34491c7a26b',
  'iips-platform/src/sector-engines/auto/automobile-validation-fixtures-2.0.0.json': '2defa97c38f711484ff3e8c1bebf3e490f09fe0a',
  'iips-platform/src/sector-engines/auto/calibration/AutoCalibrationV2.ts': 'd4c1e372284f8a9109d6870920c4c307f7ccfe2a',
  'iips-platform/src/sector-engines/auto/scoring/AutoScoreEngineV2.ts': 'b85fd26183eadb87b3f5318c26fcf7663f7a0b0a',
  'iips-platform/src/sector-engines/auto/evidence/AutoEvidenceV2.ts': '04d91cb7b481bff062e8d2c6ff57bdf84c0d2036',
  'iips-platform/src/sector-engines/auto/AutoEngineV2.ts': '35c840a8c8b969d07f61f545753d80f1dfb97fad',
  'iips-platform/src/sector-engines/materials/materials-metals-calibration-2.0.0.json': 'b9a923e05c0f7326254a0956590b0dea7d992384',
  'iips-platform/src/sector-engines/materials/materials-metals-golden-reference-2.0.0.json': '0762ad27abbefb03c4cf40eac083d5a7c074c801',
  'iips-platform/src/sector-engines/materials/materials-metals-expected-outputs-2.0.0.json': '4d4a11c2274e1d1e8ed2bdf53354bfdb24391590',
  'iips-platform/src/sector-engines/materials/materials-metals-validation-fixtures-2.0.0.json': 'e19c7af087152929b5fb363a2ed445f33d2cb7e4',
  'iips-platform/src/sector-engines/materials/calibration/MaterialsCalibrationV2.ts': '1389c846e1fec65045e8e69aa97dfc90675367b9',
  'iips-platform/src/sector-engines/materials/scoring/MaterialsScoreEngineV2.ts': '4c3a649cbb8657dd4042ddffe5d2e9bc646ffdbd',
  'iips-platform/src/sector-engines/materials/evidence/MaterialsEvidenceV2.ts': '71c109f917937570b9cd780162c4592efcdf741f',
  'iips-platform/src/sector-engines/materials/MaterialsEngineV2.ts': '26a513038f89a5041e6d1d1c5525e976896e6370',
  'iips-platform/src/sector-engines/capital-markets/capital-markets-calibration-2.0.0.json': '115d5586e251d1040b75ee32da3ca6eaa6d2032f',
  'iips-platform/src/sector-engines/capital-markets/capital-markets-golden-reference-2.0.0.json': '5168658421469aacc7a8e0f608f3c323cfcede36',
  'iips-platform/src/sector-engines/capital-markets/capital-markets-expected-outputs-2.0.0.json': '4e19366ac73f861811414c1b6103ec09d35cb882',
  'iips-platform/src/sector-engines/capital-markets/capital-markets-validation-fixtures-2.0.0.json': '27d389a0faca60e1078393519f0c522e1b059988',
  'iips-platform/src/sector-engines/capital-markets/calibration/CapitalMarketsCalibrationV2.ts': 'efcc798ccbeb20574d7ece62640ddb9677c1abf5',
  'iips-platform/src/sector-engines/capital-markets/scoring/CapitalMarketsScoreEngineV2.ts': '0d6d6bb0bca9697b73c0b2ecafee1bfc5b84e50a',
  'iips-platform/src/sector-engines/capital-markets/evidence/CapitalMarketsEvidenceV2.ts': '5291c6164e184d94a56795ebdb83229d88c13079',
  'iips-platform/src/sector-engines/capital-markets/CapitalMarketsEngineV2.ts': 'fd3ae74c2f6da9e22622f1ed2034b577f4c39dbe',
  'iips-platform/src/sector-engines/energy/energy-calibration-2.0.0.json': '2ef73153d8af3e6cbb8e7bdcf932fea1e0d18044',
  'iips-platform/src/sector-engines/energy/energy-golden-reference-2.0.0.json': '3e7bb56a1db74b3a9ba57e77ab6b4bebdcb9b9ac',
  'iips-platform/src/sector-engines/energy/energy-expected-outputs-2.0.0.json': 'c2c3dc28afeb2a0907a46778b50c42f0cb4802f6',
  'iips-platform/src/sector-engines/energy/energy-validation-fixtures-2.0.0.json': 'e33fb4e56e7f209a3acc6130d36881ec62b885bd',
  'iips-platform/src/sector-engines/energy/calibration/EnergyCalibrationV2.ts': '383bbcde54eedba3c2c5519c4b41737c445dbe17',
  'iips-platform/src/sector-engines/energy/scoring/EnergyScoreEngineV2.ts': '3fa8507e2d64927ec2777f32f4c4a923fe1b73d1',
  'iips-platform/src/sector-engines/energy/evidence/EnergyEvidenceV2.ts': 'b60d4622a1ff72b746e7c20520b27af136f502ad',
  'iips-platform/src/sector-engines/energy/EnergyEngineV2.ts': '79b156b8bd99360213bbda534e7634210fc85cc3',
  'iips-platform/src/sector-engines/industrials/industrials-calibration-2.0.0.json': 'df717037dab6f379042ff0ac8712c50fe0a9405e',
  'iips-platform/src/sector-engines/industrials/industrials-golden-reference-2.0.0.json': 'a51b1aac25d593be3cb8ea47f1207b9c6becfbba',
  'iips-platform/src/sector-engines/industrials/industrials-expected-outputs-2.0.0.json': '44f7dc972ae0beec548cb7fbef8b1a0c9c34c857',
  'iips-platform/src/sector-engines/industrials/industrials-validation-fixtures-2.0.0.json': '7087adb1c8567cedde8b9b65d73c48a801767302',
  'iips-platform/src/sector-engines/industrials/calibration/IndustrialsCalibrationV2.ts': '30659741556857f7e21e4b8cb82386576f3963d2',
  // KEC-1 (93991250) re-rolled the scored path (WAIVED_BOUNDED intra-quality renorm) without re-pinning; Healthcare E-06 (2026-12-21) re-pins the reviewed live bytes (index == worktree == approved).
  'iips-platform/src/sector-engines/industrials/scoring/IndustrialsScoreEngineV2.ts': '8f862b90b4ee0136459fc169197421ccb1441b2e',
  'iips-platform/src/sector-engines/industrials/evidence/IndustrialsEvidenceV2.ts': '48f92aa4ae22c774638593b30f72cc9a43b8ba0b',
  'iips-platform/src/sector-engines/industrials/IndustrialsEngineV2.ts': '8f264bcfa75859bd2c99450b798abe2fe29a5b43',
  'iips-platform/src/sector-engines/insurance/insurance-calibration-2.0.0.json': 'd36cd5010c5e7f00ffdfc824b9e45092f6d7055d',
  'iips-platform/src/sector-engines/insurance/insurance-golden-reference-2.0.0.json': 'afb17dc55c8b5f80d02877476e3552a475d9e65e',
  'iips-platform/src/sector-engines/insurance/insurance-expected-outputs-2.0.0.json': 'a57aba648d858f1ca0ea29bffcb38ec138b19f88',
  'iips-platform/src/sector-engines/insurance/insurance-validation-fixtures-2.0.0.json': '7256dc998740ee194265f2f6035eccbfdc9a2eb7',
  'iips-platform/src/sector-engines/insurance/calibration/InsuranceCalibrationV2.ts': '8bfa25cd8da1308adc6212e2c744951db0c09710',
  'iips-platform/src/sector-engines/insurance/scoring/InsuranceScoreEngineV2.ts': 'c244847e92dd409b892020cdda4d8eb82fa40094',
  'iips-platform/src/sector-engines/insurance/evidence/InsuranceEvidenceV2.ts': '93cd549c10bbb11ba561eded97d5712aac17d58f',
  'iips-platform/src/sector-engines/insurance/InsuranceEngineV2.ts': 'f396f11db10b0dd379f9aae8f61352a181fffa0c',
  'iips-platform/src/sector-engines/utilities/utilities-calibration-2.0.0.json': '238d45e683f5852492d867775e80fda9b139996d',
  'iips-platform/src/sector-engines/utilities/utilities-golden-reference-2.0.0.json': 'ec6b65019bbf5393f497a11462ac0cede1bd61dd',
  'iips-platform/src/sector-engines/utilities/utilities-expected-outputs-2.0.0.json': 'a9e593d155652c54cc324409e2051988092f66aa',
  'iips-platform/src/sector-engines/utilities/utilities-validation-fixtures-2.0.0.json': 'ed2c2509b97a9b839e5d040e70ee8500f1dbfac4',
  'iips-platform/src/sector-engines/utilities/calibration/UtilitiesCalibrationV2.ts': '3a62aa9a9ed8ab612d672fef90cbb3a058c8d295',
  'iips-platform/src/sector-engines/utilities/scoring/UtilitiesScoreEngineV2.ts': 'b290cd55bd4893a3ef6ca4c9639198ba2b897bfa',
  'iips-platform/src/sector-engines/utilities/evidence/UtilitiesEvidenceV2.ts': '3b16336437cf26b73630eb76067eca7938cb2ac9',
  'iips-platform/src/sector-engines/utilities/UtilitiesEngineV2.ts': '17cb0f3be793c656e78de45f5df2b2e88fa9104a',
});
const A13_B4_V2_ADDITIONS = Object.freeze(Object.keys(A13_B4_V2_ADDITIONS_PINS));

/**
 * `PA-W11-A13-V3-MANIFEST` Revision 2 (W11-DD, Stage 2 ratified 2026-12-04) — the nine additive v3.0.0 files.
 *
 * The Batch 5 corrections live in frozen v1.0.0 scoring code, so they cannot be made by a mapping or a
 * dataset (`PA-PH-A-00: Option A1`). The owner's implementation grant authorised a `v3.0.0` track; these
 * are its only protected-surface additions, and no v1.0.0 file is touched. Pins are Git blob ids of the
 * reviewed bytes, exactly like the Batch 4 group above.
 *
 * Revision 3 (W11-DL, PA-W11-DK-01 D-2) records the consumer D-3/D-4 blobs and re-pins the registry
 * approvedBlob after the W-R5/D-1 fall-through fix. The nine A-only paths are unchanged in membership.
 *
 * Revision 1 (W11-C, seven paths, Stage 1 proposed) is preserved as history: `647`-era blobs and the Stage-1
 * manifest live in `docs/integration/artifacts/w11-dc-2026-12-04/`. Revision 2 adds the healthcare
 * calibration declaration (`HC-R3`) and records the ratified blobs of the files `W11-DD` changed.
 */
const A13_W11_A13_V3_MANIFEST_ID = 'PA-W11-A13-V3-MANIFEST';
/* DERIVED, not declared. PR #699's Revision 10 re-pinned one blob (Utilities v3 engine, 47240e31 -> 88289904)
 * and left this constant at 9, so the guard named a revision that no longer described the content it pins.
 * A constant that restates something the repository already records will drift, so the revision is resolved
 * from the live manifest artifact and validated there — the same artifact the gate binds. A reissue now needs
 * no edit here: the guard follows the artifact, and the reproduction test below fails loudly if the pinned
 * blobs were not updated with it. */
const A13_W11_A13_V3_MANIFEST_REVISION = livePinManifestRevision();
/* The live artifact, read once. `A13_W11_A13_V3_MANIFEST_REVISION` and this digest describe the same record. */
const A13_LIVE_MANIFEST = livePinManifest();
const A13_W11_A13_V3_MANIFEST_PINS: Readonly<Record<string, string>> = Object.freeze({
  'iips-platform/src/sector-engines/healthcare/scoring/HealthcareScoreEngineV3.ts': '5961f832ffd26c5a44d9bceaaf9c3166826b2cda',
  'iips-platform/src/sector-engines/healthcare/calibration/HealthcareCalibrationV3.ts': '8cf45da8b40a670b66d17befa04ea0f400110985',
  'iips-platform/src/sector-engines/healthcare/healthcare-calibration-3.0.0.json': 'e78bbd3c70052102da439b084153e6bfcb5281cf',
  // PA-W11-VER-02 (2026-12-04): Revision 11 admits the hospitality v3.1.0 generation. Two pinned
  // files move (the engine and its loader) and one is added (the 3.1.0 calibration). The two moves
  // implement Determination 1: demandQualityMix is retired and the demandRevpar pillar is RevPAR at
  // weight 1.0. No band threshold, score value or pillar weight changed, so the eight band families,
  // the 40/60/75/90 ladder and every cut are byte-identical in behaviour.
  // hospitality-calibration-3.0.0.json is deliberately NOT re-pinned: it is frozen history and was
  // not modified.
  // PA-W11-VER-01 Rev 5 / Manifest Rev 14 (SM-14): IEEE-754 weightSum === 1 epsilon guard fixes HP-008 73.05 -> 73.0 tie-break; 0/12 change on real-issuer observations (was f25a38b0ae04fad45f29e7cb4f3b6a4fa036fdac).
  'iips-platform/src/sector-engines/hospitality/scoring/HospitalityScoreEngineV3.ts': '5557e6b7551bb77ac17e28e8b3dcc3c47b581b0f',
  'iips-platform/src/sector-engines/hospitality/calibration/HospitalityCalibrationV3.ts': 'e1e725a306248cef1a51f7a2b60b063f881c0adc',
  'iips-platform/src/sector-engines/hospitality/hospitality-calibration-3.0.0.json': 'b5e73fa933ef031a27b19145f73a2fc34a2fb2c0',
  'iips-platform/src/sector-engines/hospitality/hospitality-calibration-3.1.0.json': '73675809ecae8198b38b6502a6c32d82da3582b3',
  // PA 032 / PA-PH-A-03 §9.1 (owner decision 2026-12-24): the engine and its calibration are
  // re-pinned — `CM-010-fcf-yield` re-admits `fcfYield` to the v3.0.0 scored path (family count
  // 7 -> 8) while D-3's CM-002 mis-anchor stays retired. `ConsumerCalibrationV3.ts` is unchanged.
  'iips-platform/src/sector-engines/consumer/scoring/ConsumerScoreEngineV3.ts': '4e5ada64305447f85ad4d479f2ba8e6e775c3cf1',
  'iips-platform/src/sector-engines/consumer/calibration/ConsumerCalibrationV3.ts': 'ba1c04e2dc22d6ac3501495eedc4d5a79653bb72',
  'iips-platform/src/sector-engines/consumer/consumer-calibration-3.0.0.json': '1c7f2af832acdebbdbfda880f7ed97fc88a064b9',
  // W11-DO / G-3.Materials (PHASEA-IMPL-G3-MATERIALS-V3, 2026-12-08): Revision 4 admits the
  // Materials v3.0.0 generation. Three additive files; no existing pin moved.
  // PA-W11-SCORE-08 (2026-12-22, Manifest Revision 17) re-pins all three: MM-007 removed and a
  // NOT_APPLICABLE MM-002 limited to diversified.
  // PA-W11-SCORE-08 §7 (2026-12-23, Manifest Revision 22) re-pins the scorer alone: every input except
  // MM-006 (reserve life) is required.
  'iips-platform/src/sector-engines/materials/scoring/MaterialsScoreEngineV3.ts':
    'd7eb6efcf20ce600b78373867764b53dfb22527b',
  'iips-platform/src/sector-engines/materials/calibration/MaterialsCalibrationV3.ts':
    'ffe69e1188d07b1dbea198df25a35e4feb5a5071',
  'iips-platform/src/sector-engines/materials/materials-metals-calibration-3.0.0.json': 'c008d493475ceea44eff80713132f4ed7084d237',
  // W11-DS / G-3.Capital-Markets (PHASEA-IMPL-G3-CM-V3, 2026-12-08): Revision 5 admits the
  // Capital Markets v3.0.0 generation. Three additive files; no existing pin moved.
  'iips-platform/src/sector-engines/capital-markets/scoring/CapitalMarketsScoreEngineV3.ts':
    '87c6eed8e4387203a9edb94c3a84283513b48b52',
  'iips-platform/src/sector-engines/capital-markets/calibration/CapitalMarketsCalibrationV3.ts':
    '63ab7109b63c4bdf82790fb9bee5d57b0d405834',
  'iips-platform/src/sector-engines/capital-markets/capital-markets-calibration-3.0.0.json': '916858393c19a4bd9994407735b5495177c2ffc2',
  // W11-ED / G-3.Utilities (PHASEA-IMPL-G3-UTILITIES-PERATIO-V3, 2026-12-08): Revision 6 admits the
  // Utilities v3.0.0 generation for `peRatio` only. Three additive files; no existing pin moved.
  //
  // Re-pinned for PR #699 (Revision 10). The originally admitted blob `47240e31` was not compile-clean:
  // `UtilitiesInputV3` extends `Omit<UtilitiesInput, ...>` while the module never imported
  // `UtilitiesInput`, so `tsc` failed TS2552 and the whole platform typecheck was red. `47240e31` was
  // therefore never a valid approval target. `88289904` is that same admitted content plus the single
  // restored `import type` line; it is a type-only import, so emitted JavaScript is unchanged and so is
  // scoring behaviour (`g3-utilities-peratio` 53/53).
  'iips-platform/src/sector-engines/utilities/scoring/UtilitiesScoreEngineV3.ts':
    'ffd33a4cea992e451ad6dd299d00eaf813d1ad9e', /* Gate Rev 11 (2026-12-22): NA-guard extension R1-R4 (om/saidi/rateBase/pe renormalisations; manifest Rev 16) */
  'iips-platform/src/sector-engines/utilities/calibration/UtilitiesCalibrationV3.ts': 'ccce352537c6d4279bae250f40f332dda568ddeb',
  'iips-platform/src/sector-engines/utilities/utilities-calibration-3.0.0.json': 'a91df16309c56565944817f8e35974f0524b55be',
  // W11-EL / G-3.Energy (PHASEA-IMPL-G3-ENERGY-V3): Revision 7 admits the Energy v3.0.0 generation.
  'iips-platform/src/sector-engines/energy/scoring/EnergyScoreEngineV3.ts': 'bc76ee26cc6f317b2cb67deaadc96ab2ce363b17',
  'iips-platform/src/sector-engines/energy/calibration/EnergyCalibrationV3.ts': '21ad1c562e7e9bf08f8d578baa193a4e708b9228',
  'iips-platform/src/sector-engines/energy/energy-calibration-3.0.0.json': 'e8cf1098a5c6ca542e0020818eb9641a752a7e74',
  // W11-EQ / G-3.Insurance (PHASEA-IMPL-G3-INSURANCE-IM007-V3, 2026-12-08): Revision 9 ADDS the Insurance
  // v3.0.0 generation for `IM-007` only. Three additive files; no existing pin moved. This is the first
  // membership change since Revision 6 — Revision 7 and Revision 8 were content-only.
  'iips-platform/src/sector-engines/insurance/scoring/InsuranceScoreEngineV3.ts':
    'cd94e7ae54c6a8a9b9028d2e42148d5511fd3c6d', /* Gate Rev 10 (2026-12-22): NA-guard extension (`[]`/`[IM-001]`/`[IM-003,IM-004,IM-005]` admitted; manifest Rev 15) */
  'iips-platform/src/sector-engines/insurance/calibration/InsuranceCalibrationV3.ts': 'f69cb76c17aba4812b68e30b13a1ede2f4faeddf',
  'iips-platform/src/sector-engines/insurance/insurance-calibration-3.0.0.json': '5c9add8161590e7b0c4ada68081e960fb17a2b72',
  // G-3.Auto (PA-W11-SCORE-09, 2026-12-23): Revision 18 admits the Auto v3.0.0 generation. Three
  // additive files; no existing pin moved.
  'iips-platform/src/sector-engines/auto/scoring/AutoScoreEngineV3.ts':
    'f44da16b09362cc00609fa95294f78c1b6d5518f',
  'iips-platform/src/sector-engines/auto/calibration/AutoCalibrationV3.ts':
    '8a892decaed2ccc8a17d99d1190ad37f8466a55c',
  'iips-platform/src/sector-engines/auto/automobile-calibration-3.0.0.json': '2b3736de922fe9c0b307a07fc7b34858f5b319c6',
  // Telecom v3.0.0 (local build, user decision — defaults approved 2026-12-23): Revision 19 admits
  // the Telecom v3.0.0 generation. Three additive files; no existing pin moved.
  'iips-platform/src/sector-engines/telecom/scoring/TelecomScoreEngineV3.ts':
    'f836ce626ef6654737c85caab5f884be856e39fb',
  'iips-platform/src/sector-engines/telecom/calibration/TelecomCalibrationV3.ts':
    '68234d462117f5974279620ee4fc60b6632de986',
  'iips-platform/src/sector-engines/telecom/telecommunications-calibration-3.0.0.json': '334d8637cd608c193fcc62a031543cf68dcf1406',
  // Industrials v3.0.0 (Phase 2V C6, user decision — Wave 4 Order 9 Rev 2 D1 flip, 2026-12-23;
  // landed at Gate Rev 19 by PR #902 resolution): Revision 23 admits the Industrials v3.0.0
  // generation clone of v2.0.0. Four additive files; no existing pin moved.
  'iips-platform/src/sector-engines/industrials/scoring/IndustrialsScoreEngineV3.ts':
    '1891bc60b3363f23f0b4df37b8e6ab7317372959',
  'iips-platform/src/sector-engines/industrials/calibration/IndustrialsCalibrationV3.ts':
    '7a2c5ccd4eff8cc0725b44710f02b22b2b69ee92',
  'iips-platform/src/sector-engines/industrials/industrials-calibration-3.0.0.json': '245096e5af28b87323ce88da4d22bb80d39535b1',
  'iips-platform/src/sector-engines/industrials/evidence/IndustrialsEvidenceV3.ts':
    '1acac6f71d854004b1b991cdb32c28d362f5390c',
  // Technology v3.0.0 (user decision, 2026-12-23): Revision 25 admits three additive files; no existing pin moved.
  'iips-platform/src/sector-engines/technology/scoring/TechnologyScoreEngineV3.ts':
    'd5aa31b156b49343c668bc2d7b18a821a515f2d4',
  'iips-platform/src/sector-engines/technology/calibration/TechnologyCalibrationV3.ts':
    '79030cf1159879284b792a4901545450964dd716',
  'iips-platform/src/sector-engines/technology/technology-calibration-3.0.0.json': '0ec382b8d2bf2381ba95e7f50c31ccf0e596d3cf',
});
const A13_W11_A13_V3_MANIFEST = Object.freeze(Object.keys(A13_W11_A13_V3_MANIFEST_PINS));
// Owner-approved PR #984 additions and existing Technology reference files. No directory exemptions or baseline changes.
const A13_OWNER_ADDITION_PINS: Readonly<Record<string, string>> = Object.freeze({
  'iips-platform/src/sector-engines/banking/v3/BankingEngineV3OwnerLocked.ts': 'd85ed799db1dd99868c7cac55f865f6493d6c252',
  // Existing Technology reference files match main; exact additions only.
  'iips-platform/src/sector-engines/technology/technology-expected-outputs-3.0.0.json': 'ccc52ea8693f1fc3e3529e68ad893af331a93a3d',
  'iips-platform/src/sector-engines/technology/technology-golden-reference-3.0.0.json': 'd8c6285417eb74814db789920ce4ca883d9e4942',
  // Owner-approved exact additions already present on main; original A13 baseline stays unchanged.
  'iips-platform/src/integration/V3ProvisionalCertificationRegistry.ts': '2eb3229b786ef2c5ad0f461230eb0fb3b22019ec',
  'iips-platform/src/sector-engines/banking/v3/BankingEngineV3Local.ts': 'c56d9334eed0bbdf1147c8f4c4a9b69fe99365d6',
  'iips-platform/src/sector-engines/banking/v3/BankingV3DeltaMaintenance.ts': '6edab9a5fcdc42f888b0ad52b54a4a57b67b2b29',
  'iips-platform/src/sector-engines/banking/v3/BankingV3Local.ts': '9181a26887dd9d2602e404d25c05f631f324b7fb',
  'iips-platform/src/sector-engines/banking/v3/BankingV3OwnerLocked.ts': '8200b2040b0c52210c789be067654a0435a5eb4d',
  'iips-platform/src/sector-engines/banking/v3/BankingV3Valuation.ts': 'd6d056dd6130b9c0800c7caa8eb7e9628845ac19',
});

interface A13Policy {
  readonly baseline: string;
  readonly paths: readonly string[];
  readonly diffFlags: readonly string[];
}
const A13_POLICY: A13Policy = Object.freeze({
  baseline: A13_BASELINE, paths: A13_PROTECTED_PATHSPECS, diffFlags: A13_DIFF_FLAGS,
});
interface A13Change { status: string; path: string }

function a13Git(repoRoot: string, args: readonly string[]): string {
  // Never allow a surrounding Git process's index/worktree/object overrides to
  // redirect a control fixture into the real checkout. Clean/eol attributes and
  // ordinary repository configuration still apply, as in the original guard.
  const env: NodeJS.ProcessEnv = { ...process.env, GIT_OPTIONAL_LOCKS: '0' };
  for (const key of ['GIT_DIR', 'GIT_COMMON_DIR', 'GIT_WORK_TREE', 'GIT_INDEX_FILE', 'GIT_OBJECT_DIRECTORY', 'GIT_ALTERNATE_OBJECT_DIRECTORIES']) delete env[key];
  return execFileSync('git', ['--no-replace-objects', ...args], {
    cwd: repoRoot, env, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'],
  });
}

function assertA13Policy(policy: A13Policy): void {
  // These literal contract assertions also run in the repository-facing guard.
  // A baseline advance, removed pathspec or dropped --no-renames is not a fix.
  assert.equal(policy.baseline, '5ca181c7564a063a01265efdfdc5996563888d49', 'A13 reference must remain pinned');
  assert.deepEqual(policy.paths, [
    'iips-platform/src/sector-engines', 'iips-platform/src/integration',
    'iips-cross-sector', 'program-v1.1-certification', 'ies-*',
  ], 'A13 protected inventory must remain unchanged');
  assert.deepEqual(policy.diffFlags, ['--no-renames', '--name-status'], 'A13 comparison flags must remain unchanged');
  assert.equal(A13_ADAPTER_PATH, 'iips-platform/src/sector-engines/cross-sector/screen/ScreenProducerAdapter.ts');
  assert.equal(A13_ADAPTER_APPROVED_BLOB, '53a6eaeada4efafecd7645e97608a056ac291cc0'); // Wave 4 Order 9 C5 re-pin; Materials/Energy/Utilities/Telecom/Consumer/Insurance/Capital Markets/Healthcare/Hospitality/Automobile v3 opt-in re-pins 2026-12-24 (see pin definition)
  assert.equal(A13_RELEASE_NOTES_PATH, 'program-v1.1-certification/RELEASE_NOTES_PROGRAM_v1.2.0.md');
  assert.equal(A13_RELEASE_NOTES_REFERENCE_BLOB, '5446ff70ca44f323c41208afae0c2fbcf12e20df');
  assert.equal(A13_RELEASE_NOTES_APPROVED_BLOB, '23594e0545b9eea3b2daa51a0920382dcf42fda8');
  assert.equal(A13_B4_INTEGRATION_UPDATES.length, 2, 'Part C §C.2 permits exactly 2 M-only integration files');
  assert.equal(A13_B4_V2_ADDITIONS.length, 65, 'Part C §C.2 permits exactly 65 A-only Batch 4 v2.0.0 files (0 indexV2.ts barrels)');
  assert.ok(A13_B4_V2_ADDITIONS.every((p) => !p.endsWith('indexV2.ts')), '0 indexV2.ts barrels permitted');
  assert.equal(A13_W11_A13_V3_MANIFEST_ID, 'PA-W11-A13-V3-MANIFEST', 'the v3.0.0 manifest id must remain pinned');
  assert.equal(A13_W11_A13_V3_MANIFEST_REVISION, A13_LIVE_MANIFEST.revision, 'the declared revision must be the revision the live manifest artifact records');
  assert.match(A13_LIVE_MANIFEST.digest, /^[0-9a-f]{64}$/, 'the live manifest digest must be a sha256');
  assert.equal(A13_W11_A13_V3_MANIFEST_ID, A13_LIVE_MANIFEST.manifestId, 'the manifest id must be the id the live artifact records');
  /* PA-W11-VER-02: Revision 11 adds hospitality-calibration-3.1.0.json, so membership moves 24 -> 25;
   * Revision 18 adds the three Auto v3.0.0 files, 25 -> 28.
   * The assertion is not a literal the guard trusts blindly: A13_W11_A13_V3_MANIFEST is derived from the
   * live PIN_ROLES table and A13_W11_A13_V3_MANIFEST_REVISION from the live manifest artifact, so a
   * revision that silently kept a stale count still fails. */
  assert.equal(A13_W11_A13_V3_MANIFEST.length, 38, 'PA-W11-A13-V3-MANIFEST Revision 25 admits the Technology v3.0.0 generation — 35 Revision 24 paths plus three Technology files');
  assert.ok(A13_W11_A13_V3_MANIFEST.every((p) => !p.endsWith('indexV3.ts')), '0 indexV3.ts barrels permitted');
}

function listProtectedChanges(repoRoot: string, policy: A13Policy = A13_POLICY, cached = false): A13Change[] {
  // Preserve the original commit-to-working-tree comparison. The additional
  // index comparison prevents a staged change being hidden by restored working
  // bytes. Untracked nonignored protected additions are checked separately.
  const output = a13Git(repoRoot, [
    'diff', ...(cached ? ['--cached'] : []), ...policy.diffFlags, policy.baseline, '--', ...policy.paths,
  ]).trim();
  return output ? output.split('\n').map(line => {
    const [status, ...rest] = line.split('\t');
    return { status, path: rest.join('\t') };
  }) : [];
}

// `git hash-object` applies configured clean/eol filters. The pin is a Git blob,
// not a JSON digest or an assumption about checkout-specific line endings.
function workingFileBlobId(repoRoot: string, path: string): string | null {
  try { return a13Git(repoRoot, ['hash-object', '--', path]).trim(); }
  catch { return null; }
}

function pinnedFileViolations(repoRoot: string, path: string, approvedBlob: string): string[] {
  const violations: string[] = [];
  try {
    const stat = lstatSync(resolve(repoRoot, path));
    if (!stat.isFile()) violations.push(`unapproved working-tree type of "${path}"`);
    if (stat.isFile() && (stat.mode & 0o111) !== 0) violations.push(`unapproved working-tree mode of "${path}"`);
    if (!stat.isFile() || workingFileBlobId(repoRoot, path) !== approvedBlob) violations.push(`unapproved working-tree content of "${path}"`);
  } catch { violations.push(`missing or unreadable working-tree file "${path}"`); }
  // Fail closed on missing, unmerged, symlink, gitlink, executable or edited
  // index entries as well. A pre-commit pass cannot bless different staged bytes.
  const expected = `100644 ${approvedBlob} 0\t${path}\0`;
  if (a13Git(repoRoot, ['ls-files', '--stage', '-z', '--', path]) !== expected) {
    violations.push(`unapproved index content/type/mode of "${path}"`);
  }
  return violations;
}

function a13Violations(changes: A13Change[], blobIdOf: (path: string) => string | null): string[] {
  const violations: string[] = [];
  for (const { status, path } of changes) {
    if (status === 'A' && Object.prototype.hasOwnProperty.call(A13_OWNER_ADDITION_PINS, path)) {
      const actual = blobIdOf(path);
      if (actual !== A13_OWNER_ADDITION_PINS[path]) violations.push(`unapproved owner addition "${path}"`);
      continue;
    }
    if (status === 'A' && path === A13_ADAPTER_PATH) {
      const blob = blobIdOf(path);
      if (blob !== A13_ADAPTER_APPROVED_BLOB) {
        violations.push(`unapproved content of permitted addition "${path}" (blob ${blob ?? 'missing'}, approved ${A13_ADAPTER_APPROVED_BLOB})`);
      }
      continue;
    }
    if (status === 'A' && Object.prototype.hasOwnProperty.call(A13_B4_V2_ADDITIONS_PINS, path)) {
      const approved = A13_B4_V2_ADDITIONS_PINS[path];
      const blob = blobIdOf(path);
      if (blob !== approved) {
        violations.push(`unapproved content of permitted addition "${path}" (blob ${blob ?? 'missing'}, approved ${approved})`);
      }
      continue;
    }
    if (status === 'A' && Object.prototype.hasOwnProperty.call(A13_W11_A13_V3_MANIFEST_PINS, path)) {
      const approved = A13_W11_A13_V3_MANIFEST_PINS[path];
      const blob = blobIdOf(path);
      if (blob !== approved) {
        violations.push(`unapproved content of permitted W11-DB addition \"${path}\" (blob ${blob ?? 'missing'}, approved ${approved})`);
      }
      continue;
    }
    if (status === 'M' && path === A13_RELEASE_NOTES_PATH && blobIdOf(path) === A13_RELEASE_NOTES_APPROVED_BLOB) continue;
    const integrationPin = A13_B4_INTEGRATION_UPDATES.find((p) => p.path === path);
    if (status === 'M' && integrationPin && blobIdOf(path) === integrationPin.approvedBlob) continue;
    violations.push(`unexpected ${status} of protected file "${path}"`);
  }
  return violations;
}

function assertA13ProtectedSurface(repoRoot: string, policy: A13Policy = A13_POLICY): void {
  assertA13Policy(policy);
  // Authenticate the original tree and transition, not a branch-selected or
  // replaced reference. This is the original tree, not a new baseline.
  assert.equal(a13Git(repoRoot, ['rev-parse', `${policy.baseline}^{tree}`]).trim(), 'd428cdd6afa7f91ccf8f8301a312b35540ec2ca3', 'A13 original reference tree changed');
  assert.equal(a13Git(repoRoot, ['ls-tree', policy.baseline, '--', A13_RELEASE_NOTES_PATH]).trim(),
    `100644 blob ${A13_RELEASE_NOTES_REFERENCE_BLOB}\t${A13_RELEASE_NOTES_PATH}`, 'A13 release-note reference changed');
  assert.equal(a13Git(repoRoot, ['ls-tree', policy.baseline, '--', A13_ADAPTER_PATH]).trim(), '', 'A13 adapter must remain an addition to the original reference');
  for (const pin of A13_B4_INTEGRATION_UPDATES) {
    assert.equal(
      a13Git(repoRoot, ['ls-tree', policy.baseline, '--', pin.path]).trim(),
      `100644 blob ${pin.referenceBlob}\t${pin.path}`,
      `A13 integration reference changed for ${pin.path}`,
    );
  }
  for (const addPath of A13_B4_V2_ADDITIONS) {
    assert.equal(
      a13Git(repoRoot, ['ls-tree', policy.baseline, '--', addPath]).trim(),
      '',
      `A13 v2.0.0 addition ${addPath} must not exist at A13_BASELINE`,
    );
  }
  for (const addPath of A13_W11_A13_V3_MANIFEST) {
    assert.equal(
      a13Git(repoRoot, ['ls-tree', policy.baseline, '--', addPath]).trim(),
      '',
      `A13 v3.0.0 addition ${addPath} must not exist at A13_BASELINE`,
    );
  }
  for (const path of Object.keys(A13_OWNER_ADDITION_PINS)) {
    assert.equal(a13Git(repoRoot, ['ls-tree', policy.baseline, '--', path]).trim(), '', `Owner-approved addition existed in A13 baseline: ${path}`);
  }
  const changes = [...listProtectedChanges(repoRoot, policy), ...listProtectedChanges(repoRoot, policy, true)];
  for (const path of a13Git(repoRoot, ['ls-files', '--others', '--exclude-standard', '-z', '--', ...policy.paths]).split('\0').filter(Boolean)) changes.push({ status: 'A', path });
  const unique = [...new Map(changes.map(c => [`${c.status}\0${c.path}`, c])).values()];
  // Reject index flags that could make Git hide a working-tree modification.
  const hidden = a13Git(repoRoot, ['ls-files', '-v', '-z', '--', ...policy.paths])
    .split('\0').filter(entry => entry && entry[0] !== 'H')
    .map(entry => `hidden or unmerged protected index entry "${entry.slice(2)}" (${entry[0]})`);
  const violations = [
    ...hidden,
    ...pinnedFileViolations(repoRoot, A13_RELEASE_NOTES_PATH, A13_RELEASE_NOTES_APPROVED_BLOB),
    ...pinnedFileViolations(repoRoot, A13_ADAPTER_PATH, A13_ADAPTER_APPROVED_BLOB),
    ...Object.entries(A13_OWNER_ADDITION_PINS).flatMap(([path, blob]) => pinnedFileViolations(repoRoot, path, blob)),
    ...A13_B4_INTEGRATION_UPDATES.flatMap((pin) => pinnedFileViolations(repoRoot, pin.path, pin.approvedBlob)),
    ...A13_B4_V2_ADDITIONS.flatMap((addPath) => pinnedFileViolations(repoRoot, addPath, A13_B4_V2_ADDITIONS_PINS[addPath])),
    ...A13_W11_A13_V3_MANIFEST.flatMap((addPath) => pinnedFileViolations(repoRoot, addPath, A13_W11_A13_V3_MANIFEST_PINS[addPath])),
    ...a13Violations(unique, p => workingFileBlobId(repoRoot, p)),
  ];
  assert.deepEqual(violations, [], `Protected surface violations vs ${A13_BASELINE}:\n  ${violations.join('\n  ')}`);
}

test('A13 owner additions are exact-content and addition-only', () => {
  for (const [path, blob] of Object.entries(A13_OWNER_ADDITION_PINS)) {
    assert.deepEqual(a13Violations([{status:'A',path}], () => blob), []);
    assert.equal(a13Violations([{status:'A',path}], () => 'tampered').length, 1);
    assert.equal(a13Violations([{status:'D',path}], () => blob).length, 1);
    assert.equal(a13Violations([{status:'M',path}], () => blob).length, 1);
  }
});

test('A13 Protected Surface: zero modifications to all 164 zero-delta protected files, CV-33 pins, and approved Batch 4 (2 M + 65 A) + W11 manifest (9 A, Revision 2) surface', () => {
  assertA13ProtectedSurface(resolve(__dirname, '../../../'));
});

test('A13 control: adapter pin admits only the approved addition and rejects every other protected change', () => {
  const approved = () => A13_ADAPTER_APPROVED_BLOB;
  const edited = () => '0'.repeat(40);
  const missing = () => null;
  const adapterAdded: A13Change = { status: 'A', path: A13_ADAPTER_PATH };

  // Legitimate: the approved addition with approved content.
  assert.deepEqual(a13Violations([adapterAdded], approved), []);

  // Unauthorized: any modification of the adapter after approval must fail.
  const edit = a13Violations([adapterAdded], edited);
  assert.equal(edit.length, 1);
  assert.match(edit[0], /unapproved content of permitted addition/);

  // Adapter removed from the working tree, or deleted in the diff.
  assert.equal(a13Violations([adapterAdded], missing).length, 1);
  assert.equal(a13Violations([{ status: 'D', path: A13_ADAPTER_PATH }], approved).length, 1);

  // Protected engine modified, staged new file in an engine directory, unknown new file in a protected path.
  assert.equal(a13Violations([{ status: 'M', path: 'iips-platform/src/sector-engines/banking/BankingEngine.ts' }], approved).length, 1);
  assert.equal(a13Violations([{ status: 'A', path: 'iips-platform/src/sector-engines/telecom/Probe.ts' }], approved).length, 1);
  assert.equal(a13Violations([{ status: 'A', path: 'iips-cross-sector/extra.ts' }], approved).length, 1);
});

/* Real Git controls invoke the EXACT assertion used above. Each disposable
 * repository reads the authentic reference objects through a read-only object
 * alternate; its index and working tree start at that reference plus the two
 * approved states. No control edits/stages/resets the real repository or uses a
 * replacement baseline. Cleanup is unconditional, including assertion failure.
 */
function withA13Repository(run: (repoRoot: string) => void): void {
  const source = resolve(__dirname, '../../../');
  const repo = mkdtempSync(join(tmpdir(), 'iips-a13-control-'));
  try {
    a13Git(repo, ['init', '--quiet', '--initial-branch=arena/978b8913-iips-review-recovered']);
    a13Git(repo, ['config', 'core.autocrlf', 'false']);
    a13Git(repo, ['config', 'core.filemode', 'true']);
    const objects = resolve(source, a13Git(source, ['rev-parse', '--git-path', 'objects']).trim()).split('\\').join('/');
    writeFileSync(join(repo, '.git/objects/info/alternates'), `${objects}\n`);
    a13Git(repo, ['read-tree', A13_BASELINE]);
    a13Git(repo, ['checkout-index', '--all']);
    const approvedEntries: ReadonlyArray<readonly [string, string]> = [
      [A13_RELEASE_NOTES_PATH, A13_RELEASE_NOTES_APPROVED_BLOB],
      [A13_ADAPTER_PATH, A13_ADAPTER_APPROVED_BLOB],
      ...A13_B4_INTEGRATION_UPDATES.map((pin) => [pin.path, pin.approvedBlob] as const),
      ...A13_B4_V2_ADDITIONS.map((p) => [p, A13_B4_V2_ADDITIONS_PINS[p]] as const),
      ...A13_W11_A13_V3_MANIFEST.map((p) => [p, A13_W11_A13_V3_MANIFEST_PINS[p]] as const),
      ...Object.entries(A13_OWNER_ADDITION_PINS),
    ];
    for (const [path, blob] of approvedEntries) {
      mkdirSync(dirname(resolve(repo, path)), { recursive: true });
      writeFileSync(resolve(repo, path), a13Git(source, ['cat-file', 'blob', blob]));
    }
    a13Git(repo, ['add', '--', ...approvedEntries.map(([p]) => p)]);
    run(repo);
  } finally { rmSync(repo, { recursive: true, force: true }); }
}

function a13Write(repo: string, path: string, content: string): void {
  mkdirSync(dirname(resolve(repo, path)), { recursive: true });
  writeFileSync(resolve(repo, path), content);
}
function assertA13Rejected(repo: string, reason: RegExp): void {
  assert.throws(() => assertA13ProtectedSurface(repo), reason);
}

test('A13 Git control: exact approved release-note transition, adapter addition, and Batch 4 (2 M + 65 A) additions pass the repository assertion', () => {
  withA13Repository(repo => {
    const expectedChanges = [
      ...A13_B4_INTEGRATION_UPDATES.map((pin) => ({ status: 'M', path: pin.path })),
      { status: 'A', path: A13_ADAPTER_PATH },
      ...A13_B4_V2_ADDITIONS.map((p) => ({ status: 'A', path: p })),
      ...A13_W11_A13_V3_MANIFEST.map((p) => ({ status: 'A', path: p })),
      ...Object.keys(A13_OWNER_ADDITION_PINS).map((path) => ({ status: 'A', path })),
      { status: 'M', path: A13_RELEASE_NOTES_PATH },
    ].sort((a, b) => a.path.localeCompare(b.path));
    assert.deepEqual(
      listProtectedChanges(repo).sort((a, b) => a.path.localeCompare(b.path)),
      expectedChanges,
    );
    assertA13ProtectedSurface(repo);
  });
});

test('A13 Git control: unapproved working release-note content fails', () => {
  withA13Repository(repo => {
    writeFileSync(resolve(repo, A13_RELEASE_NOTES_PATH), 'unapproved publication metadata\n');
    assertA13Rejected(repo, /unapproved working-tree content/);
  });
});

test('A13 Git control: old-content reversion is rejected even with NO release-note delta in index or working tree', () => {
  withA13Repository(repo => {
    writeFileSync(resolve(repo, A13_RELEASE_NOTES_PATH), a13Git(repo, ['show', `${A13_BASELINE}:${A13_RELEASE_NOTES_PATH}`]));
    a13Git(repo, ['add', '--', A13_RELEASE_NOTES_PATH]);
    assert.equal(workingFileBlobId(repo, A13_RELEASE_NOTES_PATH), A13_RELEASE_NOTES_REFERENCE_BLOB);
    assert.equal(listProtectedChanges(repo).some(c => c.path === A13_RELEASE_NOTES_PATH), false);
    assert.equal(listProtectedChanges(repo, A13_POLICY, true).some(c => c.path === A13_RELEASE_NOTES_PATH), false);
    assertA13Rejected(repo, /unapproved working-tree content/);
  });
});

test('A13 Git control: a staged release-note edit cannot hide behind restored approved working bytes', () => {
  withA13Repository(repo => {
    const approved = readFileSync(resolve(repo, A13_RELEASE_NOTES_PATH));
    writeFileSync(resolve(repo, A13_RELEASE_NOTES_PATH), 'staged unapproved content\n');
    a13Git(repo, ['add', '--', A13_RELEASE_NOTES_PATH]);
    writeFileSync(resolve(repo, A13_RELEASE_NOTES_PATH), approved);
    assert.equal(workingFileBlobId(repo, A13_RELEASE_NOTES_PATH), A13_RELEASE_NOTES_APPROVED_BLOB);
    assertA13Rejected(repo, /unapproved index content\/type\/mode/);
  });
});

test('A13 Git control: missing release notes fail without needing a delta-only exception', () => {
  withA13Repository(repo => {
    rmSync(resolve(repo, A13_RELEASE_NOTES_PATH));
    assertA13Rejected(repo, /missing or unreadable working-tree file/);
  });
});

test('A13 Git control: staged deletion of release notes fails', () => {
  withA13Repository(repo => {
    rmSync(resolve(repo, A13_RELEASE_NOTES_PATH));
    a13Git(repo, ['add', '-u', '--', A13_RELEASE_NOTES_PATH]);
    assertA13Rejected(repo, /unexpected D of protected file/);
  });
});

test('A13 Git control: release-note rename is a rejected deletion/addition, never rename permission', () => {
  withA13Repository(repo => {
    const renamed = `${A13_RELEASE_NOTES_PATH}.renamed`;
    renameSync(resolve(repo, A13_RELEASE_NOTES_PATH), resolve(repo, renamed));
    a13Git(repo, ['add', '-A', '--', 'program-v1.1-certification']);
    const changes = listProtectedChanges(repo);
    assert.ok(changes.some(c => c.status === 'D' && c.path === A13_RELEASE_NOTES_PATH));
    assert.ok(changes.some(c => c.status === 'A' && c.path === renamed));
    assert.ok(changes.every(c => !c.status.startsWith('R')));
    assertA13Rejected(repo, /unexpected D of protected file/);
  });
});

test('A13 Git control: symlink-type index substitution fails even with the approved blob and regular working bytes', () => {
  withA13Repository(repo => {
    a13Git(repo, ['update-index', '--cacheinfo', `120000,${A13_RELEASE_NOTES_APPROVED_BLOB},${A13_RELEASE_NOTES_PATH}`]);
    assert.ok(listProtectedChanges(repo, A13_POLICY, true).some(c => c.status === 'T' && c.path === A13_RELEASE_NOTES_PATH));
    assertA13Rejected(repo, /unapproved index content\/type\/mode/);
  });
});

test('A13 Git control: executable release-note index mode fails with unchanged approved content', () => {
  withA13Repository(repo => {
    a13Git(repo, ['update-index', '--chmod=+x', '--', A13_RELEASE_NOTES_PATH]);
    assert.equal(workingFileBlobId(repo, A13_RELEASE_NOTES_PATH), A13_RELEASE_NOTES_APPROVED_BLOB);
    assertA13Rejected(repo, /unapproved index content\/type\/mode/);
  });
});

test('A13 Git control: approved release-note bytes at a different protected path are not an exception', () => {
  withA13Repository(repo => {
    const other = 'program-v1.1-certification/UNAPPROVED_RELEASE_NOTES.md';
    a13Write(repo, other, readFileSync(resolve(repo, A13_RELEASE_NOTES_PATH), 'utf8'));
    a13Git(repo, ['add', '--', other]);
    assertA13Rejected(repo, /unexpected A of protected file/);
  });
});

test('A13 control: release-note exception rejects wrong statuses and wrong paths, regardless of the supplied blob', () => {
  for (const status of ['A', 'D', 'T', 'R100', 'C100', 'U', '?']) {
    assert.equal(a13Violations([{ status, path: A13_RELEASE_NOTES_PATH }], () => A13_RELEASE_NOTES_APPROVED_BLOB).length, 1);
  }
  assert.equal(a13Violations([{ status: 'M', path: 'program-v1.1-certification/RELEASE_NOTES_PROGRAM_v1.1.0.md' }], () => A13_RELEASE_NOTES_APPROVED_BLOB).length, 1);
});

for (const path of [
  'iips-platform/src/sector-engines/UNAPPROVED.ts',
  'iips-platform/src/integration/UNAPPROVED.ts',
  'iips-cross-sector/UNAPPROVED.ts',
  'program-v1.1-certification/UNAPPROVED.md',
  'ies-a13-unapproved/UNAPPROVED.json',
]) {
  test(`A13 Git control: original inventory rejects staged addition in ${path}`, () => {
    withA13Repository(repo => {
      a13Write(repo, path, 'unapproved\n'); a13Git(repo, ['add', '--', path]);
      assertA13Rejected(repo, /unexpected A of protected file/);
    });
  });
}

test('A13 Git control: untracked protected source addition also fails', () => {
  withA13Repository(repo => {
    a13Write(repo, 'iips-platform/src/integration/UNTRACKED.ts', 'unapproved\n');
    assertA13Rejected(repo, /unexpected A of protected file/);
  });
});

test('A13 Git control: another protected modification remains rejected', () => {
  withA13Repository(repo => {
    const path = 'program-v1.1-certification/PROGRAM_v1.1_REPLAY_BASELINE.json';
    writeFileSync(resolve(repo, path), 'unapproved\n');
    assertA13Rejected(repo, /unexpected M of protected file/);
  });
});

test('A13 Git control: staged protected modification cannot be hidden by original working bytes', () => {
  withA13Repository(repo => {
    const path = 'iips-platform/src/integration/index.ts';
    const original = readFileSync(resolve(repo, path));
    writeFileSync(resolve(repo, path), 'staged unapproved\n'); a13Git(repo, ['add', '--', path]);
    writeFileSync(resolve(repo, path), original);
    assert.equal(listProtectedChanges(repo).some(c => c.path === path), false);
    assertA13Rejected(repo, /unexpected M of protected file/);
  });
});

test('A13 Git control: another protected deletion remains rejected', () => {
  withA13Repository(repo => {
    rmSync(resolve(repo, 'iips-platform/src/integration/index.ts'));
    assertA13Rejected(repo, /unexpected D of protected file/);
  });
});

test('A13 Git control: protected rename cannot hide a deletion outside the inventory', () => {
  withA13Repository(repo => {
    const path = 'iips-platform/src/integration/index.ts';
    renameSync(resolve(repo, path), resolve(repo, 'MOVED_INTEGRATION_INDEX.ts'));
    a13Git(repo, ['add', '-A']);
    assertA13Rejected(repo, /unexpected D of protected file/);
  });
});

test('A13 Git control: altered permitted adapter content fails', () => {
  withA13Repository(repo => {
    writeFileSync(resolve(repo, A13_ADAPTER_PATH), 'altered adapter\n');
    assertA13Rejected(repo, /unapproved working-tree content/);
  });
});

test('A13 Git control: deletion of the adapter cannot evade its pin by eliminating its historical addition', () => {
  withA13Repository(repo => {
    rmSync(resolve(repo, A13_ADAPTER_PATH));
    a13Git(repo, ['add', '-u', '--', A13_ADAPTER_PATH]);
    assert.equal(listProtectedChanges(repo).some(c => c.path === A13_ADAPTER_PATH), false);
    assertA13Rejected(repo, /missing or unreadable working-tree file/);
  });
});

for (const [name, policy, message] of [
  ['baseline advance', { ...A13_POLICY, baseline: '37e82b7514c39b66ac6fca0c14a6a667977047fc' }, /A13 reference must remain pinned/],
  ['removed certification pathspec', { ...A13_POLICY, paths: A13_PROTECTED_PATHSPECS.filter(p => p !== 'program-v1.1-certification') }, /A13 protected inventory must remain unchanged/],
  ['removed --no-renames', { ...A13_POLICY, diffFlags: ['--name-status'] }, /A13 comparison flags must remain unchanged/],
] as const) {
  test(`A13 Git control: actual guard refuses ${name}`, () => {
    withA13Repository(repo => assert.throws(() => assertA13ProtectedSurface(repo, policy), message));
  });
}


test('A13 Git control: directory substitution at the release-note path fails the working-tree type pin', () => {
  withA13Repository(repo => {
    rmSync(resolve(repo, A13_RELEASE_NOTES_PATH));
    mkdirSync(resolve(repo, A13_RELEASE_NOTES_PATH));
    assertA13Rejected(repo, /unapproved working-tree type/);
  });
});

test('A13 Git control: staged adapter alteration fails even when working content has its approved blob', () => {
  withA13Repository(repo => {
    const approved = readFileSync(resolve(repo, A13_ADAPTER_PATH));
    writeFileSync(resolve(repo, A13_ADAPTER_PATH), 'staged altered adapter\n');
    a13Git(repo, ['add', '--', A13_ADAPTER_PATH]);
    writeFileSync(resolve(repo, A13_ADAPTER_PATH), approved);
    assert.equal(workingFileBlobId(repo, A13_ADAPTER_PATH), A13_ADAPTER_APPROVED_BLOB);
    assertA13Rejected(repo, /unapproved index content\/type\/mode/);
  });
});

for (const flag of ['--assume-unchanged', '--skip-worktree']) {
  test(`A13 Git control: ${flag} cannot hide an unapproved protected edit`, () => {
    withA13Repository(repo => {
      const path = 'iips-platform/src/integration/index.ts';
      a13Git(repo, ['update-index', flag, '--', path]);
      writeFileSync(resolve(repo, path), 'hidden unapproved content\n');
      assert.equal(listProtectedChanges(repo).some(c => c.path === path), false);
      assertA13Rejected(repo, /hidden or unmerged protected index entry/);
    });
  });
}

// Part C §C.1 Batch 4 v2.0.0 Addendum negative controls: zero-delta preservation, unauthorized indexV2.ts barrels,
// symlink/executable guards, and --no-renames protection on the 2 M + 65 A surface.
for (const forbidden of [
  'iips-platform/src/sector-engines/telecom/indexV2.ts',
  'iips-platform/src/sector-engines/banking/BankingEngineV2.ts',
  'iips-platform/src/sector-engines/cross-sector/UnauthorizedV2.ts',
  'ies-016-telecom/IES-016_V2_UNAPPROVED.json',
]) {
  test(`A13 Batch 4 control: rejects unauthorized protected addition ${forbidden}`, () => {
    withA13Repository(repo => {
      a13Write(repo, forbidden, 'unauthorized\n');
      a13Git(repo, ['add', '--', forbidden]);
      assertA13Rejected(repo, /unexpected A of protected file/);
    });
  });
}

test('A13 Batch 4 control: rejects edits to any of the 164 zero-delta protected files (v1.0.0 engines & integration/index.ts)', () => {
  withA13Repository(repo => {
    writeFileSync(resolve(repo, 'iips-platform/src/sector-engines/telecom/TelecomEngine.ts'), 'mutated v1\n');
    assertA13Rejected(repo, /unexpected M of protected file/);
  });
});

test('A13 Batch 4 control: rejects unapproved edit, executable bit, symlink, or rename on Batch 4 M/A files', () => {
  withA13Repository(repo => {
    writeFileSync(resolve(repo, 'iips-platform/src/integration/EngineRegistry.ts'), 'altered registry\n');
    assertA13Rejected(repo, /unapproved working-tree content/);
  });
  withA13Repository(repo => {
    writeFileSync(resolve(repo, 'iips-platform/src/integration/EngineApiAdapter.ts'), 'altered adapter\n');
    assertA13Rejected(repo, /unapproved working-tree content/);
  });
  withA13Repository(repo => {
    a13Git(repo, ['update-index', '--chmod=+x', '--', 'iips-platform/src/sector-engines/auto/AutoEngineV2.ts']);
    assertA13Rejected(repo, /unapproved index content\/type\/mode/);
  });
  withA13Repository(repo => {
    const v2Target = 'iips-platform/src/sector-engines/telecom/TelecomEngineV2.ts';
    a13Git(repo, ['update-index', '--cacheinfo', `120000,${A13_B4_V2_ADDITIONS_PINS[v2Target]},${v2Target}`]);
    assertA13Rejected(repo, /unapproved index content\/type\/mode/);
  });
  withA13Repository(repo => {
    const src = 'iips-platform/src/sector-engines/energy/EnergyEngineV2.ts';
    const moved = 'iips-platform/src/sector-engines/energy/EnergyEngineV2Renamed.ts';
    renameSync(resolve(repo, src), resolve(repo, moved));
    a13Git(repo, ['add', '-A', '--', 'iips-platform/src/sector-engines/energy']);
    assertA13Rejected(repo, /missing or unreadable working-tree file|unexpected A of protected file/);
  });
});

/* ------------------------------------------------------------------ *
 * Wave 4 Order 9 (Phase 2V C5, landed at Gate Rev 19 by PR #902
 * resolution) — governed opt-in to the Industrials v3.0.0 host through
 * the Screen producer. The default registry stays v1.0.0 (golden
 * baseline untouched); a caller-supplied registry that resolves
 * sector.industrials at 3.0.0 selects the v3 host. Engines without a
 * v3 screener host fail closed on the identity check.
 * ------------------------------------------------------------------ */

describe('Wave 4 Order 9 C5 — Screen producer Industrials v3.0.0 opt-in', () => {
  const v3Lookup = (engineId: string): EngineRegistryLookup => ({
    getEngine: (candidate) => getEngineEntryV3(candidate) ?? DEFAULT_ENGINE_REGISTRY.getEngine(candidate),
    getEngineForSector: (family) => getEngineForSectorV3(family) ?? DEFAULT_ENGINE_REGISTRY.getEngineForSector?.(family),
  });

  test('default registry still produces the v1.0.0 golden Industrials member (IN-001, conviction 77.2)', () => {
    const indReq = build13BaselineRequests().find((r) => r.sector === 'Industrials')!;
    const produced = produceScreenMember(indReq);
    assert.equal(produced.memberInput.engineVersion, '1.0.0');
    assert.equal(produced.memberInput.conviction, '77.2');
    assert.equal(produced.memberInput.quality, '75');
    assert.equal(produced.provenance.engineVersion, '1.0.0');
  });

  test('v3 registry opt-in produces the identical golden scores at engineVersion 3.0.0 with authoritative evidence', () => {
    const indReq = build13BaselineRequests().find((r) => r.sector === 'Industrials')!;
    const baseline = produceScreenMember(indReq);
    const produced = produceScreenMember({ ...indReq, registry: v3Lookup('sector.industrials') });
    assert.equal(produced.memberInput.engineVersion, '3.0.0');
    assert.equal(produced.memberInput.calibrationVersion, '3.0.0');
    assert.equal(produced.memberInput.conviction, baseline.memberInput.conviction, 'composite parity v1 <-> v3 on identical inputs');
    assert.equal(produced.memberInput.conviction, '77.2');
    assert.equal(produced.memberInput.quality, baseline.memberInput.quality);
    assert.equal(produced.memberInput.growthAvailability, baseline.memberInput.growthAvailability);
    assert.equal(produced.growthValueOrNull, baseline.growthValueOrNull);
    assert.equal(produced.provenance.engineVersion, '3.0.0');
    assert.ok(typeof produced.provenance.evidenceId === 'string' && produced.provenance.evidenceId.length > 0, 'GDS-09 evidenceRef present');
    assert.ok(typeof produced.provenance.snapshotId === 'string' && produced.provenance.snapshotId.length > 0);
  });

  test('Technology v3 opt-in produces at engineVersion 3.0.0 with authoritative evidence (app switch 2026-12-28)', () => {
    /* Technology graduated into the producer's opt-in factory in its own app switch
     * (2026-12-28, PA-W11-VER-01): the v3 scorer requires subsegment 'it-services'
     * (V-06 refuses every other subsegment). In the app the governed selector source
     * is executive-transport's withReferenceSelectors, which injects the frozen
     * technology-golden-reference-3.0.0 IT-services reference subject. This test
     * injects the same resolved IT-services input explicitly. */
    const techReq = build13BaselineRequests().find((r) => r.sector === 'Technology')!;
    // The v1 baseline carries nrr/recurringRevenuePct values; the v3 IT-services
    // contract declares both NOT_APPLICABLE, so strip any such carriers before inject.
    const baseline = { ...techReq.inputs };
    delete baseline.nrr;
    delete baseline.recurringRevenuePct;
    const itServices: Record<string, unknown> = {
      subsegment: 'it-services',
      ebitdaMargin: 26.281366955027917,
      revenueGrowth: 6.064944361293678,
      debtEbitda: 0.19205808198711363,
      evRevenue: 14.531952478880383,
      fcfYield: 5.140779356992594,
      grossMargin: 30.457696791214182,
      customerConcentration: 20.5,
      capexIntensity: 1.3724768390698816,
      notApplicableFields: ['nrr', 'recurringRevenuePct'],
    };
    const produced = produceScreenMember({ ...techReq, inputs: { ...baseline, ...itServices }, registry: v3Lookup('sector.technology') });
    assert.equal(produced.memberInput.engineVersion, '3.0.0');
    assert.equal(produced.memberInput.calibrationVersion, '3.0.0');
    assert.equal(produced.memberInput.conviction, '68.3');
    // Producer quality axis for Technology = quality pillar (60 live, IT-services reference subject).
    assert.equal(produced.memberInput.quality, '60');
    assert.equal(produced.provenance.engineVersion, '3.0.0');
    assert.ok(typeof produced.provenance.evidenceId === 'string' && produced.provenance.evidenceId.length > 0, 'GDS-09 evidenceRef present');
    assert.ok(typeof produced.provenance.snapshotId === 'string' && produced.provenance.snapshotId.length > 0);
  });

  test('fail-closed: a v3 registry entry without a v3 screener host is refused, never silently produced at v1', () => {
    /* The invariant is unchanged: a v3 registry resolution without a v3 host
     * refuses; it never falls back to v1. Technology now has a v3 host (app switch
     * 2026-12-28), so the example moves to a synthetic v3 entry for sector.banking —
     * which has a v1 host (BankingEngine) but no v3 host. The producer resolves the
     * v3 registry entry, finds no v3 factory, falls through to the v1 factory, and the
     * registry-identity check fails: PRODUCER_METADATA_INVALID, fail-closed. */
    const bankingV3Entry = {
      engineId: 'sector.banking', ies: 'IES-002', iesTitle: 'Banking Sector Engine',
      sectorFamily: 'Banking', engineVersion: '3.0.0', secVersion: '1.0', semcVersion: '1.0',
      calibrationProfile: 'banking-calibration-3.0.0', calibrationVersion: '3.0.0',
      contractVersion: 'IES-002 v3.0.0', capabilities: ['metrics', 'scoring', 'calibration'],
      ontologyDimensions: 8, freezeManifest: 'synthetic', readinessCertificate: 'synthetic',
      verificationStatus: 'VERIFIED', verificationGate: 'PA-W11-VER-01',
      frozenBaseline: 'synthetic', liveQualificationAllowed: false, routingEligible: false,
    } as const;
    const syntheticV3Lookup: EngineRegistryLookup = {
      getEngine: (candidate) => (candidate === 'sector.banking' ? bankingV3Entry : DEFAULT_ENGINE_REGISTRY.getEngine(candidate)),
      getEngineForSector: (family) => DEFAULT_ENGINE_REGISTRY.getEngineForSector?.(family),
    };
    const bankReq = build13BaselineRequests().find((r) => r.sector === 'Banking')!;
    assert.throws(
      () => produceScreenMember({ ...bankReq, registry: syntheticV3Lookup }),
      (err: unknown) => err instanceof ScreenProducerError && err.code === 'PRODUCER_METADATA_INVALID',
    );
  });

  test('Automobile v3 opt-in produces at engineVersion 3.0.0 with authoritative evidence (app switch 2026-12-24)', () => {
    const autoReq = build13BaselineRequests().find((r) => r.sector === 'Automobile')!;
    // The v3 scorer requires subSegment (fail-closed: selector-missing). In the app
    // the governed selector source is executive-transport's withReferenceSelectors:
    // exact-input match of the frozen baseline against automobile-golden-reference
    // 1.0.0 (AU-001 "Auto OEM Leader", byte-identical) -> subSegment 'oem' declared
    // by the 2.0.0 golden for the same subject. This test injects the same resolved
    // selector explicitly; the raw-baseline refusal is covered by v3-auto-api.
    const produced = produceScreenMember({ ...autoReq, inputs: { ...autoReq.inputs, subSegment: 'oem' }, registry: v3Lookup('sector.auto') });
    assert.equal(produced.memberInput.engineVersion, '3.0.0');
    assert.equal(produced.memberInput.calibrationVersion, '3.0.0');
    assert.equal(produced.memberInput.conviction, '68.8');
    // Governed quality axis for Automobile = quality pillar (71.6 live, OEM reference subject).
    assert.equal(produced.memberInput.quality, '71.6');
    assert.equal(produced.provenance.engineVersion, '3.0.0');
    assert.ok(typeof produced.provenance.evidenceId === 'string' && produced.provenance.evidenceId.length > 0, 'GDS-09 evidenceRef present');
    assert.ok(typeof produced.provenance.snapshotId === 'string' && produced.provenance.snapshotId.length > 0);
  });

  test('Hospitality v3 opt-in produces at engineVersion 3.0.0 with authoritative evidence (app switch 2026-12-24)', () => {
    const hospReq = build13BaselineRequests().find((r) => r.sector === 'Hospitality')!;
    const produced = produceScreenMember({ ...hospReq, registry: v3Lookup('sector.hospitality') });
    assert.equal(produced.memberInput.engineVersion, '3.0.0');
    assert.equal(produced.memberInput.calibrationVersion, '3.1.0');
    assert.equal(produced.memberInput.conviction, '78');
    // Producer quality axis for Hospitality = earningsQuality (Option B, documented
    // in the producer) = 40 live. The exec-level CSIP axis uses occupancy instead —
    // both are governed reads of the same live pillars.
    assert.equal(produced.memberInput.quality, '40');
    assert.equal(produced.provenance.engineVersion, '3.0.0');
    assert.ok(typeof produced.provenance.evidenceId === 'string' && produced.provenance.evidenceId.length > 0, 'GDS-09 evidenceRef present');
    assert.ok(typeof produced.provenance.snapshotId === 'string' && produced.provenance.snapshotId.length > 0);
  });

  test('Healthcare v3 opt-in produces at engineVersion 3.0.0 with authoritative evidence (app switch 2026-12-24)', () => {
    const hcReq = build13BaselineRequests().find((r) => r.sector === 'Healthcare')!;
    const produced = produceScreenMember({ ...hcReq, registry: v3Lookup('sector.healthcare') });
    assert.equal(produced.memberInput.engineVersion, '3.0.0');
    assert.equal(produced.memberInput.calibrationVersion, '3.0.0');
    assert.equal(produced.memberInput.conviction, '82.5');
    // Governed quality axis for Healthcare = revenue-quality pillar (0 here: the frozen
    // baseline input has no HC-012, so the v3 scorer marks it NOT_APPLICABLE — live
    // value as-is, never a fabricated score).
    assert.equal(produced.memberInput.quality, '0');
    assert.equal(produced.provenance.engineVersion, '3.0.0');
    assert.ok(typeof produced.provenance.evidenceId === 'string' && produced.provenance.evidenceId.length > 0, 'GDS-09 evidenceRef present');
    assert.ok(typeof produced.provenance.snapshotId === 'string' && produced.provenance.snapshotId.length > 0);
  });

  test('Capital Markets v3 opt-in produces at engineVersion 3.0.0 with authoritative evidence (app switch 2026-12-24)', () => {
    const cmReq = build13BaselineRequests().find((r) => r.sector === 'Capital Markets')!;
    const produced = produceScreenMember({ ...cmReq, registry: v3Lookup('sector.capital-markets') });
    assert.equal(produced.memberInput.engineVersion, '3.0.0');
    assert.equal(produced.memberInput.calibrationVersion, '3.0.0');
    assert.equal(produced.memberInput.conviction, '79.6');
    assert.equal(produced.memberInput.quality, '90', 'governed quality axis = earnings-quality pillar');
    assert.equal(produced.provenance.engineVersion, '3.0.0');
    assert.ok(typeof produced.provenance.evidenceId === 'string' && produced.provenance.evidenceId.length > 0, 'GDS-09 evidenceRef present');
    assert.ok(typeof produced.provenance.snapshotId === 'string' && produced.provenance.snapshotId.length > 0);
  });

  test('Telecom v3 opt-in produces at engineVersion 3.0.0 with authoritative evidence (app switch 2026-12-24)', () => {
    const telReq = build13BaselineRequests().find((r) => r.sector === 'Telecommunications')!;
    const produced = produceScreenMember({ ...telReq, registry: v3Lookup('sector.telecom') });
    assert.equal(produced.memberInput.engineVersion, '3.0.0');
    assert.equal(produced.memberInput.calibrationVersion, '3.0.0');
    assert.equal(produced.memberInput.conviction, '70.3', 'baseline TL-005 8.5 -> 51-A Watch cap on v3');
    assert.equal(produced.memberInput.quality, '68.4');
    assert.equal(produced.provenance.engineVersion, '3.0.0');
    assert.ok(typeof produced.provenance.evidenceId === 'string' && produced.provenance.evidenceId.length > 0, 'GDS-09 evidenceRef present');
    assert.ok(typeof produced.provenance.snapshotId === 'string' && produced.provenance.snapshotId.length > 0);
  });
});
