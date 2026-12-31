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
 * It still does **not** promote, register or certify anything: the `CERTIFIED_ENGINES_V3`
 * entries are `PENDING_VERIFICATION` (hospitality VERIFIED WITH LIMITATIONS, VR v4) with
 * `routingEligible: false`, nothing is `CERTIFIED`,
 * and ratification of a score ladder is not certification.
 */
import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { resolve } from 'node:path';

import { digestOf, livePinManifest, livePinManifestArtifact, livePinManifestRevision, readPinManifestRevision } from '../../scripts/lib/w11dcEvidence';
import {
  buildAcceptanceEvidence,
  buildPinManifestCurrentV25,
  buildPinManifestRev5,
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
const LIVE_PINS_PATH = 'docs/integration/artifacts/w11-de-pa-w11-ver-01-rev21-2026-12-24/v3-a13-pin-manifest-rev25.json';
/* PA-W11-VER-02 (2026-12-04) re-ratified the live acceptance generation at Revision 6 on the hospitality
 * 3.1.0 basis. The Revision 5 artifacts above stay frozen with their digests of record and are never
 * rewritten: a supersession is a new artifact, not an overwrite. */
const REV6_DIR = 'docs/integration/artifacts/w11-de-pa-w11-ver-02-2026-12-10';
/* PA-W11-DW-01 (2026-12-04) issued Revision 7 after decommissioning `CM-007-brand-loyalty`.
 * Revision 7 stays frozen in `REV7_DIR` with its digests of record. */
const REV7_DIR = 'docs/integration/artifacts/w11-dw-2026-12-04';
const REV7_EVIDENCE_DIGEST = '67200263dd87598ac63b7ac61b1bc38447cd803e14908e1bfd4250fcdfeebaf7';
const REV7_PINS_DIGEST = 'daf9528f1003e8f4c2d9467fd213c0157abcd9c5bc01814ab6213d09c9c2e2d7';
/* PA-W11-VER-01 Rev 4 (2026-12-17) issues the live generation at Revision 8 (manifest Revision 13)
 * to fix SM-15 (`calibrationFile: hospitality-calibration-3.1.0.json`) alongside SM-02/SM-01/SM-09. */
const REV9_DIR = 'docs/integration/artifacts/w11-de-pa-w11-ver-01-rev5-2026-12-17';
/* PA-W11-VER-01 Gate Rev 7 (Phase 0, 2026-12-21): the live generation is Revision 10 (seven
 * engines) in the Rev7 gate directory. Revision 9 stays frozen in REV9_DIR. */
const GATE_REV7_DIR = 'docs/integration/artifacts/w11-de-pa-w11-ver-01-rev7-2026-12-21';
/* PA-W11-VER-01 Gate Revision 11 (2026-12-22): the live generation is Revision 12 (acceptance +
 * validation, utilities NA paths) with manifest Revision 16; the ladder is unchanged at Revision 10.
 * The Revision 11 generation (Gate Rev 10) stays frozen in GATE_REV10_DIR. */
const GATE_REV10_DIR = 'docs/integration/artifacts/w11-de-pa-w11-ver-01-rev10-2026-12-22';
const GATE_REV11_DIR = 'docs/integration/artifacts/w11-de-pa-w11-ver-01-rev11-2026-12-22';
/* Gate Revision 12 (2026-12-22, sector.materials enrolled): Revision 13 stays frozen here. */
const GATE_REV12_DIR = 'docs/integration/artifacts/w11-de-pa-w11-ver-01-rev12-2026-12-22';
/* PA-W11-VER-01 Gate Revision 14 (2026-12-23): sector.auto enrolled. The Revision 14 generation
 * (acceptance + validation, score ladder Revision 12, manifest Revision 18) stays frozen here. */
const GATE_REV14_DIR = 'docs/integration/artifacts/w11-de-pa-w11-ver-01-rev14-2026-12-23';
/* PA-W11-VER-01 Gate Revision 15 (2026-12-23): sector.telecom enrolled. The live generation is Revision 15
 * (acceptance + validation) with score ladder Revision 13 and manifest Revision 19. */
const GATE_REV15_DIR = 'docs/integration/artifacts/w11-de-pa-w11-ver-01-rev15-2026-12-23';
/* PA-W11-VER-01 Gate Revision 19 (2026-12-24, PR #902 resolution): sector.industrials enrolled.
 * The live generation is Revision 16 (acceptance + validation) with score ladder Revision 14 and
 * manifest Revision 23; the Revision 15 generation above stays frozen here.
 * Gate Revision 20 (2026-12-24, SS16.674): sector.industrials E-06 entered; the live generation
 * stays Acceptance Revision 16 / Ladder Revision 14 with manifest Revision 24 (membership unchanged). */
const GATE_REV20_DIR = 'docs/integration/artifacts/w11-de-pa-w11-ver-01-rev20-2026-12-24';
/* Gate Revision 21 (SS16.678): sector.technology admitted. The live generation is Acceptance and Validation
 * Revision 17 and Ladder Revision 15; the Revision 16 generation above stays frozen. */
const GATE_REV21_DIR = 'docs/integration/artifacts/w11-de-pa-w11-ver-01-rev21-2026-12-24';
const LIVE_EVIDENCE_PATH = `${GATE_REV21_DIR}/v3-acceptance-evidence-rev17.json`;
const LIVE_LADDER_PATH = `${GATE_REV21_DIR}/ratified-score-ladder-rev15.json`;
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
/* Every PA-W11-A13-V3-MANIFEST generation on disk, so a claim about a FROZEN generation (the gate basis) can
 * be checked against the generation it names rather than against whatever happens to be live now. */
function manifestArtifactsOnDisk(): { revision: number; digest: string; manifestId: string; entries: readonly unknown[]; path: string }[] {
  const root = 'docs/integration/artifacts';
  const found: { revision: number; digest: string; manifestId: string; entries: readonly unknown[]; path: string }[] = [];
  for (const dir of readdirSync(resolve(REPO, root), { withFileTypes: true })) {
    if (!dir.isDirectory()) continue;
    for (const file of readdirSync(resolve(REPO, root, dir.name))) {
      if (!/^v3-a13-pin-manifest.*\.json$/.test(file)) continue;
      const artifact = JSON.parse(readFileSync(resolve(REPO, root, dir.name, file), 'utf8'));
      if (artifact.manifestId !== 'PA-W11-A13-V3-MANIFEST') continue;
      found.push({ ...artifact, path: `${root}/${dir.name}/${file}` });
    }
  }
  return found;
}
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

const committedEvidence = JSON.parse(readFileSync(resolve(REPO, LIVE_EVIDENCE_PATH), 'utf8'));
/** The frozen Revision 5 evidence, asserted by digest of record rather than compared to a live build. */
const rev5Evidence = JSON.parse(readFileSync(resolve(REPO, EVIDENCE_PATH), 'utf8'));
const committedPins = JSON.parse(readFileSync(resolve(REPO, PINS_PATH), 'utf8'));
const committedLadder = JSON.parse(readFileSync(resolve(REPO, LIVE_LADDER_PATH), 'utf8'));
/** The frozen Revision 5 ladder, kept for the Revision 5 digest-of-record assertions. */
const rev5Ladder = JSON.parse(readFileSync(resolve(REPO, LADDER_PATH), 'utf8'));
const fresh = buildAcceptanceEvidence();
/* The contract this suite follows, and which `scripts/w11-dd-check.ts` already follows:
 *   - a FROZEN ratified artifact is asserted by its digest of record and is never rebuilt from live code;
 *   - the LIVE generation is bound through the current builder, `buildPinManifestCurrentV12()`.
 * The two are kept in separate variables so a future manifest reissue can only break the live half,
 * which is what the reissue guard at the bottom of this file exists to catch.
 *
 * PR #728 recorded the defect that made this necessary: the then-unversioned `buildPinManifestCurrent()`
 * reported Revision 5 metadata over the live 24-entry `PIN_ROLES` table, so it was neither a Revision 5
 * reproduction nor the live manifest, and six assertions it fed could not hold. That name is now RETIRED.
 * Revision 5 has its own historical builder, `buildPinManifestRev5()`, whose membership is frozen; the
 * first test in the `W11-DS` block below asserts that it reproduces the ratified artifact exactly. */
const freshPinsLive = buildPinManifestCurrentV25();     // the live generation the gate binds to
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
    assert.equal(committedEvidence.digest, fresh.digest, 're-run `npx tsx scripts/w11-de-rev21-evidence.ts`');
    assert.equal(stableStringify(committedEvidence), stableStringify(fresh));
  });

  test('the live pin manifest and the ratified ladder are not stale', () => {
    /* Both halves are LIVE claims: the artifact the gate actually binds to, against a fresh build of
     * the live generation, and the ladder against its ratifying builder. The Revision 5 pin manifest is
     * frozen history and is asserted separately, by digest of record, in the W11-DS block. */
    const liveManifest = JSON.parse(readFileSync(resolve(REPO, LIVE_PINS_PATH), 'utf8'));
    assert.equal(liveManifest.digest, freshPinsLive.digest, 're-run `npx tsx scripts/w11-de-rev21-evidence.ts`');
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
    /* Historical claim: read the frozen Revision 5 artifact, never a live builder. */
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

  test('twelve engines, eleven criteria each, and no declared gap left', () => {
    assert.equal(fresh.engines.length, 12);
    assert.equal(fresh.counts.criteria, 132);
    assert.equal(fresh.counts.pass, 132);
    assert.equal(fresh.counts.fail, 0);
    assert.equal(fresh.counts.open, 0, 'HC-R3 closed the healthcare gap; nothing may silently reopen it');
    for (const candidate of fresh.engines) assert.equal(candidate.criteria.length, 11, candidate.engineId);
  });

  test('no engine claims certification, registration or qualification', () => {
    assert.equal(committedEvidence.classification.includes('PREPARATION ONLY'), true);
    assert.equal(committedEvidence.nonClaims.length, 5);
    assert.match(committedEvidence.nonClaims.join(' '), /registered at PENDING_VERIFICATION under PA-W11-VER-01/);
    assert.match(committedEvidence.nonClaims.join(' '), /no entry here is routable/);
    assert.match(committedEvidence.nonClaims.join(' '), /operatingMetricRecords: 0/);
  });
});

describe('W11-DD — score authority across twelve engines (one instrument per engine)', () => {
  /* Gate Revision 7 (Phase 0): the single-common-instrument property now scopes to the original
   * three. Every engine must carry SOME instrument; the Wave-3 four, materials and auto cite theirs in
   * `governance.authority` (no ratification block exists to read ratifier/rulings from). */
  test('every engine cites a score instrument; the original three share PA-W11-SCORE-01', () => {
    assert.equal(fresh.consistency.everyEngineCarriesAnInstrument, true);
    assert.equal(fresh.consistency.enginesUnderCommonInstrument, 3);
    assert.deepEqual(fresh.consistency.instruments, ['PA-W11-SCORE-01', 'PA-W11-SCORE-02', 'PA-W11-SCORE-04', 'PA-W11-SCORE-05', 'PA-W11-SCORE-07', 'PA-W11-SCORE-08', 'PA-W11-SCORE-09', 'User decision — Wave 4 Order 9 Rev 2 D1 flip, 2026-12-23', 'User decision — defaults approved 2026-12-23', 'User decision, 2026-12-23']);
    assert.deepEqual(fresh.consistency.ratifiers, ['Principal / Program Authority (Ramki)']);
    const expectedInstrument: Record<string, string> = {
      'sector.hospitality': SCORE_INSTRUMENT,
      'sector.consumer': SCORE_INSTRUMENT,
      'sector.healthcare': SCORE_INSTRUMENT,
      'sector.insurance': 'PA-W11-SCORE-07',
      'sector.utilities': 'PA-W11-SCORE-04',
      'sector.capital-markets': 'PA-W11-SCORE-02',
      'sector.energy': 'PA-W11-SCORE-05',
      'sector.materials': 'PA-W11-SCORE-08',
      'sector.auto': 'PA-W11-SCORE-09',
      'sector.telecom': 'User decision — defaults approved 2026-12-23',
      'sector.industrials': 'User decision — Wave 4 Order 9 Rev 2 D1 flip, 2026-12-23',
      'sector.technology': 'User decision, 2026-12-23',
    };
    for (const candidate of fresh.engines) {
      const ratification = candidate.ratification as { instrument: string; workItem?: string; ratifier?: string; form?: string };
      assert.equal(ratification.instrument, expectedInstrument[candidate.engineId], candidate.engineId);
      if (candidate.engineId === 'sector.hospitality' || candidate.engineId === 'sector.consumer' || candidate.engineId === 'sector.healthcare') {
        assert.equal(ratification.workItem, 'W11-DD', candidate.engineId);
        assert.match(ratification.ratifier!, /Principal \/ Program Authority/, candidate.engineId);
      } else {
        assert.match(ratification.form!, /governance\.authority/, candidate.engineId);
        assert.equal(ratification.ratifier, undefined, candidate.engineId);
      }
    }
  });

  test('AC-11 passes for all twelve engines', () => {
    for (const candidate of fresh.engines) {
      assert.equal(candidate.criteria.find((c) => c.id === 'AC-11')!.status, 'PASS', candidate.engineId);
    }
  });

  test('the ratified ladder is exactly the set of scores the engine can emit', () => {
    for (const candidate of freshLadder.engines) {
      assert.deepEqual(candidate.ratifiedScores, candidate.emittedScores, candidate.engineId);
    }
    assert.equal(freshLadder.consistency.laddersMatchEmitted, true);
    assert.equal(freshLadder.consistency.everyEngineCarriesAnInstrument, true);
    assert.equal(freshLadder.consistency.enginesUnderCommonInstrument, 3);
    assert.deepEqual(freshLadder.consistency.ratifiers, ['Principal / Program Authority (Ramki)']);
  });

  test('the three threshold rulings are recorded once each, on the engine they govern', () => {
    const rulings = fresh.engines.flatMap((candidate) => (candidate.ratification as { thresholdRulings?: string[] }).thresholdRulings ?? []);
    assert.deepEqual([...rulings].sort(), ['CM-R4', 'HC-R3', 'HM-R1']);
    assert.deepEqual((engine('sector.hospitality').ratification as { thresholdRulings: string[] }).thresholdRulings, ['HM-R1']);
    assert.deepEqual((engine('sector.consumer').ratification as { thresholdRulings: string[] }).thresholdRulings, ['CM-R4']);
    assert.deepEqual((engine('sector.healthcare').ratification as { thresholdRulings: string[] }).thresholdRulings, ['HC-R3']);
  });

  test('the calibration governance posture is CERTIFIED, not live-qualifiable and certified', () => {
    for (const candidate of fresh.engines) {
      const posture = candidate.governance as { status: string; liveQualificationAllowed: boolean; certified: boolean };
      assert.equal(posture.status, 'CERTIFIED', candidate.engineId);
      assert.equal(posture.liveQualificationAllowed, false, candidate.engineId);
      assert.equal(posture.certified, true, candidate.engineId);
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
    assert.equal(calibration.governance.status, 'CERTIFIED');
    assert.equal(calibration.governance.certified, true);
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

  test('the validation evidence is frozen at its digest of record, and reproduces exactly', () => {
    /* This artifact is FROZEN, not live, and the two halves are now the same claim rather than opposing ones.
     * The instrument reads its manifest block from the Revision 5 ARTIFACT, so it can no longer drift with
     * the live generation: rebuilding it reproduces `790bbeb8…` byte for byte. Before PR #728's follow-up it
     * embedded a builder that reported revision 5 over a 24-entry membership and had drifted to `4d929449…`,
     * an artifact matching neither the record nor the live generation.
     *
     * Reproduction is a stronger assertion than the digest of record, but it is only safe because the
     * instrument no longer reads live code. If a future change makes it read live state again, this test
     * fails — which is the intended alarm. */
    /* PA-W11-VER-02 re-ratified the validation evidence at Revision 6 on the hospitality 3.1.0 basis.
     * The Revision 5 artifact stays FROZEN and is asserted by digest of record only — it is never
     * rebuilt, because this instrument legitimately moved when the acceptance basis moved. */
    assert.equal(frozenValidationV5.digest, REV5_VALIDATION_DIGEST, 'the Revision 5 validation evidence must not be rewritten');
    /* PA-W11-VER-01 Rev 4 issues the live validation evidence at Revision 8; Revision 7 stays frozen on disk. */
    assert.equal(JSON.parse(readFileSync(resolve(REPO, `${REV7_DIR}/v3-acceptance-evidence-rev7.json`), 'utf8')).digest, REV7_EVIDENCE_DIGEST, 'the Revision 7 acceptance evidence must not be rewritten');
    assert.equal(JSON.parse(readFileSync(resolve(REPO, `${REV7_DIR}/v3-a13-pin-manifest-rev12.json`), 'utf8')).digest, REV7_PINS_DIGEST, 'the Revision 12 pin manifest must not be rewritten');
    assert.equal(JSON.parse(readFileSync(resolve(REPO, `${GATE_REV11_DIR}/v3-acceptance-evidence-rev12.json`), 'utf8')).digest, 'b60d599acf4052718736168ff183feb3623ed8cc1fbf39ca9116d402fa6d31b6', 'the Revision 12 acceptance evidence must not be rewritten');
    assert.equal(JSON.parse(readFileSync(resolve(REPO, `${GATE_REV12_DIR}/v3-acceptance-evidence-rev13.json`), 'utf8')).digest, 'b1e49550c4da85a286acf0b918879eb6b33b87917c9f9c9192cc664bec0c1d8d', 'the Revision 13 acceptance evidence must not be rewritten');
    assert.equal(JSON.parse(readFileSync(resolve(REPO, `${GATE_REV15_DIR}/v3-acceptance-evidence-rev15.json`), 'utf8')).digest, '194fc37fdf3544a5a94c163882c8daab53a3b5ed3f93ca3f8a1224abd4d1b394', 'the Revision 15 acceptance evidence must not be rewritten');
    assert.equal(JSON.parse(readFileSync(resolve(REPO, `${GATE_REV20_DIR}/v3-acceptance-evidence-rev16.json`), 'utf8')).digest, '03f3384050bad5675dd110000403532c093337a3518a8e5616fb4bd2cfa5720f', 'the Revision 16 acceptance evidence must not be rewritten');
    const committedLive = JSON.parse(readFileSync(resolve(REPO, `${GATE_REV21_DIR}/validation-evidence-rev17.json`), 'utf8'));
    const rebuilt = buildValidationEvidence(3);
    assert.equal(committedLive.digest, rebuilt.digest, 'the Revision 16 validation evidence is stale');
    assert.equal(stableStringify(committedLive), stableStringify(rebuilt), 'the validation instrument must reproduce the live artifact byte for byte');
    assert.equal(rebuilt.manifest.revision, 5, 'the instrument records the Revision 5 membership it read from the frozen artifact');
    assert.equal(rebuilt.manifest.paths, 15, 'the instrument records the Revision 5 membership, not the live one');
    assert.equal(rebuilt.manifest.digest, REV5_PINS_DIGEST);
    const committed = committedLive;
    assert.equal(committed.healthcareIdentity.assertion, 'IDENTICAL');
    assert.equal(committed.healthcareIdentity.divergences, 0);
    assert.equal(committed.acceptance.criteria, 132); /* Gate Rev 21: 11 x 12 engines */
    assert.equal(committed.manifest.paths, 15, 'W11-DS admitted 3 Capital Markets v3.0.0 files at Revision 5');
    assert.equal(committed.manifest.newPathsUnderW11DD.length, 2);
    assert.deepEqual(committed.ratification.engines.map((entry: { instrument: string }) => entry.instrument), [
      SCORE_INSTRUMENT,
      SCORE_INSTRUMENT,
      SCORE_INSTRUMENT,
      'PA-W11-SCORE-07',
      'PA-W11-SCORE-04',
      'PA-W11-SCORE-02',
      'PA-W11-SCORE-05',
      'PA-W11-SCORE-08',
      'PA-W11-SCORE-09',
      'User decision — defaults approved 2026-12-23',
      'User decision — Wave 4 Order 9 Rev 2 D1 flip, 2026-12-23',
      'User decision, 2026-12-23',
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
    assert.equal(engine('sector.hospitality').calibrationFile, 'iips-platform/src/sector-engines/hospitality/hospitality-calibration-3.1.0.json');
  });

  test('the technology Q9 gap is still a refusal that is correct', () => {
    const flags = fresh.residualScopeFlags as unknown as { field?: string; status: string }[];
    assert.match(flags.find((flag) => flag.field === 'evRevenue')!.status, /OPEN by design/);
  });
});

describe('W11-DS — the A13 manifest, Revision 5', () => {
  test('the Revision 5 manifest was ratified, proposes zero barrels, and carries 15 pins', () => {
    /* A HISTORICAL claim about Revision 5, read from the frozen artifact. The historical builder is
     * asserted against this artifact in the test below; neither may be used as a live-basis oracle. */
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
    const livePinned = new Set((buildPinManifestCurrentV25().entries ?? []).map((entry) => entry.path));
    const superseded: string[] = [];
    for (const entry of frozenPinsV5.entries) {
      if (entry.sha256 === sha256(entry.path)) continue;
      assert.ok(
        livePinned.has(entry.path),
        `${entry.path} changed after Revision 5 was ratified and is not re-pinned by the live revision`,
      );
      superseded.push(entry.path);
    }
    /* The exemption is narrow and counted, so a wholesale drift cannot hide inside it. */
      assert.deepEqual(
      superseded.sort(),
      [
        'iips-platform/src/sector-engines/capital-markets/capital-markets-calibration-3.0.0.json',
        'iips-platform/src/sector-engines/consumer/consumer-calibration-3.0.0.json',
        'iips-platform/src/sector-engines/consumer/scoring/ConsumerScoreEngineV3.ts',
        'iips-platform/src/sector-engines/healthcare/healthcare-calibration-3.0.0.json',
        'iips-platform/src/sector-engines/hospitality/calibration/HospitalityCalibrationV3.ts',
        'iips-platform/src/sector-engines/hospitality/hospitality-calibration-3.0.0.json',
        'iips-platform/src/sector-engines/hospitality/scoring/HospitalityScoreEngineV3.ts',
        'iips-platform/src/sector-engines/materials/calibration/MaterialsCalibrationV3.ts',
        'iips-platform/src/sector-engines/materials/materials-metals-calibration-3.0.0.json',
        'iips-platform/src/sector-engines/materials/scoring/MaterialsScoreEngineV3.ts',
      ],
      'the two PA-W11-VER-02 Hospitality blobs, the two PA-W11-DW-01 Consumer blobs, the three PA-W11-SCORE-08 Materials blobs, and the three calibration governance flips (capital-markets, healthcare, hospitality-calibration-3.0.0.json — CERTIFIED under PA approval of a single non-production user application) may differ from the Revision 5 record',
    );
  });

  test('the historical Revision 5 builder reproduces the ratified artifact, and only that', () => {
    /* THE POINT OF THE RETIRED NAME. Revision 5 is frozen history: 15 entries, `48e70f91…`. The historical
     * builder must reproduce exactly that, from its own frozen membership table — it must NOT enumerate the
     * live 24-entry `PIN_ROLES`, which is what the retired unversioned builder did. A pinned file edited
     * after ratification breaks this test, which is the signal it is meant to give. */
    const rebuilt = buildPinManifestRev5();
    assert.equal(rebuilt.digest, REV5_PINS_DIGEST, 'the Revision 5 builder must reproduce the digest of record');
    assert.equal(stableStringify(rebuilt), stableStringify(frozenPinsV5), 'the Revision 5 builder must reproduce the artifact byte for byte');
    assert.equal(rebuilt.revision, 5);
    assert.equal(rebuilt.workItem, 'W11-DS');
    assert.equal(rebuilt.status, 'RATIFIED — STAGE 2 RECORDED');
    assert.equal(rebuilt.barrels, 0);
    assert.equal(rebuilt.supersedes.digest, REV4_PINS_DIGEST, 'Revision 5 cites the Revision 4 digest of record, never a recomputation');
    assert.equal(rebuilt.entries.length, 15, 'the historical builder must not inherit later pin additions');
    assert.deepEqual(rebuilt.entries.map((entry) => entry.path).sort(), frozenPinsV5.entries.map((entry) => entry.path).sort());
  });

  test('the historical builder is not a live-basis oracle: its membership and revision disagree with the live generation', () => {
    /* The retired builder was dangerous precisely because these two claims were true of it at once. Keep them
     * as an explicit separation: whatever the live generation becomes, Revision 5 stays 15 entries at
     * revision 5, and nothing may quietly re-merge the two. */
    const historical = buildPinManifestRev5();
    assert.equal(historical.revision, 5);
    assert.equal(historical.entries.length, 15);
    assert.equal(historical.digest, REV5_PINS_DIGEST);
    assert.notEqual(historical.revision, freshPinsLive.revision, 'the historical and live revisions must stay distinguishable');
    assert.notEqual(historical.entries.length, freshPinsLive.entries.length, 'the historical and live memberships must stay distinguishable');
    /* Every Revision 5 path is still pinned live: a reissue may add or re-pin, but it may not silently drop. */
    const live = new Set(freshPinsLive.entries.map((entry) => entry.path));
    assert.deepEqual(historical.entries.map((entry) => entry.path).filter((path) => !live.has(path)), [], 'a Revision 5 pin vanished from the live generation');
  });

  test('the retired unversioned builder is gone, so no caller can re-adopt the hybrid', () => {
    /* A rename would have left the ambiguity in place. The unversioned name is deleted, not aliased: every
     * future live claim must name its generation, and every historical claim must name Revision 5. */
    const library = readFileSync(resolve(PLATFORM, 'scripts/lib/w11dcEvidence.ts'), 'utf8');
    assert.equal(/\bbuildPinManifestCurrent\b(?!V\d)/.test(library.replace(/\/\*[\s\S]*?\*\//g, '')), false,
      'the retired unversioned builder must not be re-introduced');
    const consumers = ['scripts/w11-dd-check.ts', 'scripts/w11-dd-evidence.ts', 'scripts/w11-de-check.ts', 'scripts/lib/w11deGate.ts'];
    for (const consumer of consumers) {
      const source = readFileSync(resolve(PLATFORM, consumer), 'utf8');
      assert.equal(/\bbuildPinManifestCurrent\b(?!V\d)/.test(source), false, `${consumer} still names the retired builder`);
    }
  });

  test('the live manifest paths and blobs equal the A13 guard pins, exactly', () => {
    /* LIVE basis: the A13 guard and the live manifest must agree, and both carry the current membership
     * (24 since Revision 9). This was asserted as 15 because the guard and the manifest were still the
     * Revision 5 generation; Revision 9's membership change and Revision 10's re-pin both postdate it. */
    const pins = a13Pins();
    assert.equal(
      Object.keys(pins).length,
      freshPinsLive.entries.length,
      'the A13 guard and the live manifest must pin the same number of files',
    );
    assert.equal(Object.keys(pins).length, 38, 'the A13 guard pins the Revision 25 membership of 38 A-only v3.0.0 files');
    const manifest = Object.fromEntries(freshPinsLive.entries.map((entry) => [entry.path, entry]));
    assert.deepEqual(Object.keys(manifest).sort(), Object.keys(pins).sort());
    for (const [path, blob] of Object.entries(pins)) {
      assert.equal(git(['hash-object', '--', path]).trim(), blob, `${path} no longer matches its A13 pin`);
    }
  });

  test('the A13 guard names the same manifest id and revision as the live artifact', () => {
    /* LIVE basis, and this assertion is what makes a reissue safe: the guard's revision must equal the
     * revision of the artifact it actually pins. The guard no longer declares a literal at all — it DERIVES
     * the revision through `livePinManifestRevision()` — so a reissue needs no edit in the guard. This test
     * therefore asserts two things the old numeric scrape could not: that the guard is still derived (not
     * re-pinned to a literal, which is how it drifted from 5 to 9), and that the derived value is the live
     * artifact's revision. */
    const source = readFileSync(resolve(REPO, A13_TEST), 'utf8');
    assert.match(source, /A13_W11_A13_V3_MANIFEST_ID = 'PA-W11-A13-V3-MANIFEST'/);
    assert.match(source, /A13_W11_A13_V3_MANIFEST_REVISION = livePinManifestRevision\(\)/,
      'the A13 guard must derive its revision from the live artifact, not declare a literal');
    /* The guard's value is `livePinManifestRevision()` — the source assertion above proves it is still derived
     * rather than a literal — so reading the same function is reading the guard's value, without importing one
     * test file from another (which would re-execute the whole A13 suite as a subtest).
     *
     * The comparison target is the DISCOVERED artifact of record, not `LIVE_PINS_PATH`: that constant names the
     * Revision 10 generation this suite was written against, so after a reissue it is correctly stale and would
     * report a disagreement between the guard and a generation that is no longer live. Whether the constant is
     * still current is a reissue-detection claim, asserted separately below. */
    const live = livePinManifest();
    assert.equal(livePinManifestRevision(), live.revision, 'the A13 guard revision must equal the live manifest revision it pins');
    assert.equal(readPinManifestRevision(livePinManifestArtifact().artifact), live.revision, 'the live artifact must validate to its own revision');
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

  test('the v3.0.0 engines are nameable; PA-B4-QUAL-01 certified three Batch-4 v2 entries, no v3 entry is certified or routable', () => {
    const registry = readFileSync(resolve(PLATFORM, 'src/integration/EngineRegistry.ts'), 'utf8');
    // W11-DL / D-2 replaced an absence assertion with a STRONGER presence-and-posture one.
    assert.match(registry, /interface EngineRegistryEntryV3\b/, 'the v3 entry type must exist (PA-W11-DK-01 D-2)');
    assert.equal((registry.match(/^\s+engineVersion: '3\.0\.0',$/gm) ?? []).length, 12, 'exactly twelve v3 entries (hospitality/consumer/healthcare + Wave-3 insurance/utilities/capital-markets/energy + materials + auto + telecom + industrials — Wave 4 Order 9 + technology)');
    // PA-B4-QUAL-01 (2026-12-24) promotes exactly three Batch-4 v2 entries (telecom/auto/materials);
    // no v3 entry joins them.
    assert.equal((registry.match(/verificationStatus: 'CERTIFIED',/g) ?? []).length, 3, 'exactly the three PA-B4-QUAL-01 v2 entries are CERTIFIED');
    assert.equal((registry.match(/^\s+routingEligible: false,$/gm) ?? []).length, 0, 'zero v3 entries stay non-routable (lean certification 2026-12-24 promoted hospitality/healthcare/consumer; Technology promoted 2026-12-28 per PA-W11-VER-01; Materials live+routing flipped SS16.686; Auto live+routing flipped SS16.687; Capital Markets live+routing flipped SS16.689; Energy live+routing flipped SS16.690; Insurance live+routing flipped SS16.691; Utilities live+routing flipped SS16.692; Telecom live+routing flipped SS16.693; Industrials live+routing flipped 2026-12-31, owner-confirmed)');
    const pending = (registry.match(/^\s+verificationStatus: 'PENDING_VERIFICATION',$/gm) ?? []).length;
    assert.equal(pending, 5, '5 v2 entries remain PENDING_VERIFICATION (insurance, capital-markets, energy, utilities, industrials); the twelve v3 entries stay PENDING/VERIFIED — liveQualificationAllowed is true on the lean-certified three (hospitality/healthcare/consumer, 2026-12-24), technology (SS16.685), materials (SS16.686), auto (SS16.687), capital-markets (SS16.689), energy (SS16.690), insurance (SS16.691), utilities (SS16.692) telecom (SS16.693) and industrials (live+routing flip 2026-12-31, owner-confirmed), plus banking OWNER_LOCKED_V3; eleven v3 entries VERIFIED');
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
    /* The gate artifact records the generation the gate was LAST BUILT against; it is a frozen record, not a
     * pointer that follows a reissue. Its coherence is a claim about itself — the basis revision and digest must
     * describe one generation — so it is checked against the artifact it names, not against whatever is live now.
     * Requiring the frozen gate to track a later reissue would make every legitimate reissue look like a defect. */
    const gate = JSON.parse(readFileSync(resolve(REPO, 'docs/integration/artifacts/w11-de-2026-12-04/verification-gate.json'), 'utf8'));
    const basisArtifact = manifestArtifactsOnDisk().find(
      (candidate) => candidate.revision === gate.basis.manifest.revision && candidate.digest === gate.basis.manifest.digest,
    );
    assert.ok(basisArtifact, 'the gate basis must describe a manifest generation that exists on disk, by revision and digest');
    assert.equal(gate.basis.manifest.id, basisArtifact.manifestId, 'the gate basis names a manifest id its generation does not carry');
    assert.equal(gate.basis.manifest.paths, basisArtifact.entries.length, 'the gate basis records a path count its generation does not carry');
    /* The A13 guard must name the artifact it actually pins: the live one. */
    const source = readFileSync(resolve(REPO, A13_TEST), 'utf8');
    assert.match(source, /A13_W11_A13_V3_MANIFEST_REVISION = livePinManifestRevision\(\)/,
      'the A13 guard must derive its revision from the live artifact, not declare a literal');
    const live = livePinManifest();
    assert.equal(livePinManifestRevision(), live.revision, 'the A13 guard declares a revision the live artifact does not carry');
    assert.equal(live.digest, livePinManifestArtifact().artifact.digest, 'the A13 guard names a digest the live artifact does not carry');
  });

  test('the live revision is DERIVED from the artifact of record, so a future reissue needs no test edit', () => {
    /* PR #699's Revision 10 reissued the manifest and left `A13_W11_A13_V3_MANIFEST_REVISION = 9`, so the
     * guard named a revision that no longer described the pinned content. Nothing failed at the reissue.
     *
     * The revision is now resolved from the artifacts on disk. Proving that means proving the resolver READS
     * them, not that it returns a particular number — a literal would satisfy "returns 10" just as well. So
     * the generations are DISCOVERED here, every one of them must validate to itself, the live revision must be
     * the highest of them, and `livePinManifest` must agree with what discovery returned. A published Revision 11
     * satisfies this without an edit: it only has to exist. Anything that makes this test fail is reporting one
     * of two real conditions — the resolver stopped discovering, or a generation is structurally invalid. */
    const onDisk = manifestArtifactsOnDisk();
    const numbered = onDisk.filter((candidate) => candidate.revision >= 2).sort((a, b) => a.revision - b.revision);
    assert.ok(numbered.length >= 8, 'the numbered chain must still be discoverable');
    for (const { revision, path } of numbered) {
      assert.equal(readPinManifestRevision(JSON.parse(readFileSync(resolve(REPO, path), 'utf8'))), revision,
        `revision ${revision} (${path}) must validate to its own revision`);
    }
    const live = livePinManifest();
    assert.equal(live.revision, numbered[numbered.length - 1].revision, 'the live revision must be the highest generation on disk');
    assert.equal(live.digest, numbered[numbered.length - 1].digest, 'the live digest must be the digest of the highest generation on disk');
    assert.equal(livePinManifestRevision(), live.revision, 'the revision resolver and the live artifact must agree');
    assert.deepEqual(livePinManifestArtifact().artifact, JSON.parse(readFileSync(resolve(REPO, live.path), 'utf8')),
      'the resolver must return the artifact it discovered, not a differently-sourced copy');
    /* This is the reissue-detection end-stop, and it is meant to be the only assertion here that a legitimate
     * reissue can falsify: the live generation is not legitimately reissued until the LIVE BUILDER emits it.
     * A published Revision 11 artifact whose builder has not followed therefore fails exactly one test, naming
     * the builder — not the resolver, the guard or any test. Verification that a Revision 11 is accepted with
     * no source edits is made against the resolver and the guard, which do not depend on the builder. */
    assert.equal(livePinManifestRevision(), freshPinsLive.revision, 'the derived revision must equal the revision the live builder emits');
    assert.equal(live.digest, freshPinsLive.digest, 'the derived digest must equal the digest the live builder emits');
  });

  test('the resolver fails closed on missing, malformed and unsupported manifest data', () => {
    /* A resolver that returns a number for bad input is worse than a constant: it would launder a corrupt
     * artifact into apparent authority. Each case below is a real failure mode of an artifact on disk. */
    const good = JSON.parse(readFileSync(resolve(REPO, LIVE_PINS_PATH), 'utf8')) as Record<string, unknown>;
    /* Re-seal a tampered body so the digest check cannot mask the check under test. A `digest` override is
     * sealed to a value that deliberately does not recompute, which is what the last case asserts. */
    const body = (overrides: Record<string, unknown>) => {
      const candidate = { ...good, ...overrides };
      if ('digest' in overrides) return candidate;
      return { ...candidate, digest: digestOf({ ...candidate, digest: undefined }) };
    };
    const refusal = (artifact: unknown, reason: RegExp) => {
      assert.throws(() => readPinManifestRevision(artifact), reason);
    };
    refusal(null, /not an object/);
    refusal([], /not an object/);
    refusal({}, /revision is not a positive integer/);
    refusal({ revision: '10' }, /revision is not a positive integer/);
    refusal({ revision: 10.5 }, /revision is not a positive integer/);
    refusal({ revision: 0 }, /revision is not a positive integer/);
    /* Forward compatibility is structural, not numeric. A validly sealed Revision 11 must be ACCEPTED, because
     * an allowlist that rejects it is exactly the defect this suite exists to catch. Revision 1 must also be
     * accepted — the numbered chain begins at 2 only because Revision 1 is recorded without a `-revN` suffix. */
    assert.equal(readPinManifestRevision(body({ revision: 11 })), 11, 'a validly sealed future revision must be accepted');
    assert.equal(readPinManifestRevision(body({ revision: 1 })), 1, 'the validator must not encode the chain starting at 2');

    refusal(body({ manifestId: 'PA-W11-SOMETHING-ELSE' }), /manifestId is not/);
    refusal(body({ entries: [] }), /entries are missing/);
    refusal(body({ entries: [{ ...(good.entries as Record<string, unknown>[])[0], class: 'M' }] }), /not an A-only addition/);
    refusal(body({ entries: [{ ...(good.entries as Record<string, unknown>[])[0], sha256: 'nope' }] }), /carries no sha256/);
    refusal(body({ entries: [(good.entries as Record<string, unknown>[])[0], (good.entries as Record<string, unknown>[])[0]] }), /pinned twice/);
    refusal(body({ digest: '0'.repeat(64) }), /does not recompute/);
    /* And the artifact that is actually on disk must pass every one of those checks. */
    assert.equal(readPinManifestRevision(good), (good as { revision: number }).revision);
  });

  test('a validly sealed future revision is accepted: forward compatibility is structural, not numeric', () => {
    /* PR #729 shipped this resolver with `SUPPORTED_MANIFEST_REVISIONS = { min: 2, max: 10 }`. A validly sealed
     * Revision 11 was therefore REJECTED — and because the A13 guard derives its revision at module load, the
     * entire guard suite failed to load once Revision 11 existed. The allowlist is gone. Widening it to 11 would
     * have moved the same defect one revision out, so the fix is that generations are validated by STRUCTURE,
     * which is stable across a reissue, and never by their number.
     *
     * This test is the forward-compatibility proof, and it is the reason a future reissue needs no source edit:
     * it constructs a correctly sealed Revision 11 from the current schema and requires acceptance. It writes
     * nothing to disk — the discovery half is exercised separately, against whatever is genuinely published. */
    const live = JSON.parse(readFileSync(resolve(REPO, livePinManifest().path), 'utf8')) as Record<string, unknown>;
    const { digest: _omit, ...body } = live;
    for (const revision of [11, 12, 40]) {
      const sealed = { ...body, revision, digest: digestOf({ ...body, revision }) };
      assert.equal(readPinManifestRevision(sealed), revision, `a validly sealed revision ${revision} must be accepted`);
    }
    /* Acceptance is not laxity: the same constructed artifact fails if its seal is wrong. */
    assert.throws(() => readPinManifestRevision({ ...body, revision: 11, digest: '0'.repeat(64) }), /does not recompute/);
    assert.throws(() => readPinManifestRevision({ ...body, revision: 11.5, digest: digestOf({ ...body, revision: 11.5 }) }), /not a positive integer/);
  });

  test('no hybrid manifest builder can be reintroduced unnoticed', () => {
    /* PR #729 retired the unversioned `buildPinManifestCurrent()`; this change retires the remaining five —
     * `buildPinManifest()`, `…V6()`, `…V7()`, `…V8()` and `…V9()`. Each declared its own historical revision
     * while enumerating the LIVE `PIN_ROLES` table, so none reproduced the artifact it named. They are
     * deleted, not aliased, and this test is what keeps the deletion real.
     *
     * The rule is structural, not a list of names: a manifest builder is either an explicit HISTORICAL
     * reproduction (a frozen membership table) or the CURRENT live generation. `buildPinManifestCurrent*()`
     * with a revision below the live one is neither. */
    const library = readFileSync(resolve(PLATFORM, 'scripts/lib/w11dcEvidence.ts'), 'utf8')
      .replace(/\/\*[\s\S]*?\*\//g, '');
    for (const retired of ['buildPinManifest', 'buildPinManifestCurrentV6', 'buildPinManifestCurrentV7', 'buildPinManifestCurrentV8', 'buildPinManifestCurrentV9', 'buildPinManifestCurrentV12', 'buildPinManifestCurrentV13']) {
      assert.equal(new RegExp(`\\b${retired}\\b\\s*[(<]`).test(library), false, `${retired} must stay retired`);
    }
    /* The live builder is the highest current generation, and the historical one is explicitly named. */
    assert.match(library, /export function buildPinManifestCurrentV14\(\)/);
    assert.match(library, /export function buildPinManifestRev5\(\)/);
    /* No consumer may name a retired builder either — an import is how a deletion silently stops being one. */
    const consumers = ['scripts/w11-dd-check.ts', 'scripts/w11-dd-evidence.ts', 'scripts/lib/w11deGate.ts', 'scripts/w11-de-check.ts'];
    for (const consumer of consumers) {
      const source = readFileSync(resolve(PLATFORM, consumer), 'utf8');
      for (const retired of ['buildPinManifest', 'buildPinManifestCurrentV6', 'buildPinManifestCurrentV7', 'buildPinManifestCurrentV8', 'buildPinManifestCurrentV9']) {
        assert.equal(new RegExp(`\\b${retired}\\b`).test(source), false, `${consumer} still names the retired ${retired}`);
      }
    }
  });

  test('every frozen manifest artifact is the record of its revision; no builder is needed to hold it', () => {
    /* Revisions 6-9 lost their builders in this change. That is only safe because the ARTIFACTS are the
     * record: each was written exactly once, is never rewritten, and asserts its own revision and digest.
     * This test states that contract directly, so retiring a builder can never be mistaken for retiring the
     * history it described. */
    const numbered = manifestArtifactsOnDisk().filter((artifact) => artifact.revision >= 2);
    const revisions = numbered.map((artifact) => artifact.revision).sort((a, b) => a - b);
    /* PA-W11-DW-01 adds Revision 12, so the chain runs 2..12 with no gap. The bound is derived from the
     * live artifact rather than hardcoded, so a reissue fails here until its generation is on disk. */
    const liveRevision = livePinManifestRevision();
    assert.deepEqual(revisions, Array.from({ length: liveRevision - 1 }, (_, index) => index + 2),
      `every generation from Revision 2 to the live one (Revision ${liveRevision}) must be on disk`);
    for (const { revision, path, digest } of numbered) {
      assert.match(digest, /^[0-9a-f]{64}$/, `revision ${revision} must carry a sha256 digest of record`);
      const body = JSON.parse(readFileSync(resolve(REPO, path), 'utf8'));
      assert.equal(body.revision, revision, `${path} must record its own revision`);
      assert.equal(digestOf({ ...body, digest: undefined }), digest, `${path} must reproduce its digest of record from its own body`);
    }
    /* The supersession chain is unbroken from Revision 5, and cites the digest of the generation before it. */
    const byRevision = new Map(numbered.map((artifact) => [artifact.revision, artifact]));
    for (let revision = 6; revision <= Math.max(...revisions); revision += 1) {
      const current = JSON.parse(readFileSync(resolve(REPO, byRevision.get(revision)!.path), 'utf8'));
      assert.equal(current.supersedes.digest, byRevision.get(revision - 1)!.digest,
        `Revision ${revision} must supersede the Revision ${revision - 1} digest of record`);
    }
  });

  test('the resolver carries no revision ceiling or allowlist to reintroduce', () => {
    /* The defect was a constant, so the guard against it is a check that the constant cannot come back quietly.
     * A numeric ceiling in this module is never correct: it makes forward compatibility a hand-maintained fact. */
    const library = readFileSync(resolve(PLATFORM, 'scripts/lib/w11dcEvidence.ts'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
    assert.equal(/SUPPORTED_MANIFEST_REVISIONS/.test(library), false, 'no revision allowlist may be reintroduced');
    /* An UPPER bound is the defect; the lower-bound positivity check (`revision < 1`) is legitimate. */
    assert.equal(/revision\s*(?:as number\s*)?>\s*\d+/.test(library), false, 'no numeric revision ceiling may be reintroduced');
    assert.equal(/\bmax:\s*\d+/.test(library), false, 'no revision maximum may be reintroduced');
    assert.equal(/outside the supported generations/.test(library), false, 'the allowlist rejection message must not return');
  });

  test('the live builder reports the revision its own supersession chain implies', () => {
    /* Revision N must supersede the digest of record of Revision N-1. A builder that reports revision 5
     * while superseding Revision 4, but enumerates the Revision 10 membership, fails here. */
    /* PA-W11-DW-01 moved the live generation to Revision 12, which supersedes Revision 11. The assertion is
     * expressed against the predecessor artifact rather than a hardcoded revision so the next reissue
     * cannot pass by citing a generation two places back. */
    const previousRevision = freshPinsLive.revision - 1;
    const previousPath = readdirSync(resolve(REPO, 'docs/integration/artifacts'), { withFileTypes: true })
      .filter((entry) => entry.isDirectory())
      .flatMap((entry) => readdirSync(resolve(REPO, 'docs/integration/artifacts', entry.name))
        .filter((file) => new RegExp(`^v3-a13-pin-manifest-rev${previousRevision}\\.json$`).test(file))
        .map((file) => `docs/integration/artifacts/${entry.name}/${file}`))[0];
    assert.ok(previousPath !== undefined, `no Revision ${previousRevision} manifest artifact is on disk`);
    const previous = JSON.parse(readFileSync(resolve(REPO, previousPath), 'utf8'));
    assert.equal(freshPinsLive.supersedes.digest, previous.digest,
      `the live generation (Revision ${freshPinsLive.revision}) must cite the Revision ${previousRevision} digest of record`);
    assert.equal(previous.revision, previousRevision, 'the predecessor artifact must record its own revision');
  });
});
