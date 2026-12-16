/** Necessary V2 checks applied to pinned candidate data; NOT a source verification or freeze. */
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {consumerV2ContractIssues} from './lib/consumerFreezeCandidate';
const bytes=readFileSync(resolve(__dirname,'../../handoff/consumer-e06-2026-12-13/reviews/consumer_asian_capital_pool.review.json'));
const pin='c1f654fd587a15a4bc2d1c985be4d6f735434a76f14e023673a505a90ae91536';
if(createHash('sha256').update(bytes).digest('hex')!==pin)throw Error('Pool pin mismatch');
const pool=JSON.parse(bytes.toString('utf8'));
if(pool.gateCounted||pool.frozen||pool.observations.length!==14)throw Error('Unexpected pool state');
const records=pool.observations.map((r:any)=>({recordId:r.recordId,issues:consumerV2ContractIssues(r)}));
console.log(JSON.stringify({schema:'consumer-v2-pool-numeric-preflight/1',status:'NECESSARY_CONDITIONS_ONLY',poolSha256:pin,
 recordsChecked:records.length,recordsWithIssues:records.filter((r:any)=>r.issues.length>0).length,records,
 gateCounted:false,frozen:false,auditPassed:false,
 limitations:['Vocabulary and numeric bounds are necessary only; no source, timing, no-estimate, genuine-NA or independent audit is checked.',
 'This diagnostic does not build a source-bound snapshot or a freeze.',
 'Legacy V1 candidate builder remains unchanged; V2 candidate construction has stricter refusal rules.']},null,2));
