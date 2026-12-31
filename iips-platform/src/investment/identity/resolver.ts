/**
 * IID-1 — the identity resolution ladder.
 *
 * A pure function of `(identity input, identity sources, asOf)`. It reads no clock, no environment, no
 * file and — by construction — no company name: `IdentityInput` has no name field, so AC-1.10 holds
 * structurally rather than by convention.
 *
 * Ladder, in order:
 *   1. sector reference anywhere in the identity fields      → UNMATCHED
 *   2. ISIN present but not well formed                      → REJECTED_MALFORMED_ISIN
 *   3. ISIN present but absent from the roster               → UNMATCHED (never a symbol fallback)
 *   4. ISIN resolves but a CIN/company hint disagrees        → ISSUER_KEY_CONFLICT
 *   5. ISIN resolves, listing established (or stale)         → RESOLVED / STALE_REFERENCE / AMBIGUOUS_LISTING
 *      (an observation series matching a listing-DECLARED broker variant, e.g. ODR-D5 `:B` for
 *      governed NSE `EQ`, resolves via that declared variant and records `seriesVariantUsed`)
 *   6. no ISIN: exchange+symbol resolves                     → RESOLVED / AMBIGUOUS / AMBIGUOUS_LISTING
 *   7. no ISIN and no usable symbol                          → UNMATCHED
 *   8. identity established but not assessable in v1         → INELIGIBLE / OUT_OF_SCOPE_SECURITY
 */
import {
  IdError,
  isValidIsin,
  parseIssuerId,
  isSectorReferenceId,
} from '../contracts/ids';
import { digestOf } from '../fundamentals/canonical';
import {
  REASON_TEXT,
  type CompanyIdentityBinding,
  type IdentityInput,
  type IdentityObservation,
  type IdentityResolution,
  type IdentitySources,
  type ListingMapEntry,
  type ResolutionFailure,
  type RosterIssuer,
  type RosterSecurity,
  type UnresolvedReason,
} from './types';

export interface ResolveContext {
  readonly sources: IdentitySources;
  /** The date identity is resolved against. Effective windows are evaluated at this date, never "today". */
  readonly asOf: string;
}

const ISIN_SHAPE = /^[A-Z]{2}[A-Z0-9]{9}[0-9]$/;
const RESOLVED: 'RESOLVED' = 'RESOLVED';

/** Normalise an observed ISIN for comparison. Format is preserved so corruption stays detectable. */
export function normalizeIsin(value: string | null): string | null {
  if (value === null) return null;
  const cleaned = value.replace(/[\s-]/g, '').toUpperCase();
  return cleaned === '' ? null : cleaned;
}

function failure(
  state: ResolutionFailure['state'],
  reason: UnresolvedReason,
  detail: string,
  candidates: readonly string[] = [],
): IdentityResolution {
  return {
    observationId: '',
    state,
    issuerId: null,
    securityId: null,
    listingId: null,
    resolutionBasis: null,
    seriesVariantUsed: null,
    symbolVariantUsed: null,
    failure: { state, reason, detail, candidates },
  };
}

function withObservationId(resolution: IdentityResolution, observationId: string): IdentityResolution {
  return { ...resolution, observationId };
}

function activeAt(entry: ListingMapEntry, asOf: string): boolean {
  if (entry.effectiveFrom > asOf) return false;
  if (entry.effectiveTo !== null && entry.effectiveTo < asOf) return false;
  return true;
}

/**
 * Choose one listing from a set that is already consistent with the observation.
 *
 * The `EQ` preference is a tie-break among listings that are otherwise equally consistent — it
 * expresses which of several listings of one security is the ordinary equity listing. It is NOT a
 * substitute for an explicitly supplied series: when the observation declares a series, the
 * candidate set has already been narrowed to that series, so this preference cannot cross series
 * boundaries.
 */
function preferListing(entries: readonly ListingMapEntry[]): ListingMapEntry | null {
  if (entries.length === 0) return null;
  return [...entries].sort(
    (a, b) =>
      Number(b.series === 'EQ') - Number(a.series === 'EQ') ||
      a.effectiveFrom.localeCompare(b.effectiveFrom) ||
      a.listingId.localeCompare(b.listingId),
  )[0]!;
}

function malformedIsin(raw: string): IdentityResolution {
  if (!ISIN_SHAPE.test(raw)) {
    return failure('REJECTED_MALFORMED_ISIN', 'ISIN_FORMAT_INVALID', `"${raw}" is not a 12-character ISIN`);
  }
  return failure(
    'REJECTED_MALFORMED_ISIN',
    'ISIN_CHECK_DIGIT_FAILED',
    `"${raw}" passes the shape check but fails its Luhn check digit, so a character is corrupt`,
  );
}

/** True when any identity-bearing field is a sector reference (AC-1.1). */
export function findSectorReference(input: IdentityInput): string | null {
  for (const value of [input.isin, input.symbol, input.companyIdHint, input.cin]) {
    if (value !== null && isSectorReferenceId(value)) return value;
  }
  return null;
}

interface AssessabilityDecision {
  readonly state: 'RESOLVED' | 'INELIGIBLE' | 'OUT_OF_SCOPE_SECURITY';
  readonly reason: UnresolvedReason | null;
  readonly detail: string;
}

/** Apply the instrument/issuer scope rules. Identity stays established either way. */
function assess(issuer: RosterIssuer, security: RosterSecurity): AssessabilityDecision {
  if (issuer.status === 'EXCLUDED') {
    return {
      state: 'INELIGIBLE',
      reason: 'ISSUER_NOT_ELIGIBLE',
      detail: issuer.statusReason ?? `issuer ${issuer.issuerId} is excluded from the eligible roster`,
    };
  }
  if (issuer.foreignIssuer) {
    return { state: 'INELIGIBLE', reason: 'NON_INDIAN_ISSUER', detail: 'v1 covers Indian listed issuers only' };
  }
  if (security.status === 'INELIGIBLE') {
    return {
      state: 'INELIGIBLE',
      reason: 'SECURITY_NOT_LISTED',
      detail: security.statusReason ?? `${security.instrumentType} instruments are not assessable in v1`,
    };
  }
  if (security.status === 'OUT_OF_SCOPE') {
    return {
      state: 'OUT_OF_SCOPE_SECURITY',
      reason: 'INSTRUMENT_NOT_ASSESSABLE',
      detail:
        security.statusReason ??
        `a ${security.instrumentType} security is out of scope in v1; only listed equity is assessable`,
    };
  }
  // Governed-field gate (Phase 1): an otherwise-assessable security without a verified NSE 4-tier
  // industry classification is NOT assessable. The classification is never inferred from the issuer
  // name, roster sector, sub-segment or any description text — only an operator-supplied,
  // checksum-pinned classification record satisfies this. Identity itself stays established; the
  // refusal carries the named reason so the missing record is visible, never silently defaulted.
  if (security.industryClassification === null || security.industryClassification === undefined) {
    return {
      state: 'INELIGIBLE',
      reason: 'INDUSTRY_CLASSIFICATION_UNVERIFIED',
      detail: `security ${security.securityId} carries no verified NSE 4-tier industry classification (industryClassification is absent); supply the checksum-pinned classification record to assess`,
    };
  }
  return { state: RESOLVED, reason: null, detail: 'identity established' };
}

/** Listings that declare `series` as a broker-observation variant of their own governed series. */
function declaredVariantCandidates(
  listings: readonly ListingMapEntry[],
  series: string,
): ListingMapEntry[] {
  return listings.filter((entry) => entry.seriesVariants?.includes(series) === true);
}

/**
 * DECLARED SYMBOL VARIANTS — the same owner-authorized treatment as `seriesVariants`, for the symbol.
 *
 * ASKAUTOLTD is why this exists. The broker export reports ASK as NSE-only, yet the holding's D114
 * `securityIdentity` carries series `B`, which is BSE group B. The owner-accepted D5 treatment puts
 * that observation on the NSE `EQ` listing through `seriesVariants: ["B"]`. When the observation ALSO
 * carries `exchange: BSE`, the venue pre-filter removes the NSE listing, the surviving BSE candidate
 * is `IN:BSE:544022:B:EQUITY`, and the strict `symbol === input.symbol` filter rejects it because the
 * BSE listing's governed symbol is the scrip code `544022`, not `ASKAUTOLTD`:
 *
 *   security IN:ISIN:INE491J01022 is listed under BSE:544022:B at 2026-12-09,
 *   not under the observed BSE:ASKAUTOLTD                      (AMBIGUOUS_LISTING)
 *
 * That is the observed 64/65 W06 failure. Nothing about it is ambiguous: the ISIN identified exactly
 * one security, and that security has exactly ONE BSE listing. Only the symbol spelling differed.
 *
 * ADMISSION IS DELIBERATELY NARROW. The observed symbol is accepted in place of the listing's governed
 * symbol only when ALL of the following hold:
 *
 *   - the listing declares `symbolVariants` (owner-authorized data, exactly like `seriesVariants`;
 *     this function adds no rule of its own and never invents an alias);
 *   - the declared variant EQUALS the observed symbol (exact, case-normalised);
 *   - it applies to EXACTLY ONE candidate listing — two listings declaring one alias would make the
 *     observation genuinely ambiguous, and ambiguity must never be resolved by preference;
 *   - the code then requires `distinctSecurities.length === 1`, which it already did, so a symbol can
 *     never pull a second security into a resolution.
 *
 * A listing's own symbol always wins: this is a fallback consulted only after the exact filter found
 * nothing. No distinct securities are merged, and an undeclared symbol still fails closed with the
 * unchanged diagnosis.
 */
function declaredSymbolVariantCandidates(
  listings: readonly ListingMapEntry[],
  symbol: string,
  exchange: string,
): ListingMapEntry[] {
  return listings.filter(
    (entry) =>
      entry.exchange === exchange &&
      entry.symbol !== symbol &&
      entry.symbolVariants?.includes(symbol) === true,
  );
}

function resolvedWith(
  issuer: RosterIssuer,
  security: RosterSecurity,
  listing: ListingMapEntry | null,
  basis: 'ISIN' | 'EXCHANGE_SYMBOL',
  seriesVariantUsed: string | null = null,
  symbolVariantUsed: string | null = null,
): IdentityResolution {
  const baseDecision = assess(issuer, security);
  // Governed-field gate (Phase 1): a BSE listing without its governed scrip code is not assessable,
  // even when the security itself passes every scope rule. The scrip is never inferred from the
  // symbol by convention at resolve time — it must be declared (and loader-validated) on the listing.
  const decision: AssessabilityDecision =
    baseDecision.state === 'RESOLVED' &&
    listing !== null &&
    listing.exchange === 'BSE' &&
    (listing.bseScripCode === null || listing.bseScripCode === undefined)
      ? {
          state: 'INELIGIBLE',
          reason: 'BSE_SCRIP_UNVERIFIED',
          detail: `BSE listing ${listing.listingId} carries no governed bseScripCode; declare the six-digit scrip code equal to its governed symbol to assess`,
        }
      : baseDecision;
  return {
    observationId: '',
    state: decision.state,
    issuerId: issuer.issuerId,
    securityId: security.securityId,
    listingId: listing === null ? null : listing.listingId,
    resolutionBasis: basis,
    seriesVariantUsed,
    symbolVariantUsed,
    failure:
      decision.reason === null
        ? null
        : {
            state: decision.state as ResolutionFailure['state'],
            reason: decision.reason,
            detail: decision.detail,
            candidates: [],
          },
  };
}

/**
 * Resolve one observation. Deterministic: identical inputs and identical `asOf` always produce the same
 * resolution, and the order in which observations are resolved cannot affect any of them.
 */
export function resolveIdentity(rawInput: IdentityInput, context: ResolveContext): IdentityResolution {
  const { sources, asOf } = context;
  const input: IdentityInput = {
    ...rawInput,
    isin: normalizeIsin(rawInput.isin),
    symbol: rawInput.symbol === null ? null : rawInput.symbol.trim().toUpperCase(),
    exchange: rawInput.exchange === null ? null : rawInput.exchange.trim().toUpperCase(),
    series: rawInput.series === null ? null : rawInput.series.trim().toUpperCase(),
    cin: rawInput.cin === null ? null : rawInput.cin.trim().toUpperCase(),
  };

  // Sector references are detected on the RAW values: normalisation would strip the hyphen that makes
  // a reference a reference, and "Banking-H1" must never be mistaken for a malformed ISIN.
  const sectorReference = findSectorReference(rawInput);
  if (sectorReference !== null) {
    return withObservationId(
      failure(
        'UNMATCHED',
        'SECTOR_REFERENCE_NOT_AN_IDENTITY',
        `"${sectorReference}" is a sector reference, not a company or security identifier`,
      ),
      input.observationId,
    );
  }

  // Nested D114 `securityIdentity` envelope failure: a malformed or conflicting D114 envelope is
  // rejected fail-closed and never falls back to `symbol + exchange` (AC-1.2).
  if (input.securityIdentityRejection !== undefined && input.securityIdentityRejection !== null) {
    const { kind, detail } = input.securityIdentityRejection;
    if (kind === 'CONFLICT') {
      return withObservationId(
        failure('ISSUER_KEY_CONFLICT', 'ISSUER_KEY_CONFLICT', detail),
        input.observationId,
      );
    }
    return withObservationId(
      failure('REJECTED_MALFORMED_ISIN', 'SECURITY_IDENTITY_MALFORMED', detail),
      input.observationId,
    );
  }

  const issuerById = new Map(sources.roster.issuers.map((issuer) => [issuer.issuerId, issuer]));
  const securityById = new Map(sources.roster.securities.map((security) => [security.securityId, security]));
  const securityByIsin = new Map(sources.roster.securities.map((security) => [security.isin, security]));
  const listingsBySecurity = new Map<string, ListingMapEntry[]>();
  for (const entry of sources.listingMap.entries) {
    const bucket = listingsBySecurity.get(entry.securityId) ?? [];
    bucket.push(entry);
    listingsBySecurity.set(entry.securityId, bucket);
  }

  /* ------------------------------------------------------------ ISIN path */
  if (input.isin !== null) {
    if (!isValidIsin(input.isin)) {
      return withObservationId(malformedIsin(input.isin), input.observationId);
    }
    const security = securityByIsin.get(input.isin);
    if (security === undefined) {
      // No fallback: a valid ISIN that is not in the roster is simply not in the roster (AC-1.2).
      return withObservationId(
        failure('UNMATCHED', 'ISIN_NOT_IN_ROSTER', `ISIN ${input.isin} is valid but not in the eligible roster`),
        input.observationId,
      );
    }
    const issuer = issuerById.get(security.issuerId);
    if (issuer === undefined) {
      return withObservationId(
        failure('UNMATCHED', 'ISIN_NOT_IN_ROSTER', `security ${security.securityId} has no issuer in the roster`),
        input.observationId,
      );
    }

    // CIN / company-hint conflict — never resolved by preferring one side (AC-1.5).
    if (input.cin !== null && issuer.cin !== null && input.cin !== issuer.cin) {
      return withObservationId(
        failure(
          'ISSUER_KEY_CONFLICT',
          'ISSUER_KEY_CONFLICT',
          `the row declares CIN ${input.cin} but ISIN ${input.isin} belongs to issuer ${issuer.issuerId} (CIN ${issuer.cin})`,
          [issuer.issuerId],
        ),
        input.observationId,
      );
    }
    if (input.companyIdHint !== null) {
      let hinted: string | null = null;
      try {
        hinted = parseIssuerId(input.companyIdHint);
      } catch (error) {
        hinted = error instanceof IdError ? null : null;
      }
      if (hinted !== null && hinted !== issuer.issuerId) {
        return withObservationId(
          failure(
            'ISSUER_KEY_CONFLICT',
            'ISSUER_KEY_CONFLICT',
            `the row carries company reference ${hinted} but ISIN ${input.isin} belongs to ${issuer.issuerId}`,
            [issuer.issuerId],
          ),
          input.observationId,
        );
      }
    }

    // A security the roster marks INELIGIBLE is not assessable whatever the listing map says, and the
    // reason is the roster's (e.g. not listed), not a derived listing gap.
    if (security.status === 'INELIGIBLE') {
      return withObservationId(
        resolvedWith(issuer, security, null, 'ISIN'),
        input.observationId,
      );
    }

    const listings = listingsBySecurity.get(security.securityId) ?? [];
    if (listings.length === 0) {
      return withObservationId(
        failure('INELIGIBLE', 'NO_LISTING_FOR_SECURITY', `security ${security.securityId} has no listing in the listing map`),
        input.observationId,
      );
    }

    /**
     * THE ACTIVE LISTINGS FOR THIS SECURITY, NARROWED BY THE OBSERVATION'S OWN EVIDENCE.
     *
     * A series is a real discriminator: one ISIN can carry several listings (an equity listing and
     * a warrants listing, say), and a holding that says `series=BE` is not the `EQ` listing even
     * though both belong to the same security. The observed symbol and exchange are discriminators
     * too, and they were already consulted for a CONFLICT below — but they were not consulted when
     * the final listing was CHOSEN, so a security with two `BE` listings could be resolved to
     * whichever one happened to sort first.
     *
     * So the candidate set is narrowed by series, then by symbol and exchange, and each narrowing
     * that would leave nothing is REPORTED rather than silently ignored. An explicitly supplied
     * series is never overridden by a preference rule.
     */
    const activeAll = listings.filter((entry) => activeAt(entry, asOf));
    /*
     * VENUE FIRST. A security may be listed on both exchanges (ASKAUTOLTD: NSE `EQ` and BSE `B`), so
     * series alone must never be what decides the venue. An observed `exchange` narrows to that
     * venue before series is consulted. Narrowing only ever removes candidates: when it leaves
     * nothing the full active set is restored, so every existing diagnostic keeps its behaviour.
     */
    const venueCandidates =
      input.exchange === null ? activeAll : activeAll.filter((entry) => entry.exchange === input.exchange);
    const seriesBase = venueCandidates.length > 0 ? venueCandidates : activeAll;
    /*
     * Declared broker-observation variants (e.g. ASKAUTOLTD NSE `EQ` carrying ODR-D5-flagged broker
     * series `:B`): an observation series is honoured exactly when a listing declares it as a
     * variant of its own governed series. This is the ONLY widening of series matching, it is
     * per-listing and owner-declared, and it is recorded on the resolution as `seriesVariantUsed`.
     * Exact series matches always win over variants; an unrecognised series still fails closed.
     */
    const exactSeriesCandidates =
      input.series === null ? seriesBase : seriesBase.filter((entry) => entry.series === input.series);
    const variantSeriesCandidates =
      input.series === null ? [] : declaredVariantCandidates(seriesBase, input.series);
    let seriesCandidates =
      input.series === null || exactSeriesCandidates.length > 0
        ? exactSeriesCandidates
        : variantSeriesCandidates;
    /*
     * If an OBSERVED series exists on more than one venue, the series did not identify a listing —
     * the venue symbol may. A symbol that matches on exactly one venue is venue evidence and wins;
     * anything else (no symbol, a symbol matching several venues, or a symbol matching none) fails
     * closed rather than letting a preference rule choose a venue for the holding. An observation
     * that declares no series at all carries no series/venue conflict to resolve and keeps the
     * documented EQ-preference behaviour (ISIN-only declared-identifier probes depend on it).
     */
    const seriesVenues = [...new Set(seriesCandidates.map((entry) => entry.exchange))].sort();
    if (input.series !== null && seriesVenues.length > 1) {
      const bySymbol =
        input.symbol === null ? [] : seriesCandidates.filter((entry) => entry.symbol === input.symbol);
      const symbolVenues = [...new Set(bySymbol.map((entry) => entry.exchange))];
      if (symbolVenues.length !== 1) {
        const observed = seriesCandidates.map((entry) => `${entry.exchange}:${entry.symbol}:${entry.series}`);
        return withObservationId(
          failure(
            'AMBIGUOUS_LISTING',
            'MULTIPLE_SECURITIES_SHARE_LISTING',
            `security ${security.securityId} is listed in series ${input.series === null ? 'multiple' : input.series} on more than one exchange at ${asOf} (${observed.join(', ')}); supply exchange or the venue symbol to disambiguate`,
            [...new Set(seriesCandidates.map((entry) => entry.listingId))],
          ),
          input.observationId,
        );
      }
      seriesCandidates = bySymbol;
    }
    const seriesVariantUsed =
      input.series !== null && exactSeriesCandidates.length === 0 && variantSeriesCandidates.length > 0
        ? input.series
        : null;
    if (input.series !== null && seriesCandidates.length === 0 && activeAll.length > 0) {
      // The security is listed and active, but not in the series the observation names.
      const available = [...new Set(activeAll.map((entry) => entry.series))].sort();
      return withObservationId(
        failure(
          'AMBIGUOUS_LISTING',
          'MULTIPLE_SECURITIES_SHARE_LISTING',
          `security ${security.securityId} is listed in series ${available.join(', ')} at ${asOf}, not in the series ${input.series} the observation declares`,
          [security.securityId],
        ),
        input.observationId,
      );
    }
    const exactSymbolCandidates =
      input.symbol === null || input.exchange === null
        ? seriesCandidates
        : seriesCandidates.filter((entry) => entry.symbol === input.symbol && entry.exchange === input.exchange);
    /*
     * A declared symbol variant is consulted ONLY when the exact symbol matched nothing. It never
     * competes with a listing's own symbol, and it is accepted only when exactly one candidate
     * declares it (see `declaredSymbolVariantCandidates`).
     */
    const symbolVariantCandidates =
      input.symbol === null || input.exchange === null || exactSymbolCandidates.length > 0
        ? []
        : declaredSymbolVariantCandidates(seriesCandidates, input.symbol, input.exchange);
    const symbolVariantListing =
      symbolVariantCandidates.length === 1 ? symbolVariantCandidates[0]! : null;
    const symbolCandidates =
      symbolVariantListing === null ? exactSymbolCandidates : [symbolVariantListing];
    if (input.symbol !== null && input.exchange !== null && symbolVariantListing === null) {
      const exact = listings.filter((entry) => entry.symbol === input.symbol && entry.exchange === input.exchange);
      if (exact.length > 0 && exact.every((entry) => !activeAt(entry, asOf))) {
        const expired = exact.every((entry) => entry.effectiveTo !== null && entry.effectiveTo < asOf);
        return withObservationId(
          failure(
            'STALE_REFERENCE',
            expired ? 'LISTING_WINDOW_EXPIRED' : 'LISTING_NOT_YET_EFFECTIVE',
            expired
              ? `symbol ${input.exchange}:${input.symbol} ended on ${exact.map((entry) => entry.effectiveTo).sort().slice(-1)[0]}, before ${asOf}`
              : `symbol ${input.exchange}:${input.symbol} starts after ${asOf}`,
            [security.securityId],
          ),
          input.observationId,
        );
      }
      if (exact.length === 0) {
        // The observed symbol is not this security's symbol at all. Is it somebody else's active symbol?
        const foreign = sources.listingMap.entries.filter(
          (entry) => entry.symbol === input.symbol && entry.exchange === input.exchange && activeAt(entry, asOf),
        );
        if (foreign.length > 0) {
          return withObservationId(
            failure(
              'AMBIGUOUS',
              'SYMBOL_REUSED_BY_OTHER_SECURITY',
              `symbol ${input.exchange}:${input.symbol} now belongs to ${foreign.map((entry) => entry.securityId).join(', ')}`,
              foreign.map((entry) => entry.securityId),
            ),
            input.observationId,
          );
        }
      }
    }

    if (symbolCandidates.length === 0 && seriesCandidates.length > 0) {
      // The observation names a symbol/exchange this security is not listed under, and that symbol
      // does not belong to any other active security either. The listing the security DOES have is
      // not a substitute for the one that was observed.
      //
      // This is checked AFTER the reused-symbol diagnosis above, because "this symbol now belongs
      // to a different security" is the more specific finding and names a different remedy.
      const observed = seriesCandidates.map((entry) => `${entry.exchange}:${entry.symbol}:${entry.series}`);
      return withObservationId(
        failure(
          'AMBIGUOUS_LISTING',
          'MULTIPLE_SECURITIES_SHARE_LISTING',
          `security ${security.securityId} is listed under ${observed.join(', ')} at ${asOf}, not under the observed ${input.exchange}:${input.symbol}`,
          [security.securityId],
        ),
        input.observationId,
      );
    }
    const active = symbolCandidates;

    if (active.length === 0) {
      const earliest = listings.reduce((min, entry) => (entry.effectiveFrom < min ? entry.effectiveFrom : min), listings[0]!.effectiveFrom);
      return withObservationId(
        failure(
          'STALE_REFERENCE',
          earliest > asOf ? 'LISTING_NOT_YET_EFFECTIVE' : 'LISTING_WINDOW_EXPIRED',
          earliest > asOf
            ? `the earliest listing of ${security.securityId} starts on ${earliest}, after ${asOf}`
            : `every listing of ${security.securityId} has ended before ${asOf}`,
          [security.securityId],
        ),
        input.observationId,
      );
    }

    /*
     * `symbolVariantUsed` is recorded only when the resolution actually went through a declared
     * symbol variant, so an auditor can always tell `BSE:ASKAUTOLTD` (declared alias admitted) from
     * an exact `BSE:544022` match. An exact symbol match always wins and leaves this null.
     */
    const symbolVariantUsed = symbolVariantListing === null ? null : input.symbol;
    return withObservationId(
      resolvedWith(issuer, security, preferListing(active), 'ISIN', seriesVariantUsed, symbolVariantUsed),
      input.observationId,
    );
  }

  /* ---------------------------------------------------------- symbol path */
  if (input.symbol === null || input.exchange === null) {
    return withObservationId(
      failure('UNMATCHED', 'NO_IDENTIFIER_PROVIDED', 'the row carries neither a usable ISIN nor an exchange symbol'),
      input.observationId,
    );
  }
  if (input.exchange !== 'NSE' && input.exchange !== 'BSE') {
    return withObservationId(
      failure('INELIGIBLE', 'EXCHANGE_NOT_SUPPORTED', `exchange "${input.exchange}" is not NSE or BSE`),
      input.observationId,
    );
  }

  const sameSymbol = sources.listingMap.entries.filter(
    (entry) => entry.symbol === input.symbol && entry.exchange === input.exchange,
  );
  if (sameSymbol.length === 0) {
    return withObservationId(
      failure('UNMATCHED', 'SYMBOL_NOT_IN_LISTING_MAP', `symbol ${input.exchange}:${input.symbol} is not in the listing map`),
      input.observationId,
    );
  }

  const seriesFiltered =
    input.series === null ? sameSymbol : sameSymbol.filter((entry) => entry.series === input.series);
  const variantFiltered =
    input.series === null ? [] : declaredVariantCandidates(sameSymbol, input.series);
  const windowCandidates =
    seriesFiltered.length > 0 ? seriesFiltered : variantFiltered.length > 0 ? variantFiltered : sameSymbol;
  const seriesVariantUsed =
    input.series !== null && seriesFiltered.length === 0 && variantFiltered.length > 0 ? input.series : null;
  const active = windowCandidates.filter((entry) => activeAt(entry, asOf));

  if (active.length === 0) {
    const expired = windowCandidates.every((entry) => entry.effectiveTo !== null && entry.effectiveTo < asOf);
    const lastEnd = windowCandidates
      .map((entry) => entry.effectiveTo)
      .filter((value): value is string => value !== null)
      .sort()
      .slice(-1)[0];
    const firstStart = windowCandidates.map((entry) => entry.effectiveFrom).sort()[0];
    return withObservationId(
      failure(
        'STALE_REFERENCE',
        expired ? 'LISTING_WINDOW_EXPIRED' : 'LISTING_NOT_YET_EFFECTIVE',
        expired
          ? `symbol ${input.exchange}:${input.symbol} ended on ${String(lastEnd)} and is not effective at ${asOf}`
          : `symbol ${input.exchange}:${input.symbol} is not effective until ${String(firstStart)}, after ${asOf}`,
        windowCandidates.map((entry) => entry.securityId),
      ),
      input.observationId,
    );
  }

  const distinctSecurities = [...new Set(active.map((entry) => entry.securityId))].sort();
  if (distinctSecurities.length > 1) {
    const issuers = [...new Set(active.map((entry) => entry.issuerId))].sort();
    if (issuers.length > 1) {
      return withObservationId(
        failure(
          'AMBIGUOUS',
          'DUPLICATE_ACTIVE_SYMBOL',
          `${issuers.length} active issuers use ${input.exchange}:${input.symbol} (${issuers.join(', ')})`,
          distinctSecurities,
        ),
        input.observationId,
      );
    }
    const instruments = [...new Set(active.map((entry) => entry.instrumentType))].sort();
    return withObservationId(
      failure(
        'AMBIGUOUS_LISTING',
        'MULTIPLE_SECURITIES_SHARE_LISTING',
        `one issuer lists ${instruments.join(' and ')} under ${input.exchange}:${input.symbol}; distinct instruments never share a listing`,
        distinctSecurities,
      ),
      input.observationId,
    );
  }

  const security = securityById.get(distinctSecurities[0]!);
  if (security === undefined) {
    return withObservationId(
      failure('UNMATCHED', 'SYMBOL_NOT_IN_LISTING_MAP', 'the listing map points at a security that is not in the roster'),
      input.observationId,
    );
  }
  const issuer = issuerById.get(security.issuerId);
  if (issuer === undefined) {
    return withObservationId(
      failure('UNMATCHED', 'ISIN_NOT_IN_ROSTER', `security ${security.securityId} has no issuer in the roster`),
      input.observationId,
    );
  }
  const listing = preferListing(active.filter((entry) => entry.securityId === security.securityId));
  return withObservationId(resolvedWith(issuer, security, listing, 'EXCHANGE_SYMBOL', seriesVariantUsed), input.observationId);
}

/** Extract exactly the identity-bearing fields. Presentation fields stop here. */
export function identityInputOf(observation: IdentityObservation): IdentityInput {
  return {
    observationId: observation.observationId,
    source: observation.source,
    isin: observation.isin,
    symbol: observation.symbol,
    exchange: observation.exchange,
    series: observation.series,
    cin: observation.cin,
    companyIdHint: observation.companyIdHint,
    ...(observation.securityIdentityRejection !== undefined
      ? { securityIdentityRejection: observation.securityIdentityRejection }
      : {}),
  };
}

/** Emit the binding record for an observation, resolved or not (roadmap IID-1 item 6). */
export function buildBinding(
  observation: IdentityObservation,
  resolution: IdentityResolution,
  context: ResolveContext,
): CompanyIdentityBinding {
  const { sources, asOf } = context;
  const issuer = resolution.issuerId === null ? null : sources.roster.issuers.find((entry) => entry.issuerId === resolution.issuerId) ?? null;
  const listing =
    resolution.listingId === null
      ? null
      : sources.listingMap.entries.find((entry) => entry.listingId === resolution.listingId) ?? null;
  const reason = resolution.failure === null ? null : resolution.failure.reason;
  const base = {
    observationId: observation.observationId,
    source: observation.source,
    portfolioId: observation.portfolioId,
    status: resolution.state,
    reason,
    issuerId: resolution.issuerId,
    issuerKeyBasis: issuer === null ? null : issuer.issuerKeyBasis,
    securityId: resolution.securityId,
    listingId: resolution.listingId,
    resolutionBasis: resolution.resolutionBasis,
    seriesVariantUsed: resolution.seriesVariantUsed,
    symbolVariantUsed: resolution.symbolVariantUsed,
    assessable: resolution.state === 'RESOLVED',
    effectiveFrom: listing === null ? null : listing.effectiveFrom,
    effectiveTo: listing === null ? null : listing.effectiveTo,
    rosterVersion: sources.versions.rosterVersion,
    listingMapVersion: sources.versions.listingMapVersion,
    corporateActionTableVersion: sources.versions.corporateActionTableVersion,
    observedAt: asOf,
    provenance: {
      rosterDigest: sources.versions.rosterDigest,
      listingMapDigest: sources.versions.listingMapDigest,
      corporateActionTableDigest: sources.versions.corporateActionTableDigest,
      resolutionBasis: 'IDENTITY_FIELDS_ONLY' as const,
    },
  };
  return { bindingId: digestOf(base), ...base };
}

export function reasonText(reason: UnresolvedReason | null): string | null {
  return reason === null ? null : REASON_TEXT[reason];
}
