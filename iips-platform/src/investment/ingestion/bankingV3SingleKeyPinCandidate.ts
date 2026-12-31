/**
 * Propose a file-backed execution pin only for an explicitly supplied singleton JSON format.
 * This is not pin discovery, proof of an active consumer, or an installed update.
 */
import type {DatasetContent} from '../fundamentals/types';
import {datasetContentDigest} from '../execution';

/**
 * Only the exact {"expectedDatasetDigest":"sha256:..."} format is supported. Reject all
 * extra or duplicate keys, comments, escapes and alternate formats instead of rewriting an
 * unknown configuration. Both content objects must come from verified governed readers.
 */
export function prepareBankingV3SingleKeyPinCandidate(base:DatasetContent,candidate:DatasetContent,pinBytes:Uint8Array) {
  if(pinBytes.length>1024*1024)throw new Error('Explicit pin exceeds 1 MiB');
  const text=Buffer.from(pinBytes).toString('utf8');
  const match=/^[ \t\r\n]*\{[ \t\r\n]*"expectedDatasetDigest"[ \t\r\n]*:[ \t\r\n]*"(sha256:[0-9a-f]{64})"[ \t\r\n]*\}[ \t\r\n]*$/.exec(text);
  if(!match)throw new Error('Only an exact singleton execution-pin JSON object is supported');
  const oldExecutionDigest=datasetContentDigest(base),newExecutionDigest=datasetContentDigest(candidate);
  if(match[1]!==oldExecutionDigest)throw new Error('Explicit pin does not match the verified base execution identity');
  if(newExecutionDigest===oldExecutionDigest)throw new Error('Candidate does not change the execution identity');
  return {state:'SINGLE_KEY_PIN_CANDIDATE_NOT_APPLIED' as const,oldExecutionDigest,newExecutionDigest,
    candidateBytes:Buffer.from(`${JSON.stringify({expectedDatasetDigest:newExecutionDigest},null,2)}\n`,'utf8'),
    caveat:'Explicit singleton JSON only. This does not establish an active pin, discover other consumers, authorize data, stop processes, change the live configuration or prove coordinated rollback.'};
}
