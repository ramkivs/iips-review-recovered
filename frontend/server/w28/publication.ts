import { sanitizeForPublication, type CoverageSummary, type HoldingCoverageResult, type PrioritisedGapReport, type RegistrySnapshot } from './coverageMeasurement';

const PUBLIC_SCOPE_NOTE =
  'Only the explicitly selected portfolio is measured. This is not a statement about all owner holdings unless the captured listing established a single-portfolio population.';

function safeIsoDate(value: string | null | undefined): string | null {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{3})?Z$/.test(value)) return null;
  const parsed = Date.parse(value);
  const canonical = Number.isFinite(parsed) ? new Date(parsed).toISOString() : '';
  return canonical === value || canonical.replace('.000Z', 'Z') === value ? value : null;
}

function safeHash(value: string, length: number): string | null {
  return new RegExp(`^[a-f0-9]{${length}}$`, 'i').test(value) ? value.toLowerCase() : null;
}

function safeCount(value: number | null): number {
  return typeof value === 'number' && Number.isSafeInteger(value) && value >= 0 ? value : 0;
}

const PUBLIC_CAPTURE_OUTCOMES = new Set([
  'CONSISTENT_CAPTURE', 'CONFIGURATION_INVALID', 'IPC_CONNECTION_FAILURE',
  'BINDING_OR_AUTHORIZATION_REFUSAL', 'AMBIGUOUS_OR_MISSING_PORTFOLIO',
  'INCONSISTENT_READ', 'PROTOCOL_CAPABILITY_UNAVAILABLE', 'INTERNAL_ERROR',
]);

const PUBLIC_COVERAGE_REASONS = [
  'EXACT_QUALIFIED_MATCH', 'MISSING_PERSISTED_ISIN', 'UNSUPPORTED_EXCHANGE', 'IDENTITY_NOT_RESOLVED',
  'AMBIGUOUS_IDENTITY', 'COMPANY_IDENTITY_MISMATCH', 'AMBIGUOUS_REGISTRY_LISTING',
  'MISSING_P04_CORRESPONDENCE', 'NO_PROVIDER_ROW', 'PROPOSED_MAPPING_NOT_QUALIFIED',
  'NO_QUALIFIED_MAPPING', 'NO_QUALIFIED_MAPPING_EVIDENCE_LIMITED',
] as const;
const PUBLIC_REASON_SET: ReadonlySet<string> = new Set(PUBLIC_COVERAGE_REASONS);

function safePercentage(value: number): number {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0 && value <= 100
    ? Math.round(value * 100) / 100
    : 0;
}

function publicSummary(summary: CoverageSummary): Record<string, unknown> {
  const unresolvedReasons: Record<string, number> = {};
  for (const reason of PUBLIC_COVERAGE_REASONS) unresolvedReasons[reason] = safeCount(summary.unresolvedReasons[reason] ?? 0);
  return {
    totalHoldings: safeCount(summary.totalHoldings),
    activeHoldings: safeCount(summary.activeHoldings),
    inactiveHoldings: safeCount(summary.inactiveHoldings),
    holdingsWithCompletePersistedIdentity: safeCount(summary.holdingsWithCompletePersistedIdentity),
    holdingsWithExactRegistryMatch: safeCount(summary.holdingsWithExactRegistryMatch),
    holdingsWithQualifiedMappings: safeCount(summary.holdingsWithQualifiedMappings),
    holdingsWithProposedOnly: safeCount(summary.holdingsWithProposedOnly),
    unresolvedHoldings: safeCount(summary.unresolvedHoldings),
    missingIdentityCount: safeCount(summary.missingIdentityCount),
    coveragePercentage: safePercentage(summary.coveragePercentage),
    unresolvedReasons,
    exactRegistryCoveragePercentage: safePercentage(summary.exactRegistryCoveragePercentage),
    qualifiedCoveragePercentage: safePercentage(summary.qualifiedCoveragePercentage),
  };
}

function publicGaps(gaps: PrioritisedGapReport): Record<string, unknown> {
  const entries = gaps.gaps.flatMap((gap) => PUBLIC_REASON_SET.has(gap.reason)
    ? [{ reason: gap.reason, count: safeCount(gap.count), percentage: safePercentage(gap.percentage), description: `Coverage category: ${gap.reason}.` }]
    : []);
  const topGapReason = gaps.topGapReason !== null && PUBLIC_REASON_SET.has(gaps.topGapReason) ? gaps.topGapReason : null;
  return { gaps: entries, topGapReason };
}

function publicRegistry(
  registry: RegistrySnapshot & { readonly generatedAt?: string | null; readonly qualifiedCount?: number },
  installedIpdPackageCommit: string,
  measurementTime: string,
): Record<string, unknown> {
  const manifestCommittedAt = safeIsoDate(registry.manifestCommittedAt);
  const manifestAgeMs = manifestCommittedAt
    ? Date.parse(measurementTime) - Date.parse(manifestCommittedAt)
    : Number.NaN;
  const manifestAgeDays = Number.isFinite(manifestAgeMs) && manifestAgeMs >= 0
    ? Math.floor(manifestAgeMs / 86_400_000)
    : null;
  return {
    sourceClass: 'HISTORICAL_IPD_QUALIFICATION_MANIFEST',
    manifestCommit: safeHash(registry.manifestCommit, 40),
    pipelineCommit: safeHash(registry.pipelineCommit, 40),
    manifestSha256: safeHash(registry.manifestSha256, 64),
    qualifiedCount: registry.qualifiedRegistry.size,
    registryVersion: /^([a-f0-9]{7,40})@qualified-\d+$/i.test(registry.registryVersion) ? registry.registryVersion : 'UNVERIFIED_HISTORICAL_SNAPSHOT',
    generatedAt: safeIsoDate(registry.generatedAt),
    manifestCommittedAt,
    manifestAgeDaysAtMeasurement: manifestAgeDays,
    installedIrrIpdPackageCommit: safeHash(installedIpdPackageCommit, 40),
    installedRuntimeRegistryComparison: 'NOT_ESTABLISHED',
    limitation:
      'This historical manifest is not evidence that the currently installed IPD runtime has identical registry contents. The installed package pin exposes mapping semantics, but no runtime registry snapshot was captured for comparison.',
  };
}

export function buildPublicCoverageSummary(input: {
  readonly generatedAt: string;
  readonly registry: RegistrySnapshot & { readonly generatedAt?: string | null; readonly qualifiedCount?: number };
  readonly installedIpdPackageCommit: string;
  readonly captureOutcome: string;
  readonly captureAttempts: number;
  readonly listedPortfolioCount: number;
  readonly totalHoldings: number;
  readonly activeHoldings: number;
  readonly inactiveHoldings: number;
  readonly summary: CoverageSummary;
  readonly gaps: PrioritisedGapReport;
  readonly results: readonly HoldingCoverageResult[];
}): Record<string, unknown> {
  const rows = sanitizeForPublication(input.results);
  return {
    schema: 'iips.w28.coverage-summary-public/v2',
    publicationStatus: 'CANDIDATE_REQUIRES_MANUAL_REVIEW',
    generatedAt: safeIsoDate(input.generatedAt),
    registrySnapshot: publicRegistry(input.registry, input.installedIpdPackageCommit, input.generatedAt),
    scope: {
      selectedPortfolioCount: 1,
      listedPortfolioCount: safeCount(input.listedPortfolioCount),
      totalHoldings: safeCount(input.totalHoldings),
      activeHoldings: safeCount(input.activeHoldings),
      inactiveHoldings: safeCount(input.inactiveHoldings),
      note: PUBLIC_SCOPE_NOTE,
      exactPortfolioRevisionAndProvenance: 'RETAINED_OWNER_LOCAL_ONLY',
    },
    capture: {
      outcome: PUBLIC_CAPTURE_OUTCOMES.has(input.captureOutcome) ? input.captureOutcome : 'INTERNAL_ERROR',
      attempts: safeCount(input.captureAttempts),
      readOnly: true,
      ownerLocalExactCapture: 'RETAINED_ON_CAPTURE_HOST',
    },
    measurement: {
      identityMappingOnly: true,
      noQuoteRequestsMade: true,
      summary: publicSummary(input.summary),
      gaps: publicGaps(input.gaps),
      results: rows,
    },
    privacy: {
      rawIdentifiersPublished: false,
      portfolioIdsPublished: false,
      provenanceDigestsPublished: false,
      ownerLocalPathsPublished: false,
      reasonDetailsAllowlisted: true,
    },
  };
}

export function buildPublicBlockerSummary(input: {
  readonly generatedAt: string;
  readonly registry: RegistrySnapshot & { readonly generatedAt?: string | null; readonly qualifiedCount?: number };
  readonly installedIpdPackageCommit: string;
  readonly outcome: string;
  readonly exitCode: number;
  readonly attemptCount: number;
  readonly configurationProblemCount: number;
}): Record<string, unknown> {
  return {
    schema: 'iips.w28.coverage-blocked-public/v2',
    publicationStatus: 'BLOCKED_NO_MEASUREMENT',
    generatedAt: safeIsoDate(input.generatedAt),
    registrySnapshot: publicRegistry(input.registry, input.installedIpdPackageCommit, input.generatedAt),
    capture: {
      attempted: true,
      outcome: PUBLIC_CAPTURE_OUTCOMES.has(input.outcome) ? input.outcome : 'INTERNAL_ERROR',
      reasonCode: 'CAPTURE_NOT_ACCEPTED',
      exitCode: Number.isSafeInteger(input.exitCode) ? input.exitCode : 70,
      attempts: safeCount(input.attemptCount),
      configurationProblemsCount: safeCount(input.configurationProblemCount),
      exactCapture: 'NOT_AVAILABLE',
    },
    measurement: null,
    note: 'No holdings measurement was produced because the bounded owner-local capture did not complete consistently.',
    privacy: {
      rawIdentifiersPublished: false,
      portfolioIdsPublished: false,
      provenanceDigestsPublished: false,
      ownerLocalPathsPublished: false,
      captureMessagesPublished: false,
    },
  };
}
