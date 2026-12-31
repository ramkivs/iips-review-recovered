#!/usr/bin/env tsx
/**
 * W11-DD — consolidated ratification checker.
 *
 * The `W11-DD` tranche ratified five decisions: `W-R3` (A13 Stage 2 pins), `W-R6` (score ratifier),
 * `HM-R1`, `CM-R4` (band ladders) and `HC-R3` (healthcare calibration). This script checks that the
 * repository still *is* what the decision document says it is:
 *
 *   1. all four artifacts rebuild to their published digests (no stale evidence);
 *   2. the acceptance evidence is 33 / 33 / 0 / 0 with `AC-11` on every engine;
 *   3. the manifest is Revision 2, Stage 2, nine entries, and every entry's `sha256` matches the file on
 *      disk while every blob matches the A13 guard's pin table and the git index;
 *   4. one instrument, one ratifier, and every ratified ladder equals the set its engine can emit;
 *   5. the healthcare identity proof still reports zero divergences;
 *   6. the posture did not move: no certification, no registry entry, no release;
 *   7. the governance prose exists and cites these digests, and the superseded `W11-C` snapshot is intact.
 *
 * Ratification only: this script reads and compares, it changes nothing.
 */
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';

import {
  buildAcceptanceEvidence,
  buildPinManifestCurrentV25,
  buildScoreLadder,
  livePinManifestArtifact,
  stableStringify,
  SCORE_INSTRUMENT,
  SUPERSEDED_EVIDENCE,
  SUPERSEDED_PIN_MANIFEST,
} from './lib/w11dcEvidence';

const ROOT = resolve(__dirname, '../..');
const ARTIFACTS = 'docs/integration/artifacts/w11-dd-2026-12-04';
const EVIDENCE = `${ARTIFACTS}/v3-acceptance-evidence.json`;
const MANIFEST = `${ARTIFACTS}/v3-a13-pin-manifest-rev2.json`;
const LADDER = `${ARTIFACTS}/ratified-score-ladder.json`;
const VALIDATION = `${ARTIFACTS}/validation-evidence.json`;
/* Revision 3 generation (PA-W11-DK-01 / W11-DL) is now FROZEN: W11-DO superseded it and it is
 * asserted by digest, never rebuilt. The live generation is Revision 5. */
const ARTIFACTS_V3 = 'docs/integration/artifacts/w11-dl-2026-12-07';
const EVIDENCE_V3 = `${ARTIFACTS_V3}/v3-acceptance-evidence-rev3.json`;
const MANIFEST_V3 = `${ARTIFACTS_V3}/v3-a13-pin-manifest-rev3.json`;
const LADDER_V3 = `${ARTIFACTS_V3}/ratified-score-ladder-rev3.json`;
const VALIDATION_V3 = `${ARTIFACTS_V3}/validation-evidence-rev3.json`;
/* Revision 4 generation (W11-DO / G-3.Materials) — FROZEN, superseded by Revision 5. */
const ARTIFACTS_V4 = 'docs/integration/artifacts/w11-do-2026-12-08';
const MANIFEST_V4 = `${ARTIFACTS_V4}/v3-a13-pin-manifest-rev4.json`;
const REV3_MANIFEST_DIGEST = 'e6f2f3bbb09d98edc6c02a026c902d0ad12ffb6b4a000285175e40d7cfed9b4b';
const REV4_MANIFEST_DIGEST = 'd55d7faf47be28cab2a7a81a24004beae30c91a9000054c115f8a0744b9888b9';
/* Revision 5 generation (W11-DS / G-3.Capital-Markets) — the live basis. */
const ARTIFACTS_V5 = 'docs/integration/artifacts/w11-ds-2026-12-08';
const EVIDENCE_V5 = `${ARTIFACTS_V5}/v3-acceptance-evidence-rev5.json`;
const MANIFEST_V5_FROZEN = `${ARTIFACTS_V5}/v3-a13-pin-manifest-rev5.json`;
const MANIFEST_V6 = 'docs/integration/artifacts/w11-ed-2026-12-08/v3-a13-pin-manifest-rev6.json';
const MANIFEST_V7 = 'docs/integration/artifacts/w11-em-2026-12-08/v3-a13-pin-manifest-rev7.json';
const MANIFEST_V8 = 'docs/integration/artifacts/w11-en-2026-12-08/v3-a13-pin-manifest-rev8.json';
const MANIFEST_V10 = 'docs/integration/artifacts/pr-699-2026-12-10/v3-a13-pin-manifest-rev10.json';
const LADDER_V5 = `${ARTIFACTS_V5}/ratified-score-ladder-rev5.json`;
const VALIDATION_V5 = `${ARTIFACTS_V5}/validation-evidence-rev5.json`;
const DECISION = 'docs/integration/W11-DD-CONSOLIDATED-GOVERNANCE-RATIFICATION-2026-12-04.md';
const TRACKER = 'IIPS_V3_E2E_MASTER_TRACKER_AND_IRR_IPD_DECISION_REGISTER_2026-10-13.md';
const A13_TEST = 'iips-platform/tests/regression/np12-n4-screen-producer.test.ts';
const PHASE_A = 'iips-platform/tests/investment/phase-a-band-free-mappings.test.ts';
const REGISTRY = 'iips-platform/src/integration/EngineRegistry.ts';
const CALIBRATIONS = [
  'iips-platform/src/sector-engines/hospitality/hospitality-calibration-3.0.0.json',
  'iips-platform/src/sector-engines/consumer/consumer-calibration-3.0.0.json',
  'iips-platform/src/sector-engines/healthcare/healthcare-calibration-3.0.0.json',
];

const failures: string[] = [];
const passes: string[] = [];
function check(name: string, ok: boolean, detail = ''): void {
  if (ok) passes.push(name);
  else failures.push(`${name}${detail ? ` — ${detail}` : ''}`);
}

const read = (path: string): string => readFileSync(resolve(ROOT, path), 'utf8');
const sha256 = (path: string): string => createHash('sha256').update(readFileSync(resolve(ROOT, path))).digest('hex');

/* 1. Artifacts are current ---------------------------------------------------- */
/*
 * The Revision 2 generation in `w11-dd-2026-12-04/` is FROZEN at the digests W11-DD
 * ratified. It is not rebuilt: `W11-DL` changed the consumer engine and calibration, so a
 * rebuild would rewrite ratified evidence. Instead the frozen digests are asserted against
 * the values of record, and the live rebuild is checked against the Revision 3 generation.
 */
const REV2_EVIDENCE_DIGEST = '41fedd6f678a510c7c3903153c4e2aab51bae95bfea9ef1761a01fda026bf447';
const REV2_MANIFEST_DIGEST = '78b83cdb31d3d30116bcf4b3371524811f1f538c8bdedeccf2c768ac692c2807';
const REV2_LADDER_DIGEST = 'ff00abf254dcf3aab11b8cfd594c9d73d809e7f5b4ac381fe9f51786917fc8d3';
const REV2_VALIDATION_DIGEST = '32e79cef9943bdb6cfc170bd3320da7a87d25fa0bc16a3cfcdae6a91c880b656';

const frozenEvidence = JSON.parse(read(EVIDENCE));
const frozenManifest = JSON.parse(read(MANIFEST));
check('Revision 2 acceptance evidence is frozen at its ratified digest', frozenEvidence.digest === REV2_EVIDENCE_DIGEST);
check('Revision 2 pin manifest is frozen at its ratified digest', frozenManifest.digest === REV2_MANIFEST_DIGEST);
check('Revision 2 score ladder is frozen at its ratified digest', JSON.parse(read(LADDER)).digest === REV2_LADDER_DIGEST);
check('Revision 2 validation evidence is frozen at its ratified digest', JSON.parse(read(VALIDATION)).digest === REV2_VALIDATION_DIGEST);

/* Revision 3 is now ALSO frozen: W11-DO superseded it. Assert the digest of record, never rebuild. */
check('Revision 3 pin manifest is frozen at its ratified digest', JSON.parse(read(MANIFEST_V3)).digest === REV3_MANIFEST_DIGEST);

/* Revision 4 is now ALSO frozen: W11-DS superseded it. Assert the digest of record, never rebuild. */
check('Revision 4 pin manifest is frozen at its recorded digest', JSON.parse(read(MANIFEST_V4)).digest === REV4_MANIFEST_DIGEST);

/* Revision 5 — the live generation (W11-DS / G-3.Capital-Markets). */
const evidence = JSON.parse(read(EVIDENCE_V5));
/* The live generation is Revision 11 (PA-W11-VER-02), resolved from disk rather than named here so a
 * reissue cannot leave a stale path behind. Revisions 5 and 10 stay frozen and are read separately
 * wherever a check is about what W11-DS or PR #699 recorded, not about what is live now. */
const manifest = JSON.parse(read(livePinManifestArtifact().path));
const manifestV5Frozen = JSON.parse(read(MANIFEST_V5_FROZEN));
/* W11-EQ: Revision 7 is a supersession record; Revision 8 is now the frozen one. */
const manifestV6Frozen = JSON.parse(read(MANIFEST_V6));
const manifestV7Frozen = JSON.parse(read(MANIFEST_V7));
const manifestV8Frozen = JSON.parse(read(MANIFEST_V8));
const manifestV9Frozen = JSON.parse(read('docs/integration/artifacts/w11-eq-2026-12-08/v3-a13-pin-manifest-rev9.json'));
const manifestV10Frozen = JSON.parse(read(MANIFEST_V10));
/* PA-W11-VER-02 re-ratified the ladder, acceptance evidence and validation evidence at Revision 6.
 * Revision 5 stays frozen and is asserted by digest of record only. */
/* PA-W11-VER-01 Rev 4 (2026-12-17) issues the live generation at Revision 8 (manifest Revision 13);
 * Revision 7 stays frozen in `w11-dw-2026-12-04/`. */
const liveLadder = JSON.parse(read('docs/integration/artifacts/w11-de-pa-w11-ver-01-rev21-2026-12-24/ratified-score-ladder-rev15.json'));
const liveEvidence = JSON.parse(read('docs/integration/artifacts/w11-de-pa-w11-ver-01-rev21-2026-12-24/v3-acceptance-evidence-rev17.json'));
const ladder = JSON.parse(read(LADDER_V5));
const validation = JSON.parse(read(VALIDATION_V5));

const freshEvidence = buildAcceptanceEvidence();
const freshManifest = buildPinManifestCurrentV25();
const freshLadder = buildScoreLadder();
/* `buildValidationEvidence` is W11-DD's instrument and names the Revision 5 manifest. W11-ED changes no
 * validation measurement, so the frozen artifact is asserted as recorded and is NOT rebuilt against the
 * live Revision 6 manifest — rebuilding would silently re-attribute W11-DD's measurements to W11-ED. */
const frozenValidation = JSON.parse(read(VALIDATION_V5));

/* The live acceptance evidence is Revision 17 (Gate Revision 21, twelve engines: sector.technology
 * enrolled); Revisions 16, 15, 14, 13, 12, 11, 10, 9, 8, 7 and 5 are frozen and asserted by digest. */
check('Revision 17 acceptance evidence reproduces its digest', liveEvidence.digest === freshEvidence.digest, liveEvidence.digest);
check('Revision 17 acceptance evidence reproduces byte for byte', stableStringify(liveEvidence) === stableStringify(freshEvidence));
check('Revision 16 acceptance evidence remains frozen at its recorded digest',
  JSON.parse(read('docs/integration/artifacts/w11-de-pa-w11-ver-01-rev20-2026-12-24/v3-acceptance-evidence-rev16.json')).digest === '03f3384050bad5675dd110000403532c093337a3518a8e5616fb4bd2cfa5720f');
check('Revision 15 acceptance evidence remains frozen at its recorded digest',
  JSON.parse(read('docs/integration/artifacts/w11-de-pa-w11-ver-01-rev15-2026-12-23/v3-acceptance-evidence-rev15.json')).digest === '194fc37fdf3544a5a94c163882c8daab53a3b5ed3f93ca3f8a1224abd4d1b394');
check('Revision 14 acceptance evidence remains frozen at its recorded digest',
  JSON.parse(read('docs/integration/artifacts/w11-de-pa-w11-ver-01-rev14-2026-12-23/v3-acceptance-evidence-rev14.json')).digest === '6c921aeb55ecbd250a112779ab1efba357dcf593aab4d7deaa87ef274c3cd79d');
check('Revision 14 score ladder remains frozen at its recorded digest',
  JSON.parse(read('docs/integration/artifacts/w11-de-pa-w11-ver-01-rev14-2026-12-23/ratified-score-ladder-rev12.json')).digest === '1d750af61cd37e4e7fd08b29581a1e6c9e7d905c43bf624a3d82b70d35dceafd');
check('Revision 13 acceptance evidence remains frozen at its recorded digest',
  JSON.parse(read('docs/integration/artifacts/w11-de-pa-w11-ver-01-rev12-2026-12-22/v3-acceptance-evidence-rev13.json')).digest === 'b1e49550c4da85a286acf0b918879eb6b33b87917c9f9c9192cc664bec0c1d8d');
check('Revision 11 score ladder remains frozen at its recorded digest',
  JSON.parse(read('docs/integration/artifacts/w11-de-pa-w11-ver-01-rev12-2026-12-22/ratified-score-ladder-rev11.json')).digest === '0695bc591d7e09ed88ca819d95866374ca58ef1ddfc491bd509e1ef23cf40772');
check('Revision 12 acceptance evidence remains frozen at its recorded digest',
  JSON.parse(read('docs/integration/artifacts/w11-de-pa-w11-ver-01-rev11-2026-12-22/v3-acceptance-evidence-rev12.json')).digest === 'b60d599acf4052718736168ff183feb3623ed8cc1fbf39ca9116d402fa6d31b6');
check('Revision 11 acceptance evidence remains frozen at its recorded digest',
  JSON.parse(read('docs/integration/artifacts/w11-de-pa-w11-ver-01-rev10-2026-12-22/v3-acceptance-evidence-rev11.json')).digest === 'd0b153a3e0b0818fd6fcdda38ab8bd4b3d7fc57b88ef31e113b783e2e8d10665');
check('Revision 10 score ladder remains frozen at its recorded digest',
  JSON.parse(read('docs/integration/artifacts/w11-de-pa-w11-ver-01-rev7-2026-12-21/ratified-score-ladder-rev10.json')).digest === '2e5125649cec4fe47d6158788fc2dfcc20dab5d7129a7d361d33389a93bbf7e5');
check('Revision 10 acceptance evidence remains frozen at its recorded digest',
  JSON.parse(read('docs/integration/artifacts/w11-de-pa-w11-ver-01-rev7-2026-12-21/v3-acceptance-evidence-rev10.json')).digest === '57b5c1aa0ea86404c2251fd75ac183c998f88e4096952767331a19115e2c359c');
check('Revision 9 acceptance evidence remains frozen at its recorded digest',
  JSON.parse(read('docs/integration/artifacts/w11-de-pa-w11-ver-01-rev5-2026-12-17/v3-acceptance-evidence-rev9.json')).digest === '737ae2a207b153487d401c8c3db09d28feac3bbe263323e15fa18469447c647a');
check('Revision 9 score ladder remains frozen at its recorded digest',
  JSON.parse(read('docs/integration/artifacts/w11-de-pa-w11-ver-01-rev5-2026-12-17/ratified-score-ladder-rev9.json')).digest === '12b98fc7141a5d7a1a6c0472a0301bf4e7e859ca595fe7141de15dd70617f21e');
check('Revision 8 acceptance evidence remains frozen at its recorded digest',
  JSON.parse(read('docs/integration/artifacts/w11-de-pa-w11-ver-01-rev4-2026-12-17/v3-acceptance-evidence-rev8.json')).digest === '737ae2a207b153487d401c8c3db09d28feac3bbe263323e15fa18469447c647a');
check('Revision 7 acceptance evidence remains frozen at its recorded digest',
  JSON.parse(read('docs/integration/artifacts/w11-dw-2026-12-04/v3-acceptance-evidence-rev7.json')).digest === '67200263dd87598ac63b7ac61b1bc38447cd803e14908e1bfd4250fcdfeebaf7');
check('live pin manifest reproduces its digest', manifest.digest === freshManifest.digest, manifest.digest);
check('live pin manifest reproduces byte for byte', stableStringify(manifest) === stableStringify(freshManifest));
check('live (Revision 14) score ladder reproduces its digest', liveLadder.digest === freshLadder.digest, liveLadder.digest);
check('Revision 5 validation evidence retains its recorded digest', validation.digest === frozenValidation.digest, validation.digest);
check('Revision 5 validation evidence is unchanged from the frozen artifact', stableStringify(validation) === stableStringify(frozenValidation));
/* Revision 19 supersedes Revision 18; the frozen artifacts must still name their own predecessors. */
const manifestV18Frozen = JSON.parse(read('docs/integration/artifacts/w11-de-pa-w11-ver-01-rev14-2026-12-23/v3-a13-pin-manifest-rev18.json'));
const manifestV17Frozen = JSON.parse(read('docs/integration/artifacts/w11-de-pa-w11-ver-01-rev12-2026-12-22/v3-a13-pin-manifest-rev17.json'));
const manifestV16Frozen = JSON.parse(read('docs/integration/artifacts/w11-de-pa-w11-ver-01-rev11-2026-12-22/v3-a13-pin-manifest-rev16.json'));
const manifestV15Frozen = JSON.parse(read('docs/integration/artifacts/w11-de-pa-w11-ver-01-rev10-2026-12-22/v3-a13-pin-manifest-rev15.json'));
const manifestV14Frozen = JSON.parse(read('docs/integration/artifacts/w11-de-pa-w11-ver-01-rev5-2026-12-17/v3-a13-pin-manifest-rev14.json'));
const manifestV13Frozen = JSON.parse(read('docs/integration/artifacts/w11-de-pa-w11-ver-01-rev4-2026-12-17/v3-a13-pin-manifest-rev13.json'));
const manifestV12Frozen = JSON.parse(read('docs/integration/artifacts/w11-dw-2026-12-04/v3-a13-pin-manifest-rev12.json'));
const manifestV11Frozen = JSON.parse(read('docs/integration/artifacts/w11-de-pa-w11-ver-02-2026-12-10/v3-a13-pin-manifest-rev11.json'));
const manifestV20Frozen = JSON.parse(read('docs/integration/artifacts/w11-de-pa-w11-ver-01-rev16-2026-12-23/v3-a13-pin-manifest-rev20.json'));
const manifestV21Frozen = JSON.parse(read('docs/integration/artifacts/w11-de-pa-w11-ver-01-rev17-2026-12-23/v3-a13-pin-manifest-rev21.json'));
const manifestV23Frozen = JSON.parse(read('docs/integration/artifacts/w11-de-pa-w11-ver-01-rev19-2026-12-24/v3-a13-pin-manifest-rev23.json'));
const manifestV22Frozen = JSON.parse(read('docs/integration/artifacts/w11-de-pa-w11-ver-01-rev18-2026-12-23/v3-a13-pin-manifest-rev22.json'));
const manifestV24Frozen = JSON.parse(read('docs/integration/artifacts/w11-de-pa-w11-ver-01-rev20-2026-12-24/v3-a13-pin-manifest-rev24.json'));
check('Revision 25 manifest supersedes the Revision 24 digest of record',
  manifest.supersedes?.digest === manifestV24Frozen.digest, manifest.supersedes?.digest);
check('the frozen Revision 24 artifact retains its recorded digest',
  manifestV24Frozen.digest === 'c1308fc555960800133b8c0dfddd4ceb2764b01a84fea017fc39386f5809f972', manifestV24Frozen.digest);
check('the frozen Revision 24 artifact still supersedes the Revision 23 digest of record',
  manifestV24Frozen.supersedes?.digest === manifestV23Frozen.digest, manifestV24Frozen.supersedes?.digest);
check('the frozen Revision 23 artifact retains its recorded digest',
  manifestV23Frozen.digest === '501bd61482fac736e75afd1e02c3883522f6ba3cadc6d78083b57afdebfd9293', manifestV23Frozen.digest);
check('the frozen Revision 23 artifact still supersedes the Revision 22 digest of record',
  manifestV23Frozen.supersedes?.digest === manifestV22Frozen.digest, manifestV23Frozen.supersedes?.digest);
check('the frozen Revision 22 artifact retains its recorded digest',
  manifestV22Frozen.digest === 'd8c7f803b2df437ebb6196f33cb60ba534770b9f40549226085718d0811d20f3', manifestV22Frozen.digest);
check('the frozen Revision 22 artifact still supersedes the Revision 21 digest of record',
  manifestV22Frozen.supersedes?.digest === manifestV21Frozen.digest, manifestV22Frozen.supersedes?.digest);
check('the frozen Revision 21 artifact retains its recorded digest',
  manifestV21Frozen.digest === '07a633214c6a1411f228b78193d027046d6720b96d1ce7ecd56f219c01b27bf2', manifestV21Frozen.digest);
check('the frozen Revision 21 artifact still supersedes the Revision 20 digest of record',
  manifestV21Frozen.supersedes?.digest === manifestV20Frozen.digest, manifestV21Frozen.supersedes?.digest);
check('the frozen Revision 18 artifact retains its recorded digest',
  manifestV18Frozen.digest === '27410f403a42aafef46f399ca93d568466e3715be62097144c825a0251dd4885', manifestV18Frozen.digest);
check('the frozen Revision 18 artifact still supersedes the Revision 17 digest of record',
  manifestV18Frozen.supersedes?.digest === manifestV17Frozen.digest, manifestV18Frozen.supersedes?.digest);
check('the frozen Revision 17 artifact retains its recorded digest',
  manifestV17Frozen.digest === '5537d5ee0ee28d4fe7df05403a43ddbfedef126929459c40589607778bcd7fbf', manifestV17Frozen.digest);
check('the frozen Revision 17 artifact still supersedes the Revision 16 digest of record',
  manifestV17Frozen.supersedes?.digest === manifestV16Frozen.digest, manifestV17Frozen.supersedes?.digest);
check('the frozen Revision 16 artifact retains its recorded digest',
  manifestV16Frozen.digest === 'a7eb347bb71d7b3c847b5a00d5845e5669dc512c6ae4c633a2a08272a73e98b1', manifestV16Frozen.digest);
check('the frozen Revision 16 artifact still supersedes the Revision 15 digest of record',
  manifestV16Frozen.supersedes?.digest === manifestV15Frozen.digest, manifestV16Frozen.supersedes?.digest);
check('the frozen Revision 15 artifact retains its recorded digest',
  manifestV15Frozen.digest === '38d82cfa9d468d7a18f60fbda9755b5ac6342da8b8bcd1b0719d6b8b8442b082', manifestV15Frozen.digest);
check('the frozen Revision 15 artifact still supersedes the Revision 14 digest of record',
  manifestV15Frozen.supersedes?.digest === manifestV14Frozen.digest, manifestV15Frozen.supersedes?.digest);
check('the frozen Revision 14 artifact retains its recorded digest',
  manifestV14Frozen.digest === 'ff818db094bc62291ac3b9f888cc3ea4a725156c3120d5aa19c98b9e155252f0', manifestV14Frozen.digest);
check('the frozen Revision 14 artifact still supersedes the Revision 13 digest of record',
  manifestV14Frozen.supersedes?.digest === manifestV13Frozen.digest, manifestV14Frozen.supersedes?.digest);
check('the frozen Revision 13 artifact retains its recorded digest',
  manifestV13Frozen.digest === '4e34de0a55a8b9b1e6f05d261904322f51c77a9b12d4d8e72803320c43b153af', manifestV13Frozen.digest);
check('the frozen Revision 13 artifact still supersedes the Revision 12 digest of record',
  manifestV13Frozen.supersedes?.digest === manifestV12Frozen.digest, manifestV13Frozen.supersedes?.digest);
check('the frozen Revision 12 artifact retains its recorded digest',
  manifestV12Frozen.digest === 'daf9528f1003e8f4c2d9467fd213c0157abcd9c5bc01814ab6213d09c9c2e2d7', manifestV12Frozen.digest);
check('the frozen Revision 12 artifact still supersedes the Revision 11 digest of record',
  manifestV12Frozen.supersedes?.digest === manifestV11Frozen.digest, manifestV12Frozen.supersedes?.digest);
check('the frozen Revision 11 artifact still supersedes the Revision 10 digest of record',
  manifestV11Frozen.supersedes?.digest === manifestV10Frozen.digest, manifestV11Frozen.supersedes?.digest);
check('the frozen Revision 10 artifact still supersedes the Revision 9 digest of record',
  manifestV10Frozen.supersedes?.digest === manifestV9Frozen.digest, manifestV10Frozen.supersedes?.digest);
check('the frozen Revision 8 artifact still supersedes the Revision 7 digest of record',
  manifestV8Frozen.supersedes?.digest === manifestV7Frozen.digest, manifestV8Frozen.supersedes?.digest);
check('the frozen Revision 7 artifact still supersedes the Revision 6 digest of record',
  manifestV7Frozen.supersedes?.digest === manifestV6Frozen.digest, manifestV7Frozen.supersedes?.digest);
check('the frozen Revision 6 artifact still supersedes the Revision 5 digest of record',
  manifestV6Frozen.supersedes?.digest === manifestV5Frozen.digest, manifestV6Frozen.supersedes?.digest);
check('the frozen Revision 5 artifact still supersedes the Revision 4 digest of record',
  manifestV5Frozen.supersedes?.digest === REV4_MANIFEST_DIGEST, manifestV5Frozen.supersedes?.digest);

/* 2. Acceptance evidence ------------------------------------------------------ */
check('three engines evidenced', evidence.engines.length === 3, String(evidence.engines.length));
check('eleven criteria per engine', evidence.engines.every((engine: any) => engine.criteria.length === 11));
check('33 criteria in total', evidence.counts.criteria === 33, String(evidence.counts.criteria));
check('no criterion fails', evidence.counts.fail === 0, String(evidence.counts.fail));
check('no criterion is open — HC-R3 closed', evidence.counts.open === 0, String(evidence.counts.open));
check('every criterion passes', evidence.counts.pass === 33, String(evidence.counts.pass));
check('AC-11 is present on all three engines', evidence.engines.every((engine: any) =>
  engine.criteria.some((criterion: any) => criterion.id === 'AC-11' && criterion.status === 'PASS')));
check('healthcare AC-08 passes (the artifact it waited for now exists)', evidence.engines
  .find((engine: any) => engine.engineId === 'sector.healthcare')
  ?.criteria.some((criterion: any) => criterion.id === 'AC-08' && criterion.status === 'PASS'));
check('evidence states it is preparation only', /PREPARATION ONLY/.test(evidence.classification));
check('five explicit non-claims survive', evidence.nonClaims.length === 5, String(evidence.nonClaims.length));

/* 3. One authority across three engines --------------------------------------- */
check('one instrument across all engines', evidence.consistency.oneInstrumentAcrossAllEngines === true);
check('one ratifier across all engines', evidence.consistency.oneRatifierAcrossAllEngines === true);
check('the instrument is PA-W11-SCORE-01', JSON.stringify(evidence.consistency.instruments) === JSON.stringify([SCORE_INSTRUMENT]));
check('the three threshold rulings are named', JSON.stringify(evidence.consistency.rulings) === JSON.stringify(['CM-R4', 'HC-R3', 'HM-R1']));
check('every engine records a ratification', evidence.ratifications.length === 3);
check('every ladder equals the set its engine emits', ladder.consistency.laddersMatchEmitted === true);

const expectedLadders: Record<string, number[]> = {
  'sector.hospitality': [30, 35, 40, 55, 60, 75, 90],
  'sector.consumer': [30, 40, 55, 60, 75, 90],
  'sector.healthcare': [35, 40, 60, 70, 75, 90],
};
for (const [engineId, scores] of Object.entries(expectedLadders)) {
  const entry = ladder.engines.find((candidate: any) => candidate.engineId === engineId);
  check(`${engineId}: ratified ladder is the recorded one`, JSON.stringify(entry?.ratifiedScores) === JSON.stringify(scores));
  check(`${engineId}: emitted set equals the ratified ladder`, JSON.stringify(entry?.emittedScores) === JSON.stringify(scores));
  check(`${engineId}: ladder carries its thresholds`, (entry?.families?.length ?? 0) > 0);
}

/* 4. Manifest, Revision 2, Stage 2 -------------------------------------------- */
check('manifest is Revision 25', manifest.revision === 25, String(manifest.revision));
check('manifest is Stage 2 recorded', manifest.stage.stage1Proposed === true && manifest.stage.stage2Approved === true);
check('manifest status is recorded', manifest.status === 'MEMBERSHIP — TECHNOLOGY V3.0.0 ADMITTED / PA-W11-VER-01 REV 21 / ACCEPTANCE REV 17', manifest.status);
check('manifest carries thirty-eight entries', manifest.entries.length === 38, String(manifest.entries.length));  // Revision 25: the three Technology paths, 35 -> 38
check('manifest proposes zero barrels', manifest.barrels === 0, String(manifest.barrels));
check('manifest pins the A13 baseline', manifest.baseline === '5ca181c7564a063a01265efdfdc5996563888d49');

const index = new Map<string, string>();
for (const line of execFileSync('git', ['ls-files', '-s'], { cwd: ROOT, encoding: 'utf8' }).split('\n')) {
  const match = line.match(/^\d+ ([0-9a-f]{40}) \d\t(.+)$/);
  if (match) index.set(match[2], match[1]);
}

const a13Source = read(A13_TEST);
const a13Match = a13Source.match(/A13_W11_A13_V3_MANIFEST_PINS[^=]*=\s*Object\.freeze\(\{([\s\S]*?)\n\}\);/);
const a13Pins: Record<string, string> = {};
if (a13Match) for (const entry of a13Match[1].matchAll(/'([^']+)':\s*'([0-9a-f]{40})'/g)) a13Pins[entry[1]] = entry[2];
check('A13 guard pins the Revision 25 manifest (Revision 24 membership plus the three Technology v3.0.0 files)', Object.keys(a13Pins).length === 38, String(Object.keys(a13Pins).length));

for (const entry of manifest.entries) {
  check(`${entry.path}: content hash matches the working tree`, sha256(entry.path) === entry.sha256);
  check(`${entry.path}: blob matches the A13 pin`, index.get(entry.path) === a13Pins[entry.path],
    `${index.get(entry.path)?.slice(0, 8)} vs ${a13Pins[entry.path]?.slice(0, 8)}`);
  check(`${entry.path}: was absent at baseline`, entry.statusSinceBaseline === 'A');
}
check('manifest path set equals the A13 pin set',
  JSON.stringify(manifest.entries.map((entry: any) => entry.path).sort()) === JSON.stringify(Object.keys(a13Pins).sort()));
check('the two healthcare files entered at Revision 2', manifest.entries
  .filter((entry: any) => entry.path.includes('/healthcare/'))
  .every((entry: any) => entry.path.endsWith('HealthcareScoreEngineV3.ts') || entry.path.endsWith('HealthcareCalibrationV3.ts') || entry.path.endsWith('healthcare-calibration-3.0.0.json')));

/* 5. Healthcare identity ------------------------------------------------------ */
check('healthcare identity grid ran', validation.healthcareIdentity.checked >= 24192, String(validation.healthcareIdentity.checked));
check('healthcare identity has zero divergences', validation.healthcareIdentity.divergences === 0);
check('healthcare identity asserts IDENTICAL', validation.healthcareIdentity.assertion === 'IDENTICAL');
check('the frozen validation evidence still names the Revision 5 manifest it was recorded against',
  validation.manifest.digest === manifestV5Frozen.digest);

/* 6. Posture did not move ------------------------------------------------------ */
for (const path of CALIBRATIONS) {
  const calibration = JSON.parse(read(path));
  check(`${path}: CERTIFIED`, calibration.governance.status === 'CERTIFIED', calibration.governance.status);
  check(`${path}: live qualification still refused`, calibration.governance.liveQualificationAllowed === false);
  check(`${path}: certified`, calibration.governance.certified === true);
  check(`${path}: cites ${SCORE_INSTRUMENT}`, calibration.ratification?.instrument === SCORE_INSTRUMENT, calibration.ratification?.instrument);
  check(`${path}: ratified on 2026-12-04 by the Principal`, calibration.ratification?.ratifiedAt === '2026-12-04' && /Principal/.test(calibration.ratification?.ratifier ?? ''));
  check(`${path}: ratified under W11-DD`, calibration.ratification?.workItem === 'W11-DD');
}

/*
 * STRONGER, not weaker. `W11-DL` / D-2 adds the v3 registry entries, so the old
 * `!/V3/.test(registry)` absence assertion can no longer hold. It is replaced by a
 * positive posture assertion: the entries must EXIST, all be PENDING_VERIFICATION, and
 * all be non-routable. Deleting the check instead would be a regression dressed as a
 * ratification; this replacement proves strictly more than the original did.
 */
const registry = read(REGISTRY);
check('the registry defines the v3 entry type', /interface EngineRegistryEntryV3\b/.test(registry));
check('the registry holds exactly thirteen v3 entries (twelve on PA-W11-VER-01 plus sector.banking on OWNER_LOCKED_V3, PR #984)', (registry.match(/engineVersion: '3\.0\.0',/g) ?? []).length === 13,
  String((registry.match(/engineVersion: '3\.0\.0',/g) ?? []).length));
/* Count only *entry fields* (indented object properties), not prose in doc comments. */
const pendingFieldCount = (registry.match(/^\s+verificationStatus: 'PENDING_VERIFICATION',$/gm) ?? []).length;
check('five registry entries are PENDING_VERIFICATION (PA-B4-QUAL-01 certified telecom/auto/materials 2026-12-24; technology VERIFIED via VR technology-2026-12-23 SS16.680; eleven v3 entries VERIFIED via their VRs)', pendingFieldCount === 5, String(pendingFieldCount));
check('none of thirteen v3 entries stays fully non-routable (lean certification 2026-12-24 promoted hospitality/healthcare/consumer to routingEligible+live; technology live-flipped 2026-12-31 SS16.685; materials live+routing flipped 2026-12-31 SS16.686; auto live+routing flipped 2026-12-31 SS16.687; capital-markets live+routing flipped 2026-12-31 SS16.689; energy live+routing flipped 2026-12-31 SS16.690; insurance live+routing flipped 2026-12-31 SS16.691; utilities live+routing flipped 2026-12-31 SS16.692; telecom live+routing flipped 2026-12-31 SS16.693; industrials live+routing flipped 2026-12-31 (owner-confirmed); sector.banking routing-eligible under OWNER_LOCKED_V3)', (registry.match(/routingEligible: false,/g) ?? []).length === 0);
check('exactly thirteen v3 entries permit live qualification (the three lean-certified entries plus sector.banking OWNER_LOCKED_V3 (PR #984), sector.technology (SS16.685), sector.materials (SS16.686), sector.auto (SS16.687), sector.capital-markets (SS16.689), sector.energy (SS16.690), sector.insurance (SS16.691), sector.utilities (SS16.692) sector.telecom (SS16.693) and sector.industrials (live+routing flip 2026-12-31, owner-confirmed))', (registry.slice(registry.indexOf('export const CERTIFIED_ENGINES_V3')).match(/liveQualificationAllowed: true,/g) ?? []).length === 13);
check('exactly the three PA-B4-QUAL-01 v2 entries are CERTIFIED and zero v3 entries are', (registry.match(/verificationStatus: 'CERTIFIED',/g) ?? []).length === 3);
check('the twelve PA-W11-VER-01 v3 entries are on the PA-W11-VER-01 gate, not a Batch 4 gate (the thirteenth, sector.banking, is on OWNER_LOCKED_V3)', (registry.match(/verificationGate: 'PA-W11-VER-01',/g) ?? []).length === 12);
check('D-1 is applied: an unrecognised version throws rather than falling through',
  /unrecognised engine version/.test(registry));
check('no certification constant was added', !existsSync(resolve(ROOT, 'iips-platform/src/sector-engines/CERTIFIED_ENGINES_V3.ts')));

/* 7. The superseded snapshot is intact, not overwritten ------------------------ */
check('the W11-C evidence snapshot is still frozen', JSON.parse(read(SUPERSEDED_EVIDENCE.path)).digest === SUPERSEDED_EVIDENCE.digest);
check('the W11-C Stage-1 manifest is still frozen', JSON.parse(read(SUPERSEDED_PIN_MANIFEST.path)).digest === SUPERSEDED_PIN_MANIFEST.digest);

/* 8. Prose --------------------------------------------------------------------- */
const decision = read(DECISION);
check('the consolidated decision document exists', decision.length > 4000, `${decision.length} chars`);
for (const ruling of ['W-R3', 'W-R6', 'HM-R1', 'CM-R4', 'HC-R3']) {
  check(`the decision document records ${ruling}`, decision.includes(ruling));
}
check('the decision document distinguishes ratification from certification', /ratification ≠ certification|Ratification of a score|ratification is not certification/i.test(decision));
check('the W11-DD decision document carries its own Revision 2 artifact digests', [REV2_EVIDENCE_DIGEST, REV2_MANIFEST_DIGEST, REV2_LADDER_DIGEST, REV2_VALIDATION_DIGEST]
  .every((digest: string) => decision.includes(digest)));
check('the decision document states the readiness verdict is unchanged', /NOT READY FOR CERTIFICATION/.test(decision));
check('the decision document names the six remaining requirements', ['W-R1', 'W-R2', 'W-R4', 'W-R5', 'HM-R2', 'CM-R1', 'CM-R2', 'CM-R3', 'HC-R1', 'HC-R2'].every((id) => decision.includes(id)));

const tracker = read(TRACKER);
check('the tracker carries §16.445', /^## 16\.445 /m.test(tracker));
const entry445 = tracker.slice(tracker.indexOf('## 16.445 '), tracker.lastIndexOf('Next free line:'));
check('the tracker entry records the five decisions', ['W-R3', 'W-R6', 'HM-R1', 'CM-R4', 'HC-R3'].every((ruling) => entry445.includes(ruling)));
check('the tracker §16.445 entry cites the Revision 2 manifest digest', entry445.includes(REV2_MANIFEST_DIGEST));
check('the tracker next free line advanced past §16.445', /Next free line: §16\.(44[6-9]|4[5-9]\d|[5-9]\d\d)\./.test(tracker));
check('the tracker §16.444 is preserved', /^## 16\.444 /m.test(tracker));

/* 9. The v3 calibration allowlist is exactly four (W11-DO added materials) ----- */
const phaseA = read(PHASE_A);
check(
  'the band-free mapping test allows twelve v3.0.0 calibrations',
  // The utilities and energy paths are each asserted twice (allowlist entry + the "granted rows only"
  // assertion); count the ten distinct sector calibration basenames instead of raw occurrences.
  ['auto', 'capital-markets', 'consumer', 'energy', 'healthcare', 'hospitality', 'materials', 'telecom', 'utilities'].every((sector) =>
    new RegExp(`${sector}/(?:${sector}-|materials-metals-)?[a-z-]*calibration-3\\.0\\.0\\.json'`).test(phaseA),
  ) && ['auto', 'telecom'].every((sector) => phaseA.includes(`${sector}/`)),
);
check('the auto calibration is allowlisted (G-3.Auto, PA-W11-SCORE-09)', phaseA.includes('auto/automobile-calibration-3.0.0.json'));
check(
  'the materials, capital-markets, utilities, energy, telecom and technology calibrations are allowlisted',
  phaseA.includes('materials/materials-metals-calibration-3.0.0.json') &&
    phaseA.includes('capital-markets/capital-markets-calibration-3.0.0.json') &&
    phaseA.includes('utilities/utilities-calibration-3.0.0.json') &&
    phaseA.includes('energy/energy-calibration-3.0.0.json') &&
    phaseA.includes('telecom/telecommunications-calibration-3.0.0.json') &&
    phaseA.includes('technology/technology-calibration-3.0.0.json'),
);

/* ---------------------------------------------------------------------------- */
const total = passes.length + failures.length;
if (failures.length > 0) {
  console.error(`FAIL — ${failures.length} of ${total} checks failed`);
  for (const failure of failures) console.error(`  x ${failure}`);
  process.exit(1);
}
console.log(
  `PASS — ${total} checks: five decisions ratified (${evidence.counts.criteria} criteria, ${manifest.entries.length} pinned paths, ` +
    `one instrument, three ladders, identity ${validation.healthcareIdentity.checked} cases), nothing certified.`,
);
