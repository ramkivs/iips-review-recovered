/** Actual 14-record working-pool status. Read-only; not an E-06 gate artifact. */
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {join,resolve} from 'node:path';
import {auditData} from './consumer-asian-capital-audit';
import {proposeConsumerCriticalSegmentSample,selectConsumerMinimumRecordSample} from './lib/consumerRecordAudit';
const root=resolve(__dirname,'../..'),handoff=join(root,'handoff/consumer-e06-2026-12-13'),reviews=join(handoff,'reviews');
const poolPin='c1f654fd587a15a4bc2d1c985be4d6f735434a76f14e023673a505a90ae91536';
function hash(b:Buffer){return createHash('sha256').update(b).digest('hex')}
const bytes=readFileSync(join(reviews,'consumer_asian_capital_pool.review.json'));
if(hash(bytes)!==poolPin)throw Error('Working pool pin mismatch');
const saved=JSON.parse(bytes.toString('utf8'));
const {docs,inv}=auditData(join(handoff,'reconstructed-pilot'),reviews);
if(JSON.stringify(saved.observations)!==JSON.stringify(inv.observations))throw Error('Reconstructed population mismatch');
const sample=proposeConsumerCriticalSegmentSample(inv.observations);
const minimum=selectConsumerMinimumRecordSample(inv.observations);
const minimumMetrics=minimum.reduce((n,r)=>n+Object.keys(inv.observations.find(o=>o.recordId===r.recordId)!.metrics).length,0);
const ledger=JSON.parse(execFileSync('python',['-B',join(root,'scripts/consumer_critical_record_ledger.py')],{cwd:root,encoding:'utf8'}));
if(ledger.poolSha256!==poolPin||ledger.independentRecordsAudited!==0||ledger.agreementPercent!==null||ledger.gateCounted!==false)throw Error('Unexpected audit ledger state');
const wanted=sample.map(s=>s.recordId).sort();const present=ledger.records.map((r:any)=>r.recordId).sort();
if(JSON.stringify(wanted)!==JSON.stringify(present))throw Error('Ledger sample differs from proposed sample');
console.log(JSON.stringify({schema:'consumer-e06-current-status/1',status:'NOT_ENTERED',
 workingPoolSha256:poolPin,population:inv.observationCount,metricValues:inv.metricValueCount,
 provisionalMetricFamilies:Object.entries(inv.counts).filter(([,n])=>n>0).map(([f])=>f).sort(),
 provisionalSegments:inv.provisionalSegments,fiscalYears:inv.years,sourceIdentitiesRecorded:docs.size,
 sample:{policy:'CRITICAL_SEGMENTS_V2_PROPOSAL',status:'NOT_PRECOMMITTED',records:sample,count:sample.length,
  minimumRecordsIf14Selected:Math.ceil(inv.observationCount*.2),partialNumericMatches:ledger.partialNumericMatches,
  totalMetricValues:ledger.metricValues,completedIndependentAudits:0,auditAgreementPercent:null},
 alternateSample:{policy:'MINIMUM_HASH_V3',status:'PROPOSED_NOT_PRECOMMITTED',records:minimum,count:minimum.length,metricValues:minimumMetrics,
  note:'20% of records and populated metric inputs; underlying source-term denominator and final selected population still require reconciliation.'},
 blockers:[
  {code:'NO_SOURCE_BOUND_SELECTED_DATASET',detail:'14 are a working pool, not a selected source-bound dataset; original archive PDF bytes have not been re-read here.'},
  {code:'SAMPLE_NOT_BOUND_TO_SELECTED_DATASET',detail:'The existing ten-record sample is a proposal and earlier partial checks are not independent audit passes.'},
  {code:'INDEPENDENT_RECORD_AUDIT_MISSING',detail:'Zero fully independently audited records; agreement is unknown.'},
  {code:'ADMISSION_AND_ZERO_ESTIMATES_NOT_VERIFIED',detail:'Source scope, timing and classification remain provisional; no-estimate status is not verified across a selected set.'},
  {code:'CONSUMER_GATE_FREEZE_NOT_IMPLEMENTED',detail:'The diagnostic is not a freeze writer; an independent audit/admission verifier and actual artifact writer remain unimplemented.'}
 ],estimatedObservationsVerified:null,independentRecordsAudited:0,auditAgreementPercent:null,
 sourcePdfBytesRead:false,gateCounted:false,frozen:false,canFreeze:false},null,2));
