/**
 * IID-0 — dataset manifest and identity.
 *
 * `datasetVersion` IS the content digest. The import timestamp is recorded but excluded from identity,
 * so re-importing identical content does not mint a new dataset version (design of record Part II §R-7).
 */
import type { IssuerRecord } from './types';
import { canonicalize, digestOf, sha256Hex } from './canonical';
import { itemsPermittedBy, type DatasetSchema } from '../contracts/lineItems';
import type { SectorName } from '../contracts/operatingMetrics';
import {
  AuthorizationReferenceError,
  assertAuthorizationReferences,
  assertAuthorizationReferencesAgree,
  authorizationBasisOf,
  type AuthorizationReference,
} from './authorizationRecords';

/** Legacy (V1) schema identifier. V2 is additive and is selected per build — see `DatasetSchema`. */
export const DATASET_SCHEMA = 'IIPS_INVESTMENT_FUNDAMENTALS_V1' as const;

/** Explicit, auditable statement of what identity covers. */
export const DIGEST_SCOPE = Object.freeze({
  included: Object.freeze([
    'issuers',
    'securities',
    'listings',
    'periods',
    'prices',
    'corporateActions',
    'operatingMetrics',
    'issues',
  ]),
  excluded: Object.freeze([
    'lastImportAt',
    'importRunId',
    'inputFileNames',
    'fileOrder',
    'fileMtimes',
    'elapsedMillis',
  ]),
});

export interface DatasetCoverage {
  readonly issuers: number;
  readonly securities: number;
  readonly listings: number;
  readonly annualPeriods: number;
  readonly quarterlyPeriods: number;
  readonly earliestPeriodEnd: string | null;
  readonly latestPeriodEnd: string | null;
  readonly operatingMetricRecords: number;
  readonly corporateActions: number;
  readonly prices: number;
}

/**
 * HOW THE OPERATOR ASSERTED THE RIGHTS TO THIS DATASET.
 *
 * A dataset is not permitted merely because it exists on the disk. `licence` is free text a
 * caller writes; `provider` is a label; neither is evidence of a right to use, retain or
 * redistribute the data. So the rights state is DECLARED EXPLICITLY and carries its own basis.
 *
 * The three states are deliberately unequal:
 *
 * - `SYNTHETIC` — the content is not real-world data. No rights question arises.
 * - `OPERATOR_ASSERTED` — the operator has stated that the use is within their authority, and
 *   has given the basis for that statement. This is the operator's own attestation, recorded so
 *   it can be audited; it is NOT an independent verification and it does not assert that any
 *   third party's rights were checked.
 * - `UNKNOWN` — no rights evidence was supplied. The dataset may be real and permitted, or real
 *   and not; nothing here says which. This is the DEFAULT, and it is the fail-closed state.
 *
 * `OPERATOR_ASSERTED` is deliberately not named "approved": an approval is a review somebody
 * performed, and no such review is recorded by the ingestion path.
 */
export const SOURCE_RIGHTS_STATES = ['SYNTHETIC', 'OPERATOR_ASSERTED', 'UNKNOWN'] as const;
export type SourceRightsState = (typeof SOURCE_RIGHTS_STATES)[number];

/**
 * The declaration itself. `basis` names where the operator's statement comes from (for example a
 * terms URL or a named agreement). An empty basis is not a statement of rights: it is the same
 * as `UNKNOWN`, and is rejected by `assertSourceRights`.
 */
export interface SourceRightsDeclaration {
  readonly state: SourceRightsState;
  /** Why the operator holds the right. Required and non-empty for `OPERATOR_ASSERTED`. */
  readonly basis: string;
  /** Free-text note, for example the exact terms consulted. Empty is fine. */
  readonly note: string;
  /**
   * `W05` — the operator's decision records this declaration cites, each pinned by the SHA-256 of its bytes.
   *
   * OPTIONAL and normally ABSENT. A declaration without it is exactly the declaration that existed before the
   * member did, and serialises to the same bytes. Only `OPERATOR_ASSERTED` may carry it: a cited record is the
   * operator's own declaration, so citing one does not change the state, and the dataset class is decided by the
   * state alone. It is checked, not trusted: see `assertAuthorizationReferences`.
   */
  readonly authorizationReferences?: readonly AuthorizationReference[];
}

/** One input file a bundle contributed, with the digest of the exact bytes the run consumed. */
export interface DatasetInputFile {
  /** Path relative to the bundle's input directory. */
  readonly name: string;
  readonly sha256: string;
}

/**
 * WHICH BUNDLE A DATASET WAS BUILT FROM (`S3-D2`).
 *
 * A dataset assembled from several input bundles must say so, per bundle, or the operator cannot later tell
 * three admitted issuers from one — which is exactly how sequential single-bundle ingestion silently reduced a
 * dataset to its last issuer. Each entry records the directory read, a digest over the files that run actually
 * consumed, and the issuers and sectors that bundle contributed.
 *
 * `inputDigest` covers only the files the ingestion path reads. It is computed from those bytes, never taken on
 * trust from a bundle's own evidence manifest, so it cannot claim a provenance the run did not consume.
 *
 * This is AUDIT metadata, not identity. `DIGEST_SCOPE.excluded` already excludes `inputFileNames`, and the same
 * reasoning applies here: where a dataset came from is not part of what it says. Recording provenance therefore
 * cannot mint a new `datasetVersion` for unchanged content, and two runs over the same content share one identity
 * whichever directories they were read from.
 */
export interface DatasetInputProvenance {
  /** The input directory this bundle was read from, as resolved by the run. */
  readonly inputDir: string;
  /** `sha256:<hex>` over the canonical list of `files` — this bundle's input-side identity. */
  readonly inputDigest: string;
  readonly files: readonly DatasetInputFile[];
  /** The issuers this bundle contributed, in roster order. */
  readonly issuerIds: readonly string[];
  /** The canonical sectors those issuers declared. */
  readonly sectors: readonly SectorName[];
}

export interface DatasetManifest {
  readonly datasetSchema: DatasetSchema;
  /** Identity. Equal to `contentDigest`; carries no timestamp. */
  readonly datasetVersion: string;
  readonly contentDigest: string;
  readonly provider: string;
  readonly licence: string;
  /**
   * The operator's rights declaration for this dataset.
   *
   * OPTIONAL on the wire, so a dataset written before this field existed still reads. It is
   * ABSENT-equals-`UNKNOWN`: an older manifest carries no rights evidence, and an older manifest
   * is therefore not permitted evidence of anything.
   */
  readonly sourceRights?: SourceRightsDeclaration;
  /**
   * The input bundles this dataset was assembled from (`S3-D2`).
   *
   * OPTIONAL on the wire, exactly like `sourceRights`: a dataset written before this field existed still reads,
   * and an absent value means the run recorded no per-bundle provenance. It is populated only when a run consumed
   * more than one input bundle. A single-bundle run leaves it absent on purpose — its provenance is already stated
   * by `sourceRights.basis`, which names the directory read, and omitting the field keeps a single-bundle manifest
   * byte-identical to the manifests already committed as evidence.
   *
   * Audit metadata, never identity: `datasetVersion` does not cover it (see `DatasetInputProvenance`).
   */
  readonly inputs?: readonly DatasetInputProvenance[];
  readonly dataAsOf: string | null;
  readonly knownAsOf: string | null;
  /** Recorded for audit only — NOT part of identity. */
  readonly lastImportAt: string;
  readonly importRunId: string;
  readonly quality: 'good' | 'stale' | 'partial' | 'unavailable';
  readonly completenessPct: number;
  readonly coverage: DatasetCoverage;
  readonly digestScope: { readonly included: readonly string[]; readonly excluded: readonly string[] };
  readonly bankingV3EvidenceSchema?: 'iips.banking-v3-evidence/v1';
  /** Relative path → sha256 of the exact bytes written, for tamper detection. */
  readonly files: Readonly<Record<string, string>>;
}

export interface DigestableContent {
  readonly issuers: readonly IssuerRecord[];
  readonly securities: readonly unknown[];
  readonly listings: readonly unknown[];
  readonly periods: readonly unknown[];
  readonly prices: readonly unknown[];
  readonly corporateActions: readonly unknown[];
  readonly operatingMetrics: readonly unknown[];
  readonly issues: readonly unknown[];
  readonly bankingV3Evidence?: readonly unknown[];
}

/**
 * Validate a rights declaration. A declaration that claims `OPERATOR_ASSERTED` without a basis
 * is REFUSED rather than downgraded, because silently downgrading it would hide a malformed
 * declaration behind a plausible-looking one.
 *
 * An absent declaration is `UNKNOWN`. That is the whole point: a dataset that says nothing about
 * its rights says nothing, and nothing is not permission.
 */
export function assertSourceRights(declaration: SourceRightsDeclaration | undefined | null): SourceRightsDeclaration {
  if (declaration === undefined || declaration === null) {
    return { state: 'UNKNOWN', basis: '', note: 'no rights declaration was supplied with this dataset' };
  }
  const state = declaration.state;
  if (!SOURCE_RIGHTS_STATES.includes(state)) {
    throw new Error(
      `source rights state must be one of ${SOURCE_RIGHTS_STATES.join(', ')}, received "${String(state)}"`,
    );
  }
  const basis = typeof declaration.basis === 'string' ? declaration.basis.trim() : '';
  if (state === 'OPERATOR_ASSERTED' && basis.length === 0) {
    throw new Error(
      'a source rights declaration of OPERATOR_ASSERTED must state the basis on which the operator holds the right',
    );
  }
  const validated = {
    state,
    basis: state === 'OPERATOR_ASSERTED' ? basis : '',
    note: typeof declaration.note === 'string' ? declaration.note : '',
  };
  // `W05`. A declaration that cites no record is returned exactly as before. `undefined` is "not cited"; any
  // other value, `null` and `[]` included, is a citation and is checked. It is refused, never dropped: a
  // manifest that cites a record this build cannot confirm must not read as an ordinary declaration.
  const cited: unknown = (declaration as { authorizationReferences?: unknown }).authorizationReferences;
  if (cited === undefined) return validated;
  if (state !== 'OPERATOR_ASSERTED') {
    throw new AuthorizationReferenceError(
      'REFERENCE_INVALID',
      `only an OPERATOR_ASSERTED declaration may cite an authorization record; this one is ${state}`,
    );
  }
  const authorizationReferences = assertAuthorizationReferences(cited);
  const expectedBasis = authorizationBasisOf(authorizationReferences);
  if (basis !== expectedBasis) {
    throw new AuthorizationReferenceError(
      'REFERENCE_INVALID',
      `a declaration that cites authorization records must state exactly them as its basis; expected "${expectedBasis}", found "${basis}"`,
    );
  }
  return { ...validated, authorizationReferences };
}

/**
 * The rights declaration of a manifest, defaulted to `UNKNOWN` when absent.
 *
 * `W05`. When the declaration cites authorization records and the manifest is given with its dataset version,
 * the references must also AGREE with the manifest that carries them (`assertAuthorizationReferencesAgree`): a
 * reference copied onto another dataset is refused here. Every reader that classifies or serves a dataset passes
 * the manifest it read, so every reader makes this check.
 */
export function sourceRightsOf(
  manifest: Pick<DatasetManifest, 'sourceRights'> & Partial<Pick<DatasetManifest, 'datasetVersion' | 'inputs'>>,
): SourceRightsDeclaration {
  const declaration = assertSourceRights(manifest.sourceRights);
  if (declaration.authorizationReferences !== undefined && manifest.datasetVersion !== undefined) {
    assertAuthorizationReferencesAgree(declaration.authorizationReferences, {
      datasetVersion: manifest.datasetVersion,
      ...(manifest.inputs === undefined ? {} : { inputs: manifest.inputs }),
    });
  }
  return declaration;
}

/** Content digest over the included members only. Deterministic and order-insensitive per member set. */
export function computeContentDigest(content: DigestableContent): string {
  const scoped: Record<string, unknown> = {};
  for (const key of DIGEST_SCOPE.included) {
    const value = (content as unknown as Record<string, unknown>)[key];
    scoped[key] = Array.isArray(value) ? sortForDigest(value) : value;
  }
  if (content.bankingV3Evidence !== undefined) scoped.bankingV3Evidence = sortForDigest(content.bankingV3Evidence);
  return digestOf(scoped);
}

/** Sort records by their canonical form so input ordering cannot change identity. */
function sortForDigest(values: readonly unknown[]): readonly string[] {
  return values.map((value) => canonicalize(value)).sort();
}

export function buildManifest(
  content: DigestableContent,
  options: {
    readonly provider: string;
    readonly licence: string;
    readonly now: string;
    readonly importRunId: string;
    readonly files: Readonly<Record<string, string>>;
    readonly quality?: DatasetManifest['quality'];
    /** Declared dataset schema for this build. Defaults to the legacy V1 identifier, so existing datasets do not move. */
    readonly datasetSchema?: DatasetSchema;
    /**
     * The operator's rights declaration. Omitted means `UNKNOWN` — a dataset written without it
     * carries no rights evidence, and the classification downstream reflects exactly that.
     */
    readonly sourceRights?: SourceRightsDeclaration;
    /**
     * Per-bundle provenance for a multi-input run (`S3-D2`). Omitted or empty means none is recorded, and the
     * `inputs` key is then left out of the manifest entirely.
     */
    readonly inputProvenance?: readonly DatasetInputProvenance[];
  },
): DatasetManifest {
  const contentDigest = computeContentDigest(content);
  const periods = content.periods as readonly { period: { periodType: string; periodEnd: string } }[];
  const annual = periods.filter((p) => p.period.periodType === 'ANNUAL').length;
  const quarterly = periods.filter((p) => p.period.periodType === 'QUARTER').length;
  const periodEnds = periods.map((p) => p.period.periodEnd).sort();
  const coverage: DatasetCoverage = {
    issuers: content.issuers.length,
    securities: content.securities.length,
    listings: content.listings.length,
    annualPeriods: annual,
    quarterlyPeriods: quarterly,
    earliestPeriodEnd: periodEnds.length > 0 ? periodEnds[0]! : null,
    latestPeriodEnd: periodEnds.length > 0 ? periodEnds[periodEnds.length - 1]! : null,
    operatingMetricRecords: content.operatingMetrics.length,
    corporateActions: content.corporateActions.length,
    prices: content.prices.length,
  };
  const dataAsOf = coverage.latestPeriodEnd;
  const knownAsOf = periodEnds.length > 0 ? options.now : null;
  const errorCount = (content.issues as readonly { severity: string }[]).filter(
    (issue) => issue.severity === 'ERROR',
  ).length;
  // The rights declaration is validated, never inferred: an invalid declaration throws here rather than
  // reaching a reader as a plausible-looking class. `W05`: a citation must also fit THIS manifest, so the writer
  // cannot produce a manifest that every reader would refuse.
  const sourceRights = assertSourceRights(options.sourceRights);
  if (sourceRights.authorizationReferences !== undefined) {
    assertAuthorizationReferencesAgree(sourceRights.authorizationReferences, {
      datasetVersion: contentDigest,
      ...(options.inputProvenance === undefined || options.inputProvenance.length === 0
        ? {}
        : { inputs: options.inputProvenance }),
    });
  }
  return {
    datasetSchema: options.datasetSchema ?? DATASET_SCHEMA,
    datasetVersion: contentDigest,
    contentDigest,
    provider: options.provider,
    licence: options.licence,
    sourceRights,
    // Written ONLY for a multi-input run. An absent or empty list omits the key entirely, so a single-bundle
    // manifest stays byte-identical to the manifests already committed as evidence (`S3-D2`, compatibility).
    ...(options.inputProvenance === undefined || options.inputProvenance.length === 0
      ? {}
      : { inputs: options.inputProvenance }),
    dataAsOf,
    knownAsOf,
    lastImportAt: options.now,
    importRunId: options.importRunId,
    quality: options.quality ?? (errorCount > 0 ? 'partial' : 'good'),
    completenessPct: completenessOf(content),
    coverage,
    digestScope: content.bankingV3Evidence === undefined ? DIGEST_SCOPE : { included: [...DIGEST_SCOPE.included, 'bankingV3Evidence'], excluded: DIGEST_SCOPE.excluded },
    ...(content.bankingV3Evidence === undefined ? {} : {bankingV3EvidenceSchema: 'iips.banking-v3-evidence/v1' as const}),
    files: options.files,
  };
}

/**
 * Schema-aware annual statement density breakdown.
 *
 * Counts only line items permitted by `schema`, distinguishes `PRESENT` observations from
 * `IMPUTED` observations, and states explicitly that prices, operating metrics, and corporate
 * actions are excluded from this denominator. Unlike the legacy manifest-level `completenessOf`
 * (which divides all keys by a hardcoded `20` and clamps at `100` to keep committed evidence
 * manifests byte-identical), this helper exposes the exact numerator, denominator, and schema.
 */
export interface StatementCompletenessDetail {
  readonly schema: DatasetSchema;
  readonly annualPeriods: number;
  readonly schemaItemCount: number;
  readonly populatedAnnualCells: number;
  readonly imputedAnnualCells: number;
  readonly expectedAnnualCells: number;
  readonly completenessPct: number;
  readonly denominator: 'SCHEMA_PERMITTED_LINE_ITEMS';
  readonly excludesPricesAndMetrics: true;
}

export function annualCompletenessDetail(
  content: DigestableContent,
  schema: DatasetSchema = DATASET_SCHEMA,
): StatementCompletenessDetail {
  const permitted = new Set<string>(itemsPermittedBy(schema));
  const periods = content.periods as readonly { period: { periodType: string }; values: Record<string, unknown> }[];
  const annual = periods.filter((p) => p.period.periodType === 'ANNUAL');
  const schemaItemCount = permitted.size;
  const expectedAnnualCells = annual.length * schemaItemCount;
  if (annual.length === 0 || schemaItemCount === 0) {
    return {
      schema,
      annualPeriods: annual.length,
      schemaItemCount,
      populatedAnnualCells: 0,
      imputedAnnualCells: 0,
      expectedAnnualCells: 0,
      completenessPct: 0,
      denominator: 'SCHEMA_PERMITTED_LINE_ITEMS',
      excludesPricesAndMetrics: true,
    };
  }
  let populatedAnnualCells = 0;
  let imputedAnnualCells = 0;
  for (const period of annual) {
    if (period.values === null || period.values === undefined || typeof period.values !== 'object') continue;
    for (const [key, value] of Object.entries(period.values)) {
      if (!permitted.has(key)) continue;
      const observation = value as { presence?: string; value?: unknown };
      if (observation === null || observation === undefined || typeof observation !== 'object') continue;
      if (observation.value === null || observation.value === undefined) continue;
      if (observation.presence === 'PRESENT') populatedAnnualCells += 1;
      else if (observation.presence === 'IMPUTED') imputedAnnualCells += 1;
    }
  }
  return {
    schema,
    annualPeriods: annual.length,
    schemaItemCount,
    populatedAnnualCells,
    imputedAnnualCells,
    expectedAnnualCells,
    completenessPct: Math.round((populatedAnnualCells / expectedAnnualCells) * 1000) / 10,
    denominator: 'SCHEMA_PERMITTED_LINE_ITEMS',
    excludesPricesAndMetrics: true,
  };
}

/**
 * Share of the closed line-item set populated across annual periods, 1 dp.
 *
 * When `schema` is supplied, delegates to `annualCompletenessDetail` (counts only `PRESENT`
 * values within `itemsPermittedBy(schema)`, unclamped). When omitted, retains the legacy
 * denominator (`annual.length * 20`, capped at `100`) so `buildManifest()` stays byte-identical
 * to SHA-256-pinned committed evidence manifests (e.g. S4-R3 `candidate-manifest.json`).
 */
export function completenessOf(content: DigestableContent, schema?: DatasetSchema): number {
  if (schema !== undefined) {
    return annualCompletenessDetail(content, schema).completenessPct;
  }
  const periods = content.periods as readonly { values: Record<string, unknown> }[];
  const annual = periods.filter((p) => (p as unknown as { period: { periodType: string } }).period.periodType === 'ANNUAL');
  if (annual.length === 0) return 0;
  let populated = 0;
  for (const period of annual) {
    for (const value of Object.values(period.values)) {
      const observation = value as { presence?: string; value?: unknown };
      if ((observation.presence === 'PRESENT' || observation.presence === 'IMPUTED') && observation.value !== null) {
        populated += 1;
      }
    }
  }
  const expected = annual.length * 20;
  return Math.min(100, Math.round((populated / expected) * 1000) / 10);
}

export interface IntegrityResult {
  readonly ok: boolean;
  readonly mismatches: readonly { readonly file: string; readonly expected: string; readonly actual: string }[];
  readonly digestOk: boolean;
  readonly recomputedDigest: string;
}

/** Verify both the per-file digests and the content digest. Fails closed. */
export function verifyManifest(
  manifest: DatasetManifest,
  files: Readonly<Record<string, string>>,
  content: DigestableContent,
): IntegrityResult {
  const mismatches: { file: string; expected: string; actual: string }[] = [];
  for (const [file, expected] of Object.entries(manifest.files)) {
    const actual = files[file];
    if (actual === undefined) {
      mismatches.push({ file, expected, actual: '<missing>' });
      continue;
    }
    if (actual !== expected) mismatches.push({ file, expected, actual });
  }
  const hasEvidence = content.bankingV3Evidence !== undefined;
  const evidenceSchemaValid = hasEvidence
    ? manifest.bankingV3EvidenceSchema === 'iips.banking-v3-evidence/v1' && typeof manifest.files['bankingV3Evidence.json'] === 'string' && JSON.stringify(manifest.digestScope?.included) === JSON.stringify([...DIGEST_SCOPE.included, 'bankingV3Evidence']) && JSON.stringify(manifest.digestScope?.excluded) === JSON.stringify(DIGEST_SCOPE.excluded)
    : manifest.bankingV3EvidenceSchema === undefined && manifest.files['bankingV3Evidence.json'] === undefined && !manifest.digestScope?.included?.includes('bankingV3Evidence');
  if (!evidenceSchemaValid) mismatches.push({file:'bankingV3Evidence.json', expected:'valid evidence schema and digest scope', actual:'invalid evidence declaration'});
  const recomputedDigest = computeContentDigest(content);
  return {
    ok: mismatches.length === 0 && recomputedDigest === manifest.contentDigest,
    mismatches,
    digestOk: recomputedDigest === manifest.contentDigest,
    recomputedDigest,
  };
}

export function sha256OfText(text: string): string {
  return sha256Hex(text);
}
