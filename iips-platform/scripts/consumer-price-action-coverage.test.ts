/** Synthetic diagnostic: missing action rows do not establish completeness. */
import {test} from 'node:test';
import {strict as assert} from 'node:assert';
import {selectPrice} from '../src/investment/assessment/margin';
import type {CorporateActionRecord,PriceRecord} from '../src/investment/fundamentals/types';
const issuer='SYNTHETIC',security='SYNTHETIC_EQ';
const price:PriceRecord={securityId:security,value:100,currency:'INR',asOf:'2025-05-30',kind:'CLOSE',source:'DATASET_EOD',sourceRef:'synthetic',adjustment:null};
const base={issuerId:issuer,securityId:security,prices:[price],knownAsOf:'2025-05-29',generatedAt:'2025-05-30',dataAsOf:'2025-03-31'};
const action:CorporateActionRecord={actionId:'SYNTHETIC_SPLIT',type:'SPLIT',effectiveDate:'2025-05-01',subjectIssuerId:issuer,subjectSecurityId:security,
 perShareComparable:false,adjustmentFactor:null,factorBasis:null,successors:[],sourceRef:'synthetic'};
test('R-6 detects a recorded noncomparable action but an empty table does not establish coverage',()=>{
 const unknown=selectPrice({...base,corporateActions:[]});
 assert.equal(unknown.refusal,null); // mechanical selection only; no coverage field exists here
 const known=selectPrice({...base,corporateActions:[action]});
 assert.equal(known.refusal,'UNADJUSTED_PRICE_ACROSS_CORPORATE_ACTION');
 assert.equal(known.observation.presence,'MISSING');
});
test('an unrelated security action is not attributed to the sampled security',()=>{
 const other={...action,subjectIssuerId:'OTHER',subjectSecurityId:'OTHER_EQ'};
 assert.equal(selectPrice({...base,corporateActions:[other]}).refusal,null);
});
