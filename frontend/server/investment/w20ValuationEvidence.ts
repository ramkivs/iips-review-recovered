/** Prepare W20's engine inputs through the same policy used by the screen. */
import { measurePositionValuation, type PositionValuationInput } from './positionValuation';
import type { CapturedRevisionRef } from '../market-data/dhanRevisionCoverage';
import type { ValuationReaders } from './portfolioValuationReaders';
import type { CurrentListingEvidenceLoad } from './currentListingEvidence';
import { createValuationEvidencePolicy } from './valuationEvidencePolicy';

export function prepareW20ValuationEvidence(
  stored: readonly PositionValuationInput[], evidence: CurrentListingEvidenceLoad, decidedAt: string,
) {
  const policy = createValuationEvidencePolicy(evidence, decidedAt);
  const positions = stored.map((position, ordinal) => ({
    ...position,
    securityId: policy.select({
      companyId: position.companyId, securityId: position.securityId ?? null,
      exchangeSegment: position.exchangeSegment ?? null, ordinal,
    }).securityId,
  }));
  return { positions, policy };
}

/** The W20 measurement path: selection and dispatch guard cannot be bypassed by the caller. */
export async function measureW20WithEvidence(params: {
  capture: CapturedRevisionRef;
  stored: readonly PositionValuationInput[];
  evidence: CurrentListingEvidenceLoad;
  decidedAt: string;
  baseReaders: ValuationReaders;
  now?: () => Date;
}) {
  const { positions, policy } = prepareW20ValuationEvidence(params.stored, params.evidence, params.decidedAt);
  const readers = policy.wrap(params.baseReaders, params.now);
  const measured = await measurePositionValuation(params.capture, positions, readers.readers);
  return { positions, policy, readers, measured };
}
