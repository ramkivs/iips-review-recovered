/**
 * IID-3 — read-only client for the investment assessment surface.
 *
 * READ-ONLY BY CONSTRUCTION. This module issues GET requests only. There is no create, no version, no
 * disposition, no order, no trade and no "change intelligence" call anywhere in it, because the server
 * exposes none: artifacts are produced by the operator CLI, not by a browser.
 *
 * FAILURE VOCABULARY IS CLOSED. The server sends fixed, sanitized bodies. They are mapped onto six local
 * reasons and rendered as fixed copy; no server prose is ever shown, so a path, an owner pair or a stack
 * trace cannot reach the DOM even if the server were misconfigured to send one.
 */
export const INVESTMENT_ASSESSMENT_ROUTES = Object.freeze({
  company: (issuerId: string): string => `/api/investment/company/${encodeURIComponent(issuerId)}`,
  version: (issuerId: string, reportId: string): string =>
    `/api/investment/company/${encodeURIComponent(issuerId)}/versions/${encodeURIComponent(reportId)}`,
});

/* ------------------------------------------------------------------ value shapes */

export type Presence = 'PRESENT' | 'MISSING' | 'NOT_APPLICABLE' | 'NOT_COMPUTABLE' | 'IMPUTED';

/** A number that is never "absent by being zero". */
export interface NumericObservationView {
  readonly value: number | null;
  readonly presence: Presence;
  readonly reason?: string;
  readonly periodEnd?: string;
  readonly basis?: string;
  readonly note?: string;
  readonly source?: { readonly kind: string; readonly ref: string; readonly filedAt?: string };
}

/** A derivation refused because its required observations were not usable. */
export interface DerivationWithholdingView {
  readonly id: string;
  /** Review-facing name for the missing inputs. */
  readonly missingInputs?: readonly string[];
  /** @deprecated Older review producers used `missing`; new projections use `missingInputs`. */
  readonly missing?: readonly string[];
  readonly reason: string;
}

/**
 * `L-036` — the enterprise-to-equity bridge as the payload publishes it.
 *
 * The disclosure states what the bridge did with a term the dataset cannot supply. It is rendered rather than
 * summarised: the treatment, the policy version and the substituted input are the provenance a reader needs to
 * know that a per-share value rests on a policy zero.
 */
export interface EquityBridgeView {
  readonly formula: string;
  readonly policyVersion: string;
  readonly treatment: string;
  readonly substitutedInputs: readonly {
    readonly input: string;
    readonly presence: string;
    readonly reason: string | null;
    readonly treatment: string;
  }[];
  readonly note: string;
}

/**
 * `L-034` — a cap the design requires and the policy does not quantify.
 *
 * `caps` lists the penalties that were applied; this member names the ones that were NOT, with the reason and the
 * methods that triggered them. Keeping the two apart is the point: declaring a cap is not applying one.
 */
export interface AssumptionCapView {
  readonly cap: string;
  readonly basis: string;
  /** `DISCOUNT_RATE` | `TARGET_MULTIPLE` — the assumption category the additive penalty is charged against. */
  readonly category?: string;
  readonly applied: boolean;
  /** No single factor is applied under the additive-category policy; the aggregate is the ceiling. */
  readonly factor: number | null;
  /** This category's additive contribution, before the aggregate ceiling. */
  readonly penaltyRate?: number;
  readonly triggers: readonly { readonly methodId: string; readonly assumption: string }[];
  readonly reason: string | null;
}

export interface AssessmentVersionView {
  readonly reportId: string;
  readonly artifactVersion: number;
  readonly supersedesReportId: string | null;
  readonly generatedAt: string;
  readonly reportKey: string;
  readonly payloadDigest: string;
  readonly inputDigest: string;
  readonly dataAsOf: string;
  readonly knownAsOf: string;
  readonly datasetVersion: string;
  readonly contentDigest: string;
  readonly modelVersion: string;
  readonly policyVersion: string;
  readonly adequacy: string;
  readonly qualityVerdict: string;
  readonly confidence: number | null;
  readonly evidenceCount: number;
  readonly limitationCount: number;
  readonly datasetClass: string;
}

/** The subset of the assessment payload this surface renders. The payload itself is broader. */
export interface CompanyAssessmentView {
  readonly schemaVersion: number;
  readonly artifact: {
    readonly kind: string;
    readonly subjectScope: string;
    readonly modelVersion: string;
    readonly policyVersion: string;
    readonly generatedAt: string;
  };
  readonly subject: {
    readonly issuerId: string;
    readonly legalName: string;
    readonly sector: string;
    readonly sectorSubsegment: string | null;
    readonly reportingCurrency: string;
    readonly fiscalYearEnd: string;
    readonly identity: {
      readonly bindingRef: string;
      readonly rosterVersion: string;
      readonly listingMapVersion: string;
      readonly corporateActionTableVersion: string;
    };
  };
  readonly asOf: {
    readonly generatedAt: string;
    readonly dataAsOf: string;
    readonly knownAsOf: string;
    readonly stalenessDays: number;
    readonly staleBeyondPolicy: boolean;
  };
  readonly data: {
    readonly datasetVersion: string;
    readonly contentDigest: string;
    readonly provider: string;
    readonly series: { readonly statementScope: string; readonly annualPeriods: number };
  };
  readonly completeness: {
    readonly requiredFieldCoveragePct: number;
    readonly adequacy: string;
    readonly adequacyBasis: readonly string[];
    readonly missingFields: readonly {
      readonly field: string;
      readonly reason: string;
      readonly periodEnd: string;
    }[];
  };
  readonly quality: {
    readonly verdict: string;
    readonly flags: readonly { readonly code: string; readonly detail: string }[];
  };
  readonly valuation: {
    /** Optional in older persisted assessments. W-33 value explicitly labels quote-backed personal runs. */
    readonly runLabel?: string;
    readonly methodSelection: {
      readonly sector: string;
      readonly considered: readonly { readonly methodId: string; readonly role: string; readonly reason: string }[];
    };
    readonly methods: readonly {
      readonly methodId: string;
      readonly role: string;
      readonly applicable: boolean;
      readonly notApplicableReason: string | null;
      /**
       * `L-042` (Option B, register §17.29): `basis` describes the arithmetic the individual method performed. An
       * enterprise-value method's label ends at enterprise value and states that the value is subject to the
       * published equity bridge (see `fundamentals.capitalStructure.equityBridge`), whose terms are conditional on
       * the filed capital structure. The label is never the whole conversion and must not be read as one; the
       * bridge block is the authoritative description of the subsequent adjustments.
       */
      readonly output: { readonly perShareLow: NumericObservationView; readonly perShareMid: NumericObservationView; readonly perShareHigh: NumericObservationView; readonly basis: string } | null;
    }[];
    readonly intrinsic: {
      readonly currency: string;
      readonly perShare: {
        readonly low: NumericObservationView;
        readonly mid: NumericObservationView;
        readonly high: NumericObservationView;
      };
      readonly spreadPct: NumericObservationView;
      readonly withheld: { readonly unmetInputs: readonly string[] } | null;
    } | null;
    readonly marginOfSafety: {
      readonly price: NumericObservationView;
      readonly priceAsOf: string | null;
      readonly priceBasis?: string;
      readonly quoteEvidence?: {
        readonly source: string;
        readonly issuerId: string;
        readonly securityId: string;
        readonly listingId: string;
        readonly identityMatch: 'MATCHED' | 'MISMATCHED' | null;
        readonly exchange: string;
        readonly exchangeSegment: string;
        readonly companyId: string;
        readonly providerSecurityId: string;
        readonly returnedCompanyId: string | null;
        readonly returnedExchange: string | null;
        readonly providerSymbol: string | null;
        readonly value: number | null;
        readonly currency: string | null;
        readonly asOf: string | null;
        readonly receivedAt: string | null;
        readonly evaluatedAt: string | null;
        readonly outcome: string;
        readonly qualityState: string | null;
        readonly freshness: string;
        readonly freshnessVerdict: string | null;
        readonly freshnessStatus: {
          readonly asOf: string | null;
          readonly evaluatedAt: string | null;
          readonly verdict: string | null;
          readonly freshness: string | null;
          readonly eligibleForUse: boolean | null;
          readonly staleConcessionActive: boolean | null;
          readonly suppressExecution: boolean | null;
          readonly timestampEvidence: string | null;
          readonly ageSeconds: number | null;
          readonly thresholdSeconds: number | null;
          readonly calendarMode: string | null;
          readonly calendarAssessment: string | null;
          readonly sessionState: string | null;
          readonly calendarVersion: string | null;
          readonly calendarDigest: string | null;
          readonly sessionCalendarDigest: string | null;
          readonly sessionOpenAt: string | null;
          readonly sessionCloseAt: string | null;
          readonly sessionCalendarId?: string | null;
          readonly sessionCalendarReviewedBy?: string | null;
          readonly sessionCalendarSource?: string | null;
        } | null;
        readonly providerQualification: string | null;
        readonly corporateActionTableVersion: string;
        readonly corporateActionCoverage: {
          readonly requiredFrom?: string;
          readonly issuerId: string;
          readonly securityId: string;
          readonly coveredFrom: string;
          readonly coveredThrough: string;
          readonly checkedAt: string;
          readonly sourceRef: string;
          readonly status: 'COMPLETE';
        } | null;
        readonly corporateActions: readonly { readonly actionId: string; readonly type: string; readonly effectiveDate: string; readonly perShareComparable: boolean; readonly adjustmentFactor: number | null; readonly factorBasis: string | null; readonly sourceRef: string }[];
        readonly adjustment: null;
        readonly provenance: { readonly sourceClassification: string | null; readonly dataVersion: string | null; readonly lineageHash: string | null; readonly vendorTier: string | null } | null;
        readonly eligibility: {
          readonly eligible: boolean;
          readonly policy: string;
          readonly maxAgeSeconds: number;
          readonly providerThresholdSeconds: number | null;
          readonly effectiveAgeLimitSeconds: number | null;
          readonly observedAgeSeconds: number | null;
          readonly refusal: string | null;
        };
      } | null;
      readonly mosVsMid: NumericObservationView;
      readonly mosVsLow: NumericObservationView;
      readonly band: string | null;
      readonly refusal: string | null;
    } | null;
    readonly sensitivity: readonly {
      readonly methodId: string;
      readonly baseWaccBps: number;
      readonly baseGrowthBps: number;
      readonly withheld?: { readonly presence: string; readonly reason: string; readonly note: string | null };
      readonly points: readonly {
        readonly waccBps: number;
        readonly growthBps: number;
        readonly value: number | null;
        readonly enterpriseValue?: number | null;
      }[];
    }[];
  };
  readonly risk: {
    readonly factors: readonly {
      readonly riskId: string;
      readonly category: string;
      readonly severity: number;
      readonly likelihood: number;
      readonly status: string;
      readonly statement: string;
    }[];
    readonly aggregate: NumericObservationView | null;
    /**
     * D-3 — per-dimension outcomes and aggregate completeness/disposition. Optional because the read
     * transport also serves payloads persisted before D-3, which carry no such block; a renderer must say
     * "not published" rather than assume a pass.
     */
    readonly evaluation?: {
      readonly dimensions: readonly {
        readonly dimensionId: string;
        readonly category: string;
        readonly status: string;
        readonly measurement: NumericObservationView | null;
        readonly threshold: string;
        readonly factorId: string | null;
        readonly unavailableInputs: readonly string[];
        readonly statement: string;
      }[];
      readonly counts: {
        readonly applicable: number;
        readonly evaluated: number;
        readonly passed: number;
        readonly concerns: number;
        readonly notEvaluable: number;
        readonly notApplicable: number;
      };
      readonly completeness: string;
      readonly disposition: string;
      readonly note: string;
    };
  };
  readonly dividends: {
    readonly verdict: string;
    readonly payoutRatio: NumericObservationView;
    readonly fcfCoverage: NumericObservationView;
    readonly netDebtToEbitda: NumericObservationView;
    readonly consecutiveYearsPaid: number;
    readonly conflict: string | null;
    readonly withheld: { readonly unmetInputs: readonly string[] } | null;
  };
  readonly moat: {
    readonly classification: string;
    readonly roicWaccSpread: {
      readonly spread: NumericObservationView;
      readonly consecutiveYearsPositive: number;
    };
    readonly withheld: { readonly unmetInputs: readonly string[] } | null;
  };
  readonly confidence: {
    readonly dataConfidence: number;
    readonly modelConfidence: number;
    readonly combined: number;
    /** The caps applied after the weighted combination, in the order the policy applied them. */
    readonly caps?: readonly string[];
    /**
     * `L-034` — caps the design requires and the policy leaves unquantified. They are declared here and are NOT
     * part of `caps`, because no penalty was applied. Absent on versions written before the declaration existed.
     */
    readonly assumptionCaps?: readonly AssumptionCapView[];
    readonly formula?: string;
  };
  readonly assumptions: {
    readonly discountRate: {
      readonly value: number;
      readonly basis: string;
      readonly components?: Readonly<Record<string, number>>;
    } | null;
    readonly terminalGrowth: number | null;
    readonly forecastHorizonYears: number | null;
    readonly policyVersion: string;
    readonly methodSpecific?: readonly {
      readonly methodId: string;
      readonly assumptions: Readonly<Record<string, string | number>>;
    }[];
  };
  /**
   * IID-6 read-model addition. The transport has always sent the whole canonical payload; these members were
   * simply not declared on the client type, so the surface could not render the fundamentals it was already
   * receiving. Declaring them is a UI-side view-model change: no route, projection or server value changed.
   */
  readonly fundamentals?: {
    readonly annual: readonly {
      readonly periodEnd?: string;
      readonly periodStart?: string;
      readonly basis?: string;
      readonly values?: Readonly<Record<string, NumericObservationView>>;
      readonly derived?: Readonly<Record<string, NumericObservationView>>;
      readonly withheld?: readonly DerivationWithholdingView[];
    }[];
    readonly quarterly?: readonly {
      readonly periodEnd?: string;
      readonly values?: Readonly<Record<string, NumericObservationView>>;
      readonly withheld?: readonly DerivationWithholdingView[];
    }[];
    readonly ttm?: { readonly periodEnd?: string; readonly values?: Readonly<Record<string, NumericObservationView>> } | null;
    readonly trends?: Readonly<Record<string, NumericObservationView | string | number | null>>;
    readonly capitalStructure?: Readonly<
      Record<string, NumericObservationView | string | number | null | EquityBridgeView>
    > & {
      /** `L-036` — stated treatment and provenance for the associates/JV term. Absent before the disclosure. */
      readonly equityBridge?: EquityBridgeView;
    };
  };
  readonly sectorReferenceView: {
    readonly evidenceClass: string;
    readonly sectorRefId: string;
    readonly engineVerdict: string | null;
    readonly composite: number | null;
    readonly note: string;
  };
  readonly evidence: readonly {
    readonly evidenceId: string;
    readonly claim: string;
    readonly supports: readonly string[];
    readonly source: { readonly kind: string; readonly ref: string; readonly filedAt?: string };
    readonly observationRefs: readonly string[];
  }[];
  readonly limitations: readonly string[];
  readonly disclosure: {
    readonly decisionSupportOnly: boolean;
    readonly noTradeExecution: boolean;
    readonly nonProduction: boolean;
  };
}

/** Non-canonical review metadata; the stored assessment payload is never rewritten to carry it. */
export interface AssessmentReviewView {
  readonly annual?: readonly {
    readonly periodEnd?: string | null;
    readonly withheld?: readonly DerivationWithholdingView[];
  }[];
  readonly quarterly?: readonly {
    readonly periodEnd?: string | null;
    readonly withheld?: readonly DerivationWithholdingView[];
  }[];
  readonly marginOfSafety?: { readonly refusal: string | null };
}

export interface AssessmentEnvelope {
  readonly status: 'OK';
  readonly reportType: string;
  readonly scope: {
    readonly scopeToken: string;
    readonly reportKey: string;
    readonly chainRootReportId: string;
    readonly versionCount: number;
  };
  readonly version: AssessmentVersionView;
  readonly versions: readonly AssessmentVersionView[];
  readonly assessment: CompanyAssessmentView;
  readonly review?: AssessmentReviewView;
  readonly disclosures: {
    readonly decisionSupportOnly: boolean;
    readonly noTradeExecution: boolean;
    readonly nonProduction: boolean;
    readonly datasetNotice: string;
  };
  readonly limitations: readonly string[];
}

/* --------------------------------------------------------------------- failures */

export type AssessmentUnavailableReason =
  | 'scope-invalid'
  | 'not-found'
  | 'owner-context-unavailable'
  | 'persistence-unavailable'
  | 'integrity-failure'
  | 'unrecognised';

export class AssessmentUnavailableError extends Error {
  constructor(readonly reason: AssessmentUnavailableReason, readonly status: number) {
    super(ASSESSMENT_UNAVAILABLE_COPY[reason]);
    this.name = 'AssessmentUnavailableError';
  }
}

/** Fixed copy per reason. Nothing here interpolates a server string. */
export const ASSESSMENT_UNAVAILABLE_COPY: Readonly<Record<AssessmentUnavailableReason, string>> = Object.freeze({
  'scope-invalid': 'That issuer identifier is not an admissible investment scope, so nothing was read.',
  'not-found': 'No stored assessment exists for this issuer. Assessments are produced by the operator CLI.',
  'owner-context-unavailable': 'Ownership is not established on this server, so no assessment can be read.',
  'persistence-unavailable': 'The governed persistence boundary is unavailable. Nothing was read or written.',
  'integrity-failure':
    'Stored investment artifacts failed validation and were withheld. A partially validated history is never shown.',
  unrecognised: 'The assessment could not be read because the response was not recognised.',
});

function reasonOf(status: number, payload: unknown): AssessmentUnavailableReason {
  const record = typeof payload === 'object' && payload !== null ? (payload as Record<string, unknown>) : {};
  const code = typeof record.error === 'string' ? record.error : '';
  if (code === 'owner-context-unavailable') return 'owner-context-unavailable';
  if (code === 'investment-persistence-unavailable') return 'persistence-unavailable';
  if (code === 'investment-artifact-integrity-failure') return 'integrity-failure';
  if (code === 'investment-scope-invalid') return 'scope-invalid';
  if (code === 'investment-artifact-not-found') return 'not-found';
  if (status === 400) return 'scope-invalid';
  if (status === 404) return 'not-found';
  if (status === 503) return 'persistence-unavailable';
  return 'unrecognised';
}

/**
 * A response is only usable when it carries every section the view renders.
 *
 * An envelope missing a section is an error rather than a page with a hole: a sparse assessment view would
 * be indistinguishable from an assessment that genuinely has no evidence, and that distinction matters.
 */
function assertEnvelope(payload: unknown): AssessmentEnvelope {
  const record = typeof payload === 'object' && payload !== null ? (payload as Record<string, unknown>) : null;
  const assessment = record?.assessment as Record<string, unknown> | undefined;
  const shapeOk =
    record !== null &&
    record.status === 'OK' &&
    typeof record.scope === 'object' &&
    record.scope !== null &&
    typeof record.version === 'object' &&
    record.version !== null &&
    Array.isArray(record.versions) &&
    Array.isArray(record.limitations) &&
    typeof assessment === 'object' &&
    assessment !== null &&
    typeof assessment.subject === 'object' &&
    typeof assessment.completeness === 'object' &&
    typeof assessment.quality === 'object' &&
    typeof assessment.valuation === 'object' &&
    typeof assessment.risk === 'object' &&
    typeof assessment.dividends === 'object' &&
    typeof assessment.moat === 'object' &&
    Array.isArray(assessment.evidence) &&
    typeof assessment.disclosure === 'object';
  if (!shapeOk) throw new AssessmentUnavailableError('unrecognised', 200);
  return payload as AssessmentEnvelope;
}

async function readPayload(response: Response): Promise<unknown> {
  const text = await response.text();
  if (text.trim() === '') return null;
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return null;
  }
}

/** Read one issuer's assessment chain head, or one version of it. GET only. */
export async function fetchCompanyAssessment(
  issuerId: string,
  reportId?: string,
): Promise<AssessmentEnvelope> {
  const url =
    reportId === undefined
      ? INVESTMENT_ASSESSMENT_ROUTES.company(issuerId)
      : INVESTMENT_ASSESSMENT_ROUTES.version(issuerId, reportId);
  const response = await fetch(url, {
    method: 'GET',
    headers: { accept: 'application/json' },
    credentials: 'same-origin',
  });
  const payload = await readPayload(response);
  if (!response.ok) throw new AssessmentUnavailableError(reasonOf(response.status, payload), response.status);
  return assertEnvelope(payload);
}

/* ---------------------------------------------------------------- limitation copy */

/**
 * Limitation disclosures rendered beside every assessment.
 *
 * These mirror the single authoritative register
 * (`docs/integration/IIPS_V3_IID_LIMITATION_AND_COVERAGE_REGISTER_2026-11-06.md`) and are deliberately
 * short: the register is the record, this is the notice. `investment.test.ts` asserts this list matches the
 * identifier list the server sends, so a new limitation cannot be added to one side only.
 *
 * **Two of these notices carry a COUNT, and a count can go stale.** `L-002` said "20 XBRL tags" after the V2
 * associates/JV work had taken `XBRL_TAG_MAP` to 22, so the assessment page told the reader 20 while the
 * coverage page — reading the same code — told them 22 (defect A,
 * `evidence/real-issuer/HEAD-REVALIDATION-INFOSYS-2026-11-12/findings/A-STALE-LIMITATION-COUNTS.md`). This module is
 * presentation-only and imports nothing from `iips-platform`, so the number cannot be derived here without
 * breaking that boundary; it is corrected and then PINNED instead — `server/investment/cli/rivHeadRevalidation.test.ts`
 * reads this file and fails if the stated count and `Object.keys(XBRL_TAG_MAP).length` disagree. Change the map
 * and this notice must change with it.
 *
 * `L-009` is a known stale notice and is deliberately NOT reworded here: its text mirrors the register's §2
 * short title, and restating it means restating the register, which is the register owner's act. Recorded under
 * defect A in the same bundle (the register overlay flags `L-009` as superseded by the real-issuer work without
 * editing the append-only §2 entry).
 */
export const LIMITATION_DISCLOSURES: readonly { readonly id: string; readonly text: string }[] = Object.freeze([
  { id: 'L-001', text: '3 of 13 sectors are measured; 10 remain outstanding in the frozen sector engines.' },
  { id: 'L-002', text: '22 XBRL tags are mapped; tags outside that set are visible gaps, not silent zeros.' },
  { id: 'L-003', text: 'The derivation set is closed at 8 items; anything else is reported as not computable.' },
  { id: 'L-004', text: 'The reference dataset is synthetic: it validates mechanics, never a company.' },
  { id: 'L-005', text: 'Bank dividends are withheld (NET_DEBT_TO_EBITDA_UNAVAILABLE) pending a bank-specific policy.' },
  { id: 'L-006', text: 'Restricted cash is NOT_COMPUTABLE: the schema has no such line item.' },
  { id: 'L-007', text: 'The dilution proxy is capped at 0.98; it is not observed dilution.' },
  { id: 'L-008', text: 'SOTP is not implemented (METHOD_NOT_IMPLEMENTED_IN_ENGINE_V1); no segment values are manufactured.' },
  { id: 'L-009', text: 'No real issuer has been assessed through this pipeline; demonstrations use synthetic data.' },
  { id: 'L-010', text: 'Chains are located by bounded scan: the persistence boundary exposes no find-by-chain operation.' },
  { id: 'L-011', text: 'Two scope namespaces exist: the chain scope (co:/hd:/hc:/icr:) and the payload subject scope.' },
  { id: 'L-012', text: 'The chain root report id stands in for the store-internal chain identifier.' },
  { id: 'L-013', text: 'Idempotency is decided against the chain head only, not against every historical version.' },
]);
