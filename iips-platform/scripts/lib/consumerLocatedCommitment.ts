/** Optional stronger sample commitment: structural locator check before exclusive write.
 * This is a review artifact, not source admission, an audit pass or a gate freeze.
 */
import {checkConsumerSourceLocators} from './consumerSourceLocatorCheck';
import {writeConsumerSampleCommitment} from './consumerSampleCommitment';
import type {buildConsumerFreezeCandidate} from './consumerFreezeCandidate';
type Snapshot=ReturnType<typeof buildConsumerFreezeCandidate>;
export async function writeConsumerLocatedSampleCommitment(input:{archiveRoot:string;outputDirectory:string;snapshot:Snapshot;expectedCandidateDigest:string}){
 const locators=await checkConsumerSourceLocators(input);
 const written=writeConsumerSampleCommitment(input);
 if(written.candidateDigest!==locators.candidateDigest)throw Error('Candidate mismatch');
 return {...written,locatorStatus:locators.status,sourceFilesChecked:locators.sourceFilesChecked,
  sourceAdmissionVerified:false as const,auditPassed:false as const,frozenForGate:false as const};
}
