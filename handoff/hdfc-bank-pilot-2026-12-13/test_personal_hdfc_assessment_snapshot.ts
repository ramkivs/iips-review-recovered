import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {personalHdfcAssessmentSnapshot} from './make_personal_hdfc_assessment';
test('browser snapshot is exactly generated from the fixed local qualification and scorer',()=>{
 const json=JSON.parse(readFileSync(resolve(__dirname,'../../frontend/src/features/personal-portfolio/localHdfcAssessment.generated.json'),'utf8'));
 assert.deepEqual(json,personalHdfcAssessmentSnapshot());
 assert.equal(json.composite,69.6);assert.equal(json.ratios.length,8);
 assert.ok(!('holdings' in json));
});
