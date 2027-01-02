/**
 * W10 — the field-level issuer-to-engine mapping registry.
 *
 * Every declared input of the 13 certified sector engines appears here exactly once, with its meaning,
 * evidence source, mapping status, transformation, period, basis, scope, units/currency/scaling,
 * missing/zero/invalid semantics, freshness, data quality, confidence and calibration implications.
 *
 * The registry is *data*, not logic. Two rules keep it honest:
 *
 *  - A field is only `MAPPED` when a canonical `MetricId` in `contracts/operatingMetrics.ts` carries the
 *    same meaning, unit and direction as the frozen calibration expects. A canonical metric that is
 *    merely similarly named, differently scaled or differently directed is `CONFLICT`, never `MAPPED`.
 *  - A field is only `DERIVED` when a closed derivation in `DERIVATIONS` computes it from canonical line
 *    items. A ratio nobody defined is `UNMAPPED`; the engine's neutral default is not a substitute.
 *
 * The frozen engine sources are never modified: the field lists are transcribed from the certified
 * `metrics/*Metrics.ts` interfaces and the consumption evidence comes from the frozen `scoring/`,
 * `decision/` and `calibration` files named in each profile.
 */
import { CERTIFIED_ENGINES, CERTIFIED_ENGINES_V2, CERTIFIED_ENGINES_V3 } from '../../integration/EngineRegistry';
import type { MetricId } from '../contracts/operatingMetrics';
import type { LineItemId } from '../contracts/lineItems';
import type {
  DerivationId,
  EngineQualificationProfile,
  FieldApplicability,
  FieldMapping,
  FieldRequirement,
  FieldSource,
  FieldUnits,
  FieldVersionDisposition,
  MappingStatus,
} from './types';

/* ------------------------------------------------------------- derivations */

export interface DerivationDefinition {
  readonly id: DerivationId;
  readonly label: string;
  readonly formula: string;
  readonly requires: readonly LineItemId[];
  readonly requiresMetrics?: readonly MetricId[];
  readonly unit: string;
  /** How the derivation gets its inputs, stated so a reader can re-perform it. */
  readonly evidence: string;
  /** A declared deviation from the metric definition the engine's bands were calibrated on. */
  readonly deviation: string | null;
  /** Policy gate that must be enabled before the derivation may run; `NONE` means always allowed. */
  readonly policyGate: 'NONE' | 'CLOSING_BALANCE_DENOMINATOR';
}

export const DERIVATIONS: Readonly<Record<DerivationId, DerivationDefinition>> = Object.freeze({
  EBITDA_MARGIN_PCT: {
    id: 'EBITDA_MARGIN_PCT',
    label: 'EBITDA margin',
    formula: '100 × EBITDA ÷ REVENUE_FROM_OPERATIONS, EBITDA = PROFIT_BEFORE_TAX + FINANCE_COSTS + DEPRECIATION_AND_AMORTISATION (the canonical EBITDA derivation)',
    requires: ['EBITDA', 'REVENUE_FROM_OPERATIONS'],
    unit: 'PERCENT',
    evidence: 'normalized annual period: derived EBITDA (canonical derivation) and as-filed revenue from operations, same period and scope',
    deviation: null,
    policyGate: 'NONE',
  },
  REVENUE_GROWTH_YOY_PCT: {
    id: 'REVENUE_GROWTH_YOY_PCT',
    label: 'Revenue growth (year on year)',
    formula: '100 × (REVENUE_FROM_OPERATIONS_t − REVENUE_FROM_OPERATIONS_t−1) ÷ REVENUE_FROM_OPERATIONS_t−1',
    requires: ['REVENUE_FROM_OPERATIONS'],
    unit: 'PERCENT',
    evidence: 'two consecutive annual periods of the same issuer at one scope (fiscalYear_t = fiscalYear_t−1 + 1), both as filed',
    deviation: null,
    policyGate: 'NONE',
  },
  GROSS_DEBT_TO_EBITDA_X: {
    id: 'GROSS_DEBT_TO_EBITDA_X',
    label: 'Gross debt / EBITDA',
    formula: 'GROSS_DEBT ÷ EBITDA, where GROSS_DEBT is the W07 `capital-structure/1.0.0` aggregate (short-term borrowings + current maturities of long-term debt + long-term borrowings + lease liabilities at one instant)',
    requires: ['EBITDA'],
    unit: 'TIMES',
    evidence: 'assessment `buildCapitalStructure` grossDebt observation (period-aligned, declared-nil aware) and the same period’s derived EBITDA',
    deviation: 'gross debt is used, not net debt: the frozen calibration says only “Debt/EBITDA”, and W07 blocks net debt whenever CURRENT_INVESTMENTS or PREFERENCE_CAPITAL is unresolved. Using gross debt keeps a resolvable ratio resolvable and never substitutes the legacy derived NET_DEBT.',
    policyGate: 'NONE',
  },
  NET_PROFIT_TO_ASSETS_PCT: {
    id: 'NET_PROFIT_TO_ASSETS_PCT',
    label: 'Return on assets (closing balance)',
    formula: '100 × NET_PROFIT ÷ TOTAL_ASSETS at the same period end',
    requires: ['NET_PROFIT', 'TOTAL_ASSETS'],
    unit: 'PERCENT',
    evidence: 'normalized annual period: as-filed (or restated) net profit and total assets',
    deviation: 'period-end assets, not average assets: the IID contract carries no opening balance for the denominator, and the engine calibration does not state which convention its bands assume.',
    policyGate: 'CLOSING_BALANCE_DENOMINATOR',
  },
  NET_PROFIT_TO_EQUITY_PCT: {
    id: 'NET_PROFIT_TO_EQUITY_PCT',
    label: 'Return on equity (closing balance)',
    formula: '100 × NET_PROFIT ÷ TOTAL_EQUITY at the same period end',
    requires: ['NET_PROFIT', 'TOTAL_EQUITY'],
    unit: 'PERCENT',
    evidence: 'normalized annual period: as-filed (or restated) net profit and total equity',
    deviation: 'period-end equity, not average equity, for the same reason as ROA.',
    policyGate: 'CLOSING_BALANCE_DENOMINATOR',
  },
  OPERATING_MARGIN_PCT: {
    id: 'OPERATING_MARGIN_PCT',
    label: 'Operating margin',
    formula: '100 × EBIT ÷ REVENUE_FROM_OPERATIONS, EBIT = PROFIT_BEFORE_TAX + FINANCE_COSTS (the canonical EBIT derivation)',
    requires: ['EBIT', 'REVENUE_FROM_OPERATIONS'],
    unit: 'PERCENT',
    evidence: 'normalized annual period: derived EBIT and as-filed revenue from operations',
    deviation: null,
    policyGate: 'NONE',
  },
  CAPEX_TO_REVENUE_PCT: {
    id: 'CAPEX_TO_REVENUE_PCT',
    label: 'Capital expenditure intensity',
    formula: '100 × CAPITAL_EXPENDITURE ÷ REVENUE_FROM_OPERATIONS',
    requires: ['CAPITAL_EXPENDITURE', 'REVENUE_FROM_OPERATIONS'],
    unit: 'PERCENT',
    evidence: 'normalized annual period: as-filed capital expenditure (cash-flow statement) and revenue from operations; a missing capital expenditure blocks the field rather than being treated as nil',
    deviation: 'capex is measured against revenue because the frozen bands (2/4/10 and 5/15/30 percentage points) are percentage thresholds; the engines do not state an alternative denominator.',
    policyGate: 'NONE',
  },
  CM_AUM_GROWTH_YOY_PCT: {
    id: 'CM_AUM_GROWTH_YOY_PCT',
    label: 'Closing AUM growth (year on year)',
    formula: '100 × (CM_AUM_t − CM_AUM_t−1) ÷ CM_AUM_t−1',
    requires: [],
    requiresMetrics: ['CM_AUM'],
    unit: 'PERCENT',
    evidence:
      'two consecutive annual consolidated observations of canonical operating metric CM_AUM (fiscalYear_t = fiscalYear_t−1 + 1), both validation=VALID, PRESENT, finite, freshness-checked, with CM_AUM_t−1 > 0; scoped to AMC subsectors only',
    deviation:
      'computes YoY closing AUM growth from two consecutive annual CM_AUM observations rather than requiring a separate pre-computed growth metric; applies only to asset-management / AMC issuers (PA 005).',
    policyGate: 'NONE',
  },
  BACKLOG_TO_REVENUE_X: {
    id: 'BACKLOG_TO_REVENUE_X',
    label: 'Order backlog / revenue',
    formula: '(IN_ORDER_BOOK × 10,000,000) ÷ REVENUE_FROM_OPERATIONS',
    requires: ['REVENUE_FROM_OPERATIONS'],
    requiresMetrics: ['IN_ORDER_BOOK'],
    unit: 'TIMES',
    evidence:
      'same pinned annual consolidated period: canonical IN_ORDER_BOOK (INR_CRORE, scaled by 1e7 to INR, BALANCE_SHEET freshness window) divided by REVENUE_FROM_OPERATIONS (INR at UNIT scale, P&L freshness window, > 0); scoped to order-book industrials subsectors (PA 038)',
    deviation:
      'bridges canonical IN_ORDER_BOOK level (INR_CRORE) into the engine’s backlog-to-revenue multiple by explicit 1e7 crore-to-INR conversion at identical periodEnd and CONSOLIDATED scope; explicit non-order-book subsectors resolve to NOT_APPLICABLE.',
    policyGate: 'NONE',
  },
  ROCE_CLOSING_PCT: {
    id: 'ROCE_CLOSING_PCT',
    label: 'Return on capital employed (closing balance)',
    formula: '100 × EBIT ÷ (TOTAL_EQUITY + GROSS_DEBT), EBIT = PROFIT_BEFORE_TAX + FINANCE_COSTS and GROSS_DEBT = W07 capital-structure/1.0.0 aggregate at the same pinned period end',
    requires: ['EBIT', 'TOTAL_EQUITY'],
    unit: 'PERCENT',
    evidence:
      'normalized annual period: derived EBIT, as-filed (or restated) TOTAL_EQUITY, and assessment `buildCapitalStructure` grossDebt observation (period-aligned, declared-nil aware) at the same pinned periodEnd and CONSOLIDATED scope (PA 037)',
    deviation:
      'period-end capital employed (TOTAL_EQUITY + W07 GROSS_DEBT), not average capital employed: the IID contract carries no opening capital-employed balance, and the engine calibration does not state which convention its bands assume.',
    policyGate: 'CLOSING_BALANCE_DENOMINATOR',
  },
  FEE_MIX_PCT: {
    id: 'FEE_MIX_PCT',
    label: 'Management and franchise fee mix',
    formula: '100 × MANAGEMENT_AND_FRANCHISE_FEE_REVENUE ÷ REVENUE_FROM_OPERATIONS (V4 line item; verified filed 0 or bound V3/V4 NIL_BY_DISCLOSURE yields 0%; MISSING refuses)',
    requires: ['MANAGEMENT_AND_FRANCHISE_FEE_REVENUE', 'REVENUE_FROM_OPERATIONS'],
    unit: 'PERCENT',
    evidence:
      'normalized annual consolidated period (dataset schema V4): as-filed MANAGEMENT_AND_FRANCHISE_FEE_REVENUE (PRESENT >= 0 or bound NIL_BY_DISCLOSURE with nilBinding section=PNL, class=INCOME) divided by REVENUE_FROM_OPERATIONS (> 0), same period and CONSOLIDATED scope (PA 015)',
    deviation:
      'bound NIL_BY_DISCLOSURE on MANAGEMENT_AND_FRANCHISE_FEE_REVENUE is explicitly permitted to contribute 0 fee revenue (like W07 gross-debt components); omitted/blank rows stay MISSING and unbound NIL rows are refused.',
    policyGate: 'NONE',
  },
  RAB_GROWTH_YOY_PCT: {
    id: 'RAB_GROWTH_YOY_PCT',
    label: 'Regulated asset-base growth (year on year)',
    formula: '100 × (UM_RAB_t − UM_RAB_t−1) ÷ UM_RAB_t−1',
    requires: [],
    requiresMetrics: ['UM_RAB'],
    unit: 'PERCENT',
    evidence:
      'two consecutive annual consolidated observations of canonical operating metric UM_RAB (fiscalYear_t = fiscalYear_t−1 + 1), both validation=VALID, PRESENT, finite, freshness-checked, with UM_RAB_t−1 > 0; scoped to regulated utilities subsectors only (PA 024)',
    deviation:
      'computes YoY regulated asset-base growth from two consecutive annual UM_RAB observations rather than requiring a pre-computed growth metric; applies only to regulated utility subsectors (not ipp-merchant).',
    policyGate: 'NONE',
  },
  EV_TO_TRAILING_EBITDA_X: {
    id: 'EV_TO_TRAILING_EBITDA_X',
    label: 'EV / trailing consolidated EBITDA',
    formula:
      '((price × SHARES_OUTSTANDING) + netDebt + NON_CONTROLLING_INTEREST + PREFERENCE_CAPITAL − associatesAndJV) ÷ EBITDA at one pinned consolidated period end',
    requires: ['EBITDA', 'SHARES_OUTSTANDING', 'NON_CONTROLLING_INTEREST', 'PREFERENCE_CAPITAL'],
    unit: 'TIMES',
    evidence:
      'dataset schema V5 CONSOLIDATED annual period: governed R-6 selectPrice INR share price (within 7 days of asOf, corporate-action adjusted across [periodEnd, priceAsOf]), closing SHARES_OUTSTANDING > 0 (never DILUTED_SHARES), W07 netDebt (complete same-instant debt and cash/investments), PRESENT or V3/V4/V5 bound NIL_BY_DISCLOSURE NON_CONTROLLING_INTEREST and PREFERENCE_CAPITAL at periodEnd, L-036 associatesAndJV (carrying value if PRESENT at periodEnd, 0 if NIL_BY_DISCLOSURE or POLICY_ZERO_UNAVAILABLE), divided by same-period EBITDA > 0 (PA 036)',
    deviation:
      'uses trailing 1y consolidated EBITDA rather than a cyclically-adjusted mid-cycle EBITDA (explicitly authorized by PA 036); W07 capital-structure refusal applies for incomplete netDebt / minority / preference claims, missing closing SHARES_OUTSTANDING, unadjusted corporate-action boundary, or non-positive EBITDA.',
    policyGate: 'NONE',
  },
  RD_INTENSITY_PCT: {
    id: 'RD_INTENSITY_PCT',
    label: 'R&D intensity',
    formula:
      '100 × (RD_EXPENSE_RECOGNISED + RD_DEVELOPMENT_CAPITALISED) ÷ REVENUE_FROM_OPERATIONS (V5 line items; verified filed 0 or bound V3/V4/V5 NIL_BY_DISCLOSURE contributes 0; omitted rows refuse)',
    requires: ['RD_EXPENSE_RECOGNISED', 'RD_DEVELOPMENT_CAPITALISED', 'REVENUE_FROM_OPERATIONS'],
    unit: 'PERCENT',
    evidence:
      'dataset schema V5 CONSOLIDATED annual period: RD_EXPENSE_RECOGNISED (PRESENT ≥ 0 or bound NIL_BY_DISCLOSURE with nilBinding section=PNL, class=EXPENSES) plus RD_DEVELOPMENT_CAPITALISED (PRESENT ≥ 0 or bound NIL_BY_DISCLOSURE with nilBinding section=CF, class=CASH_FLOW) divided by REVENUE_FROM_OPERATIONS > 0 at one periodEnd within P&L freshness window (PA 047 / 056)',
    deviation:
      'bound NIL_BY_DISCLOSURE on RD_EXPENSE_RECOGNISED or RD_DEVELOPMENT_CAPITALISED is explicitly permitted to contribute 0; blank/omitted items remain MISSING (`FIELD_DERIVATION_INPUT_MISSING`) and unbound NIL cells refuse (`FIELD_NIL_NOT_ZERO`).',
    policyGate: 'NONE',
  },
  FCF_YIELD_MCAP_PCT: {
    id: 'FCF_YIELD_MCAP_PCT',
    label: 'FCF yield on market capitalisation',
    formula:
      '100 × (OPERATING_CASH_FLOW − CAPITAL_EXPENDITURE) ÷ (R-6 closing price × SHARES_OUTSTANDING), closing SHARES_OUTSTANDING only (DILUTED_SHARES is never substituted, PA 036), signed free cash flow preserved (PA-PH-A-03)',
    requires: ['OPERATING_CASH_FLOW', 'CAPITAL_EXPENDITURE', 'SHARES_OUTSTANDING'],
    unit: 'PERCENT',
    evidence:
      'CONSOLIDATED annual period: as-filed OPERATING_CASH_FLOW and CAPITAL_EXPENDITURE for the period, one ASSESSABLE EQUITY security with an admissible R-6 price on or before the evaluation clock, and closing SHARES_OUTSTANDING evidenced at the same period end (dataset schema V5+). A negative numerator stays negative and is carried into the lowest band rather than floored at zero.',
    deviation:
      'Market capitalisation is computed from a closing share count and a point-in-time R-6 price; the engine’s bands were calibrated on reported FCF yield, so the ratio basis is declared here rather than averaged.',
    policyGate: 'NONE',
  },
  TELECOM_FCF_YIELD_MCAP_PCT: {
    id: 'TELECOM_FCF_YIELD_MCAP_PCT',
    label: 'Telecom FCF yield on market capitalisation',
    formula:
      '100 × (OPERATING_CASH_FLOW − CAPITAL_EXPENDITURE − LEASE_PRINCIPAL_PAID) ÷ (R-6 closing price × SHARES_OUTSTANDING); spectrum/licence payments stay inside CAPITAL_EXPENDITURE (PA-PH-A-04)',
    requires: ['OPERATING_CASH_FLOW', 'CAPITAL_EXPENDITURE', 'LEASE_PRINCIPAL_PAID', 'SHARES_OUTSTANDING'],
    unit: 'PERCENT',
    evidence:
      'CONSOLIDATED annual period: as-filed OPERATING_CASH_FLOW, CAPITAL_EXPENDITURE and Ind AS 7 LEASE_PRINCIPAL_PAID for the same period, one ASSESSABLE EQUITY security with an admissible R-6 price, and closing SHARES_OUTSTANDING at the same period end (dataset schema V6). Ind AS 116 tower-lease principal is deducted once and is never netted into operating cash flow.',
    deviation: null,
    policyGate: 'NONE',
  },
  PE_RATIO_X: {
    id: 'PE_RATIO_X',
    label: 'Price/earnings multiple',
    formula:
      '(R-6 closing price × SHARES_OUTSTANDING) ÷ NET_PROFIT_ATTRIBUTABLE_TO_OWNERS; earnings ≤ 0 are refused, never inverted into a cheap multiple (PA-PH-A-05)',
    requires: ['SHARES_OUTSTANDING', 'NET_PROFIT_ATTRIBUTABLE_TO_OWNERS'],
    unit: 'TIMES',
    evidence:
      'CONSOLIDATED annual period: one ASSESSABLE EQUITY security with an admissible R-6 price on or before the evaluation clock, closing SHARES_OUTSTANDING at the period end (dataset schema V5+), and net profit attributable to owners of the same period and scope. Zero earnings refuse with FIELD_ZERO_DENOMINATOR; negative earnings refuse with FIELD_NEGATIVE_BASE — the two existing refusal codes, whose meanings already cover this boundary.',
    deviation: null,
    policyGate: 'NONE',
  },
  FFO_TO_GROSS_DEBT_PCT: {
    id: 'FFO_TO_GROSS_DEBT_PCT',
    label: 'FFO / gross debt',
    formula:
      '100 × (OCF_BEFORE_WORKING_CAPITAL − INCOME_TAX_PAID − INTEREST_PAID) ÷ GROSS_DEBT, where GROSS_DEBT is the W07 aggregate; GROSS_DEBT ≤ 0 refuses with FIELD_ZERO_DENOMINATOR rather than scoring a debt-free issuer (PA-PH-A-09)',
    requires: ['OCF_BEFORE_WORKING_CAPITAL', 'INCOME_TAX_PAID', 'INTEREST_PAID'],
    unit: 'PERCENT',
    evidence:
      'CONSOLIDATED annual period: Ind AS 7 OCF_BEFORE_WORKING_CAPITAL (V6), INCOME_TAX_PAID and INTEREST_PAID of the same period, and the W07 gross-debt aggregate evidenced at one balance-sheet instant matching the period end. FFO is not operating cash flow: the working-capital swing is excluded at the source instead of being netted out of OCF.',
    deviation: null,
    policyGate: 'NONE',
  },
  IN_ORDER_GROWTH_YOY_PCT: {
    id: 'IN_ORDER_GROWTH_YOY_PCT',
    label: 'Order growth (year on year)',
    formula:
      '100 × (IN_ORDER_INTAKE_t − IN_ORDER_INTAKE_t−1) ÷ IN_ORDER_INTAKE_t−1 on the approved order-intake basis: binding order value only, net of cancellations, consolidated scope (PA-PH-A-11)',
    requires: ['IN_ORDER_INTAKE'],
    unit: 'PERCENT',
    evidence:
      'CONSOLIDATED annual period and the immediately preceding fiscal year of the same scope: IN_ORDER_INTAKE (V6) present as a number in both. The prior base must be positive; a zero prior base refuses with FIELD_ZERO_DENOMINATOR and a negative one with FIELD_NEGATIVE_BASE. No substitute intake measure, cancellation adjustment or vendor order series is used.',
    deviation: null,
    policyGate: 'NONE',
  },
  PROJECT_RISK_EXPOSURE_PCT: {
    id: 'PROJECT_RISK_EXPOSURE_PCT',
    label: 'Project risk exposure',
    formula:
      '100 × CONTRACT_ASSETS_UNBILLED ÷ REVENUE_FROM_OPERATIONS (PA-PH-A-16); applicable strictly to Industrials eandc/epc, NOT_APPLICABLE elsewhere with the risk pillar renormalised to 100% IM-003',
    requires: ['CONTRACT_ASSETS_UNBILLED', 'REVENUE_FROM_OPERATIONS'],
    unit: 'PERCENT',
    evidence:
      'CONSOLIDATED annual period: the disclosed unbilled portion of Ind AS 115 contract assets (V6) and revenue from operations of the same period and scope. The unbilled subset is never inferred from the contract-asset total, and no fallback order-book or receivables proxy is substituted.',
    deviation: null,
    policyGate: 'NONE',
  },

  // ---- W11-DB (Batch 5 methodology; owner-approved 2026-12-04) ----------------
  RECEIVABLE_DAYS: {
    id: 'RECEIVABLE_DAYS',
    label: 'Trade receivables days (closing balance)',
    formula: '365 × TRADE_RECEIVABLES ÷ REVENUE_FROM_OPERATIONS, both at the same pinned period end (closing receivables, never an average)',
    requires: ['TRADE_RECEIVABLES', 'REVENUE_FROM_OPERATIONS'],
    unit: 'DAYS',
    evidence:
      'normalized annual period: as-filed (or restated) trade receivables at the pinned period end and revenue from operations for the same period, CONSOLIDATED scope (PA 008)',
    deviation:
      'period-end receivables (closing), not average receivables: the IID contract carries no opening receivables balance and the calibration states no averaging convention.',
    policyGate: 'CLOSING_BALANCE_DENOMINATOR',
  },
  ROIC_PCT: {
    id: 'ROIC_PCT',
    label: 'Return on invested capital (closing balance)',
    formula:
      '100 × NOPAT ÷ (TOTAL_EQUITY + GROSS_DEBT − CASH_AND_CASH_EQUIVALENTS); NOPAT = EBIT × (1 − effective tax rate), EBIT = PROFIT_BEFORE_TAX + FINANCE_COSTS and GROSS_DEBT = W07 capital-structure/1.0.0 aggregate at the same pinned period end',
    requires: ['PROFIT_BEFORE_TAX', 'FINANCE_COSTS', 'TAX_EXPENSE', 'TOTAL_EQUITY', 'CASH_AND_CASH_EQUIVALENTS'],
    unit: 'PERCENT',
    evidence:
      'normalized annual period: as-filed (or restated) profit before tax, finance costs, tax expense, total equity and cash at one period end, plus the W07 gross-debt aggregate (PA 017 / PA 034, shared definition)',
    deviation:
      'closing invested capital that excludes CURRENT_INVESTMENTS and deducts cash; the effective tax rate is taken from the same period and refused outside [0, 1], with no statutory fallback. Both choices are declared because the contract carries no opening capital-employed balance and W07 refuses a missing CURRENT_INVESTMENTS.',
    policyGate: 'CLOSING_BALANCE_DENOMINATOR',
  },
  MARGIN_RESILIENCE_INDEX: {
    id: 'MARGIN_RESILIENCE_INDEX',
    label: 'Margin resilience index',
    formula:
      'clamp(1 − population standard deviation ÷ mean, 0, 1) over the EBITDA-margin series of up to five consecutive annual CONSOLIDATED periods (three minimum)',
    requires: ['EBITDA', 'REVENUE_FROM_OPERATIONS'],
    unit: 'INDEX',
    evidence:
      'three to five consecutive annual consolidated periods of as-filed (or restated) EBITDA and revenue from operations, ending at the target period end (PA 031)',
    deviation:
      'three-period minimum when five consecutive periods are not filed, and population (not sample) deviation so the result does not depend on a statistical convention; a mean margin at or below zero is refused rather than divided into a meaningless index.',
    policyGate: 'NONE',
  },
});

/* ----------------------------------------------------------------- helpers */

export type FieldDeclaration = {
  readonly field: string;
  readonly label: string;
  readonly type: 'number' | 'string' | 'string[]' | 'boolean';
  readonly optional: boolean;
  readonly requirement: FieldRequirement;
  readonly status: MappingStatus;
  readonly meaning: string;
  /** Unit the frozen calibration expects, e.g. `PERCENT`, `TIMES`, `INR crore`, `count`. */
  readonly engineUnit: string;
  readonly currency: string | null;
  readonly scale: string;
  readonly sourceUnit: string | null;
  readonly calibration: string;
  readonly applicability?: FieldApplicability;
  readonly source: FieldSource;
  readonly evidenceSource?: string;
  readonly transformation?: string;
  readonly missing?: string;
  readonly zero?: string;
  readonly invalid?: string;
  readonly confidence?: string;
  readonly period?: string;
  readonly basis?: string;
  readonly scope?: string;
  readonly freshness?: string;
  readonly dataQuality?: string;
  /**
   * Dispositions of this field in engine versions LATER than the certified one. The `requirement` and
   * `status` above always describe the certified contract and are never rewritten to express a later
   * version's decision — see `FieldVersionDisposition` in `types.ts`.
   */
  readonly laterVersions?: readonly FieldVersionDisposition[];
};

const ANNUAL = 'Latest annual period (periodType=ANNUAL) at the pinned period end; no quarter, TTM or mixed-period figure is substituted';
const INSTANT = 'Balance-sheet instant at the pinned period end; the aggregate must resolve to exactly one instant (W07 one-instant rule)';
const BASIS = 'AS_FILED, or RESTATED when the dataset prefers a restatement and it is recorded; IMPUTED refused';
const SCOPE = 'CONSOLIDATED only; a standalone row or a scope substitution is refused, never silently accepted';
const FRESH_PNL = 'freshness-policy/1.0.0: P&L value no older than 200 days after period end';
const FRESH_BS = 'freshness-policy/1.0.0: balance-sheet value no older than 250 days after period end';
const QUALITY_DIRECT =
  'A canonical operating-metric record: validation=VALID, sourceClass at or above the metric’s minimum, unit equal to the canonical unit, observedAt not after the evaluation clock';
const QUALITY_DERIVED =
  'Every input is a PRESENT as-filed/restated observation in one period at one scope; any missing, nil, imputed or unavailable input blocks the derivation';

function defaultEvidenceSource(source: FieldSource, reason: string, status: MappingStatus): string {
  if (source.kind === 'OPERATING_METRIC') {
    const qualifier = status === 'CONFLICT' ? ' (calibration conflict: the canonical unit/scale/direction does not match this input)' : '';
    return `IID operating metric '${source.metricId}' in operatingMetrics.csv${qualifier}`;
  }
  if (source.kind === 'DERIVATION') return DERIVATIONS[source.derivationId].evidence;
  if (source.kind === 'SUBSECTOR_OPERATING_METRIC') {
    const choices = Object.entries(source.metricBySubsector).map(([subsector, metricId]) => `${subsector} → '${metricId}'`);
    return `IID operating metric in operatingMetrics.csv chosen by the governed issuer.subSegment: ${choices.join(', ')}`;
  }
  if (source.kind === 'ISSUER_SUBSECTOR') return 'dataset roster issuer.subSegment (governed classification field), matched against a closed vocabulary';
  if (source.kind === 'ISSUER_CLINICAL_QUALITY') {
    return 'dataset roster issuer.clinicalQuality (governed V5 regulatory/clinical quality standing: status PASS | FAIL, closed reasonCode, asOf, sourceRef)';
  }
  if (source.kind === 'ISSUER_BUSINESS_MODEL') {
    return 'dataset roster issuer.businessModel and optional hospitalityInventorySharePct (governed V5 Hospitality operating-model field)';
  }
  if (source.kind === 'ISSUER_ARCHETYPE') {
    if (isMaterialsArchetypeVocabulary(source.vocabulary)) {
      return 'dataset roster issuer.archetype (governed V5 materials archetype field; revenueMixPct is not consulted for materials)';
    }
    return 'dataset roster issuer.archetype and optional revenueMixPct (governed V5 archetype field)';
  }
  if (source.kind === 'ISSUER_HYBRID_DOMINANT') {
    return 'dataset roster issuer.hybridDominant (governed V5 Technology dominant atomic archetype required when archetype = hybrid)';
  }
  return `none established — ${reason}`;
}

/** The materials archetype vocabulary is the only 4-value archetype set; it is never mix-cross-checked. */
function isMaterialsArchetypeVocabulary(vocabulary: readonly string[]): boolean {
  return vocabulary.length === 4 && ['integrated', 'producer', 'processor', 'hybrid'].every((value) => vocabulary.includes(value));
}

function defaultTransformation(source: FieldSource, status: MappingStatus, reason: string): string {
  if (status === 'CONFLICT') return 'none — no transformation makes the available source equal to this input’s calibrated meaning';
  if (status === 'UNMAPPED' || source.kind === 'NONE') return `none — no mapping authorized${reason === '' ? '' : ` (${reason})`}`;
  if (source.kind === 'OPERATING_METRIC') return 'identity — the canonical observation is passed unchanged: no scaling, currency conversion, sign change or unit reinterpretation';
  if (source.kind === 'DERIVATION') return DERIVATIONS[source.derivationId].formula;
  if (source.kind === 'SUBSECTOR_OPERATING_METRIC') {
    return 'identity — the subsegment’s own canonical observation is passed unchanged; commodities are never summed or converted. CONSOLIDATED records of an ANNUAL period only';
  }
  if (source.kind === 'ISSUER_CLINICAL_QUALITY') {
    return 'validate governed regulatory standing (status, closed reasonCode consistency, non-future asOf within balance-sheet freshness window, non-empty sourceRef), then pass PASS | FAIL unchanged';
  }
  if (source.kind === 'ISSUER_BUSINESS_MODEL') {
    return 'case/separator normalisation against 5-enum vocabulary (owned | leased | managed | franchised | asset-light), cross-checked against hospitalityInventorySharePct when supplied (>=50% atomic, else >=60% managed+franchised => asset-light; tie/conflict refused)';
  }
  if (source.kind === 'ISSUER_ARCHETYPE') {
    if (isMaterialsArchetypeVocabulary(source.vocabulary)) {
      return 'case/separator normalisation against the closed 4-enum materials vocabulary (integrated | producer | processor | hybrid); revenueMixPct is never substituted for materials';
    }
    return source.vocabulary.includes('hybrid')
      ? 'case/separator normalisation against closed 9-enum Technology archetype vocabulary, cross-checked against revenueMixPct when supplied (>=60% atomic, else hybrid)'
      : 'case/separator normalisation against closed 5-enum Industrials archetype vocabulary, cross-checked against revenueMixPct when supplied (>=60% single archetype, else diversified)';
  }
  if (source.kind === 'ISSUER_HYBRID_DOMINANT') {
    return 'resolved only when Technology archetype = hybrid: case/separator normalisation of hybridDominant against closed 8-enum atomic archetype vocabulary; OPTIONAL_ABSENT when non-hybrid';
  }
  return 'case/separator normalisation, then exact membership of the closed vocabulary; no fuzzy or partial match';
}

function materialize(engineId: string, engineVersion: string, declaration: FieldDeclaration): FieldMapping {
  const reason = declaration.source.kind === 'NONE' ? declaration.source.reason : '';
  const balanceSheetDerivations: readonly DerivationId[] = [
    'GROSS_DEBT_TO_EBITDA_X',
    'NET_PROFIT_TO_ASSETS_PCT',
    'NET_PROFIT_TO_EQUITY_PCT',
    'CM_AUM_GROWTH_YOY_PCT',
    'BACKLOG_TO_REVENUE_X',
    'ROCE_CLOSING_PCT',
    'RAB_GROWTH_YOY_PCT',
    'EV_TO_TRAILING_EBITDA_X',
  ];
  const freshnessKind: 'PNL' | 'BALANCE_SHEET' =
    declaration.freshness === FRESH_BS ||
    (declaration.source.kind === 'DERIVATION' && balanceSheetDerivations.includes(declaration.source.derivationId))
      ? 'BALANCE_SHEET'
      : 'PNL';
  const units: FieldUnits = Object.freeze({
    engineUnit: declaration.engineUnit,
    currency: declaration.currency,
    scale: declaration.scale,
    sourceUnit: declaration.sourceUnit,
  });
  const status = declaration.status;
  const missing =
    declaration.missing ??
    (status === 'UNMAPPED' || status === 'CONFLICT'
      ? 'The input has no authorized source, so its absence is a structural refusal: the frozen engine would substitute a neutral default or renormalise over a partial pillar, which qualification never permits.'
      : 'An absent observation is MISSING, never zero: NIL_BY_DISCLOSURE is a positive statement and is not a value; NOT_COMPUTABLE and unavailable-source reasons are published unchanged and block the input.');
  const zero =
    declaration.zero ??
    (status === 'MAPPED'
      ? 'A reported zero is a value only when presence=PRESENT with a filing source and the canonical range admits it; NIL_BY_DISCLOSURE is not zero and never becomes one.'
      : status === 'DERIVED'
        ? 'A zero is usable only where the formula admits it; a zero denominator is refused with FIELD_ZERO_DENOMINATOR rather than divided into an infinite or silent zero result.'
        : 'Not applicable: no value can be supplied for this input, so no zero is ever fabricated.');
  const invalid =
    declaration.invalid ??
    (status === 'UNMAPPED' || status === 'CONFLICT'
      ? 'Any supplied value would be unsupported: the pairing of source and calibration is the defect, not the number.'
      : 'Non-finite values, out-of-range values, unit mismatch, unvalidated metrics, a source class below the floor, scope/period mismatch, staleness, imputation and post-dated observations are each refused with their own code.');
  const confidence =
    declaration.confidence ??
    (status === 'MAPPED'
      ? 'High: canonical, validated, filing-backed observation consumed without transformation.'
      : status === 'DERIVED'
        ? 'Reduced: derives from filings (basis=DERIVED) whose formula is declared; the engine’s bands were calibrated on as-reported metrics, and any declared deviation is surfaced on the field.'
        : status === 'CONFLICT'
          ? 'None: the calibration and the available semantics disagree, so the field must not be populated.'
          : 'None: no governed source exists for this input.');
  return Object.freeze({
    engineId,
    engineVersion,
    field: declaration.field,
    label: declaration.label,
    declaredType: declaration.type,
    optionalInInterface: declaration.optional,
    requirement: declaration.requirement,
    status,
    meaning: declaration.meaning,
    evidenceSource: declaration.evidenceSource ?? defaultEvidenceSource(declaration.source, reason, status),
    transformation: declaration.transformation ?? defaultTransformation(declaration.source, status, reason),
    period: declaration.period ?? ANNUAL,
    basis: declaration.basis ?? BASIS,
    scope: declaration.scope ?? SCOPE,
    units,
    missingSemantics: missing,
    zeroSemantics: zero,
    invalidSemantics: invalid,
    freshness: declaration.freshness ?? FRESH_PNL,
    freshnessKind,
    dataQuality: declaration.dataQuality ?? (status === 'DERIVED' ? QUALITY_DERIVED : QUALITY_DIRECT),
    confidence,
    calibrationImplication: declaration.calibration,
    applicability: declaration.applicability ?? Object.freeze({ kind: 'ALWAYS' }),
    source: declaration.source,
    ...(declaration.laterVersions === undefined
      ? {}
      : { laterVersions: Object.freeze(declaration.laterVersions.map((entry) => Object.freeze({ ...entry }))) }),
  });
}

function metric(id: MetricId): FieldSource {
  return { kind: 'OPERATING_METRIC', metricId: id };
}

function derived(id: DerivationId): FieldSource {
  return { kind: 'DERIVATION', derivationId: id };
}

function subsector(vocabulary: readonly string[]): FieldSource {
  return { kind: 'ISSUER_SUBSECTOR', vocabulary: Object.freeze([...vocabulary]) };
}

function clinicalQuality(vocabulary: readonly ('PASS' | 'FAIL')[]): FieldSource {
  return { kind: 'ISSUER_CLINICAL_QUALITY', vocabulary: Object.freeze([...vocabulary]) };
}

function businessModel(vocabulary: readonly string[]): FieldSource {
  return { kind: 'ISSUER_BUSINESS_MODEL', vocabulary: Object.freeze([...vocabulary]) };
}

function archetypeSource(vocabulary: readonly string[]): FieldSource {
  return { kind: 'ISSUER_ARCHETYPE', vocabulary: Object.freeze([...vocabulary]) };
}

function hybridDominantSource(vocabulary: readonly string[]): FieldSource {
  return { kind: 'ISSUER_HYBRID_DOMINANT', vocabulary: Object.freeze([...vocabulary]) };
}

function subsectorMetric(metricBySubsector: Readonly<Record<string, MetricId>>): FieldSource {
  return { kind: 'SUBSECTOR_OPERATING_METRIC', metricBySubsector: Object.freeze({ ...metricBySubsector }) };
}

function none(reason: string): FieldSource {
  return { kind: 'NONE', reason };
}

/** Declared-but-unread input: published for audit, never a readiness obstacle. */
function unused(declaration: Omit<FieldDeclaration, 'requirement'>): FieldDeclaration {
  return { ...declaration, requirement: 'DECLARED_UNUSED' };
}

/** Decision override flag: absent means "no adverse event declared", a recorded limitation. */
function flag(field: string, label: string, engineConsumption: string, type: 'boolean' | 'string' = 'boolean'): FieldDeclaration {
  return {
    field,
    label,
    type,
    optional: true,
    requirement: 'DECISION_FLAG',
    status: 'UNMAPPED',
    meaning: `Adverse-event / governance override flag read by the frozen decision engine (${engineConsumption}).`,
    engineUnit: 'FLAG',
    currency: null,
    scale: 'boolean (or a closed literal string where the engine compares a literal)',
    sourceUnit: null,
    calibration: `Drives a decision override only. Qualification records that the dataset contract has no governed field for this declaration, so the engine will run without it; that limitation is published and never read as evidence that no adverse event occurred.`,
    source: none('the dataset contract has no adverse-event / governance declaration field'),
    freshness: 'Not applicable: a flag has no period, and its absence is not evidence.',
    dataQuality: 'No governed source; the limitation is reported rather than approximated.',
  };
}

/* ================================================================= AUTO ==== */

const AUTO_FIELDS: readonly FieldDeclaration[] = [
  {
    field: 'AU-001',
    label: 'Production volume',
    type: 'number',
    optional: true,
    requirement: 'REQUIRED',
    status: 'MAPPED',
    meaning: 'Annual OEM vehicle production count in raw units; wholesale dispatches are not production and do not qualify (OEM issuers only; suppliers/auto-components are NOT_APPLICABLE).',
    engineUnit: 'COUNT',
    currency: null,
    scale: '1 = one produced vehicle; frozen bands <50,000 / 50,000–100,000 / 100,000–150,000 / ≥150,000',
    sourceUnit: 'COUNT; canonical AU_PRODUCTION_VOLUME range 0+ (V5)',
    calibration:
      'Feeds quality (weight 0.5, paired with market share) and valuation (weight 0.5). Mapped under dataset schema V5 to canonical AU_PRODUCTION_VOLUME in raw annual vehicle production units (PA 054, production only). Applies to OEM subsegments only; auto-component / supplier issuers resolve to NOT_APPLICABLE (never proxy SKU component volume), and W11 refuses v1.0.0 execution when omitted because AutoScoreEngine drops 50% of quality and valuation weight without governed v2.0.0 handling.',
    applicability: Object.freeze({
      kind: 'SUBSECTOR',
      applicableSubsectors: Object.freeze(['oem']),
      notApplicableSubsectors: Object.freeze(['supplier', 'auto-component', 'auto-components', 'components', 'tier-1', 'tier-2']),
      engineOmissionSafety: 'UNSAFE_THROWS_OR_NEUTRAL_DEFAULT',
      rationale: 'PA 054: vehicle unit volume applies to OEMs only; auto-component/supplier issuers resolve NOT_APPLICABLE and require v2.0.0.',
    }),
    source: metric('AU_PRODUCTION_VOLUME'),
    missing:
      'An absent AU_PRODUCTION_VOLUME observation for an OEM is MISSING, never zero, and an issuer that discloses only dispatches is MISSING too; supplier / auto-component subsegments resolve to NOT_APPLICABLE without substituting component SKU counts.',
    dataQuality:
      'Canonical AU_PRODUCTION_VOLUME record (dataset schema V5): validation=VALID, sourceClass at or above OPERATOR_ENTERED, unit COUNT (raw units, not thousands/lakhs), observedAt not after asOf',
  },
  {
    field: 'AU-002',
    label: 'Capacity utilisation',
    type: 'number',
    optional: true,
    requirement: 'REQUIRED',
    status: 'MAPPED',
    meaning: 'Utilised capacity as a share of installed capacity.',
    engineUnit: 'PERCENT',
    currency: null,
    scale: '1 = one percentage point',
    sourceUnit: 'PERCENT; canonical AU_CAPACITY_UTILISATION range 0–100; the consumer multiplies by 100 only if it is handed a 0–1 ratio',
    calibration:
      'Feeds the growth pillar (weight 0.5, with revenue growth). The frozen bands are `<5`, `5–7`, `7–10`, `≥10`, which cannot be a percentage of installed capacity: any realistic utilisation (e.g. 78%) lands in the top band and scores 90 regardless of the issuer. The canonical metric’s own range (0–100 PERCENT) confirms the mismatch.',
    source: metric('AU_CAPACITY_UTILISATION'),
    /* PA-B4-QUAL-01 (2026-12-24): the PA-B4-CAL-055 Option 5-A source is authorised, so the row is
     * MAPPED and resolves on AU_CAPACITY_UTILISATION. The certified v1.0.0 bands stay byte-identical
     * (frozen engine-side); PA-W11-SCORE-09 (D3, D11) record the corrected bands version-keyed below. */
    laterVersions: [
      {
        engineVersion: '3.0.0',
        disposition: 'SCORED',
        bandFamily: 'AU-002',
        authority: 'PA-W11-SCORE-09',
        authorityDate: '2026-12-23',
        effect:
          'Scored on the approved percentage bands <60 / 60–75 / 75–85 / ≥85 → 40 / 60 / 75 / 90 (`PA-B4-CAL-055`), so the certified row’s band conflict does not carry over. Source: AU_CAPACITY_UTILISATION, annual and consolidated: a disclosed consolidated percentage, or output ÷ installed capacity for the same plants and period, including a chartered engineer’s certificate published with a prospectus. Capacity is the installed capacity at the fiscal year end, for every issuer; a disclosed percentage counts only if it is on that basis (`PA-W11-SCORE-09`, D3). Later-dated capacity, single-process utilisation and press figures do not qualify. A missing value is refused, never renormalised.',
        evidence: [
          'iips-platform/src/sector-engines/auto/scoring/AutoScoreEngineV3.ts',
          'iips-platform/src/sector-engines/auto/automobile-calibration-3.0.0.json',
          'docs/integration/W11-EY-AUTO-V3-SCORE-DECISION-PA-W11-SCORE-09-2026-12-23.md',
        ],
      },
    ],
  },
  {
    field: 'AU-003',
    label: 'Revenue growth',
    type: 'number',
    optional: true,
    requirement: 'REQUIRED',
    status: 'DERIVED',
    meaning: 'Year-on-year growth in revenue from operations.',
    engineUnit: 'PERCENT',
    currency: 'INR',
    scale: '1 = one percentage point; frozen bands 10 / 18 / 25',
    sourceUnit: 'INR (as filed), converted to percent by the declared derivation',
    calibration: 'Feeds the growth pillar (weight 0.5). The bands are percentage thresholds, matching the declared derivation’s unit.',
    source: derived('REVENUE_GROWTH_YOY_PCT'),
    freshness: 'Both periods must satisfy the 200-day P&L window; the current period is the pinned one.',
  },
  {
    field: 'AU-004',
    label: 'EBITDA margin',
    type: 'number',
    optional: true,
    requirement: 'REQUIRED',
    status: 'DERIVED',
    meaning: 'EBITDA as a share of revenue from operations.',
    engineUnit: 'PERCENT',
    currency: 'INR',
    scale: '1 = one percentage point; frozen bands 10 / 15 / 22',
    sourceUnit: 'INR numerator and denominator, converted to percent by the declared derivation',
    calibration: 'Feeds the profitability pillar (weight 0.6). Percentage thresholds match the derivation unit.',
    source: derived('EBITDA_MARGIN_PCT'),
  },
  {
    field: 'AU-005',
    label: 'Market share',
    type: 'number',
    optional: true,
    requirement: 'REQUIRED',
    status: 'MAPPED',
    meaning: 'Segment market share held by the issuer.',
    engineUnit: 'PERCENT',
    currency: null,
    scale: '1 = one percentage point; frozen bands 20 / 35 / 55',
    sourceUnit: 'PERCENT; canonical AU_MARKET_SHARE range 0–100, minimum source class OPERATOR_ENTERED',
    calibration: 'Feeds the quality pillar (weight 0.5) and is read through the same bands as the canonical percent metric.',
    source: metric('AU_MARKET_SHARE'),
  },
  {
    field: 'AU-006',
    label: 'R&D intensity',
    type: 'number',
    optional: true,
    requirement: 'REQUIRED',
    status: 'DERIVED',
    meaning: 'Research and development spend (recognised expense + capitalised development expenditure) as a share of revenue.',
    engineUnit: 'PERCENT',
    currency: 'INR',
    scale: '1 = one percentage point; frozen bands <5 / 5–8 / 8–12 / ≥12',
    sourceUnit: 'INR (RD_EXPENSE_RECOGNISED + RD_DEVELOPMENT_CAPITALISED) ÷ INR REVENUE_FROM_OPERATIONS, converted to percent (V5)',
    calibration:
      'Feeds risk (weight 0.4, paired with leverage) and capital-efficiency (weight 1.0). PA 056 authorizes 100 × (RD_EXPENSE_RECOGNISED + RD_DEVELOPMENT_CAPITALISED) ÷ REVENUE_FROM_OPERATIONS under dataset schema V5 using explicit filings or verified bound V3/V4/V5 NIL_BY_DISCLOSURE.',
    source: derived('RD_INTENSITY_PCT'),
    freshness: FRESH_PNL,
    dataQuality:
      'CONSOLIDATED annual V5 period: RD_EXPENSE_RECOGNISED (PRESENT >= 0 or bound NIL PNL/EXPENSES), RD_DEVELOPMENT_CAPITALISED (PRESENT >= 0 or bound NIL CF/CASH_FLOW), and REVENUE_FROM_OPERATIONS > 0 at one periodEnd',
  },
  {
    field: 'AU-007',
    label: 'Dealer network',
    type: 'number',
    optional: true,
    /* Batch-6 cut-over (2026-12-24), matching the `laterVersions[0]` ruling already on this row:
     * PA-PH-A-18 removes the field from the scored path (`v3.0.0` DECOMMISSIONED; profitability is
     * `AU-004` alone). `DECLARED_UNUSED` is the active removal disposition: the row leaves the REQUIRED
     * register and can no longer block qualification, while `status: 'UNMAPPED'` keeps recording that no
     * canonical source ever existed. `inputs.ts` strips the field before dispatch; the certified
     * `v1.0.0`/`v2.0.0` engines are untouched and keep their frozen AU-007 reads. */
    requirement: 'DECLARED_UNUSED',
    status: 'UNMAPPED',
    meaning: 'Size of the distribution / dealer network.',
    engineUnit: 'COUNT (outlets)',
    currency: null,
    scale: '1 = one outlet; frozen bands 8 / 12 / 20',
    sourceUnit: null,
    calibration:
      'Feeds the profitability pillar (weight 0.4, with EBITDA margin). A distribution count is not a financial-statement item and has no canonical operating metric.',
    source: none('no canonical network-size metric'),
    /* PA-W11-SCORE-09 (D2, D11): the certified v1.0.0 engine still reads AU-007, so the row above stands. */
    laterVersions: [
      {
        engineVersion: '3.0.0',
        disposition: 'DECOMMISSIONED',
        bandFamily: 'AU-007',
        authority: 'PA-W11-SCORE-09',
        authorityDate: '2026-12-23',
        effect:
          'Removed from the `v3.0.0` scored path and from `automobile-calibration-3.0.0.json` `bandScores` (`PA-PH-A-18`). Profitability is 100% `AU-004`, with the pillar weights unchanged; a supplied value cannot move any pillar or the composite.',
        evidence: [
          'iips-platform/src/sector-engines/auto/scoring/AutoScoreEngineV3.ts',
          'iips-platform/src/sector-engines/auto/automobile-calibration-3.0.0.json',
          'docs/integration/W11-EY-AUTO-V3-SCORE-DECISION-PA-W11-SCORE-09-2026-12-23.md',
        ],
      },
    ],
  },
  {
    field: 'AU-008',
    label: 'Debt / EBITDA',
    type: 'number',
    optional: true,
    requirement: 'REQUIRED',
    status: 'DERIVED',
    meaning: 'Gross debt relative to EBITDA.',
    engineUnit: 'TIMES',
    currency: 'INR',
    scale: '1 = one turn; frozen bands 1.5 / 2 / 4 (descending score)',
    sourceUnit: 'INR debt over INR EBITDA, converted to a multiple by the declared derivation',
    calibration:
      'Feeds the risk pillar (weight 0.6) and the valuation pillar (weight 0.5) and the decision leverage override. The derivation uses the W07 gross-debt aggregate; net debt is deliberately not used, because W07 blocks it when current investments or preference capital are unresolved (KEC L-039, Marico L-038).',
    source: derived('GROSS_DEBT_TO_EBITDA_X'),
    period: 'Debt instant and EBITDA duration at the same period end (W07 one-instant rule)',
  },
  flag('governance', 'Governance flag', 'Consumer/Auto decision `governance` override'),
  flag('supplyShock', 'Supply shock', 'Auto decision `supplyShock` override'),
  flag('recall', 'Product recall', 'Auto decision `recall` override'),
];

/**
 * The Auto field contract `AutoScoreEngineV2` reads (PA-W11-SCORE-09, D3). Only `AU-002` changes: the
 * `v2.0.0` bands are percentages of installed capacity, so the row has a source. The `v1.0.0` row stays
 * `CONFLICT`, and `AU-007` stays `UNMAPPED` because the `v2.0.0` scorer still requires it.
 */
const AUTO_FIELDS_V2: readonly FieldDeclaration[] = AUTO_FIELDS.map((declaration) =>
  declaration.field !== 'AU-002'
    ? declaration
    : {
        ...declaration,
        status: 'MAPPED' as const,
        meaning: 'Annual output as a share of installed capacity, for the same plants and the same period.',
        scale: '1 = one percentage point; v2.0.0 bands <60 / 60–75 / 75–85 / ≥85',
        sourceUnit: 'PERCENT; canonical AU_CAPACITY_UTILISATION range 0–100, never clamped',
        calibration: 'Weight 0.5 of growth, with revenue growth, on the PA-B4-CAL-055 Candidate 55-A bands.',
        source: subsectorMetric(
          Object.fromEntries(
            ['oem', 'supplier', 'auto-component', 'auto-components', 'components', 'tier-1', 'tier-2'].map((segment) => [
              segment,
              'AU_CAPACITY_UTILISATION' as const,
            ]),
          ),
        ),
        period: 'Fiscal-year utilisation at the pinned ANNUAL period end; a quarterly or TTM target refuses',
        scope: 'CONSOLIDATED only; a standalone qualification refuses this row',
        missing: 'Absent is MISSING and blocks; it is never estimated, renormalised or taken from another period.',
        dataQuality:
          'AU_CAPACITY_UTILISATION record: validation=VALID, sourceClass >= OPERATOR_ENTERED, unit PERCENT, CONSOLIDATED. The operator must take it from a disclosed consolidated percentage, or output ÷ installed capacity for the same plants and period (a chartered engineer’s certificate published with a prospectus counts). Capacity is the installed capacity at the fiscal year end, for every issuer; a disclosed percentage counts only if it is on that basis (`PA-W11-SCORE-09`, D3). Later-dated capacity, single-process utilisation and press figures do not qualify; the record’s sourceRef must show which basis was used, because the resolver cannot check it.',
      },
);

/* ============================================================== BANKING ==== */

const BANKING_FIELDS: readonly FieldDeclaration[] = [
  {
    field: 'BM-001',
    label: 'Return on assets',
    type: 'number',
    optional: true,
    requirement: 'REQUIRED',
    status: 'DERIVED',
    meaning: 'Net profit as a share of total assets.',
    engineUnit: 'PERCENT',
    currency: 'INR',
    scale: '1 = one percentage point; frozen bands 0.9 / 1.2 / 1.5 / 1.8',
    sourceUnit: 'INR net profit and INR total assets, converted to percent',
    calibration:
      'Feeds the profitability pillar (weight 0.4 of 0.2 composite). No canonical ROA operating metric exists, so the only authorized route is the declared closing-balance derivation, which is refused unless the caller enables that explicit deviation.',
    source: derived('NET_PROFIT_TO_ASSETS_PCT'),
    period: 'Both numerator and denominator at the pinned annual period end',
    freshness: FRESH_BS,
  },
  {
    field: 'BM-002',
    label: 'Return on equity',
    type: 'number',
    optional: true,
    requirement: 'REQUIRED',
    status: 'DERIVED',
    meaning: 'Net profit as a share of total equity.',
    engineUnit: 'PERCENT',
    currency: 'INR',
    scale: '1 = one percentage point; frozen bands 6 / 10 / 13 / 16',
    sourceUnit: 'INR net profit and INR total equity, converted to percent',
    calibration:
      'Feeds the profitability pillar (weight 0.3 of 0.2 composite). Same closing-balance policy gate as ROA.',
    source: derived('NET_PROFIT_TO_EQUITY_PCT'),
    period: 'Both numerator and denominator at the pinned annual period end',
    freshness: FRESH_BS,
  },
  {
    field: 'BM-003',
    label: 'Net interest margin',
    type: 'number',
    optional: true,
    requirement: 'REQUIRED',
    status: 'MAPPED',
    meaning: 'Net interest income over average interest-earning assets.',
    engineUnit: 'PERCENT',
    currency: 'INR',
    scale: '1 = one percentage point; frozen bands 2 / 3 / 4',
    sourceUnit: 'PERCENT; canonical BM_NIM range −10…25, minimum source class OPERATOR_ENTERED',
    calibration: 'Feeds the profitability pillar (weight 0.3). Percentage thresholds match the canonical unit exactly.',
    source: metric('BM_NIM'),
  },
  {
    field: 'BM-004',
    label: 'CASA ratio',
    type: 'number',
    optional: true,
    requirement: 'REQUIRED',
    status: 'MAPPED',
    meaning: 'Current and savings deposits over total deposits.',
    engineUnit: 'PERCENT',
    currency: 'INR',
    scale: '1 = one percentage point; frozen bands 25 / 35 / 45',
    sourceUnit: 'PERCENT; canonical BM_CASA range 0–100',
    calibration: 'Feeds the funding-quality pillar (weight 0.15). Percent bands match the canonical unit; the engine defaults to 50 only when the field is absent, which qualification refuses to allow.',
    source: metric('BM_CASA'),
  },
  {
    field: 'BM-005',
    label: 'Gross NPA ratio',
    type: 'number',
    optional: true,
    requirement: 'REQUIRED',
    status: 'MAPPED',
    meaning: 'Gross non-performing assets over gross advances.',
    engineUnit: 'PERCENT',
    currency: 'INR',
    scale: '1 = one percentage point; frozen bands 1 / 2 / 3 / 5 (descending score)',
    sourceUnit: 'PERCENT; canonical BM_GNPA range 0–100',
    calibration:
      'Feeds the asset-quality pillar (weight 0.25 of the composite) and the decision `severe-asset-quality` override at ≥5%. Cross-field check: GNPA must not be below NNPA.',
    source: metric('BM_GNPA'),
  },
  {
    field: 'BM-006',
    label: 'Net NPA ratio',
    type: 'number',
    optional: true,
    requirement: 'REQUIRED',
    status: 'MAPPED',
    meaning: 'Net non-performing assets over net advances.',
    engineUnit: 'PERCENT',
    currency: 'INR',
    scale: '1 = one percentage point; frozen bands 0.5 / 1 / 1.5 / 2.5 (descending score)',
    sourceUnit: 'PERCENT; canonical BM_NNPA range 0–100',
    calibration: 'Feeds the asset-quality pillar. Cross-field check: NNPA > GNPA is a CROSS_FIELD_VIOLATION and fails qualification.',
    source: metric('BM_NNPA'),
  },
  {
    field: 'BM-014',
    label: 'CET-1 ratio',
    type: 'number',
    optional: true,
    requirement: 'REQUIRED',
    status: 'MAPPED',
    meaning: 'Common equity tier 1 over risk-weighted assets.',
    engineUnit: 'PERCENT',
    currency: 'INR',
    scale: '1 = one percentage point; frozen capital bands 9 / 11 / 13',
    sourceUnit: 'PERCENT; canonical BM_CET1 range 0–60',
    calibration: 'Feeds the capital-strength pillar (weight 0.15). Cross-field check: CET1 must not exceed CAR.',
    source: metric('BM_CET1'),
  },
  {
    field: 'BM-015',
    label: 'Capital adequacy ratio',
    type: 'number',
    optional: true,
    requirement: 'REQUIRED',
    status: 'MAPPED',
    meaning: 'Total capital over risk-weighted assets.',
    engineUnit: 'PERCENT',
    currency: 'INR',
    scale: '1 = one percentage point; frozen capital bands 11 / 13 / 15',
    sourceUnit: 'PERCENT; canonical BM_CAR range 0–80',
    calibration: 'Feeds the capital-strength pillar and the decision `capital-adequacy-breach` override when the pillar falls below 40.',
    source: metric('BM_CAR'),
  },
  flag('governanceFlag', 'Governance flag', 'Banking decision `governance-failure` override (literal SEVERE_GOVERNANCE_FAILURE)', 'string'),
];

/* ===================================================== CAPITAL MARKETS ==== */

const CAPITAL_MARKETS_FIELDS: readonly FieldDeclaration[] = [
  {
    field: 'CM-001',
    label: 'Assets under management',
    type: 'number',
    optional: true,
    requirement: 'REQUIRED',
    status: 'MAPPED',
    meaning: 'Closing assets under management.',
    engineUnit: 'INR_CRORE',
    currency: 'INR',
    scale:
      '1 = ₹1 crore; `CapitalMarketsScoreEngineV3` bands AUM on the approved INR-crore level ladder <50,000 / 50,000–2,00,000 / 2,00,000–5,00,000 / ≥5,00,000 % → 40 / 60 / 75 / 90 (`PA-W11-SCORE-02`). The v1.0.0/v2.0.0 `bandShare` percentage bands are removed from the consumption path.',
    sourceUnit: 'INR_CRORE; canonical CM_AUM range 0+',
    calibration:
      'Resolved by `PA-W11-SCORE-02` (`IRR-W11-SCORE-02-CM001-AUM-BANDS-2026-12-08`): the franchise pillar no longer applies the market-share percentage bands (5/10/15) to an AUM amount. The approved basis is FY-end Q4 `QAAuM` from AMC SEBI filings (`PA-PH-A-08`), banded on `INR_CRORE` levels derived from a 46-AMC corpus (`W11-DQ`). `CM-001` is `NOT_APPLICABLE` for the `PA-B4-NA-02` non-AMC subsegments, renormalising `franchise = 100% CM-006`.',
    source: metric('CM_AUM'),
  },
  {
    field: 'CM-002',
    label: 'AUM growth',
    type: 'number',
    optional: true,
    requirement: 'REQUIRED',
    status: 'DERIVED',
    meaning: 'Year-on-year growth in closing assets under management (AMC subsectors only).',
    engineUnit: 'PERCENT',
    currency: 'INR',
    scale: '1 = one percentage point; frozen bandAum / capital-markets-calibration-1.0.0.json thresholds >20 / ≥10 / ≥5 percent (ascending score)',
    sourceUnit: 'INR_CRORE closing CM_AUM at t and t−1, converted to PERCENT by CM_AUM_GROWTH_YOY_PCT',
    calibration:
      'CapitalMarketsScoreEngine.bandAum and capital-markets-calibration-1.0.0.json calibrate CM-002 ("AUM Growth", %) at >20 / ≥10 / ≥5 / <5%, matching CapitalMarketsDecision (aumGrowth < -5 severe outflow override). Applicable only to AMC subsectors (asset-management, amc, asset-manager, mutual-fund); explicit non-AMC subsectors (brokerage, broking, investment-banking, infrastructure, exchange, depository, distribution-wealth, wealth-management, wealth) resolve to NOT_APPLICABLE. Because v1.0.0 assigns a hardcoded neutral score of 60 when CM-002 is undefined, W11 refuses v1.0.0 execution whenever CM-002 is NOT_APPLICABLE until governed v2.0.0 exclusion is introduced.',
    applicability: Object.freeze({
      kind: 'SUBSECTOR',
      applicableSubsectors: Object.freeze(['asset-management', 'amc', 'asset-manager', 'mutual-fund']),
      notApplicableSubsectors: Object.freeze([
        'brokerage',
        'broking',
        'investment-banking',
        'infrastructure',
        'exchange',
        'depository',
        'distribution-wealth',
        'wealth-management',
        'wealth',
      ]),
      engineOmissionSafety: 'UNSAFE_THROWS_OR_NEUTRAL_DEFAULT',
      rationale: 'PA 005: annual closing AUM growth applies to AMC / asset-management issuers only; CapitalMarketsScoreEngine v1.0.0 falls back to 60 when omitted.',
    }),
    source: derived('CM_AUM_GROWTH_YOY_PCT'),
    period: 'Two consecutive annual consolidated periods (fiscalYear_t = fiscalYear_t−1 + 1) at the pinned period end; no quarter, TTM or mixed-period figure is substituted',
    freshness: FRESH_BS,
    dataQuality:
      'Two PRESENT, finite, validation=VALID consolidated CM_AUM records at t and t−1 with sourceClass at or above CM_AUM minimum, unit INR_CRORE, observedAt not after asOf, t within 250-day balance-sheet window, and CM_AUM_t−1 > 0 (NIL_BY_DISCLOSURE and IMPUTED refused); non-AMC governed subSegment resolves to NOT_APPLICABLE',
  },
  unused({
    field: 'CM-003',
    label: 'Expense ratio / TER',
    type: 'number',
    optional: true,
    status: 'UNMAPPED',
    meaning: 'Total expense ratio of the managed vehicle(s).',
    engineUnit: 'PERCENT',
    currency: null,
    scale: '1 = one percentage point',
    sourceUnit: null,
    calibration: 'Declared in the frozen interface but not read by the scoring or decision path; no canonical metric exists for it either.',
    source: none('declared but unread; no canonical TER metric'),
  }),
  {
    field: 'CM-004',
    label: 'Cost-to-income',
    type: 'number',
    optional: true,
    requirement: 'REQUIRED',
    status: 'MAPPED',
    meaning: 'Operating cost over operating income.',
    engineUnit: 'PERCENT',
    currency: 'INR',
    scale: '1 = one percentage point; frozen bands <50 / <60 / <70 (descending score)',
    sourceUnit: 'PERCENT; canonical CM_COST_TO_INCOME range 0–200',
    calibration: 'Drives the operating-efficiency pillar (weight 0.15) and 0.6 of profitability; also read by the decision engine as `costToIncome`.',
    source: metric('CM_COST_TO_INCOME'),
  },
  {
    field: 'CM-005',
    label: 'Recurring revenue share',
    type: 'number',
    optional: true,
    requirement: 'REQUIRED',
    status: 'MAPPED',
    meaning: 'Share of revenue that is recurring (disclosed management, advisory, or recurring wealth fee revenue share, or 100% where business is strictly contractual AMC fees).',
    engineUnit: 'PERCENT',
    currency: null,
    scale: '1 = one percentage point; frozen bands <50 / 50–70 / ≥70',
    sourceUnit: 'PERCENT; canonical CM_RECURRING_REVENUE_PCT range 0–100 (V5)',
    calibration:
      'Drives earnings quality (weight 0.25). Mapped under dataset schema V5 to dedicated sector-bound CM_RECURRING_REVENUE_PCT per PA 006 (disclosed wealth/advisory/contractual fee share only; never substitutes OTHER_INCOME or Technology TM_RECURRING_REVENUE_PCT).',
    source: metric('CM_RECURRING_REVENUE_PCT'),
    dataQuality:
      'Canonical CM_RECURRING_REVENUE_PCT record (dataset schema V5): validation=VALID, sourceClass at or above OPERATOR_ENTERED, unit PERCENT, observedAt not after asOf',
  },
  {
    field: 'CM-006',
    label: 'Market share',
    type: 'number',
    optional: true,
    requirement: 'REQUIRED',
    status: 'MAPPED',
    meaning: 'Disclosed AMC AUM, exchange turnover, or depository market share (reported/disclosed only; no estimates).',
    engineUnit: 'PERCENT',
    currency: null,
    scale: '1 = one percentage point; frozen bands <5 / 5–10 / 10–15 / ≥15',
    sourceUnit: 'PERCENT; canonical CM_MARKET_SHARE range 0–100 (V4)',
    calibration:
      'Drives growth (weight 0.5) and franchise (weight 0.5). Uses dedicated sector-bound CM_MARKET_SHARE (V4) strictly from disclosed AMC AUM, exchange turnover, or depository market share with W05 provenance (PA 007); no estimates and never substitutes Auto AU_MARKET_SHARE.',
    source: metric('CM_MARKET_SHARE'),
    dataQuality:
      'Canonical CM_MARKET_SHARE record (dataset schema V4): validation=VALID, sourceClass at or above OPERATOR_ENTERED, unit PERCENT, observedAt not after asOf; disclosed regulatory/filing share only (no estimates)',
  },
  unused({
    field: 'CM-007',
    label: 'Brokerage income',
    type: 'number',
    optional: true,
    status: 'UNMAPPED',
    meaning: 'Brokerage commission income for the period.',
    engineUnit: 'INR_CRORE',
    currency: 'INR',
    scale: '1 = ₹1 crore',
    sourceUnit: null,
    calibration: 'Declared but not read by the scoring or decision path; also has no canonical metric or line item.',
    source: none('declared but unread; no canonical brokerage metric'),
  }),
  {
    field: 'CM-008',
    label: 'Net flows',
    type: 'number',
    optional: true,
    requirement: 'DECLARED_UNUSED',
    status: 'MAPPED',
    meaning: 'Net inflows for the period.',
    engineUnit: 'INR_CRORE',
    currency: 'INR',
    scale: '1 = ₹1 crore',
    sourceUnit: 'INR_CRORE; canonical CM_NET_FLOWS range unbounded (signed)',
    calibration: 'Mapped and auditable, but the frozen scoring and decision paths do not read it. A mapping is published; no readiness weight is attached.',
    source: metric('CM_NET_FLOWS'),
  },
  flag('regulatoryFlag', 'Regulatory flag', 'Capital Markets decision `regulatoryFlag` override', 'string'),
  flag('governanceFlag', 'Governance flag', 'Capital Markets decision `governanceFlag` override', 'string'),
  flag('marketCycleFlag', 'Market-cycle flag', 'Capital Markets decision `marketCycleFlag` override', 'string'),
];

/* ============================================================= CONSUMER ==== */

const CONSUMER_FIELDS: readonly FieldDeclaration[] = [
  {
    field: 'segment',
    label: 'Consumer segment',
    type: 'string',
    optional: false,
    requirement: 'REQUIRED',
    status: 'MAPPED',
    meaning: 'Consumer segment used to select the frozen segment weights (staples | discretionary | luxury | retailer | restaurant | dtc).',
    engineUnit: 'ENUM',
    currency: null,
    scale: 'exact enum literal; selection only, never scored',
    sourceUnit: 'free-text issuer.subSegment in the dataset roster',
    calibration:
      'Selects the composite weights and the leverage alert. An unrecognised value would throw or silently select another segment, so the mapping enforces exact vocabulary membership after case/separator normalisation.',
    source: subsector(['staples', 'discretionary', 'luxury', 'retailer', 'restaurant', 'dtc']),
    period: 'Issuer classification at the evaluation date (not a period value)',
    freshness: 'Classification carried on the issuer record; a change of classification is a new dataset version, not a re-dated figure',
    dataQuality: 'Governed issuer classification; must match a closed vocabulary exactly',
  },
  unused({
    field: 'businessModel',
    label: 'Consumer business model',
    type: 'string',
    optional: false,
    status: 'UNMAPPED',
    meaning: 'Business model (branded | retailer | restaurant | dtc | multi-brand).',
    engineUnit: 'ENUM',
    currency: null,
    scale: 'enum literal',
    sourceUnit: null,
    calibration: 'Declared in the frozen interface but not read by the scoring or decision path; the dataset contract has no governed business-model field.',
    source: none('declared but unread; no governed business-model field'),
  }),
  {
    field: 'revenueGrowth',
    label: 'Revenue growth',
    type: 'number',
    optional: false,
    requirement: 'REQUIRED',
    status: 'DERIVED',
    meaning: 'Year-on-year revenue growth.',
    engineUnit: 'PERCENT',
    currency: 'INR',
    scale: '1 = one percentage point; frozen bands <2 / 2–5 / 5–10 / >10',
    sourceUnit: 'INR as filed, converted by the declared derivation',
    calibration: 'Is the whole growth pillar (weight varies 0.15–0.25 by segment). Percentage bands match the derivation unit.',
    source: derived('REVENUE_GROWTH_YOY_PCT'),
  },
  {
    field: 'priceContribution',
    label: 'Price contribution',
    type: 'number',
    optional: false,
    requirement: 'REQUIRED',
    status: 'MAPPED',
    meaning: 'Share of revenue growth delivered by price rather than volume (a price-plus-mix residual).',
    engineUnit: 'PERCENT',
    currency: null,
    scale: '1 = one percentage point; frozen bands <30 / 30–50 / 50–70 / >70 (0.40 of the quality pillar). A negative contribution is a real observation and lands in the <30 band.',
    sourceUnit: 'PERCENT',
    calibration: '`ConsumerScoreEngine` (v1.0.0 and v3.0.0) bands this input directly through `CM-006-pricing-power`; the only change is that a governed source now exists (PA 029). Values outside [−100, 100] are refused, never clamped.',
    source: metric('CM_PRICE_CONTRIBUTION_PCT'),
  },
  {
    field: 'brandLoyalty',
    label: 'Brand loyalty',
    type: 'number',
    optional: false,
    requirement: 'DECLARED_UNUSED',
    status: 'UNMAPPED',
    meaning: 'Brand loyalty / repeat-purchase measure.',
    engineUnit: 'PERCENT',
    currency: null,
    scale:
      '1 = one percentage point; v1.0.0 bands <40 / 40–60 / 60–80 / >80 (decommissioned in v3.0.0 — no band applies)',
    sourceUnit: null,
    calibration:
      'v1.0.0: weight 0.3 of the quality pillar through `CM-007-brand-loyalty`; a survey-style brand measure with no canonical metric. ' +
      'v3.0.0: DECOMMISSIONED under PA-W11-DW-01 — the family is removed from `bandScores` and the band call is deleted, so the field is not declared, not banded and not scored, and the quality pillar renormalises over `CM-006` (0.4) and `CM-008` (0.3).',
    source: none('no canonical brand-loyalty metric'),
    /* Batch-6 cut-over (2026-12-24), matching `laterVersions[0]` (PA-W11-DW-01) and the PA 030
     * Option A ruling: "the field cannot be a required scored input". `DECLARED_UNUSED` is the active
     * removal disposition — the row leaves the REQUIRED register, so it can no longer block Consumer
     * qualification, while `status: 'UNMAPPED'` keeps recording that no governed source exists (CR-3).
     * `inputs.ts` strips the field before dispatch; the certified `v1.0.0` ConsumerEngine is untouched
     * and keeps its frozen `CM-007` weight-0.3 read for historical reproducibility. v3.0.0 already
     * dropped the family (quality renormalises over `CM-006` 0.4 / `CM-008` 0.3). */
    laterVersions: [
      {
        engineVersion: '3.0.0',
        disposition: 'DECOMMISSIONED',
        bandFamily: 'CM-007-brand-loyalty',
        authority: 'PA-W11-DW-01',
        authorityDate: '2026-12-04',
        effect:
          'Removed from the `v3.0.0` scored path and from `consumer-calibration-3.0.0.json` `bandScores` (8 -> 7 families). No code path bands `brandLoyalty`; supplying a value cannot move any pillar or the composite. No governed, comparable source exists and none may be procured (CR-3; PA 030), so the field cannot be a required scored input. The Consumer E-06 band-family floor moved 8 -> 7 in the same act. `CM-R3` is CLOSED at a structural-zero bound.',
        evidence: [
          'iips-platform/src/sector-engines/consumer/scoring/ConsumerScoreEngineV3.ts',
          'iips-platform/src/sector-engines/consumer/consumer-calibration-3.0.0.json',
          'docs/integration/W11-DW-CM007-BRAND-LOYALTY-DECOMMISSION-2026-12-04.md',
          'docs/integration/artifacts/w11-de-2026-12-04/verification-state.json',
        ],
      },
    ],
  },
  {
    field: 'marginResilience',
    label: 'Margin resilience',
    type: 'number',
    optional: false,
    requirement: 'REQUIRED',
    status: 'DERIVED',
    meaning: 'Ability of margins to hold through input-cost cycles, expressed as an index.',
    engineUnit: 'INDEX',
    currency: null,
    scale: 'frozen bands 0.4 / 0.6 / 0.8 (index, not percent); unchanged by W11-DB',
    sourceUnit: null,
    calibration: '`ConsumerScoreEngine` bands the index through `CM-008-margin-resilience` (0.30 of the quality pillar). The calibration always expected a [0, 1] index; W11-DB supplies the closed formula rather than a new band.',
    source: derived('MARGIN_RESILIENCE_INDEX'),
  },
  unused({
    field: 'dtcShare',
    label: 'Direct-to-consumer share',
    type: 'number',
    optional: false,
    status: 'UNMAPPED',
    meaning: 'Share of revenue sold direct to consumer.',
    engineUnit: 'PERCENT',
    currency: null,
    scale: '1 = one percentage point',
    sourceUnit: null,
    calibration: 'Declared but not read by the scoring or decision path.',
    source: none('declared but unread; no canonical DTC-share metric'),
  }),
  {
    field: 'fcfYield',
    label: 'Free-cash-flow yield',
    type: 'number',
    optional: false,
    requirement: 'REQUIRED',
    status: 'DERIVED',
    meaning: 'Free cash flow relative to enterprise or market value.',
    engineUnit: 'PERCENT',
    currency: 'INR',
    scale: '1 = one percentage point',
    sourceUnit: 'PERCENT',
    calibration:
      'PA-PH-A-03 §9.1(7) bands v3.0.0 on the yield itself through `CM-010-fcf-yield` (>6 -> 90, 3-6 -> 75, 0-3 -> 60, <0 -> 40; pointwise identical to the `EM-FCF-YIELD` family energy adopted under the same §9.1(7)). Owner decision 2026-12-24 supersedes the PA 032 / W11-DL D-3 removal. Lean v3.0.0 certification (2026-12-24) confirmed the `CM-010` ladder as-is and promoted `sector.consumer`; v1.0.0 keeps its byte-frozen mis-anchored `CM-002-revenue-growth` read (2/5/10 growth thresholds) for 1.0.0 callers. Signed negative FCF stays negative and lands in the lowest band (FCF_YIELD_MCAP_PCT deviation clause).',
    source: derived('FCF_YIELD_MCAP_PCT'),
  },
  unused({
    field: 'innovationIntensity',
    label: 'Innovation intensity',
    type: 'number',
    optional: false,
    status: 'UNMAPPED',
    meaning: 'Innovation spend/intensity measure.',
    engineUnit: 'PERCENT',
    currency: null,
    scale: '1 = one percentage point',
    sourceUnit: null,
    calibration: 'Declared but not read by the scoring or decision path.',
    source: none('declared but unread; no canonical innovation metric'),
  }),
  unused({
    field: 'privateLabelExposure',
    label: 'Private-label exposure',
    type: 'number',
    optional: false,
    status: 'UNMAPPED',
    meaning: 'Exposure to private-label competition.',
    engineUnit: 'PERCENT',
    currency: null,
    scale: '1 = one percentage point',
    sourceUnit: null,
    calibration: 'Declared but not read by the scoring or decision path.',
    source: none('declared but unread; no canonical private-label metric'),
  }),
  {
    field: 'ebitdaMargin',
    label: 'EBITDA margin',
    type: 'number',
    optional: false,
    requirement: 'REQUIRED',
    status: 'DERIVED',
    meaning: 'EBITDA as a share of revenue.',
    engineUnit: 'PERCENT',
    currency: 'INR',
    scale: '1 = one percentage point; frozen bands <8 / 8–15 / 15–25 / >25',
    sourceUnit: 'INR numerator and denominator, converted to percent',
    calibration: 'Weight 0.7 of the profitability pillar. Percentage bands match the derivation unit.',
    source: derived('EBITDA_MARGIN_PCT'),
  },
  {
    field: 'debtEbitda',
    label: 'Debt / EBITDA',
    type: 'number',
    optional: false,
    requirement: 'REQUIRED',
    status: 'DERIVED',
    meaning: 'Gross debt relative to EBITDA.',
    engineUnit: 'TIMES',
    currency: 'INR',
    scale: '1 = one turn; frozen bands 1.5 / 2.5 / 3.5 (descending score)',
    sourceUnit: 'INR debt over INR EBITDA, converted to a multiple',
    calibration:
      'Is the whole risk pillar and drives the decision leverage override. The derivation uses W07 gross debt; net debt is blocked when current investments or preference capital are unresolved.',
    source: derived('GROSS_DEBT_TO_EBITDA_X'),
    period: 'Debt instant and EBITDA duration at the same period end (W07 one-instant rule)',
  },
  {
    field: 'peRatio',
    label: 'Price / earnings',
    type: 'number',
    optional: false,
    requirement: 'REQUIRED',
    status: 'DERIVED',
    meaning: 'Price-to-earnings multiple.',
    engineUnit: 'TIMES',
    currency: 'INR',
    scale: '1 = one turn',
    sourceUnit: null,
    calibration:
      'The v3 scoring reads `peRatio` through the `CM-009-valuation` family (<12 → 90, 12–20 → 75, 20–32 → 60, >32 → 40, descending) — a valuation ladder, not the withdrawn `CM-003-leverage` cross-wiring that scored a P/E of 25 as 30 by treating a price multiple as a debt multiple. Provenance is the `PE_RATIO_X` derivation, (R-6 price × closing SHARES_OUTSTANDING) ÷ NET_PROFIT_ATTRIBUTABLE_TO_OWNERS, which refuses non-positive earnings outright (`FIELD_ZERO_DENOMINATOR` / `FIELD_NEGATIVE_BASE`) rather than inverting a loss into a cheap multiple. Boundaries are `PA-PH-A-05 §11.1(5)` for the common derivation; the `CM-009-valuation` family and its four scores are `PA-W11-DK-01` D-4, ratified in Revision 3 and `CLOSED`.',
    source: derived('PE_RATIO_X'),
  },
  {
    field: 'roic',
    label: 'Return on invested capital',
    type: 'number',
    optional: false,
    requirement: 'REQUIRED',
    status: 'DERIVED',
    meaning: 'Return on invested capital as a share of invested capital.',
    engineUnit: 'PERCENT',
    currency: 'INR',
    scale: 'v3.0.0 CM-005-roic bands: <8 / 8–14 / 14–22 / ≥22 % score 40 / 60 / 75 / 90. The v1.0.0 CM-002 revenue-growth family is removed.',
    sourceUnit: null,
    calibration: '`ConsumerScoreEngineV3` bands the shared `ROIC_PCT` derivation through `CM-005-roic` (0.30 of the profitability pillar, which is `CM-001` 0.70 + `CM-005` 0.30). v1.0.0 used the revenue-growth thresholds 2 / 5 / 10, so every ROIC above 10 % scored 90.',
    source: derived('ROIC_PCT'),
  },
  flag('governance', 'Governance flag', 'Consumer decision `governance` override'),
  flag('brandErosion', 'Brand erosion', 'Consumer decision `brandErosion` override'),
  flag('categoryDisruption', 'Category disruption', 'Consumer decision `categoryDisruption` override'),
  flag('inputCostSqueeze', 'Input-cost squeeze', 'Consumer decision `inputCostSqueeze` override'),
  flag('channelLoss', 'Channel loss', 'Consumer decision `channelLoss` override'),
];

/* =============================================================== ENERGY ==== */

const ENERGY_FIELDS: readonly FieldDeclaration[] = [
  {
    field: 'segment',
    label: 'Energy segment',
    type: 'string',
    optional: false,
    requirement: 'REQUIRED',
    status: 'MAPPED',
    meaning: 'Segment used to select frozen weights (integrated | upstream | midstream | downstream | renewables | utility).',
    engineUnit: 'ENUM',
    currency: null,
    scale: 'exact enum literal; selection only',
    sourceUnit: 'free-text issuer.subSegment',
    calibration: 'Selects the composite weights; an unrecognised value would throw. Exact vocabulary membership is enforced.',
    source: subsector(['integrated', 'upstream', 'midstream', 'downstream', 'renewables', 'utility']),
    period: 'Issuer classification at the evaluation date',
    freshness: 'Classification change is a dataset version change, not a re-dated figure',
    dataQuality: 'Governed issuer classification matched exactly',
  },
  unused({
    field: 'commodityExposure',
    label: 'Commodity exposure',
    type: 'string',
    optional: false,
    status: 'UNMAPPED',
    meaning: 'Commodity exposure model (price-taker | partial-hedger | contracted-revenue | regulated-return | diversified).',
    engineUnit: 'ENUM',
    currency: null,
    scale: 'enum literal',
    sourceUnit: null,
    calibration: 'Declared but not read by the scoring or decision path.',
    source: none('declared but unread; no governed exposure field'),
  }),
  {
    field: 'productionGrowth',
    label: 'Production growth',
    type: 'number',
    optional: false,
    requirement: 'REQUIRED',
    status: 'MAPPED',
    meaning: 'Comparable segment-specific production, generation, or throughput YoY growth (never equate unlike energy streams across segments).',
    engineUnit: 'PERCENT',
    currency: null,
    scale: '1 = one percentage point; frozen bands <0 / 0–5 / 5–10 / >10',
    sourceUnit: 'PERCENT; canonical EM_PRODUCTION_GROWTH_PCT range −100…500 (V5)',
    calibration:
      'Weight 0.7 of the growth pillar. Mapped under dataset schema V5 to EM_PRODUCTION_GROWTH_PCT per PA 018; requires explicit closed Energy issuer.subSegment so oil/gas production, refining throughput, and renewable generation are never conflated.',
    source: metric('EM_PRODUCTION_GROWTH_PCT'),
    dataQuality:
      'Canonical EM_PRODUCTION_GROWTH_PCT record (dataset schema V5): validation=VALID, sourceClass at or above OPERATOR_ENTERED, unit PERCENT, explicit Energy subSegment populated, observedAt not after asOf',
  },
  {
    field: 'liftingCost',
    label: 'Lifting cost',
    type: 'number',
    optional: false,
    requirement: 'REQUIRED',
    status: 'MAPPED',
    meaning: 'Upstream oil and gas lifting cost in USD per barrel of oil equivalent (upstream only; other Energy segments are NOT_APPLICABLE).',
    engineUnit: 'USD_PER_BOE',
    currency: 'USD',
    scale: '1 = USD 1/boe; frozen bands <20 / 20–35 / 35–50 / >50',
    sourceUnit: 'USD_PER_BOE; canonical EM_LIFTING_COST_USD_BOE range 0+ (V4)',
    calibration:
      'Weight 0.6 of the quality pillar. Mapped under dataset schema V4 to canonical EM_LIFTING_COST_USD_BOE (USD/boe, matching the frozen USD/boe thresholds <20/20–35/35–50/>50 without any unverified INR→USD FX conversion). Applicable only to upstream issuers per PA 019; non-upstream segments resolve to NOT_APPLICABLE, and W11 refuses v1.0.0 execution until v2.0.0 omission support because EnergyScoreEngine.ts:L35,65-73 throws if omitted.',
    applicability: {
      kind: 'SUBSECTOR',
      applicableSubsectors: ['upstream'],
      notApplicableSubsectors: ['integrated', 'midstream', 'downstream', 'renewables', 'utility'],
      engineOmissionSafety: 'UNSAFE_THROWS_OR_NEUTRAL_DEFAULT',
      rationale:
        'Lifting cost in USD/boe applies to upstream oil and gas producers only (PA 019); non-upstream segments resolve to NOT_APPLICABLE without fabricated values, and EnergyScoreEngine.ts:L35,65-73 throws when liftingCost is omitted on v1.0.0.',
    },
    source: metric('EM_LIFTING_COST_USD_BOE'),
    missing:
      'An absent EM_LIFTING_COST_USD_BOE observation for an upstream issuer is MISSING, never zero; non-upstream governed subsegments resolve to NOT_APPLICABLE without fabricating 0 or converting INR via an unverified FX rate.',
    dataQuality:
      'Canonical EM_LIFTING_COST_USD_BOE record (dataset schema V4): validation=VALID, sourceClass at or above OPERATOR_ENTERED, unit USD_PER_BOE, observedAt not after asOf; legacy INR EM_LIFTING_COST is never silently FX-converted',
  },
  {
    field: 'reserveReplacement',
    label: 'Reserve replacement ratio',
    type: 'number',
    optional: false,
    requirement: 'REQUIRED',
    status: 'MAPPED',
    meaning: 'Reserves added over production.',
    engineUnit: 'RATIO',
    currency: null,
    scale: '1 = one multiple; frozen bands <0.8 / 0.8–1.0 / 1.0–1.2 / >1.2',
    sourceUnit: 'RATIO; canonical EM_RESERVE_REPLACEMENT range 0–10',
    calibration: 'Weight 0.4 of quality and 0.5 of capital efficiency. Unit and direction match the canonical metric.',
    source: metric('EM_RESERVE_REPLACEMENT'),
  },
  {
    field: 'ebitdaMargin',
    label: 'EBITDA margin',
    type: 'number',
    optional: false,
    requirement: 'REQUIRED',
    status: 'DERIVED',
    meaning: 'EBITDA as a share of revenue.',
    engineUnit: 'PERCENT',
    currency: 'INR',
    scale: '1 = one percentage point; frozen bands <15 / 15–25 / 25–40 / >40',
    sourceUnit: 'INR numerator and denominator, converted to percent',
    calibration: 'Weight 0.7 of profitability. Percentage bands match the derivation unit.',
    source: derived('EBITDA_MARGIN_PCT'),
  },
  unused({
    field: 'revenueGrowth',
    label: 'Revenue growth',
    type: 'number',
    optional: false,
    status: 'DERIVED',
    meaning: 'Year-on-year revenue growth.',
    engineUnit: 'PERCENT',
    currency: 'INR',
    scale: '1 = one percentage point',
    sourceUnit: 'INR as filed, converted by the declared derivation',
    calibration: 'Declared in the frozen interface but not read by the scoring or decision path (the growth pillar uses production growth).',
    source: derived('REVENUE_GROWTH_YOY_PCT'),
  }),
  {
    field: 'debtEbitda',
    label: 'Debt / EBITDA',
    type: 'number',
    optional: false,
    requirement: 'REQUIRED',
    status: 'DERIVED',
    meaning: 'Gross debt relative to EBITDA.',
    engineUnit: 'TIMES',
    currency: 'INR',
    scale: '1 = one turn; frozen bands 1.5 / 2.5 / 3.5 (descending score)',
    sourceUnit: 'INR debt over INR EBITDA',
    calibration: 'Is the whole risk pillar and drives the decision leverage override. Uses W07 gross debt, never net debt.',
    source: derived('GROSS_DEBT_TO_EBITDA_X'),
    period: 'Debt instant and EBITDA duration at the same period end (W07 one-instant rule)',
  },
  {
    field: 'roce',
    label: 'Return on capital employed',
    type: 'number',
    optional: false,
    requirement: 'REQUIRED',
    status: 'DERIVED',
    meaning: 'Return on capital employed.',
    engineUnit: 'PERCENT',
    currency: 'INR',
    scale: '1 = one percentage point; Energy v3 bands <8 / 8–12 / 12–18 / >18 (ascending score)',
    sourceUnit: 'PERCENT; derived from EBIT over closing capital employed',
    calibration:
      'Energy v3.0.0 bands `roce` on the dedicated `EM-ROCE` family (<8 → 40, 8–12 → 60, 12–18 → 75, >18 → 90), so a 12% ROCE is scored as a 12% capital return rather than as 12% production growth. The binding is `PA-PH-A-06` §12.1(1); the boundary values are the separate decision `PA-W11-SCORE-05`. The derivation is the closing-balance capital-employed form of `PA 037`, gated by `CLOSING_BALANCE_DENOMINATOR`, because the IID contract carries no opening capital-employed balance — so this row is DERIVED, not MAPPED to a canonical ROCE metric.',
    source: derived('ROCE_CLOSING_PCT'),
  },
  {
    field: 'transitionMix',
    label: 'Energy-transition mix',
    type: 'number',
    optional: false,
    requirement: 'REQUIRED',
    status: 'MAPPED',
    meaning: 'Share of revenue/capex in qualifying low-carbon transition activities (renewables, green hydrogen, clean storage/EV infrastructure; ordinary natural gas & LNG excluded).',
    engineUnit: 'PERCENT',
    currency: null,
    scale: '1 = one percentage point; frozen bands <10 / 10–20 / 20–40 / >40',
    sourceUnit: 'PERCENT; canonical EM_TRANSITION_MIX_PCT range 0–100 (V5)',
    calibration:
      'Weight 0.3 of growth. Mapped under dataset schema V5 to canonical EM_TRANSITION_MIX_PCT per PA 021; ordinary natural gas and LNG are excluded by definition and undisclosed issuers remain MISSING (`FIELD_METRIC_ABSENT`).',
    source: metric('EM_TRANSITION_MIX_PCT'),
    dataQuality:
      'Canonical EM_TRANSITION_MIX_PCT record (dataset schema V5): validation=VALID, sourceClass at or above OPERATOR_ENTERED, unit PERCENT, low-carbon qualifying share only, observedAt not after asOf',
  },
  {
    field: 'fcfYield',
    label: 'Free-cash-flow yield',
    type: 'number',
    optional: false,
    requirement: 'REQUIRED',
    status: 'DERIVED',
    meaning: 'Free cash flow over market capitalisation: (OPERATING_CASH_FLOW - CAPITAL_EXPENDITURE) divided by R-6 price times closing SHARES_OUTSTANDING.',
    engineUnit: 'PERCENT',
    currency: 'INR',
    scale: '1 = one percentage point; Energy v3 bands <0 / 0–3 / 3–6 / >6 (ascending score)',
    sourceUnit:
      'PERCENT; derived 100 × (OPERATING_CASH_FLOW − CAPITAL_EXPENDITURE) ÷ (R-6 price × closing SHARES_OUTSTANDING) — signed negative free cash flow preserved (V6)',
    calibration:
      'Energy v3.0.0 bands `fcfYield` on the dedicated `EM-FCF-YIELD` family (<0 → 40, 0–3 → 60, 3–6 → 75, >6 → 90), so a yield measure is scored on a yield ladder rather than on `EM-006-production-growth` (0/5/10), which substituted a growth ladder for a yield measure and remains in force for `productionGrowth` only. The four band values are enumerated by `PA-PH-A-03 §9.1(7)` itself — not by a separate score decision; `§9.2` withholds implementation authority, which the grant `PHASEA-IMPL-G3-ENERGY-FCFYIELD-V3` supplies. The derivation is `PA-PH-A-03 §9.1(1)`: closing SHARES_OUTSTANDING only (DILUTED_SHARES is never substituted), non-negative CAPITAL_EXPENDITURE subtracted, and signed negative free cash flow carried into the lowest band rather than floored at zero.',
    source: derived('FCF_YIELD_MCAP_PCT'),
    period:
      'CONSOLIDATED annual period: OPERATING_CASH_FLOW and CAPITAL_EXPENDITURE duration, closing SHARES_OUTSTANDING instant and an admissible R-6 price, all at the pinned period end',
    freshness: FRESH_PNL,
    dataQuality:
      'Dataset schema V5 or later, CONSOLIDATED: OPERATING_CASH_FLOW and CAPITAL_EXPENDITURE PRESENT as finite numbers, SHARES_OUTSTANDING PRESENT at the pinned period end > 0, and one ASSESSABLE EQUITY security with an admissible INR R-6 price on or before asOf. A missing input blocks; absence is never read as zero; a negative numerator is preserved and never floored.',
  },
  {
    field: 'evEbitda',
    label: 'EV / EBITDA',
    type: 'number',
    optional: false,
    requirement: 'REQUIRED',
    status: 'DERIVED',
    meaning: 'Enterprise value over EBITDA.',
    engineUnit: 'TIMES',
    currency: 'INR',
    scale: '1 = one turn; Energy v3 bands <5 / 5–8 / 8–12 / >12 (descending score)',
    sourceUnit: 'TIMES; derived from governed price, SHARES_OUTSTANDING, W07 net debt and same-period EBITDA',
    calibration:
      'Energy v3.0.0 bands `evEbitda` on the dedicated `EM-EV-EBITDA` family (<5 → 90, 5–8 → 75, 8–12 → 55, >12 → 30), so a normal 8× multiple scores 55 on valuation instead of 30 on leverage thresholds meant for debt/EBITDA. The binding is `PA-PH-A-06` §12.1(2); the boundary values are the separate decision `PA-W11-SCORE-05`. The derivation is `PA 036`: it needs governed R-6 price, closing SHARES_OUTSTANDING, a complete W07 net-debt side, NON_CONTROLLING_INTEREST and PREFERENCE_CAPITAL, and refuses when any of those is unresolved — so this row is DERIVED, not MAPPED to a canonical EV/EBITDA metric.',
    source: derived('EV_TO_TRAILING_EBITDA_X'),
  },
  flag('governance', 'Governance flag', 'Energy decision `governance` override'),
  flag('strandedAsset', 'Stranded asset', 'Energy decision `strandedAsset` override'),
  flag('reserveWriteDown', 'Reserve write-down', 'Energy decision `reserveWriteDown` override'),
  flag('costBlowout', 'Cost blowout', 'Energy decision `costBlowout` override'),
  flag('priceCollapse', 'Price collapse', 'Energy decision `priceCollapse` override'),
];

/* =========================================================== HEALTHCARE ==== */

const HEALTHCARE_FIELDS: readonly FieldDeclaration[] = [
  {
    field: 'HC-001',
    label: 'Bed occupancy',
    type: 'number',
    optional: true,
    requirement: 'REQUIRED',
    status: 'MAPPED',
    meaning: 'Occupied bed days over available bed days.',
    engineUnit: 'PERCENT',
    currency: null,
    scale: '1 = one percentage point; frozen bands <60 / 60–70 / 70–80 / >80',
    sourceUnit: 'PERCENT; canonical HC_OCCUPANCY range 0–100',
    calibration: 'Weight 0.25 of the composite and read by the decision engine as `occupancy`. Percent thresholds match the canonical unit.',
    source: metric('HC_OCCUPANCY'),
  },
  unused({
    field: 'HC-002',
    label: 'ARPOB',
    type: 'number',
    optional: true,
    status: 'MAPPED',
    meaning: 'Average revenue per occupied bed.',
    engineUnit: 'INR',
    currency: 'INR',
    scale: '1 = ₹1',
    sourceUnit: 'INR; canonical HC_ARPOB range 0+',
    calibration: 'Mapped and auditable, but not read by the frozen scoring or decision path.',
    source: metric('HC_ARPOB'),
  }),
  unused({
    field: 'HC-003',
    label: 'Average length of stay',
    type: 'number',
    optional: true,
    status: 'UNMAPPED',
    meaning: 'Average length of stay in days.',
    engineUnit: 'DAYS',
    currency: null,
    scale: '1 = one day',
    sourceUnit: null,
    calibration: 'Declared but unread; no canonical metric and no line item.',
    source: none('declared but unread; no canonical ALOS metric'),
  }),
  {
    field: 'HC-004',
    label: 'EBITDA margin',
    type: 'number',
    optional: true,
    requirement: 'REQUIRED',
    status: 'DERIVED',
    meaning: 'EBITDA as a share of revenue.',
    engineUnit: 'PERCENT',
    currency: 'INR',
    scale: '1 = one percentage point; frozen bands <10 / 10–15 / 15–25 / >25',
    sourceUnit: 'INR numerator and denominator, converted to percent',
    calibration: 'Weight 0.20 of the composite. Percentage bands match the derivation unit.',
    source: derived('EBITDA_MARGIN_PCT'),
  },
  unused({
    field: 'HC-005',
    label: 'Revenue growth',
    type: 'number',
    optional: true,
    status: 'DERIVED',
    meaning: 'Year-on-year revenue growth.',
    engineUnit: 'PERCENT',
    currency: 'INR',
    scale: '1 = one percentage point',
    sourceUnit: 'INR as filed, converted by the declared derivation',
    calibration: 'Declared but not read by the frozen scoring or decision path.',
    source: derived('REVENUE_GROWTH_YOY_PCT'),
  }),
  unused({
    field: 'HC-006',
    label: 'Debt / equity',
    type: 'number',
    optional: true,
    status: 'UNMAPPED',
    meaning: 'Debt over equity.',
    engineUnit: 'TIMES',
    currency: 'INR',
    scale: '1 = one turn',
    sourceUnit: null,
    calibration:
      'Declared but unread; a statement derivation would be possible, but a mapping is only authorized for a field the engine reads. It is recorded as an unused declaration rather than given an undemanded derivation.',
    source: none('declared but unread; no demand for a derivation'),
  }),
  {
    field: 'HC-007',
    label: 'Working capital / receivables (payer-mix proxy)',
    type: 'number',
    optional: true,
    requirement: 'REQUIRED',
    status: 'DERIVED',
    meaning: 'Trade-receivable days: how long revenue sits uncollected. The efficiency pillar owns this number; payer-mix quality belongs to HC-012.',
    engineUnit: 'DAYS',
    currency: 'INR',
    scale: 'v3.0.0 DSO bands, efficiency pillar only, one direction: <30 / <40 / <50 / ≥50 days score 90 / 75 / 60 / 35 (thresholds unchanged; the double read is removed)',
    sourceUnit: null,
    calibration: 'W11-DB split (PA 008). `HealthcareScoreEngineV3` reads HC-007 only through `bandEff` as DAYS and no longer substitutes it for HC-012, so one observation has one direction. The v1.0.0 `bandRevenueQuality` fallback is the defect this closes.',
    source: derived('RECEIVABLE_DAYS'),
  },
  unused({
    field: 'HC-008',
    label: 'Test volume growth',
    type: 'number',
    optional: true,
    status: 'UNMAPPED',
    meaning: 'Growth in diagnostic test volumes.',
    engineUnit: 'PERCENT',
    currency: null,
    scale: '1 = one percentage point',
    sourceUnit: null,
    calibration: 'Declared but unread; no canonical metric.',
    source: none('declared but unread; no canonical test-volume metric'),
  }),
  unused({
    field: 'HC-009',
    label: 'R&D intensity',
    type: 'number',
    optional: true,
    status: 'UNMAPPED',
    meaning: 'R&D spend as a share of revenue.',
    engineUnit: 'PERCENT',
    currency: 'INR',
    scale: '1 = one percentage point',
    sourceUnit: null,
    calibration: 'Declared but unread; no canonical R&D line item or metric.',
    source: none('declared but unread; no canonical R&D metric'),
  }),
  unused({
    field: 'HC-010',
    label: 'Pipeline / approvals',
    type: 'number',
    optional: true,
    status: 'UNMAPPED',
    meaning: 'Pipeline and approval count/measure.',
    engineUnit: 'COUNT',
    currency: null,
    scale: '1 = one approval',
    sourceUnit: null,
    calibration: 'Declared but unread; no canonical metric.',
    source: none('declared but unread; no canonical pipeline metric'),
  }),
  unused({
    field: 'HC-011',
    label: 'Book-to-bill',
    type: 'number',
    optional: true,
    status: 'UNMAPPED',
    meaning: 'Orders over revenue.',
    engineUnit: 'RATIO',
    currency: 'INR',
    scale: '1 = one multiple',
    sourceUnit: null,
    calibration: 'Declared but unread; the Industrials book-to-bill metric is sector-bound and cannot be reused.',
    source: none('declared but unread; no healthcare book-to-bill metric'),
  }),
  {
    field: 'HC-012',
    label: 'Recurring revenue share',
    type: 'number',
    optional: true,
    requirement: 'REQUIRED',
    status: 'MAPPED',
    meaning: 'Share of consolidated revenue that recurs by contract or chronic-therapy basis.',
    engineUnit: 'PERCENT',
    currency: null,
    scale: '1 = one percentage point; frozen bands ≥70 / 50–70 / <50 (revenue-quality pillar, 0.20 of the composite)',
    sourceUnit: 'PERCENT',
    calibration: '`HealthcareScoreEngineV3` scores the revenue-quality pillar from HC-012 alone and renormalises over the remaining pillars when the input is NOT_APPLICABLE; v1.0.0 would substitute HC-007 or a neutral default. Applicable only where the issuer discloses a recurring base (PA 009); no vendor panel is admissible (CR-3).',
    applicability: {
      kind: 'SUBSECTOR',
      applicableSubsectors: ['pharma', 'pharmaceuticals', 'branded-pharma', 'pharma-branded', 'api', 'api-cdmo', 'cdmo', 'crams', 'diagnostics', 'diagnostic-labs'],
      notApplicableSubsectors: ['hospitals', 'hospital', 'hospital-networks', 'acute-care', 'healthcare-providers', 'clinics', 'single-specialty-hospitals'],
      engineOmissionSafety: 'UNSAFE_THROWS_OR_NEUTRAL_DEFAULT',
      rationale: 'A recurring-revenue share exists only where a recurring base is disclosed (chronic therapy, long-term supply, subscription panels). Acute hospitals have no such base, so the input resolves to NOT_APPLICABLE rather than a neutral score (PA 009 / CR-5). On v1.0.0 the omitted field falls back to HC-007 or a neutral 55, which is why the omission is unsafe there; v3.0.0 renormalises.',
    },
    source: metric('HC_RECURRING_REVENUE_PCT'),
  },
  {
    field: 'qualityFlag',
    label: 'Clinical quality flag',
    type: 'string',
    optional: true,
    requirement: 'REQUIRED',
    status: 'MAPPED',
    meaning: 'Governed binary clinical/regulatory quality standing (`PASS` or `FAIL`) backed by closed reason codes, date, and filing/inspectorate source reference.',
    engineUnit: 'ENUM',
    currency: null,
    scale: 'literal `FAIL` forces clinical-quality pillar to 0; literal `PASS` preserves standing 90',
    sourceUnit: 'ENUM (PASS | FAIL) from V5 IssuerRecord.clinicalQuality',
    calibration:
      'Load-bearing, not advisory: HealthcareScoreEngine sets clinicalQuality = 0 when qualityFlag === FAIL and 90 otherwise. Mapped under dataset schema V5 to IssuerRecord.clinicalQuality per PA 010 (non-escalated Form 483 cannot emit FAIL; OAI/warning letter/import alert/GMP suspension emit FAIL; absent clinicalQuality remains SELECTOR_UNRESOLVED so neutral defaults can never manufacture 90).',
    source: clinicalQuality(['PASS', 'FAIL']),
    period: 'Governed clinicalQuality.asOf date evaluated against asOf and balance-sheet freshness window',
    freshness: FRESH_BS,
    missing: 'Absence is NOT neutral: missing IssuerRecord.clinicalQuality refuses with FIELD_SELECTOR_UNRESOLVED so no unverified issuer receives 90.',
    zero: 'Not applicable: clinical standing is an evidenced binary literal (`PASS` | `FAIL`), never a zero.',
    dataQuality:
      'V5 IssuerRecord.clinicalQuality: status in {PASS, FAIL}, closed reasonCode consistent with status, non-future asOf within 250-day balance-sheet freshness window, non-empty sourceRef',
  },
  flag('regulatoryFlag', 'Regulatory flag', 'Healthcare decision `regulatoryFlag` override', 'string'),
  flag('pipelineFlag', 'Pipeline flag', 'Healthcare decision `pipelineFlag` override', 'string'),
];

/* ========================================================== HOSPITALITY ==== */

const HOSPITALITY_FIELDS: readonly FieldDeclaration[] = [
  {
    field: 'businessModel',
    label: 'Hospitality business model',
    type: 'string',
    optional: false,
    requirement: 'REQUIRED',
    status: 'MAPPED',
    meaning: 'Ownership model selecting frozen weights (owned | leased | managed | franchised | asset-light).',
    engineUnit: 'ENUM',
    currency: null,
    scale: 'exact enum literal; selects composite weights in hospitality-calibration-1.0.0.json',
    sourceUnit: 'ENUM (owned | leased | managed | franchised | asset-light) from V5 IssuerRecord.businessModel / hospitalityInventorySharePct',
    calibration:
      'Selects the composite weights and leverage alert threshold. Mapped under dataset schema V5 to IssuerRecord.businessModel (optionally verified or derived from hospitalityInventorySharePct: >=50% single category else >=60% managed+franchised -> asset-light; ties/conflicts refuse fail-closed) per PA 011; never falls back to issuer.subSegment.',
    source: businessModel(['owned', 'leased', 'managed', 'franchised', 'asset-light']),
    dataQuality:
      'V5 IssuerRecord.businessModel in closed 5-enum set; when hospitalityInventorySharePct is supplied, must sum to 100±0.5% and agree strictly with businessModel without ties',
  },
  {
    field: 'occupancy',
    label: 'Occupancy',
    type: 'number',
    optional: false,
    requirement: 'REQUIRED',
    status: 'MAPPED',
    meaning: 'Occupied room nights over available room nights.',
    engineUnit: 'PERCENT',
    currency: null,
    scale: '1 = one percentage point; frozen bands <60 / 60–70 / 70–80 / >80',
    sourceUnit: 'PERCENT; canonical HM_OCCUPANCY range 0–100',
    calibration:
      'Is the occupancy pillar; cross-field check against ADR and RevPAR is applied (RevPAR ≈ ADR × occupancy within 5%).',
    source: metric('HM_OCCUPANCY'),
  },
  unused({
    field: 'adr',
    label: 'Average daily rate',
    type: 'number',
    optional: false,
    status: 'MAPPED',
    meaning: 'Room revenue over occupied room nights.',
    engineUnit: 'INR',
    currency: 'INR',
    scale: '1 = ₹1',
    sourceUnit: 'INR; canonical HM_ADR range 0+',
    calibration:
      'Mapped and used by the cross-field RevPAR consistency check only; the frozen scoring path reads RevPAR directly and does not score ADR.',
    source: metric('HM_ADR'),
  }),
  {
    field: 'revpar',
    label: 'RevPAR',
    type: 'number',
    optional: false,
    requirement: 'REQUIRED',
    status: 'MAPPED',
    meaning: 'Room revenue over available room nights.',
    engineUnit: 'INR',
    currency: 'INR',
    scale: '1 = ₹1; frozen bands <3,000 / 3,000–5,000 / 5,000–8,000 / >8,000',
    sourceUnit: 'INR; canonical HM_REVPAR range 0+',
    calibration: 'Weight 0.7 of the demand/RevPAR pillar. Currency and scale match the canonical metric.',
    source: metric('HM_REVPAR'),
  },
  {
    field: 'revparGrowth',
    label: 'RevPAR growth',
    type: 'number',
    optional: false,
    requirement: 'REQUIRED',
    status: 'MAPPED',
    meaning: 'Like-for-like annual RevPAR growth across comparable hotels (excluding newly opened properties).',
    engineUnit: 'PERCENT',
    currency: null,
    scale: '1 = one percentage point; frozen bands <3 / 3–8 / 8–15 / >15',
    sourceUnit: 'PERCENT; canonical HM_LFL_REVPAR_GROWTH_PCT range −100–500 (V4)',
    calibration:
      'Drives the growth pillar and 0.3 of capital risk. Mapped under dataset schema V4 to canonical HM_LFL_REVPAR_GROWTH_PCT (disclosed like-for-like annual RevPAR growth with filing provenance; CR-3 bars unauthorized third-party STR feeds, and portfolio-wide HM_REVPAR YoY or consolidated revenue growth is never substituted so newly opened hotels cannot distort comparability per PA 012).',
    source: metric('HM_LFL_REVPAR_GROWTH_PCT'),
    dataQuality:
      'Canonical HM_LFL_REVPAR_GROWTH_PCT record (dataset schema V4): validation=VALID, sourceClass at or above OPERATOR_ENTERED, unit PERCENT, observedAt not after asOf; disclosed LFL basis only',
  },
  {
    field: 'gopMargin',
    label: 'GOP margin',
    type: 'number',
    optional: false,
    requirement: 'REQUIRED',
    status: 'MAPPED',
    meaning: 'Disclosed hotel-level gross operating profit as a share of hotel operating revenue.',
    engineUnit: 'PERCENT',
    currency: 'INR',
    scale: '1 = one percentage point; frozen HM-008-gop bands <15 / 15–25 / 25–35 / >35',
    sourceUnit: 'PERCENT; canonical HM_GOP_MARGIN_PCT range −100–100 (V4)',
    calibration:
      'Weight 0.6 of profitability (`HM-008-gop`). Mapped under dataset schema V4 to canonical HM_GOP_MARGIN_PCT strictly for disclosed, properly defined hotel-level GOP/EBITDA margin (PA 013); consolidated EBITDA margin is never substituted.',
    source: metric('HM_GOP_MARGIN_PCT'),
    dataQuality:
      'Canonical HM_GOP_MARGIN_PCT record (dataset schema V4): validation=VALID, sourceClass at or above OPERATOR_ENTERED, unit PERCENT, observedAt not after asOf; disclosed hotel-level GOP margin only',
  },
  {
    field: 'ebitdaMargin',
    label: 'EBITDA margin',
    type: 'number',
    optional: false,
    requirement: 'REQUIRED',
    status: 'DERIVED',
    meaning: 'EBITDA as a share of revenue.',
    engineUnit: 'PERCENT',
    currency: 'INR',
    scale: 'v3.0.0 HM-011 EBITDA-margin bands: <15 / 15–25 / 25–35 / >35 % score 40 / 60 / 75 / 90. The v1.0.0 `ebitdaMargin × 2` and the GOP band family are removed.',
    sourceUnit: 'INR numerator and denominator, converted to percent',
    calibration: '`HospitalityScoreEngineV3` applies `HM-011-ebitda-margin` to the derived margin with no multiplier (0.40 of the profitability pillar, which is `HM-008-gop` 0.60 + `HM-011` 0.40). v1.0.0 doubled the input into the GOP table, so a 20 % margin scored the 90 ceiling.',
    source: derived('EBITDA_MARGIN_PCT'),
  },
  {
    field: 'feeMix',
    label: 'Fee-income mix',
    type: 'number',
    optional: false,
    requirement: 'REQUIRED',
    status: 'DERIVED',
    meaning: 'Share of operating revenue from management and franchise fee revenue.',
    engineUnit: 'PERCENT',
    currency: 'INR',
    scale: '1 = one percentage point; frozen bands <15 / 15–30 / 30–50 / >50',
    sourceUnit: 'INR numerator (V4 MANAGEMENT_AND_FRANCHISE_FEE_REVENUE) and denominator (REVENUE_FROM_OPERATIONS), converted to percent',
    calibration:
      'Drives the earnings-quality pillar (`HM-010-fee-mix`). Derived by FEE_MIX_PCT = 100 × MANAGEMENT_AND_FRANCHISE_FEE_REVENUE ÷ REVENUE_FROM_OPERATIONS under dataset schema V4 (PA 015): an explicitly filed 0 or a V3/V4 bound NIL_BY_DISCLOSURE (section=PNL;class=INCOME) resolves to 0%, whereas omitted/missing disclosure is blocked by FIELD_DERIVATION_INPUT_MISSING and unbound nil is refused by FIELD_NIL_NOT_ZERO.',
    source: derived('FEE_MIX_PCT'),
    missing:
      'An omitted/blank MANAGEMENT_AND_FRANCHISE_FEE_REVENUE cell is MISSING (FIELD_DERIVATION_INPUT_MISSING) and never becomes 0%; only an explicitly filed 0 (PRESENT) or a verified bound NIL_BY_DISCLOSURE resolves fee mix to 0% (CR-4, PA 015).',
    zero:
      'An explicitly filed 0 (PRESENT) or bound NIL_BY_DISCLOSURE (section=PNL;class=INCOME) for MANAGEMENT_AND_FRANCHISE_FEE_REVENUE yields 0% (with REVENUE_FROM_OPERATIONS > 0); zero denominator is refused with FIELD_ZERO_DENOMINATOR.',
    invalid:
      'Under V1/V2/V3 datasets carrying V4 line item MANAGEMENT_AND_FRANCHISE_FEE_REVENUE, unbound NIL cells, imputed values, negative fee revenue, fee revenue exceeding REVENUE_FROM_OPERATIONS, stale periods, or scope mismatches are each refused with their own code.',
  },
  {
    field: 'demandQualityMix',
    label: 'Demand-quality mix',
    type: 'number',
    optional: false,
    requirement: 'DECLARED_UNUSED',
    status: 'UNMAPPED',
    meaning: 'Share of high-quality demand (corporate, negotiated, long-stay).',
    engineUnit: 'PERCENT',
    currency: null,
    scale: '1 = one percentage point; frozen demand-quality bands strong ≥80 / good ≥60 / adequate ≥40 / weak <40',
    sourceUnit: null,
    calibration: 'Weight 0.3 of the demand/RevPAR pillar. No canonical metric exists.',
    source: none('no canonical demand-quality metric'),
    /* Batch-6 cut-over (2026-12-24), matching `laterVersions[0]` (PA 016 Option A / PA-PH-A-02, the
     * D-0 retirement): `demandQualityMix` is REMOVE for the scored path with `demandRevpar` = RevPAR at
     * weight 1.0. `DECLARED_UNUSED` is the active removal disposition — the row leaves the REQUIRED
     * register, so it can no longer block Hospitality qualification, while `status: 'UNMAPPED'` keeps
     * recording that no canonical source exists. `inputs.ts` strips the field before dispatch; the
     * certified `v1.0.0` HospitalityEngine is untouched and keeps its frozen 0.3 weight read for
     * historical reproducibility. v3.0.0 already dropped the family (PA-W11-VER-02 Option C). */
    laterVersions: [
      {
        engineVersion: '3.0.0',
        disposition: 'DECOMMISSIONED',
        bandFamily: 'demandQualityBands',
        authority: 'PA 016 (PA-PH-A-02), owner decision 2026-12-24; implemented under PA-W11-VER-02 Option C',
        authorityDate: '2026-12-24',
        effect:
          'PA 016 ruled the demand-quality mix REMOVE for v3 with weights renormalised: the field is not declared, not banded and not scored in `v3.0.0` (`demandQualityBands` retired from `hospitality-calibration-3.1.0.json`, the D-0 retirement; `demandRevpar` = RevPAR at weight 1.0, so no renormalisation artefact appears). Supplying a value cannot move any pillar or the composite; omitting it changes nothing. v1.0.0 keeps its frozen 0.3 weight read until certification.',
        evidence: [
          'iips-platform/src/sector-engines/hospitality/scoring/HospitalityScoreEngineV3.ts',
          'iips-platform/src/sector-engines/hospitality/hospitality-calibration-3.1.0.json',
        ],
      },
    ],
  },
  {
    field: 'debtEbitda',
    label: 'Debt / EBITDA',
    type: 'number',
    optional: false,
    requirement: 'REQUIRED',
    status: 'DERIVED',
    meaning: 'Gross debt relative to EBITDA.',
    engineUnit: 'TIMES',
    currency: 'INR',
    scale: '1 = one turn; frozen bands <2 / 2–3.5 / 3.5–5 / >5 (descending score)',
    sourceUnit: 'INR debt over INR EBITDA',
    calibration: 'Weight 0.7 of capital risk and drives the decision leverage override. Uses W07 gross debt, never net debt.',
    source: derived('GROSS_DEBT_TO_EBITDA_X'),
    period: 'Debt instant and EBITDA duration at the same period end (W07 one-instant rule)',
  },
  {
    field: 'roic',
    label: 'Return on invested capital',
    type: 'number',
    optional: false,
    requirement: 'REQUIRED',
    status: 'DERIVED',
    meaning: 'Return on invested capital.',
    engineUnit: 'PERCENT',
    currency: 'INR',
    scale: 'v3.0.0 HM-012 ROIC bands: <6 / 6–10 / 10–15 / ≥15 % score 40 / 60 / 75 / 90. The v1.0.0 `roic × 2` and the HM-009 RevPAR-growth family are removed.',
    sourceUnit: null,
    calibration: '`HospitalityScoreEngineV3` bands the shared `ROIC_PCT` derivation with `HM-012-roic` (0.30 of the capital-risk pillar, which is `HM-003-leverage` 0.70 + `HM-012` 0.30). v1.0.0 doubled ROIC and compared it with RevPAR-growth thresholds, scoring a 9 % ROIC as 90.',
    source: derived('ROIC_PCT'),
  },
  flag('demandShock', 'Demand shock', 'Hospitality decision `demandShock` override'),
  flag('occupancyCollapse', 'Occupancy collapse', 'Hospitality decision `occupancyCollapse` override'),
  flag('brandDeterioration', 'Brand deterioration', 'Hospitality decision `brandDeterioration` override'),
  flag('governance', 'Governance flag', 'Hospitality decision `governance` override'),
];

/* =========================================================== INDUSTRIALS ==== */

const INDUSTRIALS_FIELDS: readonly FieldDeclaration[] = [
  {
    field: 'subsegment',
    label: 'Industrials subsegment',
    type: 'string',
    optional: false,
    requirement: 'REQUIRED',
    status: 'MAPPED',
    meaning: 'Subsegment selecting frozen weights (capital-goods | aero-defense | transportation | eandc | electrical-equipment | diversified).',
    engineUnit: 'ENUM',
    currency: null,
    scale: 'exact enum literal; selects composite weights',
    sourceUnit: 'free-text issuer.subSegment',
    calibration: 'Selects the composite weights. An unrecognised value would produce an undefined weight vector, so exact membership is enforced.',
    source: subsector(['capital-goods', 'aero-defense', 'transportation', 'eandc', 'electrical-equipment', 'diversified']),
    period: 'Issuer classification at the evaluation date',
    freshness: 'Classification change is a dataset version change',
    dataQuality: 'Governed issuer classification matched exactly',
  },
  {
    field: 'archetype',
    label: 'Industrials archetype',
    type: 'string',
    optional: false,
    requirement: 'REQUIRED',
    status: 'MAPPED',
    meaning: 'Archetype multiplying the risk-pillar weight (oem | aftermarket | epc | distributor | diversified).',
    engineUnit: 'ENUM',
    currency: null,
    scale: 'multiplier 1.2 / 0.8 / 1.3 / 1.0 / 1.0 applied to the risk weight without renormalisation',
    sourceUnit: 'ENUM from V5 IssuerRecord.archetype / revenueMixPct',
    calibration:
      'Required by IndustrialsScoreEngine and selects the archetype risk multiplier (`archetypeRisk`). Mapped under dataset schema V5 to IssuerRecord.archetype (optionally cross-checked against revenueMixPct: >=60% dominant single archetype in [oem, aftermarket, epc, distributor] => that archetype, else diversified) per PA 035; absent or unlisted values fail closed with FIELD_SELECTOR_UNRESOLVED rather than defaulting to 1.0.',
    source: archetypeSource(['oem', 'aftermarket', 'epc', 'distributor', 'diversified']),
    dataQuality:
      'V5 IssuerRecord.archetype in closed 5-enum industrials-calibration-1.0.0 archetypeRisk set; when revenueMixPct is supplied, keys must be non-diversified Industrials archetypes summing to 100±0.5% and agreeing with the >=60% dominance threshold',
  },
  {
    field: 'ebitdaMargin',
    label: 'EBITDA margin',
    type: 'number',
    optional: false,
    requirement: 'REQUIRED',
    status: 'DERIVED',
    meaning: 'EBITDA as a share of revenue.',
    engineUnit: 'PERCENT',
    currency: 'INR',
    scale: '1 = one percentage point; frozen bands <8 / 8–15 / 15–25 / ≥25',
    sourceUnit: 'INR numerator and denominator, converted to percent',
    calibration: 'Weight 0.40 of profitability and 0.25 of execution inside quality. Percentage bands match the derivation unit.',
    source: derived('EBITDA_MARGIN_PCT'),
  },
  {
    field: 'revenueGrowth',
    label: 'Revenue growth',
    type: 'number',
    optional: false,
    requirement: 'REQUIRED',
    status: 'DERIVED',
    meaning: 'Year-on-year revenue growth.',
    engineUnit: 'PERCENT',
    currency: 'INR',
    scale: '1 = one percentage point; frozen bands <2 / 2–5 / 5–10 / ≥10',
    sourceUnit: 'INR as filed, converted by the declared derivation',
    calibration: 'Weight 0.25 of growth. Percentage bands match the derivation unit.',
    source: derived('REVENUE_GROWTH_YOY_PCT'),
  },
  {
    field: 'debtEbitda',
    label: 'Debt / EBITDA',
    type: 'number',
    optional: false,
    requirement: 'REQUIRED',
    status: 'DERIVED',
    meaning: 'Gross debt relative to EBITDA.',
    engineUnit: 'TIMES',
    currency: 'INR',
    scale: '1 = one turn; frozen bands <1.5 / 1.5–2.5 / 2.5–3.5 / ≥3.5 (descending score)',
    sourceUnit: 'INR debt over INR EBITDA',
    calibration:
      'Weight 0.70 of risk, then multiplied by the archetype risk multiplier. Uses W07 gross debt; the KEC L-039 block on CURRENT_INVESTMENTS therefore blocks net debt but not this ratio.',
    source: derived('GROSS_DEBT_TO_EBITDA_X'),
    period: 'Debt instant and EBITDA duration at the same period end (W07 one-instant rule)',
  },
  {
    field: 'evEbitda',
    label: 'EV / EBITDA (mid-cycle)',
    type: 'number',
    optional: false,
    requirement: 'REQUIRED',
    status: 'DERIVED',
    meaning: 'Enterprise value over trailing one-year consolidated EBITDA (PA 036 authorizes trailing 1y consolidated EBITDA consistent with qualification; frozen label says mid-cycle; W07 capital-structure refusal applies).',
    engineUnit: 'TIMES',
    currency: 'INR',
    scale: '1 = one turn; frozen bands <8 / 8–12 / 12–16 / ≥16 (descending score)',
    sourceUnit: '((R-6 price INR × closing SHARES_OUTSTANDING) + W07 netDebt + minority + preference − L-036 associatesAndJV) ÷ trailing 1y CONSOLIDATED EBITDA (V5)',
    calibration:
      'Is the whole valuation pillar. PA 036 authorizes ((selectPrice INR × SHARES_OUTSTANDING) + W07 netDebt + NON_CONTROLLING_INTEREST + PREFERENCE_CAPITAL − L-036 associatesAndJV) ÷ EBITDA at one pinned CONSOLIDATED period end. Missing closing SHARES_OUTSTANDING, incomplete W07 netDebt/minority/preference (KEC L-039, Marico L-038), stale/unadjusted R-6 price across corporate actions, or non-positive EBITDA fail closed.',
    source: derived('EV_TO_TRAILING_EBITDA_X'),
    period: 'Trailing 1y consolidated EBITDA duration, closing SHARES_OUTSTANDING & W07 capital structure at the same pinned period end, and governed R-6 market price inside policy window',
    freshness: 'freshness-policy/1.0.0: EBITDA within 200 days (PNL), SHARES_OUTSTANDING and W07 components within 250 days (BALANCE_SHEET), and R-6 market price within 7 days of asOf',
    dataQuality:
      'Dataset schema V5 CONSOLIDATED period: EBITDA > 0, SHARES_OUTSTANDING > 0 (COUNT, never DILUTED_SHARES), single ASSESSABLE EQUITY security with fresh adjusted R-6 selectPrice, complete same-instant W07 netDebt, PRESENT or bound NIL minorityInterest and preferenceCapital, and L-036 associatesAndJV treatment',
  },
  {
    field: 'roce',
    label: 'Return on capital employed',
    type: 'number',
    optional: false,
    requirement: 'REQUIRED',
    status: 'DERIVED',
    meaning: 'Return on capital employed (closing capital employed: equity plus W07 gross debt).',
    engineUnit: 'PERCENT',
    currency: 'INR',
    scale: '1 = one percentage point; frozen bands <8 / 8–15 / 15–25 / ≥25',
    sourceUnit: 'INR EBIT over INR closing capital employed (TOTAL_EQUITY + W07 GROSS_DEBT), converted to percent',
    calibration:
      'Weight 0.50 of capital efficiency and 0.20 of profitability. PA 037 authorizes 100 × EBIT ÷ (TOTAL_EQUITY + W07 GROSS_DEBT) using consistent closing balances at one periodEnd and CONSOLIDATED scope, refusing ≤ 0 denominators and gated by allowClosingBalanceRatioDerivations (false by default). Uses W07 gross debt, never net debt.',
    source: derived('ROCE_CLOSING_PCT'),
    period: 'EBIT duration and closing TOTAL_EQUITY / W07 GROSS_DEBT instant at the same pinned annual period end (W07 one-instant rule)',
    freshness: 'freshness-policy/1.0.0: EBIT within 200 days (PNL) and TOTAL_EQUITY / W07 GROSS_DEBT within 250 days (BALANCE_SHEET) after period end',
    dataQuality:
      'Derived EBIT (PROFIT_BEFORE_TAX + FINANCE_COSTS), PRESENT as-filed/restated TOTAL_EQUITY, and PRESENT W07 grossDebt at one CONSOLIDATED periodEnd with CapitalEmployed > 0; requires allowClosingBalanceRatioDerivations=true',
  },
  {
    field: 'backlog',
    label: 'Order backlog',
    type: 'number',
    optional: false,
    requirement: 'REQUIRED',
    status: 'DERIVED',
    meaning: 'Order backlog expressed as a multiple of revenue (order-book industrials subsectors only).',
    engineUnit: 'TIMES (backlog ÷ revenue)',
    currency: 'INR',
    scale: '1 = one year of revenue; frozen bands <1 / 1–2 / 2–3 / ≥3',
    sourceUnit: 'IN_ORDER_BOOK (INR_CRORE × 1e7) divided by REVENUE_FROM_OPERATIONS (INR at UNIT scale)',
    calibration:
      'Weight 0.40 of growth. PA 038 converts canonical IN_ORDER_BOOK (INR_CRORE) via × 1e7 into INR and divides by same-period consolidated REVENUE_FROM_OPERATIONS (> 0) to produce the exact revenue-multiple expected by IM-006 (<1 / 1–2 / 2–3 / ≥3). Applies to order-book industrials subsectors (capital-goods, aero-defense, eandc, electrical-equipment, diversified); explicit non-order-book subsectors (transportation, distributor, logistics, trading) resolve to NOT_APPLICABLE. Because IndustrialsScoreEngine v1.0.0 passes undefined IM-006 directly into pair(NaN, 0.40) and poisons composite to NaN, W11 refuses v1.0.0 execution whenever backlog is NOT_APPLICABLE.',
    applicability: Object.freeze({
      kind: 'SUBSECTOR',
      applicableSubsectors: Object.freeze(['capital-goods', 'aero-defense', 'eandc', 'electrical-equipment', 'diversified']),
      notApplicableSubsectors: Object.freeze(['transportation', 'distributor', 'logistics', 'trading']),
      engineOmissionSafety: 'UNSAFE_THROWS_OR_NEUTRAL_DEFAULT',
      rationale: 'PA 038: backlog/revenue applies to order-book industrials only; IndustrialsScoreEngine v1.0.0 propagates NaN when omitted.',
    }),
    source: derived('BACKLOG_TO_REVENUE_X'),
    period: 'Same pinned annual period end for both IN_ORDER_BOOK instant and REVENUE_FROM_OPERATIONS flow; no cross-period substitution',
    freshness: 'freshness-policy/1.0.0: IN_ORDER_BOOK within 250 days (BALANCE_SHEET) and REVENUE_FROM_OPERATIONS within 200 days (PNL) after period end',
    dataQuality:
      'IN_ORDER_BOOK PRESENT, finite, validation=VALID, sourceClass ≥ minimum, unit=INR_CRORE, observedAt ≤ asOf at CONSOLIDATED scope, paired with PRESENT as-filed/restated CONSOLIDATED REVENUE_FROM_OPERATIONS > 0 at the same periodEnd',
  },
  {
    field: 'bookToBill',
    label: 'Book-to-bill',
    type: 'number',
    optional: false,
    requirement: 'REQUIRED',
    status: 'MAPPED',
    meaning: 'Orders received over revenue.',
    engineUnit: 'RATIO',
    currency: 'INR',
    scale: '1 = one multiple; frozen bands <0.9 / 0.9–1.0 / 1.0–1.1 / ≥1.1',
    sourceUnit: 'RATIO; canonical IN_BOOK_TO_BILL range 0–10',
    calibration: 'Weight 0.35 of growth. Unit and thresholds match the canonical ratio.',
    source: metric('IN_BOOK_TO_BILL'),
  },
  {
    field: 'aftermarketShare',
    label: 'Aftermarket share',
    type: 'number',
    optional: false,
    requirement: 'REQUIRED',
    status: 'MAPPED',
    meaning: 'Disclosed spares, service, and aftermarket share of revenue (equipment/capital-goods subsectors; E&C/EPC/transport/logistics are NOT_APPLICABLE; ordinary O&M excluded).',
    engineUnit: 'PERCENT',
    currency: null,
    scale: '1 = one percentage point; frozen bands <15 / 15–30 / 30–50 / ≥50',
    sourceUnit: 'PERCENT; canonical IN_AFTERMARKET_SHARE_PCT range 0–100 (V5)',
    calibration:
      'Weight 0.40 of quality pillar. Mapped under dataset schema V5 to IN_AFTERMARKET_SHARE_PCT per PA 039 for product/equipment subsectors; E&C/EPC/transportation/logistics resolve to NOT_APPLICABLE and are safe to omit on v1.0.0 (`SAFE_RENORM_OR_IGNORED`, IndustrialsScoreEngine.ts:L65-71 renormalises IM-008 cleanly).',
    applicability: Object.freeze({
      kind: 'SUBSECTOR',
      applicableSubsectors: Object.freeze(['capital-goods', 'aero-defense', 'electrical-equipment', 'diversified', 'distributor', 'oem', 'aftermarket']),
      notApplicableSubsectors: Object.freeze(['eandc', 'epc', 'transportation', 'logistics']),
      engineOmissionSafety: 'SAFE_RENORM_OR_IGNORED',
      rationale: 'PA 039: spares/service aftermarket share applies to equipment/capital goods; E&C/transport/logistics resolve NOT_APPLICABLE and IndustrialsScoreEngine renormalises quality pillar weights safely.',
    }),
    source: metric('IN_AFTERMARKET_SHARE_PCT'),
    missing:
      'An absent IN_AFTERMARKET_SHARE_PCT observation for an applicable equipment subsector is MISSING, never zero; E&C/EPC/transportation/logistics subsegments resolve to NOT_APPLICABLE without substituting maintenance O&M.',
    dataQuality:
      'Canonical IN_AFTERMARKET_SHARE_PCT record (dataset schema V5): validation=VALID, sourceClass at or above OPERATOR_ENTERED, unit PERCENT, disclosed spares/service/aftermarket revenue share only',
  },
  {
    field: 'fcfYield',
    label: 'Free-cash-flow yield',
    type: 'number',
    optional: false,
    requirement: 'REQUIRED',
    status: 'DERIVED',
    meaning: 'Free cash flow over market capitalisation: (OPERATING_CASH_FLOW - CAPITAL_EXPENDITURE) divided by R-6 price times closing SHARES_OUTSTANDING.',
    engineUnit: 'PERCENT',
    currency: 'INR',
    scale: '1 = one percentage point; frozen bands <3 / 3–6 / 6–10 / ≥10 (unchanged by this mapping)',
    sourceUnit:
      'PERCENT; derived 100 × (OPERATING_CASH_FLOW − CAPITAL_EXPENDITURE) ÷ (R-6 price × closing SHARES_OUTSTANDING) — signed negative free cash flow preserved (V5)',
    calibration:
      'Weight 0.50 of capital efficiency. PA-PH-A-03 authorizes the common FCF_YIELD_MCAP_PCT derivation for this input: 100 × (OPERATING_CASH_FLOW − CAPITAL_EXPENDITURE) ÷ (R-6 price × closing SHARES_OUTSTANDING), closing share count only (DILUTED_SHARES is never substituted), signed negative free cash flow carried into the lowest frozen band rather than floored at zero. The frozen band family (<3 / 3–6 / 6–10 / ≥10) is a yield family and is NOT modified here; no calibration value changes and no band is added or re-anchored.',
    source: derived('FCF_YIELD_MCAP_PCT'),
    period:
      'CONSOLIDATED annual period: OPERATING_CASH_FLOW and CAPITAL_EXPENDITURE duration, closing SHARES_OUTSTANDING instant and an admissible R-6 price, all at the pinned period end',
    freshness: FRESH_PNL,
    dataQuality:
      'Dataset schema V5 or later, CONSOLIDATED: OPERATING_CASH_FLOW and CAPITAL_EXPENDITURE PRESENT as finite numbers, SHARES_OUTSTANDING PRESENT at the pinned period end > 0, and one ASSESSABLE EQUITY security with an admissible INR R-6 price on or before asOf. A missing input blocks; absence is never read as zero; a negative numerator is preserved and never floored.',
  },
  {
    field: 'orderGrowth',
    label: 'Order growth',
    type: 'number',
    optional: false,
    requirement: 'REQUIRED',
    status: 'DERIVED',
    meaning: 'Year-on-year growth in orders received on the approved order-intake basis (binding order value net of cancellations).',
    engineUnit: 'PERCENT',
    currency: 'INR',
    scale: '1 = one percentage point; frozen bands <0 / 0–5 / 5–10 / ≥10',
    sourceUnit: 'PERCENT; derived 100 × (IN_ORDER_INTAKE_t − IN_ORDER_INTAKE_t−1) ÷ IN_ORDER_INTAKE_t−1 on the approved intake basis (V6)',
    calibration:
      'Weight 0.35 of growth. PA-PH-A-11 authorizes IN_ORDER_GROWTH_YOY_PCT over two consecutive CONSOLIDATED annual periods of IN_ORDER_INTAKE (V6) on the approved order-intake basis: binding order value only, net of cancellations. A zero prior base refuses with FIELD_ZERO_DENOMINATOR and a negative one with FIELD_NEGATIVE_BASE; vendor order series, book-to-bill and revenue are never substituted for intake.',
    source: derived('IN_ORDER_GROWTH_YOY_PCT'),
    period: 'IN_ORDER_INTAKE duration at the pinned annual period end and the immediately preceding fiscal year, same scope',
    freshness: FRESH_PNL,
    dataQuality:
      'Dataset schema V6, CONSOLIDATED: IN_ORDER_INTAKE PRESENT as a finite number at t and t−1 with the preceding fiscal year exactly one year earlier, prior base > 0. An absent or omitted intake row blocks the derivation and is never read as zero.',
  },
  {
    field: 'operatingMargin',
    label: 'Operating margin',
    type: 'number',
    optional: false,
    requirement: 'REQUIRED',
    status: 'DERIVED',
    meaning: 'EBIT as a share of revenue.',
    engineUnit: 'PERCENT',
    currency: 'INR',
    scale: '1 = one percentage point; frozen bands <10 / 10–18 / 18–28 / ≥28',
    sourceUnit: 'INR numerator and denominator, converted to percent',
    calibration:
      'Read three times: as “cost position” (weight 0.35 of quality), as 0.40 of profitability and as half of the execution component. The frozen comment calls IM-011 “cost position”, but its bands (10/18/28) are operating-margin percentages; the derivation publishes the margin, not a quartile.',
    source: derived('OPERATING_MARGIN_PCT'),
  },
  {
    field: 'projectRiskExposure',
    label: 'Project risk exposure',
    type: 'number',
    optional: false,
    requirement: 'REQUIRED',
    status: 'DERIVED',
    meaning: 'Share of revenue represented by the unbilled portion of Ind AS 115 contract assets (project risk exposure).',
    engineUnit: 'PERCENT',
    currency: null,
    scale: '1 = one percentage point; frozen bands <15 / 15–30 / 30–50 / ≥50 (descending score)',
    sourceUnit: 'PERCENT; derived 100 × CONTRACT_ASSETS_UNBILLED ÷ REVENUE_FROM_OPERATIONS (V6)',
    calibration:
      'Weight 0.30 of risk. PA-PH-A-16 authorizes PROJECT_RISK_EXPOSURE_PCT as 100 × CONTRACT_ASSETS_UNBILLED ÷ REVENUE_FROM_OPERATIONS and applies it strictly to E&C/EPC. The unbilled subset is taken as disclosed and is never inferred from total contract assets, order book or receivables; revenue ≤ 0 refuses instead of producing a multiple.',
    source: derived('PROJECT_RISK_EXPOSURE_PCT'),
    applicability: Object.freeze({
      kind: 'SUBSECTOR',
      applicableSubsectors: Object.freeze(['eandc', 'epc']),
      notApplicableSubsectors: Object.freeze([
        'capital-goods',
        'aero-defense',
        'electrical-equipment',
        'diversified',
        'transportation',
        'distributor',
        'logistics',
        'trading',
        'oem',
        'aftermarket',
      ]),
      engineOmissionSafety: 'SAFE_RENORM_OR_IGNORED',
      rationale:
        'PA-PH-A-16: project risk exposure applies to E&C/EPC only; every other Industrials subsector resolves to NOT_APPLICABLE and the frozen IndustrialsScoreEngine renormalises the risk pillar to 100% IM-003 (`renorm(pair(IM-003, 0.70), pair(IM-012, 0.30))`).',
    }),
    period: 'CONTRACT_ASSETS_UNBILLED instant and REVENUE_FROM_OPERATIONS duration at the same pinned annual period end',
    freshness: FRESH_PNL,
    dataQuality:
      'Dataset schema V6, CONSOLIDATED: the disclosed unbilled contract-asset balance PRESENT as a finite number, REVENUE_FROM_OPERATIONS PRESENT and > 0 at the same period end. No balance-sheet fallback is used.',
  },
  flag('governance', 'Governance flag', 'Industrials decision `governance` override'),
  flag('orderCancellation', 'Order cancellation', 'Industrials decision `orderCancellation` override'),
  flag('epcCostOverrun', 'EPC cost overrun', 'Industrials decision `epcCostOverrun` override'),
  flag('defenseProgramFail', 'Defence programme failure', 'Industrials decision `defenseProgramFail` override'),
  flag('marginCompression', 'Margin compression', 'Industrials decision `marginCompression` override'),
];

/**
 * Industrials field declarations for the `v2.0.0` qualification profile (Wave 4, order 9).
 *
 * Derived from the certified `v1.0.0` declarations above — never hand-copied, so a v1
 * correction propagates — with exactly the three applicability changes the pinned
 * `IndustrialsScoreEngineV2` + `PA-B4-NA-GUARD` impose:
 *
 *  - `backlog`: NOT_APPLICABLE only for `transportation` (the closed 6-segment v2 enum;
 *    distributor/logistics/trading are not v2 selectors and fail closed), and omission
 *    is SAFE because the v2 scorer renormalises growth instead of propagating NaN.
 *  - `aftermarketShare`: ALWAYS required in v2.0.0 — the NA guard authorises only
 *    `backlog` on `sector.industrials`, so the v1.0.0 NOT_APPLICABLE path is gone.
 *  - `projectRiskExposure`: ALWAYS required in v2.0.0 — the v2 scorer reads IM-012
 *    unconditionally; the v1.0.0 E&C/EPC-only applicability does not carry forward.
 *
 * Every other declaration (including the four tracker-amber fields `archetype`,
 * `evEbitda`, `roce`, `aftermarketShare`) is carried over unchanged: same source,
 * same derivation, same freshness. What changes is only what the v2 engine refuses.
 */
const INDUSTRIALS_FIELDS_V2: readonly FieldDeclaration[] = INDUSTRIALS_FIELDS.map((declaration) => {
  switch (declaration.field) {
    case 'backlog':
      return {
        ...declaration,
        applicability: Object.freeze({
          kind: 'SUBSECTOR' as const,
          applicableSubsectors: Object.freeze(['capital-goods', 'aero-defense', 'eandc', 'electrical-equipment', 'diversified']),
          notApplicableSubsectors: Object.freeze(['transportation']),
          engineOmissionSafety: 'SAFE_RENORM_OR_IGNORED' as const,
          rationale:
            'PA-B4-NA-04 (v2.0.0): backlog NOT_APPLICABLE only for transportation in the closed 6-segment enum; IndustrialsScoreEngineV2 renormalises growth over IM-010/IM-002 when backlog is omitted, so omission is safe — unlike v1.0.0 NaN propagation.',
        }),
        calibration:
          declaration.calibration +
          ' In the v2.0.0 profile the NOT_APPLICABLE set is exactly {transportation}; distributor/logistics/trading subsectors are not v2.0.0 selectors and fail closed with FIELD_SELECTOR_UNRESOLVED rather than resolving NOT_APPLICABLE.',
      };
    case 'aftermarketShare':
      return {
        ...declaration,
        applicability: undefined,
        calibration:
          declaration.calibration +
          ' In v2.0.0 this field is ALWAYS required: PA-B4-NA-GUARD authorises only `backlog` NOT_APPLICABLE on sector.industrials, so no NOT_APPLICABLE path exists and an absent observation blocks qualification rather than renormalising quality.',
        missing:
          'An absent IN_AFTERMARKET_SHARE_PCT observation is MISSING and blocks the v2.0.0 profile — never zero and never NOT_APPLICABLE (PA-B4-NA-GUARD allows only backlog).',
      };
    case 'projectRiskExposure':
      return {
        ...declaration,
        applicability: undefined,
        calibration:
          declaration.calibration +
          ' In v2.0.0 this field is ALWAYS required on every subsegment: IndustrialsScoreEngineV2 reads IM-012 unconditionally, so the v1.0.0 E&C/EPC-only applicability does not carry forward.',
        missing:
          'An absent CONTRACT_ASSETS_UNBILLED observation is MISSING and blocks the v2.0.0 profile on every subsegment — never zero and never NOT_APPLICABLE.',
      };
    default:
      return declaration;
  }
});

/**
 * Industrials `v3.0.0` field declarations (Wave 4 Order 9 Rev 2 D1 flip, Phase 2V C3).
 * The v3.0.0 generation is a methodology clone of v2.0.0 (PA-B4-NA-04): every
 * declaration — including the four tracker-amber fields and the ALWAYS-required
 * `aftermarketShare` / `projectRiskExposure` treatment — is carried over with ZERO
 * deltas. This alias makes that identity structural, not editorial: any future
 * v3-specific amendment must replace it with an explicit map (as V2 did over V1)
 * and update the zero-delta assertion in `kec1Waiver.test.ts`.
 */
const INDUSTRIALS_FIELDS_V3: readonly FieldDeclaration[] = INDUSTRIALS_FIELDS_V2;

/* ============================================================= INSURANCE ==== */

const INSURANCE_FIELDS: readonly FieldDeclaration[] = [
  {
    field: 'IM-001',
    label: 'Combined ratio',
    type: 'number',
    optional: true,
    requirement: 'REQUIRED',
    status: 'MAPPED',
    meaning: 'Claims and expenses over premiums (lower is better).',
    engineUnit: 'PERCENT',
    currency: 'INR',
    scale: '1 = one percentage point; frozen bands <90 / 90–95 / 95–100 / 100–105 / ≥105',
    sourceUnit: 'PERCENT; canonical IM_COMBINED_RATIO range 0–300',
    calibration: 'Weight 0.6 of underwriting (0.30 of composite) and read by the decision engine as `combinedRatio`. Percent and direction match.',
    source: metric('IM_COMBINED_RATIO'),
  },
  {
    field: 'IM-002',
    label: 'Solvency ratio',
    type: 'number',
    optional: true,
    requirement: 'REQUIRED',
    status: 'MAPPED',
    meaning: 'Available solvency over required solvency.',
    engineUnit: 'RATIO',
    currency: 'INR',
    scale: '1 = one multiple; frozen bands <1.25 / 1.25–1.5 / 1.5–2.0 / ≥2.0',
    sourceUnit: 'RATIO; canonical IM_SOLVENCY range 0–20',
    calibration: 'Weight 0.20 of the composite and read by the decision engine as `solvencyRatio`. Ratio thresholds match.',
    source: metric('IM_SOLVENCY'),
  },
  {
    field: 'IM-003',
    label: 'Annualised premium equivalent',
    type: 'number',
    optional: true,
    requirement: 'REQUIRED',
    status: 'MAPPED',
    meaning: 'Total annualised premium equivalent including group single premiums; life insurers only.',
    engineUnit: 'INR_CRORE',
    currency: 'INR',
    scale: '1 = ₹1 crore; frozen bands <500 / 500–1,000 / 1,000–1,500 / 1,500–2,000 / ≥2,000',
    sourceUnit: 'INR_CRORE; canonical IM_APE range 0+ (V4)',
    calibration:
      'Drives 0.5 of growth (`bandApe`) and serves as the denominator of VNB margin (`IM-004 ÷ IM-003`). Mapped under dataset schema V4 to canonical IM_APE (total APE incl. group single premiums) for life insurers only (PA 001); non-life subsectors resolve to NOT_APPLICABLE, and W11 refuses v1.0.0 execution when NOT_APPLICABLE because InsuranceScoreEngine.ts:L55,65,73 applies neutral default 50 and apeRaw()=0.',
    applicability: {
      kind: 'SUBSECTOR',
      applicableSubsectors: ['life', 'life-insurance', 'life-insurer'],
      notApplicableSubsectors: ['general', 'general-insurance', 'property-casualty', 'p-c', 'pc', 'health', 'health-insurance', 'reinsurance', 'reinsurer', 'multi-line', 'composite-non-life'],
      engineOmissionSafety: 'UNSAFE_THROWS_OR_NEUTRAL_DEFAULT',
      rationale:
        'Total APE applies to life insurers only (PA 001); non-life insurance subsectors resolve to NOT_APPLICABLE without fabricated values, and InsuranceScoreEngine.ts:L55,65,73 substitutes neutral default 50 / apeRaw()=0 when omitted on v1.0.0.',
    },
    source: metric('IM_APE'),
    missing:
      'An absent IM_APE observation for a life insurer is MISSING, never zero; non-life insurance subsectors resolve to NOT_APPLICABLE without fabricating 0.',
    dataQuality:
      'Canonical IM_APE record (dataset schema V4): validation=VALID, sourceClass at or above OPERATOR_ENTERED, unit INR_CRORE, observedAt not after asOf',
  },
  {
    field: 'IM-004',
    label: 'Value of new business',
    type: 'number',
    optional: true,
    requirement: 'REQUIRED',
    status: 'MAPPED',
    meaning: 'Actual value of new business written in the period in INR crore (not VNB margin); life insurers only.',
    engineUnit: 'INR_CRORE',
    currency: 'INR',
    scale: '1 = ₹1 crore, divided by IM-003 (APE) in InsuranceScoreEngine to form VNB-margin percentage (≥20% → 90)',
    sourceUnit: 'INR_CRORE; canonical IM_VNB unbounded range (V4)',
    calibration:
      'Mapped under dataset schema V4 to canonical raw IM_VNB in INR crore (not VNB margin IM_VNB_MARGIN) for life insurers only (PA 002). InsuranceScoreEngine divides IM-004 by IM-003; non-life subsectors resolve to NOT_APPLICABLE, and W11 refuses v1.0.0 execution when NOT_APPLICABLE because InsuranceScoreEngine.ts:L65,72-73 substitutes neutral default 50 if omitted.',
    applicability: {
      kind: 'SUBSECTOR',
      applicableSubsectors: ['life', 'life-insurance', 'life-insurer'],
      notApplicableSubsectors: ['general', 'general-insurance', 'property-casualty', 'p-c', 'pc', 'health', 'health-insurance', 'reinsurance', 'reinsurer', 'multi-line', 'composite-non-life'],
      engineOmissionSafety: 'UNSAFE_THROWS_OR_NEUTRAL_DEFAULT',
      rationale:
        'Actual VNB in INR crore applies to life insurers only (PA 002); non-life insurance subsectors resolve to NOT_APPLICABLE without fabricated values, and InsuranceScoreEngine.ts:L65,72-73 substitutes neutral default 50 when omitted on v1.0.0.',
    },
    source: metric('IM_VNB'),
    missing:
      'An absent IM_VNB observation for a life insurer is MISSING, never zero; non-life insurance subsectors resolve to NOT_APPLICABLE without fabricating 0.',
    dataQuality:
      'Canonical IM_VNB record (dataset schema V4): validation=VALID, sourceClass at or above OPERATOR_ENTERED, unit INR_CRORE, observedAt not after asOf; VNB margin IM_VNB_MARGIN is never substituted',
  },
  {
    field: 'IM-005',
    label: 'Persistency',
    type: 'number',
    optional: true,
    requirement: 'REQUIRED',
    status: 'MAPPED',
    meaning: 'Persistency of the in-force book (13th/61st month as reported).',
    engineUnit: 'PERCENT',
    currency: null,
    scale: '1 = one percentage point; frozen bands <70 / 70–80 / 80–90 / >90',
    sourceUnit: 'PERCENT; canonical IM_PERSISTENCY range 0–100',
    calibration: 'Weight 0.4 of profitability and 0.15 of the composite; read by the decision engine as `persistency`. Percent thresholds match.',
    source: metric('IM_PERSISTENCY'),
  },
  unused({
    field: 'IM-006',
    label: 'Embedded value',
    type: 'number',
    optional: true,
    status: 'MAPPED',
    meaning: 'Reported embedded value.',
    engineUnit: 'INR_CRORE',
    currency: 'INR',
    scale: '1 = ₹1 crore',
    sourceUnit: 'INR_CRORE; canonical IM_EMBEDDED_VALUE range 0+',
    calibration: 'Mapped and auditable, but not read by the frozen scoring or decision path.',
    source: metric('IM_EMBEDDED_VALUE'),
  }),
  {
    field: 'IM-007',
    label: 'Expense ratio',
    type: 'number',
    optional: true,
    requirement: 'REQUIRED',
    status: 'MAPPED',
    meaning:
      'Operating expense ratio on the IRDAI Total EoM basis: (Operating Expenses + Commission) ÷ Gross Written Premium × 100, per `PA-PH-A-07 §13.1(3)` (L-22 life / NL-30 non-life).',
    engineUnit: 'PERCENT',
    currency: 'INR',
    scale: '1 = one percentage point; Insurance v3 bands <15 / 15–<20 / 20–<30 / ≥30 (descending score)',
    sourceUnit: 'PERCENT; canonical IM_EXPENSE_RATIO_PCT record (OPERATOR_ENTERED)',
    calibration:
      'Weight 0.4 of underwriting and 0.12 of the composite. Insurance v3.0.0 bands this input on the dedicated `IM-007` family (<15 → 90, 15–<20 → 75, 20–<30 → 60, ≥30 → 40), so an expense ratio is scored on an expense ladder rather than on the undeclared doubling and inversion `100 − min(100, value × 2)`. That transform saturates at 50 %, scoring every ratio at or above 50 % as 0, and it remains in force for the frozen v1.0.0 and v2.0.0 engines only. The four band values are enumerated by `PA-W11-SCORE-07` (IRR-W11-INSURANCE-IM007-SCORES-2026-12-08); `PA-PH-A-07 §13.1` approved the formula and the L-22/NL-30 basis but expressly withheld boundaries and scores, and §13.2 fixes implementation authority at zero, which the grant `PHASEA-IMPL-G3-INSURANCE-IM007-V3` supplies.',
    source: metric('IM_EXPENSE_RATIO_PCT'),
    freshness: FRESH_PNL,
    dataQuality:
      'Canonical IM_EXPENSE_RATIO_PCT record: validation=VALID, sourceClass at or above OPERATOR_ENTERED, unit PERCENT, observedAt not after asOf, measured on the approved IRDAI Total EoM basis. An absent record is MISSING and never zero; a missing expense ratio blocks rather than scoring a neutral 50.',
  },
  unused({
    field: 'IM-008',
    label: 'Investment yield',
    type: 'number',
    optional: true,
    status: 'UNMAPPED',
    meaning: 'Yield on the investment portfolio.',
    engineUnit: 'PERCENT',
    currency: 'INR',
    scale: '1 = one percentage point',
    sourceUnit: null,
    calibration: 'Declared but unread; no canonical metric.',
    source: none('declared but unread; no canonical investment-yield metric'),
  }),
  flag('governanceFlag', 'Governance flag', 'Insurance decision `governanceFlag` override', 'string'),
  flag('catastropheFlag', 'Catastrophe flag', 'Insurance decision `catastropheFlag` override', 'string'),
];

/* ============================================================= MATERIALS ==== */

const MATERIALS_FIELDS: readonly FieldDeclaration[] = [
  {
    field: 'MM-001',
    label: 'Commodity price trend',
    type: 'number',
    optional: true,
    requirement: 'REQUIRED',
    status: 'MAPPED',
    meaning: 'Five-year rolling commodity price percentile index (0–100) matched to the issuer’s commodity subsector or defensible diversified revenue basket.',
    engineUnit: 'INDEX',
    currency: null,
    scale: 'frozen bands <40 / 40–60 / 60–75 / ≥75 (0–100 rolling percentile index, ascending)',
    sourceUnit: 'INDEX; canonical MM_COMMODITY_PRICE_INDEX range 0–100 (V5)',
    calibration:
      'Weight 0.6 of quality. Mapped under dataset schema V5 to MM_COMMODITY_PRICE_INDEX per PA 058: subsector-specific (diversified requires IssuerRecord.commodityBasketWeights >= 2 weights summing to 100±0.5%), and rejects unauthorized commercial feed citations (CRU, Platts, Fastmarkets, Wood Mackenzie per CR-3).',
    source: metric('MM_COMMODITY_PRICE_INDEX'),
    dataQuality:
      'Canonical MM_COMMODITY_PRICE_INDEX record (dataset schema V5): validation=VALID, sourceClass >= OPERATOR_ENTERED, unit INDEX (0–100), non-commercial sourceRef (CR-3), explicit subSegment (plus commodityBasketWeights when diversified)',
  },
  {
    field: 'MM-002',
    label: 'Production volume',
    type: 'number',
    optional: true,
    requirement: 'REQUIRED',
    status: 'MAPPED',
    meaning: 'Annual production of the issuer’s own commodity in the period, routed to the subsegment’s own kt metric.',
    engineUnit: 'COUNT (tonnes/units)',
    currency: null,
    scale: '1 = one unit; frozen bands <1,000 / 1,000–2,500 / 2,500–4,000 / ≥4,000',
    sourceUnit: 'COUNT (kt) via MM_STEEL_PRODUCTION_KT | MM_CEMENT_PRODUCTION_KT | MM_ALUMINIUM_PRODUCTION_KT (V5)',
    calibration:
      'PA 059 recorded a structural calibration conflict (`CONFLICT`) on frozen Materials v1.0.0: `<1,000 / 1,000–2,500 / 2,500–4,000 / ≥4,000` conflates diverse commodities on one hard-coded scale (e.g., 1,500 kt steel vs 1,500 kt aluminium). V5 defines MM_STEEL_PRODUCTION_KT, MM_CEMENT_PRODUCTION_KT, and MM_ALUMINIUM_PRODUCTION_KT for commodity-specific routing. PA-B4-QUAL-01 (2026-12-24) clears the conflict at the registry layer: the row resolves on the subsegment’s own metric while the frozen unnormalised band scale stays byte-identical for replay; the commodity-specific v2.0.0 scales are version-keyed below. A diversified issuer has no single-commodity metric and fails closed with FIELD_SELECTOR_UNRESOLVED on v1.0.0 — PA-B4-NA-10’s NOT_APPLICABLE renormalisation is v2.0.0-only.',
    source: subsectorMetric({
      steel: 'MM_STEEL_PRODUCTION_KT',
      cement: 'MM_CEMENT_PRODUCTION_KT',
      aluminium: 'MM_ALUMINIUM_PRODUCTION_KT',
    }),
    /* PA-B4-QUAL-01 (Batch 4 qualification, released 2026-12-24): the row is MAPPED — the source
     * routes to the subsegment’s own V5 kt metric — while the certified v1.0.0 band scale stays
     * byte-identical (v1.0.0 still bands on the frozen unnormalised family). The ratified v2.0.0
     * calibration and the PA-B4-NA-10 NOT_APPLICABLE guard are recorded here, version-keyed. */
    laterVersions: [
      {
        engineVersion: '2.0.0',
        disposition: 'SCORED',
        bandFamily: 'MM-002',
        authority: 'PA-B4-CAL-059 (59-Scale-A) with PA-B4-NA-10',
        authorityDate: '2026-12-04',
        effect:
          'v2.0.0 scores MM-002 per subsegment on PA-B4-CAL-059: steel <2,000 / 2,000–5,000 / 5,000–12,000 / ≥12,000 kt, cement <5,000 / 5,000–15,000 / 15,000–35,000 / ≥35,000 kt, aluminium <400 / 400–1,000 / 1,000–1,800 / ≥1,800 kt, each → 40 / 60 / 75 / 90, fail-closed above `maxPlausibleKt` 500,000. PA-B4-NA-10: diversified alone may declare NOT_APPLICABLE (composite = `1.00 × MM-003` renormalised); steel / cement / aluminium refuse (`mm002-unauthorized-na`). The certified row’s frozen scale is unchanged.',
        evidence: [
          'iips-platform/src/sector-engines/materials/materials-metals-calibration-2.0.0.json',
          'iips-platform/src/sector-engines/materials/scoring/MaterialsScoreEngineV2.ts',
          'docs/integration/W10-PA059-MATERIALS-MM002-DECISION-BRIEF-2026-12-04.md',
        ],
      },
    ],
  },
  {
    field: 'MM-003',
    label: 'EBITDA margin',
    type: 'number',
    optional: true,
    requirement: 'REQUIRED',
    status: 'DERIVED',
    meaning: 'EBITDA as a share of revenue.',
    engineUnit: 'PERCENT',
    currency: 'INR',
    scale: '1 = one percentage point; frozen bands <8 / 8–11 / 11–15 / ≥15',
    sourceUnit: 'INR numerator and denominator, converted to percent',
    calibration: 'Weight 0.5 of growth and 0.5 of profitability. Percentage bands match the derivation unit.',
    source: derived('EBITDA_MARGIN_PCT'),
  },
  {
    field: 'MM-004',
    label: 'ROCE',
    type: 'number',
    optional: true,
    requirement: 'REQUIRED',
    status: 'DERIVED',
    meaning: 'Return on capital employed (closing capital employed: equity plus W07 gross debt).',
    engineUnit: 'PERCENT',
    currency: 'INR',
    scale: '1 = one percentage point; v3.0.0 bands <8 / 8–14 / 14–20 / ≥20',
    sourceUnit: 'INR EBIT over INR closing capital employed (TOTAL_EQUITY + W07 GROSS_DEBT), converted to percent',
    calibration:
      'Weight 0.50 of profitability. G-3.Materials (PHASEA-IMPL-G3-MATERIALS-V3, 2026-12-08) implements PA-PH-A-06 §12.1(2): MM-004 is bound to ROCE_CLOSING_PCT on the approved cyclical ladder <8 → 40 / 8–14 → 60 / 14–20 → 75 / ≥20 → 90, replacing <25 / 25–35 / 35–45 / ≥45 which scored most Indian steel and cement issuers at the floor. The PA-PH-A-06 §12.1(3) axis is acknowledged, not flipped: the CLOSING_BALANCE_DENOMINATOR gate is honoured unchanged and allowClosingBalanceRatioDerivations stays false by default, so this row refuses until that policy is enabled. Uses W07 gross debt, never net debt.',
    source: derived('ROCE_CLOSING_PCT'),
    period: 'EBIT duration and closing TOTAL_EQUITY / W07 GROSS_DEBT instant at the same pinned annual period end (W07 one-instant rule)',
    freshness: 'freshness-policy/1.0.0: EBIT within 200 days (PNL) and TOTAL_EQUITY / W07 GROSS_DEBT within 250 days (BALANCE_SHEET) after period end',
    dataQuality:
      'Derived EBIT (PROFIT_BEFORE_TAX + FINANCE_COSTS), PRESENT as-filed/restated TOTAL_EQUITY, and PRESENT W07 grossDebt at one CONSOLIDATED periodEnd with CapitalEmployed > 0; requires allowClosingBalanceRatioDerivations=true',
  },
  {
    field: 'MM-005',
    label: 'Debt / EBITDA',
    type: 'number',
    optional: true,
    requirement: 'REQUIRED',
    status: 'DERIVED',
    meaning: 'Gross debt relative to EBITDA.',
    engineUnit: 'TIMES',
    currency: 'INR',
    scale: '1 = one turn; frozen bands <3 / 3–8 / 8–9 / ≥9 (descending score)',
    sourceUnit: 'INR debt over INR EBITDA',
    calibration:
      'Weight 0.7 of risk and is read by the decision engine; the leverage alert for this sector is 9. Uses W07 gross debt, never net debt.',
    source: derived('GROSS_DEBT_TO_EBITDA_X'),
    period: 'Debt instant and EBITDA duration at the same period end (W07 one-instant rule)',
  },
  {
    field: 'MM-006',
    label: 'Reserve life',
    type: 'number',
    optional: true,
    requirement: 'REQUIRED',
    status: 'MAPPED',
    meaning: 'Reserves over annual production, in years.',
    engineUnit: 'YEARS',
    currency: null,
    scale: '1 = one year; frozen bands <10 / 10–15 / 15–25 / ≥25',
    sourceUnit: 'YEARS; canonical MM_RESERVE_LIFE range 0–200',
    calibration: 'Is the whole capital-efficiency pillar. Unit and thresholds match the canonical metric.',
    source: metric('MM_RESERVE_LIFE'),
  },
  {
    field: 'MM-007',
    label: 'Cost position',
    type: 'number',
    optional: true,
    /* Batch-6 cut-over (2026-12-24), matching the `laterVersions[0]` ruling already on this row:
     * PA-PH-A-19 Option B removes the field from the scored path (`v3.0.0` DECOMMISSIONED;
     * `quality = 100% MM-001`, `risk = 100% MM-005`). `DECLARED_UNUSED` is the active removal
     * disposition: the row leaves the REQUIRED register and can no longer block qualification, while
     * `status: 'CONFLICT'` keeps recording the inverted-quartile ruling (PA 061 REJECT). `inputs.ts`
     * strips the field before dispatch; the certified `v1.0.0`/`v2.0.0` engines are untouched and keep
     * their frozen MM-007 reads. */
    requirement: 'DECLARED_UNUSED',
    status: 'CONFLICT',
    meaning: 'Cost position within the global cost curve.',
    engineUnit: 'INDEX/percent, ascending score with value',
    currency: null,
    scale: 'frozen bands <3 / 3–5 / 5–8 / ≥8 (ascending score)',
    sourceUnit: 'INDEX 1–4 where 1 = lowest-cost quartile; canonical MM_COST_POSITION range 1–4',
    calibration:
      'The canonical metric is a quartile index where 1 is best, bounded 1–4. The frozen bands ascend with the value and reward ≥8, which is unreachable on a 1–4 quartile scale and reverses the direction (a quartile-1 lowest-cost producer would score 40). Reading the canonical value would invert the score.',
    source: metric('MM_COST_POSITION'),
    /* PA-W11-SCORE-08 (D6): the certified v1.0.0 engine still reads MM-007, so the row above stands. */
    laterVersions: [
      {
        engineVersion: '3.0.0',
        disposition: 'DECOMMISSIONED',
        bandFamily: 'MM-007',
        authority: 'PA-W11-SCORE-08',
        authorityDate: '2026-12-22',
        effect:
          'Removed from the `v3.0.0` scored path and from `materials-metals-calibration-3.0.0.json` `bandScores` (`PA-PH-A-19`). Quality is 100% `MM-001` and risk is 100% `MM-005`, with the pillar weights unchanged; a supplied value cannot move any pillar or the composite.',
        evidence: [
          'iips-platform/src/sector-engines/materials/scoring/MaterialsScoreEngineV3.ts',
          'iips-platform/src/sector-engines/materials/materials-metals-calibration-3.0.0.json',
          'docs/integration/W11-EW-MATERIALS-V3-SCORE-DECISION-PA-W11-SCORE-08-2026-12-22.md',
        ],
      },
    ],
  },
  {
    field: 'MM-008',
    label: 'Valuation',
    type: 'number',
    optional: true,
    requirement: 'REQUIRED',
    status: 'DERIVED',
    meaning: 'Valuation multiple for the issuer (EV / trailing EBITDA).',
    engineUnit: 'TIMES (descending score)',
    currency: 'INR',
    scale: '1 = one turn; v3.0.0 subsegment bands — steel/aluminium <5 / 5–7.5 / 7.5–10 / ≥10; cement <8 / 8–12 / 12–16 / ≥16; diversified <5 / 5–8 / 8–11 / ≥11',
    sourceUnit: 'INR enterprise value over INR trailing EBITDA',
    calibration:
      'Weight 0.6 of valuation and, under Option 59-Pillar-1, 100% of it. G-3.Materials (PHASEA-IMPL-G3-MATERIALS-V3, 2026-12-08) implements PA-PH-A-06 §12.1(1): the field is designated EV_TO_TRAILING_EBITDA_X and the single undeclared 10 / 25 / 30 ladder is replaced by dedicated subsegment ladders (steel & aluminium share one; cement and diversified each have their own), because an EV/EBITDA multiple of 5–16 is normal in Indian metals and cement and the old ladder scored it trivially. The ladder values are ratified by PA-W11-SCORE-06, not by PA-PH-A-06, which approves the binding and enumerates no values. The engine refuses to score MM-008 without a declared subsegment rather than defaulting to one.',
    source: derived('EV_TO_TRAILING_EBITDA_X'),
    period: 'Trailing 1y consolidated EBITDA duration, closing SHARES_OUTSTANDING & W07 capital structure at the same pinned period end, and governed R-6 market price inside policy window',
    freshness: 'freshness-policy/1.0.0: EBITDA within 200 days (PNL), SHARES_OUTSTANDING and W07 components within 250 days (BALANCE_SHEET), and R-6 market price within 7 days of asOf',
    dataQuality:
      'Dataset schema V5 CONSOLIDATED period: EBITDA > 0, SHARES_OUTSTANDING > 0 (COUNT, never DILUTED_SHARES), single ASSESSABLE EQUITY security with fresh adjusted R-6 selectPrice, complete same-instant W07 netDebt, PRESENT or bound NIL minorityInterest and preferenceCapital, and L-036 associatesAndJV treatment',
  },
  {
    field: 'subsegment',
    label: 'Materials subsegment',
    type: 'string',
    optional: true,
    requirement: 'REQUIRED',
    status: 'MAPPED',
    meaning: 'Subsegment selecting frozen weights (steel | cement | aluminium | diversified).',
    engineUnit: 'ENUM',
    currency: null,
    scale: 'exact enum literal; selects composite weights',
    sourceUnit: 'free-text issuer.subSegment',
    calibration:
      'The frozen scoring falls back to the first segment (`steel`) when absent, a silent default; qualification therefore treats the selector as required and enforces exact membership.',
    source: subsector(['steel', 'cement', 'aluminium', 'diversified']),
    period: 'Issuer classification at the evaluation date',
    freshness: 'Classification change is a dataset version change',
    dataQuality: 'Governed issuer classification matched exactly',
  },
  {
    field: 'archetype',
    label: 'Materials archetype',
    type: 'string',
    optional: false,
    requirement: 'REQUIRED',
    status: 'MAPPED',
    meaning: 'Archetype multiplying the risk weight (integrated | producer | processor | hybrid).',
    engineUnit: 'ENUM',
    currency: null,
    scale: 'multiplier 1.0 / 1.1 / 1.0 / 1.0 applied to the risk weight',
    sourceUnit: 'ENUM from V5 IssuerRecord.archetype',
    calibration:
      'Multiplies the risk weight (producer 1.1) without renormalisation. PA-PH-A-20 makes `sector.materials::archetype` REQUIRED for the frozen v2.0.0/v3.0.0 Materials contract and maps it to IssuerRecord.archetype over the closed four-value vocabulary. The frozen v2.0.0 scorer retains its `?? integrated` fallback: withdrawing it would edit a byte-frozen v2.0.0 artifact and re-baseline one of the 70 Stage-2 pins, which no current decision authorises (packet C-2/C-9), so no engine edit is made here. The qualification resolver branch authorised by `G-2c` makes the row operational: `IssuerRecord.archetype` is read from the governed dataset on schema V5 or later (including opt-in V6), case/separator normalised against the closed four-value vocabulary, and resolves to the enum that the frozen `archetypeRisk` array keys on. An archetype on a pre-V5 dataset refuses FIELD_SOURCE_UNSUPPORTED; an absent or unlisted archetype refuses FIELD_SELECTOR_UNRESOLVED; `revenueMixPct` is never substituted for materials. Because the row must resolve before execution, the scorer fallback stays unreachable on the governed path while remaining byte-frozen.',
    source: archetypeSource(['integrated', 'producer', 'processor', 'hybrid']),
    dataQuality:
      'V5 IssuerRecord.archetype in the closed four-value materials vocabulary (integrated | producer | processor | hybrid); the multiplier comes from the frozen materials-metals-calibration-2.0.0 array `archetypeRisk`. Resolution reads IssuerRecord.archetype only on dataset schema V5 or later (opt-in V6 included), refuses FIELD_SOURCE_UNSUPPORTED on a pre-V5 dataset, and refuses FIELD_SELECTOR_UNRESOLVED for an absent or unlisted value; a refusal blocks the engine and never defaults the archetype.',
  },
  flag('governance', 'Governance flag', 'Materials decision `governance` override'),
  flag('commodityShock', 'Commodity shock', 'Materials decision `commodityShock` override'),
  flag('operationalDisruption', 'Operational disruption', 'Materials decision `operationalDisruption` override'),
];

/**
 * Materials `v2.0.0` (D2; PA 059, `PA-B4-CAL-059`, `PA-B4-NA-10`). `MM-002` is the only row whose source or
 * applicability differs: the `v1.0.0` row stays `CONFLICT` because that engine's single unnormalised scale is
 * still wrong. `MM-004`, `MM-005` and `MM-008` restate only the ladder the `v2.0.0` scorer applies.
 */
const MATERIALS_FIELDS_V2: readonly FieldDeclaration[] = MATERIALS_FIELDS.map((declaration) => {
  switch (declaration.field) {
    case 'MM-002':
      return {
        ...declaration,
        status: 'MAPPED' as const,
        meaning: 'Annual production of the issuer’s own commodity, in thousand tonnes.',
        engineUnit: 'COUNT',
        scale:
          '1 = one kt; v2.0.0 commodity bands — steel <2,000 / 2,000–5,000 / 5,000–12,000 / ≥12,000; cement <5,000 / 5,000–15,000 / 15,000–35,000 / ≥35,000; aluminium <400 / 400–1,000 / 1,000–1,800 / ≥1,800',
        sourceUnit: 'COUNT; kt via the subsegment’s own MM_*_PRODUCTION_KT metric (V5)',
        calibration:
          'Weight 0.5 of growth; not part of valuation (Option 59-Pillar-1). PA-B4-CAL-059 Candidate 59-Scale-A bands each commodity on its own kt scale. NOT_APPLICABLE only for diversified (PA-B4-NA-10); a steel, cement or aluminium issuer without its own metric is MISSING and blocks.',
        source: subsectorMetric({
          steel: 'MM_STEEL_PRODUCTION_KT',
          cement: 'MM_CEMENT_PRODUCTION_KT',
          aluminium: 'MM_ALUMINIUM_PRODUCTION_KT',
        }),
        applicability: Object.freeze({
          kind: 'SUBSECTOR' as const,
          applicableSubsectors: Object.freeze(['steel', 'cement', 'aluminium']),
          notApplicableSubsectors: Object.freeze(['diversified']),
          engineOmissionSafety: 'UNSAFE_THROWS_OR_NEUTRAL_DEFAULT' as const,
          rationale:
            'PA-B4-NA-10: a diversified basket has no single-commodity volume scale. MaterialsScoreEngineV2 takes growth = 100% MM-003, but only when MM-002 is declared NOT_APPLICABLE; it throws on a bare omission.',
        }),
        period: 'Fiscal-year production at the pinned ANNUAL period end; a quarterly or TTM target refuses',
        scope: 'CONSOLIDATED only; a standalone qualification refuses this row',
        dataQuality:
          'The subsegment’s own MM_*_PRODUCTION_KT record (dataset schema V5 or later): validation=VALID, sourceClass >= OPERATOR_ENTERED, unit COUNT in thousand tonnes, CONSOLIDATED. The record carries no period length, so a Q4-only figure dated at the fiscal-year end cannot be told apart from the annual one.',
      };
    case 'MM-004':
      return {
        ...declaration,
        scale: '1 = one percentage point; v2.0.0 bands <25 / 25–35 / 35–45 / ≥45',
        calibration:
          'Weight 0.5 of profitability. v2.0.0 bands MM-004 <25 → 40 / 25–35 → 60 / 35–45 → 74.9 / ≥45 → 90; the approved <8 / 8–14 / 14–20 / ≥20 ladder applies to v3.0.0 only. The source is the certified row’s: ROCE_CLOSING_PCT on W07 gross debt, refused unless allowClosingBalanceRatioDerivations is enabled.',
      };
    case 'MM-005':
      return { ...declaration, scale: '1 = one turn; v2.0.0 bands <3 / 3–5 / 5–9 / ≥9 (descending score)' };
    case 'MM-008':
      return {
        ...declaration,
        scale: '1 = one turn; v2.0.0 bands <10 / 10–25 / 25–30 / ≥30 (descending score)',
        calibration:
          'The whole valuation pillar (Option 59-Pillar-1). v2.0.0 bands MM-008 <10 → 90 / 10–25 → 74.9 / 25–30 → 60 / ≥30 → 40 for every subsegment; the subsegment EV/EBITDA ladders apply to v3.0.0 only. The source is the certified row’s: EV_TO_TRAILING_EBITDA_X.',
      };
    default:
      return declaration;
  }
});

/* ============================================================ TECHNOLOGY ==== */

const TECHNOLOGY_FIELDS: readonly FieldDeclaration[] = [
  {
    field: 'subsegment',
    label: 'Technology subsegment',
    type: 'string',
    optional: true,
    requirement: 'REQUIRED',
    status: 'MAPPED',
    meaning: 'Subsegment selecting frozen weights (software-saas | it-services | semiconductors | electronics-hardware | digital-platforms | internet-consumer-tech | cybersecurity | data-infrastructure | tech-enabled-services).',
    engineUnit: 'ENUM',
    currency: null,
    scale: 'exact enum literal; selects composite weights',
    sourceUnit: 'free-text issuer.subSegment',
    calibration:
      'The frozen resolver falls back to `software-saas` when no subsegment is declared, a silent default; qualification therefore requires the selector and enforces exact membership.',
    source: subsector([
      'software-saas',
      'it-services',
      'semiconductors',
      'electronics-hardware',
      'digital-platforms',
      // `tech-enabled-services` was missing from this vocabulary even though the engine's own
      // subsegment enum carries it (W10-62-PA-W11-D3-2026-12-21 §"tech-enabled-services enum fix",
      // executed 2026-12-22): an issuer classified with the engine's literal was refused by the
      // selector's vocabulary — a registry/engine mismatch, closed here without touching any
      // engine formula, band or weight.
      'internet-consumer-tech',
      'cybersecurity',
      'data-infrastructure',
      'tech-enabled-services',
    ]),
    period: 'Issuer classification at the evaluation date',
    freshness: 'Classification change is a dataset version change',
    dataQuality: 'Governed issuer classification matched exactly',
  },
  {
    field: 'subsegments',
    label: 'Declared subsegments',
    type: 'string[]',
    optional: true,
    requirement: 'CONDITIONAL',
    status: 'UNMAPPED',
    meaning: 'Multi-subsegment declaration used by the frozen resolver.',
    engineUnit: 'LIST<ENUM>',
    currency: null,
    scale: 'ordered list of enum literals',
    sourceUnit: null,
    calibration:
      'Read only on the multi-subsegment branch. The dataset contract records one free-text subSegment per issuer, so a multi-segment issuer cannot be represented; the single-branch path is used and the limitation is recorded.',
    source: none('the dataset contract carries one classification string per issuer'),
    missing: 'Absent on the single-subsegment branch is the normal case and is recorded as FIELD_CONDITIONAL_INPUT_DEFAULTED; it never invents additional segments.',
  },
  {
    field: 'subsegmentDominant',
    label: 'Dominant subsegment',
    type: 'string',
    optional: true,
    requirement: 'CONDITIONAL',
    status: 'UNMAPPED',
    meaning: 'Dominant subsegment when several are declared.',
    engineUnit: 'ENUM',
    currency: null,
    scale: 'enum literal that must be a member of `subsegments`',
    sourceUnit: null,
    calibration:
      'Read only on the multi-subsegment branch; without it the resolver selects the most conservative risk profile. Not representable from the dataset contract.',
    source: none('no multi-subsegment representation in the dataset contract'),
  },
  {
    field: 'archetype',
    label: 'Technology archetype',
    type: 'string',
    optional: false,
    requirement: 'REQUIRED',
    status: 'MAPPED',
    meaning: 'Archetype selecting the risk multiplier (license | subscription | usage-based | transaction-platform | hardware | foundry-manufacturing | services-project | managed-services | hybrid).',
    engineUnit: 'ENUM',
    currency: null,
    scale: 'risk multiplier 0.8–1.3 applied to the risk weight in technology-calibration-1.0.0.json',
    sourceUnit: 'ENUM from V5 IssuerRecord.archetype / revenueMixPct',
    calibration:
      'Required by TechnologyScoreEngine and selects the archetype risk multiplier (`archetypeRisk`). Mapped under dataset schema V5 to IssuerRecord.archetype (optionally cross-checked against revenueMixPct: >=60% atomic => atomic, else hybrid) per PA 043; absent or unlisted values fail closed with FIELD_SELECTOR_UNRESOLVED.',
    source: archetypeSource([
      'license',
      'subscription',
      'usage-based',
      'transaction-platform',
      'hardware',
      'foundry-manufacturing',
      'services-project',
      'managed-services',
      'hybrid',
    ]),
    dataQuality:
      'V5 IssuerRecord.archetype in closed 9-enum technology-calibration-1.0.0 archetypeRisk set; when revenueMixPct is supplied, keys must be atomic archetypes summing to 100±0.5% and agreeing with archetype',
  },
  {
    field: 'hybridDominant',
    label: 'Dominant archetype for a hybrid',
    type: 'string',
    optional: true,
    requirement: 'CONDITIONAL',
    status: 'MAPPED',
    meaning: 'Dominant atomic archetype used when Technology `archetype` is `hybrid` (no silent fallback to risk 1.0 when dominant pillar is unverified).',
    engineUnit: 'ENUM',
    currency: null,
    scale: 'atomic archetype enum literal in technology-calibration-1.0.0.json (excluding `hybrid`)',
    sourceUnit: 'ENUM from V5 IssuerRecord.hybridDominant',
    calibration:
      'Conditional on `archetype = hybrid` (PA 043). Resolves to OPTIONAL_ABSENT when `archetype` is an atomic value; when `archetype = hybrid`, requires an unambiguous atomic archetype from IssuerRecord.hybridDominant (cross-checked against max share in revenueMixPct when supplied) and refuses `FIELD_SELECTOR_UNRESOLVED` rather than allowing risk 1.0 silent fallback.',
    source: hybridDominantSource([
      'license',
      'subscription',
      'usage-based',
      'transaction-platform',
      'hardware',
      'foundry-manufacturing',
      'services-project',
      'managed-services',
    ]),
    missing:
      'When Technology archetype is non-hybrid, resolves safely to OPTIONAL_ABSENT; when archetype is hybrid, absence of hybridDominant fails closed (`FIELD_SELECTOR_UNRESOLVED`).',
    dataQuality:
      'V5 IssuerRecord.hybridDominant in closed 8-enum atomic archetype set when archetype=hybrid (must match strict leader when revenueMixPct is provided)',
  },
  {
    field: 'ebitdaMargin',
    label: 'EBITDA margin',
    type: 'number',
    optional: true,
    requirement: 'REQUIRED',
    status: 'DERIVED',
    meaning: 'EBITDA as a share of revenue.',
    engineUnit: 'PERCENT',
    currency: 'INR',
    scale: '1 = one percentage point; frozen bands <10 / 10–20 / 20–30 / ≥30',
    sourceUnit: 'INR numerator and denominator, converted to percent',
    calibration: 'Profitability pillar component. Percentage bands match the derivation unit.',
    source: derived('EBITDA_MARGIN_PCT'),
  },
  {
    field: 'revenueGrowth',
    label: 'Revenue growth',
    type: 'number',
    optional: true,
    requirement: 'REQUIRED',
    status: 'DERIVED',
    meaning: 'Year-on-year revenue growth.',
    engineUnit: 'PERCENT',
    currency: 'INR',
    scale: '1 = one percentage point; frozen bands <5 / 5–15 / 15–25 / ≥25',
    sourceUnit: 'INR as filed, converted by the declared derivation',
    calibration: 'Growth pillar component. Percentage bands match the derivation unit.',
    source: derived('REVENUE_GROWTH_YOY_PCT'),
  },
  {
    field: 'debtEbitda',
    label: 'Debt / EBITDA',
    type: 'number',
    optional: true,
    requirement: 'REQUIRED',
    status: 'DERIVED',
    meaning: 'Gross debt relative to EBITDA.',
    engineUnit: 'TIMES',
    currency: 'INR',
    scale: '1 = one turn; frozen bands <1.0 / 1.0–2.0 / 2.0–3.0 / ≥3.0 (descending score)',
    sourceUnit: 'INR debt over INR EBITDA',
    calibration:
      'Risk pillar and decision leverage override; the sector leverage alert is 3.0. Uses W07 gross debt, never net debt.',
    source: derived('GROSS_DEBT_TO_EBITDA_X'),
    period: 'Debt instant and EBITDA duration at the same period end (W07 one-instant rule)',
  },
  {
    field: 'evRevenue',
    label: 'EV / revenue',
    type: 'number',
    optional: true,
    requirement: 'REQUIRED',
    status: 'DERIVED',
    meaning: 'Enterprise value over the subsegment-declared multiple: EBITDA for it-services, with no approved family yet for the other subsegments.',
    engineUnit: 'TIMES',
    currency: 'INR',
    scale: 'frozen TM-004 bands <8 / 8–12 / 12–16 / ≥16, scored descending 90 / 75 / 60 / 40, applied to an EV/EBITDA multiple for it-services; no revenue-multiple family is approved',
    sourceUnit: null,
    calibration: '`TechnologyScoreEngine` bands whatever multiple arrives (100 % of the valuation pillar) and needs no change. What changes is the numerator family: only `it-services` has an approved multiple (EV/EBITDA via `EV_TO_TRAILING_EBITDA_X`), so the other subsegments are left unpopulated rather than scored on an EBITDA table applied to a revenue multiple (PA 044).',
    applicability: {
      kind: 'SUBSECTOR',
      applicableSubsectors: ['it-services', 'it-services-export', 'software-services', 'technology-services'],
      notApplicableSubsectors: ['software-saas', 'digital-platforms', 'internet-consumer-tech', 'semiconductors', 'electronics-hardware', 'cybersecurity', 'data-infrastructure', 'tech-enabled-services'],
      engineOmissionSafety: 'UNSAFE_THROWS_OR_NEUTRAL_DEFAULT',
      rationale: 'PA 044 declares one multiple family per subsegment. Only it-services has one (EV/EBITDA, bands 8 / 12 / 16). The other subsegments are NOT APPLICABLE until a v3.0.0 table declares their family: leaving them unpopulated is a refusal to guess, not a claim that valuation is irrelevant, and on v1.0.0 the omission still reaches a neutral path.',
    },
    source: derived('EV_TO_TRAILING_EBITDA_X'),
  },
  {
    field: 'fcfYield',
    label: 'Free-cash-flow yield',
    type: 'number',
    optional: true,
    requirement: 'REQUIRED',
    status: 'DERIVED',
    meaning: 'Free cash flow over market capitalisation: (OPERATING_CASH_FLOW - CAPITAL_EXPENDITURE) divided by R-6 price times closing SHARES_OUTSTANDING.',
    engineUnit: 'PERCENT',
    currency: 'INR',
    scale: '1 = one percentage point; frozen bands <2 / 2–4 / 4–7 / ≥7 (unchanged by this mapping)',
    sourceUnit:
      'PERCENT; derived 100 × (OPERATING_CASH_FLOW − CAPITAL_EXPENDITURE) ÷ (R-6 price × closing SHARES_OUTSTANDING) — signed negative free cash flow preserved (V5)',
    calibration:
      'Capital-efficiency pillar. PA-PH-A-03 authorizes the common FCF_YIELD_MCAP_PCT derivation for this input, with closing share count only (no DILUTED_SHARES proxy) and signed negative free cash flow carried into the lowest frozen band. The frozen band family (<2 / 2–4 / 4–7 / ≥7) is a yield family and is NOT modified here; no calibration value changes and no band is added or re-anchored.',
    source: derived('FCF_YIELD_MCAP_PCT'),
    period:
      'CONSOLIDATED annual period: OPERATING_CASH_FLOW and CAPITAL_EXPENDITURE duration, closing SHARES_OUTSTANDING instant and an admissible R-6 price, all at the pinned period end',
    freshness: FRESH_PNL,
    dataQuality:
      'Dataset schema V5 or later, CONSOLIDATED: OPERATING_CASH_FLOW and CAPITAL_EXPENDITURE PRESENT as finite numbers, SHARES_OUTSTANDING PRESENT at the pinned period end > 0, and one ASSESSABLE EQUITY security with an admissible INR R-6 price on or before asOf. A missing input blocks; absence is never read as zero; a negative numerator is preserved and never floored.',
  },
  {
    field: 'recurringRevenuePct',
    label: 'Recurring revenue share',
    type: 'number',
    optional: true,
    requirement: 'REQUIRED',
    status: 'MAPPED',
    meaning: 'Recurring revenue over total revenue.',
    engineUnit: 'PERCENT',
    currency: 'INR',
    scale: '1 = one percentage point; frozen bands <30 / 30–50 / 50–75 / ≥75',
    sourceUnit: 'PERCENT; canonical TM_RECURRING_REVENUE_PCT range 0–100',
    calibration: 'Profitability pillar component. Percent thresholds match the canonical metric.',
    applicability: {
      kind: 'SUBSECTOR',
      // The ruling cuts the other way from evRevenue: these metrics are NOT APPLICABLE to the
      // it-services family (PA-W11-D3 B1) and remain required everywhere else, fail-closed.
      applicableSubsectors: [
        'software-saas',
        'digital-platforms',
        'internet-consumer-tech',
        'semiconductors',
        'electronics-hardware',
        'cybersecurity',
        'data-infrastructure',
        'tech-enabled-services',
      ],
      notApplicableSubsectors: ['it-services', 'it-services-export', 'software-services', 'technology-services'],
      engineOmissionSafety: 'SAFE_RENORM_OR_IGNORED',
      naOnlyWhenAbsent: true,
      rationale:
        'B1 (W10-62-PA-W11-D3-2026-12-21, 2026-12-21): recurring revenue is an it-services-family disclosure under the PA 044/046 family governance, and an it-services-family issuer with no disclosed TM_RECURRING_REVENUE_PCT is NOT APPLICABLE for this input (CR-5 disclosed-absence class — no value, zero or proxy is fabricated). Any disclosed value still resolves normally. Subsegments outside both lists fail closed to SELECTOR_UNRESOLVED until their family governs the metric, and v1.0.0 renorms the profitability pillar on absence, so the omission is safe.',
    },
    source: metric('TM_RECURRING_REVENUE_PCT'),
  },
  {
    field: 'nrr',
    label: 'Net revenue retention',
    type: 'number',
    optional: true,
    requirement: 'REQUIRED',
    status: 'MAPPED',
    meaning: 'Trailing net revenue retention for the cohort.',
    engineUnit: 'PERCENT',
    currency: null,
    scale: '1 = one percentage point; frozen bands <95 / 95–105 / 105–115 / ≥115',
    sourceUnit: 'PERCENT; canonical TM_NRR range 0–300',
    calibration: 'Growth pillar component. Percent thresholds match the canonical metric.',
    applicability: {
      kind: 'SUBSECTOR',
      // The ruling cuts the other way from evRevenue: these metrics are NOT APPLICABLE to the
      // it-services family (PA-W11-D3 B1) and remain required everywhere else, fail-closed.
      applicableSubsectors: [
        'software-saas',
        'digital-platforms',
        'internet-consumer-tech',
        'semiconductors',
        'electronics-hardware',
        'cybersecurity',
        'data-infrastructure',
        'tech-enabled-services',
      ],
      notApplicableSubsectors: ['it-services', 'it-services-export', 'software-services', 'technology-services'],
      engineOmissionSafety: 'SAFE_RENORM_OR_IGNORED',
      naOnlyWhenAbsent: true,
      rationale:
        'B1 (W10-62-PA-W11-D3-2026-12-21, 2026-12-21): net revenue retention is an it-services-family disclosure under the PA 044/046 family governance, and an it-services-family issuer with no disclosed TM_NRR is NOT APPLICABLE for this input (CR-5 disclosed-absence class — no value, zero or proxy is fabricated). Any disclosed value still resolves normally. Subsegments outside both lists fail closed to SELECTOR_UNRESOLVED until their family governs the metric, and v1.0.0 renorms the growth pillar on absence, so the omission is safe.',
    },
    source: metric('TM_NRR'),
  },
  {
    field: 'grossMargin',
    label: 'Gross margin',
    type: 'number',
    optional: true,
    requirement: 'REQUIRED',
    status: 'MAPPED',
    meaning: 'Disclosed software/technology gross margin including cost of services, hosting, support, and engineering delivery COGS (never derive from Schedule III nature-of-expense items).',
    engineUnit: 'PERCENT',
    currency: 'INR',
    scale: '1 = one percentage point; frozen bands <30 / 30–50 / 50–70 / ≥70',
    sourceUnit: 'PERCENT; canonical TM_GROSS_MARGIN_PCT range −100…100 (V5)',
    calibration:
      'Quality (weight 0.30) and profitability (weight 0.50). Mapped under dataset schema V5 to canonical TM_GROSS_MARGIN_PCT per PA 046; Schedule III does not report functional COGS, so an issuer that discloses neither grossProfit nor COST_OF_REVENUE/COST_OF_SERVICES is explicitly NOT_APPLICABLE (PA 046 Option A, operator ruling 2026-12-22) — never approximated from nature-of-expense items, never a zero — while a disclosed value resolves through the single-metric path with unit, provenance and range guards unchanged.',
    applicability: {
      kind: 'METRIC_ABSENT',
      metricId: 'TM_GROSS_MARGIN_PCT',
      engineOmissionSafety: 'SAFE_RENORM_OR_IGNORED',
      rationale:
        'PA 046 Option A (operator ruling 2026-12-22, W10-62): an Ind AS Schedule III by-nature filer that discloses neither grossProfit nor COST_OF_REVENUE/COST_OF_SERVICES cannot produce a governed gross-margin record, so the input is NOT_APPLICABLE by disclosed-absence (B1 precedent, metric-scoped). A disclosed TM_GROSS_MARGIN_PCT still resolves normally with the PERCENT unit, provenance and range guards intact; every other refusal (stale, post-dated, unit, period) keeps its own code. v1.0.0 renorms the quality/profitability pillars on omission (TE-008), so the omission is safe.',
    },
    source: metric('TM_GROSS_MARGIN_PCT'),
    dataQuality:
      'Canonical TM_GROSS_MARGIN_PCT record (dataset schema V5): validation=VALID, sourceClass at or above OPERATOR_ENTERED, unit PERCENT, disclosed gross margin only; absent record = NOT_APPLICABLE (PA 046 Option A)',
  },
  {
    field: 'rdIntensity',
    label: 'R&D intensity',
    type: 'number',
    optional: true,
    // Operator ruling 2026-12-31 (INFY rdIntensity evidence review; PA 049 Option A shape, cf.
    // usageGrowth below): the recognised-expense term is filed at CONSOLIDATED scope (AR 2025-26
    // Note 2.4.2, printed p.337: Rs 1,832 cr FY26), but no governed CONSOLIDATED nil exists for
    // RD_DEVELOPMENT_CAPITALISED — the 2.4.2 rollforward covers acquired intangibles only and the
    // cash-flow statement combines PPE and intangibles in one line. A standalone annexure nil may
    // fill a consolidated row only as a recorded cross-scope acceptance (L-035 `acceptedBy`), which
    // was declined rather than invented. The input is therefore evaluated and published when both
    // PA 047 terms are filed, but never blocks; REQUIRED reopens only with an authorized
    // consolidated nil source or a recorded cross-scope acceptance.
    requirement: 'OPTIONAL',
    status: 'DERIVED',
    meaning: 'R&D spend (recognised expense + capitalised development expenditure) as a share of revenue.',
    engineUnit: 'PERCENT',
    currency: 'INR',
    scale: '1 = one percentage point; frozen 3-band set <5 / 5–10 / ≥10',
    sourceUnit: 'INR (RD_EXPENSE_RECOGNISED + RD_DEVELOPMENT_CAPITALISED) ÷ INR REVENUE_FROM_OPERATIONS, converted to percent (V5)',
    calibration:
      'Growth pillar component (weight 0.25 of growth per TechnologyScoreEngine.ts). PA 047 authorizes 100 × (RD_EXPENSE_RECOGNISED + RD_DEVELOPMENT_CAPITALISED) ÷ REVENUE_FROM_OPERATIONS under dataset schema V5 using explicit filings or verified bound V3/V4/V5 NIL_BY_DISCLOSURE.',
    source: derived('RD_INTENSITY_PCT'),
    freshness: FRESH_PNL,
    dataQuality:
      'CONSOLIDATED annual V5 period: RD_EXPENSE_RECOGNISED (PRESENT >= 0 or bound NIL PNL/EXPENSES), RD_DEVELOPMENT_CAPITALISED (PRESENT >= 0 or bound NIL CF/CASH_FLOW), and REVENUE_FROM_OPERATIONS > 0 at one periodEnd',
  },
  {
    field: 'customerConcentration',
    label: 'Customer concentration',
    type: 'number',
    optional: true,
    requirement: 'REQUIRED',
    status: 'MAPPED',
    meaning: 'Share of consolidated revenue from top-ten customers combined (never substitute single-customer Ind AS 108.34 disclosure).',
    engineUnit: 'PERCENT',
    currency: null,
    scale: '1 = one percentage point; frozen bands <10 / 10–25 / 25–50 / ≥50 (descending score)',
    sourceUnit: 'PERCENT; canonical TM_TOP10_CUSTOMER_PCT range 0–100 (V4)',
    calibration:
      'Risk pillar component (`TM-010`). Mapped under dataset schema V4 to canonical TM_TOP10_CUSTOMER_PCT (top-ten customer revenue concentration per PA 048). Issuers disclosing only Ind AS 108.34 single-customer >=10% revenue without Top-10 concentration remain MISSING (`FIELD_METRIC_ABSENT`) per CR-4.',
    source: metric('TM_TOP10_CUSTOMER_PCT'),
    dataQuality:
      'Canonical TM_TOP10_CUSTOMER_PCT record (dataset schema V4): validation=VALID, sourceClass at or above OPERATOR_ENTERED, unit PERCENT, observedAt not after asOf; Ind AS 108.34 single-customer disclosure is never substituted',
  },
  {
    field: 'capexIntensity',
    label: 'Capex intensity',
    type: 'number',
    optional: true,
    requirement: 'REQUIRED',
    status: 'DERIVED',
    meaning: 'Capital expenditure as a share of revenue.',
    engineUnit: 'PERCENT',
    currency: 'INR',
    scale: '1 = one percentage point; frozen bands <5 / 5–15 / 15–30 / ≥30 (descending score)',
    sourceUnit: 'INR capex over INR revenue, converted to percent',
    calibration: 'Risk pillar component. Percentage bands match the declared derivation.',
    source: derived('CAPEX_TO_REVENUE_PCT'),
  },
  {
    field: 'usageGrowth',
    label: 'Usage growth',
    type: 'number',
    optional: true,
    // PA 049 Option A (W10-62-INPUT-PA-DECISION-ADDENDUM-PA049-USAGEGROWTH-2026-12-21, approved
    // 2026-12-21; contract flip executed 2026-12-22): "Usage growth is conditional only where
    // meaningful and disclosed. It must not block ordinary IT-services companies." The v1.0.0
    // growth pillar already renorms on absence (TM-012 unchanged), so the input is evaluated and
    // published but never blocks; `status` stays UNMAPPED because there is still no canonical
    // usage-growth metric — Option B reopens only with an authorized source plus PA-PH-A-21.
    requirement: 'OPTIONAL',
    status: 'UNMAPPED',
    meaning: 'Growth in usage/consumption volume.',
    engineUnit: 'PERCENT',
    currency: null,
    scale: '1 = one percentage point; frozen bands <5 / 5–15 / 15–30 / ≥30',
    sourceUnit: null,
    calibration: 'Growth pillar component. Usage volume is not a statement item.',
    source: none('no canonical usage-growth metric'),
  },
  flag('governance', 'Governance flag', 'Technology decision `governance` override'),
  flag('disruption', 'Disruption', 'Technology decision `disruption` override'),
  flag('churnCollapse', 'Churn collapse', 'Technology decision `churnCollapse` override'),
  flag('customerLoss', 'Customer loss', 'Technology decision `customerLoss` override'),
  flag('capexOverrun', 'Capex overrun', 'Technology decision `capexOverrun` override'),
  flag('marginCompression', 'Margin compression', 'Technology decision `marginCompression` override'),
];

/* =============================================================== TELECOM ==== */

const TELECOM_FIELDS: readonly FieldDeclaration[] = [
  {
    field: 'TL-001',
    label: 'ARPU',
    type: 'number',
    optional: true,
    requirement: 'REQUIRED',
    status: 'MAPPED',
    meaning: 'Average revenue per user.',
    engineUnit: 'INR',
    currency: 'INR',
    scale: '1 = ₹1; frozen bands <50 / 50–65 / 65–80 / ≥80',
    sourceUnit: 'INR; canonical TL_ARPU range 0+',
    calibration: 'Weight 0.6 of quality. The thresholds are monthly rupee ARPU magnitudes and match the canonical unit.',
    source: metric('TL_ARPU'),
  },
  {
    field: 'TL-002',
    label: 'Subscribers',
    type: 'number',
    optional: true,
    requirement: 'REQUIRED',
    /* EV-1 admission (owner approval 2026-12-24): the nine-observation issuer corpus is assembled
     * and admitted (9/9 FOUND, manifest gate ADMITTED), so TL-002 now has an authorised source —
     * status CONFLICT -> MAPPED on metric('TL_SUBSCRIBERS'). The certified v1/v2 contract keeps its
     * frozen bands byte-identical; the millions ladder that reads the admitted unit stays
     * version-keyed in laterVersions (v3.0.0). No engine or calibration file moved in this act. */
    status: 'MAPPED',
    meaning: 'Active subscriber base.',
    engineUnit: 'COUNT',
    currency: null,
    scale:
      '1 = one subscriber; the canonical count is unscaled. The certified v1/v2 frozen bands (1,000 / 3,000 / 6,000) keep their undeclared-multiple reading; v3.0.0 bands read MILLIONS of subscribers (laterVersions).',
    sourceUnit: 'COUNT; canonical TL_SUBSCRIBERS range 0+ with no declared multiple',
    calibration:
      'A-12 scale conflict closed by the EV-1 admission (owner 2026-12-24): the admitted issuer filings supply the canonical whole count (TL_SUBSCRIBERS, range 0+), so the mapping exists on the unscaled count. The certified v1/v2 frozen bands (1,000 / 3,000 / 6,000) stay byte-identical under their undeclared-multiple reading; the millions ladder that reads the admitted unit is version-keyed in laterVersions (v3.0.0).',
    source: metric('TL_SUBSCRIBERS'),
    /* The certified row above stays as the v1.0.0 contract describes it. The v3.0.0
     * unit and bands are recorded here, version-keyed, rather than by rewriting it. */
    laterVersions: [
      {
        engineVersion: '3.0.0',
        disposition: 'SCORED',
        bandFamily: 'TL-002',
        authority: 'User decision — defaults approved 2026-12-23',
        authorityDate: '2026-12-23',
        effect:
          'v3.0.0 bands TL-002 (subscribers in MILLIONS) on <100:40 / 100-<200:60 / 200-<350:75 / >=350:90. Input is the issuer-reported subscriber base as filed (active where the filing states active, else total subscriber base; scope as filed). valuation = 100% TL-008 in v3.0.0.',
        evidence: [
          'iips-platform/src/sector-engines/telecom/scoring/TelecomScoreEngineV3.ts',
          'iips-platform/src/sector-engines/telecom/telecommunications-calibration-3.0.0.json',
        ],
      },
    ],
  },
  {
    field: 'TL-003',
    label: 'Revenue growth',
    type: 'number',
    optional: true,
    requirement: 'REQUIRED',
    status: 'DERIVED',
    meaning: 'Year-on-year revenue growth.',
    engineUnit: 'PERCENT',
    currency: 'INR',
    scale: '1 = one percentage point; frozen bands <5 / 5–10 / 10–20 / ≥20',
    sourceUnit: 'INR as filed, converted by the declared derivation',
    calibration: 'Weight 0.45 of growth. Percentage bands match the derivation unit.',
    source: derived('REVENUE_GROWTH_YOY_PCT'),
  },
  {
    field: 'TL-004',
    label: 'EBITDA margin',
    type: 'number',
    optional: true,
    requirement: 'REQUIRED',
    status: 'DERIVED',
    meaning: 'EBITDA as a share of revenue.',
    engineUnit: 'PERCENT',
    currency: 'INR',
    scale: '1 = one percentage point; frozen bands <15 / 15–25 / 25–40 / ≥40',
    sourceUnit: 'INR numerator and denominator, converted to percent',
    calibration: 'Weight 0.5 of profitability. Percentage bands match the derivation unit.',
    source: derived('EBITDA_MARGIN_PCT'),
  },
  {
    field: 'TL-005',
    label: 'Debt / EBITDA',
    type: 'number',
    optional: true,
    requirement: 'REQUIRED',
    status: 'DERIVED',
    meaning: 'Leverage: debt over EBITDA (lower is better).',
    engineUnit: 'TIMES',
    currency: 'INR',
    scale: 'frozen bands <2 → 40, 2–5 → 60, 5–9 → 68.4, ≥9 → 90 — the score RISES with leverage',
    sourceUnit: 'INR debt over INR EBITDA (GROSS_DEBT_TO_EBITDA_X, authorised for this field by PA-B4-QUAL-01)',
    calibration:
      'The frozen bands reward higher leverage: 1× scores 40 and 9× scores 90, while the sector’s own `leverageAlert` is 9 and the decision engine treats debt/EBITDA as a risk input. Feeding a correct leverage ratio would invert the risk pillar. This was a semantic conflict in the calibration, not a source gap; PA-B4-QUAL-01 (2026-12-24) clears it at the registry layer — the derivation resolves, the frozen v1 bands stay byte-identical, and the corrected descending family is version-keyed below.',
    source: derived('GROSS_DEBT_TO_EBITDA_X'),
    /* PA-B4-QUAL-01 (Batch 4 qualification, released 2026-12-24): the PA-B4-CAL-051 derivation is
     * authorised for this field, so the row is DERIVED and resolves on GROSS_DEBT_TO_EBITDA_X. The
     * certified v1.0.0 row's inverted band family stays byte-identical — v1.0.0 still reads it; the
     * ratified descending v2.0.0 calibration is recorded below, version-keyed. */
    laterVersions: [
      {
        engineVersion: '2.0.0',
        disposition: 'SCORED',
        bandFamily: 'TL-005',
        authority: 'PA-B4-CAL-051 (PA-B4-QUAL-01)',
        authorityDate: '2026-12-04',
        effect:
          'v2.0.0 scores TL-005 on the ratified descending family (<2.0 → 90, 2.0–3.5 → 75, 3.5–5.5 → 55, ≥5.5 → 30) with `leverageAlert` at 5.5x and `>=` comparisons, fail-closed on a negative debt/EBITDA (`invalid-negative-debt-ebitda`) and on a missing value. The certified row’s inverted v1.0.0 read is unchanged.',
        evidence: [
          'iips-platform/src/sector-engines/telecom/telecommunications-calibration-2.0.0.json',
          'iips-platform/src/sector-engines/telecom/decision/TelecomDecisionV2.ts',
          'docs/integration/W10-PA051-TELECOM-TL005-DECISION-BRIEF-2026-12-04.md',
        ],
      },
    ],
  },
  {
    field: 'TL-006',
    label: 'Free-cash-flow yield',
    type: 'number',
    optional: true,
    requirement: 'REQUIRED',
    status: 'DERIVED',
    meaning: 'Free cash flow relative to value.',
    engineUnit: 'PERCENT',
    currency: 'INR',
    scale: '1 = one percentage point; v3.0.0 bands <0 → 40 / 0–3 → 60 / 3–6 → 75 / ≥6 → 90 (scores set 2026-12-23, defaults approved by user)',
    sourceUnit: 'PERCENT; 100 × (OPERATING_CASH_FLOW − CAPITAL_EXPENDITURE − LEASE_PRINCIPAL_PAID) ÷ (R-6 price × SHARES_OUTSTANDING)',
    calibration: 'Weight 0.5 of profitability and the whole capital-efficiency pillar. v3.0.0 scores TL-006 on its own <0 / 0–3 / 3–6 / ≥6 family; signed-negative FCF yield falls in the lowest band. The derivation already existed in DERIVATIONS (policyGate NONE); this row now points at it.',
    source: derived('TELECOM_FCF_YIELD_MCAP_PCT'),
  },
  {
    field: 'TL-007',
    label: 'Network quality',
    type: 'number',
    optional: true,
    /* Batch-6 cut-over (2026-12-24), matching the `laterVersions[0]` ruling already on this row:
     * PA-PH-A-17 Option A removes the field from the scored path (`v3.0.0` DECOMMISSIONED;
     * `quality = 100% TL-001`). `DECLARED_UNUSED` is the active removal disposition: the row leaves the
     * REQUIRED register, so it can no longer block qualification or appear among the blocked inputs,
     * while `status: 'UNMAPPED'` keeps recording that no canonical source ever existed. `inputs.ts`
     * strips the field before dispatch; the certified `v1.0.0` engine and calibration are untouched and
     * keep their frozen TL-007 read for historical reproducibility. */
    requirement: 'DECLARED_UNUSED',
    status: 'UNMAPPED',
    meaning: 'Network-quality index.',
    engineUnit: 'INDEX',
    currency: null,
    scale: 'frozen bands <15 / 15–25 / 25–35 / ≥35 (ascending)',
    sourceUnit: null,
    calibration: 'Weight 0.4 of quality. The index definition and scale are not declared anywhere in the dataset contract.',
    source: none('no canonical network-quality metric; the index scale is not declared'),
    /* The certified row above stays as the v1.0.0 contract describes it. The v3.0.0
     * removal is recorded here, version-keyed, rather than by rewriting it. */
    laterVersions: [
      {
        engineVersion: '3.0.0',
        disposition: 'DECOMMISSIONED',
        bandFamily: 'TL-007',
        authority: 'User decision — defaults approved 2026-12-23',
        authorityDate: '2026-12-23',
        effect:
          'Removed from the v3.0.0 scored path and from telecommunications-calibration-3.0.0.json bandScores (8 -> 7 families). quality = 100% TL-001 in v3.0.0. No code path bands TL-007; supplying a value cannot move any pillar or the composite.',
        evidence: [
          'iips-platform/src/sector-engines/telecom/scoring/TelecomScoreEngineV3.ts',
          'iips-platform/src/sector-engines/telecom/telecommunications-calibration-3.0.0.json',
        ],
      },
    ],
  },
  {
    field: 'TL-008',
    label: 'Capex intensity',
    type: 'number',
    optional: true,
    requirement: 'REQUIRED',
    status: 'DERIVED',
    meaning: 'Capital expenditure as a share of revenue.',
    engineUnit: 'PERCENT',
    currency: 'INR',
    scale: '1 = one percentage point; frozen bands <2 / 2–4 / 4–10 / ≥10 (descending score)',
    sourceUnit: 'INR capex over INR revenue, converted to percent',
    calibration: 'Weight 0.4 of risk and 0.5 of valuation. Percentage bands match the declared derivation.',
    source: derived('CAPEX_TO_REVENUE_PCT'),
  },
  flag('governance', 'Governance flag', 'Telecom decision `governance` override'),
  flag('regulatoryShock', 'Regulatory shock', 'Telecom decision `regulatoryShock` override'),
  flag('networkOutage', 'Network outage', 'Telecom decision `networkOutage` override'),
];

/* ============================================================= UTILITIES ==== */

const UTILITIES_FIELDS: readonly FieldDeclaration[] = [
  {
    field: 'segment',
    label: 'Utilities segment',
    type: 'string',
    optional: false,
    requirement: 'REQUIRED',
    status: 'MAPPED',
    meaning: 'Segment selecting frozen weights (regulated-electric | gas-distribution | water-utilities | ipp-merchant | multi-utility).',
    engineUnit: 'ENUM',
    currency: null,
    scale: 'exact enum literal; selects composite weights',
    sourceUnit: 'free-text issuer.subSegment',
    calibration: 'Selects the composite weights; an unrecognised value would throw. Exact membership is enforced.',
    source: subsector(['regulated-electric', 'gas-distribution', 'water-utilities', 'ipp-merchant', 'multi-utility']),
    period: 'Issuer classification at the evaluation date',
    freshness: 'Classification change is a dataset version change',
    dataQuality: 'Governed issuer classification matched exactly',
  },
  unused({
    field: 'regulatoryPosture',
    label: 'Regulatory posture',
    type: 'string',
    optional: false,
    status: 'UNMAPPED',
    meaning: 'Regulatory posture (constructive | neutral | adversarial).',
    engineUnit: 'ENUM',
    currency: null,
    scale: 'enum literal',
    sourceUnit: null,
    calibration: 'Declared but not read by the scoring or decision path.',
    source: none('declared but unread; no governed posture field'),
  }),
  {
    field: 'rateBaseGrowth',
    label: 'Rate-base growth',
    type: 'number',
    optional: false,
    requirement: 'REQUIRED',
    status: 'DERIVED',
    meaning: 'Consecutive-year growth in the regulated asset base; regulated utility businesses only.',
    engineUnit: 'PERCENT',
    currency: 'INR',
    scale: '1 = one percentage point; frozen bands <2 / 2–5 / 5–8 / >8',
    sourceUnit: 'INR_CRORE at t and t−1, converted to YoY percent growth via RAB_GROWTH_YOY_PCT',
    calibration:
      'Weight 0.8 of growth and recorded in the frozen snapshot. Derived from two consecutive annual consolidated UM_RAB observations via RAB_GROWTH_YOY_PCT (`100 × (UM_RAB_t − UM_RAB_t−1) ÷ UM_RAB_t−1`) for regulated utility subsectors only (PA 024). Unregulated / IPP merchant segments resolve to NOT_APPLICABLE, and W11 refuses v1.0.0 execution because UtilitiesScoreEngine.ts:L33,60-68 throws if omitted.',
    applicability: {
      kind: 'SUBSECTOR',
      applicableSubsectors: ['regulated-electric', 'gas-distribution', 'water-utilities', 'multi-utility', 'regulated-transmission', 'regulated-distribution'],
      notApplicableSubsectors: ['ipp-merchant', 'merchant', 'unregulated', 'merchant-generation', 'ipp'],
      engineOmissionSafety: 'UNSAFE_THROWS_OR_NEUTRAL_DEFAULT',
      rationale:
        'Rate-base growth applies to regulated utility businesses only (PA 024); unregulated / merchant generation (ipp-merchant) resolves to NOT_APPLICABLE without fabricated values, and UtilitiesScoreEngine.ts:L33,60-68 throws when rateBaseGrowth is omitted on v1.0.0.',
    },
    source: derived('RAB_GROWTH_YOY_PCT'),
    freshness: FRESH_BS,
    dataQuality:
      'Two PRESENT, finite, validation=VALID consolidated UM_RAB records at t and t−1 with sourceClass at or above UM_RAB minimum, unit INR_CRORE, observedAt not after asOf, t within 250-day balance-sheet window, and UM_RAB_t−1 > 0 (NIL_BY_DISCLOSURE and IMPUTED refused); non-regulated governed subSegment resolves to NOT_APPLICABLE',
  },
  unused({
    field: 'allowedRoe',
    label: 'Allowed ROE',
    type: 'number',
    optional: false,
    status: 'MAPPED',
    meaning: 'Regulator-allowed return on equity.',
    engineUnit: 'PERCENT',
    currency: null,
    scale: '1 = one percentage point',
    sourceUnit: 'PERCENT; canonical UM_ALLOWED_ROE range 0–40',
    calibration:
      'Mapped and auditable, but the frozen scoring path does not read it (quality, growth, risk, profitability, capital efficiency and valuation use other inputs).',
    source: metric('UM_ALLOWED_ROE'),
  }),
  {
    field: 'ffoDebt',
    label: 'FFO / debt',
    type: 'number',
    optional: false,
    requirement: 'REQUIRED',
    status: 'DERIVED',
    meaning: 'Funds from operations over gross debt, where FFO is operating cash flow before working capital less tax and interest paid.',
    engineUnit: 'PERCENT',
    currency: 'INR',
    scale: '1 = one percentage point; frozen bands <10 / 10–15 / 15–20 / >20',
    sourceUnit: 'PERCENT; derived 100 × (OCF_BEFORE_WORKING_CAPITAL − INCOME_TAX_PAID − INTEREST_PAID) ÷ W07 GROSS_DEBT (V6)',
    calibration:
      'Weight 0.3 of quality, 0.4 of profitability and the whole capital-efficiency pillar. PA-PH-A-09 authorizes FFO_TO_GROSS_DEBT_PCT using the Ind AS 7 operating cash flow before working-capital changes, less tax paid and interest paid, over the W07 gross-debt aggregate at one balance-sheet instant. Operating cash flow is never equated with FFO, and GROSS_DEBT ≤ 0 refuses instead of scoring a debt-free issuer as maximally efficient.',
    source: derived('FFO_TO_GROSS_DEBT_PCT'),
    period: 'OCF_BEFORE_WORKING_CAPITAL / INCOME_TAX_PAID / INTEREST_PAID duration and the closing W07 GROSS_DEBT instant at the same pinned annual period end (W07 one-instant rule)',
    freshness: FRESH_PNL,
    dataQuality:
      'Dataset schema V6, CONSOLIDATED: the three cash-flow lines PRESENT as finite numbers for the pinned annual period, W07 grossDebt PRESENT at the same instant with GROSS_DEBT > 0. A missing debt component refuses; absence is never zero and net debt is never substituted.',
  },
  {
    field: 'omEfficiency',
    label: 'O&M efficiency',
    type: 'number',
    optional: false,
    requirement: 'REQUIRED',
    status: 'MAPPED',
    meaning: 'Non-fuel operation and maintenance cost as a share of revenue: (employee + repairs & maintenance + administration & general, excluding fuel and impairment) divided by revenue.',
    engineUnit: 'PERCENT',
    currency: 'INR',
    scale: '1 = one percentage point; frozen bands <15 / 15–25 / 25–35 / >35 (descending score) — unchanged by this mapping',
    sourceUnit: 'PERCENT; canonical UM_OM_EFFICIENCY_PCT record (dataset schema V6, OPERATOR_ENTERED)',
    calibration:
      'Weight 0.4 of quality. PA-PH-A-10 authorizes UM_OM_EFFICIENCY_PCT as a dedicated operator-entered disclosure on the CERC/SERC non-fuel O&M basis: (Employee + Repairs & Maintenance + Administration & General, excluding fuel and impairment) ÷ Revenue × 100. The denominator and the composition are therefore declared by the PA rather than inferred, and Schedule III provisions inside OTHER_EXPENSES are never substituted. The frozen band calibration (<15 / 15–25 / 25–35 / >35, descending score) is NOT modified: no band is added, moved or re-anchored.',
    source: metric('UM_OM_EFFICIENCY_PCT'),
    freshness: FRESH_PNL,
    dataQuality:
      'Canonical UM_OM_EFFICIENCY_PCT record (dataset schema V6): validation=VALID, sourceClass at or above OPERATOR_ENTERED, unit PERCENT, observedAt not after asOf, measured on the approved non-fuel O&M definition. An absent record is MISSING and never zero; these costs are never reconstructed from OTHER_EXPENSES.',
  },
  unused({
    field: 'demandGrowth',
    label: 'Demand growth',
    type: 'number',
    optional: false,
    status: 'UNMAPPED',
    meaning: 'Growth in unit demand.',
    engineUnit: 'PERCENT',
    currency: null,
    scale: '1 = one percentage point',
    sourceUnit: null,
    calibration: 'Declared but unread by the scoring or decision path.',
    source: none('declared but unread; no canonical demand metric'),
  }),
  {
    field: 'saidi',
    label: 'SAIDI',
    type: 'number',
    optional: false,
    requirement: 'REQUIRED',
    status: 'MAPPED',
    meaning: 'System Average Interruption Duration Index in annual customer interruption minutes (electricity DISCOMs only; non-distribution utilities resolve NOT_APPLICABLE).',
    engineUnit: 'MINUTES',
    currency: null,
    scale: '1 = one minute; frozen bands <100 / 100–200 / 200–300 / >300 (descending score)',
    sourceUnit: 'MINUTES; canonical UM_SAIDI range 0–527,040 (V5)',
    calibration:
      'Weight 0.3 of quality. Mapped under dataset schema V5 to UM_SAIDI (annual customer interruption minutes, SERC/DISCOM regulatory disclosures) per PA 027. Applies strictly to electricity distribution subsegments (`discom` / `electric-distribution` / `electricity-distribution`; undifferentiated `regulated-electric` stays SELECTOR_UNRESOLVED so gencos/transcos are never misclassified); explicit non-DISCOM utilities resolve NOT_APPLICABLE, and W11 refuses v1.0.0 execution because UtilitiesScoreEngine.ts:L36,60-68 throws when saidi is omitted.',
    applicability: Object.freeze({
      kind: 'SUBSECTOR',
      applicableSubsectors: Object.freeze(['discom', 'electric-distribution', 'electricity-distribution']),
      notApplicableSubsectors: Object.freeze([
        'gas-distribution',
        'water-utilities',
        'ipp-merchant',
        'multi-utility',
        'generation',
        'power-generation',
        'transmission',
        'power-transmission',
      ]),
      engineOmissionSafety: 'UNSAFE_THROWS_OR_NEUTRAL_DEFAULT',
      rationale: 'PA 027: distribution SAIDI applies strictly to electricity distribution utilities (DISCOMs); UtilitiesScoreEngine v1.0.0 throws when omitted.',
    }),
    source: metric('UM_SAIDI'),
    freshness: FRESH_BS,
    missing:
      'An absent UM_SAIDI observation for a DISCOM is MISSING, never zero; non-distribution utilities resolve to NOT_APPLICABLE and undifferentiated regulated-electric issuers fail closed with FIELD_SELECTOR_UNRESOLVED.',
    dataQuality:
      'Canonical UM_SAIDI record (dataset schema V5): validation=VALID, sourceClass at or above OPERATOR_ENTERED, unit MINUTES (0–527,040), observedAt not after asOf; SERC/DISCOM reliability filings only',
  },
  unused({
    field: 'transitionCapexIntensity',
    label: 'Transition capex intensity',
    type: 'number',
    optional: false,
    status: 'UNMAPPED',
    meaning: 'Energy-transition capital expenditure as a share of revenue or capex.',
    engineUnit: 'PERCENT',
    currency: 'INR',
    scale: '1 = one percentage point',
    sourceUnit: null,
    calibration:
      'Declared but unread. It would also require a transition-tagged capex split the dataset does not carry; capex/revenue would answer a different question.',
    source: none('declared but unread; no transition-capex split'),
  }),
  {
    field: 'ebitdaMargin',
    label: 'EBITDA margin',
    type: 'number',
    optional: false,
    requirement: 'REQUIRED',
    status: 'DERIVED',
    meaning: 'EBITDA as a share of revenue.',
    engineUnit: 'PERCENT',
    currency: 'INR',
    scale: '1 = one percentage point; frozen bands <20 / 20–30 / 30–45 / >45',
    sourceUnit: 'INR numerator and denominator, converted to percent',
    calibration: 'Weight 0.6 of profitability and 0.2 of growth. Percentage bands match the derivation unit.',
    source: derived('EBITDA_MARGIN_PCT'),
  },
  unused({
    field: 'revenueGrowth',
    label: 'Revenue growth',
    type: 'number',
    optional: false,
    status: 'DERIVED',
    meaning: 'Year-on-year revenue growth.',
    engineUnit: 'PERCENT',
    currency: 'INR',
    scale: '1 = one percentage point',
    sourceUnit: 'INR as filed, converted by the declared derivation',
    calibration: 'Declared but not read by the frozen scoring or decision path (growth uses rate-base growth and EBITDA margin).',
    source: derived('REVENUE_GROWTH_YOY_PCT'),
  }),
  {
    field: 'debtEbitda',
    label: 'Debt / EBITDA',
    type: 'number',
    optional: false,
    requirement: 'REQUIRED',
    status: 'DERIVED',
    meaning: 'Gross debt relative to EBITDA.',
    engineUnit: 'TIMES',
    currency: 'INR',
    scale: '1 = one turn; frozen bands <3 / 3–4.5 / 4.5–6 / >6 (descending score)',
    sourceUnit: 'INR debt over INR EBITDA',
    calibration:
      'Is the whole risk pillar and drives the decision leverage override; the sector leverage alert is 6.0. Uses W07 gross debt, never net debt.',
    source: derived('GROSS_DEBT_TO_EBITDA_X'),
    period: 'Debt instant and EBITDA duration at the same period end (W07 one-instant rule)',
  },
  {
    field: 'peRatio',
    label: 'Price / earnings',
    type: 'number',
    optional: false,
    requirement: 'REQUIRED',
    status: 'DERIVED',
    meaning: 'Price-to-earnings multiple.',
    engineUnit: 'TIMES',
    currency: 'INR',
    scale:
      '1 = one turn; v3.0.0 `UM-PE-RATIO` bands <12 / 12–18 / 18–25 / >25, descending score 90 / 75 / 55 / 30 (cheaper scores higher)',
    sourceUnit: 'INR market capitalisation over INR net profit attributable to owners, converted to a multiple',
    calibration:
      'The whole valuation pillar (weight 0.05 on regulated-electric; segment weights unchanged). G-3.Utilities (PHASEA-IMPL-G3-UTILITIES-PERATIO-V3, 2026-12-08) replaces the `UM-003-leverage` cross-wiring, which scored a P/E of 25 the same 30 as 6× leverage and therefore scored every normal utility at the floor. The four boundaries are PA-PH-A-05 §11.1(5); the four scores are the SEPARATE decision PA-W11-SCORE-04 and were expressly withheld by PA-PH-A-05. Earnings ≤ 0 are refused upstream by PE_RATIO_X (FIELD_ZERO_DENOMINATOR / FIELD_NEGATIVE_BASE), never inverted into a cheap multiple; closing SHARES_OUTSTANDING only, never DILUTED_SHARES.',
    source: derived('PE_RATIO_X'),
    period: 'Latest annual period (periodType=ANNUAL) at the pinned period end; net profit attributable to owners of the same period, and closing SHARES_OUTSTANDING with an admissible R-6 price at that period end',
    freshness:
      'freshness-policy/1.0.0: P&L value no older than 200 days after period end, closing SHARES_OUTSTANDING within 250 days (BALANCE_SHEET), and R-6 market price within 7 days of asOf',
    dataQuality:
      'CONSOLIDATED annual period: NET_PROFIT_ATTRIBUTABLE_TO_OWNERS > 0 as-filed or restated, closing SHARES_OUTSTANDING > 0 (COUNT, never DILUTED_SHARES), one ASSESSABLE EQUITY security with a fresh adjusted R-6 price, and no unadjusted corporate action between the share count and the price',
  },
  unused({
    field: 'roe',
    label: 'Return on equity',
    type: 'number',
    optional: false,
    status: 'DERIVED',
    meaning: 'Net profit over total equity.',
    engineUnit: 'PERCENT',
    currency: 'INR',
    scale: '1 = one percentage point',
    sourceUnit: 'INR net profit over INR total equity',
    calibration: 'Declared but not read by the frozen scoring or decision path. The same policy gate as the Banking ROA/ROE derivation applies.',
    source: derived('NET_PROFIT_TO_EQUITY_PCT'),
    freshness: FRESH_BS,
  }),
  flag('governance', 'Governance flag', 'Utilities decision `governance` override'),
  flag('adverseRateCase', 'Adverse rate case', 'Utilities decision `adverseRateCase` override'),
  flag('regulatoryLag', 'Regulatory lag', 'Utilities decision `regulatoryLag` override'),
  flag('capexOverrun', 'Capex overrun', 'Utilities decision `capexOverrun` override'),
  flag('strandedAsset', 'Stranded asset', 'Utilities decision `strandedAsset` override'),
];

/* =============================================================== profiles === */

/**
 * The 13 certified sector engines, in registry order. `declaredIn` names the frozen interface the field
 * list was transcribed from; the consumption evidence lives in the same engine's `scoring/`, `decision/`
 * and calibration files, which W10 reads but never modifies.
 */
function certified(engineId: string): (typeof CERTIFIED_ENGINES)[number] {
  const entry = CERTIFIED_ENGINES.find((candidate) => candidate.engineId === engineId);
  if (entry === undefined) throw new Error(`W10 mapping: ${engineId} is not in the certified engine registry`);
  return entry;
}

function profile(
  engineId: string,
  sectorFamily: EngineQualificationProfile['sectorFamily'],
  declaredIn: string,
  hasIndexSignature: boolean,
  fields: readonly FieldDeclaration[],
): EngineQualificationProfile {
  const entry = certified(engineId);
  return Object.freeze({
    engineId,
    ies: entry.ies,
    sectorFamily,
    certifiedSectorFamily: entry.sectorFamily,
    engineVersion: entry.engineVersion,
    calibrationVersion: entry.calibrationProfile,
    declaredIn,
    hasIndexSignature,
    fields: Object.freeze(fields.map((declaration) => materialize(engineId, entry.engineVersion, declaration))),
  });
}

export const TRACKED_ENGINE_PROFILES: readonly EngineQualificationProfile[] = Object.freeze([
  profile('sector.banking', 'Banking', 'iips-platform/src/sector-engines/banking/metrics/BankingMetrics.ts', false, BANKING_FIELDS),
  profile('sector.insurance', 'Insurance', 'iips-platform/src/sector-engines/insurance/metrics/InsuranceMetrics.ts', false, INSURANCE_FIELDS),
  profile('sector.capital-markets', 'Capital Markets', 'iips-platform/src/sector-engines/capital-markets/metrics/CapitalMarketsMetrics.ts', false, CAPITAL_MARKETS_FIELDS),
  profile('sector.healthcare', 'Healthcare', 'iips-platform/src/sector-engines/healthcare/metrics/HealthcareMetrics.ts', false, HEALTHCARE_FIELDS),
  profile('sector.hospitality', 'Hospitality', 'iips-platform/src/sector-engines/hospitality/metrics/HospitalityMetrics.ts', false, HOSPITALITY_FIELDS),
  profile('sector.energy', 'Energy', 'iips-platform/src/sector-engines/energy/metrics/EnergyMetrics.ts', false, ENERGY_FIELDS),
  profile('sector.utilities', 'Utilities', 'iips-platform/src/sector-engines/utilities/metrics/UtilitiesMetrics.ts', false, UTILITIES_FIELDS),
  profile('sector.consumer', 'Consumer', 'iips-platform/src/sector-engines/consumer/metrics/ConsumerMetrics.ts', false, CONSUMER_FIELDS),
  profile('sector.industrials', 'Industrials', 'iips-platform/src/sector-engines/industrials/metrics/IndustrialsMetrics.ts', false, INDUSTRIALS_FIELDS),
  profile('sector.technology', 'Technology', 'iips-platform/src/sector-engines/technology/metrics/TechnologyMetrics.ts', false, TECHNOLOGY_FIELDS),
  profile('sector.telecom', 'Telecom', 'iips-platform/src/sector-engines/telecom/metrics/TelecomMetrics.ts', true, TELECOM_FIELDS),
  profile('sector.auto', 'Auto', 'iips-platform/src/sector-engines/auto/metrics/AutoMetrics.ts', true, AUTO_FIELDS),
  profile('sector.materials', 'Materials', 'iips-platform/src/sector-engines/materials/metrics/MaterialsMetrics.ts', true, MATERIALS_FIELDS),
]);

export function getEngineProfile(engineId: string): EngineQualificationProfile | undefined {
  return TRACKED_ENGINE_PROFILES.find((profile) => profile.engineId === engineId);
}

/**
 * Profile builder for the additive `v2.0.0` qualification registry (Wave 4, order 9).
 * Mirrors `profile()` but reads the `CERTIFIED_ENGINES_V2` entry, so `engineVersion` is
 * `2.0.0` and `calibrationVersion` carries the v2 calibration profile name — the same
 * convention `profile()` uses for the certified generation. The v1.0.0 tracked profiles
 * above are untouched; this is a separate, opt-in profile set (`TRACKED_ENGINE_PROFILES_V2`)
 * that a caller passes via `QualificationRequest.profiles`.
 */
function profileV2(
  engineId: string,
  sectorFamily: EngineQualificationProfile['sectorFamily'],
  declaredIn: string,
  hasIndexSignature: boolean,
  fields: readonly FieldDeclaration[],
): EngineQualificationProfile {
  const entry = CERTIFIED_ENGINES_V2.find((candidate) => candidate.engineId === engineId);
  if (entry === undefined) throw new Error(`W10 mapping (v2): ${engineId} is not in the Batch 4 v2 registry`);
  return Object.freeze({
    engineId,
    ies: entry.ies,
    sectorFamily,
    certifiedSectorFamily: entry.sectorFamily,
    engineVersion: entry.engineVersion,
    calibrationVersion: entry.calibrationProfile,
    declaredIn,
    hasIndexSignature,
    fields: Object.freeze(fields.map((declaration) => materialize(engineId, entry.engineVersion, declaration))),
  });
}

/**
 * The `v2.0.0` W10 qualification profiles (Wave 4, order 9: Industrials; Materials Phase 1c, D2; Auto, PA-W11-SCORE-09 D3).
 *
 * Industrials is the first Batch-4 sector to carry a v2 profile: `IndustrialsEngineV2`
 * already exists and scores under `apiVersion: '2.0'`, but until now every W10 profile
 * described the certified `v1.0.0` contract only. This profile describes the contract
 * the v2 scorer actually reads. It is a readiness statement only — passing it does not
 * clear `PA-B4-QUAL-01` (recorded NOT PASSED) and `liveQualificationAllowed` stays
 * `false` in the engine registry (an engine-level PA-W11-VER-01 posture; an issuer-level
 * PA qualification act — e.g. KEC `QUALIFIED_WITH_WAIVER`, tracker §16.563 — makes that
 * issuer's qualification live-effective without changing the registry flag).
 *
 * The Materials profile cannot return QUALIFIED while `MM-007` is `CONFLICT` under `v2.0.0`, so
 * nothing executes from it. Before it ever can, the W11 executor — which dispatches
 * `apiVersion: '1.0'` — must dispatch `2.0.0`, or kt volumes would be read on the `v1.0.0` scale.
 * The Auto profile is in the same position: `AU-007` is `UNMAPPED` and required under `v2.0.0`.
 */
export const TRACKED_ENGINE_PROFILES_V2: readonly EngineQualificationProfile[] = Object.freeze([
  profileV2('sector.industrials', 'Industrials', 'iips-platform/src/sector-engines/industrials/metrics/IndustrialsMetrics.ts', false, INDUSTRIALS_FIELDS_V2),
  profileV2('sector.materials', 'Materials', 'iips-platform/src/sector-engines/materials/metrics/MaterialsMetrics.ts', true, MATERIALS_FIELDS_V2),
  profileV2('sector.auto', 'Auto', 'iips-platform/src/sector-engines/auto/metrics/AutoMetrics.ts', true, AUTO_FIELDS_V2),
]);

export function getEngineProfileV2(engineId: string): EngineQualificationProfile | undefined {
  return TRACKED_ENGINE_PROFILES_V2.find((profile) => profile.engineId === engineId);
}

/* ========================================================= v3.0.0 profiles === */

/**
 * What a `v3.0.0` scorer reads, stated as changes to the v1/v2 rows above.
 *
 * `drop` lists rows the scorer no longer reads. `change` overrides a row. `add` appends a row the scorer
 * needs and v1 never declared. Every other row carries over, because the source of the number is the same.
 */
interface FieldChangesV3 {
  readonly drop?: readonly string[];
  readonly change?: Readonly<Record<string, Partial<FieldDeclaration>>>;
  readonly add?: readonly FieldDeclaration[];
}

/**
 * On v1.0.0 leaving a NOT_APPLICABLE input out can trigger a neutral default, so those rows are marked
 * unsafe. The v3.0.0 scorers take the omission as an explicit declaration, so the row is safe here.
 */
function safeToOmitV3(rule: FieldApplicability): FieldApplicability {
  if (rule.kind === 'ALWAYS') return rule;
  return Object.freeze({
    ...rule,
    engineOmissionSafety: 'SAFE_RENORM_OR_IGNORED' as const,
    rationale: `${rule.rationale} On v3.0.0 the field is declared NOT_APPLICABLE to the scorer, which accepts it.`,
  });
}

function fieldsV3(base: readonly FieldDeclaration[], changes: FieldChangesV3): readonly FieldDeclaration[] {
  const { drop = [], change = {}, add = [] } = changes;
  const known = new Set(base.map((row) => row.field));
  for (const field of [...drop, ...Object.keys(change)]) {
    if (!known.has(field)) throw new Error(`W10 mapping (v3): '${field}' is not a row of the profile it changes`);
  }
  const rows = base
    .filter((row) => !drop.includes(row.field))
    .map((row): FieldDeclaration => ({ ...row, ...change[row.field] }));
  return [...rows, ...add].map(({ laterVersions: _described, ...row }) => ({
    ...row,
    ...(row.applicability === undefined ? {} : { applicability: safeToOmitV3(row.applicability) }),
  }));
}

function naFor(
  notApplicableSubsectors: readonly string[],
  applicableSubsectors: readonly string[],
  rationale: string,
  naOnlyWhenAbsent = false,
): FieldApplicability {
  return Object.freeze({
    kind: 'SUBSECTOR' as const,
    applicableSubsectors,
    notApplicableSubsectors,
    engineOmissionSafety: 'SAFE_RENORM_OR_IGNORED' as const,
    ...(naOnlyWhenAbsent ? { naOnlyWhenAbsent } : {}),
    rationale,
  });
}

function selectorRow(field: string, label: string, vocabulary: readonly string[], calibration: string): FieldDeclaration {
  return {
    field,
    label,
    type: 'string',
    optional: false,
    requirement: 'REQUIRED',
    status: 'MAPPED',
    meaning: `${label} (${vocabulary.join(' | ')}).`,
    engineUnit: 'ENUM',
    currency: null,
    scale: 'exact enum literal',
    sourceUnit: 'free-text issuer.subSegment',
    calibration,
    source: subsector(vocabulary),
  };
}

const LIFE_INSURERS = ['life', 'life-insurance', 'life-insurer'];
const NON_LIFE_INSURERS = [
  'general', 'general-insurance', 'property-casualty', 'p-c', 'pc', 'health', 'health-insurance',
  'reinsurance', 'reinsurer', 'multi-line', 'composite-non-life',
];
const ASSET_MANAGERS = ['asset-management', 'amc', 'asset-manager', 'mutual-fund'];
const NOT_ASSET_MANAGERS = [
  'brokerage', 'broking', 'investment-banking', 'infrastructure', 'exchange', 'depository',
  'distribution-wealth', 'wealth-management', 'wealth',
];
const HOSPITALS = ['hospitals', 'hospital', 'hospital-networks', 'acute-care', 'healthcare-providers', 'clinics', 'single-specialty-hospitals'];
const NOT_HOSPITALS = ['pharma', 'pharmaceuticals', 'branded-pharma', 'pharma-branded', 'api', 'api-cdmo', 'cdmo', 'crams', 'diagnostics', 'diagnostic-labs'];

// A single versioned envelope preserves the twelve cell masks and provenance through
// the existing scalar-only execution-plan boundary. V1 declarations stay untouched.
const BANKING_FIELDS_V3: readonly FieldDeclaration[] = [{
  field: 'bankingV3Evidence', label: 'Banking V3 standalone quarter evidence', type: 'string',
  optional: false, requirement: 'REQUIRED', status: 'MAPPED',
  meaning: 'Issuer, quarter, twelve cells, mask reasons, NIM basis, captures and valuation provenance.',
  engineUnit: 'JSON', currency: null, scale: 'unscaled owner-declared evidence', sourceUnit: 'JSON',
  calibration: 'OWNER_LOCKED_V3: owner-locked, previously unverified engineering calibration; no independent validation or formal certification.',
  source: {kind:'BANKING_V3_EVIDENCE'}, evidenceSource: 'DatasetContent.bankingV3Evidence, bound to issuer, standalone quarter and filing',
  transformation: 'Validate and serialize the selected owner-declared evidence; no inferred values.',
  period: 'Selected quarter at its standalone period end', scope: 'STANDALONE only',
  basis: 'Issuer-reported standalone, caller-declared and not independently verified',
  confidence: 'Caller declaration only; not independently validated.',
  missing: 'Missing, ambiguous or invalid evidence blocks execution.',
  zero: 'Values are interpreted by the owner-locked scorer; missing is never zero.',
  invalid: 'Refuse malformed or mismatched records and do not fall back to V1.',
}];

const FIELDS_V3 = {
  'sector.banking': BANKING_FIELDS_V3,
  'sector.insurance': fieldsV3(INSURANCE_FIELDS, {
    change: {
      'IM-001': { applicability: naFor(LIFE_INSURERS, NON_LIFE_INSURERS, 'A life insurer publishes no combined ratio. A published one still resolves.', true) },
      'IM-005': { applicability: naFor(NON_LIFE_INSURERS, LIFE_INSURERS, 'A non-life insurer publishes no persistency ratio. A published one still resolves.', true) },
    },
    add: [selectorRow('subSegment', 'Insurance subsegment', [...LIFE_INSURERS, ...NON_LIFE_INSURERS], 'Decides which inputs may be declared NOT_APPLICABLE.')],
  }),
  'sector.capital-markets': fieldsV3(CAPITAL_MARKETS_FIELDS, {
    change: {
      'CM-001': { applicability: naFor(NOT_ASSET_MANAGERS, ASSET_MANAGERS, 'Only an asset manager has assets under management as its base. A missing figure for one is MISSING and blocks.') },
    },
    add: [selectorRow('subSegment', 'Capital-markets subsegment', [...ASSET_MANAGERS, ...NOT_ASSET_MANAGERS], 'Decides whether CM-001 and CM-002 may be declared NOT_APPLICABLE.')],
  }),
  'sector.healthcare': fieldsV3(HEALTHCARE_FIELDS, {
    change: {
      'HC-001': { applicability: naFor(NOT_HOSPITALS, HOSPITALS, 'Only hospitals have beds to occupy.') },
    },
  }),
  'sector.hospitality': fieldsV3(HOSPITALITY_FIELDS, { drop: ['demandQualityMix'] }),
  'sector.energy': fieldsV3(ENERGY_FIELDS, {
    change: {
      commodityExposure: {
        requirement: 'REQUIRED',
        calibration: 'The v3.0.0 scorer refuses to run without it, and no governed field holds it. It blocks until one does; it is never assumed.',
        source: none('no governed commodity-exposure field'),
      },
    },
  }),
  'sector.utilities': fieldsV3(UTILITIES_FIELDS, {
    change: {
      regulatoryPosture: {
        requirement: 'REQUIRED',
        calibration: 'The v3.0.0 scorer refuses to run without it, and no governed field holds it. It blocks until one does; it is never assumed.',
        source: none('no governed regulatory-posture field'),
      },
      rateBaseGrowth: {
        applicability: naFor(
          ['ipp-merchant', 'regulated-electric'],
          ['gas-distribution', 'water-utilities', 'multi-utility'],
          'A merchant generator has no regulated asset base, and regulated-electric filings do not print one. A published one still resolves.',
          true,
        ),
      },
      saidi: {
        applicability: naFor(
          ['gas-distribution', 'water-utilities', 'ipp-merchant', 'regulated-electric'],
          [],
          'Only electricity distributors measure SAIDI, and regulated-electric filings do not print it. A published one still resolves. multi-utility is refused, as the scorer refuses it.',
          true,
        ),
      },
      omEfficiency: {
        applicability: {
          kind: 'METRIC_ABSENT',
          metricId: 'UM_OM_EFFICIENCY_PCT',
          engineOmissionSafety: 'SAFE_RENORM_OR_IGNORED',
          rationale: 'No percentage is computed from undisclosed cost lines.',
        },
      },
    },
  }),
  /* PA 032 / PA-PH-A-03 §9.1 (owner decision 2026-12-24): `fcfYield` returns to the v3.0.0 scored
   * path through `CM-010-fcf-yield`, superseding the W11-DL D-3 drop. `brandLoyalty` stays out
   * (PA 030 / PA-W11-DW-01 decommission). */
  'sector.consumer': fieldsV3(CONSUMER_FIELDS, { drop: ['brandLoyalty'] }),
  'sector.technology': fieldsV3(TECHNOLOGY_FIELDS, {
    drop: ['subsegments', 'subsegmentDominant', 'archetype', 'hybridDominant', 'rdIntensity', 'usageGrowth'],
    change: {
      subsegment: {
        meaning: 'Subsegment. v3.0.0 scores it-services only.',
        calibration: 'Any other subsegment is refused.',
        source: subsector(['it-services']),
      },
      evRevenue: { applicability: { kind: 'ALWAYS' } },
      grossMargin: { applicability: { kind: 'ALWAYS' } },
      /* The approved v3.0.0 score leaves these two out whether or not the issuer publishes them. */
      nrr: { applicability: naFor(['it-services'], [], 'Left out of the v3.0.0 IT-services score (user decision, 2026-12-23).') },
      recurringRevenuePct: { applicability: naFor(['it-services'], [], 'Left out of the v3.0.0 IT-services score (user decision, 2026-12-23).') },
    },
  }),
  'sector.telecom': fieldsV3(TELECOM_FIELDS, {
    drop: ['TL-007'],
    change: {
      'TL-002': {
        status: 'MAPPED',
        engineUnit: 'MILLIONS',
        scale: '1 = one million subscribers; v3.0.0 bands <100 / 100–200 / 200–350 / ≥350',
        sourceUnit: 'COUNT; canonical TL_SUBSCRIBERS range 0+',
        calibration: 'The v3.0.0 bands are in millions of subscribers, so the reported count is divided by 1,000,000.',
        source: { kind: 'OPERATING_METRIC', metricId: 'TL_SUBSCRIBERS', scaleTo: Object.freeze({ divideBy: 1_000_000, unit: 'MILLIONS' }) },
        transformation: 'the canonical count divided by 1,000,000; nothing else is changed',
      },
      'TL-005': {
        status: 'DERIVED',
        scale: '1 = one turn; v3.0.0 bands <2 → 90, 2–3.5 → 75, 3.5–5.5 → 55, ≥5.5 → 30 — the score falls with leverage',
        sourceUnit: 'INR debt over INR EBITDA, converted to a multiple by the declared derivation',
        calibration: 'v3.0.0 scores higher leverage lower, which removes the conflict recorded against v1.0.0.',
      },
    },
  }),
  'sector.industrials': INDUSTRIALS_FIELDS_V3,
  'sector.auto': fieldsV3(AUTO_FIELDS_V2, {
    drop: ['AU-007'],
    add: [selectorRow('segment', 'Auto segment', ['oem', 'supplier'], 'v3.0.0 has no default segment. An alias such as tier-1 is refused.')],
  }),
  'sector.materials': fieldsV3(MATERIALS_FIELDS_V2, {
    drop: ['MM-007'],
    change: {
      /* May be absent, but a stale or invalid figure still blocks instead of being left out quietly. */
      'MM-006': {
        requirement: 'CONDITIONAL',
        applicability: {
          kind: 'METRIC_ABSENT',
          metricId: 'MM_RESERVE_LIFE',
          engineOmissionSafety: 'SAFE_RENORM_OR_IGNORED',
          rationale: 'An issuer that publishes no reserve life is scored without the capital-efficiency pillar.',
        },
      },
    },
  }),
} satisfies Readonly<Record<string, readonly FieldDeclaration[]>>;

/**
 * The `v3.0.0` qualification profiles, one per `CERTIFIED_ENGINES_V3` entry. Opt-in like the v2 set: nothing
 * reads them unless `execution/route.ts` selects `3.0.0`. All thirteen entries are now promoted
 * (`liveQualificationAllowed: true`, `routingEligible: true` — lean certification of 2026-12-24 first
 * promoted hospitality, healthcare and consumer; successive flag-only promotions followed), so the
 * route's flag gate currently admits every entry; a refused entry would still refuse by name.
 */
export const TRACKED_ENGINE_PROFILES_V3: readonly EngineQualificationProfile[] = Object.freeze(
  CERTIFIED_ENGINES_V3.map((entry) => {
    const base = TRACKED_ENGINE_PROFILES.find((candidate) => candidate.engineId === entry.engineId);
    const fields = (FIELDS_V3 as Readonly<Record<string, readonly FieldDeclaration[]>>)[entry.engineId];
    if (base === undefined || fields === undefined) throw new Error(`W10 mapping (v3): ${entry.engineId} has no field list`);
    return Object.freeze({
      ...base,
      ies: entry.ies,
      engineVersion: entry.engineVersion,
      calibrationVersion: entry.calibrationProfile,
      ...(entry.engineId === 'sector.banking' ? {declaredIn:'iips-platform/src/sector-engines/banking/v3/BankingV3OwnerLocked.ts'} : {}),
      fields: Object.freeze(fields.map((declaration) => materialize(entry.engineId, entry.engineVersion, declaration))),
    });
  }),
);

export function getEngineProfileV3(engineId: string): EngineQualificationProfile | undefined {
  return TRACKED_ENGINE_PROFILES_V3.find((candidate) => candidate.engineId === engineId);
}

/** Every mapping record in registry order — the audited inventory behind the published matrix. */
export function allFieldMappings(profiles: readonly EngineQualificationProfile[] = TRACKED_ENGINE_PROFILES): readonly FieldMapping[] {
  return profiles.flatMap((profile) => profile.fields);
}

/** Canonical, key-sorted serialisation so the mapping digest is a function of the mapping alone. */
export function canonicalJson(value: unknown): string {
  if (value === null) return 'null';
  if (typeof value === 'number') return Number.isFinite(value) ? JSON.stringify(value) : 'null';
  if (typeof value === 'boolean' || typeof value === 'string') return JSON.stringify(value);
  if (Array.isArray(value)) return `[${value.map((entry) => canonicalJson(entry)).join(',')}]`;
  if (typeof value === 'object') {
    const record = value as Record<string, unknown>;
    const keys = Object.keys(record).sort();
    return `{${keys
      .filter((key) => record[key] !== undefined)
      .map((key) => `${JSON.stringify(key)}:${canonicalJson(record[key])}`)
      .join(',')}}`;
  }
  return 'null';
}
