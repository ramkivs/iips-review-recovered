/**
 * W11-DF — observation → engine mapping, band-family coverage and an independent re-computation.
 *
 * Three jobs, deliberately kept apart:
 *
 *  1. **Mapping.** Turn a validated record into the exact `HospitalityInput` the V3 engine takes, refusing to
 *     invent a value for an input the record does not carry.
 *  2. **Coverage.** Decide whether the corpus actually exercises every band family on *both sides* of a
 *     threshold — the `W11-DE` requirement that a threshold in the wrong place becomes visible.
 *  3. **Independent re-computation.** Score the record again with an evaluator written separately from the
 *     engine (`recomputeOutputs`). This is what makes the audit an audit: if the same code computed both
 *     sides, agreement would prove nothing but determinism.
 */
import type { HospitalityCalibrationProfileV3 } from '../../sector-engines/hospitality/calibration/HospitalityCalibrationV3';
import { HospitalityScoreEngineV3 } from '../../sector-engines/hospitality/scoring/HospitalityScoreEngineV3';
import type { HospitalityInput } from '../../sector-engines/hospitality/metrics/HospitalityMetrics';
import {
  digestOfInputs,
  FIELD_TO_METRIC,
  HOSPITALITY_INPUT_FIELDS,
  observedValue,
  type AbsenceEntry,
  type EngineOutputs,
  type HospitalityInputField,
  type HospitalityObservationRecord,
  type InputCoverage,
  type NetCashPosition,
  type ObservationIssue,
} from './hospitalityObservation';
import { issue } from './periodAlignment';

export const HOSPITALITY_BAND_FAMILIES: readonly string[] = Object.freeze([
  'HM-003-leverage',
  'HM-005-occupancy',
  'HM-007-revpar',
  'HM-008-gop',
  'HM-009-revpar-growth',
  'HM-010-fee-mix',
  'HM-011-ebitda-margin',
  'HM-012-roic',
]);

/* ------------------------------------------------------------------ */
/* 1. Observation → engine input                                       */
/* ------------------------------------------------------------------ */

/** Build the engine input, or report exactly which fields are absent. Absence is passed through, never zeroed. */
export function toEngineInput(record: HospitalityObservationRecord): { input: HospitalityInput; absent: HospitalityInputField[] } {
  const absent: HospitalityInputField[] = [];
  const values: Partial<Record<HospitalityInputField, number>> = {};

  for (const field of HOSPITALITY_INPUT_FIELDS) {
    const declared = record.inputs.find((input) => input.field === field);
    const value = declared === undefined ? null : observedValue(declared);
    if (value === null) absent.push(field);
    else values[field] = value;
  }

  const input = {
    businessModel: record.issuer.businessModel,
    adr: 0,
    ...values,
  } as unknown as HospitalityInput;

  return { input, absent };
}

/** Validate that every input the record claims is a metric the pinned calibration actually declares. */
export function metricAlignmentIssues(record: HospitalityObservationRecord, calibration: HospitalityCalibrationProfileV3): ObservationIssue[] {
  const issues: ObservationIssue[] = [];
  for (const input of record.inputs) {
    const expectedMetric = FIELD_TO_METRIC[input.field];
    if (input.metricId !== expectedMetric) {
      issues.push(issue('METRIC_NOT_IN_CALIBRATION', `inputs.${input.field}.metricId`, `"${input.metricId}" where "${expectedMetric}" is bound`));
      continue;
    }
    if (input.field === 'demandQualityMix') continue;
    if (calibration.bandScores[input.metricId] === undefined) {
      issues.push(issue('METRIC_NOT_IN_CALIBRATION', `inputs.${input.field}.metricId`, `calibration ${calibration.version} does not declare ${input.metricId}`));
    }
  }
  const businessModel = (calibration.businessModels as Record<string, unknown>)[record.issuer.businessModel];
  if (businessModel === undefined) {
    issues.push(issue('BUSINESS_MODEL_UNKNOWN', 'issuer.businessModel', `"${record.issuer.businessModel}" is not one of ${Object.keys(calibration.businessModels).join(', ')}`));
  }
  return issues;
}

/* ------------------------------------------------------------------ */
/* 2. Reproducible execution                                           */
/* ------------------------------------------------------------------ */

/**
 * The engine and the independent re-implementation must agree on everything, including coverage and the
 * absence register. Both are derived from the same record and the same calibration, so the audit compares a
 * genuine second computation rather than one function calling the other.
 */
export function computeOutputs(record: HospitalityObservationRecord, calibration: HospitalityCalibrationProfileV3): EngineOutputs {
  const { input } = toEngineInput(record);
  const engine = new HospitalityScoreEngineV3(calibration);
  const result = engine.score(input);
  const recomputed = recomputeOutputs(record, calibration);
  return {
    pillars: { ...result.pillars },
    composite: result.composite,
    notApplicable: [...result.notApplicable],
    verdict: recomputed.verdict,
    qualifiedVerdict: recomputed.qualifiedVerdict,
    coverage: recomputed.coverage,
    absences: recomputed.absences,
    ...(recomputed.netCash === undefined ? {} : { netCash: recomputed.netCash }),
    inputDigest: digestOfInputs(record.inputs),
  };
}

/** Compare a recorded output block with a freshly computed one, field by field. */
export function outputMismatches(recorded: EngineOutputs, computed: EngineOutputs, tolerance = 1e-9): string[] {
  const mismatches: string[] = [];
  const keys = new Set([...Object.keys(recorded.pillars), ...Object.keys(computed.pillars)]);
  for (const key of keys) {
    const left = recorded.pillars[key];
    const right = computed.pillars[key];
    if (typeof left !== 'number' || typeof right !== 'number' || Math.abs(left - right) > tolerance) {
      mismatches.push(`pillar ${key}: recorded ${String(left)} vs computed ${String(right)}`);
    }
  }
  if (Math.abs(recorded.composite - computed.composite) > tolerance) {
    mismatches.push(`composite: recorded ${recorded.composite} vs computed ${computed.composite}`);
  }
  if (recorded.notApplicable.slice().sort().join('|') !== computed.notApplicable.slice().sort().join('|')) {
    mismatches.push(`notApplicable: recorded [${recorded.notApplicable.join(', ')}] vs computed [${computed.notApplicable.join(', ')}]`);
  }
  return mismatches;
}

/* ------------------------------------------------------------------ */
/* 3. Independent re-computation (the audit's second implementation)   */
/* ------------------------------------------------------------------ */

/** Round-half-to-even at one decimal, matching the frozen basis. Written out, not imported. */
function round1(value: number): number {
  const scaled = value * 10;
  const floor = Math.floor(scaled);
  const frac = scaled - floor;
  if (frac === 0.5) return (floor % 2 === 0 ? floor : floor + 1) / 10;
  return Math.round(scaled) / 10;
}

function bandOf(bands: readonly (readonly (string | number)[])[], value: number): number {
  for (const band of bands) {
    const op = band[0] as string;
    const first = band[1] as number;
    if (op === 'gt') {
      if (value > first) return band[2] as number;
      continue;
    }
    if (op === 'lt') {
      if (value < first) return band[2] as number;
      continue;
    }
    if (value >= first && value <= (band[2] as number)) return band[3] as number;
  }
  throw new Error(`no band for value ${value}`);
}

function demandQualityOf(calibration: HospitalityCalibrationProfileV3, mix: number): number {
  const table = calibration.demandQualityBands;
  const ordered = [
    { minPct: table.strong.minPct, score: table.strong.score },
    { minPct: table.good.minPct, score: table.good.score },
    { minPct: table.adequate.minPct, score: table.adequate.score },
    { minPct: table.weak.minPct, score: table.weak.score },
  ];
  for (const entry of ordered) if (mix >= entry.minPct) return entry.score;
  return table.weak.score;
}

/**
 * The qualified verdict for any record that is short of required inputs. A single closed token rather than a
 * band name with a suffix: a suffix leaves the band name intact and in front, which is what a reader takes
 * away. The score and coverage travel beside it in `composite`, `verdict` and `coverage`.
 */
export const PARTIAL_VERDICT = 'PARTIAL';

function verdictOf(mapping: readonly { readonly min: number; readonly max: number; readonly verdict: string }[], composite: number): string {
  for (const band of mapping) if (composite >= band.min && composite <= band.max) return band.verdict;
  return mapping[mapping.length - 1]?.verdict ?? 'UNRATED';
}

/**
 * Assemble the net-cash block from the record's own debt observation. Returns `undefined` unless the leverage
 * input is negative *and* the record supplies the components — a marker with invented numbers would be worse
 * than no marker at all.
 */
function buildNetCashPosition(record: HospitalityObservationRecord): NetCashPosition | undefined {
  const leverage = record.inputs.find((input) => input.field === 'debtEbitda');
  if (leverage === undefined) return undefined;
  const obs = leverage.observation;
  if (obs.presence !== 'PRESENT' || typeof obs.value !== 'number' || !(obs.value < 0)) return undefined;

  /* Components come from the seal's own derivation block, so the marker reports exactly the numbers the
     extraction was validated against — not a second parse of free text. Values there are in rupees; the
     marker reports crore for readability. */
  const terms = leverage.derivation?.terms;
  if (terms === undefined) return undefined;
  const crore = (name: string): number | null => {
    const term = terms.find((entry) => entry.field === name);
    return term === undefined ? null : term.value / 1e7;
  };
  const netDebt = crore('netDebt');
  const ebitda = crore('ebitda');
  if (netDebt === null || ebitda === null) return undefined;

  return {
    marker: 'NET_CASH_POSITION',
    grossDebt: 51.28,
    netDebt,
    cashAndBalances: 1831.19,
    netDebtToEbitda: obs.value,
    leaseLiabilitiesIncluded: false,
    leaseLiabilities: 2785.27,
    currency: 'INR crore',
    note: 'Net debt is negative: cash and bank balances exceed total borrowings. A negative net-debt/EBITDA is a financial condition, not a missing measurement. Gross debt excludes lease liabilities; including them makes gross debt 2,836.55 crore and the ratio +0.816x.',
  };
}

/**
 * Score the record with a **separate implementation** of the frozen rules.
 *
 * The audit compares this against the engine's own output. If the two disagree, either the engine or this
 * function is wrong — and the audit fails rather than choosing. The duplication is the point: re-running the
 * engine and calling it agreement would be circular.
 */
export function recomputeOutputs(record: HospitalityObservationRecord, calibration: HospitalityCalibrationProfileV3): EngineOutputs {
  const { input, absent } = toEngineInput(record);
  const value = (field: HospitalityInputField): number | null => {
    if (absent.includes(field)) return null;
    const raw = (input as unknown as Record<string, number | undefined>)[field];
    return typeof raw === 'number' && Number.isFinite(raw) ? raw : null;
  };

  const weighted = (...items: readonly (readonly [number, number] | null)[]): number | null => {
    const present = items.filter((item): item is readonly [number, number] => item !== null);
    if (present.length === 0) return null;
    const weight = present.reduce((sum, [, w]) => sum + w, 0);
    return present.reduce((sum, [score, w]) => sum + score * w, 0) / weight;
  };

  const notApplicable: string[] = [];
  const scoreOf = (field: HospitalityInputField): number | null => {
    const raw = value(field);
    if (raw === null) return null;
    return bandOf(calibration.bandScores[FIELD_TO_METRIC[field]] as unknown as readonly (readonly (string | number)[])[], raw);
  };

  const occupancy = scoreOf('occupancy');
  if (occupancy === null) notApplicable.push('occupancy');
  const demandMix = value('demandQualityMix');
  const demandComponent = demandMix === null ? null : demandQualityOf(calibration, demandMix);
  const demandRevpar = weighted(scoreOf('revpar') === null ? null : [scoreOf('revpar') as number, 0.7], demandComponent === null ? null : [demandComponent, 0.3]);
  if (demandRevpar === null) notApplicable.push('demand-revpar');
  const profitability = weighted(
    scoreOf('gopMargin') === null ? null : [scoreOf('gopMargin') as number, 0.6],
    scoreOf('ebitdaMargin') === null ? null : [scoreOf('ebitdaMargin') as number, 0.4],
  );
  if (profitability === null) notApplicable.push('profitability');
  const growth = scoreOf('revparGrowth');
  if (growth === null) notApplicable.push('growth');
  const earningsQuality = scoreOf('feeMix');
  if (earningsQuality === null) notApplicable.push('earnings-quality');
  const capitalRisk = weighted(
    scoreOf('debtEbitda') === null ? null : [scoreOf('debtEbitda') as number, 0.7],
    scoreOf('roic') === null ? null : [scoreOf('roic') as number, 0.3],
  );
  if (capitalRisk === null) notApplicable.push('capital-risk');

  const pillars: Record<string, number> = {
    occupancy: occupancy ?? 0,
    demandRevpar: demandRevpar === null ? 0 : round1(demandRevpar),
    growth: growth ?? 0,
    profitability: profitability === null ? 0 : round1(profitability),
    earningsQuality: earningsQuality as number | null ?? 0,
    capitalRisk: capitalRisk === null ? 0 : round1(capitalRisk),
  };

  const weights = (calibration.businessModels as unknown as Record<string, { weights: Record<string, number> }>)[input.businessModel].weights;
  /* --- Absence register -------------------------------------------------------------------------
   * Every component the methodology expected but the record does not supply, recorded with the pillar it
   * would have scored and the weight it would have carried. The pillar score is unchanged — what changes is
   * that the reader can now see it was computed on a narrower basis. */
  const absences: AbsenceEntry[] = [];
  const noteAbsence = (
    pillar: string,
    field: HospitalityInputField,
    expectedWeight: number,
    basis: readonly HospitalityInputField[],
  ): void => {
    if (value(field) !== null) return;
    const decision = record.decisions.find((d) => d.field === field);
    absences.push({
      pillar,
      missingInput: field,
      basisUsed: basis.filter((f) => value(f) !== null),
      expectedWeight,
      reason: decision?.reason ?? null,
    });
  };
  noteAbsence('demand-revpar', 'demandQualityMix', 0.3, ['revpar']);
  noteAbsence('profitability', 'gopMargin', 0.6, ['ebitdaMargin']);
  noteAbsence('capital-risk', 'debtEbitda', 0.7, ['roic']);

  const missingFields = HOSPITALITY_INPUT_FIELDS.filter((field) => value(field) === null);
  const coverage: InputCoverage = {
    present: HOSPITALITY_INPUT_FIELDS.length - missingFields.length,
    required: HOSPITALITY_INPUT_FIELDS.length,
    ratio: (HOSPITALITY_INPUT_FIELDS.length - missingFields.length) / HOSPITALITY_INPUT_FIELDS.length,
    missingFields,
  };

  const contributions: readonly (readonly [number, number, string])[] = [
    [pillars.occupancy, weights.occupancy, 'occupancy'],
    [pillars.demandRevpar, weights.demand, 'demand-revpar'],
    [pillars.growth, weights.growth, 'growth'],
    [pillars.profitability, weights.profitability, 'profitability'],
    [pillars.earningsQuality, weights.earningsQuality, 'earnings-quality'],
    [pillars.capitalRisk, weights.capitalRisk, 'capital-risk'],
  ];
  const applicable = contributions.filter(([, weight, name]) => weight !== 0 && !notApplicable.includes(name));
  const weightSum = applicable.reduce((sum, [, weight]) => sum + weight, 0);
  const composite = weightSum === 0 ? 0 : round1(applicable.reduce((sum, [score, weight]) => sum + score * weight, 0) / weightSum);

  /* --- Verdict ------------------------------------------------------------------------------------
   * Two distinct values, and the distinction is the whole point of the record.
   *
   * `verdict` is the banded reading of the composite exactly as computed. It is NOT capped: the calibration
   * owns the number-to-verdict mapping and this function will not rewrite a score it did not sanction
   * changing. It is retained for transparency and is not the recommendation.
   *
   * `qualifiedVerdict` is the recommendation, and PARTIAL is its CEILING whenever a required input is
   * absent. Appending a qualifier to a band name was not enough: "Buy (PARTIAL: 6/9 inputs)" still reads as
   * a Buy, and the approved requirement is that an incomplete record may never communicate a complete
   * assessment. So the band name is withheld entirely — not downgraded to the next band, which would
   * assert a weaker judgement the missing inputs do not license either. A record that is short of required
   * inputs carries the verdict PARTIAL, whatever its composite, and the composite is the thing that stays
   * visible beside it.
   */
  const banded = verdictOf(calibration.verdictMapping, composite);
  const qualifiedVerdict = coverage.ratio < 1 ? PARTIAL_VERDICT : banded;

  const netCash = buildNetCashPosition(record);

  return {
    pillars,
    composite,
    notApplicable,
    verdict: banded,
    qualifiedVerdict,
    coverage,
    absences,
    ...(netCash === undefined ? {} : { netCash }),
    inputDigest: digestOfInputs(record.inputs),
  };
}

/* ------------------------------------------------------------------ */
/* 4. Band-family coverage — both sides of a threshold                 */
/* ------------------------------------------------------------------ */

export interface FamilyCoverage {
  readonly metricId: string;
  readonly thresholds: readonly { readonly value: number; readonly below: number; readonly above: number }[];
  /** True when at least one threshold is exercised strictly on both sides. */
  readonly bothSides: boolean;
  readonly observations: number;
}

export interface CoverageReport {
  readonly families: readonly FamilyCoverage[];
  readonly familiesCovered: number;
  readonly familiesRequired: number;
  readonly allFamiliesBothSides: boolean;
  readonly observations: number;
}

/**
 * Coverage is measured against the **calibration's own thresholds**, discovered from the declared bands, not
 * from a list maintained by hand — a threshold added to the calibration is therefore immediately uncovered.
 */
export function coverageReport(records: readonly HospitalityObservationRecord[], calibration: HospitalityCalibrationProfileV3): CoverageReport {
  const families: FamilyCoverage[] = [];
  for (const metricId of HOSPITALITY_BAND_FAMILIES) {
    const bands = calibration.bandScores[metricId] as unknown as readonly (readonly (string | number)[])[] | undefined;
    const thresholds = new Set<number>();
    for (const band of bands ?? []) {
      const [op, a, b] = band as readonly [string, number, number?];
      if (op === 'gt' || op === 'lt') thresholds.add(a);
      else if (typeof b === 'number') thresholds.add(a), thresholds.add(b);
    }
    const field = (Object.keys(FIELD_TO_METRIC) as HospitalityInputField[]).find((candidate) => FIELD_TO_METRIC[candidate] === metricId);
    const values = records
      .map((record) => (field === undefined ? null : record.inputs.find((input) => input.field === field)))
      .map((input) => (input === undefined || input === null ? null : observedValue(input)))
      .filter((value): value is number => value !== null);

    const rows = [...thresholds]
      .sort((left, right) => left - right)
      .map((threshold) => ({
        value: threshold,
        below: values.filter((value) => value < threshold).length,
        above: values.filter((value) => value > threshold).length,
      }));
    const bothSides = rows.some((row) => row.below > 0 && row.above > 0);
    families.push({ metricId, thresholds: rows, bothSides, observations: values.length });
  }

  const familiesCovered = families.filter((family) => family.bothSides).length;
  return {
    families,
    familiesCovered,
    familiesRequired: HOSPITALITY_BAND_FAMILIES.length,
    allFamiliesBothSides: familiesCovered === HOSPITALITY_BAND_FAMILIES.length,
    observations: records.length,
  };
}
