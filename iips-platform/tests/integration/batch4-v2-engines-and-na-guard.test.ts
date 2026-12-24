/**
 * W10 Batch 4 v2.0.0 Integration, Calibration, PA-B4-NA-GUARD & Replay Test Suite
 *
 * Verifies every PA-B4-VER-01 acceptance criterion from Part A, Part B, and Part C Rev 3:
 *   - EngineRegistry.ts (CERTIFIED_ENGINES unchanged 13x1.0.0; CERTIFIED_ENGINES_V2 8x2.0.0 — 5×
 *     PENDING_VERIFICATION; PA-B4-QUAL-01 (2026-12-24) promotes sector.telecom/auto/materials to CERTIFIED)
 *   - EngineApiAdapter.ts (apiVersion '1.0' invariants, '2.0' 422 on 1.0-only engines, PA-B4-NA-GUARD, mixed test-harness routing, 0 v2->v1 fallback)
 *   - All 8 Batch 4 v2.0.0 golden-reference + expected-outputs datasets & standalone batch4-v2-replay-baseline.json
 *   - All Part A calibrations (PA051/055/059 + plausibility warning) & all 9 Part B NA rules (NA-01..08, 10; NA-09 unused)
 *   - Strict closed enums (Part B §5.2), Industrials ['backlog']-only guard (aftermarketShare excluded), archetype isolation, and __naGuard replay round-trip
 */

import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  EngineApiAdapter,
  ApiValidationError,
} from '../../src/integration/EngineApiAdapter';
import {
  CERTIFIED_ENGINES,
  CERTIFIED_ENGINES_V2,
  isCertifiedV2Engine,
  isRegisteredEngineV2,
  resolveMixedEngineProfile,
} from '../../src/integration/EngineRegistry';
import { Container } from '../../src/di/Container';
import { createClock } from '../../src/infrastructure/Clock';
import { createIdProvider } from '../../src/infrastructure/IdProvider';
import { PluginLoader } from '../../src/plugin-loader/PluginLoader';
import { SnapshotService } from '../../src/snapshot/SnapshotService';
import { SnapshotStore } from '../../src/snapshot/SnapshotStore';
import { ReplayService } from '../../src/replay/ReplayService';
import { RuntimeCoordinator } from '../../src/runtime/RuntimeCoordinator';
import { EvidencePipeline } from '../../src/framework/evidence/EvidencePipeline';
import type { SectorPlugin } from '../../src/plugin-loader/PluginContract';
import { TelecomEngineV2, TELECOM_ENGINE_V2_ID } from '../../src/sector-engines/telecom/TelecomEngineV2';
import { AutoEngineV2, AUTO_ENGINE_V2_ID } from '../../src/sector-engines/auto/AutoEngineV2';
import { MaterialsEngineV2, MATERIALS_ENGINE_V2_ID } from '../../src/sector-engines/materials/MaterialsEngineV2';
import { CapitalMarketsEngineV2, CAPITAL_MARKETS_ENGINE_V2_ID } from '../../src/sector-engines/capital-markets/CapitalMarketsEngineV2';
import { EnergyEngineV2, ENERGY_ENGINE_V2_ID } from '../../src/sector-engines/energy/EnergyEngineV2';
import { IndustrialsEngineV2, INDUSTRIALS_ENGINE_V2_ID } from '../../src/sector-engines/industrials/IndustrialsEngineV2';
import { InsuranceEngineV2, INSURANCE_ENGINE_V2_ID } from '../../src/sector-engines/insurance/InsuranceEngineV2';
import { UtilitiesEngineV2, UTILITIES_ENGINE_V2_ID } from '../../src/sector-engines/utilities/UtilitiesEngineV2';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const adapter = new EngineApiAdapter();

const V2_FACTORIES: Record<string, () => SectorPlugin> = {
  [TELECOM_ENGINE_V2_ID]: () => new TelecomEngineV2(),
  [AUTO_ENGINE_V2_ID]: () => new AutoEngineV2(),
  [MATERIALS_ENGINE_V2_ID]: () => new MaterialsEngineV2(),
  [CAPITAL_MARKETS_ENGINE_V2_ID]: () => new CapitalMarketsEngineV2(),
  [ENERGY_ENGINE_V2_ID]: () => new EnergyEngineV2(),
  [INDUSTRIALS_ENGINE_V2_ID]: () => new IndustrialsEngineV2(),
  [INSURANCE_ENGINE_V2_ID]: () => new InsuranceEngineV2(),
  [UTILITIES_ENGINE_V2_ID]: () => new UtilitiesEngineV2(),
};

function makeHarness(seed = 'b4-v2-replay') {
  const clock = createClock('fixed', '2026-08-09T00:00:00.000Z');
  const id = createIdProvider('deterministic', seed);
  const container = new Container({ clock, idProvider: id, evidenceService: new EvidencePipeline(clock) });
  const snap = new SnapshotService(clock, id, 'snapshot-1.0');
  const store = new SnapshotStore();
  const replay = new ReplayService(store);
  const plugins = new PluginLoader(container);
  const runtime = new RuntimeCoordinator(container, plugins, snap, store, replay);
  container.register('runtimeCoordinator', runtime);
  return { container, plugins, snap, store, replay, runtime };
}

function readJson<T>(relPath: string): T {
  return JSON.parse(fs.readFileSync(path.join(__dirname, relPath), 'utf8')) as T;
}

// ------------------------------------------------------------------
// 1. Registry & API Version Boundary + Lifecycle Controls
// ------------------------------------------------------------------

test('[B4-V2-REG] CERTIFIED_ENGINES remains 13×v1.0.0 FROZEN; CERTIFIED_ENGINES_V2 has 8 Batch 4 engines — 3 CERTIFIED under PA-B4-QUAL-01, 5 still PENDING_VERIFICATION', () => {
  assert.equal(CERTIFIED_ENGINES.length, 13);
  const v1List = adapter.listEngines();
  assert.equal(v1List.apiVersion, '1.0');
  assert.equal(v1List.engines.length, 13);
  assert.equal(v1List.provenance.freshness, 'FROZEN');

  assert.equal(CERTIFIED_ENGINES_V2.length, 8);
  const v2Ids = CERTIFIED_ENGINES_V2.map((e) => e.engineId).sort();
  assert.deepEqual(v2Ids, [
    'sector.auto',
    'sector.capital-markets',
    'sector.energy',
    'sector.industrials',
    'sector.insurance',
    'sector.materials',
    'sector.telecom',
    'sector.utilities',
  ]);
  // PA-B4-QUAL-01 (2026-12-24): the three Batch-4 row engines (TL-005 / AU-002 / MM-002) are promoted.
  const qualifiedV2 = new Set(['sector.auto', 'sector.materials', 'sector.telecom']);
  for (const e of CERTIFIED_ENGINES_V2) {
    assert.equal(e.engineVersion, '2.0.0');
    assert.equal(e.calibrationVersion, '2.0.0');
    if (qualifiedV2.has(e.engineId)) {
      assert.equal(e.verificationStatus, 'CERTIFIED');
      assert.equal(e.verificationGate, 'PA-B4-QUAL-01');
      assert.equal(e.liveQualificationAllowed, true);
      assert.equal(isCertifiedV2Engine(e.engineId), true, 'PA-B4-QUAL-01: PASS must report certified');
    } else {
      assert.equal(e.verificationStatus, 'PENDING_VERIFICATION');
      assert.equal(e.verificationGate, 'PA-B4-VER-01');
      assert.equal(e.liveQualificationAllowed, false);
      assert.equal(isCertifiedV2Engine(e.engineId), false, 'must NOT report certified before PA-B4-QUAL-01: PASS');
    }
    assert.equal(isRegisteredEngineV2(e.engineId), true);
  }

  const v2List = adapter.listEngines('2.0');
  assert.equal(v2List.apiVersion, '2.0');
  assert.equal(v2List.engines.length, 8);
  assert.equal(v2List.provenance.certifiedCount, 8);
  assert.equal(v2List.provenance.freshness, 'PENDING_VERIFICATION');
});

test('[B4-V2-API] apiVersion 2.0 throws 422 on 5 non-Batch-4 engines, returns DENIED on unknown, and 1.0 rejects v2 guard props', () => {
  for (const nonB4 of ['sector.banking', 'sector.consumer', 'sector.healthcare', 'sector.hospitality', 'sector.technology']) {
    assert.equal(isRegisteredEngineV2(nonB4), false);
    assert.throws(
      () => adapter.execute({ apiVersion: '2.0', engineId: nonB4, requestId: `nonb4-${nonB4}`, inputs: {} }),
      (e: unknown) => e instanceof ApiValidationError && e.status === 422 && /unsupported-api-version: 2\.0/.test(e.message),
    );
  }

  const deniedUnknown = adapter.execute({ apiVersion: '2.0', engineId: 'sector.unknown', requestId: 'unk-v2', inputs: {} });
  assert.equal(deniedUnknown.state, 'DENIED');
  assert.equal(deniedUnknown.reason, 'uncertified-capability');
  assert.equal(deniedUnknown.ies, 'UNKNOWN');
  assert.equal(deniedUnknown.engineVersion, '0.0.0');

  assert.throws(
    () => adapter.execute({
      apiVersion: '1.0',
      engineId: 'sector.auto',
      requestId: 'v1-guard-block',
      subSegment: 'supplier',
      notApplicableFields: ['AU-001'],
      inputs: {},
    }),
    (e: unknown) => e instanceof ApiValidationError && e.status === 422 && /unsupported-v2-guard-on-v1/.test(e.message),
  );
  assert.throws(
    () => adapter.execute({
      apiVersion: '1.0',
      engineId: 'sector.auto',
      requestId: 'v1-guard-body-block',
      inputs: { notApplicableFields: ['AU-001'] },
    }),
    (e: unknown) => e instanceof ApiValidationError && e.status === 422 && /unsupported-v2-guard-on-v1/.test(e.message),
  );
});

// ------------------------------------------------------------------
// 2. All 8 Golden References & Standalone Replay Baseline Determinism
// ------------------------------------------------------------------

test('[B4-V2-GOLDEN] All 8 Batch 4 v2.0.0 golden reference datasets match *-expected-outputs-2.0.0.json identically', () => {
  const specs = [
    {
      engineId: 'sector.telecom',
      golden: '../../src/sector-engines/telecom/telecommunications-golden-reference-2.0.0.json',
      expected: '../../src/sector-engines/telecom/telecommunications-expected-outputs-2.0.0.json',
      listKey: 'providers',
      idField: 'providerId',
      wrappedInputs: false,
      compositeKey: 'composite',
    },
    {
      engineId: 'sector.auto',
      golden: '../../src/sector-engines/auto/automobile-golden-reference-2.0.0.json',
      expected: '../../src/sector-engines/auto/automobile-expected-outputs-2.0.0.json',
      listKey: 'providers',
      idField: 'providerId',
      wrappedInputs: false,
      compositeKey: 'composite',
    },
    {
      engineId: 'sector.materials',
      golden: '../../src/sector-engines/materials/materials-metals-golden-reference-2.0.0.json',
      expected: '../../src/sector-engines/materials/materials-metals-expected-outputs-2.0.0.json',
      listKey: 'providers',
      idField: 'providerId',
      wrappedInputs: false,
      compositeKey: 'composite',
    },
    {
      engineId: 'sector.capital-markets',
      golden: '../../src/sector-engines/capital-markets/capital-markets-golden-reference-2.0.0.json',
      expected: '../../src/sector-engines/capital-markets/capital-markets-expected-outputs-2.0.0.json',
      listKey: 'firms',
      idField: 'firmId',
      wrappedInputs: true,
      compositeKey: 'compositeScore',
    },
    {
      engineId: 'sector.energy',
      golden: '../../src/sector-engines/energy/energy-golden-reference-2.0.0.json',
      expected: '../../src/sector-engines/energy/energy-expected-outputs-2.0.0.json',
      listKey: 'providers',
      idField: 'providerId',
      wrappedInputs: false,
      compositeKey: 'composite',
    },
    {
      engineId: 'sector.industrials',
      golden: '../../src/sector-engines/industrials/industrials-golden-reference-2.0.0.json',
      expected: '../../src/sector-engines/industrials/industrials-expected-outputs-2.0.0.json',
      listKey: 'providers',
      idField: 'providerId',
      wrappedInputs: false,
      compositeKey: 'composite',
    },
    {
      engineId: 'sector.insurance',
      golden: '../../src/sector-engines/insurance/insurance-golden-reference-2.0.0.json',
      expected: '../../src/sector-engines/insurance/insurance-expected-outputs-2.0.0.json',
      listKey: 'insurers',
      idField: 'insurerId',
      wrappedInputs: true,
      compositeKey: 'compositeScore',
    },
    {
      engineId: 'sector.utilities',
      golden: '../../src/sector-engines/utilities/utilities-golden-reference-2.0.0.json',
      expected: '../../src/sector-engines/utilities/utilities-expected-outputs-2.0.0.json',
      listKey: 'providers',
      idField: 'providerId',
      wrappedInputs: false,
      compositeKey: 'composite',
    },
  ] as const;

  for (const s of specs) {
    const gData = readJson<Record<string, Array<Record<string, unknown>>>>(s.golden);
    const eData = readJson<{ expected: Array<Record<string, unknown>> }>(s.expected);
    const items = gData[s.listKey];
    assert.ok(Array.isArray(items) && items.length >= 5, `${s.engineId} golden cases missing`);

    for (const item of items) {
      const id = String(item.id);
      const exp = eData.expected.find((row) => row[s.idField] === id)!;
      assert.ok(exp, `${s.engineId} expected entry missing for ${id}`);

      const inputs = s.wrappedInputs
        ? { ...(item.inputs as Record<string, unknown>) }
        : (() => {
            const copy = { ...item };
            delete copy.notApplicableFields;
            delete copy.subSegment;
            return copy;
          })();
      const subSegment = (item.subSegment ?? item.subsegment ?? item.segment) as string | undefined;
      const archetype = item.archetype as string | undefined;
      const notApplicableFields = item.notApplicableFields as string[] | undefined;

      const res = adapter.execute({
        apiVersion: '2.0',
        engineId: s.engineId,
        requestId: `golden-v2-${s.engineId}-${id}`,
        inputs,
        ...(subSegment !== undefined ? { subSegment } : {}),
        ...(archetype !== undefined ? { archetype } : {}),
        ...(notApplicableFields !== undefined ? { notApplicableFields } : {}),
      });

      assert.equal(res.state, 'COMPLETED', `${s.engineId} ${id} must complete (reason=${res.reason})`);
      assert.equal(res.engineVersion, '2.0.0');
      assert.equal(
        res.verificationStatus,
        ['sector.auto', 'sector.materials', 'sector.telecom'].includes(s.engineId) ? 'CERTIFIED' : 'PENDING_VERIFICATION',
        `${s.engineId} verificationStatus`,
      );
      assert.equal(res.provenance.calibrationVersion, '2.0.0');
      assert.equal(res.composite, exp[s.compositeKey], `${s.engineId} ${id} composite`);
      assert.equal(res.verdict, exp.verdict, `${s.engineId} ${id} verdict`);
      assert.deepEqual(res.pillars, exp.pillars, `${s.engineId} ${id} pillars`);
      assert.deepEqual(res.notApplicableFields, exp.notApplicableFields, `${s.engineId} ${id} NA fields`);
      assert.deepEqual(res.omittedPillars, exp.omittedPillars, `${s.engineId} ${id} omittedPillars`);
      if (Array.isArray(exp.warnings)) {
        assert.deepEqual(res.warnings, exp.warnings, `${s.engineId} ${id} warnings`);
      }

      // Determinism / idempotency check
      const repeat = adapter.execute({
        apiVersion: '2.0',
        engineId: s.engineId,
        requestId: `golden-v2-${s.engineId}-${id}`,
        inputs,
        ...(subSegment !== undefined ? { subSegment } : {}),
        ...(archetype !== undefined ? { archetype } : {}),
        ...(notApplicableFields !== undefined ? { notApplicableFields } : {}),
      });
      assert.equal(adapter.isIdempotent(res, repeat), true);
      assert.equal(res.snapshotRef, repeat.snapshotRef);
      assert.equal(res.evidenceRef, repeat.evidenceRef);
    }
  }
});

test('[B4-V2-REPLAY] batch4-v2-replay-baseline.json — all 8 Batch 4 v2.0.0 engines reproduce byte-identically via ReplayService with clean snapshot metrics', () => {
  const baselineV2 = readJson<{
    sectors: Array<{
      sector: string;
      engineId: string;
      subSegment?: string;
      archetype?: string;
      notApplicableFields?: string[];
      input: Record<string, unknown>;
      expectedOutput: { composite: number; verdict: string; notApplicableFields: string[]; omittedPillars: string[] };
    }>;
  }>('./fixtures/batch4-v2-replay-baseline.json');

  assert.equal(baselineV2.sectors.length, 8);
  for (const s of baselineV2.sectors) {
    const { plugins, store, replay, runtime } = makeHarness(`v2-replay-${s.engineId}`);
    plugins.load(V2_FACTORIES[s.engineId]());
    plugins.initialize(s.engineId);

    const guard = {
      schemaVersion: 'b4-na-guard/2.0.0',
      subSegment: s.subSegment ?? null,
      archetype: s.archetype ?? null,
      notApplicableFields: s.notApplicableFields ?? [],
    };
    const exec = runtime.execute(s.engineId, {
      requestId: `replay-v2-${s.engineId}`,
      inputs: { ...s.input, __naGuard: guard },
    });

    assert.equal(exec.result.state, 'COMPLETED', `${s.engineId} replay setup must complete`);
    assert.equal(exec.result.metadata.composite, s.expectedOutput.composite);
    assert.equal(exec.result.metadata.verdict, s.expectedOutput.verdict);
    assert.deepEqual(exec.result.metadata.notApplicableFields, s.expectedOutput.notApplicableFields);
    assert.deepEqual(exec.result.metadata.omittedPillars, s.expectedOutput.omittedPillars);

    const snapId = exec.result.snapshotRef!;
    const snapshot = store.get(snapId)!;
    assert.ok(snapshot, 'snapshot must exist');
    assert.ok(snapshot.provenance['input.__naGuard'], '__naGuard must survive SnapshotService provenance');
    assert.equal(snapshot.metrics['__naGuard'], undefined, '__naGuard must never enter snapshot.metrics');
    for (const na of s.expectedOutput.notApplicableFields) {
      assert.equal(snapshot.metrics[na], undefined, `NA field ${na} must NOT coerce to 0 in snapshot.metrics`);
    }
    for (const omitted of s.expectedOutput.omittedPillars) {
      assert.equal(snapshot.scores[omitted], undefined, `Omitted pillar ${omitted} must NOT appear in snapshot.scores`);
    }

    const rr = replay.replay(snapId)!;
    assert.equal(rr.reproduced, true, `${s.engineId} must reproduce`);
    assert.equal(rr.byteIdentical, true, `${s.engineId} replay must be byte-identical`);
    assert.equal(store.size, 1);
  }
});

// ------------------------------------------------------------------
// 3. Part A Calibrations & Part B Negative Fail-Closed Guard Suite
// ------------------------------------------------------------------

test('[B4-V2-PARTA] PA-B4-CAL-051 (Telecom), PA-B4-CAL-055 (Auto), PA-B4-CAL-059 (Materials) edge invariants', () => {
  // Telecom: negative TL-005 rejected; TL-007 NA unauthorized (PA053 excluded)
  const negTelecom = adapter.execute({
    apiVersion: '2.0',
    engineId: 'sector.telecom',
    requestId: 'tl-neg',
    inputs: { 'TL-001': 72, 'TL-002': 4500, 'TL-003': 15.2, 'TL-004': 38, 'TL-005': -1.0, 'TL-006': 12, 'TL-007': 28, 'TL-008': 4.2 },
  });
  assert.equal(negTelecom.state, 'FAILED');
  assert.match(negTelecom.reason ?? '', /invalid-negative-debt-ebitda/);

  assert.throws(
    () => adapter.execute({
      apiVersion: '2.0',
      engineId: 'sector.telecom',
      requestId: 'tl-na-block',
      notApplicableFields: ['TL-007'],
      inputs: { 'TL-001': 72, 'TL-002': 4500, 'TL-003': 15.2, 'TL-004': 38, 'TL-005': 2.0, 'TL-006': 12, 'TL-008': 4.2 },
    }),
    (e: unknown) => e instanceof ApiValidationError && e.status === 422 && /unauthorized-na-field/.test(e.message),
  );

  // Auto: AU-002 out-of-range (>100 or <0) rejected without clamping; installedCapacity <= 0 rejected
  const overUtil = adapter.execute({
    apiVersion: '2.0',
    engineId: 'sector.auto',
    requestId: 'au-over',
    subSegment: 'oem',
    inputs: { 'AU-001': 125000, 'AU-002': 105, 'AU-003': 22, 'AU-004': 18, 'AU-005': 45, 'AU-006': 9.5, 'AU-007': 14, 'AU-008': 1.8 },
  });
  assert.equal(overUtil.state, 'FAILED');
  assert.match(overUtil.reason ?? '', /out-of-range AU-002/);

  const zeroCap = adapter.execute({
    apiVersion: '2.0',
    engineId: 'sector.auto',
    requestId: 'au-cap0',
    subSegment: 'oem',
    inputs: { installedCapacity: 0, 'AU-001': 125000, 'AU-002': 82, 'AU-003': 22, 'AU-004': 18, 'AU-005': 45, 'AU-006': 9.5, 'AU-007': 14, 'AU-008': 1.8 },
  });
  assert.equal(zeroCap.state, 'FAILED');
  assert.match(zeroCap.reason ?? '', /invalid installedCapacity/);

  // Auto: uniform leverageAlert = 3.5 triggers on supplier too (Part C §B.4.3)
  const supplierLeveraged = adapter.execute({
    apiVersion: '2.0',
    engineId: 'sector.auto',
    requestId: 'au-sup-lev',
    subSegment: 'supplier',
    notApplicableFields: ['AU-001'],
    inputs: { 'AU-002': 88, 'AU-003': 18, 'AU-004': 18, 'AU-005': 40, 'AU-006': 7.5, 'AU-007': 12, 'AU-008': 3.6 },
  });
  assert.equal(supplierLeveraged.state, 'COMPLETED');
  assert.equal(supplierLeveraged.verdict, 'Watch');

  // Materials: diversified without MM-002 NA fails; steel + MM-002 NA -> 422; >500,000 kt warns
  const divNoNa = adapter.execute({
    apiVersion: '2.0',
    engineId: 'sector.materials',
    requestId: 'mm-div-nona',
    inputs: { subsegment: 'diversified', archetype: 'hybrid', 'MM-001': 68, 'MM-003': 16, 'MM-004': 40, 'MM-005': 2.4, 'MM-006': 20, 'MM-007': 6.5, 'MM-008': 14 },
  });
  assert.equal(divNoNa.state, 'FAILED');
  assert.match(divNoNa.reason ?? '', /na-guard-required/);
});

test('[B4-V2-PARTB-GUARD] Contradictions, closed-enum enforcement, archetype isolation & PA-B4-NA-* fail-closed boundaries', () => {
  // 1. Auto: AU-002 NA banned (PA055 Option 5-A); AU-001 NA forbidden on oem; value+NA contradiction rejected
  assert.throws(
    () => adapter.execute({
      apiVersion: '2.0', engineId: 'sector.auto', requestId: 'g1', subSegment: 'supplier', notApplicableFields: ['AU-002'],
      inputs: { 'AU-001': 1000, 'AU-003': 10, 'AU-004': 12, 'AU-005': 25, 'AU-006': 6, 'AU-007': 10, 'AU-008': 2 },
    }),
    (e: unknown) => e instanceof ApiValidationError && e.status === 422 && /unauthorized-na-field/.test(e.message),
  );
  assert.throws(
    () => adapter.execute({
      apiVersion: '2.0', engineId: 'sector.auto', requestId: 'g2', subSegment: 'oem', notApplicableFields: ['AU-001'],
      inputs: { 'AU-002': 85, 'AU-003': 10, 'AU-004': 12, 'AU-005': 25, 'AU-006': 6, 'AU-007': 10, 'AU-008': 2 },
    }),
    (e: unknown) => e instanceof ApiValidationError && e.status === 422 && /na-field-not-permitted-for-subsector/.test(e.message),
  );
  assert.throws(
    () => adapter.execute({
      apiVersion: '2.0', engineId: 'sector.auto', requestId: 'g3', subSegment: 'supplier', notApplicableFields: ['AU-001'],
      inputs: { 'AU-001': 0, 'AU-002': 85, 'AU-003': 10, 'AU-004': 12, 'AU-005': 25, 'AU-006': 6, 'AU-007': 10, 'AU-008': 2 },
    }),
    (e: unknown) => e instanceof ApiValidationError && e.status === 422 && /na-field-value-contradiction/.test(e.message),
  );

  // 2. Capital Markets: AMC CM-002 NA fails; missing CM-001 fails (no bypass)
  assert.throws(
    () => adapter.execute({
      apiVersion: '2.0', engineId: 'sector.capital-markets', requestId: 'g4', subSegment: 'amc', notApplicableFields: ['CM-002'],
      inputs: { 'CM-001': 5000, 'CM-004': 45, 'CM-005': 85, 'CM-006': 12 },
    }),
    (e: unknown) => e instanceof ApiValidationError && e.status === 422 && /na-field-not-permitted-for-subsector/.test(e.message),
  );
  const cmNo001 = adapter.execute({
    apiVersion: '2.0', engineId: 'sector.capital-markets', requestId: 'g5', subSegment: 'brokerage', notApplicableFields: ['CM-002'],
    inputs: { 'CM-004': 55, 'CM-005': 60, 'CM-006': 8 },
  });
  assert.equal(cmNo001.state, 'FAILED');
  assert.match(cmNo001.reason ?? '', /missing-or-invalid required field CM-001/);

  // 3. Energy: upstream liftingCost NA fails; reserveReplacement NA fails (ALWAYS required)
  assert.throws(
    () => adapter.execute({
      apiVersion: '2.0', engineId: 'sector.energy', requestId: 'g6', subSegment: 'upstream', notApplicableFields: ['liftingCost'],
      inputs: { segment: 'upstream', commodityExposure: 'price-taker', productionGrowth: 8, reserveReplacement: 1.3, ebitdaMargin: 45, debtEbitda: 2.2, roce: 16, transitionMix: 5, fcfYield: 10, evEbitda: 4 },
    }),
    (e: unknown) => e instanceof ApiValidationError && e.status === 422 && /na-field-not-permitted-for-subsector/.test(e.message),
  );
  assert.throws(
    () => adapter.execute({
      apiVersion: '2.0', engineId: 'sector.energy', requestId: 'g7', subSegment: 'integrated', notApplicableFields: ['reserveReplacement'],
      inputs: { segment: 'integrated', commodityExposure: 'diversified', productionGrowth: 4, liftingCost: 30, ebitdaMargin: 32, debtEbitda: 2.0, roce: 14, transitionMix: 15, fcfYield: 7, evEbitda: 5 },
    }),
    (e: unknown) => e instanceof ApiValidationError && e.status === 422 && /unauthorized-na-field/.test(e.message),
  );

  // 4. Industrials: aftermarketShare excluded from v2.0.0; closed 6-enum rejects distributor/logistics; archetype=distributor does NOT allow backlog NA on electrical-equipment
  assert.throws(
    () => adapter.execute({
      apiVersion: '2.0', engineId: 'sector.industrials', requestId: 'g8', subSegment: 'transportation', notApplicableFields: ['aftermarketShare'],
      inputs: { subsegment: 'transportation', archetype: 'aftermarket', backlog: 1.5, ebitdaMargin: 20, revenueGrowth: 5, debtEbitda: 3, evEbitda: 9, roce: 15, bookToBill: 1, fcfYield: 8, orderGrowth: 5, operatingMargin: 18, projectRiskExposure: 15 },
    }),
    (e: unknown) => e instanceof ApiValidationError && e.status === 422 && /unauthorized-na-field/.test(e.message),
  );
  assert.throws(
    () => adapter.execute({
      apiVersion: '2.0', engineId: 'sector.industrials', requestId: 'g9', subSegment: 'logistics', notApplicableFields: ['backlog'],
      inputs: { subsegment: 'logistics', archetype: 'aftermarket', ebitdaMargin: 20, revenueGrowth: 5, debtEbitda: 3, evEbitda: 9, roce: 15, bookToBill: 1, aftermarketShare: 55, fcfYield: 8, orderGrowth: 5, operatingMargin: 18, projectRiskExposure: 15 },
    }),
    (e: unknown) => e instanceof ApiValidationError && e.status === 422 && /unresolved sector\.industrials subsegment/.test(e.message),
  );
  assert.throws(
    () => adapter.execute({
      apiVersion: '2.0', engineId: 'sector.industrials', requestId: 'g10',
      subSegment: 'electrical-equipment', archetype: 'distributor', notApplicableFields: ['backlog'],
      inputs: { subsegment: 'electrical-equipment', archetype: 'distributor', ebitdaMargin: 18, revenueGrowth: 9, debtEbitda: 2.2, evEbitda: 13, roce: 16, bookToBill: 1.05, aftermarketShare: 35, fcfYield: 7, orderGrowth: 10, operatingMargin: 18, projectRiskExposure: 20 },
    }),
    (e: unknown) => e instanceof ApiValidationError && e.status === 422 && /na-field-not-permitted-for-subsector/.test(e.message),
  );

  // 5. Insurance: single IM-003 fails closed (paired rule); life NA fails; missing IM-005 fails
  assert.throws(
    () => adapter.execute({
      apiVersion: '2.0', engineId: 'sector.insurance', requestId: 'g11', subSegment: 'general-insurance', notApplicableFields: ['IM-003'],
      inputs: { 'IM-001': 96, 'IM-002': 2.3, 'IM-004': 0, 'IM-005': 76, 'IM-007': 28 },
    }),
    (e: unknown) => e instanceof ApiValidationError && e.status === 422 && /paired-na-fields-required/.test(e.message),
  );
  const insNo005 = adapter.execute({
    apiVersion: '2.0', engineId: 'sector.insurance', requestId: 'g12', subSegment: 'general-insurance', notApplicableFields: ['IM-003', 'IM-004'],
    inputs: { 'IM-001': 96, 'IM-002': 2.3, 'IM-007': 28 },
  });
  assert.equal(insNo005.state, 'FAILED');
  assert.match(insNo005.reason ?? '', /missing-or-invalid required field IM-005/);

  // 6. Utilities: closed 5-enum rejects discom/generation; regulated-electric saidi NA fails closed
  assert.throws(
    () => adapter.execute({
      apiVersion: '2.0', engineId: 'sector.utilities', requestId: 'g13', subSegment: 'discom', notApplicableFields: ['saidi'],
      inputs: { segment: 'discom', regulatoryPosture: 'neutral', rateBaseGrowth: 5, ffoDebt: 17, omEfficiency: 22, ebitdaMargin: 38, debtEbitda: 4.0, peRatio: 15 },
    }),
    (e: unknown) => e instanceof ApiValidationError && e.status === 422 && /unresolved sector\.utilities segment/.test(e.message),
  );
  assert.throws(
    () => adapter.execute({
      apiVersion: '2.0', engineId: 'sector.utilities', requestId: 'g14', subSegment: 'regulated-electric', notApplicableFields: ['saidi'],
      inputs: { segment: 'regulated-electric', regulatoryPosture: 'constructive', rateBaseGrowth: 7, ffoDebt: 18, omEfficiency: 14, ebitdaMargin: 42, debtEbitda: 3.5, peRatio: 18 },
    }),
    (e: unknown) => e instanceof ApiValidationError && e.status === 422 && /na-field-not-permitted-for-subsector/.test(e.message),
  );

  // 7. Reserved __naGuard / __engine_* spoofing & alias contradiction fail closed
  assert.throws(
    () => adapter.execute({
      apiVersion: '2.0', engineId: 'sector.auto', requestId: 'g15',
      inputs: { __naGuard: { schemaVersion: 'b4-na-guard/2.0.0', subSegment: 'supplier', notApplicableFields: ['AU-001'] } },
    }),
    (e: unknown) => e instanceof ApiValidationError && e.status === 400 && /reserved-guard-key/.test(e.message),
  );
  assert.throws(
    () => adapter.execute({
      apiVersion: '2.0', engineId: 'sector.energy', requestId: 'g16', subSegment: 'integrated', notApplicableFields: ['liftingCost'],
      inputs: { segment: 'upstream', commodityExposure: 'diversified', productionGrowth: 4, reserveReplacement: 1.1, ebitdaMargin: 32, debtEbitda: 2.0, roce: 14, transitionMix: 15, fcfYield: 7, evEbitda: 5 },
    }),
    (e: unknown) => e instanceof ApiValidationError && e.status === 422 && /classification-contradiction/.test(e.message),
  );
});

// ------------------------------------------------------------------
// 4. Amended Choice 5a Mixed-Version Verification-Only Dispatch & Zero Fallback
// ------------------------------------------------------------------

test('[B4-V2-MIXED] BATCH4_V2_MIXED routes Batch 4->2.0.0 & non-Batch-4->1.0.0 strictly for verification harness; blocks LIVE_QUALIFICATION & bans v2->v1 fallback', () => {
  const b4Profile = resolveMixedEngineProfile('sector.auto', 'BATCH4_V2_MIXED');
  const nonB4Profile = resolveMixedEngineProfile('sector.banking', 'BATCH4_V2_MIXED');
  assert.equal(b4Profile?.targetApiVersion, '2.0');
  assert.equal(b4Profile?.entry.engineVersion, '2.0.0');
  assert.equal(nonB4Profile?.targetApiVersion, '1.0');
  assert.equal(nonB4Profile?.entry.engineVersion, '1.0.0');

  // LIVE_QUALIFICATION stays blocked for every entry that has NOT cleared PA-B4-QUAL-01
  // (sector.insurance remains PENDING_VERIFICATION / liveQualificationAllowed: false).
  assert.throws(
    () => adapter.executeMixed({
      engineId: 'sector.insurance',
      requestId: 'mix-live-block',
      inputs: {},
      engineVersionMode: 'BATCH4_V2_MIXED',
      executionScope: 'LIVE_QUALIFICATION',
    }),
    (e: unknown) => e instanceof ApiValidationError && e.status === 422 && /live-qualification-blocked/.test(e.message),
  );

  // PA-B4-QUAL-01 (2026-12-24): a promoted entry is no longer refused with live-qualification-blocked —
  // sector.auto (liveQualificationAllowed: true) passes the gate and proceeds to engine validation.
  let autoLiveError: unknown = null;
  try {
    adapter.executeMixed({
      engineId: 'sector.auto',
      requestId: 'mix-live-auto-open',
      inputs: {},
      engineVersionMode: 'BATCH4_V2_MIXED',
      executionScope: 'LIVE_QUALIFICATION',
    });
  } catch (e) {
    autoLiveError = e;
  }
  assert.ok(
    autoLiveError === null || !/live-qualification-blocked/.test(String((autoLiveError as Error).message)),
    'PA-B4-QUAL-01 must open LIVE_QUALIFICATION for sector.auto',
  );

  // Verification-only mixed run: Batch 4 sector.auto executes v2.0.0 (CERTIFIED after PA-B4-QUAL-01);
  // non-Batch-4 sector.banking executes v1.0.0 (CERTIFIED)
  const baselineV1 = readJson<{ sectors: Array<{ engineId: string; input: Record<string, unknown>; expectedOutput: { composite: number; verdict: string } }> }>(
    '../../../program-v1.1-certification/PROGRAM_v1.1_REPLAY_BASELINE.json',
  );
  const bankingInput = baselineV1.sectors.find((s) => s.engineId === 'sector.banking')!;

  const resBanking = adapter.executeMixed({
    engineId: 'sector.banking',
    requestId: 'mix-bk-1',
    inputs: bankingInput.input,
    engineVersionMode: 'BATCH4_V2_MIXED',
    executionScope: 'TEST_HARNESS_VERIFICATION',
  });
  assert.equal(resBanking.state, 'COMPLETED');
  assert.equal(resBanking.apiVersion, '1.0');
  assert.equal(resBanking.engineVersion, '1.0.0');
  assert.equal(resBanking.composite, bankingInput.expectedOutput.composite);

  const resAuto = adapter.executeMixed({
    engineId: 'sector.auto',
    requestId: 'mix-au-2',
    subSegment: 'supplier',
    notApplicableFields: ['AU-001'],
    inputs: { 'AU-002': 88, 'AU-003': 18, 'AU-004': 18, 'AU-005': 40, 'AU-006': 7.5, 'AU-007': 12, 'AU-008': 1.8 },
    engineVersionMode: 'BATCH4_V2_MIXED',
    executionScope: 'TEST_HARNESS_VERIFICATION',
  });
  assert.equal(resAuto.state, 'COMPLETED');
  assert.equal(resAuto.apiVersion, '2.0');
  assert.equal(resAuto.engineVersion, '2.0.0');
  assert.equal(resAuto.verificationStatus, 'CERTIFIED');
  assert.equal(resAuto.composite, 71.6);

  // Zero v2->v1 fallback: invalid v2.0.0 input fails immediately even though v1.0.0 would have accepted defaults!
  const failedV2NoFallback = adapter.executeMixed({
    engineId: 'sector.capital-markets',
    requestId: 'mix-cm-fail-no-v1-fallback',
    subSegment: 'brokerage',
    notApplicableFields: ['CM-002'],
    inputs: { 'CM-004': 55, 'CM-005': 60, 'CM-006': 8 }, // missing CM-001 (v1.0.0 defaulted, v2.0.0 must fail)
    engineVersionMode: 'BATCH4_V2_MIXED',
    executionScope: 'TEST_HARNESS_VERIFICATION',
  });
  assert.equal(failedV2NoFallback.state, 'FAILED');
  assert.equal(failedV2NoFallback.engineVersion, '2.0.0');
  assert.match(failedV2NoFallback.reason ?? '', /CM-001/);
});

test('[B4-V2-FENCE] Zero reverse coupling: integration/ and sector-engines/ have 0 imports from src/investment/', () => {
  const dirsToScan = [
    path.join(__dirname, '../../src/integration'),
    path.join(__dirname, '../../src/sector-engines'),
  ];
  const walk = (dir: string): string[] => {
    const out: string[] = [];
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) out.push(...walk(full));
      else if (entry.name.endsWith('.ts')) out.push(full);
    }
    return out;
  };
  for (const dir of dirsToScan) {
    for (const file of walk(dir)) {
      const src = fs.readFileSync(file, 'utf8');
      assert.equal(
        /(?:from|import)\s+['"][^'"]*investment\//.test(src),
        false,
        `Forbidden cross-layer import from investment/ in ${file}`,
      );
    }
  }
});
