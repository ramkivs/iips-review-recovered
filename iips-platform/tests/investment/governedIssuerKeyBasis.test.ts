/**
 * Governed issuer key basis — the ISIN→issuerId mapping the W15 successor is keyed from.
 *
 * The mapping is transcribed from an operator-reported read-only probe of the governed identity set
 * (`provision-identity --verify-only --probe`, 2026-12-07). This suite pins what a reader must be able to
 * check without the host: that the artifact still says what it is and where it came from, that its counts
 * reconcile, and that it describes the same 65 securities the successor package carries.
 */
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const ROOT = join(__dirname, '..', '..', '..');
const ARTIFACT = join(ROOT, 'evidence', 'governed-issuer-key-basis-2026-12-07', 'probe-isin-to-issuer-2026-12-07.json');
const SUCCESSOR = join(ROOT, 'evidence', 'w15-candidate-o1-roster-impact-2026-12-07');

interface Artifact {
  readonly schemaVersion: string;
  readonly provenance: {
    readonly kind: string;
    readonly target: string;
    readonly command: string;
    readonly runDate: string;
    readonly probeClass: string;
    readonly result: string;
    readonly counts: {
      readonly observed: number;
      readonly resolved: number;
      readonly unresolved: number;
      readonly issuerKeyConflicts: number;
      readonly records: { readonly issuers: number; readonly securities: number; readonly listings: number };
    };
    readonly attestation: string;
    readonly limitation: string;
  };
  readonly counts: { readonly entries: number; readonly cinKeyed: number; readonly equityIsinKeyed: number };
  readonly byIsin: Readonly<Record<string, string>>;
}

function readArtifact(): Artifact {
  return JSON.parse(readFileSync(ARTIFACT, 'utf8')) as Artifact;
}

describe('Governed issuer key basis (2026-12-07)', () => {
  test('the artifact says what it is and that it is operator-reported, not machine-captured here', () => {
    const artifact = readArtifact();
    assert.equal(artifact.schemaVersion, 'IIPS_GOVERNED_ISSUER_KEY_BASIS_V1');
    assert.match(artifact.provenance.kind, /operator-reported/i, 'it must not present itself as repository-produced');
    assert.match(artifact.provenance.limitation, /transcribed/i, 'the transcription limit is stated in the artifact');
    assert.equal(artifact.provenance.attestation, 'READ_ONLY');
    assert.equal(artifact.provenance.probeClass, 'DECLARED_IDENTIFIER_SELF_CONSISTENCY');
    assert.equal(artifact.provenance.result, 'PASS');
    assert.equal(artifact.provenance.counts.observed, 131);
    assert.equal(artifact.provenance.counts.resolved, 131);
    assert.equal(artifact.provenance.counts.unresolved, 0);
    assert.equal(artifact.provenance.counts.issuerKeyConflicts, 0);
    assert.match(artifact.provenance.command, /--verify-only --probe/, 'a read-only probe, never a publication');
  });

  test('the counts reconcile and the key mix is the governed one', () => {
    const { counts, byIsin } = readArtifact();
    assert.equal(Object.keys(byIsin).length, 65);
    assert.equal(counts.entries, 65);
    assert.equal(counts.cinKeyed, 64, '64 of 65 governed issuers are CIN-keyed');
    assert.equal(counts.equityIsinKeyed, 1, 'exactly one is equity-ISIN-keyed');
    assert.equal(counts.entries, counts.cinKeyed + counts.equityIsinKeyed);
    assert.equal(new Set(Object.values(byIsin)).size, 65, 'no two ISINs may name the same issuer here');
    for (const [isin, issuerId] of Object.entries(byIsin)) {
      assert.match(isin, /^[A-Z0-9]{12}$/, `${isin} is a 12-character ISIN`);
      assert.match(issuerId, /^IN:(CIN|EQISIN):[A-Z0-9]+$/, `${isin} maps to a governed issuer key`);
      if (issuerId.startsWith('IN:EQISIN:')) {
        assert.equal(issuerId, `IN:EQISIN:${isin}`, 'the one equity-ISIN-keyed issuer is keyed by its own ISIN');
      }
    }
  });

  test('ASK maps to the CIN issuer, and the equity-ISIN-keyed issuer is Bank of Baroda', () => {
    const { byIsin } = readArtifact();
    assert.equal(byIsin['INE491J01022'], 'IN:CIN:L34300DL1988PLC030342');
    const eqisin = Object.entries(byIsin).filter(([, id]) => id.startsWith('IN:EQISIN:'));
    assert.deepEqual(eqisin, [['INE028A01039', 'IN:EQISIN:INE028A01039']], 'the key style the ASK correction first assumed belongs to Baroda');
  });

  test('the mapping describes the same securities the successor package carries', () => {
    const { byIsin } = readArtifact();
    const roster = JSON.parse(readFileSync(join(SUCCESSOR, 'identity-sources', 'reconstructed-roster.json'), 'utf8')) as {
      securities: { isin: string; issuerId: string }[];
    };
    assert.deepEqual(
      roster.securities.map((security) => security.isin).sort(),
      Object.keys(byIsin).sort(),
      'no security in the package may be missing from the key basis, or the reverse',
    );
    for (const security of roster.securities) {
      assert.equal(security.issuerId, byIsin[security.isin], `${security.isin}: the security record uses the governed key`);
    }
  });
});
