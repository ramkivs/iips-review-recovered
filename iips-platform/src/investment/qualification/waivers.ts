/**
 * Governance waiver registry — bounded, dated exceptions to required-field qualification.
 *
 * A waiver lets qualification proceed *without* a required field whose value the issuer does not disclose,
 * without fabricating one: the absence stays on the record, no proxy is substituted (`proxyUsed` is `false`
 * by construction — the type admits no other value), and the consuming scorer renormalises strictly inside
 * the affected pillar. This module is the generic capability; entries are PA instruments recorded here as
 * data. The matching rule is a scope tuple — engine + engine version + field + issuer + period end — plus
 * an expiry bound on the assessment date, so a waiver can neither bleed across issuers or periods nor
 * persist silently past its ruling window. Anything outside the tuple behaves exactly as if no waiver
 * existed: the field resolves `MISSING` and blocks.
 *
 * Payload-facing strings (resolution notes, ids) deliberately carry no issuer name: the capability is the
 * grammar, not the company (the same discipline as `CASH-SIDE-BOUND-NIL` in the capital-structure block).
 * The audit trail from a registry entry to its ruling lives in `rulingRef` (tracker section + commit).
 */

export interface GovernanceWaiver {
  /** Neutral, issuer-free instrument id republished on the waived resolution. */
  readonly waiverId: string;
  /** The ruling that granted the waiver (tracker section + commit identifying the instrument). */
  readonly rulingRef: string;
  readonly engineId: string;
  readonly engineVersion: string;
  readonly field: string;
  readonly issuerId: string;
  /** Optional sub-tuple label within a multi-tuple instrument (GOV-WAIVER-03 family). */
  readonly tupleId?: string;
  /** Closing period ends the ruling covers. A period outside this list never matches. */
  readonly periodEnds: readonly string[];
  /** The waiver matches only assessments dated on or before this ISO date (ruling/review-cycle bound). */
  readonly expiresOn: string;
  /** Invariant: a waiver never synthesises a value. The type admits only `false`. */
  readonly proxyUsed: false;
}

/** The binding republished on a waived field resolution (what a reader of the payload sees). */
export interface WaiverBinding {
  readonly waiverId: string;
  readonly rulingRef: string;
  readonly engineId: string;
  readonly engineVersion: string;
  readonly field: string;
  readonly issuerId: string;
  readonly periodEnd: string;
  readonly expiresOn: string;
  readonly proxyUsed: false;
}

/**
 * Closed registry of governance waivers. Entries are added only by PA ruling; each names its instrument in
 * `rulingRef`. GOV-WAIVER-01 is the aftermarket-share waiver granted for one Industrials issuer's evidenced
 * periods (PA Decision Brief, tracker §16.559, commit `eda6fe4`; non-disclosure proof §16.551; design note
 * `docs/integration/PA-W11-KEC1-WAIVER-DESIGN-NOTE-2026-12-21.md`). It expires twelve months after the
 * ruling so the treatment is re-reviewed rather than silently persisted.
 *
 * GOV-WAIVER-02 extends the identical treatment to the Industrials `v3.0.0` generation (Wave 4 Order 9
 * Rev 2 D1 flip, PA ruling of 2026-12-23): same engine, issuer, field and evidenced periods, new
 * `engineVersion` tuple. The scope tuple is exact, so GOV-WAIVER-01 can never match a v3.0.0 query and
 * GOV-WAIVER-02 can never match a v2.0.0 query; the v2.0.0 entry is left untouched.
 *
 * GOV-WAIVER-03 (tuple ids GW3-CUM / GW3-SIE / GW3-TCI) extends the identical treatment to the three
 * Issuer-2 E-06 corpus issuers for `sector.industrials` v3.0.0 (PA instruction 2026-12-24, tracker
 * §16.673): full-text READ1+READ2 proof that none of the custodied annual reports prints an
 * aftermarket-share percentage (Cummins narrative without values and single-segment disclosure;
 * Siemens zero hits; TCI services model with no aftermarket concept). Same field, same
 * renormalisation, `proxyUsed` false throughout; periods are each issuer's frozen E-06 periods.
 */
export const GOVERNANCE_WAIVERS: readonly GovernanceWaiver[] = Object.freeze([
  Object.freeze({
    waiverId: 'GOV-WAIVER-01',
    rulingRef: 'Tracker §16.559 (commit eda6fe4), PA ruling of 2026-12-21',
    engineId: 'sector.industrials',
    engineVersion: '2.0.0',
    field: 'aftermarketShare',
    issuerId: 'IN:CIN:L45200MH2005PLC152061',
    periodEnds: Object.freeze(['2024-03-31', '2025-03-31', '2026-03-31']),
    expiresOn: '2027-12-21',
    proxyUsed: false as const,
  }),
  Object.freeze({
    waiverId: 'GOV-WAIVER-02',
    rulingRef: 'Tracker §16.559 extension — PA ruling of 2026-12-23 (Wave 4 Order 9 Rev 2 D1; audit §9.4)',
    engineId: 'sector.industrials',
    engineVersion: '3.0.0',
    field: 'aftermarketShare',
    issuerId: 'IN:CIN:L45200MH2005PLC152061',
    periodEnds: Object.freeze(['2024-03-31', '2025-03-31', '2026-03-31']),
    expiresOn: '2027-12-21',
    proxyUsed: false as const,
  }),
  Object.freeze({
    waiverId: 'GOV-WAIVER-03',
    rulingRef: 'Tracker §16.673 (2026-12-24, E-06 entry under PA-W11-VER-01 Rev 20; READ1/READ2 non-disclosure proof over custodied filings at evidence 81eb71d7)',
    engineId: 'sector.industrials',
    engineVersion: '3.0.0',
    field: 'aftermarketShare',
    issuerId: 'IN:CIN:L29112PN1962PLC012276',
    tupleId: 'GW3-CUM',
    periodEnds: Object.freeze(['2023-03-31', '2024-03-31', '2025-03-31', '2026-03-31']),
    expiresOn: '2027-12-24',
    proxyUsed: false as const,
  }),
  Object.freeze({
    waiverId: 'GOV-WAIVER-03',
    rulingRef: 'Tracker §16.673 (2026-12-24, E-06 entry under PA-W11-VER-01 Rev 20; READ1/READ2 non-disclosure proof over custodied filings at evidence 81eb71d7)',
    engineId: 'sector.industrials',
    engineVersion: '3.0.0',
    field: 'aftermarketShare',
    issuerId: 'IN:CIN:L28920MH1957PLC010839',
    tupleId: 'GW3-SIE',
    periodEnds: Object.freeze(['2023-09-30', '2024-09-30', '2025-09-30', '2026-03-31']),
    expiresOn: '2027-12-24',
    proxyUsed: false as const,
  }),
  Object.freeze({
    waiverId: 'GOV-WAIVER-03',
    rulingRef: 'Tracker §16.673 (2026-12-24, E-06 entry under PA-W11-VER-01 Rev 20; READ1/READ2 non-disclosure proof over custodied filings at evidence 81eb71d7)',
    engineId: 'sector.industrials',
    engineVersion: '3.0.0',
    field: 'aftermarketShare',
    issuerId: 'IN:CIN:L70109TG1995PLC019116',
    tupleId: 'GW3-TCI',
    periodEnds: Object.freeze(['2023-03-31', '2024-03-31', '2025-03-31', '2026-03-31']),
    expiresOn: '2027-12-24',
    proxyUsed: false as const,
  }),
]);

export interface WaiverQuery {
  readonly engineId: string | undefined;
  readonly engineVersion: string | undefined;
  readonly field: string;
  readonly issuerId: string;
  readonly periodEnd: string;
  /** Assessment date (ISO). The waiver matches only when `asOf <= expiresOn`. */
  readonly asOf: string;
}

/**
 * The waiver binding for a query, or `null` when no entry matches the full scope tuple. An undefined engine
 * version never matches (fail closed): the tuple is exact, with no partial or cross-version bleed.
 */
export function matchGovernanceWaiver(query: WaiverQuery): WaiverBinding | null {
  if (query.engineVersion === undefined) return null;
  for (const waiver of GOVERNANCE_WAIVERS) {
    if (
      waiver.engineId === query.engineId &&
      waiver.engineVersion === query.engineVersion &&
      waiver.field === query.field &&
      waiver.issuerId === query.issuerId &&
      waiver.periodEnds.includes(query.periodEnd) &&
      query.asOf.slice(0, 10) <= waiver.expiresOn
    ) {
      return Object.freeze({
        waiverId: waiver.waiverId,
        rulingRef: waiver.rulingRef,
        engineId: waiver.engineId,
        engineVersion: waiver.engineVersion,
        field: waiver.field,
        issuerId: waiver.issuerId,
        periodEnd: query.periodEnd,
        expiresOn: waiver.expiresOn,
        proxyUsed: false as const,
      });
    }
  }
  return null;
}
