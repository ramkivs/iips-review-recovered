// P1 diagnostic: real identifier against a deliberately limited archived roster, plus synthetic banking mechanics.
// No real portfolio, live data or HDFC financial assessment is asserted.
import { resolve as path } from 'node:path';
import { loadIdentitySourcesFromDir } from '../../iips-platform/src/investment/identity/sources';
import { resolveIdentity } from '../../iips-platform/src/investment/identity/resolver';
import { executePortfolioEngines, type PortfolioHoldingEvidence, type PortfolioRevisionEvidence } from '../../iips-platform/src/investment/execution';
import { AS_OF, BANK, BANK_METRICS, bankDataset } from '../../iips-platform/tests/investment/w10Fixtures';

const dir = path(__dirname, '../../evidence/real-issuer/REL-1-INFOSYS-2026-11-06/identity');
const source = loadIdentitySourcesFromDir(dir);
if (!source.available) throw new Error('Archived Infosys-only identity files failed to load');
const identity = resolveIdentity({ observationId: 'P1-hdfc-example', source: 'HOLDING', isin: 'INE040A01034', symbol: 'HDFCBANK', exchange: 'NSE', series: 'EQ', cin: null, companyIdHint: null }, { sources: source.sources, asOf: '2026-09-30' });
const hdfcHolding: PortfolioHoldingEvidence = { holdingIndex: 0, securityId: identity.securityId, isin: 'INE040A01034', series: 'EQ', issuerId: identity.issuerId, identityState: identity.state, resolutionBasis: identity.resolutionBasis, assessable: identity.state === 'RESOLVED' && identity.listingId !== null, reason: identity.failure?.reason ?? null, weightPercentage: null };
const portfolio = (holding: PortfolioHoldingEvidence): PortfolioRevisionEvidence => ({ portfolioId: 'p1-isolated-diagnostic', revision: 1, readSource: 'ISOLATED_TEST_NOT_REAL_PORTFOLIO', observedAt: '2026-09-30T10:00:00Z', ownerBindingRef: null, holdings: [holding] });
const hdfcRefusal = executePortfolioEngines({ content: bankDataset(), portfolio: portfolio(hdfcHolding), asOf: AS_OF });
const syntheticHolding: PortfolioHoldingEvidence = { holdingIndex: 0, securityId: 'IN:ISIN:IN0000000037', isin: 'IN0000000037', series: 'EQ', issuerId: BANK, identityState: 'RESOLVED', resolutionBasis: 'ISIN', assessable: true, reason: null, weightPercentage: null };
const control = (content = bankDataset(), allow = false) => executePortfolioEngines({ content, portfolio: portfolio(syntheticHolding), asOf: AS_OF, ...(allow ? {policy: {allowClosingBalanceRatioDerivations: true}} : {}) });
const defaultPolicy = control();
const permittedControl = control(bankDataset(), true);
const missingControl = control(bankDataset({ metrics: BANK_METRICS.filter(m => m.metricId !== 'BM_NIM') }), true);
if (identity.state !== 'UNMATCHED' || hdfcRefusal.executions.length !== 0) throw new Error('Unexpected limited-roster HDFC result');
if (defaultPolicy.executions.length !== 0 || permittedControl.executions.length !== 1 || missingControl.executions.length !== 0) throw new Error('Unexpected synthetic control result');
const summarise = (r: ReturnType<typeof executePortfolioEngines>) => ({ holdings: r.holdings, summary: r.summary, refusals: r.refusals, outputs: r.executions.map(e => ({ engineId: e.engineId, output: e.output, omittedInputs: e.omittedInputs })) });
console.log(JSON.stringify({ classification: 'DIAGNOSTIC_ONLY_NOT_A_REAL_USER_PORTFOLIO_OR_HDFC_SCORE', scope: 'HDFC identifier is tested only against the archived Infosys-specific identity source. Its unmatched result proves no conclusion about the deployed roster. Synthetic controls use a fictional bank, fictional portfolio and fabricated test inputs.', identitySource: 'evidence/real-issuer/REL-1-INFOSYS-2026-11-06/identity', hdfcIdentity: identity, hdfcRefusal: summarise(hdfcRefusal), syntheticDefaultPolicy: summarise(defaultPolicy), syntheticClosingBalanceOptIn: summarise(permittedControl), syntheticMissingNim: summarise(missingControl) }, null, 2));
