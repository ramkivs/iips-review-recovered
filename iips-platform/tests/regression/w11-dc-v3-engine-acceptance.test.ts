/**
 * W11 v3.0.0 engine acceptance suite — guards the live evidence at Revision 3.
 *
 * `W11-C` built this suite against the Stage-1 world (30 criteria, one declared gap, a seven-path pin
 * proposal). `W11-DD` ratified the manifest, declared the healthcare calibration and made the three
 * engines cite one score-ratification instrument, so the suite now guards Revision 2:
 *   1. **The live evidence** (`artifacts/w11-dd-2026-12-04/`) — recomputed from the engines, so a stale
 *      artifact fails the build instead of certifying last week's code.
 *   2. **The behaviour** — discovered band boundaries, reachability, provenance, NA paths, renormalisation,
 *      the three defect closures, and behavioural identity of the data-driven healthcare engine against
 *      the pre-`W11-DD` inlined implementation.
 *   3. **The manifest** — nine paths at the ratified blobs, Stage 2 recorded, equal to the A13 guard's pins.
 *   4. **The history** — the `W11-C` artifacts are frozen snapshots and must still carry their digests.
 *
 * `W11-DL` (`PA-W11-DK-01`) moved the live generation to Revision 3: `D-2` created the v3 registry
 * entries, `D-3` removed `fcfYield` from the scored path and `D-4` split `peRatio` into its own
 * valuation family. The Revision 2 artifacts in `w11-dd-2026-12-04/` are FROZEN and digest-asserted.
 *
 * It still does **not** promote, register or certify anything: the three `CERTIFIED_ENGINES_V3`
 * entries are all `PENDING_VERIFICATION` with `routingEligible: false`, nothing is `CERTIFIED`,
 * and ratification of a score ladder is not certification.
 */
import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { resolve } from 'node:path';

import {
  buildAcceptanceEvidence,
  buildPinManifest,
  buildPinManifestCurrentV10,
  buildScoreLadder,
  buildValidationEvidence,
  healthcareIdentityGrid,
  legacyHealthcareScore,
  stableStringify,
  SCORE_INSTRUMENT,
} from '../../scripts/lib/w11dcEvidence';
import { HealthcareScoreEngineV3 } from '../../src/sector-engines/healthcare/scoring/HealthcareScoreEngineV3';
import { loadHealthcareCalibrationV3 } from '../../src/sector-engines/healthcare/calibration/HealthcareCalibrationV3';

const PLATFORM = resolve(__dirname, '../..');
const REPO = resolve(PLATFORM, '..');
/* W11-DL / PA-W11-DK-01: the live generation is Revision 3. The Revision 2 generation
 * in `w11-dd-2026-12-04/` stays frozen on disk and is asserted separately below. */
/* W11-DS moved the live generation to Revision 5. Revision 3 and Revision 4 stay on disk, frozen, and
 * are asserted by digest via REV3_PINS_DIGEST / REV4_PINS_DIGEST below. */
const ARTIFACT_DIR = 'docs/integration/artifacts/w11-ds-2026-12-08';
const EVIDENCE_PATH = `${ARTIFACT_DIR}/v3-acceptance-evidence-rev5.json`;
const PINS_PATH = `${ARTIFACT_DIR}/v3-a13-pin-manifest-rev5.json`;
const LADDER_PATH = `${ARTIFACT_DIR}/ratified-score-ladder-rev5.json`;
const VALIDATION_PATH = `${ARTIFACT_DIR}/validation-evidence-rev5.json`;
/* The LIVE generation the gate binds to. Kept beside the Revision 5 paths above so the migration from
 * "Revision 5 is live" to "Revision 5 is frozen, Revision 10 is live" is visible in one place. */
const LIVE_PINS_PATH = 'docs/integration/artifacts/pr-699-2026-12-10/v3-a13-pin-manifest-rev10.json';
/** Digest of record for the frozen Revision 5 pin manifest (written by W11-DS, superseded by W11-ED). */
const REV5_PINS_DIGEST = '48e70f91ddfb8f89fe987deaad04ebf276462e4e96201be0f7c646cf3f44aa9c';
/** Digest of record for the frozen Revision 5 validation evidence (written by W11-DD). */
const REV5_VALIDATION_DIGEST = '790bbeb8402abb6f47867edd383a1d296b08d3e7f45a968959b2fce12c7ae9d8';
const REV2_DIR = 'docs/integration/artifacts/w11-dd-2026-12-04';
const REV2_EVIDENCE_DIGEST = '41fedd6f678a510c7c3903153c4e2aab51bae95bfea9ef1761a01fda026bf447';
const REV2_PINS_DIGEST = '78b83cdb31d3d30116bcf4b3371524811f1f538c8bdedeccf2c768ac692c2807';
const REV3_DIR = 'docs/integration/artifacts/w11-dl-2026-12-07';
const REV3_PINS_DIGEST = 'e6f2f3bbb09d98edc6c02a026c902d0ad12ffb6b4a000285175e40d7cfed9b4b';
const REV4_DIR = 'docs/integration/artifacts/w11-do-2026-12-08';
const REV4_PINS_DIGEST = 'd55d7faf47be28cab2a7a81a24004beae30c91a9000054c115f8a0744b9888b9';
const FROZEN_EVIDENCE = 'docs/integration/artifacts/w11-dc-2026-12-04/v3-acceptance-evidence.json';
const FROZEN_PINS = 'docs/integration/artifacts/w11-dc-2026-12-04/v3-a13-pin-manifest.json';
const FROZEN_EVIDENCE_DIGEST = 'a6d3a307df06349da4b2c1d780176bb21ba9680e967ec1a3d45703ee88030f1f';
const FROZEN_PINS_DIGEST = 'efac5e8389e33b5f1677b04ab7aaed0d85043efd88c492525278d7a658d8ac40';
const A13_TEST = 'iips-platform/tests/regression/np12-n4-screen-producer.test.ts';
const A13_BASELINE = '5ca181c7564a063a01265efdfdc5996563888d49';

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

function a13Pins(): Record<string, string> {
  const source = readFileSync(resolve(REPO, A13_TEST), 'utf8');
  const match = source.match(/A13_W11_(?:DB_V3_ADDITIONS|A13_V3_MANIFEST)_PINS[^=]*=\s*Object\.freeze\(\{([\s\S]*?)\n\}\);/);
  assert.ok(match, 'the v3.0.0 manifest pins are missing from the A13 guard');
  const pins: Record<string, string> = {};
  for (const entry of match![1].matchAll(/'([^']+)':\s*'([0-9a-f]{40})'/g)) pins[entry[1]] = entry[2];
  return pins;
}

const committedEvidence = JSON.parse(readFileSync(resolve(REPO, EVIDENCE_PATH), 'utf8'));
const committedPins = JSON.parse(readFileSync(resolve(REPO, PINS_PATH), 'utf8'));
const committedLadder = JSON.parse(readFileSync(resolve(REPO, LADDER_PATH), 'utf8'));
const fresh = buildAcceptanceEvidence();
/* `buildPinManifestCurrent()` is the Revision 5 **builder**: it still emits Revision 5 metadata
 * (revision 5, supersedes Revision 4), but it enumerates entries from the live `PIN_ROLES` table, which
 * has grown to 24. It is therefore neither a faithful Revision 5 reproduction nor the live manifest, and
 * comparing it to either is what produced the six stale assertions this file previously carried.
 *
 * The contract this suite now follows, and which `scripts/w11-dd-check.ts` already follows:
 *   - a FROZEN ratified artifact is asserted by its digest of record and is never rebuilt from live code;
 *   - the LIVE generation is bound through the current builder, `buildPinManifestCurrentV10()`.
 * The two are kept in separate variables so a future manifest reissue can only break the live half,
 * which is what the reissue guard at the bottom of this file exists to catch. */
const freshPinsLive = buildPinManifestCurrentV10();     // the live generation the gate binds to
const freshLadder = buildScoreLadder();
/** The frozen Revision 5 pin manifest, as ratified and written to disk by W11-DS. */
const frozenPinsV5: {
  readonly revision: number; readonly status: string;
  readonly stage: { readonly stage1Proposed: boolean; readonly stage2Approved: boolean };
  readonly barrels: number; readonly digest: string;
  readonly supersedes: { readonly digest: string };
  readonly entries: readonly { readonly path: string; readonly sha256: string }[];
} = committedPins;
/** The frozen Revision 5 validation evidence, as ratified and written to disk by W11-DD. */
const frozenValidationV5: { readonly digest: string; readonly healthcareIdentity: { readonly assertion: string; readonly divergences: number }; readonly acceptance: { readonly criteria: number }; readonly manifest: { readonly paths: number; readonly newPathsUnderW11DD: readonly string[] }; readonly ratification: { readonly engines: readonly { readonly instrument: string }[] } } =
  JSON.parse(readFileSync(resolve(REPO, VALIDATION_PATH), 'utf8'));
const engine = (id: string) => fresh.engines.find((candidate) => candidate.engineId === id)!;
const criterion = (id: string, criterionId: string) => engine(id).criteria.find((c) => c.id === criterionId)!;

describe('W11-DD — the committed evidence is the evidence', () => {
  test('the evidence artifact is not stale: it equals a fresh build, byte for byte', () => {
    assert.equal(committedEvidence.digest, fresh.digest, 're-run `npx tsx scripts/w11-dd-evidence.ts`');
    assert.equal(stableStringify(committedEvidence), stableStringify(fresh));
  });

  test('the live pin manifest and the ratified ladder are not stale', () => {
    /* Both halves are LIVE claims: the artifact the gate actually binds to, against a fresh build of
     * the live generation, and the ladder against its ratifying builder. The Revision 5 pin manifest is
     * frozen history and is asserted separately, by digest of record, in the W11-DS block. */
    const liveManifest = JSON.parse(readFileSync(resolve(REPO, LIVE_PINS_PATH), 'utf8'));
    assert.equal(liveManifest.digest, freshPinsLive.digest, 're-run `npx tsx scripts/pr699-evidence.ts`');
    assert.equal(committedLadder.digest, freshLadder.digest);
  });

  test('the Revision 5 pin manifest is frozen at its digest of record', () => {
    /* Historical claim: Revision 5 was ratified and superseded. It is asserted, never rebuilt —
     * see `scripts/w11-dd-check.ts`, which treats the same artifact as frozen. */
    assert.equal(frozenPinsV5.digest, REV5_PINS_DIGEST);
    assert.equal(frozenPinsV5.revision, 5);
    assert.equal(frozenPinsV5.entries.length, 15);
  });

  test('Revision 5 supersedes the frozen Revision 4 generation rather than overwriting it', () => {
    assert.equal(fresh.revision, 3, 'the acceptance evidence is still the Revision 3 generation');
    /* Historical claim: read the frozen Revision 5 artifact. The builder still reports revision 5 but
     * enumerates the live pin table, so it cannot speak for what Revision 5 recorded. */
    assert.equal(frozenPinsV5.revision, 5, 'W11-DS moved the PIN MANIFEST to Revision 5 to admit G-3.Capital-Markets');
    // The Revision 5 manifest must cite the Revision 4 digest of record.
    assert.equal(frozenPinsV5.supersedes.digest, REV4_PINS_DIGEST);
    // Revision 4 stays on disk, unchanged, at its recorded digest.
    assert.equal(JSON.parse(readFileSync(resolve(REPO, `${REV4_DIR}/v3-a13-pin-manifest-rev4.json`), 'utf8')).digest, REV4_PINS_DIGEST);
    // Revision 3 and Revision 2 both stay on disk, unchanged, at their ratified digests.
    assert.equal(JSON.parse(readFileSync(resolve(REPO, `${REV3_DIR}/v3-a13-pin-manifest-rev3.json`), 'utf8')).digest, REV3_PINS_DIGEST);
    assert.equal(JSON.parse(readFileSync(resolve(REPO, `${REV2_DIR}/v3-acceptance-evidence.json`), 'utf8')).digest, REV2_EVIDENCE_DIGEST);
    assert.equal(JSON.parse(readFileSync(resolve(REPO, `${REV2_DIR}/v3-a13-pin-manifest-rev2.json`), 'utf8')).digest, REV2_PINS_DIGEST);
    // And the earliest frozen W11-C generation is still untouched.
    assert.equal(JSON.parse(readFileSync(resolve(REPO, FROZEN_EVIDENCE), 'utf8')).digest, FROZEN_EVIDENCE_DIGEST);
    assert.equal(JSON.parse(readFileSync(resolve(REPO, FROZEN_PINS), 'utf8')).digest, FROZEN_PINS_DIGEST);
  });

  test('three engines, eleven criteria each, and no declared gap left', () => {
    assert.equal(fresh.engines.length, 3);
    assert.equal(fresh.counts.criteria, 33);
    assert.equal(fresh.counts.pass, 33);
    assert.equal(fresh.counts.fail, 0);
    assert.equal(fresh.counts.open, 0, 'HC-R3 closed the healthcare gap; nothing may silently reopen it');
    for (const candidate of fresh.engines) assert.equal(candidate.criteria.length, 11, candidate.engineId);
  });

  test('no engine claims certification, registration or qualification', () => {
    assert.equal(committedEvidence.classification.includes('PREPARATION ONLY'), true);
    assert.equal(committedEvidence.nonClaims.length, 5);
    assert.match(committedEvidence.nonClaims.join(' '), /no EngineRegistryEntryV3 exists/);
    assert.match(committedEvidence.nonClaims.join(' '), /operatingMetricRecords: 0/);
  });
});

describe('W11-DD — one score-ratification authority across three engines', () => {
  test('every engine cites the same instrument, ratified by the same authority', () => {
    assert.equal(fresh.consistency.oneInstrumentAcrossAllEngines, true);
    assert.equal(fresh.consistency.oneRatifierAcrossAllEngines, true);
    assert.deepEqual(fresh.consistency.instruments, [SCORE_INSTRUMENT]);
    for (const candidate of fresh.engines) {
      const ratification = candidate.ratification as { instrument: string; workItem: string; ratifier: string };
      assert.equal(ratification.instrument, SCORE_INSTRUMENT, candidate.engineId);
      assert.equal(ratification.workItem, 'W11-DD', candidate.engineId);
      assert.match(ratification.ratifier, /Principal \/ Program Authority/, candidate.engineId);
    }
  });

  test('AC-11 passes for all three engines', () => {
    for (const candidate of fresh.engines) {
      assert.equal(candidate.criteria.find((c) => c.id === 'AC-11')!.status, 'PASS', candidate.engineId);
    }
  });

  test('the ratified ladder is exactly the set of scores the engine can emit', () => {
    for (const candidate of freshLadder.engines) {
      assert.deepEqual(candidate.ratifiedScores, candidate.emittedScores, candidate.engineId);
    }
    assert.equal(freshLadder.consistency.laddersMatchEmitted, true);
    assert.equal(freshLadder.consistency.oneInstrument, true);
    assert.equal(freshLadder.consistency.oneRatifier, true);
  });

  test('the three threshold rulings are recorded once each, on the engine they govern', () => {
    const rulings = fresh.engines.flatMap((candidate) => (candidate.ratification as { thresholdRulings: string[] }).thresholdRulings);
    assert.deepEqual([...rulings].sort(), ['CM-R4', 'HC-R3', 'HM-R1']);
    assert.deepEqual((engine('sector.hospitality').ratification as { thresholdRulings: string[] }).thresholdRulings, ['HM-R1']);
    assert.deepEqual((engine('sector.consumer').ratification as { thresholdRulings: string[] }).thresholdRulings, ['CM-R4']);
    assert.deepEqual((engine('sector.healthcare').ratification as { thresholdRulings: string[] }).thresholdRulings, ['HC-R3']);
  });

  test('ratification did not lift the verification posture', () => {
    for (const candidate of fresh.engines) {
      const posture = candidate.governance as { status: string; liveQualificationAllowed: boolean; certified: boolean };
      assert.equal(posture.status, 'PENDING_VERIFICATION', candidate.engineId);
      assert.equal(posture.liveQualificationAllowed, false, candidate.engineId);
      assert.equal(posture.certified, false, candidate.engineId);
    }
  });
});

describe('W11-DD — band boundaries are discovered from the engine, not re-implemented', () => {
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

  for (const [sector, calibrationFile] of [
    ['hospitality', 'iips-platform/src/sector-engines/hospitality/hospitality-calibration-1.0.0.json'],
    ['consumer', 'iips-platform/src/sector-engines/consumer/consumer-calibration-1.0.0.json'],
  ] as const) {
    test(`${sector}: the shared ladder is unchanged — v3.0.0 introduces no new score value`, () => {
      const v1 = JSON.parse(readFileSync(resolve(REPO, calibrationFile), 'utf8'));
      const v3 = JSON.parse(readFileSync(resolve(REPO, `iips-platform/src/sector-engines/${sector}/${sector}-calibration-3.0.0.json`), 'utf8'));
      const values = (profile: { bandScores: Record<string, (string | number)[][]> }) =>
        [...new Set(Object.values(profile.bandScores).flatMap((bands) => bands.map((b) => b[b.length - 1] as number)))].sort((a, b) => a - b);
      assert.deepEqual(values(v3), values(v1));
    });
  }

  test('healthcare: the declared ladder is the frozen v1.0.0 constant set', () => {
    assert.deepEqual(fresh.provenance['sector.healthcare'], [35, 40, 60, 70, 75, 90]);
    assert.deepEqual((loadHealthcareCalibrationV3().ratification as { ratifiedScores: number[] }).ratifiedScores, [35, 40, 60, 70, 75, 90]);
  });
});

describe('W11-DD — the healthcare engine is data-driven and behaviourally identical', () => {
    test('the calibration the engine reads is the one the manifest pins', () => {
    const calibration = loadHealthcareCalibrationV3();
    assert.equal(calibration.version, '3.0.0');
    assert.equal(calibration.governance.status, 'PENDING_VERIFICATION');
    assert.equal(calibration.governance.certified, false);
    assert.equal(Object.isFrozen(calibration), true);
    assert.ok(freshPinsLive.entries.some((entry) => entry.path.endsWith('healthcare-calibration-3.0.0.json')));
  });

  test('behaviour is identical to the pre-W11-DD inlined implementation across the boundary grid', () => {
    const identity = healthcareIdentityGrid();
    assert.equal(identity.divergences, 0, `first divergence at ${identity.firstDivergence}`);
    assert.ok(identity.checked > 20000, `identity must be proven over a real grid, not a sample of ${identity.checked}`);
    const engineV3 = new HealthcareScoreEngineV3();
    // One direct comparison, so the grid's answer cannot be the only thing standing between the two.
    const probe = { 'HC-001': 80, 'HC-004': 25, 'HC-007': 50, 'HC-012': 70 };
    const actual = engineV3.score(probe, 'PASS');
    assert.deepEqual(
      { pillars: actual.pillars, composite: actual.composite, notApplicable: [...actual.notApplicable] },
      legacyHealthcareScore(probe, 'PASS'),
    );
  });

  test('the validation evidence is committed and frozen at its digest of record', () => {
    /* This artifact is FROZEN, not live. `scripts/w11-dd-check.ts` names the same file
     * `frozenValidation` and asserts it is "unchanged from the frozen artifact", explicitly declining to
     * rebuild it: rebuilding would silently re-attribute W11-DD's measurements to whatever later work
     * changed the manifest. `buildValidationEvidence()` embeds the live manifest, so it has drifted from
     * this artifact by construction. Asserting the digest of record is therefore the correct contract,
     * and rebuilding here was the defect. */
    const committed = frozenValidationV5;
    assert.equal(committed.digest, REV5_VALIDATION_DIGEST, 'the Revision 5 validation evidence must not be rewritten');
    assert.equal(committed.healthcareIdentity.assertion, 'IDENTICAL');
    assert.equal(committed.healthcareIdentity.divergences, 0);
    assert.equal(committed.acceptance.criteria, 33);
    assert.equal(committed.manifest.paths, 15, 'W11-DS admitted 3 Capital Markets v3.0.0 files at Revision 5');
    assert.equal(committed.manifest.newPathsUnderW11DD.length, 2);
    assert.deepEqual(committed.ratification.engines.map((entry: { instrument: string }) => entry.instrument), [
      SCORE_INSTRUMENT,
      SCORE_INSTRUMENT,
      SCORE_INSTRUMENT,
    ]);
  });

  test('an undeclared band family is refused loudly rather than scored zero', () => {
    const calibration = loadHealthcareCalibrationV3();
    const broken = { ...calibration, bandScores: {} } as unknown as typeof calibration;
    assert.throws(() => new HealthcareScoreEngineV3(broken).score({ 'HC-001': 72 }, 'PASS'), /does not declare the band family/);
  });
});

describe('W11-DD — the three defect closures, re-measured', () => {
  test('hospitality: a 20 % margin scores 69 in v3.0.0, not the doubled 81 of v1.0.0', () => {
    const observation = engine('sector.hospitality').baseObservation as { pillars: Record<string, number> };
    assert.equal(observation.pillars.profitability, 69);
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
});

describe('W11-DD — NOT_APPLICABLE behaviour and weight tables', () => {
  test('hospitality: six pillar-removal paths renormalise, and all five business models sum to 1', () => {
    assert.equal(engine('sector.hospitality').notApplicablePaths.length, 6);
    for (const profile of engine('sector.hospitality').weightProfiles) assert.equal(profile.sum, 1, profile.profile);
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

describe('W11-DD — what the evidence refuses to bless', () => {
  test('the two consumer rows banded with unrelated families are still flagged, not approved', () => {
    const flags = fresh.residualScopeFlags as unknown as { field?: string; status: string }[];
    assert.match(flags.find((flag) => flag.field === 'fcfYield')!.status, /OUT OF W11-DB SCOPE/);
    assert.match(flags.find((flag) => flag.field === 'peRatio')!.issue, /P\/E below 1\.5x scores 90/);
  });

  test('the healthcare calibration gap is recorded as closed, not merely forgotten', () => {
    const flags = fresh.residualScopeFlags as unknown as { calibration?: string; status: string }[];
    const healthcare = flags.find((flag) => flag.calibration === 'declared')!;
    assert.match(healthcare.status, /CLOSED by W11-DD \/ HC-R3/);
    assert.equal(engine('sector.healthcare').calibrationFile, 'iips-platform/src/sector-engines/healthcare/healthcare-calibration-3.0.0.json');
  });

  test('the technology Q9 gap is still a refusal that is correct', () => {
    const flags = fresh.residualScopeFlags as unknown as { field?: string; status: string }[];
    assert.match(flags.find((flag) => flag.field === 'evRevenue')!.status, /OPEN by design/);
  });
});

describe('W11-DS — the A13 manifest, Revision 5', () => {
  test('the Revision 5 manifest was ratified, proposes zero barrels, and carries 15 pins', () => {
    /* A HISTORICAL claim about Revision 5. It must be read from the frozen artifact, not from a builder:
     * `buildPinManifestCurrent()` reports revision 5 but enumerates the live 24-entry pin table, so it
     * cannot answer "what did Revision 5 contain". The artifact can. */
    assert.equal(committedPins.manifestId, 'PA-W11-A13-V3-MANIFEST');
    assert.equal(frozenPinsV5.revision, 5);
    assert.equal(frozenPinsV5.status, 'RATIFIED — STAGE 2 RECORDED');
    assert.equal(frozenPinsV5.stage.stage1Proposed, true);
    assert.equal(frozenPinsV5.stage.stage2Approved, true);
    assert.equal(frozenPinsV5.barrels, 0);
    assert.equal(frozenPinsV5.entries.length, 15, 'Revision 5 carries 12 pins plus 3 Capital Markets additions');
    assert.equal(frozenPinsV5.entries.some((entry) => entry.path.endsWith('indexV3.ts')), false);
    /* The frozen artifact must still be reproducible from the live files it pins: those 15 files have
     * not changed, so a mismatch would mean a pinned file was edited after ratification. */
    for (const entry of frozenPinsV5.entries) assert.equal(entry.sha256, sha256(entry.path), `${entry.path} changed after Revision 5 was ratified`);
  });

  test('the live manifest paths and blobs equal the A13 guard pins, exactly', () => {
    /* LIVE basis: the A13 guard and the live manifest must agree, and both carry the current membership
     * (24 since Revision 9). This was asserted as 15 because the guard and the manifest were still the
     * Revision 5 generation; Revision 9's membership change and Revision 10's re-pin both postdate it. */
    const pins = a13Pins();
    assert.equal(Object.keys(pins).length, 24, 'the A13 guard pins the Revision 9 membership of 24 A-only v3.0.0 files');
    const manifest = Object.fromEntries(freshPinsLive.entries.map((entry) => [entry.path, entry]));
    assert.deepEqual(Object.keys(manifest).sort(), Object.keys(pins).sort());
    for (const [path, blob] of Object.entries(pins)) {
      assert.equal(git(['hash-object', '--', path]).trim(), blob, `${path} no longer matches its A13 pin`);
    }
  });

  test('the A13 guard names the same manifest id and revision as the live artifact', () => {
    /* LIVE basis, and this assertion is what makes a reissue safe: the guard's declared revision must
     * equal the revision of the artifact it actually pins. It previously hardcoded 5, so the guard went
     * on claiming Revision 5 through six later reissues — including one that changed a pinned blob. */
    const source = readFileSync(resolve(REPO, A13_TEST), 'utf8');
    assert.match(source, /A13_W11_A13_V3_MANIFEST_ID = 'PA-W11-A13-V3-MANIFEST'/);
    const declared = Number(/A13_W11_A13_V3_MANIFEST_REVISION = (\d+)/.exec(source)?.[1]);
    const live = JSON.parse(readFileSync(resolve(REPO, LIVE_PINS_PATH), 'utf8'));
    assert.equal(declared, live.revision, 'the A13 guard revision must equal the live manifest revision it pins');
  });

  test('each live manifest SHA-256 is the working-tree file it claims to pin', () => {
    for (const entry of freshPinsLive.entries) {
      assert.equal(entry.sha256, sha256(entry.path));
      assert.ok(entry.bytes > 0);
      assert.equal(entry.class, 'A');
      assert.match(entry.role, /\S/);
    }
  });

  test('every pinned v3.0.0 file remains an addition relative to the A13 baseline', () => {
    assert.equal(git(['rev-parse', `${A13_BASELINE}^{tree}`]).trim(), 'd428cdd6afa7f91ccf8f8301a312b35540ec2ca3');
    for (const entry of freshPinsLive.entries) {
      assert.equal(git(['ls-tree', A13_BASELINE, '--', entry.path]).trim(), '', `${entry.path} already exists at the baseline`);
    }
  });

  test('no indexV3.ts barrel exists anywhere under the engine tree', () => {
    const walk = (dir: string): string[] =>
      readdirSync(resolve(PLATFORM, dir), { withFileTypes: true }).flatMap((entry) =>
        entry.isDirectory() ? walk(`${dir}/${entry.name}`) : [`${dir}/${entry.name}`],
      );
    assert.deepEqual(walk('src/sector-engines').filter((path) => path.endsWith('indexV3.ts')), []);
  });
});

describe('W11-DD — layering and non-invasiveness', () => {
  test('no v3.0.0 file imports from the investment layer', () => {
    for (const entry of freshPinsLive.entries.filter((candidate) => candidate.path.endsWith('.ts'))) {
      const source = readFileSync(resolve(REPO, entry.path), 'utf8');
      assert.equal(/from '[^']*investment/.test(source), false, `${entry.path} imports the investment layer`);
    }
  });

  test('the v3.0.0 engines are nameable but none is certified or routable', () => {
    const registry = readFileSync(resolve(PLATFORM, 'src/integration/EngineRegistry.ts'), 'utf8');
    // W11-DL / D-2 replaced an absence assertion with a STRONGER presence-and-posture one.
    assert.match(registry, /interface EngineRegistryEntryV3\b/, 'the v3 entry type must exist (PA-W11-DK-01 D-2)');
    assert.equal((registry.match(/^\s+engineVersion: '3\.0\.0',$/gm) ?? []).length, 3, 'exactly three v3 entries');
    assert.equal(/verificationStatus: 'CERTIFIED'/.test(registry), false, 'no entry may be CERTIFIED');
    assert.equal((registry.match(/^\s+routingEligible: false,$/gm) ?? []).length, 3, 'no v3 entry may be routable');
    const pending = (registry.match(/^\s+verificationStatus: 'PENDING_VERIFICATION',$/gm) ?? []).length;
    assert.equal(pending, 11, '8 v2 + 3 v3, all PENDING_VERIFICATION');
  });

  test('no v1.0.0 file was touched by the ratification', () => {
    for (const path of [
      'iips-platform/src/sector-engines/healthcare/scoring/HealthcareScoreEngine.ts',
      'iips-platform/src/sector-engines/hospitality/scoring/HospitalityScoreEngine.ts',
      'iips-platform/src/sector-engines/consumer/scoring/ConsumerScoreEngine.ts',
      'iips-platform/src/sector-engines/healthcare/HealthcareEngine.ts',
    ]) {
      assert.equal(git(['diff', '--stat', A13_BASELINE, '--', path]).trim(), '', `${path} changed since the A13 baseline`);
    }
  });
});

describe('W11 — reissue guard: live bindings track the live revision', () => {
  /* The six stale assertions repaired under PR #699 all shared one cause: a test kept asserting a
   * revision number while the generation moved on underneath it. Nothing failed when the manifest was
   * reissued, so the drift was invisible until the assertions were finally read. These three tests make
   * a reissue that forgets its consumers fail immediately, at the reissue, rather than six revisions
   * later. They assert the *relationship* between the live artifact, the gate and the A13 guard — not a
   * revision number — so they keep working across every future reissue without editing. */

  test('the live pin manifest artifact is the one the live builder produces', () => {
    const live = JSON.parse(readFileSync(resolve(REPO, LIVE_PINS_PATH), 'utf8'));
    assert.equal(live.revision, freshPinsLive.revision, 'the live artifact and the live builder disagree on revision');
    assert.equal(live.digest, freshPinsLive.digest, 'the live artifact and the live builder disagree on digest');
    assert.equal(live.entries.length, freshPinsLive.entries.length, 'the live artifact and the live builder disagree on membership');
  });

  test('the gate basis and the A13 guard both name the live revision', () => {
    const live = JSON.parse(readFileSync(resolve(REPO, LIVE_PINS_PATH), 'utf8'));
    const gate = JSON.parse(readFileSync(resolve(REPO, 'docs/integration/artifacts/w11-de-2026-12-04/verification-gate.json'), 'utf8'));
    assert.equal(gate.basis.manifest.revision, live.revision, 'the gate binds a revision the live artifact does not carry');
    assert.equal(gate.basis.manifest.digest, live.digest, 'the gate binds a digest the live artifact does not carry');
    const source = readFileSync(resolve(REPO, A13_TEST), 'utf8');
    const declared = Number(/A13_W11_A13_V3_MANIFEST_REVISION = (\d+)/.exec(source)?.[1]);
    assert.equal(declared, live.revision, 'the A13 guard declares a revision the live artifact does not carry');
  });

  test('the live builder reports the revision its own supersession chain implies', () => {
    /* Revision N must supersede the digest of record of Revision N-1. A builder that reports revision 5
     * while superseding Revision 4, but enumerates the Revision 10 membership, fails here. */
    assert.equal(freshPinsLive.supersedes.workItem, 'W11-EQ', 'the live generation supersedes Revision 9 (W11-EQ)');
    const previous = JSON.parse(readFileSync(resolve(REPO, 'docs/integration/artifacts/w11-eq-2026-12-08/v3-a13-pin-manifest-rev9.json'), 'utf8'));
    assert.equal(freshPinsLive.supersedes.digest, previous.digest, 'the live generation must cite the Revision 9 digest of record');
  });
});
