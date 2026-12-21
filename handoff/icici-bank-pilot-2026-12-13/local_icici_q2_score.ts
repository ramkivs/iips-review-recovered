// Fixed personal, offline snapshot. No APIs, portfolio reads or W10/W11 routing.
import { BankingScoreEngine } from '../../iips-platform/src/sector-engines/banking/scoring/BankingScoreEngine';
import { HDFC_LOCAL_PILOT, localHdfcQ2Score } from '../hdfc-bank-pilot-2026-12-13/local_hdfc_q2_score';

const required = ['BM-001', 'BM-002', 'BM-003', 'BM-004', 'BM-005', 'BM-006', 'BM-014', 'BM-015'] as const;
type Metric = typeof required[number];
type Ratio = { readonly id: Metric; readonly value: number };
export interface IciciSnapshot {
  readonly issuer: string;
  readonly isin: string;
  readonly scope: string;
  readonly periodEnd: string;
  readonly asOfEod: string;
  readonly ratios: readonly Ratio[];
}
export const ICICI_LOCAL_PILOT: IciciSnapshot = Object.freeze({
  issuer: 'ICICI Bank Ltd', isin: 'INE090A01021', scope: 'STANDALONE',
  periodEnd: '2026-09-30', asOfEod: '2026-12-13',
  ratios: Object.freeze([
    { id: 'BM-001', value: 2.26 }, { id: 'BM-002', value: 16.6 },
    { id: 'BM-003', value: 4.18 }, { id: 'BM-004', value: 36.1 },
    { id: 'BM-005', value: 1.20 }, { id: 'BM-006', value: 0.30 },
    { id: 'BM-014', value: 16.01 }, { id: 'BM-015', value: 16.68 },
  ].map(r => Object.freeze(r as Ratio))),
});

// This is intentionally a fixed snapshot, not a general-purpose input admission
// path. Reject altered inputs, duplicates and omissions before the engine can
// replace missing inputs with neutral values.
export function scoreIcici(snapshot: IciciSnapshot = ICICI_LOCAL_PILOT) {
  if (!snapshot || snapshot.issuer !== ICICI_LOCAL_PILOT.issuer || snapshot.isin !== ICICI_LOCAL_PILOT.isin ||
      snapshot.scope !== 'STANDALONE' || snapshot.periodEnd !== '2026-09-30' || snapshot.asOfEod !== '2026-12-13' ||
      !Array.isArray(snapshot.ratios) || snapshot.ratios.length !== required.length) throw new Error('Invalid ICICI pilot snapshot');
  const values: Record<string, number> = {};
  for (const r of snapshot.ratios) {
    if (!r || !required.includes(r.id) || Object.hasOwn(values, r.id) || !Number.isFinite(r.value)) throw new Error('Invalid ICICI ratio');
    const expected = ICICI_LOCAL_PILOT.ratios.find(x => x.id === r.id);
    if (!expected || r.value !== expected.value) throw new Error('ICICI ratio differs from reviewed snapshot');
    values[r.id] = r.value;
  }
  return {
    status: 'LOCAL_PROVISIONAL_ONLY', issuer: snapshot.issuer, scope: snapshot.scope,
    periodEnd: snapshot.periodEnd, asOfEod: snapshot.asOfEod,
    identity: { isin: snapshot.isin, association: 'MANUAL_UNVERIFIED' },
    policy: {
      type: 'REPORTED_RATIO_ONLY', allow_silent_annualisation: false,
      quarterly_thresholds: 'UNVALIDATED_FOR_INTERIM',
      roe: { annualisation_basis: 'UNCONFIRMED' },
      nim: { reported_annualisation: 'NUMBER_OF_MONTHS', denominator: 'AVERAGE_INTEREST_EARNING_ASSETS', basis_status: 'BASIS_USER_ATTESTED' },
      casa: { basis: 'PERIOD_END', average_percent_metadata_only: 35.8 },
      npa: { basis: 'CUSTOMER_ASSETS_BASIS', peer_basis_match: 'CAVEATED' },
      capital: { profits: 'INCLUDING_PERIOD_PROFITS' },
    },
    ratios: snapshot.ratios.map(r => ({ ...r })),
    ...new BankingScoreEngine().score(values),
    caveats: [
      'Single-user local provisional snapshot; not a certified, current, live or W10/W11 score.',
      'Quarterly thresholds are UNVALIDATED_FOR_INTERIM. Growth, operating efficiency and valuation are neutral 50, not measured.',
      'ROE convention unconfirmed; NIM denominator is user-attested, not independently verified. No additional annualisation.',
      'Customer-assets NPA basis limits comparability with advances-based peer ratios.',
      'Publication availability and revision checks remain manual; date printed on a document is not dissemination evidence.',
      'ISIN is an unverified manual association; no security identity, market valuation or investment recommendation is inferred.',
    ],
  };
}

export function sideBySide() {
  const hdfc = localHdfcQ2Score(HDFC_LOCAL_PILOT);
  const icici = scoreIcici();
  return {
    mode: 'SINGLE_USER_OFFLINE_PROVISIONAL', asOfEod: icici.asOfEod,
    scope: 'STANDALONE_Q2_FY27',
    thresholds: 'UNVALIDATED_FOR_INTERIM', peerBasisMatch: 'CAVEATED',
    notice: 'Fixed reported ratios only; neutral 50 growth, operating efficiency and valuation. Not W10/W11, a live score or investment advice.',
    hdfc: { issuer: hdfc.issuer, composite: hdfc.composite, pillars: hdfc.pillars, caveats: hdfc.caveats },
    icici,
  };
}
if (require.main === module) {
  try {
    if (process.argv.length !== 2) throw new Error('This fixed local pilot accepts no arguments.');
    console.log(JSON.stringify(sideBySide(), null, 2));
  } catch (error) {
    console.error(error instanceof Error ? error.message : 'Local pilot failed');
    process.exitCode = 1;
  }
}
