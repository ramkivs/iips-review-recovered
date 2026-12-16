/** Read-only score sensitivity, not an admitted value or audit. */
import {strict as assert} from 'node:assert';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {ConsumerScoreEngineV3} from '../src/sector-engines/consumer/scoring/ConsumerScoreEngineV3';
import {loadConsumerCalibrationV3} from '../src/sector-engines/consumer/calibration/ConsumerCalibrationV3';
const file=resolve(__dirname,'../../handoff/consumer-e06-2026-12-13/reviews/consumer_asian_capital_pool.review.json');
const bytes=readFileSync(file),pin='c1f654fd587a15a4bc2d1c985be4d6f735434a76f14e023673a505a90ae91536';
assert.equal(createHash('sha256').update(bytes).digest('hex'),pin);
const pool=JSON.parse(bytes.toString('utf8'));assert.equal(pool.gateCounted,false);assert.equal(pool.frozen,false);
const target=pool.observations.filter((r:any)=>r.recordId==='sector.consumer:HINDUSTAN_UNILEVER:2026-03-31');assert.equal(target.length,1);
const r=target[0];assert.equal(r.metrics.priceContribution,20);assert.equal(r.segment,'staples');
const engine=new ConsumerScoreEngineV3(loadConsumerCalibrationV3());
const score=(priceContribution?:number)=>{
 const {priceContribution:_ignored,...base}=r.metrics;
 return engine.score({segment:r.segment,...base,...(priceContribution===undefined?{}:{priceContribution})} as any);
};
const publishedPair=score(20);assert.equal(publishedPair.composite,r.composite);
const other=score(100*(5.4-3.6)/5.4);const withheld=score();const below=score(100*(4.8-4.2)/4.8);
assert.equal(publishedPair.pillars.quality,40);assert.equal(other.pillars.quality,60);assert.equal(below.pillars.quality,40);
assert.ok(withheld.notApplicable.includes('quality'));
console.log(JSON.stringify({schema:'consumer-hul-contribution-score-sensitivity/1',status:'COUNTERFACTUAL_NOT_ADMISSIBLE',poolSha256:pin,
 recordId:r.recordId,candidateReportedPair:{growth:5,volume:4,contribution:20,score:publishedPair},
 hypotheticalIfNearestWholeRounding:[{growth:4.8,volume:4.2,contribution:100*(4.8-4.2)/4.8,score:below},
  {growth:5.4,volume:3.6,contribution:100*(5.4-3.6)/5.4,score:other}],withheld:{score:withheld},
 caveats:['Hypothetical values are not observations and nearest rounding is unproven.',
  'Engine sensitivities are not approved scores or a reason to modify the candidate or gate.',
  'Omitted quality output is an engine renormalisation, not a genuine NOT_APPLICABLE determination.'],gateCounted:false,frozen:false},null,2));
