/**
 * Genuine-NOT_APPLICABLE machinery check (read-only).
 */
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { loadHospitalityCalibrationV3, type HospitalityCalibrationProfileV3 } from '../src/sector-engines/hospitality/calibration/HospitalityCalibrationV3';
import { validateObservation } from '../src/qualification/observations/validation';
import { computeOutputs } from '../src/qualification/observations/engineMapping';
import { digestOfObservationRecord, type HospitalityObservationRecord } from '../src/qualification/observations/hospitalityObservation';

const REPO = resolve(__dirname, '../..');
const calibration = loadHospitalityCalibrationV3() as unknown as HospitalityCalibrationProfileV3;
const f = JSON.parse(readFileSync(resolve(REPO, 'iips-platform/qualification/hospitality-batch-1/self-test-corpus/ST-LEASED-CAPITAL-NA-FY2025.json'), 'utf8'));
const base = (f.record ?? f) as HospitalityObservationRecord;
const reseal = (r: HospitalityObservationRecord): HospitalityObservationRecord => {
  const { digest: _d, ...body } = r as HospitalityObservationRecord;
  return { ...body, digest: digestOfObservationRecord(body as never) } as unknown as HospitalityObservationRecord;
};
const run = (label: string, rec: HospitalityObservationRecord): void => {
  const v = validateObservation(rec, { calibration, repoRoot: REPO });
  let na = '', cv = '';
  try { const o = computeOutputs(rec, calibration); na = o.notApplicable.join(',') || '(none)'; cv = String(o.qualifiedVerdict); }
  catch (e) { na = String(e); }
  console.log(`  ${label}`);
  console.log(`      admissible=${v.admissible}  codes=[${v.issues.map(i => i.code).join(',') || '-'}]`);
  console.log(`      notApplicable=[${na}]  qualifiedVerdict=${cv}`);
};
console.log('=== genuine NOT_APPLICABLE machinery check (no observation created) ===\n');
run('1. fixture AS SEALED (synthetic: true)', base);
run('2. synthetic flag REMOVED -> admissible, N/A paths intact', reseal({ ...base, synthetic: undefined } as never));
run('3. input reason REMOVED on a NOT_APPLICABLE input (must be DECISION_CODE_UNKNOWN)',
  reseal({
    ...base, synthetic: undefined,
    inputs: base.inputs.map((i) => i.observation.presence === 'NOT_APPLICABLE'
      ? { ...i, observation: { ...i.observation, reason: null } } : i),
  } as never));
run('4. presence flipped NOT_APPLICABLE -> MISSING (same absence to the engine, different record)',
  reseal({
    ...base, synthetic: undefined,
    inputs: base.inputs.map((i) => i.observation.presence === 'NOT_APPLICABLE'
      ? { ...i, observation: { ...i.observation, presence: 'MISSING' as const } } : i),
  } as never));
