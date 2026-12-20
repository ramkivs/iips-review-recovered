/** Explicitly opted-in, client-only view of a fixed local assessment snapshot.
 * No transport, portfolio mutation, W10/W11 execution or identity resolution.
 */
import snapshot from './localHdfcAssessment.generated.json';
import type { UserPortfolioHolding } from '../../api/userPortfolios';

function isHdfc(holding: UserPortfolioHolding): boolean {
  if (holding.active !== true) return false;
  const flat = holding.isin;
  const nested = holding.securityIdentity;
  if (flat != null && typeof flat !== 'string') return false;
  if (nested != null && (typeof nested !== 'object' || typeof nested.isin !== 'string' || !nested.isin.trim())) return false;
  const a = typeof flat === 'string' && flat.trim() ? flat.trim().toUpperCase() : null;
  const b = nested?.isin.trim().toUpperCase() ?? null;
  return !(a && b && a !== b) && (a || b) === snapshot.isin;
}

export function PersonalLocalBankingAssessment({ holdings, enabled }: {
  readonly holdings: readonly UserPortfolioHolding[];
  readonly enabled: boolean;
}) {
  if (!enabled) return null;
  return (
    <section aria-label="Local banking assessments">
      <p>Saved portfolio rows only. Exact ISIN match is a local association, not identity verification.</p>
      <p>HDFC result: historical provisional standalone Q2 FY27, 13 December 2026 EOD; not a current score.
        Quarterly thresholds are unvalidated. Growth, operating efficiency and valuation are neutral 50.
        Reported ROA, ROE and IEA NIM are used without added annualisation; issuer conventions and CASA availability by that date are uncertain.
      </p>
      <p>This local snapshot is separate from W10/W11 and does not use price.</p>
      <table aria-label="Local banking assessment screener">
        <thead><tr><th scope="col">Holding</th><th scope="col">Assessment</th></tr></thead>
        <tbody>{holdings.map((holding, index) => (
          <tr key={index}><td>{holding.symbol}</td><td>{isHdfc(holding)
            ? <><strong>{snapshot.composite.toFixed(1)} / 100</strong> · historical provisional</>
            : 'Unavailable'}</td></tr>
        ))}</tbody>
      </table>
      {holdings.some(isHdfc) ? <details>
        <summary>HDFC Banking pillar breakdown</summary>
        <p>Asset quality {snapshot.pillars['asset-quality']}; profitability {snapshot.pillars.profitability}; funding {snapshot.pillars['funding-quality']}; capital {snapshot.pillars['capital-strength']}.
          Growth, operating efficiency and valuation are each neutral 50.</p>
        <p>Source ratios and the detailed calculation remain in the offline HDFC viewer.</p>
      </details> : null}
    </section>
  );
}
