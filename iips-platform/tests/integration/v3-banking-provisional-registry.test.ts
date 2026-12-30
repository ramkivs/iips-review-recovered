import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  CERTIFIED_ENGINES, CERTIFIED_ENGINES_V3, getEngineEntry, getEngineEntryV3,
  getV3ProvisionalCertification, isCertifiedV3Engine, isRegisteredEngineV3,
  V3_PROVISIONAL_CERTIFICATION_REGISTRY,
} from '../../src/integration/EngineRegistry';
import { EngineApiAdapter, makeRegisteredEngineV3 } from '../../src/integration/EngineApiAdapter';

test('Banking is registered only as a waived V3 certification review record', () => {
  const entry = getV3ProvisionalCertification('sector.banking');
  assert.ok(entry);
  assert.equal(V3_PROVISIONAL_CERTIFICATION_REGISTRY.length, 1);
  assert.equal(entry.registryStatus, 'PROVISIONAL_WAIVED');
  assert.equal(entry.reviewVerdict, 'CONDITIONALLY_QUALIFIED_FOR_V3_REVIEW');
  assert.equal(entry.sourceCommit, 'f6a05a4');
  assert.equal(entry.researchScorerVersion, 'RESEARCH_V02_PROVISIONAL');
  assert.equal(entry.calibrationStatus, 'DRAFT_UNVERIFIED');
  assert.equal(entry.promotedLeadCount, 176);
  assert.deepEqual(entry.waiver.maskedFields, ['casa', 'growth']);
  assert.equal(entry.waiver.id, 'AU_Q3_COVERAGE_WAIVER');
  assert.equal(entry.revision.selectedPercent, '2.99');
  assert.equal(entry.revision.laterComparativePercent, '2.98');
  assert.equal(entry.revision.flag, '1bp_revision_flag');
  assert.equal(entry.formalPhase2Admission, false);
  assert.equal(entry.certified, false);
  assert.equal(entry.runtimeEngineRegistered, false);
  assert.equal(entry.routingEligible, false);
  assert.equal(entry.shadowRoutingEligibility, 'SHADOW_ONLY');
  assert.equal(entry.liveQualificationAllowed, false);
  assert.ok(Object.isFrozen(entry) && Object.isFrozen(entry.waiver.maskedFields));
  assert.equal(getV3ProvisionalCertification('sector.unknown'), undefined);
});

test('historical review remains separate from the owner-locked runtime generation', () => {
  assert.equal(CERTIFIED_ENGINES.length, 13);
  assert.equal(getEngineEntry('sector.banking')?.engineVersion, '1.0.0');
  assert.equal(CERTIFIED_ENGINES_V3.some((entry) => entry.engineId === 'sector.banking'), true);
  assert.equal(getEngineEntryV3('sector.banking')?.verificationGate, 'OWNER_LOCKED_V3');
  assert.equal(isRegisteredEngineV3('sector.banking'), true);
  assert.equal(isCertifiedV3Engine('sector.banking'), false);
  assert.equal(makeRegisteredEngineV3('sector.banking').identity.engineVersion, '3.0.0');
  const adapter = new EngineApiAdapter();
  const discovered = adapter.listEngines('3.0').engines;
  assert.deepEqual(discovered.map((entry) => entry.engineId), CERTIFIED_ENGINES_V3.map((entry) => entry.engineId));
  assert.equal(discovered.some((entry) => entry.engineId === 'sector.banking'), true);
});
