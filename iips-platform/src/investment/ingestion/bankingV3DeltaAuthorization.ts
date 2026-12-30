/**
 * Authorization preflight for a Banking V3 delta. Pure and read-only: this never writes.
 * A delta is not admitted merely because its JSON or issuer values parse successfully.
 */
import { createHash } from 'node:crypto';
import { resolve, dirname, basename } from 'node:path';
import { buildManifest, sourceRightsOf, type DatasetInputProvenance, type SourceRightsDeclaration } from '../fundamentals/manifest';
import { authorizationBasisOf, citeAuthorizationRecords } from '../fundamentals/authorizationRecords';
import { computeInputDigest } from './multiInput';
import type { ReadResult } from './writer';
import { prepareBankingV3Delta, type BankingV3Delta } from './bankingV3Delta';

export interface AuthorizedBankingV3Candidate {
  readonly content: ReturnType<typeof prepareBankingV3Delta>['content'];
  readonly candidateDatasetVersion: string;
  readonly deltaInput: DatasetInputProvenance;
  readonly inputProvenance: readonly DatasetInputProvenance[];
  readonly sourceRights: SourceRightsDeclaration;
}

/** Exact bytes consumed are identified as one input file, not a caller-supplied digest. */
export function bankingV3DeltaInput(deltaPath: string, bytes: Uint8Array, issuerIds: readonly string[]): DatasetInputProvenance {
  const absolute = resolve(deltaPath);
  if (basename(absolute) !== 'banking-v3-q2fy27-delta.json') throw new Error('Unexpected delta filename');
  const files = [{name: 'banking-v3-q2fy27-delta.json', sha256: createHash('sha256').update(bytes).digest('hex')}];
  return {inputDir: dirname(absolute), files, inputDigest: computeInputDigest(files), issuerIds: [...issuerIds], sectors: ['Banking']};
}

/**
 * Requires a verified readDataset result, the literal delta bytes, and the exact bytes of a registered
 * authorization record. Existing inputs and references are retained. The manifest builder checks the
 * combined references against the candidate identity before this function returns.
 */
export function authorizeBankingV3Delta(
  base: ReadResult,
  deltaPath: string,
  deltaBytes: Uint8Array,
  recordPath: string,
  recordBytes: Uint8Array,
): AuthorizedBankingV3Candidate {
  const rights = sourceRightsOf(base.manifest);
  if (rights.state !== 'OPERATOR_ASSERTED' || !rights.authorizationReferences?.length || !base.manifest.inputs?.length) {
    throw new Error('A verified base with recorded input provenance and authorization references is required');
  }
  const delta = JSON.parse(Buffer.from(deltaBytes).toString('utf8')) as BankingV3Delta;
  const candidate = prepareBankingV3Delta(base.content, delta);
  if (candidate.baseDatasetVersion !== base.manifest.datasetVersion) throw new Error('Verified base identity changed');
  const deltaInput = bankingV3DeltaInput(deltaPath, deltaBytes, delta.periods.map(p => p.issuerId));
  if (base.manifest.inputs.some(input => input.inputDigest === deltaInput.inputDigest)) throw new Error('Delta input is already recorded');
  const references = citeAuthorizationRecords([{suppliedPath: recordPath, bytes: recordBytes}], [{
    inputDir: deltaInput.inputDir, inputDigest: deltaInput.inputDigest,
    datasetVersion: () => { throw new Error('A delta alone is not a standalone dataset'); },
  }]);
  if (references.some(ref => rights.authorizationReferences!.some(old => old.recordSha256 === ref.recordSha256))) {
    throw new Error('The delta authorization record is already cited by the base');
  }
  const combinedReferences = [...rights.authorizationReferences, ...references];
  const sourceRights: SourceRightsDeclaration = {...rights, basis: authorizationBasisOf(combinedReferences), authorizationReferences: combinedReferences};
  const inputProvenance = [...base.manifest.inputs, deltaInput];
  // The writer uses this same builder before creating its staging directory. Do not omit either
  // inputs or references: doing so could silently turn an exact admission into an unsupported claim.
  const preview = buildManifest(candidate.content, {
    provider: base.manifest.provider, licence: base.manifest.licence,
    now: base.manifest.lastImportAt, importRunId: base.manifest.importRunId,
    files: {}, datasetSchema: base.manifest.datasetSchema, sourceRights, inputProvenance,
  });
  if (preview.datasetVersion !== candidate.candidateDatasetVersion) throw new Error('Candidate identity disagreement');
  return {...candidate, deltaInput, inputProvenance, sourceRights};
}
