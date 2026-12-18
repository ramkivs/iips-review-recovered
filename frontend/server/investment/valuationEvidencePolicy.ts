/** Shared current-listing policy for the valuation screen and W20 runner. */
import { validateCanonicalDhanIdentity } from '../market-data/dhanCanonicalIdentity';
import { identityKeyOf, type ValuationReaders, type ValuationReaderDiagnostics } from './portfolioValuationReaders';
import {
  buildEvidenceDisclosure, evidenceDisclosureReasonText, selectQuoteSecurityId,
  withEvidenceDispatchPolicy,
  type CurrentListingEvidenceLoad, type EvidenceDispatchRecord, type EvidenceDisclosureRow,
} from './currentListingEvidence';

export function createValuationEvidencePolicy(evidence: CurrentListingEvidenceLoad, decidedAt: string) {
  const evidenceRecords = new Map<string, EvidenceDispatchRecord>();
  const evidenceDisclosureRows: EvidenceDisclosureRow[] = [];
  function select(params: { companyId: string | null; securityId: string | null; exchangeSegment: 'NSE_EQ' | 'BSE_EQ' | null; ordinal: number }) {
    // ONE shared validated representation: the stored identity is normalized exactly as
    // the engine will (trim; securityId keeps the ISIN's letter case) BEFORE selection and
    // before the dispatch record is keyed, so the guard lookup cannot miss a scope the
    // engine accepts — whitespace or letter case in company/security ids included.
    const storedValidation = validateCanonicalDhanIdentity(
      {
        companyId: params.companyId ?? '',
        securityId: params.securityId ?? '',
        ...(params.exchangeSegment === null ? {} : { exchangeSegment: params.exchangeSegment }),
      },
      'quote',
    );
    const storedForSelection = storedValidation.ok ? storedValidation.securityId : (params.securityId ?? null);
    const requestIdentity = selectQuoteSecurityId({
      storedSecurityId: storedForSelection,
      exchangeSegment: params.exchangeSegment,
      evidence,
    });
    if (requestIdentity.kind === 'TRANSITIONED' || requestIdentity.kind === 'WITHHELD') {
      evidenceDisclosureRows.push({
        ordinal: params.ordinal,
        decision: requestIdentity.kind,
        reason: requestIdentity.reason,
        detail: evidenceDisclosureReasonText(requestIdentity.reason),
        securityId: requestIdentity.securityId,
      });
    }
    // Key the record on the FINAL validated dispatch identity — the exact representation
    // the engine hands the guard. Duplicate rows resolving to one identity share the
    // record; rows that disagree about the decision mark it conflicted (both refused).
    const finalValidation = validateCanonicalDhanIdentity(
      {
        companyId: params.companyId ?? '',
        securityId: requestIdentity.securityId ?? '',
        ...(params.exchangeSegment === null ? {} : { exchangeSegment: params.exchangeSegment }),
      },
      'quote',
    );
    if (finalValidation.ok) {
      const key = identityKeyOf({
        companyId: finalValidation.companyId,
        securityId: finalValidation.securityId,
        exchangeSegment: finalValidation.exchangeSegment,
      });
      const ordinal = params.ordinal;
      const existing = evidenceRecords.get(key);
      if (existing === undefined) {
        evidenceRecords.set(key, {
          decision: requestIdentity,
          evidence,
          storedSecurityId: storedForSelection,
          exchangeSegment: params.exchangeSegment,
          ordinals: [ordinal],
        });
      } else if (
        existing.decision.kind !== requestIdentity.kind ||
        existing.decision.reason !== requestIdentity.reason ||
        existing.decision.securityId !== requestIdentity.securityId
      ) {
        evidenceRecords.set(key, { ...existing, conflict: true, ordinals: [...existing.ordinals, ordinal] });
      } else {
        evidenceRecords.set(key, { ...existing, ordinals: [...existing.ordinals, ordinal] });
      }
    }
    return requestIdentity;
  }
  function wrap(baseReaders: ValuationReaders, now?: () => Date): ValuationReaders {
    return withEvidenceDispatchPolicy(baseReaders, evidenceRecords, now ? { now } : {});
  }
  function disclosure(diagnostics: ValuationReaderDiagnostics) {
  const rowsByOrdinal = new Map(evidenceDisclosureRows.map((row) => [row.ordinal, row]));
  for (const call of diagnostics.calls) {
    if (typeof call.failureCode !== 'string' || !call.failureCode.startsWith('EVIDENCE_')) continue;
    const record = evidenceRecords.get(identityKeyOf(call));
    // EVIDENCE_RECORD_MISSING has no record and therefore no ordinal; that row's own
    // readError carries the reason.
    if (record === undefined) continue;
    for (const ordinal of record.ordinals) {
      const existing = rowsByOrdinal.get(ordinal);
      if (existing === undefined) {
        const row: EvidenceDisclosureRow = {
          ordinal,
          decision: 'WITHHELD',
          reason: call.failureCode,
          detail: evidenceDisclosureReasonText(call.failureCode),
          securityId: call.securityId,
        };
        rowsByOrdinal.set(ordinal, row);
        evidenceDisclosureRows.push(row);
      } else if (existing.decision === 'TRANSITIONED') {
        const replacement: EvidenceDisclosureRow = {
          ordinal,
          decision: 'WITHHELD',
          reason: call.failureCode,
          detail: evidenceDisclosureReasonText(call.failureCode),
          securityId: existing.securityId,
          planned: {
            decision: 'TRANSITIONED',
            reason: existing.reason,
            securityId: existing.securityId ?? '',
          },
        };
        evidenceDisclosureRows[evidenceDisclosureRows.indexOf(existing)] = replacement;
        rowsByOrdinal.set(ordinal, replacement);
      }
      // An existing WITHHELD row already states the final result — keep it.
    }
  }

    return buildEvidenceDisclosure({ evidence, decidedAt, rows: evidenceDisclosureRows });
  }
  return { select, wrap, disclosure };
}
