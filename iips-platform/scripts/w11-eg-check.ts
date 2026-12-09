#!/usr/bin/env tsx
/**
 * `W11-EG` — sector-neutral evidence envelope, self-check.
 *
 * Establishes three things and writes them down:
 *
 *  1. the envelope validates the same way for every sector, because nothing in it is sector-specific;
 *  2. **no sector has an adapter**, so nothing is `usable` — checked against the live registry, not asserted in
 *     prose. If a later change registers an adapter without the schema decision that authorises it, this check
 *     fails and names the sector;
 *  3. Auto's remaining requirements are enumerated from the registry and the mapping, so its blockers are a list
 *     rather than an absence.
 *
 * Deliberately absent: any registry write, any observation, any value for any issuer. This script evaluates
 * envelopes it constructs in memory; it creates no evidence and admits nothing.
 */
import { writeFileSync, mkdirSync } from 'node:fs';
import { resolve } from 'node:path';

import {
  EVIDENCE_ENVELOPE_SCHEMA,
  SECTOR_ADAPTERS,
  describeSectorReadiness,
  validateEvidenceEnvelope,
  type EvidenceEnvelope,
} from '../src/qualification/observations';
import { OPERATING_METRICS, SECTOR_NAMES, type MetricId } from '../src/investment/contracts/operatingMetrics';
import { TRACKED_ENGINE_PROFILES, allFieldMappings } from '../src/investment/qualification/mapping';

const REPO = resolve(__dirname, '../..');
const OUT_DIR = 'docs/integration/artifacts/w11-eg-2026-12-08';
const OUT = `${OUT_DIR}/sector-neutral-envelope-register.json`;

const SHA = 'a'.repeat(64);

/**
 * A syntactically complete envelope used only to demonstrate that shape and sector-standing are separate.
 *
 * The value is chosen inside the metric's own admissible range so the probe exercises *shape*, not the range
 * check — otherwise a sector would read as REFUSED for a reason that says nothing about the envelope contract.
 */
const probeValue = (metricId: MetricId): number => {
  const { min, max } = OPERATING_METRICS[metricId].range;
  if (min !== null && max !== null) return Math.round(((min + max) / 2) * 100) / 100;
  if (min !== null) return min + 1;
  if (max !== null) return max - 1;
  return 0;
};

const probe = (sector: string, metricId: string): EvidenceEnvelope => ({
  schema: EVIDENCE_ENVELOPE_SCHEMA,
  sector,
  issuer: { issuerId: 'PROBE', legalName: 'Probe Issuer (not a real issuer)' },
  observation: {
    metricId,
    unit: OPERATING_METRICS[metricId as MetricId]?.unit ?? 'PERCENT',
    value: OPERATING_METRICS[metricId as MetricId] === undefined ? 0 : probeValue(metricId as MetricId),
    period: { start: '2025-04-01', end: '2026-03-31' },
    locator: 'synthetic probe — not evidence of any issuer',
  },
  source: {
    externalRef: 'external:probe/not-a-real-file.pdf',
    sha256: SHA,
    bytes: 4096,
    acquisitionMethod: 'MANUAL_PERSONAL_LOCAL',
    capturedAt: '2026-12-08',
    captureProvenance: 'synthetic probe constructed in memory by the check script',
  },
  rights: { state: 'OPERATOR_ASSERTED', basis: 'synthetic probe; asserts nothing about any real document', note: '' },
});

/* Every sector, probed with its own first canonical metric. Shape should be identical everywhere. */
const sectors = SECTOR_NAMES.map((sector) => {
  const canonical = (Object.values(OPERATING_METRICS) as { id: MetricId; sector: string }[]).filter((d) => d.sector === sector);
  const metricId = canonical[0]?.id;
  if (metricId === undefined) {
    return { sector, canonicalMetrics: 0, state: 'NO_CANONICAL_METRIC', sectorAcceptance: 'NOT_EVALUATED', usable: false, judgedBy: null };
  }
  const result = validateEvidenceEnvelope(probe(sector, metricId));
  return {
    sector,
    canonicalMetrics: canonical.length,
    state: result.state,
    sectorAcceptance: result.sectorAcceptance,
    usable: result.usable,
    judgedBy: result.judgedBy,
  };
});

/* The cross-sector guard, demonstrated rather than described. */
const crossSector = validateEvidenceEnvelope(probe('Hospitality', 'AU_CAPACITY_UTILISATION'));

/* Auto's blocked REQUIRED inputs, read from the qualified-input registry itself. */
const autoBlocked = (allFieldMappings(TRACKED_ENGINE_PROFILES) as readonly { field: string; status: string }[])
  .filter((entry) => entry.field.startsWith('AU-') && (entry.status === 'CONFLICT' || entry.status === 'UNMAPPED'))
  .map((entry) => ({ metricId: entry.field, status: entry.status }));

const autoReadiness = describeSectorReadiness(
  'Auto',
  autoBlocked.map((entry) => ({ metricId: entry.metricId as MetricId, status: entry.status })),
);

const register = {
  schema: 'W11-EG-SECTOR-NEUTRAL-ENVELOPE-V1',
  generatedFor: 'W11-EG sector-neutral evidence envelope',
  envelopeSchema: EVIDENCE_ENVELOPE_SCHEMA,
  adaptersRegistered: SECTOR_ADAPTERS.size,
  anySectorUsable: sectors.some((entry) => entry.usable),
  sectors,
  crossSectorRefusal: {
    probes: 'Hospitality envelope citing AU_CAPACITY_UTILISATION',
    state: crossSector.state,
    codes: crossSector.findings.filter((f) => f.severity === 'REJECT').map((f) => f.code),
  },
  auto: {
    ...autoReadiness,
    blockedRequiredInputs: autoBlocked,
    note:
      'Auto has no observation schema and no registered adapter. The envelope can describe an Auto claim once one ' +
      'is supplied, but nothing may consume it. AU-002 (CONFLICT) and AU-007 (UNMAPPED) remain blocked on their ' +
      'own authority decisions, which this tranche does not touch.',
  },
  rightsPolicy: {
    operatorAssertionIs: 'accountability, not authentication',
    independentSourceRightsVerification: 'NOT_CLAIMED',
    redistribution: 'NOT_AUTHORISED',
    unknownRightsFailClosed: true,
    automatedRetrievalSupported: false,
  },
};

mkdirSync(resolve(REPO, OUT_DIR), { recursive: true });
writeFileSync(resolve(REPO, OUT), `${JSON.stringify(register, null, 2)}\n`, 'utf8');

/* ---------------------------------------------------------------- */
/* Assert the invariant this tranche exists to protect               */
/* ---------------------------------------------------------------- */

let failed = 0;
const fail = (message: string): void => {
  console.error(`  x ${message}`);
  failed += 1;
};

console.log(`W11-EG sector-neutral envelope: ${sectors.length} sectors probed`);
console.log(`  adapters registered: ${SECTOR_ADAPTERS.size}`);
console.log(`  any sector usable:   ${register.anySectorUsable}`);

for (const entry of sectors) {
  console.log(
    `  ${entry.sector.padEnd(16)} metrics=${String(entry.canonicalMetrics).padStart(2)} state=${entry.state.padEnd(10)} acceptance=${entry.sectorAcceptance.padEnd(18)} usable=${entry.usable}`,
  );
}

if (SECTOR_ADAPTERS.size !== 0) {
  fail(`expected zero registered adapters, found ${SECTOR_ADAPTERS.size}: a sector became evaluable without a schema decision`);
}
if (register.anySectorUsable) {
  fail('a sector reports usable=true; nothing may be consumed until an adapter is authorised');
}
if (autoReadiness.adapterRegistered) {
  fail('Auto reports a registered adapter; Auto has no observation schema and must remain closed');
}
if (crossSector.state !== 'REFUSED' || !register.crossSectorRefusal.codes.includes('METRIC_NOT_OF_SECTOR')) {
  fail('the cross-sector guard did not refuse an Auto metric in a Hospitality envelope');
}
for (const entry of sectors) {
  if (entry.state === 'NO_CANONICAL_METRIC') fail(`${entry.sector} has no canonical metric definition`);
}

console.log(`  cross-sector guard: ${crossSector.state} (${register.crossSectorRefusal.codes.join(', ')})`);
console.log(`  Auto blocked REQUIRED: ${autoBlocked.map((e) => `${e.metricId}(${e.status})`).join(', ') || 'none'}`);
console.log(`  Auto missing artefacts: ${autoReadiness.missingArtefacts.length}`);
console.log(`  register: ${OUT}`);

if (failed > 0) {
  console.error(`FAIL — ${failed} invariant(s) violated`);
  process.exit(1);
}
console.log('PASS — no sector is evaluable, and that is the correct state.');
