/** Read-only optional supersample proposal over the pinned 14-candidate pool. */
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {selectConsumerRecordSample,proposeConsumerCriticalSegmentSample} from './lib/consumerRecordAudit';
const bytes=readFileSync(resolve(__dirname,'../../handoff/consumer-e06-2026-12-13/reviews/consumer_asian_capital_pool.review.json'));
const pin='c1f654fd587a15a4bc2d1c985be4d6f735434a76f14e023673a505a90ae91536';
if(createHash('sha256').update(bytes).digest('hex')!==pin)throw Error('Pool pin mismatch');
const pool=JSON.parse(bytes.toString('utf8'));if(pool.gateCounted||pool.frozen||pool.observations.length!==14)throw Error('Unexpected candidate state');
const existing=selectConsumerRecordSample(pool.observations);const proposed=proposeConsumerCriticalSegmentSample(pool.observations);
console.log(JSON.stringify({schema:'consumer-critical-segment-sample-proposal/1',status:'PROPOSED_NOT_PRECOMMITTED',poolSha256:pin,
 population:pool.observations.length,priorSampleCount:existing.length,proposedSampleCount:proposed.length,proposedSamplePercent:100*proposed.length/pool.observations.length,
 added:proposed.filter(r=>!existing.some(x=>x.recordId===r.recordId)),sample:proposed,auditedRecords:0,agreementPercent:null,gateCounted:false,frozen:false,
 limitations:['Optional superset proposal; existing snapshot builders and old sample are unchanged.',
 'Sole-segment rule uses provisional classifications, which are not audited.',
 'Final sampling method must be chosen and bound to a selected dataset before independent audit.',
 'No records are selected or audited; no gate or freeze change.']},null,2));
