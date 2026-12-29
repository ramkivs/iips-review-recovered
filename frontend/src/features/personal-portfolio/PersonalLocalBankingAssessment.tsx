/** Explicitly opted-in, client-only view of fixed local assessment snapshots.
 * No transport, portfolio mutation, W10/W11 execution or identity resolution.
 */
import hdfc from './localHdfcAssessment.generated.json';
import icici from './localIciciAssessment.generated.json';
import sensitivity from './localBankingSensitivity.generated.json';
import quarterComparison from './localBankingQuarterComparison.generated.json';
import type { UserPortfolioHolding } from '../../api/userPortfolios';
import { LocalBankingV3 } from './LocalBankingV3';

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

function SensitivityDetails({ isin, label, baseline }: { readonly isin: string; readonly label: string; readonly baseline: number }) {
  const bank = sensitivity.banks.find(item => item.isin === isin && item.baseline === baseline);
  if (!bank) return null;
  return <details>
    <summary>{label} reported inputs and hypothetical band sensitivity</summary>
    <p>Historical provisional; quarterly thresholds are unvalidated. Band scores are not composite contributions. Each hypothetical changes only one ratio, holding the other seven fixed; it is not a prediction or observed result.</p>
    <p>The boundary is the nearest frozen band boundary. Resulting composites are shown at 0.001 percentage point below, exactly at, and 0.001 above it; equality rules differ. Baseline composite: {bank.baseline.toFixed(1)}.</p>
    <div style={{ overflowX: 'auto' }}>
      <table aria-label={`${label} hypothetical band sensitivity`}>
        <thead><tr><th scope="col">Reported ratio</th><th scope="col">Input %</th><th scope="col">Band score</th><th scope="col">Nearest boundary %</th><th scope="col">Composite below / at / above</th></tr></thead>
        <tbody>{bank.metrics.map(metric => <tr key={metric.id}>
          <th scope="row">{metric.name}</th><td>{metric.current}</td><td>{metric.band}</td><td>{metric.boundary}</td>
          <td>{metric.below.toFixed(1)} / {metric.at.toFixed(1)} / {metric.above.toFixed(1)}</td>
        </tr>)}</tbody>
      </table>
    </div>
    <p>Growth, operating efficiency and valuation remain neutral 50 rather than measured. ICICI customer-assets NPA basis limits comparability with advances-based peer ratios.</p>
  </details>;
}

function QuarterComparison() {
  return <details>
    <summary>Independent Q1–Q2 reported-ratio review</summary>
    <p>This is a two-bank source review, independent of the portfolio above. It does not establish historical holdings or identity and is not a Q1 score, recommendation or backtest. Q1 values are review leads, not admitted scoring inputs; historical availability is not established for every field.</p>
    <p>Q1 ended 30 June 2026; its working historical review cutoff is 12 September 2026 EOD IST. Q2 ended 30 September 2026; its existing snapshot cutoff is 13 December 2026 EOD IST. These are calendar dates, not trading-session claims. Changes are Q2 minus Q1 in percentage points, based on displayed values; no added annualisation.</p>
    {quarterComparison.banks.map(bank => <div key={bank.bank} style={{ overflowX: 'auto' }}>
      <h4>{bank.bank === 'HDFC' ? 'HDFC Bank' : 'ICICI Bank'}</h4>
      <table aria-label={`${bank.bank} historical reported-ratio review`}>
        <thead><tr><th scope="col">Ratio</th><th scope="col">Q1 %</th><th scope="col">Q2 %</th><th scope="col">Change (pp)</th><th scope="col">Basis and limitations</th></tr></thead>
        <tbody>{bank.rows.map(row => <tr key={row.id}>
          <th scope="row">{row.label}</th><td>{row.q1Percent}</td><td>{row.q2Percent}</td><td>{row.changePercentagePoints > 0 ? '+' : ''}{row.changePercentagePoints}</td><td>{row.caveat}</td>
        </tr>)}</tbody>
      </table>
    </div>)}
    <p>ICICI issuer context from its later Q2 release: Q1 NIM excluding tax-refund interest was {quarterComparison.iciciNimContext.q1ExTaxRefundPercent}%, versus Q2 headline {quarterComparison.iciciNimContext.q2HeadlinePercent}%, a displayed difference of {quarterComparison.iciciNimContext.differencePercentagePoints} pp. Q2's refund benefit was described as negligible, not zero; this is not an exact adjusted change or an input to either score. The later release cannot establish Q1 cutoff availability.</p>
    <p>Quarterly bands have not been validated; growth, operating efficiency and valuation remain neutral 50 in the existing Q2 scores. The Q1 ICICI NIM denominator is unverified. Customer-assets NPA and advances-based NPA ratios are not directly comparable. No W10/W11 historical safety is established.</p>
  </details>;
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
      {hasHdfc ? <SensitivityDetails isin={hdfc.isin} label="HDFC" baseline={hdfc.composite} /> : null}
      {hasIcici ? <SensitivityDetails isin={icici.isin} label="ICICI" baseline={icici.composite} /> : null}
      <QuarterComparison />
      <LocalBankingV3 />
    </section>
  );
}
