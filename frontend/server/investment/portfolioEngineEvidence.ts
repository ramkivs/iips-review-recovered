/**
 * Phase 2 vertical slice — the second mapping layer: a W08 identity resolution becomes the
 * `PortfolioHoldingEvidence` the execution path consumes.
 *
 * Layer (a), G2 holding → `IdentityObservation`, already exists as `toHoldingObservation`
 * (`sources.ts`) and is reused verbatim by callers. This module adds only the missing half:
 * `IdentityResolution` (+ the observation and holding it came from) → `PortfolioHoldingEvidence`.
 *
 * Provenance discipline (mirrors the execution contract): `issuerId`/`securityId` come ONLY from
 * the resolver's resolution — never from the holding's symbol, name or company reference, which
 * the resolver never treats as proof. `isin`/`series` are the observation's normalised declared
 * identifiers. `assessable` is true only when identity resolved to a listed security; a resolved
 * identity over a non-assessable or unlisted instrument stays `assessable: false` and is refused
 * downstream by name, never repaired here.
 */
import type { PortfolioHoldingEvidence } from '../../../iips-platform/src/investment/execution/types';
import type { IdentityObservation, IdentityResolution } from '../../../iips-platform/src/investment/identity/types';
import type { G2HoldingView } from '../user-portfolio/userPortfolioContract.js';

export interface PortfolioHoldingEvidenceInput {
  readonly holdingIndex: number;
  readonly holding: G2HoldingView;
  readonly observation: IdentityObservation;
  readonly resolution: IdentityResolution;
}

/**
 * Map one resolved (or refused) holding observation to execution evidence.
 *
 * `identityState` carries the resolver's `ResolutionState` verbatim (`RESOLVED`, `AMBIGUOUS`,
 * `UNMATCHED`, `INELIGIBLE`, …); `reason` carries the failure reason code when the resolver
 * refused, else `null`. The execution gate reads exactly these fields — nothing is inferred
 * beyond them.
 */
export function toPortfolioHoldingEvidence(input: PortfolioHoldingEvidenceInput): PortfolioHoldingEvidence {
  const { holdingIndex, holding, observation, resolution } = input;
  return Object.freeze({
    holdingIndex,
    securityId: resolution.securityId,
    isin: observation.isin,
    series: observation.series,
    issuerId: resolution.issuerId,
    identityState: resolution.state,
    resolutionBasis: resolution.resolutionBasis,
    assessable:
      resolution.state === 'RESOLVED' && resolution.listingId !== null && resolution.securityId !== null,
    reason: resolution.failure?.reason ?? null,
    weightPercentage: holding.weightPercentage ?? null,
  });
}
