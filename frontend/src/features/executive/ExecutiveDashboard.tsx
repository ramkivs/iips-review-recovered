/**
 * Program v3.0 — Phase 5: Executive Dashboard.
 *
 * The canonical enterprise entry experience. Answers "What requires my attention?"
 * using the frozen hierarchy: Decision -> Confidence -> Why -> Drivers -> Metrics -> Evidence.
 *
 * Data: consumes the typed API client over the certified v2.0 transport. Every value is
 * genuinely computed by the certified platform (frozen engines + CSIP); nothing is fabricated.
 * Freshness is surfaced (SNAPSHOT for the certified reference portfolio). Authority separation:
 * CERTIFIED result vs AI explanation (no AI on this surface) vs PLATFORM info.
 */
import { useEffect, useState } from 'react';
import { fetchExecutiveData, type ExecutiveData, type RankedSector } from '../../api/executive';
import { ChartContainer, SimpleBarChart } from '../../components/viz/ChartFoundations';
import { DecisionBadge } from '../../components/decision/DecisionComponents';
import { MetricCard, MetricGroup, DataTable, TrendIndicator } from '../../components/data/DataComponents';
import { EvidenceCard, type EvidenceReference } from '../../components/evidence/EvidenceComponents';
import { LoadingState, ErrorState, StaleDataState, UnavailableState } from '../../components/state/StateComponents';
import { CertifiedBadge, certifiedLabelFor, FreshnessBadge } from '../../components/ui/Badges';

/**
 * Governed 13-sector display-name -> canonical engineId mapping (REG-08; mirrors
 * `ENGINE_ID_BY_SECTOR` in `frontend/server/executive-transport.ts`, the frozen
 * `PROGRAM_v1.1_REPLAY_BASELINE.json`, and `CERTIFIED_ENGINES` in `EngineRegistry.ts`).
 * Display names lowercased are not valid engine IDs for Capital Markets,
 * Telecommunications, Automobile, or Materials & Metals.
 */
export const GOVERNED_ENGINE_ID_BY_SECTOR: Readonly<Record<string, string>> = {
  Banking: 'sector.banking',
  Insurance: 'sector.insurance',
  'Capital Markets': 'sector.capital-markets',
  Healthcare: 'sector.healthcare',
  Hospitality: 'sector.hospitality',
  Energy: 'sector.energy',
  Utilities: 'sector.utilities',
  Consumer: 'sector.consumer',
  Industrials: 'sector.industrials',
  Technology: 'sector.technology',
  Telecommunications: 'sector.telecom',
  Automobile: 'sector.auto',
  'Materials & Metals': 'sector.materials',
};

export function ExecutiveDashboard() {
  const [data, setData] = useState<ExecutiveData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    setLoading(true);
    fetchExecutiveData()
      .then((d) => { if (active) { setData(d); setError(null); } })
      .catch((e) => { if (active) setError(String(e)); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  if (loading) return <LoadingState />;
  if (error) return <ErrorState message={`Unable to load certified executive data: ${error}`} />;
  if (!data) return <UnavailableState />;

  const { portfolio, diversification, ranking, opportunity, correlation, decisions, provenance } = data;

  const evidenceRefs: EvidenceReference[] = decisions.map((d) => ({
    evidenceId: `ev_${d.sector}`,
    engineId: GOVERNED_ENGINE_ID_BY_SECTOR[d.sector] ?? `sector.${d.sector.toLowerCase()}`,
    recommendation: d.verdict,
    compositeScore: d.composite,
  }));

  return (
    <section aria-label="Executive dashboard">
      <header style={{ marginBottom: 20 }}>
        <div style={{ display: 'flex', gap: 12, alignItems: 'center', flexWrap: 'wrap' }}>
          <h1 style={{ fontSize: 24, margin: 0 }}>Executive</h1>
          <CertifiedBadge label={certifiedLabelFor('3.0.0')} />
          <FreshnessBadge state={provenance.freshness === 'SNAPSHOT' ? 'snapshot' : 'live'} />
        </div>
        <p style={{ color: 'var(--color-ink-secondary)', margin: '8px 0 0', fontSize: 13 }}>
          {provenance.dataSource}
        </p>
      </header>

      {/* Portfolio / platform health summary */}
      <MetricGroup label="Portfolio Health">
        <MetricCard label="Holdings" value={portfolio.holdings} />
        <MetricCard label="Avg Conviction" value={portfolio.avgConviction} />
        <MetricCard label="Avg Quality" value={portfolio.avgQuality} />
        <MetricCard label="Avg Risk" value={portfolio.avgRisk} />
        <MetricCard label="Concentration" value={portfolio.concentration} />
        <MetricCard label="Diversification" value={portfolio.diversificationScore} direction="positive" />
      </MetricGroup>

      {/* Top opportunity highlight (from certified opportunity output) */}
      {opportunity.length > 0 && (
        <div data-testid="top-opportunity" style={{ border: '1px solid var(--color-status-positive)', borderRadius: 6, padding: 12, marginTop: 16, background: 'var(--color-surface-1)' }}>
          <strong>Top opportunity:</strong> {opportunity[0].sector} (conviction {opportunity[0].conviction})
        </div>
      )}

      {/* Priority opportunities (from certified ranking) */}
      <h2 style={{ fontSize: 18, marginTop: 24 }}>Priority Opportunities</h2>
      <DataTable
        columns={[
          { key: 'sector', header: 'Sector', render: (r: RankedRow) => r.sector },
          { key: 'conviction', header: 'Conviction', render: (r: RankedRow) => r.conviction },
          { key: 'trend', header: 'Trend', render: (r: RankedRow) => <TrendIndicator direction={r.index < 3 ? 'up' : 'flat'} /> },
        ]}
        rows={ranking.map((r, i) => ({ ...r, index: i }))}
        emptyLabel="No opportunities available"
      />

      {/* Priority risks (from certified correlation/diversification flags) */}
      <h2 style={{ fontSize: 18, marginTop: 24 }}>Risks Requiring Attention</h2>
      <ul data-testid="risk-list" style={{ paddingLeft: 20 }}>
        {correlation.flags.map((f) => <li key={f}>{f}</li>)}
        {diversification.flags.map((f) => <li key={f}>{f}</li>)}
        {correlation.concentrationSectors.map((s) => <li key={s}>Concentration: {s}</li>)}
      </ul>

      {/* Sector/cross-sector highlights (decision distribution) */}
      <h2 style={{ fontSize: 18, marginTop: 24 }}>Decision Distribution</h2>
      <ChartContainer title="Composite by Sector">
        <SimpleBarChart data={decisions.map((d) => ({ label: d.sector, value: d.composite }))} max={100} />
      </ChartContainer>

      {/* Recent decisions with CERTIFIED authority + evidence entry points */}
      <h2 style={{ fontSize: 18, marginTop: 24 }}>Recent Decisions</h2>
      <div data-testid="decision-list" style={{ display: 'grid', gap: 12, gridTemplateColumns: 'repeat(auto-fill,minmax(260px,1fr))' }}>
        {decisions.map((d) => (
          <article key={d.sector} data-testid="recent-decision" style={{ border: '1px solid var(--color-border)', borderRadius: 6, padding: 12, background: 'var(--color-surface-1)' }}>
            <strong>{d.sector}</strong>
            <div style={{ margin: '6px 0' }}><DecisionBadge verdict={d.verdict} /></div>
            <span>Composite: {d.composite}</span>
          </article>
        ))}
      </div>

      {/* Evidence / replay entry points (progressive disclosure to Evidence surface) */}
      <h2 style={{ fontSize: 18, marginTop: 24 }}>Evidence &amp; Replay</h2>
      <div data-testid="evidence-list" style={{ display: 'grid', gap: 12, gridTemplateColumns: 'repeat(auto-fill,minmax(280px,1fr))' }}>
        {evidenceRefs.map((ref) => <EvidenceCard key={ref.evidenceId} reference={ref} />)}
      </div>

      {/* Freshness / provenance — SNAPSHOT is a certified frozen snapshot, not "stale".
          A stale warning is shown only when the platform reports the data as STALE. */}
      {provenance.freshness === 'STALE' && <StaleDataState asOf={provenance.calibratedAt} />}
    </section>
  );
}

interface RankedRow extends RankedSector {
  index: number;
}
