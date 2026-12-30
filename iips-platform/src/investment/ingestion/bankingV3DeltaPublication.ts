/** Explicit source-basis attestations required before a Q2 delta can be published.
 * These are operator declarations, not independent verification of source documents. */
import type { BankingV3Delta } from './bankingV3Delta';

/** Refuse missing core inputs or source-basis attestations; never synthesize a score. */
export function bankingV3Q2PublicationGaps(delta: BankingV3Delta): readonly string[] {
  const gaps: string[] = [];
  const definitions = delta.definitions ?? [];
  if (!Array.isArray(definitions)) return ['Source-basis attestations must be an array'];
  for (const row of delta.evidence) {
    const issuer = row.issuerId;
    const values = row.input.values;
    const finite = (v: unknown): boolean => typeof v === 'number' && Number.isFinite(v);
    for (const [field, value] of [['ROA', values.roa], ['NIM', values.nim], ['GNPA', values.gnpa], ['NNPA', values.nnpa]] as const) {
      if (!finite(value)) gaps.push(`${issuer}: ${field}`);
    }
    if (!finite(values.cet1) && !finite(values.car)) gaps.push(`${issuer}: CET1 or CAR`);
    if (!row.input.nimBasis) gaps.push(`${issuer}: NIM basis`);
    const matches = definitions.filter(d => d.issuerId === issuer);
    if (matches.length !== 1) { gaps.push(`${issuer}: one set of source-basis attestations`); continue; }
    const captured = new Set(row.input.sourceCaptures.map(c => c.sourceRef));
    for (const [label, ref] of [
      ['GNPA gross-advances source', matches[0]!.gnpaGrossAdvancesSourceRef],
      ['NNPA net-advances source', matches[0]!.nnpaNetAdvancesSourceRef],
      ['NIM basis source', matches[0]!.nimBasisSourceRef],
      ['PCR/coverage source', matches[0]!.coverageSourceRef],
    ] as const) {
      if (typeof ref !== 'string' || !ref.trim() || !captured.has(ref)) gaps.push(`${issuer}: ${label} must match a captured source`);
    }
  }
  for (const d of definitions) {
    if (!delta.evidence.some(row => row.issuerId === d.issuerId)) gaps.push(`${d.issuerId}: source-basis attestation has no evidence row`);
  }
  return gaps;
}
