/**
 * The Technology metrics for one company-year, computed from the figures read in
 * `evidence/real-issuer/W11-EV-TECHNOLOGY-INTAKE/technology-extraction.json`.
 */
const METRICS = [
  'TM-001 ebitdaMargin',
  'TM-002 revenueGrowth',
  'TM-003 debtEbitda',
  'TM-004 evEbitda',
  'TM-005 fcfYield',
  'TM-008 grossMargin',
  'TM-009 rdIntensity',
  'TM-010 topTenCustomers',
  'TM-011 capexIntensity',
] as const;

/** `null` means an input is missing. */
export type TechnologyIntakeMetrics = Record<(typeof METRICS)[number], number | null>;

export function technologyMetrics(record: any, closingPrices: any): TechnologyIntakeMetrics {
  const one = record.reads[0].values;
  // A nil counts as zero; a missing input leaves the metric missing. An upper bound (Tech Mahindra top 10)
  // stands in for the value, because it falls in the same band as every value it allows down to 10.
  const v = (field: string): number =>
    ['PRESENT', 'UPPER_BOUND'].includes(one[field].presence) ? one[field].value : one[field].presence === 'NIL_BY_DISCLOSURE' ? 0 : NaN;
  const [, symbol, year] = record.slotId.split('-');
  const perUnit = one.revenueFromOperations.unit === 'INR crore' ? 1e7 : 1e6;
  const shares = v('sharesOutstanding') * (one.sharesOutstanding.unit === 'million shares' ? 1e6 : 1);
  const marketCap = (shares * closingPrices[symbol][year].close) / perUnit;
  const revenue = v('revenueFromOperations');
  const ebitda = v('profitBeforeTax') + v('financeCosts') + v('depreciationAndAmortisation');
  const debt =
    v('borrowingsCurrent') + v('borrowingsNonCurrent') + v('leaseLiabilitiesCurrent') + v('leaseLiabilitiesNonCurrent');
  const enterpriseValue =
    marketCap + debt - v('cashAndCashEquivalents') - v('currentInvestments') + v('nonControllingInterest') +
    v('preferenceCapital') - v('associatesAndJointVentures');
  const raw: Record<(typeof METRICS)[number], number> = {
    'TM-001 ebitdaMargin': (100 * ebitda) / revenue,
    'TM-002 revenueGrowth': 100 * (revenue / v('priorYearRevenueFromOperations') - 1),
    'TM-003 debtEbitda': debt / ebitda,
    'TM-004 evEbitda': enterpriseValue / ebitda,
    'TM-005 fcfYield': (100 * (v('operatingCashFlow') - v('capitalExpenditure'))) / marketCap,
    'TM-008 grossMargin': 100 * (1 - v('costOfSales') / revenue),
    'TM-009 rdIntensity': (100 * (v('rdExpenseRecognised') + v('rdDevelopmentCapitalised'))) / revenue,
    'TM-010 topTenCustomers': v('topTenCustomersPct'),
    'TM-011 capexIntensity': (100 * v('capitalExpenditure')) / revenue,
  };
  return Object.fromEntries(METRICS.map((name) => [name, Number.isFinite(raw[name]) ? raw[name] : null])) as TechnologyIntakeMetrics;
}

/** The engine input for one company-year. `evRevenue` carries EV/EBITDA for IT services. */
export function technologyV3Input(metrics: TechnologyIntakeMetrics): Record<string, unknown> {
  return {
    subsegment: 'it-services',
    notApplicableFields: ['nrr', 'recurringRevenuePct'],
    ebitdaMargin: metrics['TM-001 ebitdaMargin'],
    revenueGrowth: metrics['TM-002 revenueGrowth'],
    debtEbitda: metrics['TM-003 debtEbitda'],
    evRevenue: metrics['TM-004 evEbitda'],
    fcfYield: metrics['TM-005 fcfYield'],
    grossMargin: metrics['TM-008 grossMargin'],
    customerConcentration: metrics['TM-010 topTenCustomers'],
    capexIntensity: metrics['TM-011 capexIntensity'],
  };
}
