/** Minimum-record review proposal for the existing working pool, never a gate audit or freeze. */
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {selectConsumerMinimumRecordSample} from './lib/consumerRecordAudit';
const bytes=readFileSync(resolve(__dirname,'../../handoff/consumer-e06-2026-12-13/reviews/consumer_asian_capital_pool.review.json'));
const pin='c1f654fd587a15a4bc2d1c985be4d6f735434a76f14e023673a505a90ae91536';
if(createHash('sha256').update(bytes).digest('hex')!==pin)throw Error('Pool pin mismatch');
const p=JSON.parse(bytes.toString('utf8'));if(p.frozen||p.gateCounted||p.observations.length!==14)throw Error('Unexpected pool');
const sample=selectConsumerMinimumRecordSample(p.observations);
const selected=sample.map(s=>{const r=p.observations.find((o:any)=>o.recordId===s.recordId);if(!r)throw Error('Sample missing');
 return {...s,metricFields:Object.keys(r.metrics).sort()};});
const inputCount=selected.reduce((n,r)=>n+r.metricFields.length,0);
console.log(JSON.stringify({schema:'consumer-minimum-sample-proposal/1',status:'PROPOSED_NOT_PRECOMMITTED',
 poolSha256:pin,population:14,policy:'MINIMUM_HASH_V3',sample:selected,recordCount:sample.length,recordPercent:100*sample.length/14,
 populatedMetricValues:43,sampledMetricValues:inputCount,metricPercent:100*inputCount/43,
 completedIndependentAudits:0,independentAgreementPercent:null,gateCounted:false,frozen:false,
 limitations:['This is a deterministic prospective proposal over the working pool, not a frozen or admitted dataset.',
  'Prior exploratory partial reviews took place before this proposal; do not call them a precommitted independent audit.',
  'This proposal covers at least 20% of records and populated engine metric values, but the applicable underlying-input audit denominator must still be reconciled; V-09 remains separate.',
  'The exact same selected population and scoring fields must be source-bound before the proposed sample can be used as a commitment.',
  'No claim of independent source audit, zero estimates, genuine NA, source interpretation or gate readiness.']},null,2));
