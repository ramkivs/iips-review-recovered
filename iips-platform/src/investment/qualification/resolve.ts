/**
 * W10 — field resolution.
 *
 * Turns one `FieldMapping` plus one issuer's governed dataset into one `FieldQualification`. Nothing here
 * scores anything: a field either resolves to a value with evidence a reader can re-perform, or it
 * refuses with a code that names why. Every refusal path is exercised by the W10 suite.
 *
 * The resolver consumes the existing contracts rather than re-deriving them:
 *  - `operatingMetrics.ts` supplies the canonical unit, range, source-class floor and cross-field checks;
 *  - `assessment/capitalStructure.ts` supplies gross debt, so the W07 declared-nil and one-instant rules
 *    apply unchanged and a missing `CURRENT_INVESTMENTS` / `PREFERENCE_CAPITAL` cannot leak in as a zero;
 *  - `assessment/periods.ts` supplies the period views and the derived-item lookup used by the declared
 *    derivations.
 */
import type { MetricId, MetricIssue, OperatingMetricRecord } from '../contracts/operatingMetrics';
import {
  METRICS_INTRODUCED_BY_V5,
  OPERATING_METRICS,
  metricsPermittedBy,
  satisfiesMinimumSourceClass,
  validateMetricValue,
} from '../contracts/operatingMetrics';
import type { LineItemId } from '../contracts/lineItems';
import {
  ITEMS_INTRODUCED_BY_V5,
  V5_DATASET_SCHEMA,
  V6_DATASET_SCHEMA,
  assertSupportedDatasetSchema,
  itemsPermittedBy,
  requiresBoundNil,
  smuggleProbeV6,
} from '../contracts/lineItems';
import type { NumericObservation } from '../contracts/observation';
import { isPresent } from '../contracts/observation';
import { periodObservation } from '../assessment/periods';
import { buildCapitalStructure } from '../assessment/capitalStructure';
import { selectPrice } from '../assessment/margin';
import type { CapitalStructure, FinancialPeriodView, SeriesSelection } from '../assessment/types';
import { ADJUSTING_ACTION_TYPES } from '../identity/corporateActions';
import type { DatasetContent, IssuerRecord } from '../fundamentals/types';
import { DERIVATIONS, canonicalJson } from './mapping';
import type {
  DerivationId,
  FieldEvidence,
  FieldMapping,
  FieldOutcome,
  FieldQualification,
  QualificationCode,
  QualificationContext,
  QualificationPolicy,
  SubsectorApplicabilityRule,
} from './types';
import { daysBetween, isFiniteNumber, snapshotObservation, type NumericalObservationSnapshot } from './evidence';
import { matchGovernanceWaiver, type WaiverBinding } from './waivers';

/** Result of resolving one field, before requirement/engine aggregation. */
export interface Resolution {
  readonly outcome: FieldOutcome;
  readonly value: number | string | boolean | null;
  readonly unit: string | null;
  readonly codes: readonly QualificationCode[];
  readonly evidence: FieldEvidence | null;
  readonly note: string;
  /**
   * Present only when `outcome` is `WAIVED`: the governance waiver that admitted proceeding without this
   * field. Threaded onto the published field so the caveat travels with the qualification.
   */
  readonly waiver?: WaiverBinding;
}

const round6 = (value: number): number => Number(value.toFixed(6));

const EMPTY_EVIDENCE: FieldEvidence = Object.freeze({
  periodEnd: null,
  periodStart: null,
  statementScope: null,
  basis: null,
  presence: null,
  reason: null,
  source: null,
  filingRef: null,
  filedAt: null,
  sourceClass: null,
  sourceValue: null,
  components: [],
});

function refuse(outcome: FieldOutcome, code: QualificationCode, note: string, evidence: FieldEvidence | null = null): Resolution {
  return { outcome, value: null, unit: null, codes: [code], evidence, note };
}

function mapMetricIssue(issue: MetricIssue): QualificationCode {
  switch (issue.code) {
    case 'UNIT_MISMATCH':
      return 'FIELD_UNIT_MISMATCH';
    case 'OUT_OF_RANGE':
      return 'FIELD_OUT_OF_RANGE';
    case 'MISSING_VALUE':
      return 'FIELD_NON_FINITE';
    case 'CROSS_FIELD_VIOLATION':
      return 'FIELD_CROSS_FIELD_VIOLATION';
    case 'SOURCE_CLASS_TOO_WEAK':
      return 'FIELD_SOURCE_CLASS_TOO_WEAK';
    case 'UNKNOWN_METRIC':
    default:
      return 'FIELD_SOURCE_UNSUPPORTED';
  }
}

/** Basis/presence gates shared by direct observations and derivation inputs. */
function observationRefusal(observation: NumericObservation, policy: QualificationPolicy): QualificationCode | null {
  if (observation.presence === 'IMPUTED' && !policy.allowImputedObservations) return 'FIELD_IMPUTED_NOT_PERMITTED';
  if (observation.basis === 'IMPUTED' && !policy.allowImputedObservations) return 'FIELD_IMPUTED_NOT_PERMITTED';
  if (observation.presence === 'NIL_BY_DISCLOSURE') return 'FIELD_NIL_NOT_ZERO';
  return null;
}

function evidenceOf(
  view: FinancialPeriodView | null,
  observation: NumericObservation,
  components: readonly NumericalObservationSnapshot[] = [],
  sourceClass: string | null = null,
): FieldEvidence {
  return Object.freeze({
    periodEnd: view?.periodEnd ?? observation.periodEnd ?? null,
    periodStart: view?.periodStart ?? null,
    statementScope: view?.statementScope ?? null,
    basis: observation.basis ?? view?.basis ?? null,
    presence: observation.presence,
    reason: observation.reason ?? null,
    source:
      observation.source === undefined
        ? null
        : Object.freeze({
            kind: observation.source.kind,
            ref: observation.source.ref,
            ...(observation.source.sha256 === undefined ? {} : { sha256: observation.source.sha256 }),
            ...(observation.source.locator === undefined ? {} : { locator: observation.source.locator }),
          }),
    filingRef: observation.filingRef ?? view?.filingRef ?? null,
    filedAt: view?.filedAt ?? null,
    sourceClass,
    sourceValue: observation.presence === 'PRESENT' ? observation.value : null,
    components: Object.freeze([...components]),
  });
}

/** One issuer's resolution context: period views, W07 capital structure and per-derivation memo. */
/**
 * Derivations whose definition is annual: consecutive-annual comparisons (explicit annual
 * guards), W07 one-instant multiples, annual cash-flow ratios, annual-series indexes and
 * stock/flow multiples scaled to a full year. Under the Variant B ruling (2027-01-02) these
 * resolve against the latest filed annual even when a fresher quarter/TTM is the headline
 * target; every other derivation (margins, closing-balance ratios) keeps reading the
 * headline period exactly as before.
 */
const ANNUAL_ANCHORED_DERIVATIONS: ReadonlySet<DerivationId> = new Set<DerivationId>([
  'REVENUE_GROWTH_YOY_PCT',
  'CM_AUM_GROWTH_YOY_PCT',
  'RAB_GROWTH_YOY_PCT',
  'IN_ORDER_GROWTH_YOY_PCT',
  'GROSS_DEBT_TO_EBITDA_X',
  'EV_TO_TRAILING_EBITDA_X',
  'FCF_YIELD_MCAP_PCT',
  'TELECOM_FCF_YIELD_MCAP_PCT',
  'PE_RATIO_X',
  'CAPEX_TO_REVENUE_PCT',
  'FFO_TO_GROSS_DEBT_PCT',
  'BACKLOG_TO_REVENUE_X',
  'MARGIN_RESILIENCE_INDEX',
  'RECEIVABLE_DAYS',
]);

export class FieldResolver {
  private readonly memo = new Map<DerivationId, Resolution>();
  private capitalStructure: CapitalStructure | null = null;
  private capitalStructureBuilt = false;

  constructor(
    private readonly content: DatasetContent,
    private readonly context: QualificationContext,
    private readonly series: SeriesSelection | null,
    private readonly target: FinancialPeriodView | null,
    private readonly prior: FinancialPeriodView | null,
    private readonly annualTarget: FinancialPeriodView | null,
    private readonly annualPrior: FinancialPeriodView | null,
  ) {}

  resolve(mapping: FieldMapping): Resolution {
    const requirement = mapping.requirement;
    const isAdvisory = requirement === 'DECISION_FLAG';
    const isConditional = requirement === 'CONDITIONAL';

    if (requirement === 'DECLARED_UNUSED') {
      return {
        outcome: 'NOT_EVALUATED',
        value: null,
        unit: null,
        codes: [],
        evidence: null,
        note: 'Declared in the frozen interface but not read by the scoring or decision path; published for auditability only, so nothing depends on its resolution.',
      };
    }

    if (mapping.status === 'UNMAPPED') {
      if (isAdvisory) {
        return {
          outcome: 'OPTIONAL_ABSENT',
          value: null,
          unit: null,
          codes: ['FIELD_DECISION_FLAG_UNSUPPORTED'],
          evidence: null,
          note: `No governed source exists for this decision flag (${mapping.evidenceSource}). The engine will run without it; that limitation is published and is never read as evidence that no adverse event occurred.`,
        };
      }
      if (isConditional) {
        return {
          outcome: 'OPTIONAL_ABSENT',
          value: null,
          unit: null,
          codes: ['FIELD_CONDITIONAL_INPUT_DEFAULTED'],
          evidence: null,
          note: `No governed source exists for this conditional input (${mapping.evidenceSource}); the frozen engine’s documented fallback applies and the limitation is recorded.`,
        };
      }
      if (requirement === 'OPTIONAL') {
        return refuse(
          'UNSUPPORTED',
          'FIELD_SOURCE_UNSUPPORTED',
          `No governed source exists for this optional input (${mapping.evidenceSource}); PA 049 Option A keeps it non-blocking and the frozen engine renormalises over the pillar it belongs to.`,
        );
      }
      return refuse('UNSUPPORTED', 'FIELD_SOURCE_UNSUPPORTED', `No governed source exists for this required input: ${mapping.evidenceSource}.`);
    }

    if (mapping.status === 'CONFLICT') {
      if (isAdvisory || isConditional) {
        return {
          outcome: 'OPTIONAL_ABSENT',
          value: null,
          unit: null,
          codes: ['FIELD_SEMANTIC_CONFLICT'],
          evidence: null,
          note: `Calibration conflict recorded; the input is not required for readiness but the conflict is published: ${mapping.calibrationImplication}`,
        };
      }
      return refuse('CONFLICT', 'FIELD_SEMANTIC_CONFLICT', mapping.calibrationImplication);
    }

    if (this.target === null) {
      return refuse('MISSING', 'ENGINE_NO_CONSOLIDATED_PERIOD', 'The issuer has no annual period at the required statement scope, so no field can resolve.');
    }

    const stale = this.stalenessRefusal(mapping);
    if (stale !== null) return stale;

    if (mapping.applicability.kind === 'SUBSECTOR') {
      const applicabilityResolution = this.resolveSubsectorApplicability(mapping, mapping.applicability);
      if (applicabilityResolution !== null) return applicabilityResolution;
    }

    // PA 046 Option A (operator ruling 2026-12-22, W10-62): metric-scoped disclosed-absence.
    // Probe the rule's own metric at the target period with no freshness window, so period age
    // can never masquerade as absence: ONLY a genuine FIELD_METRIC_ABSENT becomes
    // NOT_APPLICABLE (an Ind AS Schedule III by-nature filer that discloses neither grossProfit
    // nor COST_OF_REVENUE/COST_OF_SERVICES). Every other probe refusal — stale, post-dated,
    // unit, scope, period — falls through to the normal dispatch below and keeps its own single
    // code, and a disclosed record resolves with the PERCENT unit, provenance and range guards
    // unchanged.
    if (mapping.applicability.kind === 'METRIC_ABSENT') {
      const probeView = this.viewFor(mapping) as FinancialPeriodView;
      const probe = this.resolveOperatingMetricForPeriod(mapping.applicability.metricId, probeView, {
        requiredScope: this.context.policy.requiredStatementScope,
        freshnessWindowDays: null,
      });
      if (!probe.ok && probe.resolution.codes.includes('FIELD_METRIC_ABSENT')) {
        return {
          outcome: 'NOT_APPLICABLE',
          value: null,
          unit: null,
          codes: ['FIELD_METRIC_NOT_REPORTED'],
          evidence: {
            ...EMPTY_EVIDENCE,
            sourceValue: null,
            source: { kind: 'OPERATING_METRIC', ref: mapping.applicability.metricId },
          },
          note: `${mapping.applicability.metricId} is absent from this dataset at ${probeView.periodEnd}: ${probeView.statementScope} by-nature reporting without disclosed grossProfit or COST_OF_REVENUE/COST_OF_SERVICES has no governed record — ${mapping.applicability.rationale}`,
        };
      }
    }

    if (mapping.source.kind === 'BANKING_V3_EVIDENCE') return this.resolveBankingV3Evidence();
    if (mapping.source.kind === 'OPERATING_METRIC') {
      const { metricId, scaleTo } = mapping.source;
      const resolution = this.resolveMetric(mapping, metricId);
      if (scaleTo === undefined || resolution.outcome !== 'RESOLVED') return resolution;
      return {
        ...resolution,
        value: (resolution.value as number) / scaleTo.divideBy,
        unit: scaleTo.unit,
        note: `${resolution.note} Divided by ${scaleTo.divideBy} to give ${scaleTo.unit}.`,
      };
    }
    if (mapping.source.kind === 'SUBSECTOR_OPERATING_METRIC') {
      return this.resolveSubsectorMetric(mapping, mapping.source.metricBySubsector);
    }
    if (mapping.source.kind === 'ISSUER_SUBSECTOR') return this.resolveSelector(mapping);
    if (mapping.source.kind === 'ISSUER_CLINICAL_QUALITY') return this.resolveClinicalQuality(mapping);
    if (mapping.source.kind === 'ISSUER_BUSINESS_MODEL') return this.resolveBusinessModel(mapping);
    if (mapping.source.kind === 'ISSUER_ARCHETYPE') return this.resolveArchetype(mapping);
    if (mapping.source.kind === 'ISSUER_HYBRID_DOMINANT') return this.resolveHybridDominant(mapping);
    if (mapping.source.kind === 'DERIVATION') return this.resolveDerivation(mapping, mapping.source.derivationId);
    return refuse('UNSUPPORTED', 'FIELD_SOURCE_UNSUPPORTED', 'No governed source exists for this required input.');
  }

  /** Resolve only an explicitly bound, standalone quarterly evidence envelope. */
  private resolveBankingV3Evidence(): Resolution {
    const period = this.context.period;
    if (!period || period.period.statementScope !== 'STANDALONE' || period.period.periodType !== 'QUARTER' || !period.period.quarterIndex) {
      return refuse('SCOPE_MISMATCH', 'FIELD_SCOPE_MISMATCH', 'Banking V3 requires a selected standalone quarter, never a consolidated or annual substitute.');
    }
    const rows = (this.content.bankingV3Evidence ?? []).filter(row => row.issuerId === this.context.issuerId && row.periodEnd === period.period.periodEnd);
    if (rows.length !== 1) return refuse('MISSING', 'FIELD_OBSERVATION_MISSING', 'Exactly one issuer-bound Banking V3 evidence record is required.');
    const row = rows[0]!;
    const quarter = `Q${period.period.quarterIndex}FY${String(period.period.fiscalYear).slice(-2)}`;
    if (!row.input || row.filingRef !== period.filingRef || !row.filingRef || row.input.quarter !== quarter || !Array.isArray(row.input.sourceCaptures) || row.input.sourceCaptures.length === 0) {
      return refuse('INVALID', 'FIELD_PERIOD_MISMATCH', 'The Banking V3 quarter, filing or capture does not bind to the selected issuer period.');
    }
    const publication = period.filedAt.slice(0, 10);
    const asOf = this.context.asOf.slice(0, 10);
    if (!Number.isFinite(Date.parse(period.filedAt)) || publication < period.period.periodEnd || publication > asOf) {
      return refuse('INVALID', 'FIELD_OBSERVED_IN_FUTURE', 'The selected filing must be published after the quarter and by the evaluation date.');
    }
    // An unbound or future valuation date is masked, not a fabricated price or neutral score.
    const vp = row.input.valuationProvenance;
    // The scalar qualification envelope carries no holding identifier. A price
    // is attributable only when the issuer has one unambiguous eligible equity;
    // otherwise valuation is masked rather than borrowing another share class.
    const issuerSecurities = this.content.securities.filter(security => security.issuerId === this.context.issuerId);
    const onlySecurity = issuerSecurities.length === 1 ? issuerSecurities[0] : undefined;
    const securityIds = new Set(onlySecurity?.instrumentType === 'EQUITY' && onlySecurity.status === 'ASSESSABLE' ? [onlySecurity.securityId] : []);
    const matchingCloses = this.content.prices.filter(price => securityIds.has(price.securityId) && price.kind === 'CLOSE' && price.currency === 'INR' && price.adjustment === null &&
      price.value === row.input.values?.marketClose && typeof price.sourceRef === 'string' && !!price.sourceRef.trim() &&
      typeof vp?.closeDate === 'string' && price.asOf.slice(0, 10) === vp.closeDate);
    const values = {...row.input.values};
    const maskReasons = {...row.input.maskReasons};
    for (const field of ['bookValuePerShare', 'marketClose'] as const) {
      const value = values[field];
      if (typeof value !== 'number' || !Number.isFinite(value) || value <= 0) {
        values[field] = null;
        maskReasons[field] = maskReasons[field] || 'MISSING_OR_NON_POSITIVE';
      }
    }
    const safeInput = {...row.input, values, maskReasons, valuationProvenance: {
      bvpsBasis: vp?.bvpsBasis ?? null,
      financialPublicationDate: vp?.financialPublicationDate === publication ? publication : null,
      closeDate: typeof vp?.closeDate === 'string' && vp.closeDate <= asOf && matchingCloses.length === 1 ? vp.closeDate : null,
    }};
    try {
      // Qualification validates the envelope and provenance without importing or
      // executing a sector engine. The V3 host applies the complete scorer gates.
      const fields = ['roa','roe','nim','casa','gnpa','nnpa','cet1','car','growth','efficiency','bookValuePerShare','marketClose'];
      if (!safeInput.values || !safeInput.maskReasons || Object.keys(safeInput.values).length !== fields.length || fields.some(f => !(f in safeInput.values))) throw new Error('Twelve explicit values are required');
      for (const field of fields) {
        const val = safeInput.values[field as keyof typeof safeInput.values];
        if (val !== null && (typeof val !== 'number' || !Number.isFinite(val))) throw new Error(`Invalid value: ${field}`);
        if (val === null && !['bookValuePerShare','marketClose'].includes(field) && !safeInput.maskReasons[field as keyof typeof safeInput.maskReasons]?.trim()) throw new Error(`Missing mask reason: ${field}`);
      }
      if (safeInput.sourceCaptures.some(c => !c || typeof c.sourceRef !== 'string' || !c.sourceRef.trim())) throw new Error('Source captures require references');
      const value = canonicalJson(safeInput);
      return {outcome:'RESOLVED', value, unit:'JSON', codes:[], note:'Owner-declared evidence; no independent validation or formal certification.', evidence:{
        ...EMPTY_EVIDENCE, periodEnd:period.period.periodEnd, periodStart:period.period.periodStart,
        statementScope:'STANDALONE', basis:period.basis, presence:'PRESENT', source:{kind:'BANKING_V3_EVIDENCE',ref:row.filingRef},
        filingRef:row.filingRef, filedAt:period.filedAt, sourceClass:'OWNER_DECLARED', sourceValue:value,
      }};
    } catch (error) {
      return refuse('INVALID', 'FIELD_OUT_OF_RANGE', `Banking V3 evidence refused: ${error instanceof Error ? error.message : String(error)}`);
    }
  }

  /**
   * Closed-rule subsector applicability: returns `NOT_APPLICABLE` only when the issuer's governed normalized
   * `subSegment` proves explicit inapplicability; missing, ambiguous, or unlisted values fail closed.
   */
  private resolveSubsectorApplicability(mapping: FieldMapping, rule: SubsectorApplicabilityRule): Resolution | null {
    const issuer = this.content.issuers.find((candidate) => candidate.issuerId === this.context.issuerId);
    const raw = issuer?.subSegment ?? null;
    const normalised = normaliseClassification(raw);
    if (normalised === null) {
      return refuse(
        'SELECTOR_UNRESOLVED',
        'FIELD_SELECTOR_UNRESOLVED',
        `The issuer record carries no subSegment classification, so subsector applicability for '${mapping.field}' cannot be determined (fail-closed).`,
        { ...EMPTY_EVIDENCE, sourceValue: raw },
      );
    }
    if (rule.notApplicableSubsectors.includes(normalised)) {
      // NA-by-disclosed-absence (PA-W11-D3 ruling B1, `naOnlyWhenAbsent`): probe the field's own
      // source before ruling. A disclosed value must still resolve (populate-where-disclosed), and
      // any non-absence refusal (stale, invalid, mis-perioded …) must keep its own single code
      // from the normal dispatch — only a genuine `FIELD_METRIC_ABSENT` earns NOT_APPLICABLE here.
      const probedMetric =
        mapping.source.kind === 'OPERATING_METRIC'
          ? mapping.source.metricId
          : mapping.source.kind === 'DERIVATION'
            ? DERIVATIONS[mapping.source.derivationId].requiresMetrics?.[0]
            : undefined;
      if (rule.naOnlyWhenAbsent === true && probedMetric !== undefined) {
        const probe = this.resolveOperatingMetricForPeriod(probedMetric, (this.annualTarget ?? this.target) as FinancialPeriodView, {
          requiredScope: this.context.policy.requiredStatementScope,
          freshnessWindowDays: null,
        });
        const absent = !probe.ok && probe.resolution.codes.includes('FIELD_METRIC_ABSENT');
        if (!absent) return null;
      }
      return {
        outcome: 'NOT_APPLICABLE',
        value: null,
        unit: null,
        codes: ['FIELD_SUBSECTOR_NOT_APPLICABLE'],
        evidence: { ...EMPTY_EVIDENCE, sourceValue: raw, source: { kind: 'DATASET', ref: 'roster.subSegment' } },
        note: `Field '${mapping.field}' is NOT_APPLICABLE for governed subSegment '${raw}' (normalised '${normalised}'): ${rule.rationale}`,
      };
    }
    if (!rule.applicableSubsectors.includes(normalised)) {
      return refuse(
        'SELECTOR_UNRESOLVED',
        'FIELD_SELECTOR_UNRESOLVED',
        `The issuer subSegment '${raw}' (normalised '${normalised}') is neither an explicitly applicable subsector [${rule.applicableSubsectors.join(', ')}] nor an explicitly non-applicable subsector [${rule.notApplicableSubsectors.join(', ')}] for '${mapping.field}'.`,
        { ...EMPTY_EVIDENCE, sourceValue: raw },
      );
    }
    return null;
  }

  /** The view a field resolves against: derivations are annual-anchored under mixed-period qualification. */
  private viewFor(mapping: FieldMapping): FinancialPeriodView | null {
    return mapping.source.kind === 'DERIVATION' && ANNUAL_ANCHORED_DERIVATIONS.has(mapping.source.derivationId)
      ? (this.annualTarget ?? this.target)
      : this.target;
  }

  /**
   * Freshness age from the filing anchor: a usable ISO `filedAt` at or before the assessment
   * clock, else the period end. A blank, invalid or future `filedAt` never reads as zero age —
   * it falls back to the period end, preserving the pre-2027 behaviour for rows whose filing
   * date was never captured.
   */
  private freshnessAgeDays(view: FinancialPeriodView): number | null {
    const filedAt = view.filedAt;
    if (typeof filedAt === 'string' && /^\d{4}-\d{2}-\d{2}/.test(filedAt)) {
      const age = daysBetween(filedAt.slice(0, 10), this.context.asOf);
      if (age !== null && age >= 0) return age;
    }
    return daysBetween(view.periodEnd, this.context.asOf);
  }

  /** Annual supersession applies only to the annual target view itself, never to priors or history rows. */
  private annualSupersessionApplies(view: FinancialPeriodView | null): boolean {
    return view !== null && view === this.annualTarget && view.periodType === 'ANNUAL';
  }

  private freshnessLimitDays(view: FinancialPeriodView, windowDays: number): number {
    return this.annualSupersessionApplies(view) ? this.context.policy.annualFreshnessCapDays : windowDays;
  }

  /**
   * Freshness is evaluated before resolution so a stale period refuses once, with one code.
   * The governing view is the field's own view (derivations: the annual target); age is measured
   * from the filing anchor (period-end fallback), and the annual target uses supersession: fresh
   * while it remains the latest filed annual, bounded by the policy cap.
   */
  private stalenessRefusal(mapping: FieldMapping): Resolution | null {
    const view = this.viewFor(mapping);
    if (view === null) return null;
    const periodAge = daysBetween(view.periodEnd, this.context.asOf);
    if (periodAge === null) {
      return refuse('INVALID', 'FIELD_PERIOD_MISMATCH', `The period end '${view.periodEnd}' is not a usable ISO date, so freshness cannot be established.`);
    }
    if (periodAge < 0) {
      return refuse('INVALID', 'FIELD_OBSERVED_IN_FUTURE', `The period end ${view.periodEnd} is after the evaluation clock ${this.context.asOf}.`);
    }
    const supersession = this.annualSupersessionApplies(view);
    const age = this.freshnessAgeDays(view) ?? periodAge;
    const limit = supersession
      ? this.context.policy.annualFreshnessCapDays
      : mapping.freshnessKind === 'BALANCE_SHEET' ? this.context.policy.balanceSheetFreshnessDays : this.context.policy.pnlFreshnessDays;
    if (age > limit) {
      return refuse(
        'STALE',
        'FIELD_STALE',
        supersession
          ? `The latest annual period (end ${view.periodEnd}, filed ${view.filedAt || 'date not captured'}) is ${age} days before ${this.context.asOf} on the filing anchor; the annual supersession cap is ${limit} days and no newer annual has been filed (${mapping.freshness}).`
          : `The latest period end ${view.periodEnd} is ${age} days before ${this.context.asOf}; the ${mapping.freshnessKind === 'BALANCE_SHEET' ? 'balance-sheet' : 'P&L'} window is ${limit} days (${mapping.freshness}).`,
        {
          ...EMPTY_EVIDENCE,
          periodEnd: view.periodEnd,
          periodStart: view.periodStart,
          statementScope: view.statementScope,
          basis: view.basis,
          presence: 'MISSING',
          reason: 'PERIOD_NOT_COVERED',
          filingRef: view.filingRef,
          filedAt: view.filedAt,
        },
      );
    }
    if (view.basis === 'RESTATED' && !this.context.policy.allowRestatedPeriods) {
      return refuse('INVALID', 'FIELD_RESTATEMENT_NOT_PERMITTED', 'The period is a restatement and the qualification policy refuses restated periods.');
    }
    return null;
  }

  private resolveOperatingMetricForPeriod(
    metricId: MetricId,
    periodView: FinancialPeriodView,
    options: {
      readonly requiredScope: 'CONSOLIDATED' | 'STANDALONE';
      readonly freshnessWindowDays: number | null;
      readonly treatNoPeriodMatchAsMissingDerivationInput?: boolean;
      readonly candidatePool?: readonly OperatingMetricRecord[];
    },
  ): { readonly ok: true; readonly record: OperatingMetricRecord; readonly value: number; readonly evidence: FieldEvidence } | { readonly ok: false; readonly resolution: Resolution } {
    const meta = OPERATING_METRICS[metricId];
    const datasetSchema = assertSupportedDatasetSchema(this.content.datasetSchema);
    const allRecords = this.content.operatingMetrics.filter(
      (record) => record.issuerId === this.context.issuerId && record.metricId === metricId,
    );
    if (!metricsPermittedBy(datasetSchema).includes(metricId) && allRecords.length > 0) {
      const introducedSchema = METRICS_INTRODUCED_BY_V5.includes(metricId) ? 'V5' : 'V4';
      return {
        ok: false,
        resolution: refuse(
          'UNSUPPORTED',
          'FIELD_SOURCE_UNSUPPORTED',
          `${metricId} was introduced in dataset schema ${introducedSchema} but this dataset declares ${datasetSchema}; refusing ${introducedSchema} operating metric under an older schema.`,
        ),
      };
    }
    const records = options.candidatePool ?? allRecords;

    if (allRecords.length === 0) {
      return {
        ok: false,
        resolution: refuse(
          'MISSING',
          'FIELD_METRIC_ABSENT',
          `No ${metricId} record exists for this issuer; the canonical metric is not populated, and absence is not zero.`,
        ),
      };
    }

    const atPeriod = records.filter((record) => record.periodEnd === periodView.periodEnd);
    if (atPeriod.length === 0) {
      if (options.treatNoPeriodMatchAsMissingDerivationInput && records.length === 0) {
        return {
          ok: false,
          resolution: refuse(
            'DERIVATION_BLOCKED',
            'FIELD_DERIVATION_INPUT_MISSING',
            `No ${metricId} record exists for ${periodView.periodEnd}; two consecutive annual periods are required.`,
          ),
        };
      }
      const observed = [...new Set(records.map((record) => record.periodEnd))].sort();
      return {
        ok: false,
        resolution: refuse(
          'PERIOD_MISMATCH',
          'FIELD_PERIOD_MISMATCH',
          `${metricId} exists only for period(s) ${observed.join(', ')}; the qualified period is ${periodView.periodEnd}. A metric from another period is not substituted.`,
        ),
      };
    }

    const atScope = atPeriod.filter((record) => record.statementScope === options.requiredScope);
    if (atScope.length === 0) {
      return {
        ok: false,
        resolution: refuse(
          'SCOPE_MISMATCH',
          'FIELD_SCOPE_MISMATCH',
          `${metricId} exists for ${periodView.periodEnd} only at another statement scope; ${options.requiredScope} is required and a standalone figure is not substituted.`,
        ),
      };
    }

    const distinct = [...new Set(atScope.map((record) => `${String(record.observation.value)}|${record.validation}|${record.sourceClass}|${record.unit}`))];
    if (distinct.length > 1) {
      return {
        ok: false,
        resolution: refuse(
          'INVALID',
          'FIELD_METRIC_AMBIGUOUS',
          `${metricId} has ${atScope.length} conflicting records at ${periodView.periodEnd}: ${distinct.join(' vs ')}. Qualification refuses to choose between them.`,
        ),
      };
    }

    const record = atScope[0]!;
    const observation = record.observation;
    const observedEvidence = evidenceOf(periodView, observation, [snapshotObservation(metricId, observation)], record.sourceClass);
    const metricEvidence = Object.freeze({
      ...observedEvidence,
      source: Object.freeze({ kind: 'OPERATING_METRIC', ref: record.sourceRef }),
    });

    if (record.validation !== 'VALID') {
      return {
        ok: false,
        resolution: refuse(
          record.validation === 'CONFLICT' ? 'CONFLICT' : 'INVALID',
          record.validation === 'CONFLICT' ? 'FIELD_METRIC_CONFLICT' : 'FIELD_METRIC_UNVALIDATED',
          `${metricId} is present but its validation state is ${record.validation}; an unvalidated or contested metric cannot satisfy a required input.`,
          metricEvidence,
        ),
      };
    }

    const presenceRefusal = observationRefusal(observation, this.context.policy);
    if (presenceRefusal !== null) {
      return {
        ok: false,
        resolution: refuse(
          presenceRefusal === 'FIELD_NIL_NOT_ZERO' ? 'NIL_NOT_ZERO' : 'INVALID',
          presenceRefusal,
          presenceRefusal === 'FIELD_NIL_NOT_ZERO'
            ? `${metricId} is a positive declaration of nil; a nil is not a number and is never read as zero.`
            : `${metricId} is imputed (or carries an imputed basis); the qualification policy refuses imputed observations.`,
          metricEvidence,
        ),
      };
    }

    if (observation.presence === 'PRESENT' && !isFiniteNumber(observation.value)) {
      return {
        ok: false,
        resolution: refuse('INVALID', 'FIELD_NON_FINITE', `${metricId} is not a finite number.`, metricEvidence),
      };
    }

    if (!isPresent(observation) || !isFiniteNumber(observation.value)) {
      return {
        ok: false,
        resolution: refuse(
          'MISSING',
          'FIELD_OBSERVATION_MISSING',
          `${metricId} is not a present finite number (presence=${observation.presence}${observation.reason === undefined ? '' : `, reason=${observation.reason}`}).`,
          metricEvidence,
        ),
      };
    }

    const floor = this.context.policy.minimumOperatingMetricSourceClass ?? meta.minimumSourceClass;
    if (!satisfiesMinimumSourceClass(record.sourceClass, floor)) {
      return {
        ok: false,
        resolution: refuse(
          'INVALID',
          'FIELD_SOURCE_CLASS_TOO_WEAK',
          `${metricId} is sourced as ${record.sourceClass}; the floor for this input is ${floor}.`,
          metricEvidence,
        ),
      };
    }

    const issues = validateMetricValue(metricId, observation.value, record.unit);
    if (issues.length > 0) {
      return {
        ok: false,
        resolution: refuse(
          'INVALID',
          mapMetricIssue(issues[0]!),
          `${metricId} failed canonical validation: ${issues.map((issue) => issue.detail).join('; ')}`,
          metricEvidence,
        ),
      };
    }

    if (/^\d{4}-\d{2}-\d{2}/.test(record.observedAt)) {
      const observedAge = daysBetween(record.observedAt, this.context.asOf);
      if (observedAge !== null && observedAge < 0) {
        return {
          ok: false,
          resolution: refuse('INVALID', 'FIELD_OBSERVED_IN_FUTURE', `${metricId} was observed at ${record.observedAt}, after the evaluation clock ${this.context.asOf}.`, metricEvidence),
        };
      }
    }

    if (options.freshnessWindowDays !== null) {
      const periodAge = daysBetween(record.periodEnd, this.context.asOf);
      if (periodAge === null) {
        return {
          ok: false,
          resolution: refuse('INVALID', 'FIELD_PERIOD_MISMATCH', `The period end '${record.periodEnd}' for ${metricId} is not a usable ISO date.`, metricEvidence),
        };
      }
      if (periodAge < 0) {
        return {
          ok: false,
          resolution: refuse('INVALID', 'FIELD_OBSERVED_IN_FUTURE', `${metricId} period end ${record.periodEnd} is after the evaluation clock ${this.context.asOf}.`, metricEvidence),
        };
      }
      if (periodAge > options.freshnessWindowDays) {
        return {
          ok: false,
          resolution: refuse(
            'STALE',
            'FIELD_STALE',
            `${metricId} period end ${record.periodEnd} is ${periodAge} days before ${this.context.asOf}; the required freshness window is ${options.freshnessWindowDays} days.`,
            metricEvidence,
          ),
        };
      }
    }

    return { ok: true, record, value: observation.value, evidence: metricEvidence };
  }

  private resolveMetric(mapping: FieldMapping, metricId: MetricId, view?: FinancialPeriodView): Resolution {
    const target = (view ?? this.target) as FinancialPeriodView;
    const outcome = this.resolveOperatingMetricForPeriod(metricId, target, {
      requiredScope: this.context.policy.requiredStatementScope,
      freshnessWindowDays: null,
    });
    if (!outcome.ok) {
      // Governance waiver (see `waivers.ts`): an *absent* canonical metric may proceed as WAIVED_BOUNDED
      // only when a registry entry matches the full scope tuple (engine + version + field + issuer +
      // period end, unexpired at the assessment date). Any other refusal — including a metric that exists
      // for a different period — is never waived: the waiver covers non-disclosure, not mis-perioded
      // evidence. No value is synthesised; the absence stays on the record.
      if (outcome.resolution.outcome === 'MISSING' && outcome.resolution.codes.includes('FIELD_METRIC_ABSENT')) {
        const binding = matchGovernanceWaiver({
          engineId: mapping.engineId,
          engineVersion: mapping.engineVersion,
          field: mapping.field,
          issuerId: this.context.issuerId,
          periodEnd: target.periodEnd,
          asOf: this.context.asOf,
        });
        if (binding !== null) {
          return {
            outcome: 'WAIVED',
            value: null,
            unit: null,
            codes: ['FIELD_WAIVED_BY_GOVERNANCE'],
            evidence: null,
            note:
              `No ${metricId} record exists for this issuer; the field is WAIVED_BOUNDED under governance waiver ${binding.waiverId} ` +
              `(${binding.rulingRef}, expires ${binding.expiresOn}): no value was fabricated and no proxy was used (proxyUsed: false); ` +
              'the consuming scorer renormalises strictly inside the affected pillar. The underlying absence remains on the record.',
            waiver: binding,
          };
        }
      }
      return outcome.resolution;
    }
    const { record, value, evidence } = outcome;
    const issuer = this.content.issuers.find((candidate) => candidate.issuerId === this.context.issuerId);

    if (metricId === 'EM_PRODUCTION_GROWTH_PCT') {
      const closedSegments = ['integrated', 'upstream', 'midstream', 'downstream', 'renewables', 'utility'];
      const normSub = normaliseClassification(issuer?.subSegment ?? null);
      if (normSub === null || !closedSegments.includes(normSub)) {
        return refuse(
          'SELECTOR_UNRESOLVED',
          'FIELD_SELECTOR_UNRESOLVED',
          `EM_PRODUCTION_GROWTH_PCT requires an explicit closed Energy subSegment [${closedSegments.join(', ')}] so unlike energy streams are never equated (PA 018); found '${String(issuer?.subSegment ?? null)}'.`,
          evidence,
        );
      }
    }

    if (metricId === 'MM_COMMODITY_PRICE_INDEX') {
      if (/\b(cru|platts|fastmarkets|wood\s*mackenzie|woodmac)\b/i.test(record.sourceRef)) {
        return refuse(
          'INVALID',
          'FIELD_SOURCE_CLASS_TOO_WEAK',
          `MM_COMMODITY_PRICE_INDEX sourceRef '${record.sourceRef}' cites an unauthorized commercial feed (CRU/Platts/Fastmarkets/Wood Mackenzie restricted under CR-3).`,
          evidence,
        );
      }
      const normSub = normaliseClassification(issuer?.subSegment ?? null);
      if (normSub === null || !['steel', 'cement', 'aluminium', 'diversified'].includes(normSub)) {
        return refuse(
          'SELECTOR_UNRESOLVED',
          'FIELD_SELECTOR_UNRESOLVED',
          `MM_COMMODITY_PRICE_INDEX requires a closed Materials commodity subSegment (steel | cement | aluminium | diversified); found '${String(issuer?.subSegment ?? null)}'.`,
          evidence,
        );
      }
      if (normSub === 'diversified') {
        const datasetSchema = assertSupportedDatasetSchema(this.content.datasetSchema);
        if (datasetSchema !== V5_DATASET_SCHEMA && datasetSchema !== V6_DATASET_SCHEMA) {
          return refuse(
            'UNSUPPORTED',
            'FIELD_SOURCE_UNSUPPORTED',
            `diversified MM_COMMODITY_PRICE_INDEX requires dataset schema V5 for IssuerRecord.commodityBasketWeights (declared ${datasetSchema}).`,
            evidence,
          );
        }
        const basket = issuer?.commodityBasketWeights;
        if (basket === undefined || basket === null || typeof basket !== 'object' || Array.isArray(basket)) {
          return refuse(
            'SELECTOR_UNRESOLVED',
            'FIELD_SELECTOR_UNRESOLVED',
            'diversified Materials issuer requires IssuerRecord.commodityBasketWeights with >= 2 positive commodity weights summing to 100±0.5% (PA 058).',
            evidence,
          );
        }
        const entries = Object.entries(basket);
        if (entries.length < 2) {
          return refuse(
            'SELECTOR_UNRESOLVED',
            'FIELD_SELECTOR_UNRESOLVED',
            `diversified Materials commodityBasketWeights must list at least 2 commodities; found ${entries.length}.`,
            evidence,
          );
        }
        let sum = 0;
        for (const [commodity, weight] of entries) {
          if (commodity.trim() === '' || !isFiniteNumber(weight) || weight <= 0) {
            return refuse(
              'INVALID',
              'FIELD_OUT_OF_RANGE',
              `diversified commodityBasketWeights entry '${commodity}' has invalid weight ${String(weight)}; weights must be positive finite percentages.`,
              evidence,
            );
          }
          sum += weight;
        }
        if (Math.abs(sum - 100) > 0.5) {
          return refuse(
            'INVALID',
            'FIELD_CROSS_FIELD_VIOLATION',
            `diversified commodityBasketWeights sum to ${sum}%, outside 100±0.5% (PA 058).`,
            evidence,
          );
        }
      }
    }

    return {
      outcome: 'RESOLVED',
      value,
      unit: record.unit,
      codes: [],
      evidence,
      note: `Canonical ${metricId} (${record.unit}) from ${record.sourceClass}, validation=${record.validation}, statement scope ${record.statementScope}.`,
    };
  }

  /**
   * D2 / PA 059: the issuer's governed subSegment picks its own commodity's metric. Annual consolidated
   * only — a part-year or entity-only volume is never read against annual group bands.
   */
  private resolveSubsectorMetric(mapping: FieldMapping, metricBySubsector: Readonly<Record<string, MetricId>>): Resolution {
    const issuer = this.content.issuers.find((candidate) => candidate.issuerId === this.context.issuerId);
    const raw = issuer?.subSegment ?? null;
    const normalised = normaliseClassification(raw);
    if (normalised === null || !Object.prototype.hasOwnProperty.call(metricBySubsector, normalised)) {
      return refuse(
        'SELECTOR_UNRESOLVED',
        'FIELD_SELECTOR_UNRESOLVED',
        `No metric is declared for subSegment '${String(raw)}'; '${mapping.field}' resolves only for [${Object.keys(metricBySubsector).join(', ')}].`,
        { ...EMPTY_EVIDENCE, sourceValue: raw },
      );
    }
    const metricId = metricBySubsector[normalised]!;
    // Annual-anchored (Variant B ruling): the subsector volume reads against the latest filed
    // annual, not a fresher headline quarter — the annual-only guard below then tests that view.
    const target = (this.annualTarget ?? this.target) as FinancialPeriodView;
    if (target.periodType !== 'ANNUAL') {
      return refuse(
        'PERIOD_MISMATCH',
        'FIELD_PERIOD_MISMATCH',
        `${metricId} is an annual figure; the qualified period is ${target.periodType} ending ${target.periodEnd}.`,
      );
    }
    if (target.statementScope !== 'CONSOLIDATED') {
      return refuse(
        'SCOPE_MISMATCH',
        'FIELD_SCOPE_MISMATCH',
        `${metricId} is accepted on a consolidated basis only; this qualification is ${target.statementScope}.`,
      );
    }
    return this.resolveMetric(mapping, metricId, target);
  }

  private resolveSelector(mapping: FieldMapping): Resolution {
    const vocabulary = mapping.source.kind === 'ISSUER_SUBSECTOR' ? mapping.source.vocabulary : [];
    const issuer = this.content.issuers.find((candidate) => candidate.issuerId === this.context.issuerId);
    const raw = issuer?.subSegment ?? null;
    const normalised = normaliseClassification(raw);
    if (normalised === null || !vocabulary.includes(normalised)) {
      return {
        outcome: 'SELECTOR_UNRESOLVED',
        value: null,
        unit: null,
        codes: ['FIELD_SELECTOR_UNRESOLVED'],
        evidence: { ...EMPTY_EVIDENCE, sourceValue: raw },
        note:
          raw === null
            ? 'The issuer record carries no subSegment classification, so the engine’s segment selector cannot be resolved (the frozen engine would fall back to a default or throw).'
            : `The issuer’s subSegment '${raw}' is not a member of the engine’s closed vocabulary [${vocabulary.join(', ')}]; no fuzzy or partial match is attempted.`,
      };
    }
    return {
      outcome: 'RESOLVED',
      value: normalised,
      unit: 'ENUM',
      codes: [],
      evidence: { ...EMPTY_EVIDENCE, sourceValue: raw, source: { kind: 'DATASET', ref: 'roster.subSegment' } },
      note: `Issuer classification '${raw}' normalised to '${normalised}', an exact member of the engine vocabulary.`,
    };
  }

  private resolveClinicalQuality(mapping: FieldMapping): Resolution {
    const datasetSchema = assertSupportedDatasetSchema(this.content.datasetSchema);
    const issuer = this.content.issuers.find((candidate) => candidate.issuerId === this.context.issuerId);
    const cq = issuer?.clinicalQuality;
    if (cq !== undefined && datasetSchema !== V5_DATASET_SCHEMA && datasetSchema !== V6_DATASET_SCHEMA) {
      return refuse(
        'UNSUPPORTED',
        'FIELD_SOURCE_UNSUPPORTED',
        `IssuerRecord.clinicalQuality was introduced in dataset schema V5 but this dataset declares ${datasetSchema}; refusing V5 attribute under an older schema.`,
      );
    }
    if (cq === undefined || cq === null) {
      return refuse(
        'SELECTOR_UNRESOLVED',
        'FIELD_SELECTOR_UNRESOLVED',
        `The issuer record carries no governed clinicalQuality standing; Healthcare refuses rather than letting an absent '${mapping.field}' fabricate a 90 clinical-quality score (PA 010).`,
        { ...EMPTY_EVIDENCE, sourceValue: null },
      );
    }
    if (typeof cq !== 'object' || Array.isArray(cq)) {
      return refuse('INVALID', 'FIELD_OBSERVATION_MISSING', 'IssuerRecord.clinicalQuality must be a governed evidence object.');
    }
    if (typeof cq.sourceRef !== 'string' || cq.sourceRef.trim() === '') {
      return refuse(
        'INVALID',
        'FIELD_SOURCE_CLASS_TOO_WEAK',
        'IssuerRecord.clinicalQuality requires a non-empty regulatory/filing sourceRef (PA 010).',
      );
    }
    if (typeof cq.asOf !== 'string' || !/^\d{4}-\d{2}-\d{2}/.test(cq.asOf)) {
      return refuse('INVALID', 'FIELD_PERIOD_MISMATCH', `clinicalQuality.asOf '${String(cq.asOf)}' is not a usable ISO date.`);
    }
    const age = daysBetween(cq.asOf, this.context.asOf);
    if (age === null) {
      return refuse('INVALID', 'FIELD_PERIOD_MISMATCH', `clinicalQuality.asOf '${cq.asOf}' is not a valid calendar date.`);
    }
    if (age < 0) {
      return refuse('INVALID', 'FIELD_OBSERVED_IN_FUTURE', `clinicalQuality.asOf ${cq.asOf} is after the evaluation clock ${this.context.asOf}.`);
    }
    if (age > this.context.policy.balanceSheetFreshnessDays) {
      return refuse(
        'STALE',
        'FIELD_STALE',
        `clinicalQuality.asOf ${cq.asOf} is ${age} days before ${this.context.asOf}; the freshness limit is ${this.context.policy.balanceSheetFreshnessDays} days.`,
      );
    }
    if (cq.status !== 'PASS' && cq.status !== 'FAIL') {
      return refuse(
        'SELECTOR_UNRESOLVED',
        'FIELD_SELECTOR_UNRESOLVED',
        `clinicalQuality.status '${String(cq.status)}' is not in closed [PASS, FAIL] vocabulary.`,
      );
    }
    if (cq.form483Count !== undefined && (!Number.isInteger(cq.form483Count) || cq.form483Count < 0)) {
      return refuse('INVALID', 'FIELD_NON_FINITE', `clinicalQuality.form483Count '${String(cq.form483Count)}' must be a non-negative integer.`);
    }
    const passReasonCodes = ['CDSCO_WHO_GMP_CLEAN', 'USFDA_NAI', 'USFDA_VAI_NON_MATERIAL', 'FORM_483_NON_ESCALATED_ONLY'];
    const failReasonCodes = ['USFDA_OAI', 'USFDA_WARNING_LETTER', 'USFDA_IMPORT_ALERT', 'RECALL_OR_GMP_SUSPENSION'];
    if (cq.status === 'PASS' && !passReasonCodes.includes(cq.reasonCode)) {
      return refuse(
        'INVALID',
        'FIELD_CROSS_FIELD_VIOLATION',
        `clinicalQuality status=PASS cannot pair with reasonCode '${String(cq.reasonCode)}'; expected one of [${passReasonCodes.join(', ')}] (PA 010).`,
      );
    }
    if (cq.status === 'FAIL' && !failReasonCodes.includes(cq.reasonCode)) {
      return refuse(
        'INVALID',
        'FIELD_CROSS_FIELD_VIOLATION',
        `clinicalQuality status=FAIL cannot pair with reasonCode '${String(cq.reasonCode)}'; non-escalated Form 483s or unlisted codes cannot trigger FAIL (PA 010 requires one of [${failReasonCodes.join(', ')}]).`,
      );
    }
    return {
      outcome: 'RESOLVED',
      value: cq.status,
      unit: 'ENUM',
      codes: [],
      evidence: {
        ...EMPTY_EVIDENCE,
        periodEnd: cq.asOf,
        source: { kind: 'DATASET', ref: cq.sourceRef },
        sourceValue: cq.status,
      },
      note: `Governed clinicalQuality standing ${cq.status} (reasonCode=${cq.reasonCode}, asOf=${cq.asOf}, ref=${cq.sourceRef}).`,
    };
  }

  private resolveBusinessModel(mapping: FieldMapping): Resolution {
    const datasetSchema = assertSupportedDatasetSchema(this.content.datasetSchema);
    const vocabulary = mapping.source.kind === 'ISSUER_BUSINESS_MODEL' ? mapping.source.vocabulary : [];
    const issuer = this.content.issuers.find((candidate) => candidate.issuerId === this.context.issuerId);
    if ((issuer?.businessModel !== undefined || issuer?.hospitalityInventorySharePct !== undefined) && datasetSchema !== V5_DATASET_SCHEMA && datasetSchema !== V6_DATASET_SCHEMA) {
      return refuse(
        'UNSUPPORTED',
        'FIELD_SOURCE_UNSUPPORTED',
        `IssuerRecord.businessModel / hospitalityInventorySharePct was introduced in dataset schema V5 but this dataset declares ${datasetSchema}.`,
      );
    }

    const mix = issuer?.hospitalityInventorySharePct;
    let mixDerived: string | null = null;
    if (mix !== undefined && mix !== null) {
      if (typeof mix !== 'object' || Array.isArray(mix)) {
        return refuse('INVALID', 'FIELD_OBSERVATION_MISSING', 'hospitalityInventorySharePct must be an object mapping inventory buckets to percentages.');
      }
      const allowedBuckets = ['owned', 'leased', 'managed', 'franchised'];
      const cleaned: Record<string, number> = {};
      let sum = 0;
      for (const [k, v] of Object.entries(mix)) {
        const nk = normaliseClassification(k);
        if (nk === null || !allowedBuckets.includes(nk)) {
          return refuse(
            'SELECTOR_UNRESOLVED',
            'FIELD_SELECTOR_UNRESOLVED',
            `hospitalityInventorySharePct contains unknown bucket '${k}'; expected subset of [${allowedBuckets.join(', ')}].`,
          );
        }
        if (!isFiniteNumber(v) || v < 0 || v > 100) {
          return refuse('INVALID', 'FIELD_OUT_OF_RANGE', `hospitalityInventorySharePct['${k}']=${String(v)} must be in [0, 100].`);
        }
        cleaned[nk] = (cleaned[nk] ?? 0) + v;
        sum += v;
      }
      if (Math.abs(sum - 100) > 0.5) {
        return refuse('INVALID', 'FIELD_CROSS_FIELD_VIOLATION', `hospitalityInventorySharePct sums to ${sum}%, outside 100±0.5% (PA 011).`);
      }
      const dominant50 = allowedBuckets.filter((b) => (cleaned[b] ?? 0) >= 50);
      if (dominant50.length > 1) {
        return refuse(
          'SELECTOR_UNRESOLVED',
          'FIELD_SELECTOR_UNRESOLVED',
          `hospitalityInventorySharePct has an exact >=50% tie between [${dominant50.join(', ')}]; refusing ambiguous model (PA 011).`,
        );
      }
      if (dominant50.length === 1) {
        mixDerived = dominant50[0]!;
      } else if ((cleaned.managed ?? 0) + (cleaned.franchised ?? 0) >= 60) {
        mixDerived = 'asset-light';
      } else {
        return refuse(
          'SELECTOR_UNRESOLVED',
          'FIELD_SELECTOR_UNRESOLVED',
          'hospitalityInventorySharePct has no single bucket >= 50% and managed+franchised < 60%; cannot assign a unique model (PA 011).',
        );
      }
    }

    const raw = issuer?.businessModel ?? null;
    const norm = normaliseClassification(raw);
    if (raw !== null && (norm === null || !vocabulary.includes(norm))) {
      return refuse(
        'SELECTOR_UNRESOLVED',
        'FIELD_SELECTOR_UNRESOLVED',
        `Issuer businessModel '${raw}' is not in closed Hospitality vocabulary [${vocabulary.join(', ')}]; subSegment is never substituted.`,
        { ...EMPTY_EVIDENCE, sourceValue: raw },
      );
    }
    if (norm !== null && mixDerived !== null && norm !== mixDerived) {
      return refuse(
        'INVALID',
        'FIELD_CROSS_FIELD_VIOLATION',
        `Declared businessModel '${norm}' conflicts with hospitalityInventorySharePct derivation '${mixDerived}' (PA 011).`,
        { ...EMPTY_EVIDENCE, sourceValue: raw },
      );
    }
    const chosen = norm ?? mixDerived;
    if (chosen === null) {
      return refuse(
        'SELECTOR_UNRESOLVED',
        'FIELD_SELECTOR_UNRESOLVED',
        'The issuer carries neither businessModel nor hospitalityInventorySharePct; Hospitality never infers ownership model from subSegment (PA 011).',
        { ...EMPTY_EVIDENCE, sourceValue: raw },
      );
    }
    return {
      outcome: 'RESOLVED',
      value: chosen,
      unit: 'ENUM',
      codes: [],
      evidence: {
        ...EMPTY_EVIDENCE,
        sourceValue: raw ?? mixDerived,
        source: { kind: 'DATASET', ref: raw !== null ? 'roster.businessModel' : 'roster.hospitalityInventorySharePct' },
      },
      note:
        mixDerived !== null && raw !== null
          ? `Hospitality businessModel '${chosen}' verified against hospitalityInventorySharePct.`
          : `Hospitality businessModel resolved to '${chosen}' from ${raw !== null ? 'roster.businessModel' : 'roster.hospitalityInventorySharePct'}.`,
    };
  }

  private evaluateTechnologyArchetypeState(issuer: IssuerRecord | undefined): {
    readonly error: Resolution | null;
    readonly resolvedArchetype: string | null;
    readonly mixDominant: string | null;
    readonly mixDominantTie: boolean;
  } {
    const datasetSchema = assertSupportedDatasetSchema(this.content.datasetSchema);
    const atomicVocabulary = [
      'license',
      'subscription',
      'usage-based',
      'transaction-platform',
      'hardware',
      'foundry-manufacturing',
      'services-project',
      'managed-services',
    ];
    const allVocabulary = [...atomicVocabulary, 'hybrid'];

    if (
      (issuer?.archetype !== undefined || issuer?.hybridDominant !== undefined || issuer?.revenueMixPct !== undefined) &&
      datasetSchema !== V5_DATASET_SCHEMA && datasetSchema !== V6_DATASET_SCHEMA
    ) {
      return {
        error: refuse(
          'UNSUPPORTED',
          'FIELD_SOURCE_UNSUPPORTED',
          `Technology archetype attributes (archetype / hybridDominant / revenueMixPct) were introduced in dataset schema V5 but this dataset declares ${datasetSchema}.`,
        ),
        resolvedArchetype: null,
        mixDominant: null,
        mixDominantTie: false,
      };
    }

    const mix = issuer?.revenueMixPct;
    let mixArchetype: string | null = null;
    let mixDominant: string | null = null;
    let mixDominantTie = false;

    if (mix !== undefined && mix !== null) {
      if (typeof mix !== 'object' || Array.isArray(mix)) {
        return {
          error: refuse('INVALID', 'FIELD_OBSERVATION_MISSING', 'revenueMixPct must map atomic Technology archetypes to percentage shares.'),
          resolvedArchetype: null,
          mixDominant: null,
          mixDominantTie: false,
        };
      }
      const cleaned: Record<string, number> = {};
      let sum = 0;
      for (const [k, v] of Object.entries(mix)) {
        const nk = normaliseClassification(k);
        if (nk === null || !atomicVocabulary.includes(nk)) {
          return {
            error: refuse(
              'SELECTOR_UNRESOLVED',
              'FIELD_SELECTOR_UNRESOLVED',
              `revenueMixPct contains invalid or non-atomic archetype '${k}'; expected members of [${atomicVocabulary.join(', ')}].`,
            ),
            resolvedArchetype: null,
            mixDominant: null,
            mixDominantTie: false,
          };
        }
        if (!isFiniteNumber(v) || v < 0 || v > 100) {
          return {
            error: refuse('INVALID', 'FIELD_OUT_OF_RANGE', `revenueMixPct['${k}']=${String(v)} must be in [0, 100].`),
            resolvedArchetype: null,
            mixDominant: null,
            mixDominantTie: false,
          };
        }
        cleaned[nk] = (cleaned[nk] ?? 0) + v;
        sum += v;
      }
      if (Object.keys(cleaned).length === 0 || Math.abs(sum - 100) > 0.5) {
        return {
          error: refuse('INVALID', 'FIELD_CROSS_FIELD_VIOLATION', `revenueMixPct sums to ${sum}%, outside 100±0.5% (PA 043).`),
          resolvedArchetype: null,
          mixDominant: null,
          mixDominantTie: false,
        };
      }
      const over60 = Object.entries(cleaned).filter(([, share]) => share >= 60);
      if (over60.length === 1) {
        mixArchetype = over60[0]![0];
      } else {
        mixArchetype = 'hybrid';
        const sorted = Object.entries(cleaned).sort((a, b) => b[1] - a[1]);
        if (sorted.length >= 2 && sorted[0]![1] === sorted[1]![1]) {
          mixDominantTie = true;
        } else if (sorted.length >= 1) {
          mixDominant = sorted[0]![0];
        }
      }
    }

    const raw = issuer?.archetype ?? null;
    const norm = normaliseClassification(raw);
    if (raw !== null && (norm === null || !allVocabulary.includes(norm))) {
      return {
        error: refuse(
          'SELECTOR_UNRESOLVED',
          'FIELD_SELECTOR_UNRESOLVED',
          `Technology archetype '${raw}' is not in closed vocabulary [${allVocabulary.join(', ')}] (PA 043).`,
          { ...EMPTY_EVIDENCE, sourceValue: raw },
        ),
        resolvedArchetype: null,
        mixDominant,
        mixDominantTie,
      };
    }
    if (norm !== null && mixArchetype !== null && norm !== mixArchetype) {
      return {
        error: refuse(
          'INVALID',
          'FIELD_CROSS_FIELD_VIOLATION',
          `Declared Technology archetype '${norm}' conflicts with revenueMixPct threshold outcome '${mixArchetype}' (>=60% atomic vs hybrid, PA 043).`,
          { ...EMPTY_EVIDENCE, sourceValue: raw },
        ),
        resolvedArchetype: null,
        mixDominant,
        mixDominantTie,
      };
    }

    const resolvedArchetype = norm ?? mixArchetype;
    return { error: null, resolvedArchetype, mixDominant, mixDominantTie };
  }

  private evaluateIndustrialsArchetypeState(issuer: IssuerRecord | undefined): {
    readonly error: Resolution | null;
    readonly resolvedArchetype: string | null;
  } {
    const datasetSchema = assertSupportedDatasetSchema(this.content.datasetSchema);
    const singleVocabulary = ['oem', 'aftermarket', 'epc', 'distributor'];
    const allVocabulary = [...singleVocabulary, 'diversified'];

    if (
      (issuer?.archetype !== undefined || issuer?.revenueMixPct !== undefined) &&
      datasetSchema !== V5_DATASET_SCHEMA && datasetSchema !== V6_DATASET_SCHEMA
    ) {
      return {
        error: refuse(
          'UNSUPPORTED',
          'FIELD_SOURCE_UNSUPPORTED',
          `Industrials archetype attributes (archetype / revenueMixPct) were introduced in dataset schema V5 but this dataset declares ${datasetSchema}.`,
        ),
        resolvedArchetype: null,
      };
    }

    const mix = issuer?.revenueMixPct;
    let mixArchetype: string | null = null;
    if (mix !== undefined && mix !== null) {
      if (typeof mix !== 'object' || Array.isArray(mix)) {
        return {
          error: refuse('INVALID', 'FIELD_OBSERVATION_MISSING', 'revenueMixPct must map non-diversified Industrials archetypes to percentage shares.'),
          resolvedArchetype: null,
        };
      }
      const cleaned: Record<string, number> = {};
      let sum = 0;
      for (const [k, v] of Object.entries(mix)) {
        const nk = normaliseClassification(k);
        if (nk === null || !singleVocabulary.includes(nk)) {
          return {
            error: refuse(
              'SELECTOR_UNRESOLVED',
              'FIELD_SELECTOR_UNRESOLVED',
              `revenueMixPct contains invalid or non-atomic Industrials archetype '${k}'; expected members of [${singleVocabulary.join(', ')}] (PA 035).`,
            ),
            resolvedArchetype: null,
          };
        }
        if (!isFiniteNumber(v) || v < 0 || v > 100) {
          return {
            error: refuse('INVALID', 'FIELD_OUT_OF_RANGE', `revenueMixPct['${k}']=${String(v)} must be in [0, 100].`),
            resolvedArchetype: null,
          };
        }
        cleaned[nk] = (cleaned[nk] ?? 0) + v;
        sum += v;
      }
      if (Object.keys(cleaned).length === 0 || Math.abs(sum - 100) > 0.5) {
        return {
          error: refuse('INVALID', 'FIELD_CROSS_FIELD_VIOLATION', `revenueMixPct sums to ${sum}%, outside 100±0.5% (PA 035).`),
          resolvedArchetype: null,
        };
      }
      const over60 = Object.entries(cleaned).filter(([, share]) => share >= 60);
      mixArchetype = over60.length === 1 ? over60[0]![0] : 'diversified';
    }

    const raw = issuer?.archetype ?? null;
    const norm = normaliseClassification(raw);
    if (raw !== null && (norm === null || !allVocabulary.includes(norm))) {
      return {
        error: refuse(
          'SELECTOR_UNRESOLVED',
          'FIELD_SELECTOR_UNRESOLVED',
          `Industrials archetype '${raw}' is not in closed vocabulary [${allVocabulary.join(', ')}] (PA 035).`,
          { ...EMPTY_EVIDENCE, sourceValue: raw },
        ),
        resolvedArchetype: null,
      };
    }
    if (norm !== null && mixArchetype !== null && norm !== mixArchetype) {
      return {
        error: refuse(
          'INVALID',
          'FIELD_CROSS_FIELD_VIOLATION',
          `Declared Industrials archetype '${norm}' conflicts with revenueMixPct threshold outcome '${mixArchetype}' (>=60% dominant single archetype vs diversified, PA 035).`,
          { ...EMPTY_EVIDENCE, sourceValue: raw },
        ),
        resolvedArchetype: null,
      };
    }

    return { error: null, resolvedArchetype: norm ?? mixArchetype };
  }

  private resolveArchetype(mapping: FieldMapping): Resolution {
    const issuer = this.content.issuers.find((candidate) => candidate.issuerId === this.context.issuerId);
    if (mapping.engineId === 'sector.industrials') {
      const state = this.evaluateIndustrialsArchetypeState(issuer);
      if (state.error !== null) return state.error;
      if (state.resolvedArchetype === null) {
        return refuse(
          'SELECTOR_UNRESOLVED',
          'FIELD_SELECTOR_UNRESOLVED',
          'The issuer carries neither Industrials archetype nor revenueMixPct; failing closed rather than defaulting archetypeRisk (PA 035).',
          { ...EMPTY_EVIDENCE, sourceValue: null },
        );
      }
      const raw = issuer?.archetype ?? null;
      return {
        outcome: 'RESOLVED',
        value: state.resolvedArchetype,
        unit: 'ENUM',
        codes: [],
        evidence: {
          ...EMPTY_EVIDENCE,
          sourceValue: raw ?? state.resolvedArchetype,
          source: { kind: 'DATASET', ref: raw !== null ? 'roster.archetype' : 'roster.revenueMixPct' },
        },
        note: `Industrials archetype resolved to '${state.resolvedArchetype}' within closed industrials-calibration-1.0.0 vocabulary (PA 035).`,
      };
    }
    if (mapping.engineId === 'sector.technology') {
      const state = this.evaluateTechnologyArchetypeState(issuer);
      if (state.error !== null) return state.error;
      if (state.resolvedArchetype === null) {
        return refuse(
          'SELECTOR_UNRESOLVED',
          'FIELD_SELECTOR_UNRESOLVED',
          'The issuer carries neither Technology archetype nor revenueMixPct; failing closed rather than defaulting archetypeRisk (PA 043).',
          { ...EMPTY_EVIDENCE, sourceValue: null },
        );
      }
      const raw = issuer?.archetype ?? null;
      return {
        outcome: 'RESOLVED',
        value: state.resolvedArchetype,
        unit: 'ENUM',
        codes: [],
        evidence: {
          ...EMPTY_EVIDENCE,
          sourceValue: raw ?? state.resolvedArchetype,
          source: { kind: 'DATASET', ref: raw !== null ? 'roster.archetype' : 'roster.revenueMixPct' },
        },
        note: `Technology archetype resolved to '${state.resolvedArchetype}' within closed technology-calibration-1.0.0 vocabulary (PA 043).`,
      };
    }
    if (mapping.engineId === 'sector.materials') {
      const datasetSchema = assertSupportedDatasetSchema(this.content.datasetSchema);
      const vocabulary = ['integrated', 'producer', 'processor', 'hybrid'];
      const raw = issuer?.archetype ?? null;
      if (datasetSchema !== V5_DATASET_SCHEMA && datasetSchema !== V6_DATASET_SCHEMA) {
        return refuse(
          'UNSUPPORTED',
          'FIELD_SOURCE_UNSUPPORTED',
          `Materials archetype (IssuerRecord.archetype) was introduced in dataset schema V5 but this dataset declares ${datasetSchema}; the attribute is not representable, so the row refuses rather than defaulting the archetypeRisk multiplier.`,
          { ...EMPTY_EVIDENCE, sourceValue: raw },
        );
      }
      const norm = normaliseClassification(raw);
      if (norm === null) {
        return refuse(
          'SELECTOR_UNRESOLVED',
          'FIELD_SELECTOR_UNRESOLVED',
          'The issuer carries no Materials archetype on IssuerRecord.archetype; failing closed rather than defaulting archetypeRisk to integrated (PA-PH-A-20).',
          { ...EMPTY_EVIDENCE, sourceValue: null },
        );
      }
      if (!vocabulary.includes(norm)) {
        return refuse(
          'SELECTOR_UNRESOLVED',
          'FIELD_SELECTOR_UNRESOLVED',
          `Materials archetype '${raw}' is not in closed vocabulary [${vocabulary.join(', ')}] (PA-PH-A-20).`,
          { ...EMPTY_EVIDENCE, sourceValue: raw },
        );
      }
      return {
        outcome: 'RESOLVED',
        value: norm,
        unit: 'ENUM',
        codes: [],
        evidence: {
          ...EMPTY_EVIDENCE,
          sourceValue: raw,
          source: { kind: 'DATASET', ref: 'roster.archetype' },
        },
        note: `Materials archetype resolved to '${norm}' within the closed materials-metals-calibration-2.0.0 vocabulary (PA-PH-A-20). revenueMixPct is never substituted for materials, and the archetypeRisk multiplier is applied by the frozen scorer, not here.`,
      };
    }
    return refuse('UNSUPPORTED', 'FIELD_SOURCE_UNSUPPORTED', `ISSUER_ARCHETYPE is not registered for engine '${mapping.engineId}'.`);
  }

  private resolveHybridDominant(mapping: FieldMapping): Resolution {
    const vocabulary = mapping.source.kind === 'ISSUER_HYBRID_DOMINANT' ? mapping.source.vocabulary : [];
    const issuer = this.content.issuers.find((candidate) => candidate.issuerId === this.context.issuerId);
    const state = this.evaluateTechnologyArchetypeState(issuer);
    if (state.error !== null) {
      if (state.error.codes.includes('FIELD_SOURCE_UNSUPPORTED')) return state.error;
      // If archetype itself cannot be determined as hybrid due to a conflict, leave conditional branch defaulted or conflicted.
      if (issuer?.archetype !== 'hybrid') {
        return {
          outcome: 'OPTIONAL_ABSENT',
          value: null,
          unit: null,
          codes: ['FIELD_CONDITIONAL_INPUT_DEFAULTED'],
          evidence: null,
          note: 'Technology archetype did not resolve to hybrid; conditional hybridDominant is not required on this path.',
        };
      }
      return state.error;
    }

    if (state.resolvedArchetype !== 'hybrid') {
      if (issuer?.hybridDominant !== undefined && issuer?.hybridDominant !== null && state.resolvedArchetype !== null) {
        return refuse(
          'INVALID',
          'FIELD_CROSS_FIELD_VIOLATION',
          `hybridDominant ('${issuer.hybridDominant}') was supplied even though archetype is atomic '${state.resolvedArchetype}' (PA 043).`,
        );
      }
      return {
        outcome: 'OPTIONAL_ABSENT',
        value: null,
        unit: null,
        codes: ['FIELD_CONDITIONAL_INPUT_DEFAULTED'],
        evidence: null,
        note: `Technology archetype is ${state.resolvedArchetype === null ? 'unresolved/non-hybrid' : `'${state.resolvedArchetype}'`}; conditional hybridDominant is not invoked.`,
      };
    }

    const raw = issuer?.hybridDominant ?? null;
    const norm = normaliseClassification(raw);
    if (raw !== null && (norm === null || !vocabulary.includes(norm))) {
      return refuse(
        'SELECTOR_UNRESOLVED',
        'FIELD_SELECTOR_UNRESOLVED',
        `Technology hybridDominant '${raw}' must be an atomic archetype in [${vocabulary.join(', ')}] (never 'hybrid' or unlisted, PA 043).`,
        { ...EMPTY_EVIDENCE, sourceValue: raw },
      );
    }
    if (state.mixDominantTie && norm === null) {
      return refuse(
        'SELECTOR_UNRESOLVED',
        'FIELD_SELECTOR_UNRESOLVED',
        'revenueMixPct has an exact top-share tie and hybridDominant is absent; refusing silent risk 1.0 fallback (PA 043).',
      );
    }
    if (norm !== null && state.mixDominant !== null && norm !== state.mixDominant) {
      return refuse(
        'INVALID',
        'FIELD_CROSS_FIELD_VIOLATION',
        `Declared hybridDominant '${norm}' conflicts with top share '${state.mixDominant}' in revenueMixPct (PA 043).`,
        { ...EMPTY_EVIDENCE, sourceValue: raw },
      );
    }
    const chosen = norm ?? state.mixDominant;
    if (chosen === null) {
      return refuse(
        'SELECTOR_UNRESOLVED',
        'FIELD_SELECTOR_UNRESOLVED',
        'Technology archetype is hybrid, so an unambiguous atomic hybridDominant is required; silent fallback to risk 1.0 is refused (PA 043).',
        { ...EMPTY_EVIDENCE, sourceValue: raw },
      );
    }
    return {
      outcome: 'RESOLVED',
      value: chosen,
      unit: 'ENUM',
      codes: [],
      evidence: {
        ...EMPTY_EVIDENCE,
        sourceValue: raw ?? chosen,
        source: { kind: 'DATASET', ref: raw !== null ? 'roster.hybridDominant' : 'roster.revenueMixPct' },
      },
      note: `Technology hybridDominant resolved to '${chosen}' for hybrid archetype.`,
    };
  }

  private resolveDerivation(_mapping: FieldMapping, derivationId: DerivationId): Resolution {
    const memoised = this.memo.get(derivationId);
    if (memoised !== undefined) return memoised;
    const resolved = this.computeDerivation(derivationId);
    this.memo.set(derivationId, resolved);
    return resolved;
  }

  private computeDerivation(derivationId: DerivationId): Resolution {
    // Mixed-period ruling (Variant B, scoped): only ANNUAL_ANCHORED_DERIVATIONS resolve
    // against the annual target; period-generic derivations keep the headline target.
    const useAnnual = this.annualTarget !== null && ANNUAL_ANCHORED_DERIVATIONS.has(derivationId);
    const view = useAnnual ? this.annualTarget : this.target;
    const prior = useAnnual ? this.annualPrior : this.prior;
    if (view === null) {
      return refuse('MISSING', 'ENGINE_NO_CONSOLIDATED_PERIOD', 'No annual consolidated period exists, so no derivation can run.');
    }
    const definition = DERIVATIONS[derivationId];
    if (definition.policyGate === 'CLOSING_BALANCE_DENOMINATOR' && !this.context.policy.allowClosingBalanceRatioDerivations) {
      return refuse(
        'DERIVATION_NOT_PERMITTED',
        'FIELD_DERIVATION_NOT_PERMITTED',
        `${derivationId} is a closing-balance ratio and the qualification policy does not permit that declared deviation (${definition.deviation ?? 'averaging basis not established'}).`,
      );
    }

    const input = (item: LineItemId): NumericObservation => periodObservation(view, item);
    const components: NumericalObservationSnapshot[] = [];
    const snapshotOf = (item: LineItemId, observation: NumericObservation): void => {
      components.push(snapshotObservation(item, observation));
    };
    const blocked = (note: string): Resolution =>
      refuse('DERIVATION_BLOCKED', 'FIELD_DERIVATION_INPUT_MISSING', `${derivationId} cannot run: ${note}`, {
        ...EMPTY_EVIDENCE,
        periodEnd: view.periodEnd,
        periodStart: view.periodStart,
        statementScope: view.statementScope,
        basis: 'DERIVED',
        presence: 'NOT_COMPUTABLE',
        reason: 'DERIVATION_NOT_SUPPORTED',
        components,
      });

    const usable = (observation: NumericObservation, item: LineItemId): boolean => {
      if (observation.presence === 'IMPUTED' && !this.context.policy.allowImputedObservations) return false;
      if (observation.presence === 'NIL_BY_DISCLOSURE') return false;
      return observation.presence === 'PRESENT' && isFiniteNumber(observation.value);
    };

    const finish = (value: number, unit: string, note: string, primary: NumericObservation): Resolution => ({
      outcome: 'RESOLVED',
      value: round6(value),
      unit,
      codes: [],
      evidence: {
        ...evidenceOf(view, primary, components),
        basis: 'DERIVED',
        presence: 'DERIVED',
        source: { kind: 'DERIVED', ref: `w10-derivation/${derivationId}` },
        sourceValue: null,
      },
      note,
    });

    if (derivationId === 'EBITDA_MARGIN_PCT') {
      const ebitda = input('EBITDA');
      const revenue = input('REVENUE_FROM_OPERATIONS');
      snapshotOf('EBITDA', ebitda);
      snapshotOf('REVENUE_FROM_OPERATIONS', revenue);
      const missingInputs = [
        ...(usable(ebitda, 'EBITDA') ? [] : ['EBITDA']),
        ...(usable(revenue, 'REVENUE_FROM_OPERATIONS') ? [] : ['REVENUE_FROM_OPERATIONS']),
      ];
      if (missingInputs.length > 0) return blocked(`input(s) ${missingInputs.join(', ')} are not present as numbers in ${view.periodEnd}.`);
      const revenueValue = revenue.value as number;
      if (revenueValue === 0) return refuse('DERIVATION_BLOCKED', 'FIELD_ZERO_DENOMINATOR', `${derivationId} divides by revenue from operations, which is reported as zero.`);
      if (revenueValue < 0) return refuse('DERIVATION_BLOCKED', 'FIELD_NEGATIVE_BASE', `${derivationId} divides by a negative revenue base (${revenueValue}).`);
      return finish((100 * (ebitda.value as number)) / revenueValue, 'PERCENT', `100 × EBITDA (${ebitda.value}) ÷ revenue (${revenueValue}) at ${view.periodEnd}.`, ebitda);
    }

    if (derivationId === 'REVENUE_GROWTH_YOY_PCT') {
      const revenue = input('REVENUE_FROM_OPERATIONS');
      snapshotOf('REVENUE_FROM_OPERATIONS', revenue);
      if (!usable(revenue, 'REVENUE_FROM_OPERATIONS')) return blocked(`revenue from operations is not present as a number in ${view.periodEnd}.`);
      if (view.periodType !== 'ANNUAL') {
        return blocked(`${derivationId} compares consecutive annual periods, and the selected target is ${view.periodType} ${view.periodEnd}; an annual prior is not a like-for-like base for a shorter period.`);
      }
      const previous = prior;
      if (previous === null) return blocked(`no prior annual period is available for ${view.periodEnd}.`);
      const previousRevenue = periodObservation(previous, 'REVENUE_FROM_OPERATIONS');
      snapshotOf('REVENUE_FROM_OPERATIONS', previousRevenue);
      if (previous.fiscalYear !== view.fiscalYear - 1) {
        return blocked(`the prior annual period ends ${previous.periodEnd} (FY${previous.fiscalYear}), which is not the immediately preceding fiscal year of FY${view.fiscalYear}.`);
      }
      if (previous.statementScope !== view.statementScope) {
        return refuse('SCOPE_MISMATCH', 'FIELD_SCOPE_MISMATCH', `${derivationId} would mix ${view.statementScope} and ${previous.statementScope} periods.`);
      }
      if (!usable(previousRevenue, 'REVENUE_FROM_OPERATIONS')) {
        return blocked(`prior-period revenue (${previous.periodEnd}) is not present as a number.`);
      }
      const previousValue = previousRevenue.value as number;
      if (previousValue === 0) return refuse('DERIVATION_BLOCKED', 'FIELD_ZERO_DENOMINATOR', `${derivationId} divides by prior revenue, which is reported as zero.`);
      if (previousValue < 0) return refuse('DERIVATION_BLOCKED', 'FIELD_NEGATIVE_BASE', `${derivationId} divides by a negative prior revenue base (${previousValue}).`);
      const growth = (100 * ((revenue.value as number) - previousValue)) / previousValue;
      return finish(growth, 'PERCENT', `100 × (${revenue.value} − ${previousValue}) ÷ ${previousValue} across ${previous.periodEnd} → ${view.periodEnd}.`, revenue);
    }

    if (derivationId === 'GROSS_DEBT_TO_EBITDA_X') {
      const ebitda = input('EBITDA');
      snapshotOf('EBITDA', ebitda);
      if (!usable(ebitda, 'EBITDA')) return blocked(`EBITDA is not present as a number in ${view.periodEnd}.`);
      const structure = this.structure();
      if (structure === null) return blocked('the W07 capital-structure block could not be built from this dataset.');
      const grossDebt = structure.grossDebt;
      components.push(snapshotObservation('GROSS_DEBT', grossDebt));
      if (grossDebt.presence !== 'PRESENT' || !isFiniteNumber(grossDebt.value)) {
        return refuse(
          'DERIVATION_BLOCKED',
          'FIELD_DERIVATION_INPUT_MISSING',
          `The W07 gross-debt aggregate is ${grossDebt.presence}${grossDebt.reason === undefined ? '' : ` (${grossDebt.reason})`}; absence is never zero, and net debt is not substituted. ${grossDebt.note ?? ''}`.trim(),
          { ...EMPTY_EVIDENCE, periodEnd: view.periodEnd, statementScope: view.statementScope, basis: 'DERIVED', presence: grossDebt.presence, reason: grossDebt.reason ?? null, components },
        );
      }
      // The W07 aggregate carries no period of its own: its instant is the one its four components share. If that
      // instant is not the period the EBITDA comes from (for example because this year's borrowings are missing and
      // W07 falls back to the last year that reported them), the multiple would divide this year's earnings by last
      // year's debt. Refuse rather than publish it.
      const debtInstants = ['shortTermBorrowings', 'currentMaturities', 'longTermBorrowings', 'leaseLiabilities'].map(
        (name) => structure.components[name]?.periodEnd ?? null,
      );
      const debtInstant = new Set(debtInstants).size === 1 ? debtInstants[0] ?? null : null;
      if (debtInstant !== view.periodEnd) {
        return refuse(
          'PERIOD_MISMATCH',
          'FIELD_PERIOD_MISMATCH',
          `The gross-debt aggregate is evidenced at ${debtInstant ?? 'no single balance-sheet instant'} (${debtInstants.map((period) => period ?? 'not reported').join(', ')}) while EBITDA is for ${view.periodEnd}; the W07 one-instant rule and the qualified period both refuse to mix balance sheets, and the prior year’s debt is not substituted.`,
          { ...EMPTY_EVIDENCE, periodEnd: view.periodEnd, statementScope: view.statementScope, basis: 'DERIVED', presence: grossDebt.presence, reason: grossDebt.reason ?? null, components },
        );
      }
      const ebitdaValue = ebitda.value as number;
      if (ebitdaValue === 0) return refuse('DERIVATION_BLOCKED', 'FIELD_ZERO_DENOMINATOR', `${derivationId} divides by EBITDA, which is zero.`);
      if (ebitdaValue < 0) return refuse('DERIVATION_BLOCKED', 'FIELD_NEGATIVE_BASE', `${derivationId} divides by negative EBITDA (${ebitdaValue}); a leverage multiple is undefined.`);
      return finish((grossDebt.value as number) / ebitdaValue, 'TIMES', `W07 gross debt ${grossDebt.value} ÷ EBITDA ${ebitdaValue} at ${view.periodEnd}. ${grossDebt.note ?? ''}`.trim(), grossDebt);
    }

    if (derivationId === 'NET_PROFIT_TO_ASSETS_PCT' || derivationId === 'NET_PROFIT_TO_EQUITY_PCT') {
      const profit = input('NET_PROFIT');
      const denominatorItem: LineItemId = derivationId === 'NET_PROFIT_TO_ASSETS_PCT' ? 'TOTAL_ASSETS' : 'TOTAL_EQUITY';
      const denominator = input(denominatorItem);
      snapshotOf('NET_PROFIT', profit);
      snapshotOf(denominatorItem, denominator);
      if (!usable(profit, 'NET_PROFIT')) return blocked(`net profit is not present as a number in ${view.periodEnd}.`);
      if (!usable(denominator, denominatorItem)) return blocked(`${denominatorItem} is not present as a number in ${view.periodEnd}.`);
      const denominatorValue = denominator.value as number;
      if (denominatorValue === 0) return refuse('DERIVATION_BLOCKED', 'FIELD_ZERO_DENOMINATOR', `${derivationId} divides by ${denominatorItem}, which is zero.`);
      if (denominatorValue < 0) return refuse('DERIVATION_BLOCKED', 'FIELD_NEGATIVE_BASE', `${derivationId} divides by a negative ${denominatorItem} (${denominatorValue}).`);
      return finish((100 * (profit.value as number)) / denominatorValue, 'PERCENT', `100 × net profit (${profit.value}) ÷ ${denominatorItem} (${denominatorValue}) at ${view.periodEnd}; closing-balance denominator is a declared deviation.`, profit);
    }

    if (derivationId === 'OPERATING_MARGIN_PCT') {
      const ebit = input('EBIT');
      const revenue = input('REVENUE_FROM_OPERATIONS');
      snapshotOf('EBIT', ebit);
      snapshotOf('REVENUE_FROM_OPERATIONS', revenue);
      if (!usable(ebit, 'EBIT')) return blocked(`EBIT is not present as a number in ${view.periodEnd}.`);
      if (!usable(revenue, 'REVENUE_FROM_OPERATIONS')) return blocked(`revenue from operations is not present as a number in ${view.periodEnd}.`);
      const revenueValue = revenue.value as number;
      if (revenueValue === 0) return refuse('DERIVATION_BLOCKED', 'FIELD_ZERO_DENOMINATOR', `${derivationId} divides by revenue, which is zero.`);
      if (revenueValue < 0) return refuse('DERIVATION_BLOCKED', 'FIELD_NEGATIVE_BASE', `${derivationId} divides by a negative revenue base (${revenueValue}).`);
      return finish((100 * (ebit.value as number)) / revenueValue, 'PERCENT', `100 × EBIT (${ebit.value}) ÷ revenue (${revenueValue}) at ${view.periodEnd}.`, ebit);
    }

    if (derivationId === 'CM_AUM_GROWTH_YOY_PCT') {
      if (view.statementScope !== 'CONSOLIDATED') {
        return refuse('SCOPE_MISMATCH', 'FIELD_SCOPE_MISMATCH', `${derivationId} requires CONSOLIDATED scope (found ${view.statementScope}).`);
      }
      const current = this.resolveOperatingMetricForPeriod('CM_AUM', view, {
        requiredScope: 'CONSOLIDATED',
        freshnessWindowDays: this.context.policy.balanceSheetFreshnessDays,
      });
      if (!current.ok) return current.resolution;
      components.push(snapshotObservation('CM_AUM', current.record.observation));

      if (view.periodType !== 'ANNUAL') {
        return blocked(`CM_AUM_GROWTH_YOY_PCT compares consecutive annual periods, and the selected target is ${view.periodType} ${view.periodEnd}; an annual prior is not a like-for-like base for a shorter period.`);
      }
      const previous = prior;
      if (previous === null) {
        return blocked(`no prior consolidated annual period is available for ${view.periodEnd}.`);
      }
      if (previous.fiscalYear !== view.fiscalYear - 1) {
        return blocked(
          `the prior annual period ends ${previous.periodEnd} (FY${previous.fiscalYear}), which is not the immediately preceding fiscal year of FY${view.fiscalYear}.`,
        );
      }
      if (previous.statementScope !== 'CONSOLIDATED') {
        return refuse('SCOPE_MISMATCH', 'FIELD_SCOPE_MISMATCH', `${derivationId} would mix ${view.statementScope} and ${previous.statementScope} periods.`);
      }
      if (previous.basis === 'RESTATED' && !this.context.policy.allowRestatedPeriods) {
        return refuse('INVALID', 'FIELD_RESTATEMENT_NOT_PERMITTED', `Prior period ${previous.periodEnd} is restated and the policy refuses restated periods.`);
      }
      const priorCandidates = this.content.operatingMetrics.filter(
        (record) => record.issuerId === this.context.issuerId && record.metricId === 'CM_AUM' && record.periodEnd !== view.periodEnd,
      );
      const priorOutcome = this.resolveOperatingMetricForPeriod('CM_AUM', previous, {
        requiredScope: 'CONSOLIDATED',
        freshnessWindowDays: null,
        treatNoPeriodMatchAsMissingDerivationInput: true,
        candidatePool: priorCandidates,
      });
      if (!priorOutcome.ok) return priorOutcome.resolution;
      components.push(snapshotObservation('CM_AUM', priorOutcome.record.observation));

      const priorValue = priorOutcome.value;
      if (priorValue === 0) {
        return refuse('DERIVATION_BLOCKED', 'FIELD_ZERO_DENOMINATOR', `${derivationId} divides by prior CM_AUM (${previous.periodEnd}), which is zero.`);
      }
      if (priorValue < 0) {
        return refuse('DERIVATION_BLOCKED', 'FIELD_NEGATIVE_BASE', `${derivationId} divides by a negative prior CM_AUM (${priorValue}).`);
      }
      const growth = (100 * (current.value - priorValue)) / priorValue;
      return finish(
        growth,
        'PERCENT',
        `100 × (CM_AUM ${current.value} − ${priorValue}) ÷ ${priorValue} INR_CRORE across ${previous.periodEnd} → ${view.periodEnd}.`,
        current.record.observation,
      );
    }

    if (derivationId === 'BACKLOG_TO_REVENUE_X') {
      if (view.statementScope !== 'CONSOLIDATED') {
        return refuse('SCOPE_MISMATCH', 'FIELD_SCOPE_MISMATCH', `${derivationId} requires CONSOLIDATED scope (found ${view.statementScope}).`);
      }
      const orderBook = this.resolveOperatingMetricForPeriod('IN_ORDER_BOOK', view, {
        requiredScope: 'CONSOLIDATED',
        freshnessWindowDays: this.context.policy.balanceSheetFreshnessDays,
      });
      if (!orderBook.ok) return orderBook.resolution;
      components.push(snapshotObservation('IN_ORDER_BOOK', orderBook.record.observation));

      const pnlAge = daysBetween(view.periodEnd, this.context.asOf);
      if (pnlAge === null) {
        return refuse('INVALID', 'FIELD_PERIOD_MISMATCH', `The period end '${view.periodEnd}' is not a usable ISO date.`);
      }
      if (pnlAge < 0) {
        return refuse('INVALID', 'FIELD_OBSERVED_IN_FUTURE', `The period end ${view.periodEnd} is after the evaluation clock ${this.context.asOf}.`);
      }
      const pnlLimit = this.freshnessLimitDays(view, this.context.policy.pnlFreshnessDays);
      const pnlAnchorAge = this.freshnessAgeDays(view) ?? pnlAge;
      if (pnlAnchorAge > pnlLimit) {
        return refuse(
          'STALE',
          'FIELD_STALE',
          `REVENUE_FROM_OPERATIONS period end ${view.periodEnd} is ${pnlAnchorAge} days before ${this.context.asOf}; the P&L window is ${pnlLimit} days.`,
        );
      }

      const revenue = input('REVENUE_FROM_OPERATIONS');
      snapshotOf('REVENUE_FROM_OPERATIONS', revenue);
      const revRefusal = observationRefusal(revenue, this.context.policy);
      if (revRefusal !== null) {
        return refuse(
          revRefusal === 'FIELD_NIL_NOT_ZERO' ? 'NIL_NOT_ZERO' : 'INVALID',
          revRefusal,
          revRefusal === 'FIELD_NIL_NOT_ZERO'
            ? 'REVENUE_FROM_OPERATIONS is declared nil; a nil revenue is not a denominator.'
            : 'REVENUE_FROM_OPERATIONS is imputed; the qualification policy refuses imputed observations.',
        );
      }
      if (!usable(revenue, 'REVENUE_FROM_OPERATIONS')) {
        return blocked(`REVENUE_FROM_OPERATIONS is not present as a finite number in ${view.periodEnd}.`);
      }
      const revenueValue = revenue.value as number;
      if (revenueValue === 0) {
        return refuse('DERIVATION_BLOCKED', 'FIELD_ZERO_DENOMINATOR', `${derivationId} divides by REVENUE_FROM_OPERATIONS, which is zero.`);
      }
      if (revenueValue < 0) {
        return refuse('DERIVATION_BLOCKED', 'FIELD_NEGATIVE_BASE', `${derivationId} divides by negative REVENUE_FROM_OPERATIONS (${revenueValue}).`);
      }
      const orderBookInr = orderBook.value * 10_000_000;
      const multiple = orderBookInr / revenueValue;
      return finish(
        multiple,
        'TIMES',
        `(IN_ORDER_BOOK ${orderBook.value} INR_CRORE × 1e7 = ${orderBookInr} INR) ÷ REVENUE_FROM_OPERATIONS ${revenueValue} INR at ${view.periodEnd}.`,
        revenue,
      );
    }

    if (derivationId === 'ROCE_CLOSING_PCT') {
      if (view.statementScope !== 'CONSOLIDATED') {
        return refuse('SCOPE_MISMATCH', 'FIELD_SCOPE_MISMATCH', `${derivationId} requires CONSOLIDATED scope (found ${view.statementScope}).`);
      }
      const pnlAge = daysBetween(view.periodEnd, this.context.asOf);
      if (pnlAge === null) {
        return refuse('INVALID', 'FIELD_PERIOD_MISMATCH', `The period end '${view.periodEnd}' is not a usable ISO date.`);
      }
      if (pnlAge < 0) {
        return refuse('INVALID', 'FIELD_OBSERVED_IN_FUTURE', `The period end ${view.periodEnd} is after the evaluation clock ${this.context.asOf}.`);
      }
      const pnlLimit = this.freshnessLimitDays(view, this.context.policy.pnlFreshnessDays);
      const pnlAnchorAge = this.freshnessAgeDays(view) ?? pnlAge;
      if (pnlAnchorAge > pnlLimit) {
        return refuse(
          'STALE',
          'FIELD_STALE',
          `EBIT period end ${view.periodEnd} is ${pnlAnchorAge} days before ${this.context.asOf}; the P&L window is ${pnlLimit} days.`,
        );
      }

      const ebit = input('EBIT');
      const equity = input('TOTAL_EQUITY');
      snapshotOf('EBIT', ebit);
      snapshotOf('TOTAL_EQUITY', equity);

      const ebitRefusal = observationRefusal(ebit, this.context.policy);
      if (ebitRefusal !== null) {
        return refuse(
          ebitRefusal === 'FIELD_NIL_NOT_ZERO' ? 'NIL_NOT_ZERO' : 'INVALID',
          ebitRefusal,
          ebitRefusal === 'FIELD_NIL_NOT_ZERO'
            ? 'EBIT is declared nil; a nil is not a number.'
            : 'EBIT is imputed; the qualification policy refuses imputed observations.',
        );
      }
      if (!usable(ebit, 'EBIT')) {
        return blocked(`EBIT is not present as a finite number in ${view.periodEnd}.`);
      }

      const equityRefusal = observationRefusal(equity, this.context.policy);
      if (equityRefusal !== null) {
        return refuse(
          equityRefusal === 'FIELD_NIL_NOT_ZERO' ? 'NIL_NOT_ZERO' : 'INVALID',
          equityRefusal,
          equityRefusal === 'FIELD_NIL_NOT_ZERO'
            ? 'TOTAL_EQUITY is declared nil; a nil is not a numeric capital-employed component.'
            : 'TOTAL_EQUITY is imputed; the qualification policy refuses imputed observations.',
        );
      }
      if (!usable(equity, 'TOTAL_EQUITY')) {
        return blocked(`TOTAL_EQUITY is not present as a finite number in ${view.periodEnd}.`);
      }
      if (equity.periodEnd !== undefined && equity.periodEnd !== view.periodEnd) {
        return refuse(
          'PERIOD_MISMATCH',
          'FIELD_PERIOD_MISMATCH',
          `TOTAL_EQUITY is evidenced at ${equity.periodEnd} while EBIT is for ${view.periodEnd}; consistent closing balances at one period end are required.`,
        );
      }

      const structure = this.structure();
      if (structure === null) return blocked('the W07 capital-structure block could not be built from this dataset.');
      const grossDebt = structure.grossDebt;
      components.push(snapshotObservation('GROSS_DEBT', grossDebt));

      if (grossDebt.presence === 'NOT_COMPUTABLE' && grossDebt.reason === 'PERIOD_MISMATCH') {
        return refuse(
          'PERIOD_MISMATCH',
          'FIELD_PERIOD_MISMATCH',
          `W07 gross-debt components span incompatible balance-sheet instants (${grossDebt.note ?? 'mixed period ends'}) while ROCE requires ${view.periodEnd}.`,
          { ...EMPTY_EVIDENCE, periodEnd: view.periodEnd, statementScope: view.statementScope, basis: 'DERIVED', presence: grossDebt.presence, reason: grossDebt.reason, components },
        );
      }

      if (grossDebt.presence !== 'PRESENT' || !isFiniteNumber(grossDebt.value)) {
        return refuse(
          'DERIVATION_BLOCKED',
          'FIELD_DERIVATION_INPUT_MISSING',
          `The W07 gross-debt aggregate is ${grossDebt.presence}${grossDebt.reason === undefined ? '' : ` (${grossDebt.reason})`}; absence is never zero, and net debt is not substituted. ${grossDebt.note ?? ''}`.trim(),
          { ...EMPTY_EVIDENCE, periodEnd: view.periodEnd, statementScope: view.statementScope, basis: 'DERIVED', presence: grossDebt.presence, reason: grossDebt.reason ?? null, components },
        );
      }

      const debtInstants = ['shortTermBorrowings', 'currentMaturities', 'longTermBorrowings', 'leaseLiabilities'].map(
        (name) => structure.components[name]?.periodEnd ?? null,
      );
      const debtInstant = new Set(debtInstants).size === 1 ? debtInstants[0] ?? null : null;
      if (debtInstant !== view.periodEnd) {
        return refuse(
          'PERIOD_MISMATCH',
          'FIELD_PERIOD_MISMATCH',
          `The gross-debt aggregate is evidenced at ${debtInstant ?? 'no single balance-sheet instant'} (${debtInstants.map((p) => p ?? 'not reported').join(', ')}) while EBIT and TOTAL_EQUITY are for ${view.periodEnd}; the W07 one-instant rule refuses to mix balance sheets.`,
          { ...EMPTY_EVIDENCE, periodEnd: view.periodEnd, statementScope: view.statementScope, basis: 'DERIVED', presence: grossDebt.presence, reason: grossDebt.reason ?? null, components },
        );
      }

      const capitalEmployed = (equity.value as number) + (grossDebt.value as number);
      if (capitalEmployed === 0) {
        return refuse('DERIVATION_BLOCKED', 'FIELD_ZERO_DENOMINATOR', `${derivationId} divides by closing capital employed (TOTAL_EQUITY + GROSS_DEBT), which is zero.`);
      }
      if (capitalEmployed < 0) {
        return refuse('DERIVATION_BLOCKED', 'FIELD_NEGATIVE_BASE', `${derivationId} divides by negative closing capital employed (${capitalEmployed}).`);
      }

      return finish(
        (100 * (ebit.value as number)) / capitalEmployed,
        'PERCENT',
        `100 × EBIT (${ebit.value}) ÷ closing capital employed (TOTAL_EQUITY ${equity.value} + W07 GROSS_DEBT ${grossDebt.value} = ${capitalEmployed}) at ${view.periodEnd}; closing-balance denominator is a declared deviation. ${grossDebt.note ?? ''}`.trim(),
        ebit,
      );
    }

    if (derivationId === 'RAB_GROWTH_YOY_PCT') {
      if (view.statementScope !== 'CONSOLIDATED') {
        return refuse('SCOPE_MISMATCH', 'FIELD_SCOPE_MISMATCH', `${derivationId} requires CONSOLIDATED scope (found ${view.statementScope}).`);
      }
      const current = this.resolveOperatingMetricForPeriod('UM_RAB', view, {
        requiredScope: 'CONSOLIDATED',
        freshnessWindowDays: this.context.policy.balanceSheetFreshnessDays,
      });
      if (!current.ok) return current.resolution;
      components.push(snapshotObservation('UM_RAB', current.record.observation));

      if (view.periodType !== 'ANNUAL') {
        return blocked(`UM_RAB_GROWTH_YOY_PCT compares consecutive annual periods, and the selected target is ${view.periodType} ${view.periodEnd}; an annual prior is not a like-for-like base for a shorter period.`);
      }
      const previous = prior;
      if (previous === null) {
        return blocked(`no prior consolidated annual period is available for ${view.periodEnd}.`);
      }
      if (previous.fiscalYear !== view.fiscalYear - 1) {
        return blocked(
          `the prior annual period ends ${previous.periodEnd} (FY${previous.fiscalYear}), which is not the immediately preceding fiscal year of FY${view.fiscalYear}.`,
        );
      }
      if (previous.statementScope !== 'CONSOLIDATED') {
        return refuse('SCOPE_MISMATCH', 'FIELD_SCOPE_MISMATCH', `${derivationId} would mix ${view.statementScope} and ${previous.statementScope} periods.`);
      }
      if (previous.basis === 'RESTATED' && !this.context.policy.allowRestatedPeriods) {
        return refuse('INVALID', 'FIELD_RESTATEMENT_NOT_PERMITTED', `Prior period ${previous.periodEnd} is restated and the policy refuses restated periods.`);
      }
      const priorCandidates = this.content.operatingMetrics.filter(
        (record) => record.issuerId === this.context.issuerId && record.metricId === 'UM_RAB' && record.periodEnd !== view.periodEnd,
      );
      const priorOutcome = this.resolveOperatingMetricForPeriod('UM_RAB', previous, {
        requiredScope: 'CONSOLIDATED',
        freshnessWindowDays: null,
        treatNoPeriodMatchAsMissingDerivationInput: true,
        candidatePool: priorCandidates,
      });
      if (!priorOutcome.ok) return priorOutcome.resolution;
      components.push(snapshotObservation('UM_RAB', priorOutcome.record.observation));

      const priorValue = priorOutcome.value;
      if (priorValue === 0) {
        return refuse('DERIVATION_BLOCKED', 'FIELD_ZERO_DENOMINATOR', `${derivationId} divides by prior UM_RAB (${previous.periodEnd}), which is zero.`);
      }
      if (priorValue < 0) {
        return refuse('DERIVATION_BLOCKED', 'FIELD_NEGATIVE_BASE', `${derivationId} divides by a negative prior UM_RAB (${priorValue}).`);
      }
      const growth = (100 * (current.value - priorValue)) / priorValue;
      return finish(
        growth,
        'PERCENT',
        `100 × (UM_RAB ${current.value} − ${priorValue}) ÷ ${priorValue} INR_CRORE across ${previous.periodEnd} → ${view.periodEnd}.`,
        current.record.observation,
      );
    }

    if (derivationId === 'FEE_MIX_PCT') {
      if (view.statementScope !== 'CONSOLIDATED') {
        return refuse('SCOPE_MISMATCH', 'FIELD_SCOPE_MISMATCH', `${derivationId} requires CONSOLIDATED scope (found ${view.statementScope}).`);
      }
      const pnlAge = daysBetween(view.periodEnd, this.context.asOf);
      if (pnlAge === null) {
        return refuse('INVALID', 'FIELD_PERIOD_MISMATCH', `The period end '${view.periodEnd}' is not a usable ISO date.`);
      }
      if (pnlAge < 0) {
        return refuse('INVALID', 'FIELD_OBSERVED_IN_FUTURE', `The period end ${view.periodEnd} is after the evaluation clock ${this.context.asOf}.`);
      }
      const pnlLimit = this.freshnessLimitDays(view, this.context.policy.pnlFreshnessDays);
      const pnlAnchorAge = this.freshnessAgeDays(view) ?? pnlAge;
      if (pnlAnchorAge > pnlLimit) {
        return refuse(
          'STALE',
          'FIELD_STALE',
          `MANAGEMENT_AND_FRANCHISE_FEE_REVENUE period end ${view.periodEnd} is ${pnlAnchorAge} days before ${this.context.asOf}; the P&L window is ${pnlLimit} days.`,
        );
      }

      const datasetSchema = assertSupportedDatasetSchema(this.content.datasetSchema);
      const fee = input('MANAGEMENT_AND_FRANCHISE_FEE_REVENUE');
      const revenue = input('REVENUE_FROM_OPERATIONS');
      snapshotOf('MANAGEMENT_AND_FRANCHISE_FEE_REVENUE', fee);
      snapshotOf('REVENUE_FROM_OPERATIONS', revenue);

      if (!itemsPermittedBy(datasetSchema).includes('MANAGEMENT_AND_FRANCHISE_FEE_REVENUE') && view.values.MANAGEMENT_AND_FRANCHISE_FEE_REVENUE !== undefined) {
        return refuse(
          'UNSUPPORTED',
          'FIELD_SOURCE_UNSUPPORTED',
          `MANAGEMENT_AND_FRANCHISE_FEE_REVENUE was introduced in dataset schema V4 but this dataset declares ${datasetSchema}.`,
        );
      }

      let feeValue: number;
      if (fee.presence === 'MISSING') {
        return blocked(`MANAGEMENT_AND_FRANCHISE_FEE_REVENUE is not present as a number in ${view.periodEnd}; a missing fee disclosure is not zero.`);
      }
      if (fee.presence === 'IMPUTED' && !this.context.policy.allowImputedObservations) {
        return refuse('INVALID', 'FIELD_IMPUTED_NOT_PERMITTED', 'MANAGEMENT_AND_FRANCHISE_FEE_REVENUE is imputed; the qualification policy refuses imputed observations.');
      }
      if (fee.presence === 'NIL_BY_DISCLOSURE') {
        if (!requiresBoundNil(datasetSchema) || fee.nilBinding === undefined) {
          return refuse(
            'NIL_NOT_ZERO',
            'FIELD_NIL_NOT_ZERO',
            'MANAGEMENT_AND_FRANCHISE_FEE_REVENUE carries an unbound NIL_BY_DISCLOSURE; only an explicitly filed 0 or a verified V3/V4 bound NIL_BY_DISCLOSURE resolves fee mix to 0%.',
          );
        }
        if (fee.nilBinding.section !== 'PNL' || fee.nilBinding.class !== 'INCOME') {
          return refuse(
            'NIL_NOT_ZERO',
            'FIELD_NIL_NOT_ZERO',
            `MANAGEMENT_AND_FRANCHISE_FEE_REVENUE nilBinding (${fee.nilBinding.section}/${fee.nilBinding.class}) does not bind PNL/INCOME.`,
          );
        }
        feeValue = 0;
      } else if (fee.presence === 'PRESENT' && isFiniteNumber(fee.value)) {
        feeValue = fee.value;
      } else {
        return blocked(`MANAGEMENT_AND_FRANCHISE_FEE_REVENUE has presence ${fee.presence}; only an explicitly filed value or bound NIL_BY_DISCLOSURE is accepted.`);
      }

      const revRefusal = observationRefusal(revenue, this.context.policy);
      if (revRefusal !== null) {
        return refuse(
          revRefusal === 'FIELD_NIL_NOT_ZERO' ? 'NIL_NOT_ZERO' : 'INVALID',
          revRefusal,
          revRefusal === 'FIELD_NIL_NOT_ZERO'
            ? 'REVENUE_FROM_OPERATIONS is declared nil; a nil revenue is not a denominator.'
            : 'REVENUE_FROM_OPERATIONS is imputed; the qualification policy refuses imputed observations.',
        );
      }
      if (!usable(revenue, 'REVENUE_FROM_OPERATIONS')) {
        return blocked(`REVENUE_FROM_OPERATIONS is not present as a finite number in ${view.periodEnd}.`);
      }
      const revenueValue = revenue.value as number;
      if (revenueValue === 0) {
        return refuse('DERIVATION_BLOCKED', 'FIELD_ZERO_DENOMINATOR', `${derivationId} divides by REVENUE_FROM_OPERATIONS, which is zero.`);
      }
      if (revenueValue < 0) {
        return refuse('DERIVATION_BLOCKED', 'FIELD_NEGATIVE_BASE', `${derivationId} divides by negative REVENUE_FROM_OPERATIONS (${revenueValue}).`);
      }
      if (feeValue < 0) {
        return refuse('DERIVATION_BLOCKED', 'FIELD_NEGATIVE_BASE', `MANAGEMENT_AND_FRANCHISE_FEE_REVENUE is negative (${feeValue}); the line item is a positive magnitude.`);
      }
      if (feeValue > revenueValue) {
        return refuse(
          'INVALID',
          'FIELD_CROSS_FIELD_VIOLATION',
          `MANAGEMENT_AND_FRANCHISE_FEE_REVENUE (${feeValue}) exceeds REVENUE_FROM_OPERATIONS (${revenueValue}) in ${view.periodEnd}; fee revenue cannot exceed operating revenue.`,
        );
      }

      const feeNote =
        fee.presence === 'NIL_BY_DISCLOSURE'
          ? `bound NIL_BY_DISCLOSURE (${fee.nilBinding?.section}/${fee.nilBinding?.class} -> 0)`
          : `filed ${feeValue}`;
      return finish(
        (100 * feeValue) / revenueValue,
        'PERCENT',
        `100 × MANAGEMENT_AND_FRANCHISE_FEE_REVENUE (${feeNote}) ÷ REVENUE_FROM_OPERATIONS (${revenueValue}) at ${view.periodEnd}.`,
        fee,
      );
    }

    if (derivationId === 'EV_TO_TRAILING_EBITDA_X') {
      if (view.statementScope !== 'CONSOLIDATED') {
        return refuse('SCOPE_MISMATCH', 'FIELD_SCOPE_MISMATCH', `${derivationId} requires CONSOLIDATED scope (found ${view.statementScope}).`);
      }
      const datasetSchema = assertSupportedDatasetSchema(this.content.datasetSchema);
      if (!itemsPermittedBy(datasetSchema).includes('SHARES_OUTSTANDING') && view.values.SHARES_OUTSTANDING !== undefined) {
        return refuse(
          'UNSUPPORTED',
          'FIELD_SOURCE_UNSUPPORTED',
          `SHARES_OUTSTANDING was introduced in dataset schema V5 but this dataset declares ${datasetSchema}.`,
        );
      }

      const age = daysBetween(view.periodEnd, this.context.asOf);
      if (age === null) {
        return refuse('INVALID', 'FIELD_PERIOD_MISMATCH', `The period end '${view.periodEnd}' is not a usable ISO date.`);
      }
      if (age < 0) {
        return refuse('INVALID', 'FIELD_OBSERVED_IN_FUTURE', `The period end ${view.periodEnd} is after the evaluation clock ${this.context.asOf}.`);
      }
      const pnlLimit = this.freshnessLimitDays(view, this.context.policy.pnlFreshnessDays);
      const bsLimit = this.freshnessLimitDays(view, this.context.policy.balanceSheetFreshnessDays);
      const anchorAge = this.freshnessAgeDays(view) ?? age;
      if (anchorAge > pnlLimit) {
        return refuse(
          'STALE',
          'FIELD_STALE',
          `Trailing consolidated EBITDA period end ${view.periodEnd} is ${anchorAge} days before ${this.context.asOf}; the P&L window is ${pnlLimit} days.`,
        );
      }
      if (anchorAge > bsLimit) {
        return refuse(
          'STALE',
          'FIELD_STALE',
          `Balance-sheet period end ${view.periodEnd} is ${anchorAge} days before ${this.context.asOf}; the balance-sheet window is ${bsLimit} days.`,
        );
      }

      const ebitda = input('EBITDA');
      const shares = input('SHARES_OUTSTANDING');
      snapshotOf('EBITDA', ebitda);
      snapshotOf('SHARES_OUTSTANDING', shares);

      const ebitdaRefusal = observationRefusal(ebitda, this.context.policy);
      if (ebitdaRefusal !== null) {
        return refuse(
          ebitdaRefusal === 'FIELD_NIL_NOT_ZERO' ? 'NIL_NOT_ZERO' : 'INVALID',
          ebitdaRefusal,
          ebitdaRefusal === 'FIELD_NIL_NOT_ZERO'
            ? 'EBITDA is declared nil; a nil EBITDA is not a valid EV/EBITDA denominator.'
            : 'EBITDA is imputed; the qualification policy refuses imputed observations.',
        );
      }
      if (!usable(ebitda, 'EBITDA')) {
        return blocked(`EBITDA is not present as a finite number in ${view.periodEnd}.`);
      }
      const ebitdaValue = ebitda.value as number;
      if (ebitdaValue === 0) {
        return refuse('DERIVATION_BLOCKED', 'FIELD_ZERO_DENOMINATOR', `${derivationId} divides by trailing consolidated EBITDA, which is zero.`);
      }
      if (ebitdaValue < 0) {
        return refuse('DERIVATION_BLOCKED', 'FIELD_NEGATIVE_BASE', `${derivationId} divides by negative trailing consolidated EBITDA (${ebitdaValue}).`);
      }

      const sharesRefusal = observationRefusal(shares, this.context.policy);
      if (sharesRefusal !== null) {
        return refuse(
          sharesRefusal === 'FIELD_NIL_NOT_ZERO' ? 'NIL_NOT_ZERO' : 'INVALID',
          sharesRefusal,
          sharesRefusal === 'FIELD_NIL_NOT_ZERO'
            ? 'SHARES_OUTSTANDING is declared nil; a nil closing share count cannot form market capitalisation.'
            : 'SHARES_OUTSTANDING is imputed; the qualification policy refuses imputed observations.',
        );
      }
      if (!usable(shares, 'SHARES_OUTSTANDING')) {
        return blocked(
          `SHARES_OUTSTANDING is not present as a finite number in ${view.periodEnd}; DILUTED_SHARES is never substituted (PA 036).`,
        );
      }
      if (shares.periodEnd !== undefined && shares.periodEnd !== view.periodEnd) {
        return refuse(
          'PERIOD_MISMATCH',
          'FIELD_PERIOD_MISMATCH',
          `SHARES_OUTSTANDING is evidenced at ${shares.periodEnd} while EBITDA is for ${view.periodEnd}; closing share count must match the pinned period end.`,
        );
      }
      const sharesValue = shares.value as number;
      if (sharesValue === 0) {
        return refuse('DERIVATION_BLOCKED', 'FIELD_ZERO_DENOMINATOR', `SHARES_OUTSTANDING is zero in ${view.periodEnd}; positive ordinary share count is required.`);
      }
      if (sharesValue < 0) {
        return refuse('DERIVATION_BLOCKED', 'FIELD_NEGATIVE_BASE', `SHARES_OUTSTANDING is negative (${sharesValue}).`);
      }

      const assessableEquities = this.content.securities.filter(
        (security) => security.issuerId === this.context.issuerId && security.status === 'ASSESSABLE' && security.instrumentType === 'EQUITY',
      );
      if (assessableEquities.length === 0) {
        return blocked(`no ASSESSABLE EQUITY security exists for issuer ${this.context.issuerId}.`);
      }
      if (assessableEquities.length > 1) {
        return refuse(
          'INVALID',
          'FIELD_METRIC_AMBIGUOUS',
          `issuer carries ${assessableEquities.length} ASSESSABLE EQUITY securities (${assessableEquities.map((s) => s.securityId).join(', ')}); EV_TO_TRAILING_EBITDA_X refuses ambiguous multi-equity share counts.`,
        );
      }
      const security = assessableEquities[0]!;
      const priceSelection = selectPrice({
        issuerId: this.context.issuerId,
        securityId: security.securityId,
        prices: this.content.prices,
        corporateActions: this.content.corporateActions,
        knownAsOf: view.filedAt,
        generatedAt: this.context.asOf,
        dataAsOf: view.periodEnd,
      });
      components.push(snapshotObservation('MARKET_PRICE', priceSelection.observation));

      if (priceSelection.refusal !== null) {
        if (priceSelection.refusal === 'NO_PRICE_OBSERVATION') {
          return blocked(`no R-6 price observation is available for ${security.securityId} on or before ${this.context.asOf}.`);
        }
        if (priceSelection.refusal === 'INADMISSIBLE_PRICE_SOURCE') {
          return refuse(
            'INVALID',
            'FIELD_SOURCE_CLASS_TOO_WEAK',
            `market price for ${security.securityId} carries an inadmissible source (${priceSelection.observation.note ?? priceSelection.refusal}).`,
          );
        }
        return refuse(
          'STALE',
          'FIELD_STALE',
          `market price for ${security.securityId} failed R-6 alignment (${priceSelection.refusal}: ${priceSelection.observation.note ?? ''}).`.trim(),
        );
      }

      const priceAsOf = priceSelection.asOf!;
      const generatedDate = this.context.asOf.slice(0, 10);
      const matchedPrice = this.content.prices
        .filter((price) => price.securityId === security.securityId && price.asOf <= generatedDate)
        .sort((a, b) => (a.asOf < b.asOf ? 1 : a.asOf > b.asOf ? -1 : 0))[0];
      if (matchedPrice === undefined || !isFiniteNumber(priceSelection.observation.value)) {
        return blocked(`resolved market price for ${security.securityId} is missing a finite numeric value.`);
      }
      if (matchedPrice.currency !== 'INR') {
        return refuse(
          'INVALID',
          'FIELD_UNIT_MISMATCH',
          `market price currency for ${security.securityId} is '${matchedPrice.currency}'; INR is required to combine with INR filings.`,
        );
      }
      const priceValue = priceSelection.observation.value as number;
      if (priceValue === 0) {
        return refuse('DERIVATION_BLOCKED', 'FIELD_ZERO_DENOMINATOR', `market price for ${security.securityId} is zero.`);
      }
      if (priceValue < 0) {
        return refuse('DERIVATION_BLOCKED', 'FIELD_NEGATIVE_BASE', `market price for ${security.securityId} is negative (${priceValue}).`);
      }

      // Guard share-count vs price comparability across corporate actions strictly between periodEnd and priceAsOf.
      const unadjustedBoundaryActions = this.content.corporateActions.filter(
        (action) =>
          (action.subjectSecurityId === security.securityId ||
            (action.subjectSecurityId === null && action.subjectIssuerId === this.context.issuerId)) &&
          action.effectiveDate > view.periodEnd &&
          action.effectiveDate <= priceAsOf &&
          ADJUSTING_ACTION_TYPES.includes(action.type) &&
          action.adjustmentFactor !== null &&
          matchedPrice.adjustment === null,
      );
      if (unadjustedBoundaryActions.length > 0) {
        return refuse(
          'STALE',
          'FIELD_STALE',
          `closing SHARES_OUTSTANDING (${view.periodEnd}) and price (${priceAsOf}) cross corporate action(s) [${unadjustedBoundaryActions.map((a) => a.actionId).join(', ')}] without an applied adjustment factor.`,
        );
      }

      const structure = this.structure();
      if (structure === null) {
        return blocked('the W07 capital-structure block could not be built from this dataset.');
      }
      const netDebt = structure.netDebt;
      components.push(snapshotObservation('NET_DEBT', netDebt));

      if (netDebt.presence === 'NOT_COMPUTABLE' && netDebt.reason === 'PERIOD_MISMATCH') {
        return refuse(
          'PERIOD_MISMATCH',
          'FIELD_PERIOD_MISMATCH',
          `W07 net-debt components span incompatible balance-sheet instants (${netDebt.note ?? 'mixed period ends'}) while EV/EBITDA requires ${view.periodEnd}.`,
          { ...EMPTY_EVIDENCE, periodEnd: view.periodEnd, statementScope: view.statementScope, basis: 'DERIVED', presence: netDebt.presence, reason: netDebt.reason, components },
        );
      }
      if (netDebt.presence !== 'PRESENT' || !isFiniteNumber(netDebt.value)) {
        return refuse(
          'DERIVATION_BLOCKED',
          'FIELD_DERIVATION_INPUT_MISSING',
          `The W07 net-debt aggregate is ${netDebt.presence}${netDebt.reason === undefined ? '' : ` (${netDebt.reason})`}; incomplete debt/cash components (such as missing CURRENT_INVESTMENTS) block EV_TO_TRAILING_EBITDA_X. ${netDebt.note ?? ''}`.trim(),
          { ...EMPTY_EVIDENCE, periodEnd: view.periodEnd, statementScope: view.statementScope, basis: 'DERIVED', presence: netDebt.presence, reason: netDebt.reason ?? null, components },
        );
      }
      const netInstants = [
        'shortTermBorrowings',
        'currentMaturities',
        'longTermBorrowings',
        'leaseLiabilities',
        'cashAndCashEquivalents',
        'currentInvestments',
      ].map((name) => structure.components[name]?.periodEnd ?? null);
      const netInstant = new Set(netInstants).size === 1 ? netInstants[0] ?? null : null;
      if (netInstant !== view.periodEnd) {
        return refuse(
          'PERIOD_MISMATCH',
          'FIELD_PERIOD_MISMATCH',
          `The W07 net-debt aggregate resolves at ${netInstant ?? 'no single balance-sheet instant'} while EBITDA and SHARES_OUTSTANDING are at ${view.periodEnd}.`,
          { ...EMPTY_EVIDENCE, periodEnd: view.periodEnd, statementScope: view.statementScope, basis: 'DERIVED', presence: netDebt.presence, reason: netDebt.reason ?? null, components },
        );
      }

      const resolveBridgeClaim = (
        item: 'NON_CONTROLLING_INTEREST' | 'PREFERENCE_CAPITAL',
        expectedClass: 'EQUITY' | 'PREFERENCE_SHARE_CAPITAL',
        structObs: NumericObservation,
      ): { readonly ok: true; readonly value: number } | { readonly ok: false; readonly resolution: Resolution } => {
        const obs = input(item);
        snapshotOf(item, obs);
        if (obs.presence === 'MISSING') {
          if (structObs.periodEnd !== undefined && structObs.periodEnd !== view.periodEnd) {
            return {
              ok: false,
              resolution: refuse(
                'PERIOD_MISMATCH',
                'FIELD_PERIOD_MISMATCH',
                `${item} exists only at ${structObs.periodEnd}, not at ${view.periodEnd}; EV_TO_TRAILING_EBITDA_X refuses cross-period claims.`,
              ),
            };
          }
          return {
            ok: false,
            resolution: blocked(`${item} is missing at ${view.periodEnd}; absent minority/preference claims never coerce to zero (W07).`),
          };
        }
        if (obs.presence === 'IMPUTED' || obs.basis === 'IMPUTED') {
          if (!this.context.policy.allowImputedObservations) {
            return {
              ok: false,
              resolution: refuse('INVALID', 'FIELD_IMPUTED_NOT_PERMITTED', `${item} is imputed; the qualification policy refuses imputed observations.`),
            };
          }
        }
        if (obs.presence === 'NIL_BY_DISCLOSURE') {
          if (!requiresBoundNil(datasetSchema) || obs.nilBinding === undefined) {
            return {
              ok: false,
              resolution: refuse('NIL_NOT_ZERO', 'FIELD_NIL_NOT_ZERO', `${item} carries an unbound NIL_BY_DISCLOSURE; only a reported figure or bound BS/${expectedClass} nil resolves to 0.`),
            };
          }
          if (obs.nilBinding.section !== 'BS' || obs.nilBinding.class !== expectedClass) {
            return {
              ok: false,
              resolution: refuse(
                'NIL_NOT_ZERO',
                'FIELD_NIL_NOT_ZERO',
                `${item} nilBinding (${obs.nilBinding.section}/${obs.nilBinding.class}) does not bind BS/${expectedClass}.`,
              ),
            };
          }
          if (obs.periodEnd !== undefined && obs.periodEnd !== view.periodEnd) {
            return {
              ok: false,
              resolution: refuse('PERIOD_MISMATCH', 'FIELD_PERIOD_MISMATCH', `${item} nil declaration is for ${obs.periodEnd}, not ${view.periodEnd}.`),
            };
          }
          return { ok: true, value: 0 };
        }
        if (obs.presence === 'PRESENT' && isFiniteNumber(obs.value)) {
          if (obs.periodEnd !== undefined && obs.periodEnd !== view.periodEnd) {
            return {
              ok: false,
              resolution: refuse('PERIOD_MISMATCH', 'FIELD_PERIOD_MISMATCH', `${item} is evidenced at ${obs.periodEnd}, not ${view.periodEnd}.`),
            };
          }
          if (obs.value < 0) {
            return {
              ok: false,
              resolution: refuse('DERIVATION_BLOCKED', 'FIELD_NEGATIVE_BASE', `${item} is negative (${obs.value}).`),
            };
          }
          return { ok: true, value: obs.value };
        }
        return {
          ok: false,
          resolution: blocked(`${item} has presence ${obs.presence}; only PRESENT or bound NIL_BY_DISCLOSURE is accepted.`),
        };
      };

      const minorityResolved = resolveBridgeClaim('NON_CONTROLLING_INTEREST', 'EQUITY', structure.minorityInterest);
      if (!minorityResolved.ok) return minorityResolved.resolution;
      const preferenceResolved = resolveBridgeClaim('PREFERENCE_CAPITAL', 'PREFERENCE_SHARE_CAPITAL', structure.preferenceCapital);
      if (!preferenceResolved.ok) return preferenceResolved.resolution;

      const associatesObs = structure.associatesAndJV;
      components.push(snapshotObservation('INVESTMENTS_IN_ASSOCIATES_AND_JOINT_VENTURES', associatesObs));
      let associatesValue = 0;
      if (associatesObs.presence === 'PRESENT' && isFiniteNumber(associatesObs.value)) {
        if (associatesObs.periodEnd !== undefined && associatesObs.periodEnd !== view.periodEnd) {
          return refuse(
            'PERIOD_MISMATCH',
            'FIELD_PERIOD_MISMATCH',
            `INVESTMENTS_IN_ASSOCIATES_AND_JOINT_VENTURES is evidenced at ${associatesObs.periodEnd}, not ${view.periodEnd}.`,
          );
        }
        if (associatesObs.value < 0) {
          return refuse('DERIVATION_BLOCKED', 'FIELD_NEGATIVE_BASE', `INVESTMENTS_IN_ASSOCIATES_AND_JOINT_VENTURES is negative (${associatesObs.value}).`);
        }
        associatesValue = associatesObs.value;
      }

      const marketCap = priceValue * sharesValue;
      const netDebtValue = netDebt.value as number;
      const ev = marketCap + netDebtValue + minorityResolved.value + preferenceResolved.value - associatesValue;
      if (ev < 0) {
        return refuse(
          'DERIVATION_BLOCKED',
          'FIELD_NEGATIVE_BASE',
          `Derived enterprise value (${ev}) is negative; EV_TO_TRAILING_EBITDA_X is undefined.`,
        );
      }

      return finish(
        ev / ebitdaValue,
        'TIMES',
        `((price ${priceValue} @ ${priceAsOf} × SHARES_OUTSTANDING ${sharesValue} = ${marketCap}) + netDebt ${netDebtValue} + minority ${minorityResolved.value} + preference ${preferenceResolved.value} − associatesAndJV ${associatesValue}) ÷ EBITDA ${ebitdaValue} at ${view.periodEnd}.`,
        ebitda,
      );
    }

    /* ---- Phase A derivations (PA-PH-A-03, -04, -05, -09, -11, -16) ---------------------------------- */

    if (
      derivationId === 'FCF_YIELD_MCAP_PCT' ||
      derivationId === 'TELECOM_FCF_YIELD_MCAP_PCT' ||
      derivationId === 'PE_RATIO_X'
    ) {
      if (view.statementScope !== 'CONSOLIDATED') {
        return refuse('SCOPE_MISMATCH', 'FIELD_SCOPE_MISMATCH', `${derivationId} requires CONSOLIDATED scope (found ${view.statementScope}).`);
      }
      const datasetSchema = assertSupportedDatasetSchema(this.content.datasetSchema);
      const smuggled = smuggleProbeV6(datasetSchema, view.values);
      if (smuggled.length > 0) {
        return refuse(
          'UNSUPPORTED',
          'FIELD_SOURCE_UNSUPPORTED',
          `${smuggled.join(', ')} introduced in dataset schema V6 but this dataset declares ${datasetSchema}.`,
        );
      }
      if (!itemsPermittedBy(datasetSchema).includes('SHARES_OUTSTANDING') && view.values.SHARES_OUTSTANDING !== undefined) {
        return refuse(
          'UNSUPPORTED',
          'FIELD_SOURCE_UNSUPPORTED',
          `SHARES_OUTSTANDING was introduced in dataset schema V5 but this dataset declares ${datasetSchema}.`,
        );
      }

      const age = daysBetween(view.periodEnd, this.context.asOf);
      if (age === null) {
        return refuse('INVALID', 'FIELD_PERIOD_MISMATCH', `The period end '${view.periodEnd}' is not a usable ISO date.`);
      }
      if (age < 0) {
        return refuse('INVALID', 'FIELD_OBSERVED_IN_FUTURE', `The period end ${view.periodEnd} is after the evaluation clock ${this.context.asOf}.`);
      }
      const pnlLimit = this.freshnessLimitDays(view, this.context.policy.pnlFreshnessDays);
      const pnlAnchorAge = this.freshnessAgeDays(view) ?? age;
      if (pnlAnchorAge > pnlLimit) {
        return refuse(
          'STALE',
          'FIELD_STALE',
          `${derivationId} period end ${view.periodEnd} is ${pnlAnchorAge} days before ${this.context.asOf}; the P&L window is ${pnlLimit} days.`,
        );
      }

      const shares = input('SHARES_OUTSTANDING');
      snapshotOf('SHARES_OUTSTANDING', shares);
      const sharesRefusal = observationRefusal(shares, this.context.policy);
      if (sharesRefusal !== null) {
        return refuse(
          sharesRefusal === 'FIELD_NIL_NOT_ZERO' ? 'NIL_NOT_ZERO' : 'INVALID',
          sharesRefusal,
          sharesRefusal === 'FIELD_NIL_NOT_ZERO'
            ? 'SHARES_OUTSTANDING is declared nil; a nil closing share count cannot form market capitalisation.'
            : 'SHARES_OUTSTANDING is imputed; the qualification policy refuses imputed observations.',
        );
      }
      if (!usable(shares, 'SHARES_OUTSTANDING')) {
        return blocked(`SHARES_OUTSTANDING is not present as a finite number in ${view.periodEnd}; DILUTED_SHARES is never substituted (PA 036).`);
      }
      if (shares.periodEnd !== undefined && shares.periodEnd !== view.periodEnd) {
        return refuse(
          'PERIOD_MISMATCH',
          'FIELD_PERIOD_MISMATCH',
          `SHARES_OUTSTANDING is evidenced at ${shares.periodEnd} while ${derivationId} is for ${view.periodEnd}; closing share count must match the pinned period end.`,
        );
      }
      const sharesValue = shares.value as number;
      if (sharesValue === 0) {
        return refuse('DERIVATION_BLOCKED', 'FIELD_ZERO_DENOMINATOR', `SHARES_OUTSTANDING is zero in ${view.periodEnd}; a positive ordinary share count is required.`);
      }
      if (sharesValue < 0) {
        return refuse('DERIVATION_BLOCKED', 'FIELD_NEGATIVE_BASE', `SHARES_OUTSTANDING is negative (${sharesValue}).`);
      }

      const assessableEquities = this.content.securities.filter(
        (security) => security.issuerId === this.context.issuerId && security.status === 'ASSESSABLE' && security.instrumentType === 'EQUITY',
      );
      if (assessableEquities.length === 0) {
        return blocked(`no ASSESSABLE EQUITY security exists for issuer ${this.context.issuerId}.`);
      }
      if (assessableEquities.length > 1) {
        return refuse(
          'INVALID',
          'FIELD_METRIC_AMBIGUOUS',
          `issuer carries ${assessableEquities.length} ASSESSABLE EQUITY securities (${assessableEquities.map((s) => s.securityId).join(', ')}); ${derivationId} refuses ambiguous multi-equity share counts.`,
        );
      }
      const security = assessableEquities[0]!;
      const priceSelection = selectPrice({
        issuerId: this.context.issuerId,
        securityId: security.securityId,
        prices: this.content.prices,
        corporateActions: this.content.corporateActions,
        knownAsOf: view.filedAt,
        generatedAt: this.context.asOf,
        dataAsOf: view.periodEnd,
      });
      components.push(snapshotObservation('MARKET_PRICE', priceSelection.observation));

      if (priceSelection.refusal !== null) {
        if (priceSelection.refusal === 'NO_PRICE_OBSERVATION') {
          return blocked(`no R-6 price observation is available for ${security.securityId} on or before ${this.context.asOf}.`);
        }
        if (priceSelection.refusal === 'INADMISSIBLE_PRICE_SOURCE') {
          return refuse(
            'INVALID',
            'FIELD_SOURCE_CLASS_TOO_WEAK',
            `market price for ${security.securityId} carries an inadmissible source (${priceSelection.observation.note ?? priceSelection.refusal}).`,
          );
        }
        return refuse(
          'STALE',
          'FIELD_STALE',
          `market price for ${security.securityId} failed R-6 alignment (${priceSelection.refusal}: ${priceSelection.observation.note ?? ''}).`.trim(),
        );
      }

      const priceAsOf = priceSelection.asOf!;
      const generatedDate = this.context.asOf.slice(0, 10);
      const matchedPrice = this.content.prices
        .filter((price) => price.securityId === security.securityId && price.asOf <= generatedDate)
        .sort((a, b) => (a.asOf < b.asOf ? 1 : a.asOf > b.asOf ? -1 : 0))[0];
      if (matchedPrice === undefined || !isFiniteNumber(priceSelection.observation.value)) {
        return blocked(`resolved market price for ${security.securityId} is missing a finite numeric value.`);
      }
      if (matchedPrice.currency !== 'INR') {
        return refuse(
          'INVALID',
          'FIELD_UNIT_MISMATCH',
          `market price currency for ${security.securityId} is '${matchedPrice.currency}'; INR is required to combine with INR filings.`,
        );
      }
      const priceValue = priceSelection.observation.value as number;
      if (priceValue === 0) {
        return refuse('DERIVATION_BLOCKED', 'FIELD_ZERO_DENOMINATOR', `market price for ${security.securityId} is zero.`);
      }
      if (priceValue < 0) {
        return refuse('DERIVATION_BLOCKED', 'FIELD_NEGATIVE_BASE', `market price for ${security.securityId} is negative (${priceValue}).`);
      }

      const unadjustedBoundaryActions = this.content.corporateActions.filter(
        (action) =>
          (action.subjectSecurityId === security.securityId ||
            (action.subjectSecurityId === null && action.subjectIssuerId === this.context.issuerId)) &&
          action.effectiveDate > view.periodEnd &&
          action.effectiveDate <= priceAsOf &&
          ADJUSTING_ACTION_TYPES.includes(action.type) &&
          action.adjustmentFactor !== null &&
          matchedPrice.adjustment === null,
      );
      if (unadjustedBoundaryActions.length > 0) {
        return refuse(
          'STALE',
          'FIELD_STALE',
          `closing SHARES_OUTSTANDING (${view.periodEnd}) and price (${priceAsOf}) cross corporate action(s) [${unadjustedBoundaryActions.map((a) => a.actionId).join(', ')}] without an applied adjustment factor.`,
        );
      }

      const marketCap = priceValue * sharesValue;

      if (derivationId === 'PE_RATIO_X') {
        const earnings = input('NET_PROFIT_ATTRIBUTABLE_TO_OWNERS');
        snapshotOf('NET_PROFIT_ATTRIBUTABLE_TO_OWNERS', earnings);
        const earningsRefusal = observationRefusal(earnings, this.context.policy);
        if (earningsRefusal !== null) {
          return refuse(
            earningsRefusal === 'FIELD_NIL_NOT_ZERO' ? 'NIL_NOT_ZERO' : 'INVALID',
            earningsRefusal,
            earningsRefusal === 'FIELD_NIL_NOT_ZERO'
              ? 'NET_PROFIT_ATTRIBUTABLE_TO_OWNERS is declared nil; a nil is not an earnings denominator.'
              : 'NET_PROFIT_ATTRIBUTABLE_TO_OWNERS is imputed; the qualification policy refuses imputed observations.',
          );
        }
        if (!usable(earnings, 'NET_PROFIT_ATTRIBUTABLE_TO_OWNERS')) {
          return blocked(`NET_PROFIT_ATTRIBUTABLE_TO_OWNERS is not present as a finite number in ${view.periodEnd}.`);
        }
        const earningsValue = earnings.value as number;
        if (earningsValue === 0) {
          return refuse('DERIVATION_BLOCKED', 'FIELD_ZERO_DENOMINATOR', `${derivationId} divides by NET_PROFIT_ATTRIBUTABLE_TO_OWNERS, which is zero.`);
        }
        if (earningsValue < 0) {
          return refuse(
            'DERIVATION_BLOCKED',
            'FIELD_NEGATIVE_BASE',
            `${derivationId} refuses negative earnings (${earningsValue}); a loss-making issuer has no meaningful P/E multiple and the ratio is never inverted.`,
          );
        }
        return finish(
          marketCap / earningsValue,
          'TIMES',
          `(price ${priceValue} @ ${priceAsOf} × SHARES_OUTSTANDING ${sharesValue} = ${marketCap}) ÷ NET_PROFIT_ATTRIBUTABLE_TO_OWNERS ${earningsValue} at ${view.periodEnd}.`,
          shares,
        );
      }

      const ocf = input('OPERATING_CASH_FLOW');
      const capex = input('CAPITAL_EXPENDITURE');
      snapshotOf('OPERATING_CASH_FLOW', ocf);
      snapshotOf('CAPITAL_EXPENDITURE', capex);
      const ocfRefusal = observationRefusal(ocf, this.context.policy);
      if (ocfRefusal !== null) {
        return refuse(
          ocfRefusal === 'FIELD_NIL_NOT_ZERO' ? 'NIL_NOT_ZERO' : 'INVALID',
          ocfRefusal,
          ocfRefusal === 'FIELD_NIL_NOT_ZERO'
            ? 'OPERATING_CASH_FLOW is declared nil; a nil is not a cash-flow figure.'
            : 'OPERATING_CASH_FLOW is imputed; the qualification policy refuses imputed observations.',
        );
      }
      if (!usable(ocf, 'OPERATING_CASH_FLOW')) {
        return blocked(`OPERATING_CASH_FLOW is not present as a finite number in ${view.periodEnd}.`);
      }
      if (!usable(capex, 'CAPITAL_EXPENDITURE')) {
        return blocked(`CAPITAL_EXPENDITURE is not present as a finite number in ${view.periodEnd}; absence is never zero.`);
      }
      let freeCashFlow = (ocf.value as number) - (capex.value as number);
      let leaseNote = '';

      if (derivationId === 'TELECOM_FCF_YIELD_MCAP_PCT') {
        const lease = input('LEASE_PRINCIPAL_PAID');
        snapshotOf('LEASE_PRINCIPAL_PAID', lease);
        const leaseRefusal = observationRefusal(lease, this.context.policy);
        if (leaseRefusal !== null) {
          return refuse(
            leaseRefusal === 'FIELD_NIL_NOT_ZERO' ? 'NIL_NOT_ZERO' : 'INVALID',
            leaseRefusal,
            leaseRefusal === 'FIELD_NIL_NOT_ZERO'
              ? 'LEASE_PRINCIPAL_PAID is declared nil; a nil repayment is not zero and is not assumed.'
              : 'LEASE_PRINCIPAL_PAID is imputed; the qualification policy refuses imputed observations.',
          );
        }
        if (!usable(lease, 'LEASE_PRINCIPAL_PAID')) {
          return blocked(`LEASE_PRINCIPAL_PAID is not present as a finite number in ${view.periodEnd}; the Ind AS 116 principal outflow is deducted, never assumed to be zero.`);
        }
        freeCashFlow -= lease.value as number;
        leaseNote = ` − LEASE_PRINCIPAL_PAID ${lease.value}`;
      }

      return finish(
        (100 * freeCashFlow) / marketCap,
        'PERCENT',
        `100 × (OPERATING_CASH_FLOW ${ocf.value} − CAPITAL_EXPENDITURE ${capex.value}${leaseNote} = ${freeCashFlow}) ÷ market capitalisation ${marketCap} (price ${priceValue} @ ${priceAsOf} × SHARES_OUTSTANDING ${sharesValue}) at ${view.periodEnd}; a negative numerator is preserved and never floored.`,
        ocf,
      );
    }

    if (derivationId === 'FFO_TO_GROSS_DEBT_PCT') {
      if (view.statementScope !== 'CONSOLIDATED') {
        return refuse('SCOPE_MISMATCH', 'FIELD_SCOPE_MISMATCH', `${derivationId} requires CONSOLIDATED scope (found ${view.statementScope}).`);
      }
      const datasetSchema = assertSupportedDatasetSchema(this.content.datasetSchema);
      const smuggled = smuggleProbeV6(datasetSchema, view.values);
      if (smuggled.length > 0) {
        return refuse(
          'UNSUPPORTED',
          'FIELD_SOURCE_UNSUPPORTED',
          `${smuggled.join(', ')} introduced in dataset schema V6 but this dataset declares ${datasetSchema}.`,
        );
      }
      const age = daysBetween(view.periodEnd, this.context.asOf);
      if (age === null) {
        return refuse('INVALID', 'FIELD_PERIOD_MISMATCH', `The period end '${view.periodEnd}' is not a usable ISO date.`);
      }
      if (age < 0) {
        return refuse('INVALID', 'FIELD_OBSERVED_IN_FUTURE', `The period end ${view.periodEnd} is after the evaluation clock ${this.context.asOf}.`);
      }
      const pnlLimit = this.freshnessLimitDays(view, this.context.policy.pnlFreshnessDays);
      const pnlAnchorAge = this.freshnessAgeDays(view) ?? age;
      if (pnlAnchorAge > pnlLimit) {
        return refuse(
          'STALE',
          'FIELD_STALE',
          `${derivationId} period end ${view.periodEnd} is ${pnlAnchorAge} days before ${this.context.asOf}; the P&L window is ${pnlLimit} days.`,
        );
      }

      const ocfBeforeWc = input('OCF_BEFORE_WORKING_CAPITAL');
      const taxPaid = input('INCOME_TAX_PAID');
      const interestPaid = input('INTEREST_PAID');
      snapshotOf('OCF_BEFORE_WORKING_CAPITAL', ocfBeforeWc);
      snapshotOf('INCOME_TAX_PAID', taxPaid);
      snapshotOf('INTEREST_PAID', interestPaid);

      const missingInputs = [
        ...(usable(ocfBeforeWc, 'OCF_BEFORE_WORKING_CAPITAL') ? [] : ['OCF_BEFORE_WORKING_CAPITAL']),
        ...(usable(taxPaid, 'INCOME_TAX_PAID') ? [] : ['INCOME_TAX_PAID']),
        ...(usable(interestPaid, 'INTEREST_PAID') ? [] : ['INTEREST_PAID']),
      ];
      if (missingInputs.length > 0) {
        return blocked(`input(s) ${missingInputs.join(', ')} are not present as numbers in ${view.periodEnd}.`);
      }

      const structure = this.structure();
      if (structure === null) return blocked('the W07 capital-structure block could not be built from this dataset.');
      const grossDebt = structure.grossDebt;
      components.push(snapshotObservation('GROSS_DEBT', grossDebt));

      if (grossDebt.presence === 'NOT_COMPUTABLE' && grossDebt.reason === 'PERIOD_MISMATCH') {
        return refuse(
          'PERIOD_MISMATCH',
          'FIELD_PERIOD_MISMATCH',
          `W07 gross-debt components span incompatible balance-sheet instants (${grossDebt.note ?? 'mixed period ends'}) while ${derivationId} requires ${view.periodEnd}.`,
          { ...EMPTY_EVIDENCE, periodEnd: view.periodEnd, statementScope: view.statementScope, basis: 'DERIVED', presence: grossDebt.presence, reason: grossDebt.reason, components },
        );
      }
      if (grossDebt.presence !== 'PRESENT' || !isFiniteNumber(grossDebt.value)) {
        return refuse(
          'DERIVATION_BLOCKED',
          'FIELD_DERIVATION_INPUT_MISSING',
          `The W07 gross-debt aggregate is ${grossDebt.presence}${grossDebt.reason === undefined ? '' : ` (${grossDebt.reason})`}; absence is never zero, and net debt is not substituted. ${grossDebt.note ?? ''}`.trim(),
          { ...EMPTY_EVIDENCE, periodEnd: view.periodEnd, statementScope: view.statementScope, basis: 'DERIVED', presence: grossDebt.presence, reason: grossDebt.reason ?? null, components },
        );
      }
      const debtInstants = ['shortTermBorrowings', 'currentMaturities', 'longTermBorrowings', 'leaseLiabilities'].map(
        (name) => structure.components[name]?.periodEnd ?? null,
      );
      const debtInstant = new Set(debtInstants).size === 1 ? debtInstants[0] ?? null : null;
      if (debtInstant !== view.periodEnd) {
        return refuse(
          'PERIOD_MISMATCH',
          'FIELD_PERIOD_MISMATCH',
          `The gross-debt aggregate is evidenced at ${debtInstant ?? 'no single balance-sheet instant'} while ${derivationId} is for ${view.periodEnd}; the W07 one-instant rule refuses to mix balance sheets.`,
          { ...EMPTY_EVIDENCE, periodEnd: view.periodEnd, statementScope: view.statementScope, basis: 'DERIVED', presence: grossDebt.presence, reason: grossDebt.reason ?? null, components },
        );
      }

      const grossDebtValue = grossDebt.value as number;
      const fundsFromOperations =
        (ocfBeforeWc.value as number) - (taxPaid.value as number) - (interestPaid.value as number);
      if (grossDebtValue === 0) {
        return refuse(
          'DERIVATION_BLOCKED',
          'FIELD_ZERO_DENOMINATOR',
          `${derivationId} refuses GROSS_DEBT = 0 at ${view.periodEnd}: a debt-free issuer is not a 90-score capital-efficiency case.`,
        );
      }
      if (grossDebtValue < 0) {
        return refuse('DERIVATION_BLOCKED', 'FIELD_NEGATIVE_BASE', `${derivationId} divides by negative W07 GROSS_DEBT (${grossDebtValue}).`);
      }

      return finish(
        (100 * fundsFromOperations) / grossDebtValue,
        'PERCENT',
        `100 × (OCF_BEFORE_WORKING_CAPITAL ${ocfBeforeWc.value} − INCOME_TAX_PAID ${taxPaid.value} − INTEREST_PAID ${interestPaid.value} = ${fundsFromOperations}) ÷ W07 GROSS_DEBT ${grossDebtValue} at ${view.periodEnd}. ${grossDebt.note ?? ''}`.trim(),
        ocfBeforeWc,
      );
    }

    if (derivationId === 'IN_ORDER_GROWTH_YOY_PCT') {
      if (view.statementScope !== 'CONSOLIDATED') {
        return refuse('SCOPE_MISMATCH', 'FIELD_SCOPE_MISMATCH', `${derivationId} requires CONSOLIDATED scope (found ${view.statementScope}).`);
      }
      const datasetSchema = assertSupportedDatasetSchema(this.content.datasetSchema);
      const smuggled = smuggleProbeV6(datasetSchema, view.values);
      if (smuggled.length > 0) {
        return refuse(
          'UNSUPPORTED',
          'FIELD_SOURCE_UNSUPPORTED',
          `${smuggled.join(', ')} introduced in dataset schema V6 but this dataset declares ${datasetSchema}.`,
        );
      }
      const intake = input('IN_ORDER_INTAKE');
      snapshotOf('IN_ORDER_INTAKE', intake);
      if (!usable(intake, 'IN_ORDER_INTAKE')) {
        return blocked(`IN_ORDER_INTAKE is not present as a number in ${view.periodEnd}.`);
      }
      if (view.periodType !== 'ANNUAL') {
        return blocked(`IN_ORDER_INTAKE_YOY_PCT compares consecutive annual periods, and the selected target is ${view.periodType} ${view.periodEnd}; an annual prior is not a like-for-like base for a shorter period.`);
      }
      const previous = prior;
      if (previous === null) return blocked(`no prior annual period is available for ${view.periodEnd}.`);
      const previousIntake = periodObservation(previous, 'IN_ORDER_INTAKE');
      snapshotOf('IN_ORDER_INTAKE', previousIntake);
      if (previous.fiscalYear !== view.fiscalYear - 1) {
        return blocked(`the prior annual period ends ${previous.periodEnd} (FY${previous.fiscalYear}), which is not the immediately preceding fiscal year of FY${view.fiscalYear}.`);
      }
      if (previous.statementScope !== view.statementScope) {
        return refuse('SCOPE_MISMATCH', 'FIELD_SCOPE_MISMATCH', `${derivationId} would mix ${view.statementScope} and ${previous.statementScope} periods.`);
      }
      if (!usable(previousIntake, 'IN_ORDER_INTAKE')) {
        return blocked(`prior-period order intake (${previous.periodEnd}) is not present as a number.`);
      }
      const previousValue = previousIntake.value as number;
      if (previousValue === 0) {
        return refuse('DERIVATION_BLOCKED', 'FIELD_ZERO_DENOMINATOR', `${derivationId} divides by prior order intake, which is reported as zero.`);
      }
      if (previousValue < 0) {
        return refuse('DERIVATION_BLOCKED', 'FIELD_NEGATIVE_BASE', `${derivationId} divides by a negative prior order-intake base (${previousValue}).`);
      }
      const growth = (100 * ((intake.value as number) - previousValue)) / previousValue;
      return finish(
        growth,
        'PERCENT',
        `100 × (IN_ORDER_INTAKE ${intake.value} − ${previousValue}) ÷ ${previousValue} across ${previous.periodEnd} → ${view.periodEnd} on the approved intake basis (binding value, net of cancellations, consolidated).`,
        intake,
      );
    }

    if (derivationId === 'PROJECT_RISK_EXPOSURE_PCT') {
      if (view.statementScope !== 'CONSOLIDATED') {
        return refuse('SCOPE_MISMATCH', 'FIELD_SCOPE_MISMATCH', `${derivationId} requires CONSOLIDATED scope (found ${view.statementScope}).`);
      }
      const datasetSchema = assertSupportedDatasetSchema(this.content.datasetSchema);
      const smuggled = smuggleProbeV6(datasetSchema, view.values);
      if (smuggled.length > 0) {
        return refuse(
          'UNSUPPORTED',
          'FIELD_SOURCE_UNSUPPORTED',
          `${smuggled.join(', ')} introduced in dataset schema V6 but this dataset declares ${datasetSchema}.`,
        );
      }
      const unbilled = input('CONTRACT_ASSETS_UNBILLED');
      const revenue = input('REVENUE_FROM_OPERATIONS');
      snapshotOf('CONTRACT_ASSETS_UNBILLED', unbilled);
      snapshotOf('REVENUE_FROM_OPERATIONS', revenue);
      const missingInputs = [
        ...(usable(unbilled, 'CONTRACT_ASSETS_UNBILLED') ? [] : ['CONTRACT_ASSETS_UNBILLED']),
        ...(usable(revenue, 'REVENUE_FROM_OPERATIONS') ? [] : ['REVENUE_FROM_OPERATIONS']),
      ];
      if (missingInputs.length > 0) {
        return blocked(`input(s) ${missingInputs.join(', ')} are not present as numbers in ${view.periodEnd}.`);
      }
      const revenueValue = revenue.value as number;
      if (revenueValue === 0) {
        return refuse('DERIVATION_BLOCKED', 'FIELD_ZERO_DENOMINATOR', `${derivationId} divides by REVENUE_FROM_OPERATIONS, which is zero.`);
      }
      if (revenueValue < 0) {
        return refuse('DERIVATION_BLOCKED', 'FIELD_NEGATIVE_BASE', `${derivationId} divides by negative REVENUE_FROM_OPERATIONS (${revenueValue}).`);
      }
      return finish(
        (100 * (unbilled.value as number)) / revenueValue,
        'PERCENT',
        `100 × CONTRACT_ASSETS_UNBILLED ${unbilled.value} ÷ REVENUE_FROM_OPERATIONS ${revenueValue} at ${view.periodEnd}; the unbilled subset is taken as disclosed and never inferred from total contract assets.`,
        unbilled,
      );
    }

    if (derivationId === 'RD_INTENSITY_PCT') {
      if (view.statementScope !== 'CONSOLIDATED') {
        return refuse('SCOPE_MISMATCH', 'FIELD_SCOPE_MISMATCH', `${derivationId} requires CONSOLIDATED scope (found ${view.statementScope}).`);
      }
      const pnlAge = daysBetween(view.periodEnd, this.context.asOf);
      if (pnlAge === null) {
        return refuse('INVALID', 'FIELD_PERIOD_MISMATCH', `The period end '${view.periodEnd}' is not a usable ISO date.`);
      }
      if (pnlAge < 0) {
        return refuse('INVALID', 'FIELD_OBSERVED_IN_FUTURE', `The period end ${view.periodEnd} is after the evaluation clock ${this.context.asOf}.`);
      }
      const pnlLimit = this.freshnessLimitDays(view, this.context.policy.pnlFreshnessDays);
      const pnlAnchorAge = this.freshnessAgeDays(view) ?? pnlAge;
      if (pnlAnchorAge > pnlLimit) {
        return refuse(
          'STALE',
          'FIELD_STALE',
          `R&D / revenue period end ${view.periodEnd} is ${pnlAnchorAge} days before ${this.context.asOf}; the P&L window is ${pnlLimit} days.`,
        );
      }

      const datasetSchema = assertSupportedDatasetSchema(this.content.datasetSchema);
      const smuggledRd = ITEMS_INTRODUCED_BY_V5.filter(
        (item) =>
          (item === 'RD_EXPENSE_RECOGNISED' || item === 'RD_DEVELOPMENT_CAPITALISED') &&
          !itemsPermittedBy(datasetSchema).includes(item) &&
          view.values[item] !== undefined,
      );
      if (smuggledRd.length > 0) {
        return refuse(
          'UNSUPPORTED',
          'FIELD_SOURCE_UNSUPPORTED',
          `${smuggledRd.join(', ')} introduced in dataset schema V5 but this dataset declares ${datasetSchema}.`,
        );
      }

      const rdExp = input('RD_EXPENSE_RECOGNISED');
      const rdCap = input('RD_DEVELOPMENT_CAPITALISED');
      const revenue = input('REVENUE_FROM_OPERATIONS');
      snapshotOf('RD_EXPENSE_RECOGNISED', rdExp);
      snapshotOf('RD_DEVELOPMENT_CAPITALISED', rdCap);
      snapshotOf('REVENUE_FROM_OPERATIONS', revenue);

      const resolveRdTerm = (
        obs: NumericObservation,
        item: 'RD_EXPENSE_RECOGNISED' | 'RD_DEVELOPMENT_CAPITALISED',
        expectedSection: 'PNL' | 'CF',
        expectedClass: 'EXPENSES' | 'CASH_FLOW',
      ): { readonly ok: true; readonly value: number; readonly label: string } | { readonly ok: false; readonly resolution: Resolution } => {
        if (obs.presence === 'MISSING') {
          return {
            ok: false,
            resolution: blocked(`${item} is not present in ${view.periodEnd}; omitted R&D disclosures are never silently coerced to zero.`),
          };
        }
        if ((obs.presence === 'IMPUTED' || obs.basis === 'IMPUTED') && !this.context.policy.allowImputedObservations) {
          return {
            ok: false,
            resolution: refuse('INVALID', 'FIELD_IMPUTED_NOT_PERMITTED', `${item} is imputed; the qualification policy refuses imputed observations.`),
          };
        }
        if (obs.presence === 'NIL_BY_DISCLOSURE') {
          if (!requiresBoundNil(datasetSchema) || obs.nilBinding === undefined) {
            return {
              ok: false,
              resolution: refuse(
                'NIL_NOT_ZERO',
                'FIELD_NIL_NOT_ZERO',
                `${item} carries an unbound NIL_BY_DISCLOSURE; only a filed figure or verified bound ${expectedSection}/${expectedClass} nil resolves to 0.`,
              ),
            };
          }
          if (obs.nilBinding.section !== expectedSection || obs.nilBinding.class !== expectedClass) {
            return {
              ok: false,
              resolution: refuse(
                'NIL_NOT_ZERO',
                'FIELD_NIL_NOT_ZERO',
                `${item} nilBinding (${obs.nilBinding.section}/${obs.nilBinding.class}) does not bind ${expectedSection}/${expectedClass}.`,
              ),
            };
          }
          return { ok: true, value: 0, label: `bound NIL (${expectedSection}/${expectedClass} -> 0)` };
        }
        if (obs.presence === 'PRESENT' && isFiniteNumber(obs.value)) {
          if (obs.value < 0) {
            return {
              ok: false,
              resolution: refuse('DERIVATION_BLOCKED', 'FIELD_NEGATIVE_BASE', `${item} is negative (${obs.value}); the line item is a positive magnitude.`),
            };
          }
          return { ok: true, value: obs.value, label: `filed ${obs.value}` };
        }
        return {
          ok: false,
          resolution: blocked(`${item} has presence ${obs.presence}; only PRESENT or bound NIL_BY_DISCLOSURE is accepted.`),
        };
      };

      const expResolved = resolveRdTerm(rdExp, 'RD_EXPENSE_RECOGNISED', 'PNL', 'EXPENSES');
      if (!expResolved.ok) return expResolved.resolution;
      const capResolved = resolveRdTerm(rdCap, 'RD_DEVELOPMENT_CAPITALISED', 'CF', 'CASH_FLOW');
      if (!capResolved.ok) return capResolved.resolution;

      const revRefusal = observationRefusal(revenue, this.context.policy);
      if (revRefusal !== null) {
        return refuse(
          revRefusal === 'FIELD_NIL_NOT_ZERO' ? 'NIL_NOT_ZERO' : 'INVALID',
          revRefusal,
          revRefusal === 'FIELD_NIL_NOT_ZERO'
            ? 'REVENUE_FROM_OPERATIONS is declared nil; a nil revenue is not a denominator.'
            : 'REVENUE_FROM_OPERATIONS is imputed; the qualification policy refuses imputed observations.',
        );
      }
      if (!usable(revenue, 'REVENUE_FROM_OPERATIONS')) {
        return blocked(`REVENUE_FROM_OPERATIONS is not present as a finite number in ${view.periodEnd}.`);
      }
      const revenueValue = revenue.value as number;
      if (revenueValue === 0) {
        return refuse('DERIVATION_BLOCKED', 'FIELD_ZERO_DENOMINATOR', `${derivationId} divides by REVENUE_FROM_OPERATIONS, which is zero.`);
      }
      if (revenueValue < 0) {
        return refuse('DERIVATION_BLOCKED', 'FIELD_NEGATIVE_BASE', `${derivationId} divides by negative REVENUE_FROM_OPERATIONS (${revenueValue}).`);
      }

      const totalRd = expResolved.value + capResolved.value;
      return finish(
        (100 * totalRd) / revenueValue,
        'PERCENT',
        `100 × (RD_EXPENSE_RECOGNISED [${expResolved.label}] + RD_DEVELOPMENT_CAPITALISED [${capResolved.label}] = ${totalRd}) ÷ REVENUE_FROM_OPERATIONS (${revenueValue}) at ${view.periodEnd}.`,
        rdExp,
      );
    }

    // ---- W11-DB (Batch 5 methodology; owner-approved 2026-12-04) ----------------
    if (derivationId === 'RECEIVABLE_DAYS') {
      const receivables = input('TRADE_RECEIVABLES');
      const revenue = input('REVENUE_FROM_OPERATIONS');
      snapshotOf('TRADE_RECEIVABLES', receivables);
      snapshotOf('REVENUE_FROM_OPERATIONS', revenue);
      if (!usable(receivables, 'TRADE_RECEIVABLES')) {
        return blocked(`trade receivables are not present as a number in ${view.periodEnd}; a missing balance is never nil receivables.`);
      }
      if (!usable(revenue, 'REVENUE_FROM_OPERATIONS')) {
        return blocked(`revenue from operations is not present as a number in ${view.periodEnd}.`);
      }
      const revenueValue = revenue.value as number;
      if (revenueValue === 0) return refuse('DERIVATION_BLOCKED', 'FIELD_ZERO_DENOMINATOR', `${derivationId} divides by revenue from operations, which is zero.`);
      if (revenueValue < 0) return refuse('DERIVATION_BLOCKED', 'FIELD_NEGATIVE_BASE', `${derivationId} divides by a negative revenue base (${revenueValue}).`);
      if ((receivables.value as number) < 0) {
        return refuse('DERIVATION_BLOCKED', 'FIELD_NEGATIVE_BASE', `trade receivables are negative (${receivables.value}); the line item is a positive magnitude.`);
      }
      return finish(
        (365 * (receivables.value as number)) / revenueValue,
        'DAYS',
        `365 × trade receivables (${receivables.value}) ÷ revenue from operations (${revenueValue}) at ${view.periodEnd}; closing-balance numerator is a declared deviation.`,
        receivables,
      );
    }

    if (derivationId === 'ROIC_PCT') {
      if (view.statementScope !== 'CONSOLIDATED') {
        return refuse('SCOPE_MISMATCH', 'FIELD_SCOPE_MISMATCH', `${derivationId} requires CONSOLIDATED scope (found ${view.statementScope}).`);
      }
      const pbt = input('PROFIT_BEFORE_TAX');
      const finance = input('FINANCE_COSTS');
      const tax = input('TAX_EXPENSE');
      const equity = input('TOTAL_EQUITY');
      const cash = input('CASH_AND_CASH_EQUIVALENTS');
      snapshotOf('PROFIT_BEFORE_TAX', pbt);
      snapshotOf('FINANCE_COSTS', finance);
      snapshotOf('TAX_EXPENSE', tax);
      snapshotOf('TOTAL_EQUITY', equity);
      snapshotOf('CASH_AND_CASH_EQUIVALENTS', cash);
      for (const [item, obs] of [
        ['PROFIT_BEFORE_TAX', pbt],
        ['FINANCE_COSTS', finance],
        ['TAX_EXPENSE', tax],
        ['TOTAL_EQUITY', equity],
        ['CASH_AND_CASH_EQUIVALENTS', cash],
      ] as const) {
        if (observationRefusal(obs, this.context.policy) === 'FIELD_IMPUTED_NOT_PERMITTED') {
          return refuse('INVALID', 'FIELD_IMPUTED_NOT_PERMITTED', `${item} is imputed; the qualification policy refuses imputed observations.`);
        }
      }
      if (!usable(pbt, 'PROFIT_BEFORE_TAX')) return blocked(`profit before tax is not present as a number in ${view.periodEnd}.`);
      if (!usable(finance, 'FINANCE_COSTS')) return blocked(`finance costs are not present as a number in ${view.periodEnd}; a missing charge is never zero.`);
      if (!usable(tax, 'TAX_EXPENSE')) return blocked(`tax expense is not present as a number in ${view.periodEnd}; a missing charge is never zero.`);
      if (!usable(equity, 'TOTAL_EQUITY')) return blocked(`total equity is not present as a number in ${view.periodEnd}.`);
      if (!usable(cash, 'CASH_AND_CASH_EQUIVALENTS')) return blocked(`cash and cash equivalents are not present as a number in ${view.periodEnd}; absence is never zero cash.`);

      const pbtValue = pbt.value as number;
      if (pbtValue === 0) return refuse('DERIVATION_BLOCKED', 'FIELD_ZERO_DENOMINATOR', `${derivationId} divides by profit before tax to read the effective rate, and that base is zero.`);
      if (pbtValue < 0) {
        return refuse(
          'DERIVATION_BLOCKED',
          'FIELD_NEGATIVE_BASE',
          `${derivationId} refuses a negative profit-before-tax base (${pbtValue}): NOPAT measured on a loss is not a return on capital, and no statutory-rate fallback is authorised.`,
        );
      }
      const effectiveRate = (tax.value as number) / pbtValue;
      if (!isFiniteNumber(effectiveRate) || effectiveRate < 0 || effectiveRate > 1) {
        return refuse(
          'INVALID',
          'FIELD_OUT_OF_RANGE',
          `the effective tax rate (${round6(effectiveRate)}) implied by TAX_EXPENSE ÷ PROFIT_BEFORE_TAX at ${view.periodEnd} is outside [0, 1]; the ruling authorises no statutory fallback.`,
        );
      }

      const structure = this.structure();
      if (structure === null) return blocked('the W07 capital-structure block could not be built from this dataset.');
      const grossDebt = structure.grossDebt;
      components.push(snapshotObservation('GROSS_DEBT', grossDebt));
      if (grossDebt.presence !== 'PRESENT' || !isFiniteNumber(grossDebt.value)) {
        return refuse(
          'DERIVATION_BLOCKED',
          'FIELD_DERIVATION_INPUT_MISSING',
          `the W07 gross-debt aggregate is ${grossDebt.presence}${grossDebt.reason === undefined ? '' : ` (${grossDebt.reason})`}; absence is never zero and net debt is not substituted. ${grossDebt.note ?? ''}`.trim(),
          { ...EMPTY_EVIDENCE, periodEnd: view.periodEnd, statementScope: view.statementScope, basis: 'DERIVED', presence: grossDebt.presence, reason: grossDebt.reason ?? null, components },
        );
      }

      const investedCapital = (equity.value as number) + (grossDebt.value as number) - (cash.value as number);
      if (investedCapital <= 0) {
        return refuse(
          'DERIVATION_BLOCKED',
          investedCapital === 0 ? 'FIELD_ZERO_DENOMINATOR' : 'FIELD_NEGATIVE_BASE',
          `${derivationId} divides by invested capital (TOTAL_EQUITY ${equity.value} + GROSS_DEBT ${grossDebt.value} − CASH ${cash.value} = ${round6(investedCapital)}), which is ${investedCapital === 0 ? 'zero' : 'negative'}.`,
        );
      }
      const ebit = pbtValue + (finance.value as number);
      const nopat = ebit * (1 - effectiveRate);
      return finish(
        (100 * nopat) / investedCapital,
        'PERCENT',
        `100 × NOPAT (EBIT ${round6(ebit)} × (1 − effective rate ${round6(effectiveRate)})) ÷ invested capital (${round6(investedCapital)}) at ${view.periodEnd}; closing balances and no CURRENT_INVESTMENTS deduction are declared deviations.`,
        pbt,
      );
    }

    if (derivationId === 'MARGIN_RESILIENCE_INDEX') {
      if (view.statementScope !== 'CONSOLIDATED') {
        return refuse('SCOPE_MISMATCH', 'FIELD_SCOPE_MISMATCH', `${derivationId} requires CONSOLIDATED scope (found ${view.statementScope}).`);
      }
      const annual = (this.series?.annual ?? [])
        .filter((period) => period.statementScope === 'CONSOLIDATED' && period.periodEnd <= view.periodEnd)
        .slice()
        .sort((a, b) => (a.periodEnd < b.periodEnd ? 1 : a.periodEnd > b.periodEnd ? -1 : 0))
        .slice(0, 5);
      if (!annual.some((period) => period.periodEnd === view.periodEnd)) {
        return blocked(`the target period ${view.periodEnd} is not in the consolidated annual series.`);
      }
      for (let i = 1; i < annual.length; i += 1) {
        if (annual[i - 1].fiscalYear - annual[i].fiscalYear !== 1) {
          return refuse(
            'PERIOD_MISMATCH',
            'FIELD_PERIOD_MISMATCH',
            `the annual series ${annual.map((p) => `FY${p.fiscalYear}`).join(', ')} is not consecutive; a stability index over a gapped series is not the approved measurement.`,
          );
        }
      }
      const margins: number[] = [];
      for (const period of annual) {
        const ebitda = periodObservation(period, 'EBITDA');
        const revenue = periodObservation(period, 'REVENUE_FROM_OPERATIONS');
        snapshotOf('EBITDA', ebitda);
        snapshotOf('REVENUE_FROM_OPERATIONS', revenue);
        if (!usable(ebitda, 'EBITDA')) return blocked(`EBITDA is not present as a number in ${period.periodEnd}.`);
        if (!usable(revenue, 'REVENUE_FROM_OPERATIONS')) return blocked(`revenue from operations is not present as a number in ${period.periodEnd}.`);
        const revenueValue = revenue.value as number;
        if (revenueValue === 0) return refuse('DERIVATION_BLOCKED', 'FIELD_ZERO_DENOMINATOR', `${derivationId} divides by revenue from operations in ${period.periodEnd}, which is zero.`);
        if (revenueValue < 0) return refuse('DERIVATION_BLOCKED', 'FIELD_NEGATIVE_BASE', `${derivationId} divides by a negative revenue base in ${period.periodEnd} (${revenueValue}).`);
        margins.push((100 * (ebitda.value as number)) / revenueValue);
      }
      if (margins.length < 3) {
        return refuse(
          'DERIVATION_BLOCKED',
          'FIELD_DERIVATION_INPUT_MISSING',
          `${derivationId} needs at least three consecutive annual consolidated periods and ${margins.length} are available; the index is refused rather than computed on a shorter window.`,
        );
      }
      const mean = margins.reduce((a, b) => a + b, 0) / margins.length;
      if (mean <= 0) {
        return refuse(
          'DERIVATION_BLOCKED',
          'FIELD_NEGATIVE_BASE',
          `the mean EBITDA margin over ${margins.length} periods is ${round6(mean)}%; an index relative to a non-positive mean margin is undefined.`,
        );
      }
      const variance = margins.reduce((a, b) => a + (b - mean) ** 2, 0) / margins.length;
      const index = Math.min(1, Math.max(0, 1 - Math.sqrt(variance) / mean));
      return finish(
        index,
        'INDEX',
        `1 − population deviation (${round6(Math.sqrt(variance))}) ÷ mean EBITDA margin (${round6(mean)}%) over ${margins.length} consecutive periods ending ${view.periodEnd}, clamped to [0, 1].`,
        periodObservation(view, 'EBITDA'),
      );
    }

    // CAPEX_TO_REVENUE_PCT
    const capex = input('CAPITAL_EXPENDITURE');
    const revenue = input('REVENUE_FROM_OPERATIONS');
    snapshotOf('CAPITAL_EXPENDITURE', capex);
    snapshotOf('REVENUE_FROM_OPERATIONS', revenue);
    if (!usable(capex, 'CAPITAL_EXPENDITURE')) return blocked(`capital expenditure is not present as a number in ${view.periodEnd}; a missing capex is not nil capex.`);
    if (!usable(revenue, 'REVENUE_FROM_OPERATIONS')) return blocked(`revenue from operations is not present as a number in ${view.periodEnd}.`);
    const revenueValue = revenue.value as number;
    if (revenueValue === 0) return refuse('DERIVATION_BLOCKED', 'FIELD_ZERO_DENOMINATOR', `${derivationId} divides by revenue, which is zero.`);
    if (revenueValue < 0) return refuse('DERIVATION_BLOCKED', 'FIELD_NEGATIVE_BASE', `${derivationId} divides by a negative revenue base (${revenueValue}).`);
    if ((capex.value as number) < 0) return refuse('DERIVATION_BLOCKED', 'FIELD_NEGATIVE_BASE', `capital expenditure is negative (${capex.value}); the line item is a positive magnitude.`);
    return finish((100 * (capex.value as number)) / revenueValue, 'PERCENT', `100 × capex (${capex.value}) ÷ revenue (${revenueValue}) at ${view.periodEnd}.`, capex);
  }

  private structure(): CapitalStructure | null {
    if (this.capitalStructureBuilt) return this.capitalStructure;
    this.capitalStructureBuilt = true;
    if (this.series === null) return null;
    this.capitalStructure = buildCapitalStructure(this.series, {
      asOf: this.context.asOf,
      ...(this.content.datasetSchema === undefined ? {} : { datasetSchema: this.content.datasetSchema }),
    });
    return this.capitalStructure;
  }
}

/** Case/separator normalisation used by selector fields. Exact vocabulary membership only. */
export function normaliseClassification(raw: string | null): string | null {
  if (raw === null) return null;
  const normalised = raw
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return normalised === '' ? null : normalised;
}

/** Turn a resolution into the published field record. */
export function fieldQualification(mapping: FieldMapping, resolution: Resolution): FieldQualification {
  return Object.freeze({
    engineId: mapping.engineId,
    field: mapping.field,
    label: mapping.label,
    requirement: mapping.requirement,
    status: mapping.status,
    transformation: mapping.transformation,
    outcome: resolution.outcome,
    value: resolution.value,
    unit: resolution.unit,
    codes: Object.freeze([...resolution.codes]),
    evidence: resolution.evidence,
    note: resolution.note,
    // The waiver binding is republished only when a waiver actually applied, so unwaived payloads are
    // byte-identical to their pre-waiver form.
    ...(resolution.waiver === undefined ? {} : { waiver: resolution.waiver }),
  });
}
