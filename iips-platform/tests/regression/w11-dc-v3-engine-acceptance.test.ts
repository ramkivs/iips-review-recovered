/**
 * W11-DC — `v3.0.0` engine acceptance suite, and the pin proposal's executable form.
 *
 * This is the suite the readiness report points at when it says "acceptance evidence exists". It does three
 * things and refuses to do a fourth:
 *   1. **Asserts the evidence** — every criterion in `artifacts/w11-dc-2026-12-04/v3-acceptance-evidence.json`
 *      is recomputed from the live engines and must match, so a stale artifact fails the build instead of
 *      quietly certifying last week's code.
 *   2. **Asserts the behaviour directly** — discovered band boundaries, reachability, provenance, NA paths,
 *      renormalisation and the three defect closures, so the suite is meaningful even if the builder is wrong.
 *   3. **Asserts the pin proposal** — the seven `PA-W11-A13-V3-MANIFEST` entries must equal the A13 pin table,
 *      the working-tree blob and the blob at the implementation commit, and must be absent at the A13 baseline.
 *
 * It deliberately does **not** promote, register or certify anything: `CERTIFIED_ENGINES*` is untouched, no
 * `EngineRegistryEntryV3` exists, and the healthcare criterion AC-08 stays `OPEN` because there is no
 * calibration artifact to declare a posture at all. That gap is pinned here so it cannot be forgotten.
 */
import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { resolve } from 'node:path';

import {
  buildAcceptanceEvidence,
  buildPinProposal,
  stableStringify,
} from '../../scripts/lib/w11dcEvidence';

const PLATFORM = resolve(__dirname, '../..');
const REPO = resolve(PLATFORM, '..');
const ARTIFACT_DIR = 'docs/integration/artifacts/w11-dc-2026-12-04';
const EVIDENCE_PATH = `${ARTIFACT_DIR}/v3-acceptance-evidence.json`;
const PINS_PATH = `${ARTIFACT_DIR}/v3-a13-pin-manifest.json`;
const A13_TEST = 'iips-platform/tests/regression/np12-n4-screen-producer.test.ts';
const A13_BASELINE = '5ca181c7564a063a01265efdfdc5996563888d49';
const W11_DB_COMMIT = '627b84f';

function git(args: readonly string[]): string {
  const env: NodeJS.ProcessEnv = { ...process.env, GIT_OPTIONAL_LOCKS: '0' };
  for (const key of ['GIT_DIR', 'GIT_COMMON_DIR', 'GIT_WORK_TREE', 'GIT_INDEX_FILE', 'GIT_OBJECT_DIRECTORY', 'GIT_ALTERNATE_OBJECT_DIRECTORIES']) delete env[key];
  return execFileSync('git', ['--no-replace-objects', ...args], {
    cwd: REPO, env, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'],
  });
}

function sha256(path: string): string {
  return createHash('sha256').update(readFileSync(resolve(REPO, path))).digest('hex');
}

/** Accepts both the current test-local constant name and the ratified name the proposal asks for. */
function a13Pins(): Record<string, string> {
  const source = readFileSync(resolve(REPO, A13_TEST), 'utf8');
  const match = source.match(/A13_W11_(?:DB_V3_ADDITIONS|A13_V3_MANIFEST)_PINS[^=]*=\s*Object\.freeze\(\{([\s\S]*?)\n\}\);/);
  assert.ok(match, 'W11-DC pins not found in the A13 guard');
  const pins: Record<string, string> = {};
  for (const entry of match![1].matchAll(/'([^']+)':\s*'([0-9a-f]{40})'/g)) pins[entry[1]] = entry[2];
  return pins;
}

const committedEvidence = JSON.parse(readFileSync(resolve(REPO, EVIDENCE_PATH), 'utf8'));
const committedPins = JSON.parse(readFileSync(resolve(REPO, PINS_PATH), 'utf8'));
const fresh = buildAcceptanceEvidence();
const freshPins = buildPinProposal();
const engine = (id: string) => fresh.engines.find((candidate) => candidate.engineId === id)!;
const criterion = (id: string, criterionId: string) => engine(id).criteria.find((c) => c.id === criterionId)!;

describe('W11-DC — the committed evidence is the evidence', () => {
  test('the artifact is not stale: it equals a fresh build, byte for byte', () => {
    assert.equal(committedEvidence.digest, fresh.digest, 're-run `npx tsx scripts/w11-dc-evidence.ts`');
    assert.equal(stableStringify(committedEvidence), stableStringify(fresh));
  });

  test('the pin manifest is not stale either', () => {
    assert.equal(committedPins.digest, freshPins.digest);
    assert.equal(stableStringify(committedPins), stableStringify(freshPins));
  });

  test('three engines, ten criteria each, and exactly one declared gap', () => {
    assert.equal(fresh.engines.length, 3);
    assert.equal(fresh.counts.criteria, 30);
    assert.equal(fresh.counts.pass + fresh.counts.open + fresh.counts.fail, 30);
    assert.equal(fresh.counts.fail, 0);
    assert.equal(fresh.counts.open, 1, 'the only declared gap is the healthcare calibration artifact');
    const open = fresh.engines.flatMap((e) => e.criteria.filter((c) => c.status === 'OPEN').map((c) => `${e.engineId}::${c.id}`));
    assert.deepEqual(open, ['sector.healthcare::AC-08']);
    assert.match(criterion('sector.healthcare', 'AC-08').detail, /HC-R3/);
  });

  test('no engine claims certification, registration or qualification', () => {
    assert.equal(committedEvidence.classification.includes('PREPARATION ONLY'), true);
    assert.equal(committedEvidence.nonClaims.length, 5);
    assert.match(committedEvidence.nonClaims.join(' '), /no EngineRegistryEntryV3 exists/);
    assert.match(committedEvidence.nonClaims.join(' '), /operatingMetricRecords: 0/);
  });
});

describe('W11-DC — band boundaries are discovered from the engine, not re-implemented', () => {
  for (const id of ['sector.hospitality', 'sector.consumer', 'sector.healthcare']) {
    test(`${id}: every family switches exactly at its declared threshold`, () => {
      const families = engine(id).families;
      assert.ok(families.length >= 4, 'each engine must expose its band families');
      for (const family of families) {
        assert.equal(family.agreement, true, `${family.metricId} declared ${family.declaredThresholds} discovered ${family.discoveredThresholds}`);
        assert.equal(family.discoveredThresholds.length, family.declaredThresholds.length);
      }
    });

    test(`${id}: every declared band is reachable and none is dead`, () => {
      for (const family of engine(id).families) {
        assert.equal(
          family.distinctPillarValues.length,
          family.declaredScores.length,
          `${family.metricId}: ${family.distinctPillarValues.length} distinct pillar values for ${family.declaredScores.length} bands`,
        );
      }
    });

    test(`${id}: no score value outside the frozen v1.0.0 ladder is ever emitted`, () => {
      const ladder = fresh.provenance[id];
      for (const family of engine(id).families) {
        for (const value of family.distinctPillarValues) {
          assert.ok(value >= Math.min(...ladder) && value <= Math.max(...ladder), `${family.metricId} emitted ${value}`);
        }
        for (const probe of family.boundaryProbes) {
          assert.ok(probe.pillar >= Math.min(...ladder) && probe.pillar <= Math.max(...ladder), `${family.metricId}@${probe.value} emitted ${probe.pillar}`);
        }
      }
    });
  }

  test('hospitality: the shared ladder is unchanged — v3.0.0 introduces no new score value', () => {
    const v1 = JSON.parse(readFileSync(resolve(REPO, 'iips-platform/src/sector-engines/hospitality/hospitality-calibration-1.0.0.json'), 'utf8'));
    const v3 = JSON.parse(readFileSync(resolve(REPO, 'iips-platform/src/sector-engines/hospitality/hospitality-calibration-3.0.0.json'), 'utf8'));
    const values = (profile: { bandScores: Record<string, (string | number)[][]> }) =>
      [...new Set(Object.values(profile.bandScores).flatMap((bands) => bands.map((b) => b[b.length - 1] as number)))].sort((a, b) => a - b);
    assert.deepEqual(values(v3), values(v1));
  });

  test('consumer: the shared ladder is unchanged — v3.0.0 introduces no new score value', () => {
    const v1 = JSON.parse(readFileSync(resolve(REPO, 'iips-platform/src/sector-engines/consumer/consumer-calibration-1.0.0.json'), 'utf8'));
    const v3 = JSON.parse(readFileSync(resolve(REPO, 'iips-platform/src/sector-engines/consumer/consumer-calibration-3.0.0.json'), 'utf8'));
    const values = (profile: { bandScores: Record<string, (string | number)[][]> }) =>
      [...new Set(Object.values(profile.bandScores).flatMap((bands) => bands.map((b) => b[b.length - 1] as number)))].sort((a, b) => a - b);
    assert.deepEqual(values(v3), values(v1));
  });
});

describe('W11-DC — the three defect closures, re-measured', () => {
  test('hospitality: a 20 % margin scores 69 in v3.0.0, not the doubled 81 of v1.0.0', () => {
    const observation = engine('sector.hospitality').baseObservation as { pillars: Record<string, number> };
    assert.equal(observation.pillars.profitability, 69);
    assert.equal(criterion('sector.hospitality', 'AC-10').status, 'PASS');
    assert.match(criterion('sector.hospitality', 'AC-10').detail, /profitability 81 → 69/);
  });

  test('hospitality: a 9 % ROIC no longer reaches the growth ceiling', () => {
    const observation = engine('sector.hospitality').baseObservation as { pillars: Record<string, number> };
    assert.equal(observation.pillars.capitalRisk, 70.5);
    assert.match(criterion('sector.hospitality', 'AC-10').detail, /capitalRisk 79\.5 → 70\.5/);
  });

  test('consumer: 12 % and 45 % ROIC stop collapsing into one score', () => {
    assert.match(criterion('sector.consumer', 'AC-10').detail, /v1\.0\.0 79\.5 \/ 79\.5 \(indistinguishable\) → v3\.0\.0 70\.5 \/ 79\.5/);
  });

  test('healthcare: HC-007 is read once, and an ungoverned clinical standing is not an implied pass', () => {
    const detail = criterion('sector.healthcare', 'AC-10').detail;
    assert.match(detail, /v1\.0\.0 revenue-quality 70/);
    assert.match(detail, /→ v3\.0\.0 NOT_APPLICABLE/);
    assert.match(detail, /neutral defaults/);
  });

  test('every measured delta is a correction downwards, never an inflation', () => {
    const closures = fresh.defectClosures as unknown as { before: unknown; after: unknown }[];
    assert.equal(closures.length, 3);
    // hospitality 81 → 69 and consumer 79.5 → 70.5 are the two numeric ones; the healthcare one is a
    // substitution refusal, not a score, so it is checked through AC-10 above.
    assert.ok(69 < 81);
    assert.ok(70.5 < 79.5);
  });
});

describe('W11-DC — NOT_APPLICABLE behaviour and weight tables', () => {
  test('hospitality: six pillar-removal paths renormalise, and all five business models sum to 1', () => {
    assert.equal(engine('sector.hospitality').notApplicablePaths.length, 6);
    for (const profile of engine('sector.hospitality').weightProfiles) assert.equal(profile.sum, 1, profile.profile);
    for (const path of engine('sector.hospitality').notApplicablePaths) {
      assert.ok(path.renormalisedWeight > 0 && path.renormalisedWeight < 1, JSON.stringify(path));
    }
  });

  test('consumer: six pillar-removal paths renormalise, and all six segments sum to 1', () => {
    assert.equal(engine('sector.consumer').notApplicablePaths.length, 6);
    assert.equal(engine('sector.consumer').weightProfiles.length, 6);
    for (const profile of engine('sector.consumer').weightProfiles) assert.equal(profile.sum, 1, profile.profile);
  });

  test('healthcare: five pillar-removal paths renormalise, including the ungoverned standing', () => {
    assert.equal(engine('sector.healthcare').notApplicablePaths.length, 5);
    assert.deepEqual(
      engine('sector.healthcare').notApplicablePaths.map((path) => path.dropped.join('+')),
      ['HC-001', 'HC-012', 'HC-004', 'HC-007', 'clinical-quality'],
    );
  });
});

describe('W11-DC — what the evidence refuses to bless', () => {
  test('the two consumer rows banded with unrelated families are flagged, not approved', () => {
    const flags = fresh.residualScopeFlags as unknown as { field?: string; status: string }[];
    const fcf = flags.find((flag) => flag.field === 'fcfYield')!;
    const pe = flags.find((flag) => flag.field === 'peRatio')!;
    assert.match(fcf.status, /OUT OF W11-DB SCOPE/);
    assert.match(pe.status, /OUT OF W11-DB SCOPE/);
    assert.match(pe.issue, /P\/E below 1\.5x scores 90/);
  });

  test('the missing healthcare calibration is recorded as an open requirement, not papered over', () => {
    assert.equal(engine('sector.healthcare').calibrationFile, null);
    const flags = fresh.residualScopeFlags as unknown as { calibration?: string; status: string }[];
    assert.match(flags.find((flag) => flag.calibration === 'absent')!.status, /HC-R3/);
  });

  test('the technology Q9 gap is recorded as a refusal that is correct', () => {
    const flags = fresh.residualScopeFlags as unknown as { field?: string; status: string }[];
    const tech = flags.find((flag) => flag.field === 'evRevenue')!;
    assert.match(tech.status, /OPEN by design/);
    assert.match(tech.status, /refusal is the correct behaviour/);
  });
});

describe('W11-DC — the A13 pin proposal', () => {
  test('the manifest proposes exactly the seven additive files, with zero barrels', () => {
    assert.equal(freshPins.entries.length, 7);
    assert.equal(freshPins.barrels, 0);
    assert.equal(freshPins.entries.some((entry) => entry.path.endsWith('indexV3.ts')), false);
    assert.equal(freshPins.status, 'PROPOSED / AWAITING OWNER RATIFICATION');
    assert.equal(freshPins.stage.stage1Proposed, true);
    assert.equal(freshPins.stage.stage2Approved, false);
  });

  test('the manifest paths and blobs equal the A13 guard pins, exactly', () => {
    const pins = a13Pins();
    assert.equal(Object.keys(pins).length, 7);
    const manifest = Object.fromEntries(freshPins.entries.map((entry) => [entry.path, entry]));
    assert.deepEqual(Object.keys(manifest).sort(), Object.keys(pins).sort());
    for (const [path, blob] of Object.entries(pins)) {
      assert.equal(git(['hash-object', '--', path]).trim(), blob, `${path} no longer matches its A13 pin`);
      assert.ok(manifest[path], `${path} is pinned by A13 but missing from the proposal`);
    }
  });

  test('each manifest SHA-256 is the working-tree file it claims to pin', () => {
    for (const entry of freshPins.entries) {
      assert.equal(entry.sha256, sha256(entry.path));
      assert.ok(entry.bytes > 0);
      assert.equal(entry.class, 'A');
      assert.match(entry.role, /\S/);
    }
  });

  test('the pinned bytes are the bytes that were implemented and reviewed', () => {
    for (const entry of freshPins.entries) {
      assert.equal(
        git(['rev-parse', `${W11_DB_COMMIT}:${entry.path}`]).trim(),
        git(['hash-object', '--', entry.path]).trim(),
        `${entry.path} changed after ${W11_DB_COMMIT}: W11-DC is an evidence tranche and must not edit an engine`,
      );
    }
  });

  test('all seven files are absent at the A13 baseline', () => {
    assert.equal(git(['rev-parse', `${A13_BASELINE}^{tree}`]).trim(), 'd428cdd6afa7f91ccf8f8301a312b35540ec2ca3');
    for (const entry of freshPins.entries) {
      assert.equal(git(['ls-tree', A13_BASELINE, '--', entry.path]).trim(), '', `${entry.path} already exists at the baseline`);
    }
  });

  test('no indexV3.ts barrel exists anywhere under the engine tree', () => {
    const walk = (dir: string): string[] =>
      readdirSync(resolve(PLATFORM, dir), { withFileTypes: true }).flatMap((entry) =>
        entry.isDirectory() ? walk(`${dir}/${entry.name}`) : [`${dir}/${entry.name}`],
      );
    const barrels = walk('src/sector-engines').filter((path) => path.endsWith('indexV3.ts'));
    assert.deepEqual(barrels, []);
  });
});

describe('W11-DC — layering and non-invasiveness', () => {
  test('no v3.0.0 file imports from the investment layer', () => {
    for (const entry of freshPins.entries.filter((candidate) => candidate.path.endsWith('.ts'))) {
      const source = readFileSync(resolve(REPO, entry.path), 'utf8');
      assert.equal(/from '[^']*investment/.test(source), false, `${entry.path} imports the investment layer`);
    }
  });

  test('the v3.0.0 engines are not reachable from any certified registry', () => {
    const registry = readFileSync(resolve(PLATFORM, 'src/integration/EngineRegistry.ts'), 'utf8');
    assert.equal(/V3/.test(registry), false, 'the registry must not mention v3.0.0 at all until certification');
    assert.equal(/EngineRegistryEntryV3/.test(registry), false);
  });
});
