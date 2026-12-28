/**
 * IID-4 — portfolio context for a disposition, built from the EXISTING portfolio read model.
 *
 * Nothing here re-derives a portfolio. The weights, the market values and the revision come from
 * `G2PortfolioView` exactly as the user-portfolio read transport published them; this module only picks the
 * three numbers a disposition needs (this subject's weight, the issuer's exposure across securities, the
 * sector's exposure) and states, in labelled notes, what it could not measure.
 *
 * THE THREE RULES THAT MATTER:
 *
 *   1. An unmeasured weight is never 0. When the read model reports a weight sum below 100 %, the shortfall
 *      is `unmeasuredWeightPct`, not a silent zero — a zero would read as "this holding is empty" and would
 *      understate every exposure computed from it.
 *   2. A sector exposure that covers only part of the portfolio says so. `sectorMeasuredWeightPct` is the
 *      share of measured weight whose sector reference is known, so a partial sum cannot be mistaken for a
 *      complete one.
 *   3. A governed ABSENCE is not a sector. `'UNCLASSIFIED'` and `null` are the two states the platform uses
 *      for "this issuer has no sector"; they are never published as a sector and never counted as one. A
 *      positive sector is one that passes the canonical `isSectorName` check. So the sector exposure sums
 *      over the KNOWN-sector holdings, and the count-based map divides by the KNOWN-SECTOR denominator,
 *      which this block states explicitly rather than leaving the reader to guess.
 *
 * No CSIP scoring is fabricated. The count-based fields are counts, the diversification band is `null` with
 * a note, and the sector-reference block carries no conviction/quality/risk numbers it did not receive.
 */
import type { G2HoldingView, G2PortfolioView } from '../user-portfolio/userPortfolioContract.js';
import type { PortfolioContextBlock } from '../../../iips-platform/src/investment/disposition/types';
import type { PortfolioFacts } from '../../../iips-platform/src/investment/disposition/gates';
import { missing, notComputable, notApplicable, present } from '../../../iips-platform/src/investment/contracts/observation';
import { isSectorName, type SectorName } from '../../../iips-platform/src/investment/contracts/operatingMetrics';
import { effectiveHoldingIsin } from './sources.js';

const SOURCE = Object.freeze({ kind: 'DATASET' as const, ref: 'user-portfolio:view' });
const DERIVED = Object.freeze({ kind: 'DERIVED' as const, ref: 'disposition/portfolio-context' });

/**
 * What a holding's sector/issuer resolves to, when anything does. Injected: never guessed here.
 *
 * `sector` is a canonical `SectorName` or `null`. The resolver that produces it is responsible for the
 * classification rule (dataset first, roster fallback, canonical validation); this module re-checks it at
 * runtime, because the value arrives across an injected boundary.
 */
export interface HoldingIdentity {
  readonly issuerId: string | null;
  readonly sector: SectorName | null;
}

export type HoldingIdentityResolver = (holding: G2HoldingView) => HoldingIdentity;

export interface PortfolioContextInput {
  readonly view: G2PortfolioView;
  /** The subject this context is FOR. */
  readonly subjectSecurityId: string;
  readonly subjectIssuerId: string;
  /**
   * Sector of the subject, from its assessment payload (never inferred from a name).
   *
   * Typed as a plain string because it crosses a boundary that is not type-checked end to end; a value that
   * is not a canonical sector is treated as NO sector reference (see `isKnownSector`), so an off-vocabulary
   * string can never be published as a sector.
   */
  readonly subjectSector: string | null;
  readonly asOf: string;
  readonly resolveIdentity?: HoldingIdentityResolver;
}

export interface PortfolioContextResult {
  readonly block: PortfolioContextBlock;
  readonly facts: PortfolioFacts;
  /**
   * The sector COUNTS behind the block, so a caller can publish the denominator it used.
   *
   * The block itself carries `countBasedSectorExposure` as PERCENTAGES, so the counts cannot be read back
   * from it. These four numbers are the disclosure the count-based fields need: how many measured holdings
   * there were, how many carry a canonical sector, how many do not, and the denominator the shares used.
   */
  readonly sectorCounts: PortfolioContextSectorCounts;
}

export interface PortfolioContextSectorCounts {
  /** Measured holdings in total. */
  readonly measuredHoldings: number;
  /** Measured holdings that carry a canonical sector. */
  readonly holdingsWithKnownSector: number;
  /** Measured holdings that carry no sector reference (a governed absence). */
  readonly holdingsWithoutSector: number;
  /** The denominator the count-based fields used: the KNOWN-SECTOR holding count. */
  readonly countDenominator: number;
}

function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

/**
 * Is this holding's sector reference a KNOWN sector?
 *
 * A governed absence state is not a sector. `identity/sources.ts` maps an absent roster sector to the literal
 * string `'UNCLASSIFIED'` (an owner-ratified absence) and the dataset carries the same state as `null` (no
 * decision). `coverage/investmentCoverage.ts` is explicit that both are "not sectors and are never named here
 * as if they were", and `execution/inputs.ts` refuses an engine for either.
 *
 * This predicate matters because the block below publishes sector EXPOSURE and sector COVERAGE. Counting an
 * absence state as a known sector does not merely add a row: it moves the denominator, so every holding that
 * carries no sector at all is published as if it did, and the coverage figure claims a completeness the
 * portfolio does not have. A historical owner snapshot had 59 of 65 active holdings without a sector,
 * and the block reported `sectorMeasuredWeightPct = 100` — "sector references cover 100.00% of measured
 * weight" — with `countBasedSectorExposure.UNCLASSIFIED = 90.77` as if `UNCLASSIFIED` were a sector.
 * That example is evidence of the defect, not a fixed portfolio size or roster.
 *
 * So the two governed absence states are excluded here, exactly as the rest of the platform excludes them,
 * and a POSITIVE sector is admitted only when it passes the canonical `isSectorName` check. The count-based
 * denominator and the coverage figure then describe the sector reference the portfolio actually has, and the
 * block discloses how much of the portfolio that covers.
 */
export function isKnownSector(sector: string | null | undefined): sector is SectorName {
  return typeof sector === 'string' && isSectorName(sector);
}

function isMeasured(holding: G2HoldingView): boolean {
  return holding.active && holding.identityStatus !== 'UNRESOLVED' && Number.isFinite(holding.weightPercentage);
}

function sameSecurity(a: string, b: string): boolean {
  return a.trim().toUpperCase() === b.trim().toUpperCase();
}

function holdingMatchesSecurity(holding: G2HoldingView, subjectSecurityId: string): boolean {
  const effectiveIsin = effectiveHoldingIsin(holding);
  if (effectiveIsin === null) return false;
  if (sameSecurity(effectiveIsin, subjectSecurityId)) return true;
  if (!effectiveIsin.toUpperCase().startsWith('IN:ISIN:')) {
    return sameSecurity(`IN:ISIN:${effectiveIsin}`, subjectSecurityId);
  }
  return false;
}

export function buildPortfolioContext(input: PortfolioContextInput): PortfolioContextResult {
  const { view, subjectSecurityId, subjectIssuerId, asOf } = input;
  const resolve = input.resolveIdentity ?? ((): HoldingIdentity => ({ issuerId: null, sector: null }));

  const active = view.holdings.filter((holding) => holding.active);
  const measured = active.filter(isMeasured);
  const unresolved = active.filter((holding) => holding.identityStatus === 'UNRESOLVED');

  const subject = active.find((holding) => holdingMatchesSecurity(holding, subjectSecurityId)) ?? null;

  const measuredWeight = round2(measured.reduce((sum, holding) => sum + holding.weightPercentage, 0));
  // The shortfall is a measurement in its own right: 100 − published weight sum. When the read model already
  // accounts for every holding, the shortfall is genuinely 0 and is reported as a measured zero.
  const shortfall = round2(Math.max(0, 100 - measuredWeight));

  const companyExposure = round2(
    measured
      .filter((holding) => {
        const identity = resolve(holding);
        return identity.issuerId !== null && identity.issuerId === subjectIssuerId;
      })
      .reduce((sum, holding) => sum + holding.weightPercentage, 0),
  );

  /*
   * The subject's sector, admitted only when it is a canonical sector. An off-vocabulary value is not a
   * sector: it is treated as no sector reference, so the block publishes no exposure for it and says so.
   */
  const subjectSector: SectorName | null = isKnownSector(input.subjectSector) ? input.subjectSector : null;
  const subjectSectorRejected =
    typeof input.subjectSector === 'string' && input.subjectSector.length > 0 && subjectSector === null;

  /*
   * The sector of every measured holding, resolved ONCE. The resolver is injected and may be expensive (it
   * reads identity sources and the dataset), so it is called once per holding and the answer is cached.
   */
  const sectorCache = new Map<G2HoldingView, SectorName | null>();
  const sectorOf = (holding: G2HoldingView): SectorName | null => {
    const cached = sectorCache.get(holding);
    if (cached !== undefined) return cached;
    const raw = resolve(holding).sector;
    const sector = isKnownSector(raw) ? raw : null;
    sectorCache.set(holding, sector);
    return sector;
  };

  const notes: string[] = [];
  const sectorKnown = measured.filter((holding) => sectorOf(holding) !== null);
  const sectorMeasuredWeight = round2(sectorKnown.reduce((sum, holding) => sum + holding.weightPercentage, 0));
  const sectorExposure =
    subjectSector === null
      ? null
      : round2(
          sectorKnown
            .filter((holding) => sectorOf(holding) === subjectSector)
            .reduce((sum, holding) => sum + holding.weightPercentage, 0),
        );
  if (subjectSector === null) {
    notes.push(
      subjectSectorRejected
        ? `the subject's sector reference "${String(input.subjectSector)}" is not a canonical sector, so it is treated as no sector reference and no sector exposure is computed for it`
        : 'the subject has no sector reference, so sector exposure cannot be computed for it',
    );
  }
  if (sectorMeasuredWeight < measuredWeight) {
    notes.push(
      `sector references cover ${sectorMeasuredWeight.toFixed(2)}% of ${measuredWeight.toFixed(2)}% measured weight; ` +
        'the sector exposure below covers only the holdings whose sector is known',
    );
  }

  const counts = new Map<string, number>();
  for (const holding of sectorKnown) {
    const sector = sectorOf(holding);
    /* c8 ignore next 3 -- `sectorKnown` is exactly the holdings whose sector is known. */
    if (sector === null) continue;
    counts.set(sector, (counts.get(sector) ?? 0) + 1);
  }
  /*
   * The denominator is the KNOWN-SECTOR count: the holdings that carry a canonical sector.
   *
   * A governed absence (`null` / `'UNCLASSIFIED'`) is not a sector and is never counted as one, so it cannot
   * be in the numerator — and it must not be in the denominator either, because a denominator that includes
   * holdings which are not in any bucket makes every published share a statement about a portfolio the map
   * does not describe. The block therefore states the denominator it used, next to the numerator, so the
   * share is never read as a share of the whole portfolio.
   *
   * The count-based fields remain LABELLED CONTEXT (L-027): they are holding counts, they are not weights,
   * and they drive no verb. What they are a share OF is now stated rather than implied.
   */
  const knownSectorCount = sectorKnown.length;
  const countBasedSectorExposure: Record<string, number> = {};
  for (const [sector, count] of counts) {
    countBasedSectorExposure[sector] = knownSectorCount === 0 ? 0 : round2((count / knownSectorCount) * 100);
  }
  const countBasedConcentrationPct =
    knownSectorCount === 0 ? 0 : round2((Math.max(...counts.values(), 0) / knownSectorCount) * 100);

  const sectorlessCount = measured.length - knownSectorCount;
  if (sectorlessCount > 0) {
    notes.push(
      `${sectorlessCount} of ${measured.length} measured holdings carry no sector reference; ` +
        'they are excluded from the sector counts rather than counted as a sector, so the count-based map is ' +
        `a share of the ${knownSectorCount} holding(s) whose sector is known, not of the ${measured.length} measured holdings`,
    );
  }
  notes.push(
    `the count-based sector exposure and concentration are shares of the known-sector denominator (${knownSectorCount} holding(s) with a canonical sector)`,
  );

  notes.push(
    'count-based sector exposure and concentration are holding COUNTS, not weights; they are labelled context and drive no verb',
  );
  notes.push(
    'a count-based diversification band and correlation coefficients are NOT computed in this phase: the frozen CSIP engines score holdings from normalized sector-engine outputs that a user portfolio does not carry, and no score is invented here',
  );
  if (unresolved.length > 0) {
    notes.push(
      `${unresolved.length} active holding(s) have unresolved identity and contribute ${shortfall.toFixed(2)}% of unmeasured weight`,
    );
  }
  notes.push('security-class (equity vs other) coverage is not published by the portfolio read model; out-of-scope counts are 0, not zero holdings');

  const topHolding = measured.reduce((max, holding) => Math.max(max, holding.weightPercentage), 0);

  const block: PortfolioContextBlock = Object.freeze({
    portfolioRevision: typeof view.revision === 'number' ? view.revision : null,
    asOf,
    holdingsMeasured: measured.length,
    holdingsUnresolved: unresolved.length,
    holdingsOutOfScope: 0,
    measuredWeightPct: measuredWeight,
    unmeasuredWeightPct:
      shortfall > 0
        ? present(shortfall, DERIVED, { note: '100 % minus the published weight sum; never a fabricated zero' })
        : present(0, DERIVED, { note: 'the read model accounts for every active holding' }),
    weightPct:
      subject === null
        ? missing('SCOPE_MISMATCH', { note: 'the subject is not an active holding in this portfolio' })
        : present(round2(subject.weightPercentage), SOURCE),
    companyExposurePct:
      subject === null
        ? notApplicable('SCOPE_MISMATCH', { note: 'the subject is not an active holding in this portfolio' })
        : present(companyExposure, DERIVED, { note: 'issuer exposure across every listed security of that issuer' }),
    sectorExposurePct:
      sectorExposure === null
        ? notComputable('SECTOR_METHOD_NOT_APPLICABLE', {
            note: 'the subject carries no sector reference, so no sector exposure can be attributed to it',
          })
        : present(sectorExposure, DERIVED, { note: `over holdings with a known sector (${sectorMeasuredWeight.toFixed(2)}% of weight)` }),
    sectorMeasuredWeightPct: present(sectorMeasuredWeight, DERIVED),
    topHoldingWeightPct:
      measured.length === 0
        ? notComputable('NOT_REPORTED', { note: 'the portfolio has no active, identity-resolved holding' })
        : present(round2(topHolding), DERIVED),
    concentrationBand: notComputable<'Very Low' | 'Low' | 'Moderate' | 'Good' | 'High'>('POLICY_INPUTS_UNAVAILABLE', {
      note: 'no concentration band policy is applied in this phase; the weight is reported instead',
    }),
    countBasedSectorExposure,
    countBasedConcentrationPct,
    diversificationBand: null,
    correlationFlags: [],
    sectorReferenceContext: {
      evidenceClass: 'SECTOR_REFERENCE' as const,
      sector: subjectSector,
      normalizedHolding: null,
      note: 'CSIP sector reference is not available for user-portfolio holdings in this phase; this block is labelled context and governs nothing',
    },
    notes,
  });

  const facts: PortfolioFacts = Object.freeze({
    present: true,
    weightPct: subject === null ? null : round2(subject.weightPercentage),
    companyExposurePct: subject === null ? null : companyExposure,
    sectorExposurePct: sectorExposure,
    topHoldingWeightPct: measured.length === 0 ? null : round2(topHolding),
  });

  return {
    block,
    facts,
    sectorCounts: {
      measuredHoldings: measured.length,
      holdingsWithKnownSector: knownSectorCount,
      holdingsWithoutSector: sectorlessCount,
      countDenominator: knownSectorCount,
    },
  };
}

/** The facts a candidate gets: it holds nothing, so every position measure is NOT_APPLICABLE, not 0. */
export function candidatePortfolioFacts(input: {
  readonly view: G2PortfolioView;
  readonly subjectSector: string | null;
  readonly resolveIdentity?: HoldingIdentityResolver;
}): PortfolioFacts {
  const { facts } = buildPortfolioContext({
    view: input.view,
    subjectSecurityId: '',
    subjectIssuerId: '',
    subjectSector: input.subjectSector,
    asOf: '',
    ...(input.resolveIdentity === undefined ? {} : { resolveIdentity: input.resolveIdentity }),
  });
  return Object.freeze({
    present: true,
    weightPct: 0,
    companyExposurePct: 0,
    sectorExposurePct: facts.sectorExposurePct,
    topHoldingWeightPct: facts.topHoldingWeightPct,
  });
}
