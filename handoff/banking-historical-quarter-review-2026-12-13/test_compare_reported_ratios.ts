import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { compareReportedRatios } from './compare-reported-ratios';
import { HDFC_LOCAL_PILOT, localHdfcQ2Score } from '../hdfc-bank-pilot-2026-12-13/local_hdfc_q2_score';
import { ICICI_LOCAL_PILOT, scoreIcici } from '../icici-bank-pilot-2026-12-13/local_icici_q2_score';

test('fixed comparison reproduces all sixteen displayed differences without changing snapshots', () => {
  const before = JSON.stringify([HDFC_LOCAL_PILOT, ICICI_LOCAL_PILOT]);
  const report = compareReportedRatios();
  assert.equal(JSON.stringify([HDFC_LOCAL_PILOT, ICICI_LOCAL_PILOT]), before);
  assert.deepEqual(report.banks.map(b => b.rows.map(r => r.changePercentagePoints)), [
    [-0.07, -0.3, -0.08, -0.7, -0.06, -0.04, -0.3, -0.73],
    [-0.23, -0.5, -0.18, -3.4, -0.18, -0.05, -0.18, -0.16],
  ]);
  assert.equal(localHdfcQ2Score(HDFC_LOCAL_PILOT).composite, 69.6);
  assert.equal(scoreIcici().composite, 74.8);
});

test('output identifies unadmitted Q1, separate clocks and material basis caveats', () => {
  const r = compareReportedRatios();
  assert.equal(r.status, 'DESCRIPTIVE_SOURCE_REVIEW_ONLY');
  assert.equal(r.q1.inputStatus, 'REVIEW_LEADS_NOT_ADMITTED');
  assert.equal(r.q1.workingHistoricalEodIst, '2026-09-12');
  assert.equal(r.q2.asOfEodIst, '2026-12-13');
  assert.match(r.notice, /no new score/);
  assert.doesNotMatch(JSON.stringify(r), /"composite"|"pillars"|"holding"\s*:/);
  assert.match(r.banks[1].rows.find(row => row.id === 'BM-003')!.caveat, /denominator unverified/);
  assert.match(r.banks[1].rows.find(row => row.id === 'BM-004')!.caveat, /Period-end/);
  assert.match(r.banks[1].rows.find(row => row.id === 'BM-005')!.caveat, /cross-bank basis differs/);
  assert.match(r.banks[0].rows.find(row => row.id === 'BM-015')!.caveat, /Mixed displayed precision/);
});

test('fixed browser comparison data matches the local generator exactly', () => {
  const path = `${__dirname}/../../frontend/src/features/personal-portfolio/localBankingQuarterComparison.generated.json`;
  assert.deepEqual(JSON.parse(readFileSync(path, 'utf8')), compareReportedRatios());
});

test('issuer tax-refund context is separate from unchanged headline inputs', () => {
  const report = compareReportedRatios();
  const context = report.iciciNimContext;
  assert.equal(context.status, 'LATER_Q2_DISCLOSURE_CONTEXT_ONLY_NOT_SCORING_INPUT');
  assert.equal(context.q1ExTaxRefundPercent, 4.28);
  assert.equal(context.q2HeadlinePercent, 4.18);
  assert.equal(context.differencePercentagePoints, -0.10);
  assert.match(context.note, /negligible, not zero/);
  assert.match(context.note, /not evidence of Q1 cutoff availability/);
  const headline = report.banks[1].rows.find(row => row.id === 'BM-003')!;
  assert.equal(headline.q1Percent, 4.36);
  assert.equal(headline.q2Percent, 4.18);
  assert.equal(headline.changePercentagePoints, -0.18);
});
