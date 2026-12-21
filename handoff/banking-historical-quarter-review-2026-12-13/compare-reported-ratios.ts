// Fixed, local, descriptive comparison only: no portfolio, score, source fetch,
// W10/W11 execution or general-purpose historical input admission.
import { HDFC_LOCAL_PILOT } from '../hdfc-bank-pilot-2026-12-13/local_hdfc_q2_score';
import { ICICI_LOCAL_PILOT } from '../icici-bank-pilot-2026-12-13/local_icici_q2_score';

type Id = 'BM-001' | 'BM-002' | 'BM-003' | 'BM-004' | 'BM-005' | 'BM-006' | 'BM-014' | 'BM-015';
type Q1Row = Readonly<{ id: Id; label: string; value: number; caveat: string }>;
const definitions: Readonly<Record<'HDFC' | 'ICICI', readonly Q1Row[]>> = {
  HDFC: [
    { id: 'BM-001', label: 'ROA', value: 1.85, caveat: 'Presentation value; convention unconfirmed; statutory nonannualised ROA differs.' },
    { id: 'BM-002', label: 'ROE', value: 13.8, caveat: 'Reported convention unconfirmed.' },
    { id: 'BM-003', label: 'NIM', value: 3.40, caveat: 'Interest-earning assets; no added annualisation.' },
    { id: 'BM-004', label: 'CASA', value: 32.3, caveat: 'Period-end, not average.' },
    { id: 'BM-005', label: 'GNPA', value: 1.17, caveat: 'Gross advances; cross-bank basis differs.' },
    { id: 'BM-006', label: 'NNPA', value: 0.41, caveat: 'Net advances; cross-bank basis differs.' },
    { id: 'BM-014', label: 'CET1', value: 17.4, caveat: 'Profit-inclusion comparability unconfirmed.' },
    { id: 'BM-015', label: 'Total CAR', value: 19.6, caveat: 'Mixed displayed precision: Q1 19.6%, Q2 18.87%; profit inclusion unconfirmed.' },
  ],
  ICICI: [
    { id: 'BM-001', label: 'ROA', value: 2.49, caveat: 'Issuer reports annualised; no added annualisation.' },
    { id: 'BM-002', label: 'ROE', value: 17.1, caveat: 'Reported convention unconfirmed.' },
    { id: 'BM-003', label: 'NIM', value: 4.36, caveat: 'Headline includes 8bp tax-refund benefit; Q1 denominator unverified; Q2 basis user-attested only.' },
    { id: 'BM-004', label: 'CASA', value: 39.5, caveat: 'Period-end, not average.' },
    { id: 'BM-005', label: 'GNPA', value: 1.38, caveat: 'Gross customer assets including credit substitutes; cross-bank basis differs.' },
    { id: 'BM-006', label: 'NNPA', value: 0.35, caveat: 'Net customer assets including credit substitutes; cross-bank basis differs.' },
    { id: 'BM-014', label: 'CET1', value: 16.19, caveat: 'Includes period profits; peer comparability unconfirmed.' },
    { id: 'BM-015', label: 'Total CAR', value: 16.84, caveat: 'Includes period profits; peer comparability unconfirmed.' },
  ],
};

// All source figures here are at most two decimal places. Convert to integer
// hundredths of a percentage point before subtraction, avoiding binary drift.
function hundredths(value: number): number {
  const scaled = value * 100;
  if (!Number.isFinite(value) || Math.abs(scaled - Math.round(scaled)) > 1e-8) throw Error('Unsupported ratio precision');
  return Math.round(scaled);
}
export function compareReportedRatios() {
  const snapshots = { HDFC: HDFC_LOCAL_PILOT, ICICI: ICICI_LOCAL_PILOT };
  const banks = (['HDFC', 'ICICI'] as const).map(bank => {
    const snapshot = snapshots[bank];
    if (snapshot.scope !== 'STANDALONE' || snapshot.periodEnd !== '2026-09-30' || snapshot.asOfEod !== '2026-12-13' || snapshot.ratios.length !== 8) throw Error('Unexpected Q2 snapshot');
    const rows = definitions[bank].map(q1 => {
      const matches = snapshot.ratios.filter(r => r.id === q1.id);
      if (matches.length !== 1) throw Error('Missing or duplicate Q2 ratio');
      const q2 = matches[0].value;
      return { id: q1.id, label: q1.label, q1Percent: q1.value, q2Percent: q2,
        changePercentagePoints: (hundredths(q2) - hundredths(q1.value)) / 100, caveat: q1.caveat };
    });
    return { bank, rows };
  });
  return {
    status: 'DESCRIPTIVE_SOURCE_REVIEW_ONLY', scope: 'STANDALONE',
    q1: { periodEnd: '2026-06-30', workingHistoricalEodIst: '2026-09-12', inputStatus: 'REVIEW_LEADS_NOT_ADMITTED' },
    q2: { periodEnd: '2026-09-30', asOfEodIst: '2026-12-13', inputStatus: 'EXISTING_LOCAL_SNAPSHOT' },
    notice: 'Single-user local offline review. Differences are Q2 minus Q1 in percentage points; no new score, annualisation, holdings inference or W10/W11. Quarterly thresholds are unvalidated; growth, operating efficiency and valuation are neutral 50 in existing scores, not measured. Historical availability and basis caveats remain; see Q1-EVIDENCE-REVIEW.md.',
    iciciNimContext: {
      status: 'LATER_Q2_DISCLOSURE_CONTEXT_ONLY_NOT_SCORING_INPUT',
      q1ExTaxRefundPercent: 4.28,
      q2HeadlinePercent: 4.18,
      differencePercentagePoints: (hundredths(4.18) - hundredths(4.28)) / 100,
      note: 'The issuer calls the Q2 tax-refund impact negligible, not zero. This is a displayed-figure comparison, not an exact adjusted change or confirmed like-for-like denominator. The October Q2 disclosure is not evidence of Q1 cutoff availability.',
      source: 'https://www.icici.bank.in/about-us/news-room/2026/performance-review-quarter-ended-september-30-2026',
    },
    banks,
  };
}
if (require.main === module) {
  try {
    if (process.argv.length !== 2) throw Error('This fixed comparison accepts no arguments.');
    console.log(JSON.stringify(compareReportedRatios(), null, 2));
  } catch (error) {
    console.error(error instanceof Error ? error.message : 'Comparison failed');
    process.exitCode = 1;
  }
}
