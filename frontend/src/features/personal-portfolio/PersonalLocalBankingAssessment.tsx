/** Explicitly opted-in, client-only view of fixed local assessment snapshots.
 * No transport, portfolio mutation, W10/W11 execution or identity resolution.
 */
import hdfc from './localHdfcAssessment.generated.json';
import icici from './localIciciAssessment.generated.json';
import type { UserPortfolioHolding } from '../../api/userPortfolios';

function matchesIsin(holding: UserPortfolioHolding, isin: string): boolean {
  if (holding.active !== true) return false;
  const flat = holding.isin;
  const nested = holding.securityIdentity;
  if (flat != null && typeof flat !== 'string') return false;
  if (nested != null && (typeof nested !== 'object' || typeof nested.isin !== 'string' || !nested.isin.trim())) return false;
  const a = typeof flat === 'string' && flat.trim() ? flat.trim().toUpperCase() : null;
  const b = nested?.isin.trim().toUpperCase() ?? null;
  return !(a && b && a !== b) && (a || b) === isin;
}

export function PersonalLocalBankingAssessment({ holdings, enabled }: {
  readonly holdings: readonly UserPortfolioHolding[];
  readonly enabled: boolean;
}) {
  if (!enabled) return null;
  const hasHdfc = holdings.some(holding => matchesIsin(holding, hdfc.isin));
  const hasIcici = holdings.some(holding => matchesIsin(holding, icici.isin));
  return (
    <section aria-label="Local banking assessments">
      <p>Saved portfolio rows only. Exact ISIN match is a local association, not identity verification.</p>
      <p>Historical provisional standalone Q2 FY27, 13 December 2026 EOD; not current scores.
        Quarterly thresholds are unvalidated. Growth, operating efficiency and valuation are neutral 50.
        Reported ratios are used without added annualisation.
      </p>
      <p>This local snapshot is separate from W10/W11 and does not use price.</p>
      {hasHdfc ? <p>HDFC: reported ROA, ROE and IEA NIM are used without added annualisation; issuer conventions and CASA availability by that date are uncertain.</p> : null}
      {hasIcici ? <p>ICICI: ROE annualisation convention is unconfirmed; the NIM denominator is user-attested, not independently verified. Customer-assets NPA ratios limit peer comparability. ISIN association is manual and unverified.</p> : null}
      <table aria-label="Local banking assessment screener">
        <thead><tr><th scope="col">Holding</th><th scope="col">Assessment</th></tr></thead>
        <tbody>{holdings.map((holding, index) => {
          const snapshot = matchesIsin(holding, hdfc.isin) ? hdfc : matchesIsin(holding, icici.isin) ? icici : null;
          return <tr key={index}><td>{holding.symbol}</td><td>{snapshot
            ? <><strong>{snapshot.composite.toFixed(1)} / 100</strong> · historical provisional</>
            : 'Unavailable'}</td></tr>;
        })}</tbody>
      </table>
      {hasHdfc ? <details>
        <summary>HDFC Banking pillar breakdown</summary>
        <p>Asset quality {hdfc.pillars['asset-quality']}; profitability {hdfc.pillars.profitability}; funding {hdfc.pillars['funding-quality']}; capital {hdfc.pillars['capital-strength']}.
          Growth, operating efficiency and valuation are each neutral 50.</p>
        <p>Reported ROA, ROE and IEA NIM are used without added annualisation; issuer conventions and CASA availability by that date are uncertain.</p>
        <p>Source ratios and the detailed calculation remain in the offline HDFC viewer.</p>
      </details> : null}
      {hasIcici ? <details>
        <summary>ICICI Banking pillar breakdown and caveats</summary>
        <p>Asset quality {icici.pillars['asset-quality']}; profitability {icici.pillars.profitability}; funding {icici.pillars['funding-quality']}; capital {icici.pillars['capital-strength']}.
          Growth, operating efficiency and valuation are each neutral 50.</p>
        <p>ROE annualisation convention is unconfirmed. NIM was reported annualised by months; its interest-earning-assets denominator is user-attested, not independently verified. No additional annualisation is applied.</p>
        <p>GNPA and NNPA use customer assets, so peer comparison with advances-based ratios is caveated. CASA uses period-end, not the 35.8% average. Capital includes profits for the period.</p>
        <p>ISIN is a manual, unverified association. Availability and revision checks are manual.</p>
      </details> : null}
    </section>
  );
}
