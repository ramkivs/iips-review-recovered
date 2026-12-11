/**
 * `W11-EG` — the sector-neutral evidence envelope.
 *
 * The suite is organised around the one property that matters and the several ways it could quietly fail:
 *
 *  1. **A well-formed envelope is not a sector acceptance.** `ADMISSIBLE` + `NOT_EVALUATED` must be expressible
 *     and must be the ordinary case, because no sector has an adapter.
 *  2. **A metric does not travel between sectors.** The canonical library tags every definition with its sector;
 *     citing an Auto metric in a Hospitality envelope is refused, and the reverse.
 *  3. **Auto is not silently unblocked.** This is the assertion most worth guarding: a later change that
 *     registers an Auto adapter should fail *here* until the schema decision that authorises it is taken.
 *  4. **Every W11-EF control still holds.** No bytes in the envelope, external-only references, digest recorded,
 *     rights fail closed, operator assertion never becomes verification.
 *
 * The envelope is pure — it takes no filesystem context — so these tests need no temporary archive root. The
 * archive-root behaviour is `W11-EF`'s and is tested there.
 */
import { describe, test } from 'node:test';
import assert from 'node:assert/strict';

import {
  EVIDENCE_ENVELOPE_SCHEMA,
  SECTOR_ACCEPTANCE,
  SECTOR_ADAPTERS,
  adapterFor,
  describeSectorReadiness,
  validateEvidenceEnvelope,
  type EvidenceEnvelope,
} from '../../src/qualification/observations/evidenceEnvelope';
import { OPERATING_METRICS, SECTOR_NAMES } from '../../src/investment/contracts/operatingMetrics';
import type { SourceRightsDeclaration } from '../../src/investment/fundamentals/manifest';

const SHA = 'a'.repeat(64);

const rights = (over: Partial<SourceRightsDeclaration> = {}): SourceRightsDeclaration => ({
  state: 'OPERATOR_ASSERTED',
  basis: 'filed with the exchange; downloaded by the operator for internal research use',
  note: '',
  ...over,
});

/**
 * A Hospitality envelope that is correct in every respect *except* that no adapter exists for any sector. This is
 * deliberately the "best case" envelope: it must still not be a sector acceptance.
 */
const envelope = (over: Partial<EvidenceEnvelope> = {}): EvidenceEnvelope => ({
  schema: EVIDENCE_ENVELOPE_SCHEMA,
  sector: 'Hospitality',
  issuer: { issuerId: 'IHCL', legalName: 'The Indian Hotels Company Limited' },
  observation: {
    metricId: 'HM_OCCUPANCY',
    unit: 'PERCENT',
    value: 72.4,
    period: { start: '2025-04-01', end: '2026-03-31' },
    locator: 'Integrated Annual Report FY2025-26, p. 118',
  },
  source: {
    externalRef: 'external:eicher/ar-fy26.pdf',
    sha256: SHA,
    bytes: 4096,
    acquisitionMethod: 'MANUAL_PERSONAL_LOCAL',
    capturedAt: '2026-12-08',
    captureProvenance: 'saved from the issuer IR page by the operator on 2026-12-08',
  },
  rights: rights(),
  ...over,
});

const codes = (findings: readonly { code: string }[]): string[] => findings.map((finding) => finding.code);

/* ------------------------------------------------------------------ */
/* 1. The central distinction                                          */
/* ------------------------------------------------------------------ */

describe('W11-EG — a well-formed envelope is not a sector acceptance', () => {
  test('a correct envelope is ADMISSIBLE and still NOT_EVALUATED by any sector', () => {
    const result = validateEvidenceEnvelope(envelope());
    assert.equal(result.state, 'ADMISSIBLE', JSON.stringify(result.findings));
    assert.equal(result.sectorAcceptance, 'NOT_EVALUATED');
    assert.equal(result.judgedBy, null);
  });

  test('ADMISSIBLE does not imply usable — and `usable` is the only safe gate', () => {
    const result = validateEvidenceEnvelope(envelope());
    // The envelope is well-made ...
    assert.equal(result.state, 'ADMISSIBLE');
    // ... and still may not be consumed, because no sector accepted it.
    assert.equal(result.usable, false);
    assert.ok(codes(result.findings).includes('SECTOR_ADAPTER_MISSING'));
  });

  test('state describes the envelope only; the missing adapter is reported separately', () => {
    // A missing adapter is a fact about the platform, not a defect in the record. If it set state to REFUSED then
    // ADMISSIBLE would be unreachable until every sector had an adapter, and this distinction would be dead code.
    const result = validateEvidenceEnvelope(envelope());
    assert.equal(result.state, 'ADMISSIBLE');
    assert.equal(result.sectorAcceptance, 'NOT_EVALUATED');
    assert.equal(result.usable, false);
  });

  test('the acceptance field can never claim the envelope satisfies the sector', () => {
    const result = validateEvidenceEnvelope(envelope());
    assert.equal(result.satisfiesSector, false);
    // The literal type is the guard; assert it is not merely falsy.
    assert.strictEqual(result.satisfiesSector, false);
  });

  test('sector acceptance is a closed vocabulary of exactly two values', () => {
    assert.deepEqual([...SECTOR_ACCEPTANCE].sort(), ['ACCEPTED_BY_ADAPTER', 'NOT_EVALUATED']);
  });

  test('no sector has an adapter in this tranche — reported, not assumed', () => {
    assert.equal(SECTOR_ADAPTERS.size, 0);
    for (const sector of SECTOR_NAMES) {
      assert.equal(adapterFor(sector), null, sector);
    }
  });
});

/* ------------------------------------------------------------------ */
/* 2. Cross-sector misuse                                              */
/* ------------------------------------------------------------------ */

describe('W11-EG — a metric does not travel between sectors', () => {
  test('an Auto metric cited in a Hospitality envelope is refused', () => {
    const result = validateEvidenceEnvelope(
      envelope({ observation: { ...envelope().observation, metricId: 'AU_CAPACITY_UTILISATION' } }),
    );
    assert.equal(result.state, 'REFUSED');
    assert.ok(codes(result.findings).includes('METRIC_NOT_OF_SECTOR'));
  });

  test('a Hospitality metric cited in an Auto envelope is refused', () => {
    const result = validateEvidenceEnvelope(
      envelope({
        sector: 'Auto',
        observation: { ...envelope().observation, metricId: 'HM_REVPAR', unit: 'INR' },
      }),
    );
    assert.equal(result.state, 'REFUSED');
    assert.ok(codes(result.findings).includes('METRIC_NOT_OF_SECTOR'));
  });

  test('the canonical library is the authority the check reads, not a local list', () => {
    // If this ever stops holding, the cross-sector guard has been silently reimplemented somewhere weaker.
    assert.equal(OPERATING_METRICS.AU_CAPACITY_UTILISATION.sector, 'Auto');
    assert.equal(OPERATING_METRICS.HM_OCCUPANCY.sector, 'Hospitality');
    assert.equal(OPERATING_METRICS.HM_REVPAR.sector, 'Hospitality');
  });

  test('a metric that does not exist at all is refused as unknown, not as wrong-sector', () => {
    const result = validateEvidenceEnvelope(
      envelope({ observation: { ...envelope().observation, metricId: 'NOT_A_METRIC' } }),
    );
    assert.equal(result.state, 'REFUSED');
    assert.ok(codes(result.findings).includes('METRIC_UNKNOWN'));
  });

  test('one sector’s acceptance cannot be attributed to another sector’s envelope', () => {
    const result = validateEvidenceEnvelope(envelope({ sector: 'Auto' }));
    // Auto declares a Hospitality metric here, so it is refused outright; and even a clean Auto envelope would be
    // NOT_EVALUATED. Either way no hospitality standing leaks into it.
    assert.equal(result.sectorAcceptance, 'NOT_EVALUATED');
    assert.equal(result.satisfiesSector, false);
  });
});

/* ------------------------------------------------------------------ */
/* 3. Auto stays closed                                               */
/* ------------------------------------------------------------------ */

describe('W11-EG — Auto intake remains closed, and says why', () => {
  test('a perfectly-formed Auto envelope is still refused for want of an adapter', () => {
    const result = validateEvidenceEnvelope(
      envelope({
        sector: 'Auto',
        issuer: { issuerId: 'EICHER', legalName: 'Eicher Motors Limited' },
        observation: {
          metricId: 'AU_CAPACITY_UTILISATION',
          unit: 'PERCENT',
          value: 90,
          period: { start: '2025-04-01', end: '2026-03-31' },
          locator: 'Annual Report FY2025-26, Manufacturing Operations',
        },
      }),
    );
    // The envelope is well-made — that is all `state` ever says.
    assert.equal(result.state, 'ADMISSIBLE', JSON.stringify(result.findings));
    // It is nonetheless unusable: Auto has no observation schema, so nothing may consume it.
    assert.ok(codes(result.findings).includes('SECTOR_ADAPTER_MISSING'));
    assert.equal(result.sectorAcceptance, 'NOT_EVALUATED');
    assert.equal(result.usable, false);
  });

  test('Auto readiness is reported as missing artefacts rather than as a silence', () => {
    const readiness = describeSectorReadiness('Auto', [
      { metricId: 'AU_CAPACITY_UTILISATION', status: 'CONFLICT' },
      { metricId: 'AU_MARKET_SHARE', status: 'UNMAPPED' },
    ]);
    assert.equal(readiness.adapterRegistered, false);
    assert.equal(readiness.observationSchemaId, null);
    assert.deepEqual(readiness.blockingCodes, ['CONFLICT', 'UNMAPPED']);
    assert.ok(readiness.missingArtefacts.length >= 1);
    assert.ok(readiness.missingArtefacts.some((entry) => /observation adapter/.test(entry)));
  });

  test('Auto’s canonical metric surface is visible, so a future schema has a defined scope', () => {
    const readiness = describeSectorReadiness('Auto');
    assert.ok(readiness.canonicalMetricIds.includes('AU_CAPACITY_UTILISATION'));
    assert.ok(readiness.canonicalMetricIds.length > 0);
  });

  test('a registered adapter is the ONLY way a sector becomes evaluable', () => {
    // Prove the mechanism by registering one transiently, then restoring the registry.
    const adapter = {
      sector: 'Auto' as const,
      observationSchema: 'TEST-OBS-V1',
      metricIds: ['AU_CAPACITY_UTILISATION'] as const,
      assertObservationAdmissible: () => [],
    };
    (SECTOR_ADAPTERS as Map<string, unknown>).set('Auto', adapter);
    try {
      const result = validateEvidenceEnvelope(
        envelope({
          sector: 'Auto',
          observation: { ...envelope().observation, metricId: 'AU_CAPACITY_UTILISATION', value: 90 },
        }),
      );
      assert.equal(result.state, 'ADMISSIBLE', JSON.stringify(result.findings));
      assert.equal(result.sectorAcceptance, 'ACCEPTED_BY_ADAPTER');
      assert.equal(result.judgedBy, 'TEST-OBS-V1');
      // Only now may a consumer use it.
      assert.equal(result.usable, true);
      // Even accepted, it still does not claim to satisfy the sector — that word is reserved.
      assert.equal(result.satisfiesSector, false);
    } finally {
      (SECTOR_ADAPTERS as Map<string, unknown>).delete('Auto');
    }
    assert.equal(adapterFor('Auto'), null);
  });
});

/* ------------------------------------------------------------------ */
/* 4. Metric, unit, value, period                                      */
/* ------------------------------------------------------------------ */

describe('W11-EG — observation shape', () => {
  test('a missing value is refused, and is not read as zero', () => {
    const result = validateEvidenceEnvelope(envelope({ observation: { ...envelope().observation, value: null } }));
    assert.equal(result.state, 'REFUSED');
    assert.ok(codes(result.findings).includes('OBSERVATION_VALUE_MISSING'));
  });

  test('a non-numeric value is refused', () => {
    const result = validateEvidenceEnvelope(
      envelope({ observation: { ...envelope().observation, value: '72.4' as unknown as number } }),
    );
    assert.equal(result.state, 'REFUSED');
    assert.ok(codes(result.findings).includes('OBSERVATION_VALUE_NOT_NUMERIC'));
  });

  test('a value outside the metric’s own range is refused', () => {
    const result = validateEvidenceEnvelope(envelope({ observation: { ...envelope().observation, value: 140 } }));
    assert.equal(result.state, 'REFUSED');
    assert.ok(codes(result.findings).includes('OBSERVATION_VALUE_OUT_OF_RANGE'));
  });

  test('a unit that disagrees with the canonical definition is refused, not converted', () => {
    const result = validateEvidenceEnvelope(envelope({ observation: { ...envelope().observation, unit: 'INR' } }));
    assert.equal(result.state, 'REFUSED');
    assert.ok(codes(result.findings).includes('OBSERVATION_UNIT_MISMATCH'));
  });

  test('a missing unit is refused', () => {
    const result = validateEvidenceEnvelope(envelope({ observation: { ...envelope().observation, unit: '' } }));
    assert.equal(result.state, 'REFUSED');
    assert.ok(codes(result.findings).includes('OBSERVATION_UNIT_INVALID'));
  });

  test('a missing period is refused', () => {
    const result = validateEvidenceEnvelope(envelope({ observation: { ...envelope().observation, period: null } }));
    assert.equal(result.state, 'REFUSED');
    assert.ok(codes(result.findings).includes('PERIOD_MISSING'));
  });

  test('a malformed period is refused', () => {
    const result = validateEvidenceEnvelope(
      envelope({ observation: { ...envelope().observation, period: { start: '2025-13-45', end: '2026-03-31' } } }),
    );
    assert.equal(result.state, 'REFUSED');
    assert.ok(codes(result.findings).includes('PERIOD_MALFORMED'));
  });

  test('an inverted period is refused', () => {
    const result = validateEvidenceEnvelope(
      envelope({ observation: { ...envelope().observation, period: { start: '2026-03-31', end: '2025-04-01' } } }),
    );
    assert.equal(result.state, 'REFUSED');
    assert.ok(codes(result.findings).includes('PERIOD_INVERTED'));
  });

  test('a period longer than a fiscal year is refused', () => {
    const result = validateEvidenceEnvelope(
      envelope({ observation: { ...envelope().observation, period: { start: '2024-01-01', end: '2026-03-31' } } }),
    );
    assert.equal(result.state, 'REFUSED');
    assert.ok(codes(result.findings).includes('PERIOD_EXCEEDS_TWELVE_MONTHS'));
  });

  test('a missing locator is refused — a reviewer must be able to find the number', () => {
    const result = validateEvidenceEnvelope(envelope({ observation: { ...envelope().observation, locator: '  ' } }));
    assert.equal(result.state, 'REFUSED');
    assert.ok(codes(result.findings).includes('LOCATOR_MISSING'));
  });

  test('an unknown sector is refused', () => {
    const result = validateEvidenceEnvelope(envelope({ sector: 'Aerospace' }));
    assert.equal(result.state, 'REFUSED');
    assert.ok(codes(result.findings).includes('SECTOR_UNKNOWN'));
  });

  test('an unidentified issuer is refused', () => {
    const result = validateEvidenceEnvelope(envelope({ issuer: { issuerId: '', legalName: '' } }));
    assert.equal(result.state, 'REFUSED');
    assert.ok(codes(result.findings).includes('ISSUER_UNIDENTIFIED'));
  });

  test('a foreign schema id is refused', () => {
    const result = validateEvidenceEnvelope(envelope({ schema: 'HOSP-OBS-V1' as never }));
    assert.equal(result.state, 'REFUSED');
    assert.ok(codes(result.findings).includes('SCHEMA_UNSUPPORTED'));
  });
});

/* ------------------------------------------------------------------ */
/* 5. Source and rights controls carried forward from W11-EF           */
/* ------------------------------------------------------------------ */

describe('W11-EG — source and rights controls', () => {
  test('an in-repository source reference is refused', () => {
    const result = validateEvidenceEnvelope(
      envelope({ source: { ...envelope().source, externalRef: 'evidence/real-issuer/x.pdf' } }),
    );
    assert.equal(result.state, 'REFUSED');
    assert.ok(codes(result.findings).includes('SOURCE_REFERENCE_NOT_EXTERNAL'));
  });

  test('a missing digest is refused', () => {
    const result = validateEvidenceEnvelope(envelope({ source: { ...envelope().source, sha256: 'not-a-digest' } }));
    assert.equal(result.state, 'REFUSED');
    assert.ok(codes(result.findings).includes('SOURCE_DIGEST_UNRECORDED'));
  });

  test('a source below the byte floor is refused', () => {
    const result = validateEvidenceEnvelope(envelope({ source: { ...envelope().source, bytes: 12 } }));
    assert.equal(result.state, 'REFUSED');
    assert.ok(codes(result.findings).includes('SOURCE_BYTES_BELOW_FLOOR'));
  });

  test('an unstated capture provenance is refused', () => {
    const result = validateEvidenceEnvelope(envelope({ source: { ...envelope().source, captureProvenance: '' } }));
    assert.equal(result.state, 'REFUSED');
    assert.ok(codes(result.findings).includes('PROVENANCE_NOT_RECORDED'));
  });

  test('UNKNOWN rights fail closed', () => {
    const result = validateEvidenceEnvelope(envelope({ rights: rights({ state: 'UNKNOWN' }) }));
    assert.equal(result.state, 'REFUSED');
    assert.ok(codes(result.findings).includes('RIGHTS_NOT_ESTABLISHED'));
  });

  test('an absent rights declaration fails closed', () => {
    const result = validateEvidenceEnvelope(envelope({ rights: null }));
    assert.equal(result.state, 'REFUSED');
    assert.ok(codes(result.findings).includes('RIGHTS_NOT_ESTABLISHED'));
  });

  test('OPERATOR_ASSERTED without a basis fails closed', () => {
    const result = validateEvidenceEnvelope(envelope({ rights: rights({ basis: '   ' }) }));
    assert.equal(result.state, 'REFUSED');
    assert.ok(codes(result.findings).includes('RIGHTS_NOT_ESTABLISHED'));
  });

  test('an automated acquisition method is refused by name', () => {
    const result = validateEvidenceEnvelope(
      envelope({ source: { ...envelope().source, acquisitionMethod: 'AUTOMATED_EXCHANGE_RETRIEVAL' } }),
    );
    assert.equal(result.state, 'REFUSED');
    assert.ok(codes(result.findings).includes('RIGHTS_NOT_ESTABLISHED'));
  });

  test('an envelope that casts in an independent-verification claim is refused', () => {
    const claimed = { ...rights(), independentSourceRightsVerification: 'REVIEWED' } as unknown as SourceRightsDeclaration;
    const result = validateEvidenceEnvelope(envelope({ rights: claimed }));
    assert.equal(result.state, 'REFUSED');
    assert.ok(codes(result.findings).includes('INDEPENDENT_VERIFICATION_CLAIMED'));
  });

  test('an envelope that casts in a redistribution right is refused', () => {
    const claimed = { ...rights(), redistribution: 'AUTHORISED' } as unknown as SourceRightsDeclaration;
    const result = validateEvidenceEnvelope(envelope({ rights: claimed }));
    assert.equal(result.state, 'REFUSED');
    assert.ok(codes(result.findings).includes('REDISTRIBUTION_CLAIMED'));
  });

  test('the envelope carries no field capable of holding document bytes', () => {
    const serialised = JSON.stringify(envelope());
    assert.equal(/"(content|payload|body|base64|text)":/.test(serialised), false);
    assert.equal(serialised.includes('%%EOF'), false);
    // The only numeric that could look like content is a byte COUNT, and it is bounded integer metadata.
    assert.equal(typeof envelope().source.bytes, 'number');
  });
});
