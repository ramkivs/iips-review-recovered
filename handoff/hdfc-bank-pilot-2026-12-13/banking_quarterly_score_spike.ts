// Synthetic-only standalone quarterly score design. No production import or real issuer input.
// A successful result is not qualification, calibration, a recommendation, or source admission.
import { BankingScoreEngine } from '../../iips-platform/src/sector-engines/banking/scoring/BankingScoreEngine';

export const TEST_ISSUER = 'FICTIONAL_TEST_BANK_ONLY';
export const fields = {
  ROA: ['BM-001','REPORTED_ANNUALIZED_AVERAGE_ASSETS'],
  ROE: ['BM-002','REPORTED_ANNUALIZED_AVERAGE_EQUITY'],
  NIM: ['BM-003','REPORTED_ANNUALIZED_AVERAGE_INTEREST_EARNING_ASSETS'],
  CASA: ['BM-004','PERIOD_END_CASA_TO_DEPOSITS'],
  GNPA: ['BM-005','PERIOD_END_GROSS_NPA_TO_GROSS_ADVANCES'],
  NNPA: ['BM-006','PERIOD_END_NET_NPA_TO_NET_ADVANCES'],
  CET1: ['BM-014','PERIOD_END_CET1_TO_RWA'],
  CAR: ['BM-015','PERIOD_END_TOTAL_CAPITAL_TO_RWA'],
} as const;
type Field = keyof typeof fields;
export interface Observation { field: string; value: number; issuer: string; scope: string; periodEnd: string; published: string; unit: string; basis: string; sourceId: string; evidenceVerified: boolean; rightsVerified: boolean }
export type SpikeResult = {state:'WITHHELD'; issues:string[]} | {state:'SYNTHETIC_SCORE_ONLY'; asOf:string; periodEnd:string; pillars:Record<string,number>; composite:number; limitations:string[]};
export function calendarDay(s:string):number | null {
  if (typeof s !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return null;
  const d = new Date(s+'T00:00:00.000Z');
  return Number.isFinite(d.getTime()) && d.toISOString().slice(0,10) === s ? d.getTime()/86400000 : null;
}
export function validateSyntheticQuarter(items: Observation[], issuer:string, periodEnd:string, asOf:string): {state:'WITHHELD';issues:string[]} | {state:'SYNTHETIC_INPUTS_ONLY';values:Record<string,number>} {
  const issues = new Set<string>();
  if (issuer !== TEST_ISSUER) issues.add('SYNTHETIC_ISSUER_ONLY');
  const end = calendarDay(periodEnd), now = calendarDay(asOf);
  if (end === null || now === null) issues.add('INVALID_DATE');
  else if (end > now) issues.add('FUTURE_PERIOD');
  else if (now - end > 135) issues.add('STALE_PERIOD');
  const seen = new Set<string>(); const values:Record<string,number> = {};
  for (const row of items) {
    if (!Object.prototype.hasOwnProperty.call(fields,row.field)) { issues.add(`${row.field}:UNKNOWN_FIELD`); continue; }
    if (seen.has(row.field)) { issues.add(`${row.field}:DUPLICATE_FIELD`); continue; }
    seen.add(row.field); const [id,basis] = fields[row.field as Field];
    if (row.issuer !== TEST_ISSUER || row.issuer !== issuer) issues.add(`${row.field}:ISSUER_MISMATCH`);
    if (row.scope !== 'STANDALONE') issues.add(`${row.field}:SCOPE_MISMATCH`);
    if (row.periodEnd !== periodEnd) issues.add(`${row.field}:PERIOD_MISMATCH`);
    if (row.unit !== 'PERCENT') issues.add(`${row.field}:UNIT_MISMATCH`);
    if (row.basis !== basis) issues.add(`${row.field}:BASIS_MISMATCH`);
    if (typeof row.sourceId !== 'string' || !row.sourceId.trim() || row.evidenceVerified !== true) issues.add(`${row.field}:EVIDENCE_UNVERIFIED`);
    if (row.rightsVerified !== true) issues.add(`${row.field}:RIGHTS_UNVERIFIED`);
    const published=calendarDay(row.published);
    if (published === null) issues.add(`${row.field}:INVALID_PUBLICATION_DATE`);
    else if (end !== null && published < end) issues.add(`${row.field}:PUBLICATION_BEFORE_PERIOD`);
    else if (now !== null && published > now) issues.add(`${row.field}:NOT_YET_PUBLIC`);
    if (typeof row.value !== 'number' || !Number.isFinite(row.value)) issues.add(`${row.field}:VALUE_INVALID`);
    else {
      if (['CASA','GNPA','NNPA'].includes(row.field) && (row.value < 0 || row.value > 100)) issues.add(`${row.field}:OUT_OF_RANGE`);
      if ((row.field === 'CET1' && (row.value < 0 || row.value > 60)) || (row.field === 'CAR' && (row.value < 0 || row.value > 80)) || (row.field === 'NIM' && (row.value < -10 || row.value > 25))) issues.add(`${row.field}:OUT_OF_RANGE`);
      values[id]=row.value;
    }
  }
  for (const field of Object.keys(fields)) if (!seen.has(field)) issues.add(`${field}:MISSING_FIELD`);
  // Fail closed before scoring on inverted asserted displays. Without source
  // precision, rounding and definition proof this is a review trigger, not a
  // finding of an issuer error. Non-inverted displays prove no invariant.
  if (!issues.size) {
    if (values['BM-006'] > values['BM-005']) issues.add('NNPA:GNPA:ORDER_REQUIRES_REVIEW');
    if (values['BM-014'] > values['BM-015']) issues.add('CET1:CAR:ORDER_REQUIRES_REVIEW');
  }
  if (issues.size) return {state:'WITHHELD',issues:[...issues].sort()};
  return {state:'SYNTHETIC_INPUTS_ONLY',values};
}
export function runSyntheticQuarter(items: Observation[], issuer:string, periodEnd:string, asOf:string):SpikeResult {
  const validation=validateSyntheticQuarter(items,issuer,periodEnd,asOf);
  if(validation.state==='WITHHELD')return validation;
  const result = new BankingScoreEngine().score(validation.values);
  return {state:'SYNTHETIC_SCORE_ONLY',asOf,periodEnd,pillars:result.pillars,composite:result.composite,limitations:['Fictional data only; not an HDFC score.','Return conventions and calibration are unapproved.','Evidence and rights flags are caller assertions.','Growth, operating-efficiency and valuation pillars are fixed at 50.','No identity, revision-history completeness, admission, persistence or routing verification.']};
}
