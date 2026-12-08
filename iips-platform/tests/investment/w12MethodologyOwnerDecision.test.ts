/**
 * W12 — Valuation methodology: owner decision record of 2026-12-08 (policy level only).
 *
 * WHY THIS EXISTS. On 2026-12-08 the three policies the owner stated on 2026-12-06 ("coverage denominator =
 * the full eligible portfolio population …"; "missing values remain unavailable … stale values are never used
 * as current valuations"; "coverage thresholds must be based on actual-data evidence and presented to the
 * owner … no percentages are invented") were entered as the formal W12 governance record via
 * `docs/integration/W12-METHODOLOGY-OWNER-DECISION-RECORD-2026-12-08.md`, with an append-only §13 amendment to
 * the technical design and tracker §16.415. IRR renders no new decision; it writes the owner's stated policies
 * into governance. **No numeric parameter is set, no threshold is proposed, no acceptance is claimed, no code
 * is changed.** This suite pins exactly that boundary and fails closed on drift.
 */
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { join } from 'node:path';

const REPO_ROOT = join(__dirname, '..', '..', '..');
const DECISION = join(REPO_ROOT, 'docs', 'integration', 'W12-METHODOLOGY-OWNER-DECISION-RECORD-2026-12-08.md');
const DESIGN = join(REPO_ROOT, 'docs', 'integration', 'W12-VALUATION-METHODOLOGY-TECHNICAL-DESIGN-2026-11-23.md');
const TRACKER = join(REPO_ROOT, 'IIPS_V3_E2E_MASTER_TRACKER_AND_IRR_IPD_DECISION_REGISTER_2026-10-13.md');
const ASSESSMENT = join(REPO_ROOT, 'docs', 'integration', 'W12-ACTUAL-DATA-COVERAGE-ASSESSMENT-2026-12-06.md');
const sha256File = (rel: string): string =>
  createHash('sha256').update(readFileSync(join(REPO_ROOT, rel))).digest('hex');

const decision = (): string => readFileSync(DECISION, 'utf8');
const design = (): string => readFileSync(DESIGN, 'utf8');
const tracker = (): string => readFileSync(TRACKER, 'utf8');

describe('W12 methodology — owner decision record (2026-12-08), policy level only', () => {
  test('the decision record exists and carries the three owner policies verbatim', () => {
    assert.ok(existsSync(DECISION));
    const d = decision();
    assert.match(d, /Coverage denominator = the full eligible portfolio population\./);
    assert.match(d, /Missing or stale valuation data is \*\*not\*\* excluded from it\./);
    assert.match(d, /Missing values remain unavailable and are never converted to zero\./);
    assert.match(d, /Stale values are never used as current valuations\./);
    assert.match(d, /Coverage thresholds must be based on actual-data evidence and presented to the owner for approval\./);
    assert.match(d, /No percentages are invented/);
  });

  test('D1 and D2 are recorded as decided at POLICY level (no number attached)', () => {
    const d = decision();
    assert.match(d, /D1 — Coverage denominator: \*\*DECIDED \(policy\)\*\*/);
    assert.match(d, /D2 — Stale-observation concession: \*\*DECIDED \(policy\)\*\*/);
    assert.match(d, /\*\*No stale concession is granted\.\*\*/);
    assert.match(d, /missing ⇒ unavailable|never converted to zero/);
    assert.match(d, /D = Σ \|quantity_i\| × ltp_i` \*\*unrounded\*\*/);
    assert.doesNotMatch(d, /θM\s*(=|≥|≤|:)\s*[0-9]/, 'no numeric θM may be assigned anywhere in the record');
    assert.doesNotMatch(d, /maximum observation age\s*(=|:)\s*[0-9]/, 'no numeric max-age may be assigned');
  });

  test('D3: side-by-side publication mandated; switch threshold explicitly UNSET', () => {
    const d = decision();
    assert.match(d, /D3 — Value-versus-count weighting: \*\*DECIDED \(policy\)\*\*/);
    assert.match(d, /published side-by-side/i);
    assert.match(d, /\*\*No value-vs-count switch threshold is set\.\*\*/);
    assert.match(d, /The switch threshold symbol remains \*\*UNSET\*\*/);
    assert.match(d, /never conflated with Section K `θM`/);
  });

  test('every numeric Section K parameter remains UNSET/OPEN; W20 remains BLOCKED', () => {
    const d = decision();
    assert.match(d, /`θM` \(mandatory monetary coverage\).*UNESTABLISHED.*BLOCKED/s);
    assert.match(d, /Maximum observation age.*UNSET/s);
    assert.match(d, /t` \(valuation instant\).*OPEN \[O\]/s);
    assert.match(d, /Instrument unit multiplier.*OPEN \[E\], policy OPEN \[O\]/s);
    assert.match(d, /W20 remains\s*`?BLOCKED\/THETA_M_UNESTABLISHED`?/);
  });

  test('threshold-setting rule: actual-data evidence + owner approval; none proposed; synthetic ≠ evidence', () => {
    const d = decision();
    assert.match(d, /Threshold-setting rule \(θI, θF, θA, θM\): \*\*DECIDED \(rule\)\*\*/);
    assert.match(d, /actual-data evidence/i);
    assert.match(d, /presented to the owner/i);
    assert.match(d, /\*\*No threshold is proposed now\. No percentage is invented\.\*\*/);
    assert.match(d, /Synthetic vectors are verification of mechanics only/);
    assert.match(d, /conservative-bound route .* unavailable|conservative-bound route is unavailable|unavailable/s);
  });

  test('W05/W06 dependency finding is recorded as evidence-sources-for-numerics, not policy prerequisites', () => {
    const d = decision();
    assert.match(d, /W05\/W06 are evidence sources for the numeric parameters, not prerequisites for the policy decisions/i);
    assert.match(d, /IN PROGRESS — NOT COMPLETE, NOT ACCEPTED/);
    assert.match(d, /Roster qualification of the 64 unresolved rows/i);
  });

  test('the decision record claims NO acceptance of any kind', () => {
    const d = decision();
    assert.match(d, /W12 \*\*acceptance\*\* — not claimed/);
    assert.match(d, /No claim that W12 is complete/);
    assert.doesNotMatch(d, /W12 (is )?(COMPLETE|ACCEPTED|VERIFIED)/);
  });

  test('the design doc carries the append-only §13 amendment and keeps its prior sections', () => {
    const s = design();
    assert.match(s, /## 13\. Amendment 2026-12-08/);
    assert.match(s, /W12-METHODOLOGY-OWNER-DECISION-RECORD-2026-12-08\.md/);
    assert.match(s, /## 10\. Amendment 2026-11-24/);
    assert.match(s, /## 11\./);
    assert.match(s, /## 12\./);
    assert.match(s, /Amended 2026-12-08/);
  });

  test('the tracker records §16.415 and keeps §16.414', () => {
    const t = tracker();
    assert.match(t, /## 16\.415 Investment \/ W12 `valuation methodology`/);
    assert.match(t, /§16\.414/);
    assert.match(t, /Next free line: §16\.416/);
  });

  test('historical records are preserved byte-identically', () => {
    assert.equal(sha256File('docs/integration/W12-ACTUAL-DATA-COVERAGE-ASSESSMENT-2026-12-06.md'),
      'e181fd2d226492ea674f43010d792007decde3c604f0e4665f0825dda03e9197');
    assert.equal(sha256File('docs/integration/W12-COMPLETION-VERIFICATION-2026-12-06.md'),
      '2cf6a3975d6830a6a3d28a870db14400a1230e713abd57ca8bd188e8b19b0c74');
    assert.equal(sha256File('evidence/w12-dep7-export-reconciliation-receipt-2026-12-08/00-receipt.json'),
      '4ba1492f274424873c3bbfae59c6abaeefb17b74a1b98d143c325788ce7af701');
    assert.equal(sha256File('evidence/w12-dep7-export-reconciliation-receipt-2026-12-08/README.md'),
      'bdd0dc77eb2c9d21a372ff910e4833cb63edf353accab8c7e08632347d4246ac');
  });

  test('fail-closed: the record never assigns a numeric threshold or a stale allowance', () => {
    const d = decision();
    assert.match(d, /Stale values are never used as current valuations/);
    assert.match(d, /No claim that stale data may be used/);
    assert.match(d, /no haircut, discount/);
    assert.doesNotMatch(d, /(switch|θ)[^.]{0,60}(=|at|of) [0-9]+ ?%/i);
    assert.match(d, /the 65-holding population|65-holding/);
    assert.match(d, /B-06 \*\*OPEN\*\*/);
    assert.match(d, /NOT_ASSERTED/);
  });
});
