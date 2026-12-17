import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {examine} from './consumer-na-boundary';
import {ConsumerScoreEngineV3} from '../src/sector-engines/consumer/scoring/ConsumerScoreEngineV3';
import {loadConsumerCalibrationV3} from '../src/sector-engines/consumer/calibration/ConsumerCalibrationV3';
import type {ConsumerInput} from '../src/sector-engines/consumer/metrics/ConsumerMetrics';
const bytes=readFileSync(resolve(__dirname,'../../handoff/consumer-e06-2026-12-13/reviews/consumer_asian_capital_pool.review.json'));
test('14-record pool separates structural output NA from missing fields and genuine decision',()=>{
 const r=examine(bytes);assert.equal(r.population,14);assert.equal(r.structuralPillarNaCount,14);
 assert.equal(r.genuineRecordNaVerified,null);assert.ok(r.records.every(x=>x.genuineRecordNaDecision===null));
 assert.equal(r.missingFieldCounts.peRatio,13);assert.equal(r.missingFieldCounts.priceContribution,13);
 assert.throws(()=>examine(Buffer.from(bytes.toString('utf8')+' ')),/pin/);
});
test('engine missing-field NA is not structural capital-efficiency NA',()=>{
 const engine=new ConsumerScoreEngineV3(loadConsumerCalibrationV3());
 const input={segment:'staples',ebitdaMargin:15,roic:15,revenueGrowth:5,priceContribution:20,marginResilience:.9,debtEbitda:1,peRatio:20};
 const present=engine.score(input as ConsumerInput);const {peRatio,...without}=input;
 const absent=engine.score(without as ConsumerInput);
 assert.deepEqual(present.notApplicable,['capital-efficiency']);
 assert.deepEqual(absent.notApplicable,['capital-efficiency','valuation']);
 assert.equal(engine.score({...input,fcfYield:999} as ConsumerInput).composite,present.composite);
});
