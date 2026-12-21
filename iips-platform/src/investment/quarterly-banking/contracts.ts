/**
 * Reserved quarterly Banking request shape. No qualification or production route.
 *
 * Every field is an untrusted claim until a future governed producer and validator
 * exist. Decimal strings preserve the producer's exact representation; this module
 * does not parse or validate them. Merely conforming to this type is not evidence.
 */
export const QUARTERLY_BANKING_SCHEMA = 'quarterly-banking-request/0.1.0' as const;

export interface QuarterlyBankingLeafClaim {
  readonly field: string;
  readonly valueDecimal: string;
  readonly unit: string;
  readonly basis: string;
  readonly issuerId: string;
  readonly statementScope: 'STANDALONE';
  readonly periodEnd: string;
  readonly snapshotVersion: string;
  readonly sourceRef: string;
  readonly sourceSha256: string;
  readonly sourcePublishedDate: string;
  readonly cellLocator: string;
  readonly disclosureEvidenceRef: string;
  readonly permissionEvidenceRef: string;
}

export interface QuarterlyBankingRequestClaim {
  readonly schema: typeof QUARTERLY_BANKING_SCHEMA;
  readonly asOfEodDate: string;
  readonly portfolioId: string;
  readonly portfolioRevision: number;
  readonly holdingIndex: number;
  readonly securityId: string;
  readonly issuerId: string;
  readonly periodType: 'QUARTER';
  readonly statementScope: 'STANDALONE';
  readonly periodStart: string;
  readonly periodEnd: string;
  readonly snapshotVersion: string;
  readonly snapshotSha256: string;
  readonly snapshotPublishedDate: string;
  readonly leaves: readonly QuarterlyBankingLeafClaim[];
}

export interface QuarterlyBankingDisabled {
  readonly state: 'WITHHELD';
  readonly code: 'QUARTERLY_PATH_DISABLED';
  readonly detail: string;
}
