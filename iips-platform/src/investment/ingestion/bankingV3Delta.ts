/** Read-only construction; authorization and publication are separate operations. */
import type { BankingV3EvidenceRecord, DatasetContent, NormalizedPeriod } from '../fundamentals/types';
import { computeContentDigest } from '../fundamentals/manifest';
import { assertBankingV3Evidence } from './bankingV3Evidence';

export interface BankingV3Q2Definition {
  readonly issuerId: string;
  readonly gnpaGrossAdvancesSourceRef: string;
  readonly nnpaNetAdvancesSourceRef: string;
  readonly nimBasisSourceRef: string;
  readonly coverageSourceRef: string;
}

export interface BankingV3Delta {
  readonly schema: 'IIPS_BANKING_V3_Q2FY27_DELTA_V1';
  readonly baseDatasetVersion: string;
  readonly periods: readonly NormalizedPeriod[];
  readonly evidence: readonly BankingV3EvidenceRecord[];
  /** Operator declarations are included in the admitted delta bytes, not inferred from values. */
  readonly definitions?: readonly BankingV3Q2Definition[];
}

/** Construct a candidate without modifying its base or blessing its provenance. */
export function prepareBankingV3Delta(base: DatasetContent, delta: BankingV3Delta): {
  readonly content: DatasetContent;
  readonly baseDatasetVersion: string;
  readonly candidateDatasetVersion: string;
} {
  if (delta.schema !== 'IIPS_BANKING_V3_Q2FY27_DELTA_V1' || !Array.isArray(delta.periods) || !Array.isArray(delta.evidence)) {
    throw new Error('Invalid Banking V3 Q2 FY27 delta');
  }
  const baseDatasetVersion = computeContentDigest(base);
  if (delta.baseDatasetVersion !== baseDatasetVersion) throw new Error('Banking V3 delta base identity mismatch');
  if (delta.periods.length === 0 || delta.periods.length !== delta.evidence.length) throw new Error('Each delta period requires exactly one evidence row');
  const seen = new Set<string>();
  for (const p of delta.periods) {
    if (!p || !p.period || p.period.periodEnd !== '2026-09-30' || p.period.periodStart !== '2026-07-01' ||
        p.period.periodType !== 'QUARTER' || p.period.quarterIndex !== 2 || p.period.fiscalYear !== 2027 ||
        p.period.quarterForm !== 'DISCRETE' || p.period.statementScope !== 'STANDALONE') {
      throw new Error('Delta must contain standalone discrete Q2 FY27 periods only');
    }
    const key = JSON.stringify([p.issuerId, p.period.periodEnd]);
    if (seen.has(key) || base.periods.some(old => old.issuerId === p.issuerId && old.period.periodEnd === p.period.periodEnd && old.period.periodType === 'QUARTER' && old.period.statementScope === 'STANDALONE')) {
      throw new Error('Delta period already exists or is duplicated');
    }
    seen.add(key);
  }
  for (const row of delta.evidence) {
    if (!row || !row.input || !row.input.values || !seen.has(JSON.stringify([row.issuerId, row.periodEnd])) ||
        row.input.values.marketClose !== null || row.input.valuationProvenance?.closeDate !== null) {
      throw new Error('Delta evidence is unbound or contains a market close');
    }
    if ((base.bankingV3Evidence ?? []).some(old => old.issuerId === row.issuerId && old.periodEnd === row.periodEnd)) {
      throw new Error('Delta evidence already exists');
    }
  }
  const content: DatasetContent = {
    ...base,
    periods: [...base.periods, ...delta.periods],
    bankingV3Evidence: [...(base.bankingV3Evidence ?? []), ...delta.evidence],
  };
  assertBankingV3Evidence(content);
  return { content, baseDatasetVersion, candidateDatasetVersion: computeContentDigest(content) };
}
