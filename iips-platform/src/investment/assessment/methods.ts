/**
 * IID-2 — valuation methods (`valuation-policy/1.0.0`).
 *
 * One function per method family, each returning a `ValuationMethodResult` that carries its own formula id,
 * version, inputs (as observations, with presence), assumptions, and per-share conversion. Nothing here
 * substitutes a zero for a missing input: a method whose mandatory input is absent is `applicable: false`
 * with a named reason, and a method whose arithmetic cannot complete produces `output: null` rather than a
 * plausible-looking number (AC-2.1).
 *
 * Engine v1 implements the seven families below. The remaining families in the design's method table are
 * reported as `applicable: false` with `METHOD_NOT_IMPLEMENTED_IN_ENGINE_V1` — a named gap, never a silent
 * omission — and no assessment claims a valuation from a family that did not run.
 */
import type { LineItemId } from '../contracts/lineItems';
import type { MetricId, OperatingMetricRecord, SectorName } from '../contracts/operatingMetrics';
import { satisfiesMinimumSourceClass } from '../contracts/operatingMetrics';
import type { NumericObservation } from '../contracts/observation';
import { missing, notComputable, present } from '../contracts/observation';
import type { MethodId, MethodRequirement, MethodRole } from '../coverage/methodMatrix';
import { METHOD_MATRIX_NOTE, SECTOR_METHODS } from '../coverage/methodMatrix';
import {
  equityValueFromEnterprise,
  perShare,
} from './capitalStructure';
import { periodObservation } from './periods';
import {
  ROLE_WEIGHTS,
  SECTOR_EXCLUSIONS,
  VALUATION_POLICY,
  type ValuationPolicy,
} from './policy';
import type {
  CapitalStructure,
  DividendDeclaration,
  FinancialPeriodView,
  MethodInput,
  MethodOutput,
  MethodSelection,
  MethodSelectionEntry,
  SeriesSelection,
  ValuationMethodResult,
} from './types';

export interface MethodContext {
  readonly series: SeriesSelection;
  readonly structure: CapitalStructure;
  readonly sector: SectorName;
  readonly sectorSubsegment?: string | null;
  readonly policy: ValuationPolicy;
  readonly wacc: number;
  readonly growth: number;
  readonly metrics: readonly OperatingMetricRecord[];
  readonly dividendDeclarations: readonly DividendDeclaration[];
  /** Deterministic "now" for the assessment; never the wall clock inside a method. */
  readonly generatedAt: string;
}

const DERIVED = { kind: 'DERIVED' as const, ref: 'valuation-methods/1.0.0' };
const FORMULA_VERSION = '1.0.0';

/**
 * `L-042` — Option B: what a method's `basis` label says about the step that comes after it.
 *
 * The label describes ONLY the arithmetic the individual method performed. An enterprise-value method's own
 * arithmetic stops at enterprise value; the conversion to an equity value per share is the published equity
 * bridge's job (`fundamentals.capitalStructure.equityBridge`), and the label says so explicitly.
 *
 * The label deliberately does NOT write the bridge as an equation. `equityValueFromEnterprise` subtracts minority
 * interest and preference capital and adds associates/JV, but each of those terms is CONDITIONAL on the filed
 * capital structure: a term may be present, nil by disclosure, a named policy zero, or unavailable — and when a
 * mandatory term is unavailable the conversion refuses outright rather than substituting. Writing "− net debt"
 * after a multiple made the label look like the whole equation, and it missed the published per-share figure by
 * `minorityInterest / dilutedShares` on an issuer with a minority interest (Infosys, WI-13 defect C). Stating the
 * bridge as unconditional method arithmetic would be the same misrepresentation in the other direction.
 *
 * A method with no enterprise-value step never carries this clause; its label is its own arithmetic.
 */
export const EQUITY_BRIDGE_BASIS_REFERENCE =
  'that enterprise value is subject to the published equity bridge ' +
  '(fundamentals.capitalStructure.equityBridge), whose terms are conditional on the filed capital structure';

/**
 * The label for a method whose arithmetic ends at enterprise value: the base and multiple the method applied, then
 * the pointer to the published bridge. Shared by `EV_EBITDA` and `EV_REVENUE` so the two labels cannot drift apart.
 */
export function enterpriseValueBasis(base: string, multiple: number): string {
  return `${base} × ${multiple} = enterprise value; ${EQUITY_BRIDGE_BASIS_REFERENCE}`;
}

const IMPLEMENTED: ReadonlySet<MethodId> = new Set<MethodId>([
  'DCF_FCFF',
  'RESIDUAL_INCOME',
  'PE_RELATIVE',
  'PB_RELATIVE',
  'EV_EBITDA',
  'EV_REVENUE',
  'DIVIDEND_DISCOUNT',
  'REGULATED_ASSET_BASE',
  'P_AUM',
  'NAV_RESERVES',
  'P_EMBEDDED_VALUE',
  'EV_EBITDAX',
  'EV_SUBSCRIBER',
]);

const CRORE_TO_INR = 1e7;

/* ------------------------------------------------------------------ helpers */

function observationsOf(context: MethodContext, item: LineItemId, limit = 5): NumericObservation[] {
  return context.series.annual.slice(0, limit).map((period) => periodObservation(period, item));
}

function presentValues(observations: readonly NumericObservation[]): number[] {
  return observations.filter((o) => o.presence === 'PRESENT' && o.value !== null).map((o) => o.value as number);
}

function mean(values: readonly number[]): number {
  return values.reduce((sum, value) => sum + value, 0) / values.length;
}

function clamp(value: number, low: number, high: number): number {
  return Math.min(high, Math.max(low, value));
}

function periodEndOf(context: MethodContext, index = 0): string | null {
  return context.series.annual[index]?.periodEnd ?? null;
}

function inputOf(name: string, observation: NumericObservation, role: 'PRIMARY' | 'SECONDARY' = 'PRIMARY'): MethodInput {
  return { name, observation, role };
}

function metricFor(context: MethodContext, metricId: MetricId): OperatingMetricRecord | null {
  const latestPeriod = context.series.annual[0]?.periodEnd ?? null;
      const candidates = context.metrics.filter(
    (record) =>
      record.metricId === metricId &&
      record.validation === 'VALID' &&
      record.observation.presence === 'PRESENT' &&
      (latestPeriod === null || record.periodEnd === latestPeriod) &&
      record.statementScope === context.series.statementScope,
  );
  return candidates.length === 0 ? null : candidates[candidates.length - 1]!;
}

/**
 * Scope-and-period-disclosed lookup for newly implemented sector calculators (`REGULATED_ASSET_BASE`,
 * `P_AUM`, `Materials/NAV_RESERVES`). Prefers an exact match on latest annual period and statement scope;
 * falls back to `STANDALONE` on the latest period (e.g., GERC regulated distribution licences filed
 * standalone inside a consolidated utility), or to the most recent valid period when an issuer's latest
 * annual report has not yet restated that operating metric. Callers MUST record any fallback scope or
 * periodEnd in `assumptions` and the basis string.
 */
function metricForCalculator(context: MethodContext, metricId: MetricId): OperatingMetricRecord | null {
  const exact = metricFor(context, metricId);
  if (exact !== null) return exact;
  const latestPeriod = context.series.annual[0]?.periodEnd ?? null;
  const validPresent = context.metrics.filter(
    (record) =>
      record.metricId === metricId &&
      record.validation === 'VALID' &&
      record.observation.presence === 'PRESENT' &&
      satisfiesMinimumSourceClass(record.sourceClass, 'OPERATOR_ENTERED'),
  );
  if (validPresent.length === 0) return null;
  const samePeriodAnyScope = latestPeriod === null
    ? []
    : validPresent.filter((record) => record.periodEnd === latestPeriod);
  if (samePeriodAnyScope.length > 0) return samePeriodAnyScope[samePeriodAnyScope.length - 1]!;
  const sameScope = validPresent
    .filter((record) => record.statementScope === context.series.statementScope)
    .sort((a, b) => a.periodEnd.localeCompare(b.periodEnd));
  if (sameScope.length > 0) return sameScope[sameScope.length - 1]!;
  const sorted = [...validPresent].sort((a, b) => a.periodEnd.localeCompare(b.periodEnd));
  return sorted[sorted.length - 1]!;
}

/** R-3: a method whose mandatory metrics are absent or unvalidated is inapplicable, with the gap named. */
function metricGap(context: MethodContext, requirement: MethodRequirement): string | null {
  const absent: string[] = [];
  for (const metricId of requirement.metrics) {
    const record = metricFor(context, metricId);
    if (record === null) {
      absent.push(metricId);
      continue;
    }
    if (!satisfiesMinimumSourceClass(record.sourceClass, 'OPERATOR_ENTERED')) absent.push(`${metricId} (source class too weak)`);
  }
  if (absent.length === 0) return null;
  return `MANDATORY_METRIC_MISSING: ${absent.join(', ')}`;
}

function notApplicable(methodId: MethodId, role: MethodRole, reason: string, inputs: readonly MethodInput[] = []): ValuationMethodResult {
  return {
    methodId,
    role,
    applicable: false,
    notApplicableReason: reason,
    output: null,
    inputs,
    assumptions: {},
    allowsImputation: false,
    formulaId: methodId,
    formulaVersion: FORMULA_VERSION,
    evidenceIds: [],
  };
}

function outputFrom(
  low: number | null,
  mid: NumericObservation,
  high: number | null,
  basis: string,
): MethodOutput {
  return {
    perShareLow: low === null ? notComputable(mid.reason ?? 'POLICY_INPUTS_UNAVAILABLE') : present(low, DERIVED, { basis: 'DERIVED' }),
    perShareMid: mid,
    perShareHigh: high === null ? notComputable(mid.reason ?? 'POLICY_INPUTS_UNAVAILABLE') : present(high, DERIVED, { basis: 'DERIVED' }),
    basis,
  };
}

/* ----------------------------------------------------------------- selection */

/** The sector's method selection: considered methods from the IID-0 matrix, exclusions from §A2. */
export function selectMethods(sector: SectorName): MethodSelection {
  const considered: MethodSelectionEntry[] = [];
  for (const requirement of SECTOR_METHODS[sector]) {
    considered.push({ methodId: requirement.methodId, role: requirement.role, reason: requirement.note });
  }
  for (const exclusion of SECTOR_EXCLUSIONS[sector]) {
    considered.push({ methodId: exclusion.methodId, role: 'NOT_APPLICABLE', reason: exclusion.reason });
  }
  return {
    sector,
    considered: considered.sort((a, b) => (a.methodId < b.methodId ? -1 : a.methodId > b.methodId ? 1 : 0)),
    policyVersion: VALUATION_POLICY.version,
  };
}

/** Is this method one the sector may use at all? Excluded ⇒ never, but the reason travels with it. */
function excludedReason(sector: SectorName, methodId: MethodId): string | null {
  const found = SECTOR_EXCLUSIONS[sector].find((exclusion) => exclusion.methodId === methodId);
  return found === undefined ? null : found.reason;
}

/* ------------------------------------------------------------------- methods */

/**
 * Two-stage FCFF DCF: an explicit five-year fade to terminal growth, then a Gordon terminal value.
 *
 * Exported because the sensitivity grid must run *this* arithmetic, not a lookalike: a grid computed by a
 * second implementation would be evidence about different code.
 */
export function discountedCashFlow(context: MethodContext, rate: number, terminal: number): number | null {
  if (rate <= terminal) return null;
  const ebit = presentValues(observationsOf(context, 'EBIT', 3));
  const dna = presentValues(observationsOf(context, 'DEPRECIATION_AND_AMORTISATION', 3));
  const capex = presentValues(observationsOf(context, 'CAPITAL_EXPENDITURE', 3));
  if (ebit.length < 3 || dna.length < 3 || capex.length < 3) return null;
  const taxRate = VALUATION_POLICY.discountRate.taxRate;
  const fcff = [0, 1, 2].map((index) => ebit[index]! * (1 - taxRate) + dna[index]! - capex[index]!);
  const base = mean(fcff);
  if (base <= 0) return null;
  const horizon: number = VALUATION_POLICY.forecastHorizonYears;
  const fade = growthFade(context);
  let total = 0;
  for (let year = 1; year <= horizon; year += 1) {
    const progress = horizon === 1 ? 1 : (year - 1) / (horizon - 1);
    const cash = base * (1 + terminal + (fade - terminal) * (1 - progress));
    total += cash / (1 + rate) ** year;
  }
  const terminalCash = base * (1 + fade);
  total += (terminalCash * (1 + terminal)) / ((rate - terminal) * (1 + rate) ** horizon);
  return total;
}

function dcfFcff(context: MethodContext, role: MethodRole): ValuationMethodResult {
  const exclusion = excludedReason(context.sector, 'DCF_FCFF');
  if (exclusion !== null) return notApplicable('DCF_FCFF', role, exclusion);

  const ebit = observationsOf(context, 'EBIT', 3);
  const dna = observationsOf(context, 'DEPRECIATION_AND_AMORTISATION', 3);
  const capex = observationsOf(context, 'CAPITAL_EXPENDITURE', 3);
  const ebitValues = presentValues(ebit);
  const dnaValues = presentValues(dna);
  const capexValues = presentValues(capex);

  const inputs = [
    inputOf('ebit', ebit[0] ?? missing('NOT_REPORTED')),
    inputOf('depreciationAndAmortisation', dna[0] ?? missing('NOT_REPORTED')),
    inputOf('capitalExpenditure', capex[0] ?? missing('NOT_REPORTED')),
  ];

  if (ebitValues.length < 3 || dnaValues.length < 3 || capexValues.length < 3) {
    return notApplicable(
      'DCF_FCFF',
      role,
      'INSUFFICIENT_HISTORY: three annual periods of EBIT, D&A and capex are required for a cash-flow base',
      inputs,
    );
  }

  const taxRate = VALUATION_POLICY.discountRate.taxRate;
  const wacc = context.wacc;
  const growth = context.growth;
  const horizon: number = VALUATION_POLICY.forecastHorizonYears;
  const periodEnd = periodEndOf(context);

  if (wacc <= growth) {
    return {
      ...notApplicable('DCF_FCFF', role, 'WACC_LE_TERMINAL_GROWTH', inputs),
      applicable: true,
      assumptions: { wacc, terminalGrowth: growth, taxRate, horizon },
    };
  }

  const baseFcff = (index: number): number =>
    (ebitValues[index] ?? 0) * (1 - taxRate) + (dnaValues[index] ?? 0) - (capexValues[index] ?? 0);

  const base = mean([baseFcff(0), baseFcff(1), baseFcff(2)]);
  if (base <= 0) {
    return {
      ...notApplicable('DCF_FCFF', role, 'NEGATIVE_BASE: free cash flow to firm is not positive, so a growth DCF is not meaningful', inputs),
      applicable: true,
    };
  }

  const midEv = discountedCashFlow(context, wacc, growth);
  if (midEv === null) {
    return { ...notApplicable('DCF_FCFF', role, 'WACC_LE_TERMINAL_GROWTH', inputs), applicable: true };
  }

  const mid = perShare(
    equityValueFromEnterprise(present(midEv, DERIVED, { basis: 'DERIVED' }), context.structure),
    context.structure,
    periodEnd,
  );
  const lowEv = discountedCashFlow(context, wacc + 0.01, Math.max(0, growth - 0.01));
  const highEv = discountedCashFlow(context, Math.max(0.02, wacc - 0.01), growth + 0.01);
  const low = lowEv === null ? null : perShare(equityValueFromEnterprise(present(lowEv, DERIVED, { basis: 'DERIVED' }), context.structure), context.structure, periodEnd).value;
  const high = highEv === null ? null : perShare(equityValueFromEnterprise(present(highEv, DERIVED, { basis: 'DERIVED' }), context.structure), context.structure, periodEnd).value;

  return {
    methodId: 'DCF_FCFF',
    role,
    applicable: true,
    notApplicableReason: null,
    output: outputFrom(low, mid, high, `FCFF base ${Math.round(base)}, WACC ${(wacc * 100).toFixed(2)}%, g ${(growth * 100).toFixed(2)}%, ${horizon}y horizon`),
    inputs,
    assumptions: { wacc, terminalGrowth: growth, taxRate, horizon, baseFcff: Math.round(base) },
    allowsImputation: false,
    formulaId: 'DCF_FCFF',
    formulaVersion: FORMULA_VERSION,
    evidenceIds: ['EV-METHOD-DCF'],
  };
}

function growthFade(context: MethodContext): number {
  const revenue = presentValues(observationsOf(context, 'REVENUE_FROM_OPERATIONS', 4)).reverse();
  if (revenue.length < 3) return context.growth;
  const years = revenue.length - 1;
  const cagr = (revenue[revenue.length - 1]! / revenue[0]!) ** (1 / years) - 1;
  return clamp(cagr, 0, 0.2);
}

function residualIncome(context: MethodContext, role: MethodRole): ValuationMethodResult {
  const inputs = [
    inputOf('bookValuePerShare', periodObservation(context.series.annual[0] ?? emptyPeriod(), 'BOOK_VALUE_PER_SHARE')),
    inputOf('netProfit', periodObservation(context.series.annual[0] ?? emptyPeriod(), 'NET_PROFIT')),
    inputOf('totalEquity', periodObservation(context.series.annual[0] ?? emptyPeriod(), 'TOTAL_EQUITY')),
  ];
  const bvps = inputs[0]!.observation;
  const profit = inputs[1]!.observation;
  const equity = inputs[2]!.observation;
  if (bvps.presence !== 'PRESENT' || profit.presence !== 'PRESENT' || equity.presence !== 'PRESENT' ||
      bvps.value === null || profit.value === null || equity.value === null || equity.value <= 0) {
    return notApplicable('RESIDUAL_INCOME', role, 'MISSING_INPUT: book value, net profit and equity are required', inputs);
  }
  const coe = VALUATION_POLICY.discountRate.costOfEquity;
  const growth = context.growth;
  const roe = profit.value / equity.value;
  if (roe <= growth) {
    return {
      ...notApplicable('RESIDUAL_INCOME', role, 'ROE_LE_TERMINAL_GROWTH: residual income would be non-positive in perpetuity', inputs),
      applicable: true,
      assumptions: { roe, coe, growth },
    };
  }
  const payout = payoutRatioOf(context);
  const retention = payout === null ? 0.6 : 1 - payout;
  const horizon: number = VALUATION_POLICY.forecastHorizonYears;
  let value = bvps.value;
  let book = bvps.value;
  for (let year = 1; year <= horizon; year += 1) {
    value += ((roe - coe) * book) / (1 + coe) ** year;
    book *= 1 + roe * retention;
  }
  const terminal = ((roe - coe) * book) / ((coe - growth) * (1 + coe) ** horizon);
  value += terminal;

  const sensitivity = (rate: number, terminalGrowth: number): number | null => {
    if (rate <= terminalGrowth) return null;
    return value * (1 + (coe - rate) * 4 + (terminalGrowth - growth) * 6);
  };
  return {
    methodId: 'RESIDUAL_INCOME',
    role,
    applicable: true,
    notApplicableReason: null,
    output: outputFrom(
      sensitivity(coe + 0.01, Math.max(0, growth - 0.01)),
      present(value, DERIVED, { basis: 'DERIVED', periodEnd: periodEndOf(context) ?? undefined }),
      sensitivity(Math.max(0.02, coe - 0.01), growth + 0.01),
      `BVPS ${bvps.value.toFixed(2)}, ROE ${(roe * 100).toFixed(2)}%, COE ${(coe * 100).toFixed(2)}%, g ${(growth * 100).toFixed(2)}%`,
    ),
    inputs,
    assumptions: { roe, coe, growth, horizon, retention },
    allowsImputation: false,
    formulaId: 'RESIDUAL_INCOME',
    formulaVersion: FORMULA_VERSION,
    evidenceIds: ['EV-METHOD-RI'],
  };
}

function peRelative(context: MethodContext, role: MethodRole): ValuationMethodResult {
  const eps = presentValues(observationsOf(context, 'EPS_DILUTED', 5).slice(0, 3));
  const inputs = [inputOf('epsDiluted', observationsOf(context, 'EPS_DILUTED', 3)[0] ?? missing('NOT_REPORTED'))];
  if (eps.length < 3) {
    return notApplicable('PE_RELATIVE', role, 'INSUFFICIENT_HISTORY: three annual EPS observations are required for a normalised EPS', inputs);
  }
  const normalised = mean(eps);
  if (normalised <= 0) {
    return notApplicable('PE_RELATIVE', role, 'NEGATIVE_BASE: normalised EPS is not positive', inputs);
  }
  const multiple = VALUATION_POLICY.multiples.PE;
  const mid = normalised * multiple;
  return {
    methodId: 'PE_RELATIVE',
    role,
    applicable: true,
    notApplicableReason: null,
    output: outputFrom(
      normalised * multiple * 0.8,
      present(mid, DERIVED, { basis: 'DERIVED', periodEnd: periodEndOf(context) ?? undefined }),
      normalised * multiple * 1.2,
      `normalised EPS ${normalised.toFixed(2)} × P/E ${multiple}`,
    ),
    inputs,
    assumptions: { normalisedEps: Number(normalised.toFixed(4)), targetMultiple: multiple, multipleBasis: 'POLICY_DEFAULT' },
    allowsImputation: false,
    formulaId: 'PE_RELATIVE',
    formulaVersion: FORMULA_VERSION,
    evidenceIds: ['EV-METHOD-PE'],
  };
}

function evEbitda(context: MethodContext, role: MethodRole): ValuationMethodResult {
  const ebitdaSeries = observationsOf(context, 'EBITDA', 3);
  const ebitda = presentValues(ebitdaSeries);
  const inputs = [inputOf('ebitda', ebitdaSeries[0] ?? missing('NOT_REPORTED')), inputOf('netDebt', context.structure.netDebt, 'SECONDARY')];
  if (ebitda.length < 3) {
    return notApplicable('EV_EBITDA', role, 'INSUFFICIENT_HISTORY: three annual EBITDA observations are required for a mid-cycle figure', inputs);
  }
  const midCycle = mean(ebitda);
  if (midCycle <= 0) return notApplicable('EV_EBITDA', role, 'NEGATIVE_BASE: mid-cycle EBITDA is not positive', inputs);
  if (context.structure.netDebt.presence !== 'PRESENT') {
    return notApplicable('EV_EBITDA', role, 'CAPITAL_STRUCTURE_INCOMPLETE: net debt is unavailable', inputs);
  }
  const multiple = VALUATION_POLICY.multiples.EV_EBITDA;
  const toPerShare = (ev: number): NumericObservation =>
    perShare(
      equityValueFromEnterprise(present(ev, DERIVED, { basis: 'DERIVED' }), context.structure),
      context.structure,
      periodEndOf(context),
    );
  const mid = toPerShare(midCycle * multiple);
  return {
    methodId: 'EV_EBITDA',
    role,
    applicable: true,
    notApplicableReason: null,
    output: outputFrom(
      toPerShare(midCycle * multiple * 0.8).value,
      mid,
      toPerShare(midCycle * multiple * 1.2).value,
      // L-042, Option B: the method's arithmetic ends at enterprise value, and the label says so. The conversion
      // that follows is the published equity bridge's, and its terms are conditional — never restated here as
      // unconditional method arithmetic. See EQUITY_BRIDGE_BASIS_REFERENCE and the register's §17.29.
      enterpriseValueBasis(`mid-cycle EBITDA ${Math.round(midCycle)}`, multiple),
    ),
    inputs,
    assumptions: { midCycleEbitda: Math.round(midCycle), targetMultiple: multiple, multipleBasis: 'POLICY_DEFAULT' },
    allowsImputation: false,
    formulaId: 'EV_EBITDA',
    formulaVersion: FORMULA_VERSION,
    evidenceIds: ['EV-METHOD-EVEBITDA'],
  };
}

function evRevenue(context: MethodContext, role: MethodRole): ValuationMethodResult {
  const revenueSeries = observationsOf(context, 'REVENUE_FROM_OPERATIONS', 3);
  const revenue = presentValues(revenueSeries);
  const inputs = [inputOf('revenue', revenueSeries[0] ?? missing('NOT_REPORTED'))];
  if (revenue.length < 3) return notApplicable('EV_REVENUE', role, 'INSUFFICIENT_HISTORY: three annual revenue observations are required', inputs);
  if (context.structure.netDebt.presence !== 'PRESENT') {
    return notApplicable('EV_REVENUE', role, 'CAPITAL_STRUCTURE_INCOMPLETE: net debt is unavailable', inputs);
  }
  const latest = revenue[0]!;
  const multiple = VALUATION_POLICY.multiples.EV_REVENUE;
  const toPerShare = (ev: number): NumericObservation =>
    perShare(equityValueFromEnterprise(present(ev, DERIVED, { basis: 'DERIVED' }), context.structure), context.structure, periodEndOf(context));
  return {
    methodId: 'EV_REVENUE',
    role,
    applicable: true,
    notApplicableReason: null,
    output: outputFrom(
      toPerShare(latest * multiple * 0.8).value,
      toPerShare(latest * multiple),
      toPerShare(latest * multiple * 1.2).value,
      // L-042, Option B: same contract as EV_EBITDA — method arithmetic to enterprise value, then the published,
      // conditional equity bridge. See EQUITY_BRIDGE_BASIS_REFERENCE and the register's §17.29.
      enterpriseValueBasis(`revenue ${Math.round(latest)}`, multiple),
    ),
    inputs,
    assumptions: { revenue: Math.round(latest), targetMultiple: multiple, multipleBasis: 'POLICY_DEFAULT' },
    allowsImputation: false,
    formulaId: 'EV_REVENUE',
    formulaVersion: FORMULA_VERSION,
    evidenceIds: ['EV-METHOD-EVREV'],
  };
}

function pbRelative(context: MethodContext, role: MethodRole): ValuationMethodResult {
  const exclusion = excludedReason(context.sector, 'PB_RELATIVE');
  if (exclusion !== null) return notApplicable('PB_RELATIVE', role, exclusion);
  const latest = context.series.annual[0];
  const bvps = latest === undefined ? missing('NOT_REPORTED') : periodObservation(latest, 'BOOK_VALUE_PER_SHARE');
  const profit = latest === undefined ? missing('NOT_REPORTED') : periodObservation(latest, 'NET_PROFIT');
  const equity = latest === undefined ? missing('NOT_REPORTED') : periodObservation(latest, 'TOTAL_EQUITY');
  const inputs = [inputOf('bookValuePerShare', bvps), inputOf('roe', profit, 'SECONDARY')];
  if (bvps.presence !== 'PRESENT' || profit.presence !== 'PRESENT' || equity.presence !== 'PRESENT' ||
      bvps.value === null || profit.value === null || equity.value === null || equity.value <= 0) {
    return notApplicable('PB_RELATIVE', role, 'MISSING_INPUT: book value per share, profit and equity are required', inputs);
  }
  const coe = VALUATION_POLICY.discountRate.costOfEquity;
  const roe = profit.value / equity.value;
  if (roe <= context.growth || coe <= context.growth) {
    return {
      ...notApplicable('PB_RELATIVE', role, 'ROE_LE_TERMINAL_GROWTH: the justified multiple is undefined', inputs),
      applicable: true,
    };
  }
  const justified = (roe - context.growth) / (coe - context.growth);
  const multiple = clamp(justified, VALUATION_POLICY.multiples.PB_MIN, VALUATION_POLICY.multiples.PB_MAX);
  return {
    methodId: 'PB_RELATIVE',
    role,
    applicable: true,
    notApplicableReason: null,
    output: outputFrom(
      bvps.value * multiple * 0.85,
      present(bvps.value * multiple, DERIVED, { basis: 'DERIVED', periodEnd: latest?.periodEnd }),
      bvps.value * multiple * 1.15,
      `BVPS ${bvps.value.toFixed(2)} × justified P/B ${multiple.toFixed(2)}`,
    ),
    inputs,
    assumptions: { roe, coe, growth: context.growth, justifiedPb: Number(multiple.toFixed(4)) },
    allowsImputation: false,
    formulaId: 'PB_RELATIVE',
    formulaVersion: FORMULA_VERSION,
    evidenceIds: ['EV-METHOD-PB'],
  };
}

function dividendDiscount(context: MethodContext, role: MethodRole): ValuationMethodResult {
  const dps = latestDps(context);
  const inputs = [inputOf('dividendPerShare', dps)];
  const history = context.series.annual.filter((period) => periodObservation(period, 'DIVIDENDS_PAID').presence === 'PRESENT').length;
  if (dps.presence !== 'PRESENT' || dps.value === null) {
    return notApplicable('DIVIDEND_DISCOUNT', role, 'MISSING_INPUT: no dividend per share is available from either source', inputs);
  }
  if (history < 3) {
    return notApplicable('DIVIDEND_DISCOUNT', role, 'INSUFFICIENT_HISTORY: three annual dividend observations are required', inputs);
  }
  const rate = VALUATION_POLICY.discountRate.costOfEquity;
  const growth = context.growth;
  if (rate <= growth) {
    return { ...notApplicable('DIVIDEND_DISCOUNT', role, 'DISCOUNT_RATE_LE_TERMINAL_GROWTH', inputs), applicable: true };
  }
  const horizon: number = VALUATION_POLICY.forecastHorizonYears;
  let value = 0;
  let dividend = dps.value;
  for (let year = 1; year <= horizon; year += 1) {
    dividend *= 1 + growth;
    value += dividend / (1 + rate) ** year;
  }
  value += (dividend * (1 + growth)) / ((rate - growth) * (1 + rate) ** horizon);
  return {
    methodId: 'DIVIDEND_DISCOUNT',
    role,
    applicable: true,
    notApplicableReason: null,
    output: outputFrom(
      value * 0.85,
      present(value, DERIVED, { basis: 'DERIVED', periodEnd: periodEndOf(context) ?? undefined }),
      value * 1.15,
      `DPS ${dps.value.toFixed(2)} two-stage, r ${(rate * 100).toFixed(2)}%, g ${(growth * 100).toFixed(2)}%`,
    ),
    inputs,
    assumptions: { dps: Number(dps.value.toFixed(4)), discountRate: rate, terminalGrowth: growth, horizon },
    allowsImputation: false,
    formulaId: 'DIVIDEND_DISCOUNT',
    formulaVersion: FORMULA_VERSION,
    evidenceIds: ['EV-METHOD-DDM'],
  };
}

function payoutRatioOf(context: MethodContext): number | null {
  const latest = context.series.annual[0];
  if (latest === undefined) return null;
  const dividends = periodObservation(latest, 'DIVIDENDS_PAID');
  const profit = periodObservation(latest, 'NET_PROFIT_ATTRIBUTABLE_TO_OWNERS');
  if (dividends.presence !== 'PRESENT' || profit.presence !== 'PRESENT' || dividends.value === null || profit.value === null || profit.value <= 0) {
    return null;
  }
  return clamp(dividends.value / profit.value, 0, 1);
}

/** Latest DPS: an explicit declaration first, otherwise the cash-flow implied figure. */
export function latestDps(context: MethodContext): NumericObservation {
  const declaration = [...context.dividendDeclarations].sort((a, b) => (a.periodEnd < b.periodEnd ? 1 : -1))[0];
  if (declaration !== undefined) {
    return present(declaration.dps, declaration.source, { basis: 'AS_FILED', periodEnd: declaration.periodEnd });
  }
  const latest = context.series.annual[0];
  if (latest === undefined) return missing('NOT_REPORTED');
  const paid = periodObservation(latest, 'DIVIDENDS_PAID');
  const shares = context.structure.dilutedShares;
  if (paid.presence !== 'PRESENT' || paid.value === null || shares.presence !== 'PRESENT' || shares.value === null || shares.value <= 0) {
    return notComputable('NOT_REPORTED');
  }
  return present(paid.value / shares.value, { kind: 'DERIVED', ref: 'implied-dps/1.0.0' }, {
    basis: 'DERIVED',
    periodEnd: latest.periodEnd,
  });
}

function emptyPeriod(): FinancialPeriodView {
  return {
    periodEnd: '',
    periodStart: '',
    fiscalYear: 0,
    periodType: 'ANNUAL',
    statementScope: 'CONSOLIDATED',
    quarterForm: null,
    basis: 'AS_FILED',
    filedAt: '',
    filingRef: '',
    values: {},
    derived: {},
  };
}

/**
 * Utilities — Regulated Asset Base (`REGULATED_ASSET_BASE`, formula v1.0.0).
 *
 * Uses regulator-approved `UM_RAB` (`INR_CRORE` -> ×1e7 INR) and post-tax base `UM_ALLOWED_ROE` (`PERCENT`).
 * Justified EV/RAB multiple = clamp((allowedRoE − g) / (CoE − g), RAB_MIN, RAB_MAX).
 * Enterprise value = RAB × justifiedMultiple (±10% low/high band for regulated cash flows), converted to
 * per-share equity value through the published conditional equity bridge (`equityValueFromEnterprise`).
 */
function regulatedAssetBase(context: MethodContext, role: MethodRole): ValuationMethodResult {
  const rabRecord = metricForCalculator(context, 'UM_RAB');
  const roeRecord = metricForCalculator(context, 'UM_ALLOWED_ROE');
  const inputs: MethodInput[] = [
    inputOf('regulatedAssetBase', rabRecord?.observation ?? missing('NOT_REPORTED')),
    inputOf('allowedRoe', roeRecord?.observation ?? missing('NOT_REPORTED'), 'SECONDARY'),
  ];
  const absent: string[] = [];
  if (rabRecord === null || rabRecord.observation.value === null) absent.push('UM_RAB');
  if (roeRecord === null || roeRecord.observation.value === null) absent.push('UM_ALLOWED_ROE');
  if (absent.length > 0) {
    return notApplicable('REGULATED_ASSET_BASE', role, `MANDATORY_METRIC_MISSING: ${absent.join(', ')}`, inputs);
  }
  const rabValue = rabRecord!.observation.value as number;
  const roePct = roeRecord!.observation.value as number;
  if (rabValue <= 0) {
    return notApplicable('REGULATED_ASSET_BASE', role, 'NON_POSITIVE_BASE: regulated asset base must be positive', inputs);
  }
  if (context.structure.netDebt.presence !== 'PRESENT') {
    return notApplicable('REGULATED_ASSET_BASE', role, 'CAPITAL_STRUCTURE_INCOMPLETE: net debt is unavailable', inputs);
  }
  const rabInr = rabValue * CRORE_TO_INR;
  const allowedRoe = roePct / 100;
  const coe = context.policy.discountRate.costOfEquity;
  if (coe <= context.growth || allowedRoe <= context.growth) {
    return {
      ...notApplicable('REGULATED_ASSET_BASE', role, 'ROE_LE_TERMINAL_GROWTH: justified RAB multiple is undefined', inputs),
      applicable: true,
    };
  }
  const justified = (allowedRoe - context.growth) / (coe - context.growth);
  const multiple = clamp(justified, context.policy.multiples.RAB_MIN, context.policy.multiples.RAB_MAX);
  const toPerShare = (ev: number): NumericObservation =>
    perShare(equityValueFromEnterprise(present(ev, DERIVED, { basis: 'DERIVED' }), context.structure), context.structure, periodEndOf(context));
  const scopeNote = rabRecord!.statementScope !== context.series.statementScope ? ` [${rabRecord!.statementScope} metric scope]` : '';
  return {
    methodId: 'REGULATED_ASSET_BASE',
    role,
    applicable: true,
    notApplicableReason: null,
    output: outputFrom(
      toPerShare(rabInr * multiple * 0.9).value,
      toPerShare(rabInr * multiple),
      toPerShare(rabInr * multiple * 1.1).value,
      enterpriseValueBasis(`RAB ₹${rabValue.toFixed(2)} Cr (${rabRecord!.periodEnd}${scopeNote})`, Number(multiple.toFixed(4))),
    ),
    inputs,
    assumptions: {
      rabCrore: rabValue,
      allowedRoePct: roePct,
      coe,
      growth: context.growth,
      wacc: context.wacc,
      justifiedRabMultiple: Number(multiple.toFixed(4)),
      metricPeriodEnd: rabRecord!.periodEnd,
      metricScope: rabRecord!.statementScope,
      multipleBasis: 'POLICY_DEFAULT',
    },
    allowsImputation: false,
    formulaId: 'REGULATED_ASSET_BASE',
    formulaVersion: FORMULA_VERSION,
    evidenceIds: ['EV-METHOD-RAB'],
  };
}

/**
 * Capital Markets (AMCs) — Price-to-AUM (`P_AUM`, formula v1.0.0).
 *
 * Direct equity-value multiple on closing `CM_AUM` (`INR_CRORE` -> ×1e7 INR) using policy default
 * `P_AUM_PCT` (4.5% of AUM, ±20% band: 3.6% / 4.5% / 5.4%). Marked `POLICY_DEFAULT` so R-4.3 confidence
 * caps apply transparently.
 */
function pAum(context: MethodContext, role: MethodRole): ValuationMethodResult {
  const aumRecord = metricForCalculator(context, 'CM_AUM');
  const inputs: MethodInput[] = [inputOf('aum', aumRecord?.observation ?? missing('NOT_REPORTED'))];
  if (aumRecord === null || aumRecord.observation.value === null) {
    return notApplicable('P_AUM', role, 'MANDATORY_METRIC_MISSING: CM_AUM', inputs);
  }
  const aumCrore = aumRecord.observation.value as number;
  if (aumCrore <= 0) {
    return notApplicable('P_AUM', role, 'NON_POSITIVE_BASE: closing AUM must be positive', inputs);
  }
  const aumInr = aumCrore * CRORE_TO_INR;
  const pct = context.policy.multiples.P_AUM_PCT;
  const toPerShare = (equityValue: number): NumericObservation =>
    perShare(present(equityValue, DERIVED, { basis: 'DERIVED' }), context.structure, periodEndOf(context));
  const midObs = toPerShare(aumInr * pct);
  if (midObs.presence !== 'PRESENT' || midObs.value === null) {
    return notApplicable('P_AUM', role, `CAPITAL_STRUCTURE_INCOMPLETE: ${midObs.reason ?? 'diluted share count unavailable'}`, inputs);
  }
  return {
    methodId: 'P_AUM',
    role,
    applicable: true,
    notApplicableReason: null,
    output: outputFrom(
      toPerShare(aumInr * pct * 0.8).value,
      midObs,
      toPerShare(aumInr * pct * 1.2).value,
      `AUM ₹${aumCrore.toFixed(2)} Cr (${aumRecord.periodEnd}) × ${(pct * 100).toFixed(2)}% = equity value`,
    ),
    inputs,
    assumptions: {
      aumCrore,
      targetMultiple: pct,
      multipleBasis: 'POLICY_DEFAULT',
      metricPeriodEnd: aumRecord.periodEnd,
      metricScope: aumRecord.statementScope,
    },
    allowsImputation: false,
    formulaId: 'P_AUM',
    formulaVersion: FORMULA_VERSION,
    evidenceIds: ['EV-METHOD-PAUM'],
  };
}

/**
 * Materials — Finite-life Reserve-based NAV (`NAV_RESERVES`, formula v1.0.0).
 *
 * Values mined reserves as the present value of a finite-life post-tax EBITDA annuity discounted at WACC,
 * scaled by the global cost-curve quartile multiplier (`NAV_COST_QUARTILE_MULT`: Q1 1.10, Q2 1.00, Q3 0.90,
 * Q4 0.80). Enterprise value is converted to per-share equity value through the published conditional equity
 * bridge (`equityValueFromEnterprise`). `Energy` (`EM_RESERVE_REPLACEMENT`) remains explicitly unimplemented
 * in Engine v1.
 */
function navReserves(context: MethodContext, role: MethodRole): ValuationMethodResult {
  if (context.sector === 'Energy') {
    return energyNavReserves(context, role);
  }
  if (context.sector !== 'Materials') {
    return notApplicable(
      'NAV_RESERVES',
      role,
      `METHOD_NOT_IMPLEMENTED_IN_ENGINE_V1: ${context.sector} reserve NAV has no implementation in this engine version`,
    );
  }
  const lifeRecord = metricForCalculator(context, 'MM_RESERVE_LIFE');
  const costRecord = metricForCalculator(context, 'MM_COST_POSITION');
  const latest = context.series.annual[0];
  const ebitdaObs = latest === undefined ? missing('NOT_REPORTED') : periodObservation(latest, 'EBITDA');
  const inputs: MethodInput[] = [
    inputOf('reserveLifeYears', lifeRecord?.observation ?? missing('NOT_REPORTED')),
    inputOf('costPositionQuartile', costRecord?.observation ?? missing('NOT_REPORTED'), 'SECONDARY'),
    inputOf('ebitda', ebitdaObs, 'SECONDARY'),
  ];
  const absent: string[] = [];
  if (lifeRecord === null || lifeRecord.observation.value === null) absent.push('MM_RESERVE_LIFE');
  if (costRecord === null || costRecord.observation.value === null) absent.push('MM_COST_POSITION');
  if (absent.length > 0) {
    return notApplicable('NAV_RESERVES', role, `MANDATORY_METRIC_MISSING: ${absent.join(', ')}`, inputs);
  }
  if (ebitdaObs.presence !== 'PRESENT' || ebitdaObs.value === null || ebitdaObs.value <= 0) {
    return notApplicable('NAV_RESERVES', role, 'MISSING_INPUT: positive latest annual EBITDA is required for reserve NAV cash proxy', inputs);
  }
  if (context.structure.netDebt.presence !== 'PRESENT') {
    return notApplicable('NAV_RESERVES', role, 'CAPITAL_STRUCTURE_INCOMPLETE: net debt is unavailable', inputs);
  }
  const rawLife = lifeRecord!.observation.value as number;
  const life = clamp(rawLife, context.policy.multiples.NAV_RESERVE_LIFE_MIN_YEARS, context.policy.multiples.NAV_RESERVE_LIFE_MAX_YEARS);
  const rawQuartile = Math.round(costRecord!.observation.value as number);
  const quartile = clamp(rawQuartile, 1, 4);
  const costMult = context.policy.multiples.NAV_COST_QUARTILE_MULT[quartile - 1]!;
  const taxRate = context.policy.discountRate.taxRate;
  const wacc = context.wacc;
  if (wacc <= 0) {
    return notApplicable('NAV_RESERVES', role, 'INVALID_DISCOUNT_RATE: WACC must be positive', inputs);
  }
  const annualCashProxy = ebitdaObs.value * (1 - taxRate);
  const annuityFactor = (1 - (1 + wacc) ** -life) / wacc;
  const reserveEv = annualCashProxy * annuityFactor * costMult;
  const toPerShare = (ev: number): NumericObservation =>
    perShare(equityValueFromEnterprise(present(ev, DERIVED, { basis: 'DERIVED' }), context.structure), context.structure, periodEndOf(context));
  return {
    methodId: 'NAV_RESERVES',
    role,
    applicable: true,
    notApplicableReason: null,
    output: outputFrom(
      toPerShare(reserveEv * 0.85).value,
      toPerShare(reserveEv),
      toPerShare(reserveEv * 1.15).value,
      enterpriseValueBasis(
        `post-tax EBITDA annuity (${life.toFixed(2)} yrs @ ${(wacc * 100).toFixed(2)}% WACC × Q${quartile} ${costMult.toFixed(2)}x)`,
        1,
      ),
    ),
    inputs,
    assumptions: {
      reserveLifeYears: rawLife,
      effectiveLifeYears: life,
      costQuartile: quartile,
      costCurveMultiplier: costMult,
      taxRate,
      wacc,
      annuityFactor: Number(annuityFactor.toFixed(4)),
      annualCashProxy: Math.round(annualCashProxy),
      metricPeriodEnd: lifeRecord!.periodEnd,
      metricScope: lifeRecord!.statementScope,
      multipleBasis: 'POLICY_DEFAULT',
    },
    allowsImputation: false,
    formulaId: 'NAV_RESERVES',
    formulaVersion: FORMULA_VERSION,
    evidenceIds: ['EV-METHOD-NAVRESERVES'],
  };
}

/**
 * Energy — Reserve-replacement-adjusted NAV (`NAV_RESERVES`, formula v1.0.0).
 *
 * Values upstream reserves as the present value of a finite-life post-tax EBITDA annuity over
 * `ENERGY_NAV_BASE_RESERVE_LIFE_YEARS` (15 yrs) discounted at WACC, scaled by clamped reserve replacement ratio
 * `EM_RESERVE_REPLACEMENT` (`[0.5, 1.5]`). Converted to per-share equity value through `equityValueFromEnterprise`.
 */
function energyNavReserves(context: MethodContext, role: MethodRole): ValuationMethodResult {
  const rrrRecord = metricForCalculator(context, 'EM_RESERVE_REPLACEMENT');
  const latest = context.series.annual[0];
  const ebitdaObs = latest === undefined ? missing('NOT_REPORTED') : periodObservation(latest, 'EBITDA');
  const inputs: MethodInput[] = [
    inputOf('reserveReplacementRatio', rrrRecord?.observation ?? missing('NOT_REPORTED')),
    inputOf('ebitda', ebitdaObs, 'SECONDARY'),
  ];
  if (rrrRecord === null || rrrRecord.observation.value === null) {
    return notApplicable('NAV_RESERVES', role, 'MANDATORY_METRIC_MISSING: EM_RESERVE_REPLACEMENT', inputs);
  }
  const rawRrr = rrrRecord.observation.value as number;
  if (rawRrr <= 0) {
    return notApplicable('NAV_RESERVES', role, 'NON_POSITIVE_BASE: reserve replacement ratio must be positive', inputs);
  }
  if (ebitdaObs.presence !== 'PRESENT' || ebitdaObs.value === null || ebitdaObs.value <= 0) {
    return notApplicable('NAV_RESERVES', role, 'MISSING_INPUT: positive latest annual EBITDA is required for Energy reserve NAV cash proxy', inputs);
  }
  if (context.structure.netDebt.presence !== 'PRESENT') {
    return notApplicable('NAV_RESERVES', role, 'CAPITAL_STRUCTURE_INCOMPLETE: net debt is unavailable', inputs);
  }
  const wacc = context.wacc;
  if (wacc <= 0) {
    return notApplicable('NAV_RESERVES', role, 'INVALID_DISCOUNT_RATE: WACC must be positive', inputs);
  }
  const life = context.policy.multiples.ENERGY_NAV_BASE_RESERVE_LIFE_YEARS;
  const rrrFactor = clamp(rawRrr, context.policy.multiples.ENERGY_NAV_RRR_MIN, context.policy.multiples.ENERGY_NAV_RRR_MAX);
  const taxRate = context.policy.discountRate.taxRate;
  const annualCashProxy = ebitdaObs.value * (1 - taxRate);
  const annuityFactor = (1 - (1 + wacc) ** -life) / wacc;
  const reserveEv = annualCashProxy * annuityFactor * rrrFactor;
  const toPerShare = (ev: number): NumericObservation =>
    perShare(equityValueFromEnterprise(present(ev, DERIVED, { basis: 'DERIVED' }), context.structure), context.structure, periodEndOf(context));
  const scopeNote = rrrRecord.statementScope !== context.series.statementScope ? ` [${rrrRecord.statementScope} metric scope]` : '';
  return {
    methodId: 'NAV_RESERVES',
    role,
    applicable: true,
    notApplicableReason: null,
    output: outputFrom(
      toPerShare(reserveEv * 0.85).value,
      toPerShare(reserveEv),
      toPerShare(reserveEv * 1.15).value,
      enterpriseValueBasis(
        `post-tax EBITDA annuity (${life} yrs @ ${(wacc * 100).toFixed(2)}% WACC × RRR ${rrrFactor.toFixed(2)}x, ${rrrRecord.periodEnd}${scopeNote})`,
        1,
      ),
    ),
    inputs,
    assumptions: {
      baseReserveLifeYears: life,
      reserveReplacementRatio: rawRrr,
      rrrFactor: Number(rrrFactor.toFixed(4)),
      taxRate,
      wacc,
      annuityFactor: Number(annuityFactor.toFixed(4)),
      annualCashProxy: Math.round(annualCashProxy),
      metricPeriodEnd: rrrRecord.periodEnd,
      metricScope: rrrRecord.statementScope,
      multipleBasis: 'POLICY_DEFAULT',
    },
    allowsImputation: false,
    formulaId: 'NAV_RESERVES',
    formulaVersion: FORMULA_VERSION,
    evidenceIds: ['EV-METHOD-NAVRESERVES'],
  };
}

/**
 * Insurance (Life) — Price-to-Embedded-Value (`P_EMBEDDED_VALUE`, formula v1.0.0).
 *
 * Direct equity-value multiple on `IM_EMBEDDED_VALUE` (`INR_CRORE` -> ×1e7 INR), modulated by
 * `IM_VNB_MARGIN` (`PERCENT`) around `P_EV_VNB_MARGIN_REF_PCT` (18%), gated on IRDAI regulatory
 * floor `IM_SOLVENCY >= P_EV_MIN_SOLVENCY_RATIO` (1.50).
 */
function pEmbeddedValue(context: MethodContext, role: MethodRole): ValuationMethodResult {
  if (context.sectorSubsegment?.trim().toLowerCase() === 'general') {
    const solvencyRecord = metricForCalculator(context, 'IM_SOLVENCY');
    return notApplicable(
      'P_EMBEDDED_VALUE',
      role,
      'NON_LIFE_INSURER_NOT_APPLICABLE: embedded value (EV/VNB) applies to life insurers only; general/non-life insurers are valued on P/B and P/E',
      [inputOf('solvencyRatio', solvencyRecord?.observation ?? missing('NOT_REPORTED'), 'SECONDARY')],
    );
  }
  const evRecord = metricForCalculator(context, 'IM_EMBEDDED_VALUE');
  const vnbMarginRecord = metricForCalculator(context, 'IM_VNB_MARGIN');
  const solvencyRecord = metricForCalculator(context, 'IM_SOLVENCY');
  const inputs: MethodInput[] = [
    inputOf('embeddedValue', evRecord?.observation ?? missing('NOT_REPORTED')),
    inputOf('vnbMargin', vnbMarginRecord?.observation ?? missing('NOT_REPORTED'), 'SECONDARY'),
    inputOf('solvencyRatio', solvencyRecord?.observation ?? missing('NOT_REPORTED'), 'SECONDARY'),
  ];
  const absent: string[] = [];
  if (evRecord === null || evRecord.observation.value === null) absent.push('IM_EMBEDDED_VALUE');
  if (vnbMarginRecord === null || vnbMarginRecord.observation.value === null) absent.push('IM_VNB_MARGIN');
  if (solvencyRecord === null || solvencyRecord.observation.value === null) absent.push('IM_SOLVENCY');
  if (absent.length > 0) {
    return notApplicable('P_EMBEDDED_VALUE', role, `MANDATORY_METRIC_MISSING: ${absent.join(', ')}`, inputs);
  }
  const evCrore = evRecord!.observation.value as number;
  const vnbMarginPct = vnbMarginRecord!.observation.value as number;
  const solvency = solvencyRecord!.observation.value as number;
  if (evCrore <= 0) {
    return notApplicable('P_EMBEDDED_VALUE', role, 'NON_POSITIVE_BASE: embedded value must be positive', inputs);
  }
  if (solvency < context.policy.multiples.P_EV_MIN_SOLVENCY_RATIO) {
    return {
      ...notApplicable(
        'P_EMBEDDED_VALUE',
        role,
        `SOLVENCY_BELOW_REGULATORY_FLOOR: solvency ratio ${solvency.toFixed(2)} is below ${context.policy.multiples.P_EV_MIN_SOLVENCY_RATIO.toFixed(2)}`,
        inputs,
      ),
      applicable: true,
    };
  }
  const vnbAdj = clamp(1 + ((vnbMarginPct - context.policy.multiples.P_EV_VNB_MARGIN_REF_PCT) / 100) * 5, 0.75, 1.5);
  const multiple = clamp(context.policy.multiples.P_EV_MULTIPLE * vnbAdj, context.policy.multiples.P_EV_MIN, context.policy.multiples.P_EV_MAX);
  const evInr = evCrore * CRORE_TO_INR;
  const toPerShare = (equityValue: number): NumericObservation =>
    perShare(present(equityValue, DERIVED, { basis: 'DERIVED' }), context.structure, periodEndOf(context));
  const midObs = toPerShare(evInr * multiple);
  if (midObs.presence !== 'PRESENT' || midObs.value === null) {
    return notApplicable('P_EMBEDDED_VALUE', role, `CAPITAL_STRUCTURE_INCOMPLETE: ${midObs.reason ?? 'diluted share count unavailable'}`, inputs);
  }
  return {
    methodId: 'P_EMBEDDED_VALUE',
    role,
    applicable: true,
    notApplicableReason: null,
    output: outputFrom(
      toPerShare(evInr * multiple * 0.85).value,
      midObs,
      toPerShare(evInr * multiple * 1.15).value,
      `Embedded Value ₹${evCrore.toFixed(2)} Cr (${evRecord!.periodEnd}) × ${multiple.toFixed(3)}x (VNB margin ${vnbMarginPct.toFixed(1)}%, solvency ${solvency.toFixed(2)}) = equity value`,
    ),
    inputs,
    assumptions: {
      embeddedValueCrore: evCrore,
      vnbMarginPct,
      solvencyRatio: solvency,
      baseMultiple: context.policy.multiples.P_EV_MULTIPLE,
      vnbAdjustment: Number(vnbAdj.toFixed(4)),
      targetMultiple: Number(multiple.toFixed(4)),
      metricPeriodEnd: evRecord!.periodEnd,
      metricScope: evRecord!.statementScope,
      multipleBasis: 'POLICY_DEFAULT',
    },
    allowsImputation: false,
    formulaId: 'P_EMBEDDED_VALUE',
    formulaVersion: FORMULA_VERSION,
    evidenceIds: ['EV-METHOD-PEV'],
  };
}

/**
 * Energy (Upstream) — EV/EBITDAX (`EV_EBITDAX`, formula v1.0.0).
 *
 * Modulates the policy default EV/EBITDAX multiple (6.0×) by `EM_LIFTING_COST_USD_BOE` relative to
 * `EV_EBITDAX_LIFTING_REF_USD_BOE` ($25/boe). Because the dataset schema carries no separate exploration
 * expense line item, latest annual `EBITDA` is used as a disclosed proxy (`ebitdaxProxy`).
 */
function evEbitdax(context: MethodContext, role: MethodRole): ValuationMethodResult {
  const liftingRecord = metricForCalculator(context, 'EM_LIFTING_COST_USD_BOE');
  const latest = context.series.annual[0];
  const ebitdaObs = latest === undefined ? missing('NOT_REPORTED') : periodObservation(latest, 'EBITDA');
  const inputs: MethodInput[] = [
    inputOf('liftingCostUsdBoe', liftingRecord?.observation ?? missing('NOT_REPORTED')),
    inputOf('ebitda', ebitdaObs, 'SECONDARY'),
  ];
  if (liftingRecord === null || liftingRecord.observation.value === null) {
    return notApplicable('EV_EBITDAX', role, 'MANDATORY_METRIC_MISSING: EM_LIFTING_COST_USD_BOE', inputs);
  }
  const liftingUsdBoe = liftingRecord.observation.value as number;
  if (liftingUsdBoe <= 0) {
    return notApplicable('EV_EBITDAX', role, 'NON_POSITIVE_BASE: lifting cost must be positive', inputs);
  }
  if (ebitdaObs.presence !== 'PRESENT' || ebitdaObs.value === null || ebitdaObs.value <= 0) {
    return notApplicable('EV_EBITDAX', role, 'MISSING_INPUT: positive latest annual EBITDA is required for EV/EBITDAX', inputs);
  }
  if (context.structure.netDebt.presence !== 'PRESENT') {
    return notApplicable('EV_EBITDAX', role, 'CAPITAL_STRUCTURE_INCOMPLETE: net debt is unavailable', inputs);
  }
  const costAdj = clamp(1 - (liftingUsdBoe - context.policy.multiples.EV_EBITDAX_LIFTING_REF_USD_BOE) / 100, 0.7, 1.3);
  const multiple = clamp(
    context.policy.multiples.EV_EBITDAX_MULT * costAdj,
    context.policy.multiples.EV_EBITDAX_MIN,
    context.policy.multiples.EV_EBITDAX_MAX,
  );
  const evMid = ebitdaObs.value * multiple;
  const toPerShare = (ev: number): NumericObservation =>
    perShare(equityValueFromEnterprise(present(ev, DERIVED, { basis: 'DERIVED' }), context.structure), context.structure, periodEndOf(context));
  const scopeNote = liftingRecord.statementScope !== context.series.statementScope ? ` [${liftingRecord.statementScope} metric scope]` : '';
  return {
    methodId: 'EV_EBITDAX',
    role,
    applicable: true,
    notApplicableReason: null,
    output: outputFrom(
      toPerShare(evMid * 0.85).value,
      toPerShare(evMid),
      toPerShare(evMid * 1.15).value,
      enterpriseValueBasis(
        `EBITDA proxy (${periodEndOf(context)}, no exploration add-back) × ${multiple.toFixed(3)}x (lifting cost $${liftingUsdBoe.toFixed(2)}/boe, ${liftingRecord.periodEnd}${scopeNote})`,
        1,
      ),
    ),
    inputs,
    assumptions: {
      liftingCostUsdBoe: liftingUsdBoe,
      baseMultiple: context.policy.multiples.EV_EBITDAX_MULT,
      costAdjustment: Number(costAdj.toFixed(4)),
      targetMultiple: Number(multiple.toFixed(4)),
      ebitdaxProxy: 'EBITDA_AS_FILED_NO_EXPLORATION_ADD_BACK',
      metricPeriodEnd: liftingRecord.periodEnd,
      metricScope: liftingRecord.statementScope,
      multipleBasis: 'POLICY_DEFAULT',
    },
    allowsImputation: false,
    formulaId: 'EV_EBITDAX',
    formulaVersion: FORMULA_VERSION,
    evidenceIds: ['EV-METHOD-EVEBITDAX'],
  };
}

/**
 * Telecom — EV per Subscriber qualified by ARPU (`EV_SUBSCRIBER`, formula v1.0.0).
 *
 * Enterprise value = `TL_SUBSCRIBERS × (TL_ARPU × 12) × EV_SUB_ANNUAL_ARPU_MULT` (5.0 years of annualised
 * ARPU per subscriber, ±15% band), converted to per-share equity value through `equityValueFromEnterprise`.
 */
function evSubscriber(context: MethodContext, role: MethodRole): ValuationMethodResult {
  const subsRecord = metricForCalculator(context, 'TL_SUBSCRIBERS');
  const arpuRecord = metricForCalculator(context, 'TL_ARPU');
  const inputs: MethodInput[] = [
    inputOf('subscribers', subsRecord?.observation ?? missing('NOT_REPORTED')),
    inputOf('arpuMonthlyInr', arpuRecord?.observation ?? missing('NOT_REPORTED'), 'SECONDARY'),
  ];
  const absent: string[] = [];
  if (subsRecord === null || subsRecord.observation.value === null) absent.push('TL_SUBSCRIBERS');
  if (arpuRecord === null || arpuRecord.observation.value === null) absent.push('TL_ARPU');
  if (absent.length > 0) {
    return notApplicable('EV_SUBSCRIBER', role, `MANDATORY_METRIC_MISSING: ${absent.join(', ')}`, inputs);
  }
  const subscribers = subsRecord!.observation.value as number;
  const arpuInr = arpuRecord!.observation.value as number;
  if (subscribers <= 0 || arpuInr <= 0) {
    return notApplicable('EV_SUBSCRIBER', role, 'NON_POSITIVE_BASE: subscribers and ARPU must be positive', inputs);
  }
  if (context.structure.netDebt.presence !== 'PRESENT') {
    return notApplicable('EV_SUBSCRIBER', role, 'CAPITAL_STRUCTURE_INCOMPLETE: net debt is unavailable', inputs);
  }
  const mult = context.policy.multiples.EV_SUB_ANNUAL_ARPU_MULT;
  const evPerSub = arpuInr * 12 * mult;
  const evMid = subscribers * evPerSub;
  const toPerShare = (ev: number): NumericObservation =>
    perShare(equityValueFromEnterprise(present(ev, DERIVED, { basis: 'DERIVED' }), context.structure), context.structure, periodEndOf(context));
  const scopeNote = subsRecord!.statementScope !== context.series.statementScope ? ` [${subsRecord!.statementScope} metric scope]` : '';
  return {
    methodId: 'EV_SUBSCRIBER',
    role,
    applicable: true,
    notApplicableReason: null,
    output: outputFrom(
      toPerShare(evMid * 0.85).value,
      toPerShare(evMid),
      toPerShare(evMid * 1.15).value,
      enterpriseValueBasis(
        `${(subscribers / 1e6).toFixed(2)}M subscribers × ₹${arpuInr.toFixed(2)}/mo × 12 × ${mult.toFixed(1)} yrs (${subsRecord!.periodEnd}${scopeNote})`,
        1,
      ),
    ),
    inputs,
    assumptions: {
      subscribers,
      arpuMonthlyInr: arpuInr,
      annualisedArpuInr: Number((arpuInr * 12).toFixed(2)),
      evPerSubscriberInr: Number(evPerSub.toFixed(2)),
      annualArpuMultiple: mult,
      metricPeriodEnd: subsRecord!.periodEnd,
      metricScope: subsRecord!.statementScope,
      multipleBasis: 'POLICY_DEFAULT',
    },
    allowsImputation: false,
    formulaId: 'EV_SUBSCRIBER',
    formulaVersion: FORMULA_VERSION,
    evidenceIds: ['EV-METHOD-EVSUB'],
  };
}

/* ------------------------------------------------------------------ evaluate */

/**
 * Evaluate every method the sector considers, in matrix order.
 *
 * Order of refusals, so a reader can always tell which one applied:
 *   1. excluded by policy for the sector (§A2 reason);
 *   2. not implemented in engine v1 (named);
 *   3. mandatory operating metric absent/unvalidated (R-3);
 *   4. mandatory statement input absent (named).
 */
export function evaluateMethods(context: MethodContext): readonly ValuationMethodResult[] {
  const results: ValuationMethodResult[] = [];
  for (const requirement of SECTOR_METHODS[context.sector]) {
    const exclusion = excludedReason(context.sector, requirement.methodId);
    if (exclusion !== null) {
      results.push(notApplicable(requirement.methodId, requirement.role, exclusion));
      continue;
    }
    if (!IMPLEMENTED.has(requirement.methodId)) {
      results.push(
        notApplicable(
          requirement.methodId,
          requirement.role,
          'METHOD_NOT_IMPLEMENTED_IN_ENGINE_V1: the method family has no implementation in this engine version, so it contributes nothing',
        ),
      );
      continue;
    }
    if (requirement.methodId === 'NAV_RESERVES' && context.sector !== 'Materials' && context.sector !== 'Energy') {
      results.push(
        notApplicable(
          'NAV_RESERVES',
          requirement.role,
          `METHOD_NOT_IMPLEMENTED_IN_ENGINE_V1: ${context.sector} reserve NAV has no implementation in this engine version`,
        ),
      );
      continue;
    }
    const usesCalculatorMetricLookup =
      requirement.methodId === 'REGULATED_ASSET_BASE' ||
      requirement.methodId === 'P_AUM' ||
      requirement.methodId === 'NAV_RESERVES' ||
      requirement.methodId === 'P_EMBEDDED_VALUE' ||
      requirement.methodId === 'EV_EBITDAX' ||
      requirement.methodId === 'EV_SUBSCRIBER';
    if (!usesCalculatorMetricLookup) {
      const gap = metricGap(context, requirement);
      if (gap !== null) {
        results.push(notApplicable(requirement.methodId, requirement.role, gap));
        continue;
      }
    }
    switch (requirement.methodId) {
      case 'DCF_FCFF':
        results.push(dcfFcff(context, requirement.role));
        break;
      case 'RESIDUAL_INCOME':
        results.push(residualIncome(context, requirement.role));
        break;
      case 'PE_RELATIVE':
        results.push(peRelative(context, requirement.role));
        break;
      case 'PB_RELATIVE':
        results.push(pbRelative(context, requirement.role));
        break;
      case 'EV_EBITDA':
        results.push(evEbitda(context, requirement.role));
        break;
      case 'EV_REVENUE':
        results.push(evRevenue(context, requirement.role));
        break;
      case 'DIVIDEND_DISCOUNT':
        results.push(dividendDiscount(context, requirement.role));
        break;
      case 'REGULATED_ASSET_BASE':
        results.push(regulatedAssetBase(context, requirement.role));
        break;
      case 'P_AUM':
        results.push(pAum(context, requirement.role));
        break;
      case 'NAV_RESERVES':
        results.push(navReserves(context, requirement.role));
        break;
      case 'P_EMBEDDED_VALUE':
        results.push(pEmbeddedValue(context, requirement.role));
        break;
      case 'EV_EBITDAX':
        results.push(evEbitdax(context, requirement.role));
        break;
      case 'EV_SUBSCRIBER':
        results.push(evSubscriber(context, requirement.role));
        break;
      default:
        results.push(notApplicable(requirement.methodId, requirement.role, 'METHOD_NOT_IMPLEMENTED_IN_ENGINE_V1'));
    }
  }
  return results;
}

export const METHOD_POLICY_NOTE = METHOD_MATRIX_NOTE;
export { ROLE_WEIGHTS };
