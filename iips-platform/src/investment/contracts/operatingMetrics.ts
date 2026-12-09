/**
 * IID-0 — closed operating-metric vocabulary.
 *
 * Sector operating metrics mostly cannot be derived from XBRL. They are therefore first-class
 * observations with an explicit source class, unit, period and lineage (design of record Part II §R-3,
 * Part III §C). A metric that is absent or unvalidated can never satisfy a valuation method's mandatory
 * input, which is how a method becomes withheld instead of approximated.
 */
import type { NumericObservation } from './observation';
import type { DatasetSchema } from './lineItems';

export type SectorName =
  | 'Banking'
  | 'Insurance'
  | 'Capital Markets'
  | 'Healthcare'
  | 'Hospitality'
  | 'Energy'
  | 'Utilities'
  | 'Consumer'
  | 'Industrials'
  | 'Technology'
  | 'Telecom'
  | 'Auto'
  | 'Materials';

/**
 * The same thirteen sectors, as a runtime list.
 *
 * WHY THIS EXISTS (`S3-D1`). The `SectorName` union above is compile-time only: it is erased at runtime,
 * so a roster read from JSON can carry any string at all while still being *typed* `SectorName` by the
 * cast that read it. Sector membership is then decided by string equality in `measureCoverage`
 * (`coverage/measure.ts` filters `issuer.sector === sector`), so an issuer whose sector is misspelled,
 * miscased or padded matches no sector and silently disappears from every measurement — an ingestion
 * that exits `0`, records no issue, and measures zero sectors. This list is the runtime authority that
 * makes membership checkable at the point where untrusted data actually enters.
 *
 * The members are exactly the union's, in the union's order. The regression test
 * `SECTOR_NAMES is pinned to the coverage method matrix` cross-checks this list against
 * `Object.keys(SECTOR_METHODS)`, which TypeScript already forces to hold exactly one key per
 * `SectorName`; a sector added to one and not the other therefore fails typecheck or that test rather
 * than quietly escaping validation.
 */
export const SECTOR_NAMES: readonly SectorName[] = Object.freeze([
  'Banking',
  'Insurance',
  'Capital Markets',
  'Healthcare',
  'Hospitality',
  'Energy',
  'Utilities',
  'Consumer',
  'Industrials',
  'Technology',
  'Telecom',
  'Auto',
  'Materials',
]);

/**
 * Whether `value` is exactly one of the thirteen canonical sector names.
 *
 * The comparison is exact: case-sensitive, with no trimming and no normalisation. A value that would
 * match only after such a transformation is **not** a sector name, and is reported as invalid by
 * `assertValidIssuerSectors` rather than silently repaired — the same fail-closed posture the rest of
 * the ingestion path takes (`xbrl-filings.json` is required because issuer and period are never
 * inferred; an unsupported `--dataset-schema` is rejected before anything is read).
 */
export function isSectorName(value: unknown): value is SectorName {
  return typeof value === 'string' && (SECTOR_NAMES as readonly string[]).includes(value);
}

export type MetricSourceClass = 'COMPUTED_FROM_STATEMENTS' | 'OPERATOR_ENTERED' | 'VENDOR';
export type MetricUnit =
  | 'PERCENT'
  | 'RATIO'
  | 'COUNT'
  | 'INR'
  | 'INR_CRORE'
  | 'INDEX'
  | 'DAYS'
  | 'YEARS'
  | 'TIMES'
  | 'MINUTES'
  | 'USD_PER_BOE';

export type MetricId =
  | 'BM_NIM'
  | 'BM_GNPA'
  | 'BM_NNPA'
  | 'BM_CET1'
  | 'BM_CAR'
  | 'BM_CASA'
  | 'IM_VNB_MARGIN'
  | 'IM_APE'
  | 'IM_VNB'
  | 'IM_EMBEDDED_VALUE'
  | 'IM_PERSISTENCY'
  | 'IM_COMBINED_RATIO'
  | 'IM_SOLVENCY'
  | 'CM_AUM'
  | 'CM_NET_FLOWS'
  | 'CM_COST_TO_INCOME'
  | 'CM_MARKET_SHARE'
  | 'CM_RECURRING_REVENUE_PCT'
  | 'HC_OCCUPANCY'
  | 'HC_ARPOB'
  | 'HM_OCCUPANCY'
  | 'HM_ADR'
  | 'HM_REVPAR'
  | 'HM_LFL_REVPAR_GROWTH_PCT'
  | 'HM_GOP_MARGIN_PCT'
  | 'EM_RESERVE_REPLACEMENT'
  | 'EM_LIFTING_COST'
  | 'EM_LIFTING_COST_USD_BOE'
  | 'EM_PRODUCTION_GROWTH_PCT'
  | 'EM_TRANSITION_MIX_PCT'
  | 'UM_RAB'
  | 'UM_ALLOWED_ROE'
  | 'UM_SAIDI'
  | 'IN_ORDER_BOOK'
  | 'IN_BOOK_TO_BILL'
  | 'IN_AFTERMARKET_SHARE_PCT'
  | 'TM_NRR'
  | 'TM_RECURRING_REVENUE_PCT'
  | 'TM_TOP10_CUSTOMER_PCT'
  | 'TM_GROSS_MARGIN_PCT'
  | 'TL_ARPU'
  | 'TL_SUBSCRIBERS'
  | 'AU_PRODUCTION_VOLUME'
  | 'AU_CAPACITY_UTILISATION'
  | 'AU_MARKET_SHARE'
  | 'MM_COMMODITY_PRICE_INDEX'
  | 'MM_STEEL_PRODUCTION_KT'
  | 'MM_CEMENT_PRODUCTION_KT'
  | 'MM_ALUMINIUM_PRODUCTION_KT'
  | 'MM_RESERVE_LIFE'
  | 'MM_COST_POSITION'
  // ---- Phase A additions (PA-PH-A-03, -04, -05, -07, -09, -10, -11, -16) ----
  | 'FCF_YIELD_MCAP_PCT'
  | 'TELECOM_FCF_YIELD_MCAP_PCT'
  | 'PE_RATIO_X'
  | 'FFO_TO_GROSS_DEBT_PCT'
  | 'UM_OM_EFFICIENCY_PCT'
  | 'IN_ORDER_GROWTH_YOY_PCT'
  | 'PROJECT_RISK_EXPOSURE_PCT'
  | 'IM_EXPENSE_RATIO_PCT'
  // ---- W11-DB additions (Batch 5 methodology, owner-approved 2026-12-04) ----
  | 'HC_RECURRING_REVENUE_PCT'
  | 'CM_PRICE_CONTRIBUTION_PCT';

export interface MetricDefinition {
  readonly id: MetricId;
  readonly label: string;
  readonly sector: SectorName;
  readonly unit: MetricUnit;
  readonly range: { readonly min: number | null; readonly max: number | null };
  /** The weakest source class acceptable for a method's mandatory input. */
  readonly minimumSourceClass: MetricSourceClass;
  readonly definition: string;
}

const def = (
  id: MetricId,
  label: string,
  sector: SectorName,
  unit: MetricUnit,
  min: number | null,
  max: number | null,
  minimumSourceClass: MetricSourceClass,
  definition: string,
): MetricDefinition => ({ id, label, sector, unit, range: { min, max }, minimumSourceClass, definition });

export const OPERATING_METRICS: Readonly<Record<MetricId, MetricDefinition>> = Object.freeze({
  BM_NIM: def('BM_NIM', 'Net interest margin', 'Banking', 'PERCENT', -10, 25, 'OPERATOR_ENTERED', 'Net interest income / average interest-earning assets'),
  BM_GNPA: def('BM_GNPA', 'Gross NPA ratio', 'Banking', 'PERCENT', 0, 100, 'OPERATOR_ENTERED', 'Gross NPAs / gross advances'),
  BM_NNPA: def('BM_NNPA', 'Net NPA ratio', 'Banking', 'PERCENT', 0, 100, 'OPERATOR_ENTERED', 'Net NPAs / net advances'),
  BM_CET1: def('BM_CET1', 'CET-1 ratio', 'Banking', 'PERCENT', 0, 60, 'OPERATOR_ENTERED', 'Common equity tier 1 / risk-weighted assets'),
  BM_CAR: def('BM_CAR', 'Capital adequacy ratio', 'Banking', 'PERCENT', 0, 80, 'OPERATOR_ENTERED', 'Total capital / risk-weighted assets'),
  BM_CASA: def('BM_CASA', 'CASA ratio', 'Banking', 'PERCENT', 0, 100, 'OPERATOR_ENTERED', 'Current and savings deposits / total deposits'),
  IM_VNB_MARGIN: def('IM_VNB_MARGIN', 'VNB margin', 'Insurance', 'PERCENT', -50, 100, 'OPERATOR_ENTERED', 'Value of new business / annualised premium equivalent'),
  IM_APE: def('IM_APE', 'Annualised premium equivalent', 'Insurance', 'INR_CRORE', 0, null, 'OPERATOR_ENTERED', 'Total APE including group single premiums; life insurers only (V4)'),
  IM_VNB: def('IM_VNB', 'Value of new business', 'Insurance', 'INR_CRORE', null, null, 'OPERATOR_ENTERED', 'Actual value of new business in INR crore (not VNB margin); life insurers only (V4)'),
  IM_EMBEDDED_VALUE: def('IM_EMBEDDED_VALUE', 'Embedded value', 'Insurance', 'INR_CRORE', 0, null, 'OPERATOR_ENTERED', 'Reported embedded value'),
  IM_PERSISTENCY: def('IM_PERSISTENCY', 'Persistency', 'Insurance', 'PERCENT', 0, 100, 'OPERATOR_ENTERED', '13th/61st month persistency as reported'),
  IM_COMBINED_RATIO: def('IM_COMBINED_RATIO', 'Combined ratio', 'Insurance', 'PERCENT', 0, 300, 'OPERATOR_ENTERED', 'Claims and expenses / premiums'),
  IM_SOLVENCY: def('IM_SOLVENCY', 'Solvency ratio', 'Insurance', 'RATIO', 0, 20, 'OPERATOR_ENTERED', 'Available solvency / required solvency'),
  CM_AUM: def('CM_AUM', 'Assets under management', 'Capital Markets', 'INR_CRORE', 0, null, 'OPERATOR_ENTERED', 'Closing AUM as reported'),
  CM_NET_FLOWS: def('CM_NET_FLOWS', 'Net flows', 'Capital Markets', 'INR_CRORE', null, null, 'OPERATOR_ENTERED', 'Net inflows for the period'),
  CM_COST_TO_INCOME: def('CM_COST_TO_INCOME', 'Cost to income', 'Capital Markets', 'PERCENT', 0, 200, 'OPERATOR_ENTERED', 'Operating cost / operating income'),
  CM_MARKET_SHARE: def('CM_MARKET_SHARE', 'Capital markets market share', 'Capital Markets', 'PERCENT', 0, 100, 'OPERATOR_ENTERED', 'Disclosed AMC AUM, exchange turnover, or depository market share; no estimates (V4)'),
  CM_RECURRING_REVENUE_PCT: def('CM_RECURRING_REVENUE_PCT', 'Recurring fee and wealth revenue share', 'Capital Markets', 'PERCENT', 0, 100, 'OPERATOR_ENTERED', 'Disclosed recurring wealth/advisory/annuity-like fee revenue share, or 100% contractual AMCs; never substitute OTHER_INCOME (V5)'),
  HC_OCCUPANCY: def('HC_OCCUPANCY', 'Bed occupancy', 'Healthcare', 'PERCENT', 0, 100, 'OPERATOR_ENTERED', 'Occupied bed days / available bed days'),
  HC_ARPOB: def('HC_ARPOB', 'ARPOB', 'Healthcare', 'INR', 0, null, 'OPERATOR_ENTERED', 'Average revenue per occupied bed'),
  HM_OCCUPANCY: def('HM_OCCUPANCY', 'Occupancy', 'Hospitality', 'PERCENT', 0, 100, 'OPERATOR_ENTERED', 'Occupied room nights / available room nights'),
  HM_ADR: def('HM_ADR', 'Average daily rate', 'Hospitality', 'INR', 0, null, 'OPERATOR_ENTERED', 'Room revenue / occupied room nights'),
  HM_REVPAR: def('HM_REVPAR', 'RevPAR', 'Hospitality', 'INR', 0, null, 'OPERATOR_ENTERED', 'Room revenue / available room nights (≈ ADR × occupancy)'),
  HM_LFL_REVPAR_GROWTH_PCT: def('HM_LFL_REVPAR_GROWTH_PCT', 'Like-for-like RevPAR growth', 'Hospitality', 'PERCENT', -100, 500, 'OPERATOR_ENTERED', 'Like-for-like annual RevPAR growth excluding newly opened hotels (V4)'),
  HM_GOP_MARGIN_PCT: def('HM_GOP_MARGIN_PCT', 'Hotel GOP margin', 'Hospitality', 'PERCENT', -100, 100, 'OPERATOR_ENTERED', 'Disclosed hotel-level gross operating profit margin; never derived from ordinary EBITDA (V4)'),
  EM_RESERVE_REPLACEMENT: def('EM_RESERVE_REPLACEMENT', 'Reserve replacement', 'Energy', 'RATIO', 0, 10, 'OPERATOR_ENTERED', 'Reserves added / production'),
  EM_LIFTING_COST: def('EM_LIFTING_COST', 'Lifting cost', 'Energy', 'INR', 0, null, 'OPERATOR_ENTERED', 'Cost per barrel of oil equivalent'),
  EM_LIFTING_COST_USD_BOE: def('EM_LIFTING_COST_USD_BOE', 'Upstream lifting cost (USD/boe)', 'Energy', 'USD_PER_BOE', 0, null, 'OPERATOR_ENTERED', 'Disclosed upstream oil and gas lifting cost in USD per barrel of oil equivalent (no unverified FX conversion) (V4)'),
  EM_PRODUCTION_GROWTH_PCT: def('EM_PRODUCTION_GROWTH_PCT', 'Segment-specific production / generation / throughput growth', 'Energy', 'PERCENT', -100, 500, 'OPERATOR_ENTERED', 'Comparable segment-specific production, generation, or throughput YoY growth; never equate unlike energy streams across subsegments (V5)'),
  EM_TRANSITION_MIX_PCT: def('EM_TRANSITION_MIX_PCT', 'Low-carbon transition revenue / capex mix', 'Energy', 'PERCENT', 0, 100, 'OPERATOR_ENTERED', 'Disclosed low-carbon transition share (renewables, green hydrogen, clean fuels/storage/EV infrastructure); ordinary natural gas and LNG excluded (V5)'),
  UM_RAB: def('UM_RAB', 'Regulated asset base', 'Utilities', 'INR_CRORE', 0, null, 'OPERATOR_ENTERED', 'Regulated asset base as approved'),
  UM_ALLOWED_ROE: def('UM_ALLOWED_ROE', 'Allowed ROE', 'Utilities', 'PERCENT', 0, 40, 'OPERATOR_ENTERED', 'Regulator-allowed return on equity'),
  UM_SAIDI: def('UM_SAIDI', 'System Average Interruption Duration Index (SAIDI)', 'Utilities', 'MINUTES', 0, 527040, 'OPERATOR_ENTERED', 'Distribution SAIDI in annual customer interruption minutes (SERC/DISCOM disclosures only; inapplicable to pure gencos/transcos) (V5)'),
  IN_ORDER_BOOK: def('IN_ORDER_BOOK', 'Order book', 'Industrials', 'INR_CRORE', 0, null, 'OPERATOR_ENTERED', 'Open order book'),
  IN_BOOK_TO_BILL: def('IN_BOOK_TO_BILL', 'Book to bill', 'Industrials', 'RATIO', 0, 10, 'OPERATOR_ENTERED', 'Orders received / revenue'),
  IN_AFTERMARKET_SHARE_PCT: def('IN_AFTERMARKET_SHARE_PCT', 'Aftermarket and service revenue share', 'Industrials', 'PERCENT', 0, 100, 'OPERATOR_ENTERED', 'Disclosed spares, service, and aftermarket share of revenue (excludes ordinary maintenance or O&M contracting) (V5)'),
  TM_NRR: def('TM_NRR', 'Net revenue retention', 'Technology', 'PERCENT', 0, 300, 'OPERATOR_ENTERED', 'Trailing NRR for the cohort'),
  TM_RECURRING_REVENUE_PCT: def('TM_RECURRING_REVENUE_PCT', 'Recurring revenue share', 'Technology', 'PERCENT', 0, 100, 'OPERATOR_ENTERED', 'Recurring revenue / total revenue'),
  TM_TOP10_CUSTOMER_PCT: def('TM_TOP10_CUSTOMER_PCT', 'Top-ten customer concentration', 'Technology', 'PERCENT', 0, 100, 'OPERATOR_ENTERED', 'Share of revenue from top-ten customers combined; never substitute Ind AS 108.34 single-customer concentration (V4)'),
  TM_GROSS_MARGIN_PCT: def('TM_GROSS_MARGIN_PCT', 'Technology gross margin', 'Technology', 'PERCENT', -100, 100, 'OPERATOR_ENTERED', 'Disclosed software/technology gross margin including hosting, support, and engineering COGS; never derive from Schedule III nature-of-expense statements (V5)'),
  TL_ARPU: def('TL_ARPU', 'ARPU', 'Telecom', 'INR', 0, null, 'OPERATOR_ENTERED', 'Average revenue per user per month'),
  TL_SUBSCRIBERS: def('TL_SUBSCRIBERS', 'Subscribers', 'Telecom', 'COUNT', 0, null, 'OPERATOR_ENTERED', 'Active subscriber base'),
  AU_PRODUCTION_VOLUME: def('AU_PRODUCTION_VOLUME', 'Vehicle / wholesale production or dispatch volume', 'Auto', 'COUNT', 0, null, 'OPERATOR_ENTERED', 'Annual OEM vehicle production or wholesale dispatch count in raw units (never proxy auto-component SKU volume) (V5)'),
  AU_CAPACITY_UTILISATION: def('AU_CAPACITY_UTILISATION', 'Capacity utilisation', 'Auto', 'PERCENT', 0, 100, 'OPERATOR_ENTERED', 'Utilised capacity / installed capacity'),
  AU_MARKET_SHARE: def('AU_MARKET_SHARE', 'Market share', 'Auto', 'PERCENT', 0, 100, 'OPERATOR_ENTERED', 'Segment market share'),
  MM_COMMODITY_PRICE_INDEX: def('MM_COMMODITY_PRICE_INDEX', 'Five-year rolling commodity price percentile index', 'Materials', 'INDEX', 0, 100, 'OPERATOR_ENTERED', 'Subsector-specific 5y rolling commodity price percentile (0–100; diversified requires defensible revenue-weighted basket; commercial feed terms governed by CR-3) (V5)'),
  MM_STEEL_PRODUCTION_KT: def('MM_STEEL_PRODUCTION_KT', 'Annual crude / saleable steel production (kt)', 'Materials', 'COUNT', 0, null, 'OPERATOR_ENTERED', 'Annual steel production in thousand tonnes (kt) for v2.0.0 normalised Materials engine (V5)'),
  MM_CEMENT_PRODUCTION_KT: def('MM_CEMENT_PRODUCTION_KT', 'Annual cement production / sales volume (kt)', 'Materials', 'COUNT', 0, null, 'OPERATOR_ENTERED', 'Annual cement volume in thousand tonnes (kt) for v2.0.0 normalised Materials engine (V5)'),
  MM_ALUMINIUM_PRODUCTION_KT: def('MM_ALUMINIUM_PRODUCTION_KT', 'Annual primary aluminium production (kt)', 'Materials', 'COUNT', 0, null, 'OPERATOR_ENTERED', 'Annual aluminium production in thousand tonnes (kt) for v2.0.0 normalised Materials engine (V5)'),
  MM_RESERVE_LIFE: def('MM_RESERVE_LIFE', 'Reserve life', 'Materials', 'YEARS', 0, 200, 'OPERATOR_ENTERED', 'Reserves / annual production'),
  MM_COST_POSITION: def('MM_COST_POSITION', 'Cost position quartile', 'Materials', 'INDEX', 1, 4, 'OPERATOR_ENTERED', '1 = lowest-cost quartile'),
  // Phase A (§16.435 / packet §24). Ranges are deliberately unpinned: the PA rulings fixed each
  // formula and source basis but no numeric bands, and a plausibility window is a number. `null` means
  // "no bound claimed by this contract", so nothing here can be mistaken for a scoring band.
  FCF_YIELD_MCAP_PCT: def('FCF_YIELD_MCAP_PCT', 'FCF yield on market capitalisation', 'Industrials', 'PERCENT', null, null, 'COMPUTED_FROM_STATEMENTS', '100 × (OCF − capex) ÷ (R-6 price × closing SHARES_OUTSTANDING); closing share count only, signed negative free cash flow preserved (PA-PH-A-03)'),
  TELECOM_FCF_YIELD_MCAP_PCT: def('TELECOM_FCF_YIELD_MCAP_PCT', 'Telecom FCF yield on market capitalisation', 'Telecom', 'PERCENT', null, null, 'COMPUTED_FROM_STATEMENTS', '100 × (OCF − capex − LEASE_PRINCIPAL_PAID) ÷ (R-6 price × closing SHARES_OUTSTANDING); spectrum/licence capex stays inside capex (PA-PH-A-04)'),
  PE_RATIO_X: def('PE_RATIO_X', 'Price/earnings multiple', 'Utilities', 'TIMES', null, null, 'COMPUTED_FROM_STATEMENTS', '(R-6 price × closing SHARES_OUTSTANDING) ÷ NET_PROFIT_ATTRIBUTABLE_TO_OWNERS; non-positive earnings are refused (PA-PH-A-05)'),
  FFO_TO_GROSS_DEBT_PCT: def('FFO_TO_GROSS_DEBT_PCT', 'FFO / gross debt', 'Utilities', 'PERCENT', null, null, 'COMPUTED_FROM_STATEMENTS', '100 × (OCF_BEFORE_WORKING_CAPITAL − INCOME_TAX_PAID − INTEREST_PAID) ÷ W07 GROSS_DEBT; GROSS_DEBT ≤ 0 refused (PA-PH-A-09)'),
  UM_OM_EFFICIENCY_PCT: def('UM_OM_EFFICIENCY_PCT', 'O&M efficiency', 'Utilities', 'PERCENT', null, null, 'OPERATOR_ENTERED', '(Employee expenses + repairs & maintenance + administration & general expenses, excluding fuel and impairment) ÷ revenue × 100, on the CERC/SERC non-fuel O&M basis (PA-PH-A-10)'),
  IN_ORDER_GROWTH_YOY_PCT: def('IN_ORDER_GROWTH_YOY_PCT', 'Order growth', 'Industrials', 'PERCENT', null, null, 'COMPUTED_FROM_STATEMENTS', '100 × (IN_ORDER_INTAKE_t − IN_ORDER_INTAKE_t−1) ÷ IN_ORDER_INTAKE_t−1 on the approved order-intake basis: binding order value, net of cancellations, consolidated (PA-PH-A-11)'),
  PROJECT_RISK_EXPOSURE_PCT: def('PROJECT_RISK_EXPOSURE_PCT', 'Project risk exposure', 'Industrials', 'PERCENT', null, null, 'COMPUTED_FROM_STATEMENTS', '100 × CONTRACT_ASSETS_UNBILLED ÷ REVENUE_FROM_OPERATIONS; applicable strictly to eandc/epc (PA-PH-A-16)'),
  IM_EXPENSE_RATIO_PCT: def('IM_EXPENSE_RATIO_PCT', 'Insurance expense ratio', 'Insurance', 'PERCENT', null, null, 'OPERATOR_ENTERED', '(Operating expenses + commission) ÷ gross written premium × 100 on the IRDAI Total EoM basis (L-22 life / NL-30 non-life) (PA-PH-A-07). A zero gross written premium leaves the ratio undefined — not zero, not infinite, but undefined — and a ratio that cannot be calculated on the approved basis must be entered as MISSING, never as 0. The denominator is evaluated by the operator before entry and is not a field on this record, so this contract cannot observe it and cannot refuse it. This clause documents a limitation; it is not an enforced control.'),
  // ---- W11-DB (Batch 5). Ranges are declared because the ruling fixes the admissible interval;
  // no score band is implied by a range.
  HC_RECURRING_REVENUE_PCT: def('HC_RECURRING_REVENUE_PCT', 'Recurring revenue share (healthcare)', 'Healthcare', 'PERCENT', 0, 100, 'OPERATOR_ENTERED', 'Share of consolidated revenue that recurs by contract or chronic-therapy basis; applicable only to subsectors with a disclosed recurring base and NOT_APPLICABLE to acute hospitals (W11-DB / PA 009)'),
  CM_PRICE_CONTRIBUTION_PCT: def('CM_PRICE_CONTRIBUTION_PCT', 'Price contribution to revenue growth', 'Consumer', 'PERCENT', -100, 100, 'OPERATOR_ENTERED', '100 × (revenue growth − volume growth) ÷ revenue growth, both legible from the issuer’s own disclosed growth basis for the same consolidated period; a price-plus-mix residual, signed negative preserved, refused when volume growth is undisclosed or revenue growth ≤ 0 (W11-DB / PA 029)'),
});

export const METRIC_IDS = Object.keys(OPERATING_METRICS) as readonly MetricId[];

/** Operating metrics introduced by dataset schema V4 (Batch 2). V1, V2, and V3 datasets may not carry them. */
export const METRICS_INTRODUCED_BY_V4: readonly MetricId[] = Object.freeze([
  'IM_APE',
  'IM_VNB',
  'CM_MARKET_SHARE',
  'HM_LFL_REVPAR_GROWTH_PCT',
  'HM_GOP_MARGIN_PCT',
  'EM_LIFTING_COST_USD_BOE',
  'TM_TOP10_CUSTOMER_PCT',
]);

/** Operating metrics introduced by dataset schema V5 (Batch 3). V1–V4 datasets may not carry them. */
export const METRICS_INTRODUCED_BY_V5: readonly MetricId[] = Object.freeze([
  'CM_RECURRING_REVENUE_PCT',
  'EM_PRODUCTION_GROWTH_PCT',
  'EM_TRANSITION_MIX_PCT',
  'UM_SAIDI',
  'IN_AFTERMARKET_SHARE_PCT',
  'TM_GROSS_MARGIN_PCT',
  'AU_PRODUCTION_VOLUME',
  'MM_COMMODITY_PRICE_INDEX',
  'MM_STEEL_PRODUCTION_KT',
  'MM_CEMENT_PRODUCTION_KT',
  'MM_ALUMINIUM_PRODUCTION_KT',
]);

/**
 * Operating metrics introduced by dataset schema V6 (Phase A). V1–V5 datasets may not carry them.
 *
 * The first eight are the metrics the Phase A rulings added (`PA-PH-A-03`, `-04`, `-05`, `-07`,
 * `-09`, `-10`, `-11`, `-16`); the last two were added by W11-DB (`PA 009`, `PA 029`) when the owner
 * approved the Batch 5 methodology. V6 is opt-in, so `CURRENT_DATASET_SCHEMA` stays V5 and a V5
 * dataset still permits exactly the 51 metrics it always did.
 */
export const METRICS_INTRODUCED_BY_V6: readonly MetricId[] = Object.freeze([
  'FCF_YIELD_MCAP_PCT',
  'TELECOM_FCF_YIELD_MCAP_PCT',
  'PE_RATIO_X',
  'FFO_TO_GROSS_DEBT_PCT',
  'UM_OM_EFFICIENCY_PCT',
  'IN_ORDER_GROWTH_YOY_PCT',
  'PROJECT_RISK_EXPOSURE_PCT',
  'IM_EXPENSE_RATIO_PCT',
  'HC_RECURRING_REVENUE_PCT',
  'CM_PRICE_CONTRIBUTION_PCT',
]);

export function metricsPermittedBy(schema: DatasetSchema): readonly MetricId[] {
  const withoutV6 = (ids: readonly MetricId[]): readonly MetricId[] =>
    ids.filter((id) => !METRICS_INTRODUCED_BY_V6.includes(id));
  if (schema === 'IIPS_INVESTMENT_FUNDAMENTALS_V6') return METRIC_IDS;
  if (schema === 'IIPS_INVESTMENT_FUNDAMENTALS_V5') return withoutV6(METRIC_IDS);
  if (schema === 'IIPS_INVESTMENT_FUNDAMENTALS_V4') {
    return withoutV6(METRIC_IDS.filter((id) => !METRICS_INTRODUCED_BY_V5.includes(id)));
  }
  return withoutV6(
    METRIC_IDS.filter((id) => !METRICS_INTRODUCED_BY_V4.includes(id) && !METRICS_INTRODUCED_BY_V5.includes(id)),
  );
}

export function isMetricId(value: unknown): value is MetricId {
  return typeof value === 'string' && Object.prototype.hasOwnProperty.call(OPERATING_METRICS, value);
}

export interface OperatingMetricRecord {
  readonly issuerId: string;
  readonly metricId: MetricId;
  readonly observation: NumericObservation;
  readonly periodEnd: string;
  readonly statementScope: 'CONSOLIDATED' | 'STANDALONE';
  readonly sourceClass: MetricSourceClass;
  readonly unit: MetricUnit;
  readonly sourceRef: string;
  readonly observedAt: string;
  readonly enteredAt: string;
  readonly validation: 'VALID' | 'UNVALIDATED' | 'CONFLICT';
  readonly issues: readonly string[];
}

const SOURCE_STRENGTH: Readonly<Record<MetricSourceClass, number>> = Object.freeze({
  COMPUTED_FROM_STATEMENTS: 3,
  OPERATOR_ENTERED: 2,
  VENDOR: 1,
});

/** Is this record strong enough to satisfy a method's mandatory input? */
export function satisfiesMinimumSourceClass(
  provided: MetricSourceClass,
  required: MetricSourceClass,
): boolean {
  return SOURCE_STRENGTH[provided] >= SOURCE_STRENGTH[required];
}

export interface MetricIssue {
  readonly code:
    | 'UNKNOWN_METRIC'
    | 'UNIT_MISMATCH'
    | 'OUT_OF_RANGE'
    | 'MISSING_VALUE'
    | 'CROSS_FIELD_VIOLATION'
    | 'SOURCE_CLASS_TOO_WEAK';
  readonly detail: string;
  /** Metrics that take part in the problem. Only these are withheld; innocent neighbours are not. */
  readonly metrics?: readonly MetricId[];
}

export function validateMetricValue(metricId: MetricId, value: number, unit: MetricUnit): MetricIssue[] {
  const meta = OPERATING_METRICS[metricId];
  const issues: MetricIssue[] = [];
  if (meta.unit !== unit) {
    issues.push({ code: 'UNIT_MISMATCH', detail: `${metricId} is ${meta.unit}, received ${unit}` });
    return issues;
  }
  if (!Number.isFinite(value)) {
    issues.push({ code: 'MISSING_VALUE', detail: `${metricId} value is not finite` });
    return issues;
  }
  const { min, max } = meta.range;
  if ((min !== null && value < min) || (max !== null && value > max)) {
    issues.push({ code: 'OUT_OF_RANGE', detail: `${metricId}=${value} outside [${String(min)}, ${String(max)}]` });
  }
  return issues;
}

/**
 * Cross-field consistency that a per-metric range check cannot catch. Only pairs present in the same
 * period are compared; a missing partner never creates a violation.
 */
export function crossFieldIssues(
  values: readonly { metricId: MetricId; value: number }[],
): MetricIssue[] {
  const issues: MetricIssue[] = [];
  const byId = new Map<MetricId, number>();
  for (const entry of values) byId.set(entry.metricId, entry.value);

  const gnpa = byId.get('BM_GNPA');
  const nnpa = byId.get('BM_NNPA');
  if (gnpa !== undefined && nnpa !== undefined && nnpa > gnpa) {
    issues.push({
      code: 'CROSS_FIELD_VIOLATION',
      detail: `NNPA (${nnpa}) exceeds GNPA (${gnpa})`,
      metrics: ['BM_GNPA', 'BM_NNPA'],
    });
  }
  const car = byId.get('BM_CAR');
  const cet1 = byId.get('BM_CET1');
  if (car !== undefined && cet1 !== undefined && cet1 > car) {
    issues.push({
      code: 'CROSS_FIELD_VIOLATION',
      detail: `CET1 (${cet1}) exceeds CAR (${car})`,
      metrics: ['BM_CET1', 'BM_CAR'],
    });
  }
  const occupancy = byId.get('HM_OCCUPANCY');
  const adr = byId.get('HM_ADR');
  const revpar = byId.get('HM_REVPAR');
  if (occupancy !== undefined && adr !== undefined && revpar !== undefined) {
    const implied = (occupancy / 100) * adr;
    const tolerance = Math.max(1, implied * 0.05);
    if (Math.abs(implied - revpar) > tolerance) {
      issues.push({
        code: 'CROSS_FIELD_VIOLATION',
        detail: `RevPAR (${revpar}) inconsistent with ADR (${adr}) × occupancy (${occupancy}%) = ${implied.toFixed(2)}`,
        metrics: ['HM_OCCUPANCY', 'HM_ADR', 'HM_REVPAR'],
      });
    }
  }
  return issues;
}
