import { useEffect, useState } from 'react';
import { fetchCompanyPriceContext, type CompanyPriceContextView, type CompanyPriceListingChoice } from '../../api/companyPriceContext';

type State =
  | { readonly kind: 'loading' }
  | { readonly kind: 'ready'; readonly value: CompanyPriceContextView }
  | { readonly kind: 'error' };

/** W-32 issuer/security/venue context. Never mounted on the sector-reference research route. */
export default function CompanyPriceContext({ issuerId }: { readonly issuerId: string }): JSX.Element {
  const [selection, setSelection] = useState<Pick<CompanyPriceListingChoice, 'listingId' | 'exchange'> | undefined>(undefined);
  const [state, setState] = useState<State>({ kind: 'loading' });

  useEffect(() => {
    let active = true;
    setState({ kind: 'loading' });
    fetchCompanyPriceContext(issuerId, selection)
      .then((value) => { if (active) setState({ kind: 'ready', value }); })
      .catch(() => { if (active) setState({ kind: 'error' }); });
    return () => { active = false; };
  }, [issuerId, selection]);

  if (state.kind === 'loading') {
    return <section aria-label="Company price context"><h2>Price observation</h2><p role="status">Checking governed issuer and listing identity…</p></section>;
  }
  if (state.kind === 'error' || state.value.status === 'UNAVAILABLE') {
    return (
      <section aria-label="Company price context" data-testid="company-price-context">
        <h2>Price observation</h2>
        <p role="status">Price context is unavailable. No alternate source or cached price is substituted.</p>
      </section>
    );
  }

  const context = state.value;
  const choices = context.listingChoices ?? [];
  const quote = context.quote ?? null;
  const price = context.identityState === 'RESOLVED' && quote?.outcome !== 'UNAVAILABLE' && quote?.outcome !== 'UNMAPPED' && quote?.outcome !== 'MALFORMED_IDENTITY'
    ? quote?.value ?? null
    : null;
  const freshnessStatus = quote?.freshnessStatus ?? null;
  const statusSupportsCurrentUse = quote?.outcome === 'CURRENT' && quote.asOf !== null && freshnessStatus?.asOf === quote.asOf &&
    freshnessStatus.timestampEvidence === 'VALID' && freshnessStatus.verdict === 'GOOD' && freshnessStatus.evidenceAvailable &&
    freshnessStatus.cacheState !== 'NOT_AVAILABLE' && freshnessStatus.eligibleForUse && !freshnessStatus.suppressExecution;
  const observationLabel = quote?.outcome === 'STALE' || quote?.freshness === 'STALE'
    ? 'Stale observation'
    : statusSupportsCurrentUse
      ? 'Observation (freshness status supports eligible use)'
      : 'Retained observation (freshness status does not establish current use)';
  const stateCopy: Readonly<Record<string, string>> = {
    AMBIGUOUS: 'Issuer identity is ambiguous across the available listings. Select an exact venue; no quote was requested yet.',
    UNRESOLVED: 'Issuer, security, or active listing identity could not be resolved. No quote was requested.',
    WRONG_VENUE: 'That venue is not an active governed listing for this issuer. No quote was requested.',
    RESOLVED: 'The issuer, equity security, and selected venue agree with the governed identity sources.',
  };

  return (
    <section aria-label="Company price context" data-testid="company-price-context">
      <h2>Price observation</h2>
      <p data-testid="company-price-identity-state">{stateCopy[context.identityState ?? 'UNRESOLVED']}</p>
      {choices.length > 1 || context.identityState === 'WRONG_VENUE' ? (
        <label>
          Listing venue
          <select
            aria-label="Listing venue"
            value={selection?.listingId ?? ''}
            onChange={(event) => {
              const selected = choices.find((choice) => choice.listingId === event.target.value);
              setSelection(selected === undefined ? undefined : { listingId: selected.listingId, exchange: selected.exchange });
            }}
          >
            <option value="">Select an exact listing</option>
            {choices.map((choice) => (
              <option key={choice.listingId} value={choice.listingId}>
                {choice.exchange} · {choice.symbol} · {choice.series} · {choice.securityId}
              </option>
            ))}
          </select>
        </label>
      ) : null}
      {context.selectedListing ? (
        <p data-testid="company-price-listing">
          Identity: {context.issuerId} / {context.selectedListing.securityId} / {context.selectedListing.exchange} ({context.selectedListing.listingId}) · listing source {context.selectedListing.sourceRef}
        </p>
      ) : null}

      {quote === null ? (
        <p data-testid="company-price-unrequested">No price observation is displayed.</p>
      ) : price !== null ? (
        <div data-testid="company-price-value">
          <p>
            {observationLabel}:{' '}
            {price.ltp} {price.currency} · {price.exchange}
          </p>
          <dl>
            <dt>IPD display name</dt><dd>{price.symbol || 'Not supplied'} (not the governed listing symbol)</dd>
            <dt>IPD company / security ID</dt><dd>{price.companyId} / {quote.securityId ?? 'Not supplied'}</dd>
            <dt>Observation source</dt><dd>{quote.provenance?.sourceClassification ?? 'Not supplied'}</dd>
            <dt>Observation as of</dt><dd>{quote.asOf ?? 'Not supplied'}</dd>
            <dt>Freshness</dt><dd>{quote.freshness}{quote.freshnessVerdict ? ` · provider verdict ${quote.freshnessVerdict}` : ''}</dd>
            <dt>Quote coverage</dt><dd>{context.quoteCoverage?.displayedPriceCount ?? 0} identity-matched price displayed of {context.quoteCoverage?.requestedCount ?? 0} requested ({context.quoteCoverage?.providerPricedCount ?? 0} provider-priced)</dd>
          </dl>
        </div>
      ) : (
        <p role="status" data-testid="company-price-outcome">
          {quote.outcome === 'STALE'
            ? 'A stale observation is available but no current price is presented.'
            : quote.outcome === 'UNMAPPED'
              ? `No exact provider mapping: ${quote.unmapped?.code ?? 'UNMAPPED'}.`
              : quote.outcome === 'MALFORMED_IDENTITY'
                ? `The quote identity was rejected: ${quote.malformedIdentity?.code ?? 'MALFORMED_IDENTITY'}.`
                : `Price unavailable: ${quote.unavailable?.code ?? 'UNAVAILABLE'}.`}
        </p>
      )}

      {quote !== null ? (
        <div data-testid="company-price-freshness-status" aria-label="Separate freshness status evidence">
          <h3>Separate freshness-status evidence</h3>
          {freshnessStatus ? (
            <>
              <p>{freshnessStatus.explanation}</p>
              <dl>
                <dt>Status domain / verdict</dt><dd>{freshnessStatus.domain} · {freshnessStatus.verdict} · {freshnessStatus.freshness}</dd>
                <dt>Status cache</dt><dd>{freshnessStatus.cacheState} · evidence {freshnessStatus.evidenceAvailable ? 'available' : 'not available'}</dd>
                <dt>Status evaluated</dt><dd>{freshnessStatus.evaluatedAt} · observation as of {freshnessStatus.asOf ?? 'not supplied'} · timestamp evidence {freshnessStatus.timestampEvidence}</dd>
                <dt>Age / threshold</dt><dd>{freshnessStatus.ageSeconds === null ? 'not available' : `${freshnessStatus.ageSeconds} seconds`} / {freshnessStatus.thresholdSeconds} seconds</dd>
                <dt>Suppression / eligibility</dt><dd>suppress execution: {String(freshnessStatus.suppressExecution)} · eligible for use: {String(freshnessStatus.eligibleForUse)} · stale concession active: {String(freshnessStatus.staleConcessionActive)}</dd>
              </dl>
            </>
          ) : (
            <p role="status">Freshness status is {quote.freshnessStatusFailure ? `unreadable or unavailable (${quote.freshnessStatusFailure.code})` : 'not available'}; observation outcome alone does not establish currentness or eligibility.</p>
          )}
        </div>
      ) : null}

      <p data-testid="company-price-qualification" className="muted">
        Provider qualification (separate from this observation): {context.providerQualification ?? quote?.providerQualification ?? 'not reported'}.
      </p>
      {context.identityCoverage ? (
        <p data-testid="company-price-identity-coverage" className="muted">
          Identity coverage source: {context.identityCoverage.sourceClass ?? 'not available'} · identity as of {context.identityCoverage.identityAsOf ?? 'not available'} · active listing candidates {context.identityCoverage.candidateListings} · roster {context.identityCoverage.rosterVersion ?? 'not available'} · listing map {context.identityCoverage.listingMapVersion ?? 'not available'}.
        </p>
      ) : null}
      {quote?.freshnessStatusFailure ? (
        <p className="muted">Freshness detail unavailable: {quote.freshnessStatusFailure.code}.</p>
      ) : null}
      <p className="muted">A bounded observation does not establish broader provider qualification. No history or source fallback is used here.</p>
    </section>
  );
}
