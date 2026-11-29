/**
 * W05 — D114 `securityIdentity` envelope projection in the census reconciliation harness.
 *
 * SYNTHETIC FIXTURES ONLY. No real operator evidence bundle is read or modified here. These tests
 * pin the 2026-11-29 host-run correction: the harness now projects a census row's stored security
 * identity (`ISIN:<isin>:<series>`, the D114 composite id STEP1 stores verbatim) into the resolver
 * observation exactly the way the product's own holding surface does (`toHoldingObservation` via
 * `projectD114SecurityIdentity`), so a holding whose identity exists ONLY in the envelope resolves
 * in the run too. Before this fix such rows reached the resolver with `isin = null` and the whole
 * 65-row census came back 0 resolved while the census stored identities for every row.
 *
 * Fail-closed edges pinned here: a flat-`isin`/envelope CONFLICT is rejected (never falls back to
 * symbol+exchange), a Luhn-invalid envelope ISIN is REJECTED_MALFORMED_ISIN, a well-formed envelope
 * ISIN absent from the roster is UNMATCHED/ISIN_NOT_IN_ROSTER, and a non-envelope stored string is
 * never parsed (flat compatibility path only — revision-1-shaped rows behave exactly as before).
 */
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { cpSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { run } from '../../src/investment/cli/run-census-reconciliation';
import {
  observationsFromCensusRows,
  runCensusReconciliation,
  type CensusHoldingRow,
} from '../../src/investment/lifecycle/censusReconciliation';
import { identityInputOf, resolveIdentity } from '../../src/investment/identity/resolver';
import { FIXTURE_AS_OF, IDENTITY_FIXTURES, loadFixtureSources } from './identityFixture';

/** Fixture roster: IN:ISIN:IN0000000011 -> IN:CIN:L72200KA1981PLC013115, listed NSE:AARAV EQ. */
const AARAV_ISIN = 'IN0000000011';
const AARAV_ISSUER = 'IN:CIN:L72200KA1981PLC013115';
const AARAV_ENVELOPE = `ISIN:${AARAV_ISIN}:EQ`;

function row(overrides: Partial<CensusHoldingRow> & { holdingId: string }): CensusHoldingRow {
  return {
    portfolioId: 'PORT-SYNTHETIC',
    portfolioRevision: 'rev-test-d114',
    symbol: null,
    isin: null,
    exchange: null,
    quantity: 1,
    storedSecurityIdentity: null,
    category: 'MISSING_OR_UNRESOLVED',
    ...overrides,
  };
}

function resolveRow(r: CensusHoldingRow) {
  const sources = loadFixtureSources();
  const [observation] = observationsFromCensusRows([r]);
  return {
    observation: observation!,
    resolution: resolveIdentity(identityInputOf(observation!), { sources, asOf: FIXTURE_AS_OF }),
  };
}

describe('W05 — D114 envelope projection in observationsFromCensusRows (synthetic fixtures)', () => {
  test('an envelope-only row (flat isin/exchange null) projects the envelope and resolves via ISIN', () => {
    const { observation, resolution } = resolveRow(
      row({ holdingId: 'C-0001', storedSecurityIdentity: AARAV_ENVELOPE, category: 'QUALIFIED', quantity: 10 }),
    );
    assert.equal(observation.isin, AARAV_ISIN, 'the envelope ISIN is projected into the observation');
    assert.equal(observation.series, 'EQ');
    assert.equal(observation.raw.storedSecurityIdentity, AARAV_ENVELOPE, 'the raw stored string stays verbatim');
    assert.equal(observation.securityIdentityRejection ?? null, null);
    assert.equal(resolution.state, 'RESOLVED');
    assert.equal(resolution.resolutionBasis, 'ISIN');
    assert.equal(resolution.issuerId, AARAV_ISSUER);
    assert.equal(resolution.securityId, `IN:ISIN:${AARAV_ISIN}`);
    assert.equal(resolution.listingId, 'IN:NSE:AARAV:EQ:EQUITY');
  });

  test('a flat isin that AGREES with the envelope still resolves via ISIN (populated path)', () => {
    const { observation, resolution } = resolveRow(
      row({ holdingId: 'C-0002', isin: AARAV_ISIN.toLowerCase(), storedSecurityIdentity: AARAV_ENVELOPE, category: 'QUALIFIED' }),
    );
    assert.equal(observation.isin, AARAV_ISIN);
    assert.equal(resolution.state, 'RESOLVED');
    assert.equal(resolution.resolutionBasis, 'ISIN');
    assert.equal(resolution.issuerId, AARAV_ISSUER);
  });

  test('a flat isin that CONFLICTS with the envelope is rejected fail-closed — no symbol+exchange fallback', () => {
    const { observation, resolution } = resolveRow(
      row({
        holdingId: 'C-0003',
        isin: 'IN0000000029', // valid fixture ISIN, but a different one
        symbol: 'AARAV', // would resolve on NSE:AARAV if the fallback were allowed
        exchange: 'NSE',
        storedSecurityIdentity: AARAV_ENVELOPE,
        category: 'QUALIFIED',
      }),
    );
    assert.equal(observation.securityIdentityRejection?.kind, 'CONFLICT');
    assert.equal(resolution.state, 'ISSUER_KEY_CONFLICT');
    assert.equal(resolution.resolutionBasis, null);
    assert.equal(resolution.issuerId, null);
  });

  test('a D114-shaped envelope whose ISIN fails the Luhn check digit is REJECTED_MALFORMED_ISIN', () => {
    const { resolution } = resolveRow(
      row({ holdingId: 'C-0004', storedSecurityIdentity: 'ISIN:IN0000000012:EQ', category: 'QUALIFIED' }),
    );
    assert.equal(resolution.state, 'REJECTED_MALFORMED_ISIN');
    assert.equal(resolution.failure?.reason, 'ISIN_CHECK_DIGIT_FAILED');
  });

  test('a well-formed envelope ISIN absent from the roster is UNMATCHED/ISIN_NOT_IN_ROSTER (no fallback)', () => {
    const { resolution } = resolveRow(
      row({ holdingId: 'C-0005', symbol: 'AARAV', exchange: 'NSE', storedSecurityIdentity: 'ISIN:IN0000000003:EQ', category: 'QUALIFIED' }),
    );
    assert.equal(resolution.state, 'UNMATCHED');
    assert.equal(resolution.failure?.reason, 'ISIN_NOT_IN_ROSTER');
  });

  test('a row with NO stored identity and no flat fields is unchanged: NO_IDENTIFIER_PROVIDED', () => {
    const { observation, resolution } = resolveRow(row({ holdingId: 'C-0006' }));
    assert.equal(observation.isin, null);
    assert.equal(observation.series, null);
    assert.equal(observation.securityIdentityRejection ?? null, null);
    assert.equal(resolution.state, 'UNMATCHED');
    assert.equal(resolution.failure?.reason, 'NO_IDENTIFIER_PROVIDED');
  });

  test('a non-envelope stored string is never parsed — flat fields only (revision-1-shaped rows unchanged)', () => {
    const { observation, resolution } = resolveRow(
      row({ holdingId: 'C-0007', isin: AARAV_ISIN, storedSecurityIdentity: AARAV_ISIN, category: 'QUALIFIED' }),
    );
    assert.equal(observation.securityIdentity ?? undefined, undefined, 'no envelope was reconstructed from a bare ISIN');
    assert.equal(observation.isin, AARAV_ISIN, 'the flat isin is used as before');
    assert.equal(resolution.state, 'RESOLVED');
    assert.equal(resolution.resolutionBasis, 'ISIN');
  });
});

describe('W05 — driver end-to-end over a synthetic bundle with envelope-carried identities', () => {
  function buildBundle(rows: CensusHoldingRow[]): { root: string; bundle: string; out: string } {
    const root = mkdtempSync(join(tmpdir(), 'w05-d114-driver-'));
    const bundle = join(root, 'bundle');
    const out = join(root, 'out');
    mkdirSync(join(bundle, 'identity-sources'), { recursive: true });
    for (const file of ['eligible-roster.json', 'listing-map.json', 'corporate-actions.json']) {
      cpSync(join(IDENTITY_FIXTURES, file), join(bundle, 'identity-sources', file));
    }
    writeFileSync(join(bundle, 'census-rows.json'), `${JSON.stringify(rows, null, 2)}\n`, 'utf8');
    writeFileSync(join(bundle, 'provenance.json'), `${JSON.stringify({ asOf: FIXTURE_AS_OF, note: 'synthetic D114 projection test bundle — not a real capture' }, null, 2)}\n`, 'utf8');
    return { root, bundle, out };
  }

  function captureRun(argv: readonly string[]): { code: number; out: string; err: string } {
    const originalOut = process.stdout.write;
    const originalErr = process.stderr.write;
    let out = '';
    let err = '';
    process.stdout.write = ((chunk: string | Uint8Array): boolean => {
      out += typeof chunk === 'string' ? chunk : Buffer.from(chunk).toString('utf8');
      return true;
    }) as typeof process.stdout.write;
    process.stderr.write = ((chunk: string | Uint8Array): boolean => {
      err += typeof chunk === 'string' ? chunk : Buffer.from(chunk).toString('utf8');
      return true;
    }) as typeof process.stderr.write;
    try {
      return { code: run(argv), out, err };
    } finally {
      process.stdout.write = originalOut;
      process.stderr.write = originalErr;
    }
  }

  test('envelope-only QUALIFIED row resolves (ISIN, BOTH_IDENTIFIED); conflict and identity-less rows stay unresolved', () => {
    const rows = [
      row({ holdingId: 'C-0001', storedSecurityIdentity: AARAV_ENVELOPE, category: 'QUALIFIED', quantity: 10 }),
      row({ holdingId: 'C-0002', isin: 'IN0000000029', symbol: 'AARAV', exchange: 'NSE', storedSecurityIdentity: AARAV_ENVELOPE, category: 'QUALIFIED' }),
      row({ holdingId: 'C-0003' }),
    ];
    const { bundle, out } = buildBundle(rows);
    const result = captureRun([bundle, '--out', out]);
    assert.equal(result.code, 0, result.err);
    const envelope = JSON.parse(readFileSync(join(out, 'reconciliation-result.json'), 'utf8'));
    const recon = envelope.result;
    // rows are consumed verbatim — the stored envelope string is carried untouched
    assert.equal(recon.rows[0].storedSecurityIdentity, AARAV_ENVELOPE);
    const byId = new Map(recon.entries.map((e: any) => [e.holdingId, e]));
    const qualified = byId.get('C-0001');
    assert.equal(qualified.run.disposition, 'RESOLVED');
    assert.equal(qualified.run.resolutionBasis, 'ISIN');
    assert.equal(qualified.run.issuerId, AARAV_ISSUER);
    assert.equal(qualified.census.storedSecurityIdentity, AARAV_ENVELOPE);
    assert.deepEqual(qualified.identityAgreement, {
      state: 'BOTH_IDENTIFIED',
      agrees: true,
      note: qualified.identityAgreement.note,
    });
    assert.equal(byId.get('C-0002').run.disposition, 'UNRESOLVED', 'conflicting envelope fails closed');
    assert.equal(byId.get('C-0002').identityAgreement.state, 'CENSUS_ONLY');
    assert.equal(byId.get('C-0003').run.disposition, 'UNRESOLVED');
    assert.equal(byId.get('C-0003').identityAgreement.state, 'BOTH_UNIDENTIFIED');
    assert.equal(recon.summary.runResolved, 1);
    assert.equal(recon.summary.runUnresolved, 2);
    assert.deepEqual(recon.summary.agreement, { BOTH_IDENTIFIED: 1, BOTH_UNIDENTIFIED: 1, CENSUS_ONLY: 1, RUN_ONLY: 0 });
    // the raw envelope string is disclosed in the holding-level TSV too
    const tsv = readFileSync(join(out, 'holding-level.tsv'), 'utf8');
    assert.ok(tsv.includes(AARAV_ENVELOPE));
  });

  test('runCensusReconciliation direct call: envelope-only row resolves through the lifecycle', () => {
    const sources = loadFixtureSources();
    const result = runCensusReconciliation({
      asOf: FIXTURE_AS_OF,
      rows: [row({ holdingId: 'C-0001', storedSecurityIdentity: AARAV_ENVELOPE, category: 'QUALIFIED' })],
      identitySources: sources,
      datasets: [],
    });
    assert.equal(result.summary.runResolved, 1);
    assert.equal(result.entries[0]!.run.resolutionBasis, 'ISIN');
    assert.equal(result.entries[0]!.run.issuerId, AARAV_ISSUER);
    assert.equal(result.entries[0]!.identityAgreement.state, 'BOTH_IDENTIFIED');
    assert.equal(result.entries[0]!.identityAgreement.agrees, true);
  });
});
