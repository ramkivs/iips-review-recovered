/**
 * W12 — Identity-roster resolution for the 64 unmatched rows (2026-12-08).
 *
 * WHY THIS EXISTS. STL-08-W13-20261201T164928Z recorded 64 `IDENTITY_UNRESOLVED` rows (only `30:INFY`
 * valued). Recommended step (b) of `W12-ACTUAL-DATA-COVERAGE-ASSESSMENT-2026-12-06.md` commissioned
 * resolution of those 64 rows. The record `docs/integration/W12-IDENTITY-ROSTER-RESOLUTION-64-2026-12-08.md`
 * and the machine-readable trace `evidence/w12-identity-roster-resolution-2026-12-08/identity-roster-resolution-64.json`
 * establish, against accepted and hash-pinned bytes (Order 12 acceptance, D6 install, frozen ODR Group 1,
 * governed overlay), that every one of the 64 rows carries an admissible identity basis. **No decision is
 * rendered here, nothing is installed, no re-run or coverage re-measurement is claimed, and no acceptance is
 * claimed for W12/W13/W15/W20.** This suite pins exactly that boundary and fails closed on drift.
 */
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { join } from 'node:path';

const REPO_ROOT = join(__dirname, '..', '..', '..');
const RECORD = join(REPO_ROOT, 'docs', 'integration', 'W12-IDENTITY-ROSTER-RESOLUTION-64-2026-12-08.md');
const EVIDENCE_JSON = join(REPO_ROOT, 'evidence', 'w12-identity-roster-resolution-2026-12-08', 'identity-roster-resolution-64.json');
const SHA256SUMS = join(REPO_ROOT, 'evidence', 'w12-identity-roster-resolution-2026-12-08', 'SHA256SUMS.txt');
const TRACKER = join(REPO_ROOT, 'IIPS_V3_E2E_MASTER_TRACKER_AND_IRR_IPD_DECISION_REGISTER_2026-10-13.md');
const sha256File = (rel: string): string =>
  createHash('sha256').update(readFileSync(join(REPO_ROOT, rel))).digest('hex');

const RECORD_SHA256 = '6c9f78d95893e4a9a3f967b2e10b77673722176f4a51d22d3d9589181e46e763';
const JSON_SHA256 = 'e2bfd3547004eee55ca73858ba783e3a41715a1f3576107f728d58588167059e';

const trace = (): any => JSON.parse(readFileSync(EVIDENCE_JSON, 'utf8'));
const record = (): string => readFileSync(RECORD, 'utf8');
const tracker = (): string => readFileSync(TRACKER, 'utf8');

describe('W12 identity-roster resolution (2026-12-08) — the record and its boundaries', () => {
  test('the record and machine-readable trace exist and are byte-pinned', () => {
    assert.ok(existsSync(RECORD));
    assert.ok(existsSync(EVIDENCE_JSON));
    assert.ok(existsSync(SHA256SUMS));
    assert.equal(sha256File('docs/integration/W12-IDENTITY-ROSTER-RESOLUTION-64-2026-12-08.md'), RECORD_SHA256);
    assert.equal(sha256File('evidence/w12-identity-roster-resolution-2026-12-08/identity-roster-resolution-64.json'), JSON_SHA256);
    assert.match(readFileSync(SHA256SUMS, 'utf8'), new RegExp(`^${JSON_SHA256}  identity-roster-resolution-64\\.json`));
  });

  test('all 65 rows are traced; exactly 64 were IDENTITY_UNRESOLVED at STL-08', () => {
    const t = trace();
    assert.equal(t.schemaVersion, 'IIPS_W12_IDENTITY_ROSTER_RESOLUTION_V1');
    assert.equal(t.recordId, 'W12-IDENTITY-ROSTER-RESOLUTION-64-2026-12-08');
    assert.equal(t.rows.length, 65);
    const unresolved = t.rows.filter((r: any) => r.unresolvedAtStl08 === true);
    assert.equal(unresolved.length, 64);
    const valued = t.rows.filter((r: any) => r.stl08Status === 'VALUED');
    assert.deepEqual(valued.map((r: any) => r.rowId), ['30:INFY']);
  });

  test('dispositions: 63 resolvable on admissible evidence, 1 via the accepted D5 series-variant treatment, 0 ambiguous/conflicting/unresolvable', () => {
    const t = trace();
    assert.deepEqual(t.dispositions, {
      RESOLVABLE_ADMISSIBLE_EVIDENCE: 63,
      RESOLVABLE_VIA_ACCEPTED_SERIES_VARIANT_TREATMENT: 1,
      NOT_APPLICABLE_ALREADY_VALUED_STL08: 1,
    });
    assert.deepEqual(t.aggregate, {
      rowsTotal: 65,
      rowsUnresolvedAtStl08: 64,
      resolvableAdmissibleEvidence: 63,
      resolvableViaAcceptedSeriesVariantTreatment: 1,
      notApplicableAlreadyValued: 1,
      ambiguous: 0,
      conflicting: 0,
      unresolvable: 0,
    });
    const ask = t.rows.find((r: any) => r.rowId === '5:ASKAUTOLTD');
    assert.equal(ask.storedSecurityId, 'ISIN:INE491J01022:B');
    assert.equal(ask.disposition, 'RESOLVABLE_VIA_ACCEPTED_SERIES_VARIANT_TREATMENT');
    assert.match(ask.listingBinding.bindingNote, /IN:BSE:544022:B:EQUITY/);
    assert.match(ask.listingBinding.bindingNote, /seriesVariants/);
    assert.match(ask.listingBinding.bindingNote, /strict series equality/);
  });

  test('every row binds on ISIN + series; no name/symbol-only inference anywhere', () => {
    const t = trace();
    for (const r of t.rows) {
      assert.match(r.isin, /^INE[0-9A-Z]{9}$/);
      assert.equal(r.storedSecurityId, `ISIN:${r.isin}:${r.storedSeries}`);
      assert.equal(r.roster.securityId, `IN:ISIN:${r.isin}`);
      assert.match(r.w06.failureReason ?? (r.stl08Status === 'VALUED' ? 'VALUED' : ''), /ISIN_NOT_IN_ROSTER|VALUED/);
      assert.ok(r.brokerSymbol.length > 0);
      assert.ok((r.notes as string[]).every((n) => typeof n === 'string' && n.length > 0));
    }
    // stored D114 series is EQ for 64 rows; ASKAUTOLTD is the recorded B-series exception
    assert.deepEqual(
      t.rows.filter((r: any) => r.storedSeries !== 'EQ').map((r: any) => r.rowId),
      ['5:ASKAUTOLTD'],
    );
  });

  test('CIN-key correctness: accepted roster CINs equal overlay verified CINs; BANKBARODA is EQUITY_ISIN-keyed', () => {
    const t = trace();
    let cinKeyed = 0;
    for (const r of t.rows) {
      if (r.roster.issuerKeyBasis === 'EQUITY_ISIN') {
        assert.equal(r.rowId, '6:BANKBARODA');
        assert.equal(r.overlay.verifiedCin, null);
        assert.equal(r.overlay.status, 'EXEMPT_STATUTORY_BODY_NO_MCA_CIN');
        continue;
      }
      cinKeyed += 1;
      assert.equal(r.roster.issuerKeyBasis, 'CIN');
      assert.ok(r.overlay.verifiedCin, `${r.rowId} lacks an overlay verified CIN`);
      assert.equal(r.roster.issuerId, `IN:CIN:${r.overlay.verifiedCin}`);
    }
    assert.equal(cinKeyed, 64);
    // deposit CINs are explicitly marked superseded and never used as identity evidence
    for (const r of t.rows) {
      assert.equal(r.deposit.cinSupersededBy.includes('synthetic'), true);
    }
  });

  test('the W06 failure cause is recorded as ISIN_NOT_IN_ROSTER against a 3-issuer runtime roster, not as data conflict', () => {
    const t = trace();
    for (const r of t.rows) {
      if (r.stl08Status === 'IDENTITY_UNRESOLVED') {
        assert.equal(r.w06.identityState, 'UNMATCHED');
        assert.equal(r.w06.failureReason, 'ISIN_NOT_IN_ROSTER');
      }
    }
    const d = record();
    assert.match(d, /3 issuers \/ 3 securities \/ 5 listings/);
    assert.match(d, /REL-1-INFOSYS-2026-11-06/);
    assert.match(d, /ISIN_NOT_IN_ROSTER/);
    assert.match(d, /PERSONAL-fa8ad7bc-efec-5562-cfbd-de362b782fa2:0001/);
  });

  test('the record claims no acceptance, no re-run, no coverage re-measurement; population and θM stand', () => {
    const d = record();
    assert.match(d, /No acceptance of any kind is claimed/i);
    assert.match(d, /No re-run and no new measurement/);
    assert.match(d, /`observedCoverageOfStored` 2\.47/);
    assert.match(d, /W20 remains `BLOCKED\/THETA_M_UNESTABLISHED`/);
    assert.match(d, /Population \*\*65\*\*, universe \*\*2,390\*\*/);
    assert.match(d, /sector classification \*\*NOT accepted\*\*/i);
    assert.match(d, /B-06 \*\*OPEN\*\*/);
    assert.match(d, /`D7` \*\*OPEN\*\*/);
    assert.doesNotMatch(d, /W12 (is )?(COMPLETE|ACCEPTED)/);
    assert.doesNotMatch(d, /θM\s*=\s*[0-9]/);
  });

  test('the record names the recommended next measurement act and keeps it with the owner', () => {
    const d = record();
    assert.match(d, /new revision capture/i);
    assert.match(d, /STL-04/);
    assert.match(d, /STL-08/);
    assert.match(d, /Authorize/);
    assert.match(d, /recommended step \(c\)/);
  });

  test('the tracker records §16.416 and moves the next free line to §16.417', () => {
    const t = tracker();
    assert.match(t, /## 16\.416 Investment \/ W12 `identity-roster resolution`/);
    assert.match(t, /§16\.417/);
  });

  test('historical records are preserved byte-identically', () => {
    assert.equal(sha256File('docs/integration/W12-ACTUAL-DATA-COVERAGE-ASSESSMENT-2026-12-06.md'),
      'e181fd2d226492ea674f43010d792007decde3c604f0e4665f0825dda03e9197');
    assert.equal(sha256File('docs/integration/W12-METHODOLOGY-OWNER-DECISION-RECORD-2026-12-08.md'),
      '1bcf49043e6262899b6ab9feeaeb1cdacd28c631999a50203c0d3a85e822a93f');
    assert.equal(sha256File('docs/integration/W12-ORDER12-GOVERNED-ROSTER-ACCEPTANCE-2026-12-07.md'),
      '85733b06b1de29985d5f660ed82a835223ca7b930207dca10a92123e838e997c');
  });
});
