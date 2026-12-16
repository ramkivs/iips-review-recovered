/** Read-only proposed record-level audit and score replay over pinned 14-record candidate pool. */
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {resolve,join} from 'node:path';
import {auditData} from './consumer-asian-capital-audit';
import {selectConsumerRecordSample,replayConsumerScores} from './lib/consumerRecordAudit';
import {consumerFreezeReadiness} from './lib/consumerFreezeReadiness';
const root=resolve(__dirname,'../../handoff/consumer-e06-2026-12-13');
const file=join(root,'reviews/consumer_asian_capital_pool.review.json');
const pin='c1f654fd587a15a4bc2d1c985be4d6f735434a76f14e023673a505a90ae91536';
const raw=readFileSync(file);if(createHash('sha256').update(raw).digest('hex')!==pin)throw Error('Pool pin mismatch');
const saved=JSON.parse(raw.toString('utf8'));
const {inv,docs}=auditData(join(root,'reconstructed-pilot'),join(root,'reviews'));
if(JSON.stringify(saved.observations)!==JSON.stringify(inv.observations))throw Error('Reconstructed pool differs from pinned observations');
const sample=selectConsumerRecordSample(inv.observations);const scores=replayConsumerScores(inv.observations);
if(scores.some(s=>!s.match))throw Error('Composite score mismatch');
const report={schema:'consumer-record-audit-readiness/1',status:'PREPARATION_NOT_INDEPENDENT_SOURCE_AUDIT',
 poolSha256:pin,populationRecords:inv.observations.length,minimumRecords:Math.ceil(inv.observations.length*.2),
 proposedSampleRecords:sample.length,proposedSamplePercent:100*sample.length/inv.observations.length,sample,
 freezeReadiness:consumerFreezeReadiness(inv.observations,true),
 scoreReplay:{total:scores.length,matching:scores.filter(x=>x.match).length,results:scores},
 resilienceReplayBasis:'Prior independent invocation of FieldResolver over the same stored inputs; not independent source audit',
 verifiedSourceIdentityReferences:docs.size,sourceBytesRead:false,independentRecordsAudited:0,agreementPercent:null,
 gateCounted:false,frozen:false,limitations:['Pool and classification are provisional; sample must be regenerated and precommitted for the final selected dataset.',
 'Sampler is a proposed Consumer-specific record-level rule, not the existing Hospitality audit sampler.',
 'Composite replay does not independently verify inputs, classification, source bytes, missing values, NA, estimate status, or other output fields.',
 'Source hash references and reconstructed seals do not substitute for independent source reading.',
 'No gate, freeze, or live routing change.']};
console.log(JSON.stringify(report,null,2));
