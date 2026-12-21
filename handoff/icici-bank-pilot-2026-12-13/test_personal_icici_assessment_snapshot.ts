import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { personalIciciAssessmentSnapshot } from './make_personal_icici_assessment';

test('browser ICICI snapshot is exactly generated from fixed offline scorer', () => {
  const path = `${__dirname}/../../frontend/src/features/personal-portfolio/localIciciAssessment.generated.json`;
  const snapshot = JSON.parse(readFileSync(path, 'utf8'));
  assert.deepEqual(snapshot, personalIciciAssessmentSnapshot());
  assert.equal(snapshot.composite, 74.8);
  assert.equal(snapshot.policy.nim.basis_status, 'BASIS_USER_ATTESTED');
  assert.equal(snapshot.policy.npa.peer_basis_match, 'CAVEATED');
});
