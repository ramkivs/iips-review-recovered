/**
 * IID-6 — the full company assessment surface (IID-3 payload, extended).
 *
 * A READ SURFACE, NOT A DECISION SURFACE. It renders what one persisted assessment version says, together with the
 * identity, provenance, adequacy and limitations that qualify it, plus — where a portfolio and security context is
 * supplied in the URL — that holding's stored disposition, and the issuer's stored change history. The only
 * interactive elements are the version selector and the timeline's "compare" buttons: both change WHICH stored
 * version is read, never what it says. Nothing here writes, generates, appends or recomputes.
 *
 * EVERY NUMBER IS SHOWN WITH ITS STATUS. A missing value is rendered as `not available — <reason>`, never as a
 * blank, a zero or a dash that could be read as zero. A withheld method is shown as withheld with its reason.
 *
 * THE THREE CAPABILITIES MEET HERE. Assessment (IID-2), disposition (IID-4) and change history (IID-5) are rendered
 * from their own read models on one page, each keeping its own vocabulary: the assessment never states a verb, the
 * disposition never restates an assessment value, and the timeline never re-derives a category.
 */
import { useEffect, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';

import {
  ASSESSMENT_UNAVAILABLE_COPY,
  AssessmentUnavailableError,
  LIMITATION_DISCLOSURES,
  fetchCompanyAssessment,
  type AssessmentEnvelope,
  type AssessmentVersionView,
  type NumericObservationView,
} from '../../api/investment';
import ChangeTimeline from './ChangeTimeline';
import CompanyPriceContext from './CompanyPriceContext';
import DispositionPanel from './DispositionPanel';
import SectorReferenceDisclosure from './SectorReferenceDisclosure';
import { AbsentValue, Badge, ReadOnlyDisclosure, SurfaceSection } from './InvestmentStates';
import { formatCoveragePercent, formatNumber, formatRatio4, notAvailable, observed } from './investmentCopy';
import './CompanyAssessmentPage.css';
import {
  changeHistoryHref,
  companyAssessmentHref,
  readInvestmentContext,
  userPortfolioHref,
  type InvestmentContext,
} from './investmentContext';

type LoadState =
  | { readonly kind: 'loading' }
  | { readonly kind: 'ready'; readonly envelope: AssessmentEnvelope }
  | { readonly kind: 'unavailable'; readonly reason: keyof typeof ASSESSMENT_UNAVAILABLE_COPY }
  | { readonly kind: 'error'; readonly message: string };

/** Render a number, or `not available — <reason>`. Never "0" and never an empty cell. */
function numeric(observation: NumericObservationView | null | undefined, unit = ''): string {
  if (observation === null || observation === undefined) return notAvailable('not reported in this version');
  if (observation.value === null || observation.value === undefined) return notAvailable(observation.reason ?? observation.presence);
  return `${formatNumber(observation.value)}${unit}`;
}

function adequacyTone(adequacy: string): 'ok' | 'warn' | 'bad' | 'neutral' {
  if (adequacy === 'SUFFICIENT') return 'ok';
  if (adequacy === 'PARTIAL') return 'warn';
  if (adequacy === 'INSUFFICIENT') return 'bad';
  return 'neutral';
}

function VersionSelector({
  versions,
  selected,
  onSelect,
}: {
  readonly versions: readonly AssessmentVersionView[];
  readonly selected: string;
  readonly onSelect: (reportId: string) => void;
}): JSX.Element {
  return (
    <ul className="version-list" aria-label="Stored versions">
      {versions.map((version) => (
        <li key={version.reportId}>
          <button type="button" aria-pressed={version.reportId === selected} onClick={() => onSelect(version.reportId)}>
            v{version.artifactVersion}
          </button>{' '}
          <span className="muted">
            created {version.generatedAt} · statements through {version.dataAsOf} · {version.adequacy} adequacy · {version.qualityVerdict}
          </span>
          <details className="assessment-version-record">
            <summary>Version identifiers</summary>
            <dl>
              <dt>Report / parent</dt><dd><code>{version.reportId}</code> · supersedes {version.supersedesReportId ?? 'none'}</dd>
              <dt>Report key</dt><dd><code>{version.reportKey}</code></dd>
              <dt>Payload / input digest</dt><dd><code>{version.payloadDigest}</code> · <code>{version.inputDigest}</code></dd>
              <dt>Dataset / content digest</dt><dd><code>{version.datasetVersion}</code> · <code>{version.contentDigest}</code></dd>
              <dt>Model / policy</dt><dd><code>{version.modelVersion}</code> · <code>{version.policyVersion}</code></dd>
              <dt>Known as of</dt><dd><time dateTime={version.knownAsOf}>{version.knownAsOf}</time></dd>
            </dl>
          </details>
        </li>
      ))}
    </ul>
  );
}

/** The fundamentals the payload carries: reported values, derived values and trends, each with its period. */
function FundamentalsSection({
  assessment,
  review,
}: {
  readonly assessment: AssessmentEnvelope['assessment'];
  readonly review?: AssessmentEnvelope['review'];
}): JSX.Element {
  const fundamentals = assessment.fundamentals;
  const annual = fundamentals?.annual ?? [];
  const reviewAnnual = review?.annual ?? [];
  if (annual.length === 0) {
    return (
      <SurfaceSection id="fundamentals" title="Fundamentals and periods">
        <p>
          <AbsentValue reason="this stored version carries no fundamental period block" />
        </p>
        <p className="muted">
          An absent fundamentals block is reported as absent. It is never rendered as zero, and no value is
          reconstructed from another period.
        </p>
      </SurfaceSection>
    );
  }
  return (
    <SurfaceSection
      id="fundamentals"
      title="Fundamentals and periods"
      description="Every reported and derived value is shown with its period and, when absent, with its reason."
    >
      {annual.map((period, index) => {
        const values = Object.entries(period.values ?? {});
        const derived = Object.entries(period.derived ?? {});
        const withheld = period.withheld ?? reviewAnnual[index]?.withheld ?? [];
        return (
          <details className="assessment-disclosure financial-period" key={`${period.periodEnd ?? index}`}>
            <summary>
              Period ending {period.periodEnd ?? notAvailable('period end not recorded')} · {period.basis ?? 'basis not recorded'} ·
              {' '}{values.length} reported field(s), {derived.length} derived field(s), {withheld.length} withheld derivation(s)
            </summary>
            <table>
              <caption>Reported values, period ending {period.periodEnd ?? 'unknown'}</caption>
              <thead>
                <tr>
                  <th scope="col">Line item</th>
                  <th scope="col">Value</th>
                  <th scope="col">Basis</th>
                </tr>
              </thead>
              <tbody>
                {values.length === 0 ? (
                  <tr>
                    <td colSpan={3}>
                      <AbsentValue reason="no reported value in this period" />
                    </td>
                  </tr>
                ) : (
                  values.map(([lineItem, value]) => (
                    <tr key={lineItem}>
                      <th scope="row">
                        <code>{lineItem}</code>
                      </th>
                      <td>{numeric(value)}</td>
                      <td className="muted">{value.presence === 'PRESENT' ? 'as filed' : `${value.presence}${value.reason === undefined ? '' : ` — ${value.reason}`}`}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
            {derived.length === 0 ? null : (
              <table>
                <caption>Derived values, period ending {period.periodEnd ?? 'unknown'}</caption>
                <thead>
                  <tr>
                    <th scope="col">Derivation</th>
                    <th scope="col">Value</th>
                    <th scope="col">Note</th>
                  </tr>
                </thead>
                <tbody>
                  {derived.map(([item, value]) => (
                    <tr key={item}>
                      <th scope="row">
                        <code>{item}</code>
                      </th>
                      <td>{numeric(value)}</td>
                      <td className="muted">
                        {value.note ?? <AbsentValue reason="no note recorded for this derivation" />}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
            {withheld.length === 0 ? null : (
              <table>
                <caption>Withheld derivations, period ending {period.periodEnd ?? 'unknown'}</caption>
                <thead>
                  <tr>
                    <th scope="col">Derivation</th>
                    <th scope="col">Missing inputs</th>
                    <th scope="col">Reason</th>
                  </tr>
                </thead>
                <tbody>
                  {withheld.map((entry) => {
                    const missingInputs = entry.missingInputs ?? entry.missing ?? [];
                    return (
                      <tr key={entry.id}>
                        <th scope="row"><code>{entry.id}</code></th>
                        <td>{missingInputs.length === 0 ? notAvailable('no missing input recorded') : missingInputs.map((item) => <code key={item}>{item}</code>)}</td>
                        <td className="muted">{entry.reason}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </details>
        );
      })}

      {fundamentals?.trends === undefined ? null : (
        <details className="assessment-disclosure">
          <summary>Trends across the assessed periods</summary>
          <table>
            <caption>Declared trends across the assessed periods</caption>
            <thead>
              <tr>
                <th scope="col">Trend</th>
                <th scope="col">Value</th>
              </tr>
            </thead>
            <tbody>
              {Object.entries(fundamentals.trends).map(([key, value]) => (
                <tr key={key}>
                  <th scope="row">
                    <code>{key}</code>
                  </th>
                  <td>
                    {value !== null && typeof value === 'object'
                      ? numeric(value as NumericObservationView)
                      : value === null
                        ? <AbsentValue reason="not computable from the assessed periods" />
                        : String(value)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </details>
      )}
    </SurfaceSection>
  );
}

/** Confidence components and the caps that were applied to them. */
function ConfidenceSection({ assessment }: { readonly assessment: AssessmentEnvelope['assessment'] }): JSX.Element {
  const confidence = assessment.confidence;
  return (
    <SurfaceSection
      id="confidence"
      title="Confidence components and caps"
      description="Confidence is a policy computation, not a probability. The summary score is above; detailed components and policy caps are expandable."
    >
      <details className="assessment-disclosure">
        <summary>Show confidence components, applied caps and policy formula</summary>
      <table>
        <caption>Confidence components</caption>
        <thead>
          <tr>
            <th scope="col">Component</th>
            <th scope="col">Value</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <th scope="row">Data confidence</th>
            <td>{formatRatio4(confidence.dataConfidence)}</td>
          </tr>
          <tr>
            <th scope="row">Model confidence</th>
            <td>{formatRatio4(confidence.modelConfidence)}</td>
          </tr>
          <tr>
            <th scope="row">Combined</th>
            <td>{formatRatio4(confidence.combined)}</td>
          </tr>
        </tbody>
      </table>
      <h3>Caps applied</h3>
      {confidence.caps === undefined ? (
        <p>
          <AbsentValue reason="this version records no cap list" />
        </p>
      ) : confidence.caps.length === 0 ? (
        <p className="muted">No cap was applied to this assessment.</p>
      ) : (
        <ul>
          {confidence.caps.map((cap) => (
            <li key={cap}>
              <code>{cap}</code>
            </li>
          ))}
        </ul>
      )}
      <h3>Caps declared but not applied</h3>
      {(confidence.assumptionCaps ?? []).filter((cap) => !cap.applied).length === 0 ? (
        <p className="muted">
          No unapplied cap is declared on this version. A cap the policy does not quantify would be listed here
          rather than counted among the caps applied.
        </p>
      ) : (
        <ul>
          {(confidence.assumptionCaps ?? [])
            .filter((cap) => !cap.applied)
            .map((cap) => (
              <li key={cap.cap}>
                <code>{cap.cap}</code> · declared, factor{' '}
                {cap.factor === null ? 'not set in policy' : formatRatio4(cap.factor)} · triggered by{' '}
                {cap.triggers.map((trigger) => `${trigger.methodId}/${trigger.assumption}`).join(', ')}
                {cap.reason === null ? null : <span className="muted"> — {cap.reason}</span>}
              </li>
            ))}
        </ul>
      )}
      {confidence.formula === undefined ? null : <p className="muted">{confidence.formula}</p>}
      </details>
    </SurfaceSection>
  );
}

/** Risk taxonomy and the material risk factors the assessment recorded. */
function RiskSection({ assessment }: { readonly assessment: AssessmentEnvelope['assessment'] }): JSX.Element {
  const aggregate = assessment.risk.aggregate;
  const evaluation = assessment.risk.evaluation;
  const byCategory = new Map<string, { count: number; highestSeverity: number }>();
  for (const factor of assessment.risk.factors) {
    const current = byCategory.get(factor.category) ?? { count: 0, highestSeverity: 0 };
    byCategory.set(factor.category, {
      count: current.count + 1,
      highestSeverity: Math.max(current.highestSeverity, factor.severity),
    });
  }
  return (
    <>
      <h3>Risk taxonomy</h3>
      {aggregate === null ? (
        <p>
          aggregate risk <AbsentValue reason="no aggregate risk score was produced" />
        </p>
      ) : (
        <p>aggregate risk {numeric(aggregate)}</p>
      )}
      {evaluation === undefined ? (
        <p className="muted">
          This version was produced before per-dimension risk reporting existed, so which dimensions were evaluated is{' '}
          <AbsentValue reason="not published in this version" />. The absence of a factor is not evidence of a pass.
        </p>
      ) : (
        <>
          <p>
            evaluation <code>{evaluation.completeness}</code> · policy disposition <code>{evaluation.disposition}</code> —{' '}
            {evaluation.counts.evaluated} of {evaluation.counts.applicable} applicable dimensions evaluated,{' '}
            {evaluation.counts.passed} passed, {evaluation.counts.concerns} with a concern,{' '}
            {evaluation.counts.notEvaluable} not evaluable
            {evaluation.counts.notApplicable === 0 ? '' : `, ${evaluation.counts.notApplicable} not applicable`}.
          </p>
          <p className="muted">{evaluation.note}</p>
          <details className="assessment-disclosure">
            <summary>Show all {evaluation.dimensions.length} risk dimensions and their measurements</summary>
          <table>
            <caption>Every risk dimension, whether or not it produced a factor</caption>
            <thead>
              <tr>
                <th scope="col">Dimension</th>
                <th scope="col">Status</th>
                <th scope="col">Measurement</th>
                <th scope="col">Threshold</th>
                <th scope="col">Outcome</th>
              </tr>
            </thead>
            <tbody>
              {evaluation.dimensions.map((dimension) => (
                <tr key={dimension.dimensionId}>
                  <th scope="row">
                    <code>{dimension.dimensionId}</code>
                  </th>
                  <td>{dimension.status}</td>
                  <td>
                    {dimension.measurement === null
                      ? 'no measurement'
                      : observed(dimension.measurement)}
                  </td>
                  <td>{dimension.threshold}</td>
                  <td>
                    {dimension.statement}
                    {dimension.unavailableInputs.length === 0 ? null : (
                      <>
                        {' '}
                        <span className="muted">blocked by {dimension.unavailableInputs.join(', ')}</span>
                      </>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          </details>
        </>
      )}
      {byCategory.size === 0 ? (
        <p className="muted">No risk factor was evidenced. That is not a statement that none exists.</p>
      ) : (
        <details className="assessment-disclosure">
          <summary>Show category counts for {byCategory.size} risk categories</summary>
        <table>
          <caption>Risk factors grouped by declared category</caption>
          <thead>
            <tr>
              <th scope="col">Category</th>
              <th scope="col">Factors</th>
              <th scope="col">Highest severity</th>
            </tr>
          </thead>
          <tbody>
            {[...byCategory.entries()].map(([category, facts]) => (
              <tr key={category}>
                <th scope="row">{category}</th>
                <td>{facts.count}</td>
                <td>{facts.highestSeverity}</td>
              </tr>
            ))}
          </tbody>
        </table>
        </details>
      )}
      <h3>Material risk factors</h3>
      {assessment.risk.factors.length === 0 ? (
        <p className="muted">No risk factor was evidenced. That is not a statement that none exists.</p>
      ) : (
        <ul>
          {assessment.risk.factors.map((factor) => (
            <li key={factor.riskId}>
              <code>{factor.riskId}</code> [{factor.category}] severity {factor.severity}, likelihood{' '}
              {factor.likelihood}, {factor.status} — {factor.statement}
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

/** The assumptions and consumed inputs behind the valuation. */
function AssumptionsSection({ assessment }: { readonly assessment: AssessmentEnvelope['assessment'] }): JSX.Element {
  const assumptions = assessment.assumptions;
  const components = assumptions.discountRate?.components;
  return (
    <SurfaceSection
      id="assumptions"
      title="Assumptions and consumed inputs"
      description="Policy defaults are system defaults, not the reader's preferences. Expand to inspect every consumed input and its basis."
    >
      <details className="assessment-disclosure">
        <summary>Show assessment, discount-rate and method-specific assumptions</summary>
      <table>
        <caption>Assessment-level assumptions</caption>
        <thead>
          <tr>
            <th scope="col">Assumption</th>
            <th scope="col">Value</th>
            <th scope="col">Basis</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <th scope="row">Discount rate</th>
            <td>{assumptions.discountRate === null ? <AbsentValue reason="no discount rate was set" /> : formatRatio4(assumptions.discountRate.value)}</td>
            <td className="muted">{assumptions.discountRate?.basis ?? notAvailable('basis not recorded')}</td>
          </tr>
          <tr>
            <th scope="row">Terminal growth</th>
            <td>{assumptions.terminalGrowth === null ? <AbsentValue reason="no terminal growth was set" /> : formatRatio4(assumptions.terminalGrowth)}</td>
            <td className="muted">policy</td>
          </tr>
          <tr>
            <th scope="row">Forecast horizon (years)</th>
            <td>{assumptions.forecastHorizonYears === null ? <AbsentValue reason="no horizon was set" /> : assumptions.forecastHorizonYears}</td>
            <td className="muted">policy</td>
          </tr>
          <tr>
            <th scope="row">Valuation policy</th>
            <td colSpan={2}>
              <code>{assumptions.policyVersion}</code>
            </td>
          </tr>
        </tbody>
      </table>

      {components === undefined ? null : (
        <>
          <h3>Discount-rate components</h3>
          <table>
            <caption>Components of the discount rate, as consumed by the valuation methods</caption>
            <thead>
              <tr>
                <th scope="col">Component</th>
                <th scope="col">Value</th>
              </tr>
            </thead>
            <tbody>
              {Object.entries(components).map(([key, value]) => (
                <tr key={key}>
                  <th scope="row">
                    <code>{key}</code>
                  </th>
                  <td>{formatRatio4(value)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </>
      )}

      {assumptions.methodSpecific === undefined || assumptions.methodSpecific.length === 0 ? null : (
        <>
          <h3>Method-specific assumptions</h3>
          {assumptions.methodSpecific.map((entry) => (
            <table key={entry.methodId}>
              <caption>{entry.methodId} assumptions</caption>
              <thead>
                <tr>
                  <th scope="col">Assumption</th>
                  <th scope="col">Value</th>
                </tr>
              </thead>
              <tbody>
                {Object.entries(entry.assumptions).map(([key, value]) => (
                  <tr key={key}>
                    <th scope="row">
                      <code>{key}</code>
                    </th>
                    <td>{typeof value === 'number' ? formatNumber(value) : value}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          ))}
        </>
      )}
      </details>
    </SurfaceSection>
  );
}

/**
 * IID — the company assessment surface.
 *
 * `issuerId` may be supplied as a PROP by the Stock Intelligence workspace, which selects a company
 * itself and then renders this surface for it. When it is absent the issuer is read from the route
 * parameter, which is how `/investment/company/:issuerId` addresses it. The rendering, the states
 * and every rule below are identical either way: there is one implementation of the assessment
 * renderer, not two.
 */
export default function CompanyAssessmentPage({
  issuerId: issuerIdProp,
}: {
  readonly issuerId?: string;
} = {}): JSX.Element {
  const routeParams = useParams<{ issuerId: string }>();
  const issuerId = issuerIdProp ?? routeParams.issuerId ?? '';
  const [searchParams, setSearchParams] = useSearchParams();
  /**
   * IID WI-1 (P4): the URL is the single source of truth for which stored version is displayed, and for the
   * holding context. Previously the selected version lived in component state, so a reload, a shared link or a
   * back/forward step silently returned the reader to the chain head. Reading it from the query string makes the
   * selection addressable and restores it on reload and on POP navigation without any extra history bookkeeping.
   */
  const { portfolioId, securityId, reportId: selectedReportId } = readInvestmentContext(searchParams);
  const [state, setState] = useState<LoadState>({ kind: 'loading' });

  /**
   * Select a stored version by writing `reportId` into the query string, preserving every other parameter. A push
   * (not a replace) is deliberate: back/forward must walk the versions the reader actually visited.
   */
  const selectReport = (reportId: string): void => {
    const next = new URLSearchParams(searchParams);
    next.set('reportId', reportId);
    setSearchParams(next);
  };

  useEffect(() => {
    let cancelled = false;
    setState({ kind: 'loading' });
    fetchCompanyAssessment(issuerId, selectedReportId ?? undefined)
      .then((envelope) => {
        if (!cancelled) setState({ kind: 'ready', envelope });
      })
      .catch((error: unknown) => {
        if (cancelled) return;
        if (error instanceof AssessmentUnavailableError) {
          setState({ kind: 'unavailable', reason: error.reason });
          return;
        }
        setState({ kind: 'error', message: error instanceof Error ? error.message : String(error) });
      });
    return () => {
      cancelled = true;
    };
  }, [issuerId, selectedReportId]);

  if (state.kind === 'loading') {
    return <p role="status">Reading stored assessment…</p>;
  }

  if (state.kind === 'unavailable' || state.kind === 'error') {
    return (
      <section>
        <h1>Company assessment</h1>
        <p role="alert">
          {state.kind === 'unavailable' ? ASSESSMENT_UNAVAILABLE_COPY[state.reason] : state.message}
        </p>
        <p className="muted">
          Nothing is substituted for a failed read: no cached assessment, no client-side recomputation and no
          fallback store.
        </p>
      </section>
    );
  }

  const { envelope } = state;
  const { assessment, version, versions, scope, review } = envelope;
  // IID WI-1 (P4): the holding context this page was opened with, handed to the timeline so a comparison link
  // returns to the same holding. Absent members stay absent — nothing is defaulted or inferred.
  const workflowContext: InvestmentContext = {
    ...(portfolioId === undefined ? {} : { portfolioId }),
    ...(securityId === undefined ? {} : { securityId }),
  };
  // The stage links address the version actually displayed, so jumping to a section never resets the reader to
  // the chain head. `version.reportId` is the server's own id for the payload on screen.
  const displayedContext: InvestmentContext = { ...workflowContext, reportId: version.reportId };
  const displayedHref = companyAssessmentHref(issuerId, displayedContext);
  // `L-036` — absent on versions composed before the disclosure existed, which is why it is read defensively and
  // rendered as an absent value rather than silently omitted.
  const bridge = assessment.fundamentals?.capitalStructure?.equityBridge;
  const withheldMethods = assessment.valuation.methods.filter((method) => method.output === null);

  return (
    <section className="company-assessment">
      <header>
        <p className="assessment-kicker">Stored company assessment</p>
        <h1>{assessment.subject.legalName}</h1>
        <p className="company-context-line">
          {assessment.subject.sector}
          {assessment.subject.sectorSubsegment === null ? '' : ` · ${assessment.subject.sectorSubsegment}`} ·
          {assessment.subject.reportingCurrency} reporting currency · fiscal year ends {assessment.subject.fiscalYearEnd}
        </p>

        <section className="assessment-overview" aria-label="Assessment overview">
          <p className="assessment-overview__dates">
            Assessment created <time dateTime={version.generatedAt}>{version.generatedAt}</time> · financial data through{' '}
            <time dateTime={version.dataAsOf}>{version.dataAsOf}</time> · statement information known as of{' '}
            <time dateTime={version.knownAsOf}>{version.knownAsOf}</time>
          </p>
          {assessment.valuation.intrinsic === null ? (
            <p>No intrinsic per-share range was produced for this saved assessment.</p>
          ) : (
            <p className="assessment-overview__range">
              <strong>Saved intrinsic estimate per share ({assessment.valuation.intrinsic.currency})</strong> · low{' '}
              {numeric(assessment.valuation.intrinsic.perShare.low)} · mid {numeric(assessment.valuation.intrinsic.perShare.mid)} · high{' '}
              {numeric(assessment.valuation.intrinsic.perShare.high)}. This is an assessment output, not a current market price or disposition.
              {assessment.valuation.intrinsic.withheld === null ? '' : ` Withheld inputs: ${assessment.valuation.intrinsic.withheld.unmetInputs.join(', ')}.`}
            </p>
          )}
          {assessment.valuation.marginOfSafety === null ? (
            <p>No assessment price input was recorded for the margin-of-safety calculation.</p>
          ) : (
            <p className="muted">
              Assessment price input: {numeric(assessment.valuation.marginOfSafety.price)} as of{' '}
              {assessment.valuation.marginOfSafety.priceAsOf ?? 'unknown'} · basis{' '}
              {assessment.valuation.marginOfSafety.priceBasis ?? 'not recorded; do not infer that it is a current quote'}.
            </p>
          )}
          <div className="assessment-statuses" aria-label="Assessment status">
            <Badge tone={adequacyTone(assessment.completeness.adequacy)}>{`adequacy ${assessment.completeness.adequacy}`}</Badge>
            <Badge tone={assessment.quality.verdict === 'CLEAN' ? 'ok' : assessment.quality.verdict === 'UNVERIFIED' ? 'bad' : 'warn'}>
              {`data quality ${assessment.quality.verdict}`}
            </Badge>
            <Badge tone="neutral">{`confidence ${formatRatio4(assessment.confidence.combined)}`}</Badge>
            <Badge tone="neutral">{`required-field coverage ${formatCoveragePercent(assessment.completeness.requiredFieldCoveragePct)}`}</Badge>
            <Badge tone={assessment.asOf.staleBeyondPolicy ? 'warn' : 'neutral'}>
              {assessment.asOf.stalenessDays} day(s) old{assessment.asOf.staleBeyondPolicy ? ' · stale beyond policy' : ' · within policy'}
            </Badge>
          </div>
          <div className="assessment-overview__limitations" aria-label="Principal assessment limitations">
            <h2>At a glance</h2>
            {assessment.quality.flags.length === 0 ? null : (
              <ul>
                {assessment.quality.flags.map((flag) => <li key={flag.code}><strong>{flag.code}</strong> — {flag.detail}</li>)}
              </ul>
            )}
            {assessment.completeness.adequacyBasis.length === 0 ? null : (
              <ul>{assessment.completeness.adequacyBasis.map((basis) => <li key={basis}>{basis}</li>)}</ul>
            )}
            {assessment.valuation.intrinsic === null ? <p>No intrinsic range was produced for this saved assessment.</p> : null}
            {assessment.valuation.marginOfSafety === null ? <p>No margin-of-safety block was recorded.</p> : null}
            {assessment.valuation.marginOfSafety !== null && assessment.valuation.marginOfSafety.price.value === null ? (
              <p>Assessment price is not available — {assessment.valuation.marginOfSafety.price.reason ?? assessment.valuation.marginOfSafety.price.presence}.</p>
            ) : null}
            {assessment.valuation.marginOfSafety?.refusal ? <p>Margin of safety withheld — {assessment.valuation.marginOfSafety.refusal}.</p> : null}
            {withheldMethods.length === 0 ? null : (
              <ul aria-label="Withheld valuation methods">
                {withheldMethods.map((method) => (
                  <li key={method.methodId}><strong>{method.methodId}</strong> — withheld{method.notApplicableReason === null ? '' : `: ${method.notApplicableReason}`}</li>
                ))}
              </ul>
            )}
          </div>
        </section>

        <details className="assessment-disclosure assessment-identifiers">
          <summary>Technical identifiers and source provenance</summary>
          <dl>
            <dt>Issuer / subject scope</dt><dd><code>{assessment.subject.issuerId}</code> · <code>{scope.scopeToken}</code></dd>
            <dt>Stored chain</dt><dd>report key <code>{scope.reportKey}</code> · chain root <code>{scope.chainRootReportId}</code> · {scope.versionCount} versions</dd>
            <dt>Displayed version</dt><dd>report ID <code>{version.reportId}</code> · model <code>{version.modelVersion}</code> · policy <code>{version.policyVersion}</code></dd>
            <dt>Version digests</dt><dd>report key <code>{version.reportKey}</code> · payload <code>{version.payloadDigest}</code> · input <code>{version.inputDigest}</code></dd>
            <dt>Assessment dataset</dt><dd>{version.datasetClass} · version <code>{version.datasetVersion}</code> · content digest <code>{assessment.data.contentDigest}</code></dd>
            <dt>Statement series</dt><dd>{assessment.data.provider} · {assessment.data.series.statementScope} · {assessment.data.series.annualPeriods} annual periods</dd>
            <dt>Identity binding</dt><dd><code>{assessment.subject.identity.bindingRef}</code></dd>
            <dt>Roster / listing map</dt><dd>roster <code>{assessment.subject.identity.rosterVersion}</code> · listing map <code>{assessment.subject.identity.listingMapVersion}</code></dd>
            <dt>Corporate-action table</dt><dd><code>{assessment.subject.identity.corporateActionTableVersion}</code></dd>
          </dl>
        </details>
        <ReadOnlyDisclosure copy="The saved assessment is read-only · this separate price observation appears only after an explicit user request · no order, quantity, trade instruction or execution is published here." />
        {/*
          IID WI-1 (P4): the workflow stays continuous. The stage links are in-page anchors on this one route, so
          they cannot drop the query string; the portfolio return link is rendered only when a portfolio context
          actually exists, and addresses that exact portfolio rather than the list.
        */}
        <nav aria-label="Investment workflow">
          {portfolioId === undefined ? null : (
            <Link to={userPortfolioHref(portfolioId)}>← Back to portfolio {portfolioId}</Link>
          )}{' '}
          <Link to={`${displayedHref}#price-observation`}>Price observation</Link>{' '}
          <Link to={`${displayedHref}#fundamentals`}>Financials</Link>{' '}
          <Link to={`${displayedHref}#valuation`}>Valuation</Link>{' '}
          <Link to={`${displayedHref}#risk`}>Risk</Link>{' '}
          <Link to={`${displayedHref}#disposition`}>Disposition</Link>{' '}
          <Link to={`${displayedHref}#versions`}>Details and history</Link>{' '}
          {/* Portfolio impact is rendered by the held disposition panel, so the jump is offered only when that
              panel is actually mounted. Without a holding there is no impact to show and no dead anchor. */}
          {portfolioId !== undefined && securityId !== undefined ? (
            <Link to={`${displayedHref}#portfolio-impact`}>Portfolio impact</Link>
          ) : null}{' '}
          <Link to={changeHistoryHref(issuerId, displayedContext)}>Historical changes</Link>
        </nav>
      </header>

      {/* W-32: price context belongs to the issuer-specific IID surface, never the sector-reference route. */}
      <CompanyPriceContext key={assessment.subject.issuerId} issuerId={assessment.subject.issuerId} />

      <SurfaceSection
        id="versions"
        title="Details and history"
        description={`Viewing saved version v${version.artifactVersion} · created ${version.generatedAt} · ${versions.length} version(s) in this assessment chain. Selecting a version reads that stored artifact only; it does not recompute or request a quote.`}
      >
        <details className="assessment-disclosure">
          <summary>Show stored versions and select a version</summary>
          <VersionSelector
            versions={versions}
            selected={version.reportId}
            onSelect={selectReport}
          />
          <p className="muted">
            Current report ID <code>{version.reportId}</code> · payload digest <code>{version.payloadDigest}</code> · input digest <code>{version.inputDigest}</code>
          </p>
        </details>
      </SurfaceSection>

      <FundamentalsSection assessment={assessment} review={review} />

      <SurfaceSection id="adequacy" title="Assessment adequacy">
        <ul>
          {assessment.completeness.adequacyBasis.map((basis) => (
            <li key={basis}>{basis}</li>
          ))}
        </ul>
        <h3>Missing values, with reasons</h3>
        {assessment.completeness.missingFields.length === 0 ? (
          <p className="muted">No required field is missing for the periods assessed.</p>
        ) : (
          <table>
            <thead>
              <tr>
                <th scope="col">Field</th>
                <th scope="col">Period</th>
                <th scope="col">Reason</th>
              </tr>
            </thead>
            <tbody>
              {assessment.completeness.missingFields.map((missing) => (
                <tr key={`${missing.field}-${missing.periodEnd}`}>
                  <td>
                    <code>{missing.field}</code>
                  </td>
                  <td>{missing.periodEnd}</td>
                  <td>{missing.reason}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </SurfaceSection>

      <SurfaceSection id="valuation" title="Valuation">
        {assessment.valuation.intrinsic === null ? (
          <p>No intrinsic range was produced for this assessment.</p>
        ) : (
          <p>
            intrinsic per share (INR) low {numeric(assessment.valuation.intrinsic.perShare.low)} · mid{' '}
            {numeric(assessment.valuation.intrinsic.perShare.mid)} · high{' '}
            {numeric(assessment.valuation.intrinsic.perShare.high)} · spread{' '}
            {numeric(assessment.valuation.intrinsic.spreadPct, '%')}
          </p>
        )}
        {assessment.valuation.intrinsic?.withheld !== null &&
        assessment.valuation.intrinsic?.withheld !== undefined ? (
          <p className="muted">withheld inputs: {assessment.valuation.intrinsic.withheld.unmetInputs.join(', ')}</p>
        ) : null}
        <h3>Enterprise-to-equity bridge</h3>
        {bridge === undefined ? (
          <p>
            <AbsentValue reason="this version records no enterprise-to-equity disclosure" />
          </p>
        ) : (
          <details className="assessment-disclosure">
            <summary>Show bridge formula · {bridge.treatment} · {bridge.substitutedInputs.length} policy substitution(s)</summary>
            <p><code>{bridge.formula}</code></p>
            <p>
              treatment <code>{bridge.treatment}</code> · policy <code>{bridge.policyVersion}</code>
              {bridge.substitutedInputs.length === 0
                ? ' · every term came from a reported figure'
                : ` · substituted by policy: ${bridge.substitutedInputs
                    .map((entry) => `${entry.input} (${entry.treatment}; ${entry.presence}${entry.reason === null ? '' : `: ${entry.reason}`})`)
                    .join(', ')}`}
            </p>
            <p className="muted">{bridge.note}</p>
          </details>
        )}
        <details className="assessment-disclosure">
          <summary>Show valuation methods and outputs · {assessment.valuation.methods.length} method(s), {withheldMethods.length} withheld</summary>
        <table>
          <thead>
            <tr>
              <th scope="col">Method</th>
              <th scope="col">Role</th>
              <th scope="col">Outcome</th>
            </tr>
          </thead>
          <tbody>
            {assessment.valuation.methods.map((method) => (
              <tr key={method.methodId}>
                <td>
                  <code>{method.methodId}</code>
                </td>
                <td>{method.role}</td>
                <td>
                  {method.output === null
                    ? `withheld${method.notApplicableReason === null ? '' : `: ${method.notApplicableReason}`}`
                    : `per share low ${numeric(method.output.perShareLow)} · mid ${numeric(method.output.perShareMid)} · high ${numeric(method.output.perShareHigh)}`}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        </details>
        <h3>Margin of safety</h3>
        {assessment.valuation.runLabel === 'PERSONAL_QUOTE_BACKED_NON_PRODUCTION' && (
          <p className="muted" data-testid="personal-quote-valuation-label">
            Personal quote-backed assessment · single-user · non-production · decision support only, not trading authorization.
            This is a new saved assessment version; opening an older version does not fetch or recalculate a quote.
          </p>
        )}
        {assessment.valuation.runLabel === 'SYNTHETIC_TEST_FIXTURE_NOT_PRODUCTION_EVIDENCE' && (
          <p className="muted" data-testid="synthetic-assessment-fixture-label">
            Synthetic test fixture only — displayed price is not a production market observation.
          </p>
        )}
        {assessment.valuation.runLabel === undefined && (
          <p className="muted" data-testid="stored-dataset-assessment-label">
            Stored assessment version · R-6 dataset price basis. Historical versions are read as saved and are not revalued at read time.
          </p>
        )}
        {assessment.valuation.marginOfSafety === null ? (
          <p>No margin of safety was produced.</p>
        ) : (
          <>
            <p className="muted" data-testid="assessment-price-basis">
              {assessment.valuation.marginOfSafety.priceBasis === 'R6_DATASET'
                ? 'Price basis: stored R-6 dataset input (historical dataset evidence; not a current quote).'
                : assessment.valuation.marginOfSafety.priceBasis === 'PERSONAL_W29_QUOTE'
                  ? 'Price basis: saved W-29 quote-backed personal assessment input. This is not a live refresh or trading authorization; inspect the saved quote provenance and eligibility below.'
                  : 'Price basis not recorded in this artifact; do not infer that its price is historical or a current quote.'}
            </p>
            {assessment.valuation.marginOfSafety.quoteEvidence && (
              <details className="assessment-evidence-details" data-testid="quote-valuation-evidence">
                <summary>Saved quote evidence · {assessment.valuation.marginOfSafety.quoteEvidence.eligibility.eligible ? 'eligible under recorded policy' : 'not eligible under recorded policy'}</summary>
                <dl>
                  <dt>Source / governed identity</dt><dd>{assessment.valuation.marginOfSafety.quoteEvidence.source} · issuer {assessment.valuation.marginOfSafety.quoteEvidence.issuerId} · security {assessment.valuation.marginOfSafety.quoteEvidence.securityId}</dd>
                  <dt>Listing / venue segment</dt><dd>{assessment.valuation.marginOfSafety.quoteEvidence.listingId} · {assessment.valuation.marginOfSafety.quoteEvidence.exchange} / {assessment.valuation.marginOfSafety.quoteEvidence.exchangeSegment}</dd>
                  <dt>Provider identity</dt><dd>{assessment.valuation.marginOfSafety.quoteEvidence.companyId} / {assessment.valuation.marginOfSafety.quoteEvidence.providerSecurityId} · match {assessment.valuation.marginOfSafety.quoteEvidence.identityMatch ?? 'not recorded'}</dd>
                  <dt>Returned quote identity</dt><dd>{assessment.valuation.marginOfSafety.quoteEvidence.returnedCompanyId ?? 'unknown'} · {assessment.valuation.marginOfSafety.quoteEvidence.returnedExchange ?? 'unknown'} · {assessment.valuation.marginOfSafety.quoteEvidence.providerSymbol ?? 'symbol not supplied'}</dd>
                  <dt>Quote value / timestamps</dt><dd>{assessment.valuation.marginOfSafety.quoteEvidence.value ?? 'not available'} {assessment.valuation.marginOfSafety.quoteEvidence.currency ?? ''} · as of {assessment.valuation.marginOfSafety.quoteEvidence.asOf ?? 'unknown'} · received {assessment.valuation.marginOfSafety.quoteEvidence.receivedAt ?? 'unknown'} · evaluated {assessment.valuation.marginOfSafety.quoteEvidence.evaluatedAt ?? 'unknown'}</dd>
                  <dt>Outcome / quality / freshness</dt><dd>{assessment.valuation.marginOfSafety.quoteEvidence.outcome} · {assessment.valuation.marginOfSafety.quoteEvidence.qualityState ?? 'quality not supplied'} · {assessment.valuation.marginOfSafety.quoteEvidence.freshness} / {assessment.valuation.marginOfSafety.quoteEvidence.freshnessVerdict ?? 'no verdict'}</dd>
                  <dt>Eligibility policy / refusal</dt><dd>{assessment.valuation.marginOfSafety.quoteEvidence.eligibility.policy} · eligible {String(assessment.valuation.marginOfSafety.quoteEvidence.eligibility.eligible)} · refusal {assessment.valuation.marginOfSafety.quoteEvidence.eligibility.refusal ?? 'none'} · observed age {assessment.valuation.marginOfSafety.quoteEvidence.eligibility.observedAgeSeconds ?? 'unknown'}s / effective limit {assessment.valuation.marginOfSafety.quoteEvidence.eligibility.effectiveAgeLimitSeconds ?? 'unknown'}s (provider threshold {assessment.valuation.marginOfSafety.quoteEvidence.eligibility.providerThresholdSeconds ?? 'unknown'}s)</dd>
                  <dt>Freshness status</dt><dd>{assessment.valuation.marginOfSafety.quoteEvidence.freshnessStatus === null ? 'not recorded' : `${assessment.valuation.marginOfSafety.quoteEvidence.freshnessStatus.verdict ?? 'unknown'} · ${assessment.valuation.marginOfSafety.quoteEvidence.freshnessStatus.timestampEvidence ?? 'timestamp not supplied'} · age ${assessment.valuation.marginOfSafety.quoteEvidence.freshnessStatus.ageSeconds ?? 'unknown'}s / threshold ${assessment.valuation.marginOfSafety.quoteEvidence.freshnessStatus.thresholdSeconds ?? 'unknown'}s · eligible ${String(assessment.valuation.marginOfSafety.quoteEvidence.freshnessStatus.eligibleForUse)} · suppress ${String(assessment.valuation.marginOfSafety.quoteEvidence.freshnessStatus.suppressExecution)} · stale concession ${String(assessment.valuation.marginOfSafety.quoteEvidence.freshnessStatus.staleConcessionActive)}`}</dd>
                  <dt>Calendar / session evidence</dt><dd>{assessment.valuation.marginOfSafety.quoteEvidence.freshnessStatus === null ? 'not recorded' : `${assessment.valuation.marginOfSafety.quoteEvidence.freshnessStatus.calendarMode ?? 'mode unknown'} · ${assessment.valuation.marginOfSafety.quoteEvidence.freshnessStatus.calendarAssessment ?? 'assessment unknown'} · ${assessment.valuation.marginOfSafety.quoteEvidence.freshnessStatus.sessionState ?? 'session unknown'} · version ${assessment.valuation.marginOfSafety.quoteEvidence.freshnessStatus.calendarVersion ?? 'unknown'} · IPD digest ${assessment.valuation.marginOfSafety.quoteEvidence.freshnessStatus.calendarDigest ?? 'unknown'} · assessment digest ${assessment.valuation.marginOfSafety.quoteEvidence.freshnessStatus.sessionCalendarDigest ?? 'unknown'} · ${assessment.valuation.marginOfSafety.quoteEvidence.freshnessStatus.sessionOpenAt ?? 'open unknown'}–${assessment.valuation.marginOfSafety.quoteEvidence.freshnessStatus.sessionCloseAt ?? 'close unknown'}`}</dd>
                  <dt>Calendar source</dt><dd>{assessment.valuation.marginOfSafety.quoteEvidence.freshnessStatus?.sessionCalendarId ?? 'calendar id unknown'} · reviewed by {assessment.valuation.marginOfSafety.quoteEvidence.freshnessStatus?.sessionCalendarReviewedBy ?? 'unknown'} · {assessment.valuation.marginOfSafety.quoteEvidence.freshnessStatus?.sessionCalendarSource ?? 'source unknown'}</dd>
                  <dt>Observation provenance</dt><dd>{assessment.valuation.marginOfSafety.quoteEvidence.provenance?.sourceClassification ?? 'unknown'} · data version {assessment.valuation.marginOfSafety.quoteEvidence.provenance?.dataVersion ?? 'unknown'} · lineage {assessment.valuation.marginOfSafety.quoteEvidence.provenance?.lineageHash ?? 'unknown'} · vendor tier {assessment.valuation.marginOfSafety.quoteEvidence.provenance?.vendorTier ?? 'unknown'}</dd>
                  <dt>Provider qualification</dt><dd>{assessment.valuation.marginOfSafety.quoteEvidence.providerQualification ?? 'unknown'} (separate from observation eligibility)</dd>
                  <dt>Adjustment</dt><dd>{assessment.valuation.marginOfSafety.quoteEvidence.adjustment === null ? 'none recorded' : 'recorded'}</dd>
                  <dt>Corporate-action coverage</dt><dd>{assessment.valuation.marginOfSafety.quoteEvidence.corporateActionCoverage === null ? 'not recorded' : `${assessment.valuation.marginOfSafety.quoteEvidence.corporateActionCoverage.status} · ${assessment.valuation.marginOfSafety.quoteEvidence.corporateActionCoverage.coveredFrom} through ${assessment.valuation.marginOfSafety.quoteEvidence.corporateActionCoverage.coveredThrough} · required from ${assessment.valuation.marginOfSafety.quoteEvidence.corporateActionCoverage.requiredFrom ?? 'not recorded'} · checked ${assessment.valuation.marginOfSafety.quoteEvidence.corporateActionCoverage.checkedAt} · ${assessment.valuation.marginOfSafety.quoteEvidence.corporateActionCoverage.sourceRef}`}</dd>
                  <dt>Corporate-action table</dt><dd>{assessment.valuation.marginOfSafety.quoteEvidence.corporateActionTableVersion}</dd>
                  <dt>Related actions</dt><dd>{assessment.valuation.marginOfSafety.quoteEvidence.corporateActions.length === 0 ? 'none' : assessment.valuation.marginOfSafety.quoteEvidence.corporateActions.map((action) => `${action.actionId} (${action.type}, ${action.effectiveDate}, comparable ${action.perShareComparable}, factor ${action.adjustmentFactor ?? 'not recorded'} ${action.factorBasis ?? ''}, source ${action.sourceRef})`).join('; ')}</dd>
                </dl>
              </details>
            )}
            <p>
              price {numeric(assessment.valuation.marginOfSafety.price)} (as of{' '}
              {assessment.valuation.marginOfSafety.priceAsOf ?? 'unknown'}) · vs mid{' '}
              {numeric(assessment.valuation.marginOfSafety.mosVsMid, '%')} · vs low{' '}
              {numeric(assessment.valuation.marginOfSafety.mosVsLow, '%')} · band{' '}
              {assessment.valuation.marginOfSafety.band ?? 'none'}
              {assessment.valuation.marginOfSafety.refusal === null
                ? ''
                : ` · price refused: ${assessment.valuation.marginOfSafety.refusal}`}
            </p>
            {assessment.valuation.marginOfSafety.refusal === 'UNADJUSTED_PRICE_ACROSS_CORPORATE_ACTION' && (
              <p className="muted" data-testid="mos-corporate-action-disclosure">
                Unadjusted for corporate actions — raw unadjusted price withheld from Margin of Safety
                valuation{assessment.valuation.marginOfSafety.price.note ? ` (${assessment.valuation.marginOfSafety.price.note})` : ''}.
              </p>
            )}
          </>
        )}
        <h3>Sensitivity</h3>
        {assessment.valuation.sensitivity.length === 0 ? (
          <p className="muted">No sensitivity grid was produced.</p>
        ) : (
          <details className="assessment-disclosure">
            <summary>
              Show sensitivity tables · {assessment.valuation.sensitivity.map((grid) =>
                grid.withheld ? `${grid.methodId} withheld (${grid.withheld.reason})` : `${grid.methodId} available`,
              ).join('; ')}
            </summary>
          {assessment.valuation.sensitivity.map((grid) => (
            <table key={grid.methodId}>
              <caption>
                {grid.methodId} · base WACC {grid.baseWaccBps}bps · base growth {grid.baseGrowthBps}bps
                {grid.withheld ? ` · withheld: ${grid.withheld.reason}${grid.withheld.note ? ` — ${grid.withheld.note}` : ''}` : ''}
              </caption>
              <thead>
                <tr>
                  <th scope="col">WACC (bps)</th>
                  <th scope="col">Growth (bps)</th>
                  <th scope="col">Value per share</th>
                </tr>
              </thead>
              <tbody>
                {grid.points.map((point) => (
                  <tr key={`${point.waccBps}-${point.growthBps}`}>
                    <td>{point.waccBps}</td>
                    <td>{point.growthBps}</td>
                    <td>{grid.withheld ? notAvailable(`withheld — ${grid.withheld.reason}`) : point.value === null ? notAvailable('outside the calculation domain') : formatNumber(point.value)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          ))}
          </details>
        )}
      </SurfaceSection>

      <ConfidenceSection assessment={assessment} />

      <SurfaceSection id="risk" title="Risk, dividends and moat">
        <RiskSection assessment={assessment} />
        <h3>Dividends</h3>
        <p>
          verdict {assessment.dividends.verdict} · payout {numeric(assessment.dividends.payoutRatio)} · FCF coverage{' '}
          {numeric(assessment.dividends.fcfCoverage)} · net debt/EBITDA{' '}
          {numeric(assessment.dividends.netDebtToEbitda)} · paid in {assessment.dividends.consecutiveYearsPaid}{' '}
          consecutive year(s)
        </p>
        {assessment.dividends.withheld === null ? null : (
          <p className="muted">withheld: {assessment.dividends.withheld.unmetInputs.join(', ')}</p>
        )}
        {assessment.dividends.conflict === null ? null : (
          <p className="muted">source conflict: {assessment.dividends.conflict}</p>
        )}
        <h3>Moat</h3>
        <p>
          classification {assessment.moat.classification} · ROIC−WACC spread{' '}
          {numeric(assessment.moat.roicWaccSpread.spread, '%')} over{' '}
          {assessment.moat.roicWaccSpread.consecutiveYearsPositive} positive year(s)
        </p>
        {assessment.moat.withheld === null ? null : (
          <p className="muted">withheld: {assessment.moat.withheld.unmetInputs.join(', ')}</p>
        )}
      </SurfaceSection>

      <AssumptionsSection assessment={assessment} />

      <SurfaceSection id="evidence" title="Evidence and provenance">
        <p className="muted">
          {assessment.evidence.length} evidence entr{assessment.evidence.length === 1 ? 'y' : 'ies'} · {assessment.data.provider} ·{' '}
          {assessment.data.series.statementScope} statements · {assessment.data.series.annualPeriods} annual periods.
        </p>
        <details className="assessment-disclosure">
          <summary>Show evidence claims, source references and exact dataset identifiers</summary>
          <p>Dataset version <code>{assessment.data.datasetVersion}</code> · content digest <code>{assessment.data.contentDigest}</code></p>
          <ul>
            {assessment.evidence.map((entry) => (
              <li key={entry.evidenceId}>
                <code>{entry.evidenceId}</code> {entry.claim}{' '}
                <span className="muted">
                  ({entry.source.kind}: {entry.source.ref}
                  {entry.source.filedAt === undefined ? '' : `, filed ${entry.source.filedAt}`})
                </span>
              </li>
            ))}
          </ul>
        </details>
        <p className="muted" data-testid="freshness-statement">
          Freshness: {assessment.asOf.stalenessDays} day(s) old at execution
          {assessment.asOf.staleBeyondPolicy ? ', which is beyond the freshness policy' : ', within the freshness policy'}.
          Both clocks are stated on the version line above; this page does not recompute them.
        </p>
      </SurfaceSection>

      {assessment.sectorReferenceView === null ? null : (
        <SectorReferenceDisclosure view={assessment.sectorReferenceView} sector={assessment.subject.sector} />
      )}

      {portfolioId !== undefined && securityId !== undefined ? (
        <DispositionPanel kind="held" portfolioId={portfolioId} securityId={securityId} heading="Disposition"
          displayedAssessment={{ issuerId: assessment.subject.issuerId, reportId: version.reportId }} />
      ) : (
        <SurfaceSection
          id="disposition"
          title="Disposition"
          description="A disposition is keyed by a portfolio and a security, so it is rendered when this page is opened from a holding."
        >
          <p>
            No disposition is shown here because no portfolio and security context was supplied.{' '}
            <span className="muted">
              Open this company from a holding in a portfolio to see that holding&rsquo;s stored disposition, or read a
              candidate assessment directly.
            </span>
          </p>
          <p>
            <Link to="/user-portfolios">User portfolios →</Link>{' '}
            <Link to="/investment">Investment Intelligence →</Link>{' '}
            {/* `G-10`: the identity view is the identity capability's, at the identity path. */}
            <Link to="/identity-coverage">Identity coverage →</Link>
          </p>
        </SurfaceSection>
      )}

      <ChangeTimeline issuerId={issuerId} versions={versions} context={workflowContext} />

      <SurfaceSection id="limitations" title="Limitations and disclosures">
        <p className="muted">
          Decision support only. No trade execution. Non-production. Assessment inputs are operator-supplied; no
          exchange data was downloaded.
        </p>
        <ul>
          {LIMITATION_DISCLOSURES.filter((entry) => envelope.limitations.includes(entry.id)).map((entry) => (
            <li key={entry.id}>
              <strong>{entry.id}</strong> {entry.text}
            </li>
          ))}
        </ul>
        {assessment.limitations.length === 0 ? null : (
          <ul>
            {assessment.limitations.map((limitation) => (
              <li key={limitation} className="muted">
                {limitation}
              </li>
            ))}
          </ul>
        )}
        <p className="muted">
          {envelope.disclosures.datasetNotice} · values shown: {formatCoveragePercent(assessment.completeness.requiredFieldCoveragePct)} of
          required fields present, {observed({ value: assessment.confidence.combined }, (value) => formatRatio4(value))} combined confidence.
        </p>
      </SurfaceSection>
    </section>
  );
}
