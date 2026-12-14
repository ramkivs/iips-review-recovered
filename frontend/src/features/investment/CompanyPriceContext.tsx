import { useEffect, useRef, useState } from 'react';
import { fetchCompanyPriceContext, type CompanyPriceContextView, type CompanyPriceListingChoice } from '../../api/companyPriceContext';

type State =
  | { readonly kind: 'idle' }
  | { readonly kind: 'loading' }
  | { readonly kind: 'ready'; readonly value: CompanyPriceContextView; readonly requestingQuote: boolean; readonly quoteRequestFailed: boolean }
  | { readonly kind: 'error' };

/** W-32 issuer/security/venue context. Never mounted on the sector-reference research route. */
export default function CompanyPriceContext({ issuerId }: { readonly issuerId: string }): JSX.Element {
  const [selection, setSelection] = useState<Pick<CompanyPriceListingChoice, 'listingId' | 'exchange'> | undefined>(undefined);
  const [state, setState] = useState<State>({ kind: 'idle' });
  const requestGeneration = useRef(0);
  const pendingQuoteGeneration = useRef<number | null>(null);

  useEffect(() => {
    requestGeneration.current += 1;
    pendingQuoteGeneration.current = null;
    setSelection(undefined);
    setState({ kind: 'idle' });
    return () => {
      requestGeneration.current += 1;
      pendingQuoteGeneration.current = null;
    };
  }, [issuerId]);

  const resolveIdentity = async (): Promise<void> => {
    const generation = ++requestGeneration.current;
    pendingQuoteGeneration.current = null;
    setSelection(undefined);
    setState({ kind: 'loading' });
    try {
      const value = await fetchCompanyPriceContext(issuerId);
      if (requestGeneration.current === generation) {
        setState({ kind: 'ready', value, requestingQuote: false, quoteRequestFailed: false });
      }
    } catch {
      if (requestGeneration.current === generation) setState({ kind: 'error' });
    }
  };

  const requestPriceObservation = async (): Promise<void> => {
    if (state.kind !== 'ready' || pendingQuoteGeneration.current !== null || state.value.issuerId !== issuerId) return;
    const choices = state.value.listingChoices ?? [];
    const selectedListing = selection === undefined
      ? (choices.length <= 1 ? state.value.selectedListing ?? null : null)
      : choices.find((choice) => choice.listingId === selection.listingId && choice.exchange === selection.exchange) ?? null;
    if (selectedListing === null || (state.value.identityState !== 'RESOLVED' && state.value.identityState !== 'AMBIGUOUS')) return;

    const generation = ++requestGeneration.current;
    pendingQuoteGeneration.current = generation;
    const identityOnlyValue: CompanyPriceContextView = {
      ...state.value,
      identityCoverage: state.value.identityCoverage === undefined ? undefined : { ...state.value.identityCoverage, quoteRequested: false },
      quote: null,
      quoteCoverage: null,
      observationIdentityMatch: null,
      providerQualification: null,
    };
    setState({ ...state, value: identityOnlyValue, requestingQuote: true, quoteRequestFailed: false });
    try {
      const value = await fetchCompanyPriceContext(
        issuerId,
        { listingId: selectedListing.listingId, exchange: selectedListing.exchange },
        true,
      );
      if (requestGeneration.current === generation) {
        setState({ kind: 'ready', value, requestingQuote: false, quoteRequestFailed: false });
      }
    } catch {
      if (requestGeneration.current === generation) {
        setState((current) => current.kind === 'ready'
          ? { ...current, requestingQuote: false, quoteRequestFailed: true }
          : current);
      }
    } finally {
      if (pendingQuoteGeneration.current === generation) pendingQuoteGeneration.current = null;
    }
  };

  if (state.kind === 'idle') {
    return (
      <section id="price-observation" aria-label="Company price context" data-testid="company-price-context">
        <h2>Price observation</h2>
        <p>No identity or quote request has been sent. Resolve the governed issuer and listing only when you choose.</p>
        <button type="button" onClick={() => { void resolveIdentity(); }}>Resolve issuer and listing identity</button>
      </section>
    );
  }
  if (state.kind === 'loading') {
    return <section id="price-observation" aria-label="Company price context"><h2>Price observation</h2><p role="status">Resolving governed issuer and listing identity… no quote requested.</p></section>;
  }
  if (state.kind === 'ready' && state.value.issuerId !== issuerId) {
    return (
      <section id="price-observation" aria-label="Company price context">
        <h2>Price observation</h2>
        <p>No identity or quote request has been sent for this issuer yet.</p>
        <button type="button" onClick={() => { void resolveIdentity(); }}>Resolve issuer and listing identity</button>
      </section>
    );
  }
  if (state.kind === 'error' || state.value.status === 'UNAVAILABLE') {
    return (
      <section id="price-observation" aria-label="Company price context" data-testid="company-price-context">
        <h2>Price observation</h2>
        <p role="status">Price context is unavailable. No alternate source or cached price is substituted.</p>
        <button type="button" onClick={() => { void resolveIdentity(); }}>Retry identity resolution</button>
      </section>
    );
  }

  const context = state.value;
  const choices = context.listingChoices ?? [];
  const selectedListing = selection === undefined
    ? (choices.length <= 1 ? context.selectedListing ?? null : null)
    : choices.find((choice) => choice.listingId === selection.listingId && choice.exchange === selection.exchange) ?? null;
  const quoteMatchesSelection = context.quote !== null && selectedListing !== null &&
    context.selectedListing?.listingId === selectedListing.listingId && context.selectedListing.exchange === selectedListing.exchange;
  const quote = quoteMatchesSelection ? context.quote ?? null : null;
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
  const identityCopy = selectedListing && context.identityState === 'AMBIGUOUS'
    ? `Multiple governed listings are available. ${selectedListing.exchange} · ${selectedListing.symbol} is selected and will be revalidated before any quote request.`
    : selectedListing && context.identityState === 'RESOLVED' && context.selectedListing?.listingId !== selectedListing.listingId
      ? 'This exact listing candidate will be revalidated against governed sources before any quote request.'
      : stateCopy[context.identityState ?? 'UNRESOLVED'];

  return (
    <section id="price-observation" aria-label="Company price context" data-testid="company-price-context">
      <h2>Price observation</h2>
      <p data-testid="company-price-identity-state">{identityCopy}</p>
      {context.identityState === 'UNRESOLVED' || context.identityState === 'WRONG_VENUE' ? (
        <button type="button" onClick={() => { void resolveIdentity(); }}>Re-check issuer and listing identity</button>
      ) : null}
      {choices.length > 1 || context.identityState === 'WRONG_VENUE' ? (
        <label>
          Listing venue
          <select
            aria-label="Listing venue"
            value={selection?.listingId ?? ''}
            onChange={(event) => {
              const selected = choices.find((choice) => choice.listingId === event.target.value);
              const nextSelection = selected === undefined ? undefined : { listingId: selected.listingId, exchange: selected.exchange };
              requestGeneration.current += 1;
              pendingQuoteGeneration.current = null;
              setSelection(nextSelection);
              setState((current) => current.kind === 'ready'
                ? {
                    ...current,
                    value: {
                      ...current.value,
                      identityCoverage: current.value.identityCoverage === undefined ? undefined : { ...current.value.identityCoverage, quoteRequested: false },
                      quote: null,
                      quoteCoverage: null,
                      observationIdentityMatch: null,
                      providerQualification: null,
                    },
                    requestingQuote: false,
                    quoteRequestFailed: false,
                  }
                : current);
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
      {selectedListing ? (
        <p data-testid="company-price-listing">
          Candidate: {context.issuerId} / {selectedListing.securityId} / {selectedListing.exchange} ({selectedListing.listingId}) · listing source {selectedListing.sourceRef}
        </p>
      ) : null}

      {(context.identityState === 'RESOLVED' || context.identityState === 'AMBIGUOUS' || context.identityState === 'WRONG_VENUE') && selectedListing ? (
        <div>
          <p>Identity reads do not request a market quote. A quote request is sent only when you choose the button below.</p>
          <button type="button" onClick={() => { void requestPriceObservation(); }} disabled={state.kind !== 'ready' || state.requestingQuote}>
            {state.kind === 'ready' && state.requestingQuote
              ? 'Requesting price observation…'
              : quote === null ? 'Request price observation' : 'Request updated price observation'}
          </button>
          {state.kind === 'ready' && state.quoteRequestFailed ? (
            <p role="alert">Price request failed. No cached or alternate-source price is substituted; you may retry explicitly.</p>
          ) : null}
        </div>
      ) : null}

      {quote === null ? (
        <p data-testid="company-price-unrequested">No price observation has been requested.</p>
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
