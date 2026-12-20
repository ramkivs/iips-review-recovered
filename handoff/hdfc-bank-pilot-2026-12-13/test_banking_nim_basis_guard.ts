// Fictional test only: the frozen engine does not validate NIM provenance or basis.
// No real bank data, source qualification, or change to the frozen scorer.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {BankingScoreEngine} from '../../iips-platform/src/sector-engines/banking/scoring/BankingScoreEngine';
import {fields, Observation, TEST_ISSUER, validateSyntheticQuarter} from './banking_quarterly_score_spike';

const end='2026-09-30',asOf='2026-12-13';
const values:Record<string,number>={ROA:1,ROE:12,NIM:3.1,CASA:40,GNPA:2.5,NNPA:0.8,CET1:12,CAR:16};
function makeRows():Observation[] {
 return Object.entries(fields).map(([field,[,basis]])=>({field,basis,value:values[field],issuer:TEST_ISSUER,scope:'STANDALONE',periodEnd:end,published:'2026-10-17',unit:'PERCENT',sourceId:'fictional',evidenceVerified:true,rightsVerified:true}));
}
function validate(rows:Observation[]){return validateSyntheticQuarter(rows,TEST_ISSUER,end,asOf);}

test('fictional NIM based on total assets is rejected even if its numeric value fits',()=>{
 const rows=makeRows().map(row=>row.field==='NIM'?{...row,basis:'REPORTED_ANNUALIZED_AVERAGE_TOTAL_ASSETS',value:2.9}:row);
 const result=validate(rows); assert.equal(result.state,'WITHHELD');
 if(result.state==='WITHHELD')assert.ok(result.issues.includes('NIM:BASIS_MISMATCH'));
});
test('fictional interest-earning-assets label is an assertion, not proof',()=>{
 const result=validate(makeRows()); assert.equal(result.state,'SYNTHETIC_INPUTS_ONLY');
 // Passing the structural test does not verify annualization, denominator, rights, or source.
});
test('raw engine cannot detect a mislabelled NIM and threshold choice changes score',()=>{
 const scorer=new BankingScoreEngine();
 const base={'BM-001':1,'BM-002':12,'BM-004':40,'BM-005':2.5,'BM-006':0.8,'BM-014':12,'BM-015':16};
 const lower=scorer.score({...base,'BM-003':2.9});
 const higher=scorer.score({...base,'BM-003':3.1});
 assert.equal(lower.pillars.profitability,56.5); assert.equal(higher.pillars.profitability,61);
 assert.equal(Number((higher.composite-lower.composite).toFixed(1)),0.9);
});
