/** Synthetic caller claims only; no filing data, authorization or scoring. */
import {test} from 'node:test';import assert from 'node:assert/strict';
import {mkdtempSync,readFileSync,rmSync,writeFileSync} from 'node:fs';import {tmpdir} from 'node:os';import {join} from 'node:path';
import {issuer,period} from './w10Fixtures';import {BANKING_V3_Q2_IDENTITIES as banks} from '../../src/investment/ingestion/bankingV3IdentityReadiness';
import {writeDataset,readDataset} from '../../src/investment/ingestion/writer';import type {DatasetContent} from '../../src/investment/fundamentals/types';
import {prepareBankingV3Q2Draft} from '../../src/investment/ingestion/bankingV3Q2DraftPreparation';
import {prepareQ2DraftFromArgs} from '../../src/investment/cli/prepare-banking-v3-q2-draft';
function setup(){
 const root=mkdtempSync(join(tmpdir(),'bank-q2-draft-')),dataset=join(root,'dataset');
 const content={issuers:banks.map(b=>issuer({issuerId:b.issuerId,sector:'Banking'})),securities:banks.map(b=>({issuerId:b.issuerId,securityId:b.securityId,instrumentType:'EQUITY',status:'STAGED_NOT_ADMITTED',statusReason:'synthetic'})),listings:[],periods:[],prices:[],corporateActions:[],operatingMetrics:[],issues:[]} as unknown as DatasetContent;
 writeDataset({dir:dataset,content,provider:'synthetic',licence:'synthetic',now:'2026-10-20T00:00:00Z',importRunId:'synthetic',sourceRights:{state:'SYNTHETIC',basis:'',note:''}});
 const names=['HDFC_Bank','ICICI_Bank','SBI','AU_SFB'] as const;
 const periods=banks.map(b=>{const q=period({issuerId:b.issuerId,scope:'STANDALONE',fiscal:{periodStart:'2026-07-01',periodEnd:'2026-09-30',fiscalYear:2027},filedAt:'2026-10-17'});return {...q,period:{...q.period,periodType:'QUARTER' as const,quarterIndex:2 as const,quarterForm:'DISCRETE' as const},values:{},derived:{}};});
 const evidence=banks.map((b,i)=>({issuerId:b.issuerId,periodEnd:'2026-09-30',filingRef:periods[i]!.filingRef,input:{issuer:names[i]!,quarter:'Q2FY27',values:{roa:1,roe:10,nim:3,casa:30,gnpa:1,nnpa:0.5,cet1:15,car:20,growth:10,efficiency:40,bookValuePerShare:null,marketClose:null},maskReasons:{},nimBasis:i===0?'IEA':i===2?'WHOLE_BANK':'ISSUER_REPORTED',sourceCaptures:[{sourceRef:'synthetic-source',retrievedLater:true,capturePrecision:'DATE',captureTimestamp:null,captureDate:'2026-10-20'}],valuationProvenance:{bvpsBasis:null,financialPublicationDate:'2026-10-17',closeDate:null}}}));
 const definitions=banks.map(b=>({issuerId:b.issuerId,gnpaGrossAdvancesSourceRef:'synthetic-source',nnpaNetAdvancesSourceRef:'synthetic-source',nimBasisSourceRef:'synthetic-source',coverageSourceRef:'synthetic-source',coveragePercent:75,coverageBasis:'synthetic'}));
 return {root,dataset,review:{schema:'IIPS_BANKING_V3_Q2_SOURCE_REVIEW_V1',periods,evidence,definitions}};
}
test('derives exact base identity from verified dataset without writing or authorizing',()=>{const p=setup();try{
 const base=readDataset(p.dataset),before=JSON.stringify(base);const out=prepareBankingV3Q2Draft(base,p.review);
 assert.equal(out.state,'DRAFT_NOT_AUTHORIZED_OR_PUBLISHED');assert.equal(out.delta.baseDatasetVersion,base.manifest.datasetVersion);assert.equal(JSON.stringify(base),before);
 assert.ok(out.delta.evidence.every(e=>e.input.values.marketClose===null));assert.deepEqual(readDataset(p.dataset).content.securities,base.content.securities);
 assert.throws(()=>prepareBankingV3Q2Draft({...base,manifest:{...base.manifest,datasetVersion:'wrong'}},p.review),/base identity mismatch/);
 assert.throws(()=>prepareBankingV3Q2Draft(base,{...p.review,extra:true}),/envelope/);
 assert.throws(()=>prepareBankingV3Q2Draft(base,{...p.review,definitions:p.review.definitions.map((d,i)=>i===0?{...d,extra:'hidden'}:d)}),/definition/);
}finally{rmSync(p.root,{recursive:true,force:true});}});
test('requires all four banks, explicit source basis and never fabricates missing fields',()=>{const p=setup();try{
 const base=readDataset(p.dataset);
 assert.throws(()=>prepareBankingV3Q2Draft(base,{...p.review,periods:p.review.periods.slice(0,3),evidence:p.review.evidence.slice(0,3),definitions:p.review.definitions.slice(0,3)}),/exactly the four/);
 const first=p.review.evidence[0]!;const missing={...first,input:{...first.input,values:{...first.input.values,gnpa:null},maskReasons:{gnpa:'not established'}}};
 assert.throws(()=>prepareBankingV3Q2Draft(base,{...p.review,evidence:[missing,...p.review.evidence.slice(1)]}),/GNPA/);
 const bad=p.review.definitions.map((d,i)=>i===0?{...d,gnpaGrossAdvancesSourceRef:'not-captured'}:d);
 assert.throws(()=>prepareBankingV3Q2Draft(base,{...p.review,definitions:bad}),/captured source/);
}finally{rmSync(p.root,{recursive:true,force:true});}});
test('refuses hidden unreviewed nested claims instead of copying them into a draft',()=>{const p=setup();try{
 const base=readDataset(p.dataset),first=p.review.evidence[0]!;
 const withCapture={...first,input:{...first.input,sourceCaptures:[{...first.input.sourceCaptures[0]!,extra:'unreviewed'}]}};
 assert.throws(()=>prepareBankingV3Q2Draft(base,{...p.review,evidence:[withCapture,...p.review.evidence.slice(1)]}),/source or valuation envelope/);
 const withValuation={...first,input:{...first.input,valuationProvenance:{...first.input.valuationProvenance,extra:'unreviewed'}}};
 assert.throws(()=>prepareBankingV3Q2Draft(base,{...p.review,evidence:[withValuation,...p.review.evidence.slice(1)]}),/source or valuation envelope/);
 const period=p.review.periods[0]!;
 assert.throws(()=>prepareBankingV3Q2Draft(base,{...p.review,periods:[{...period,scaleApplied:{...period.scaleApplied,extra:'unreviewed'}},...p.review.periods.slice(1)]}),/scale metadata envelope/);
 assert.equal(readDataset(p.dataset).manifest.datasetVersion,base.manifest.datasetVersion);
}finally{rmSync(p.root,{recursive:true,force:true});}});
test('CLI writes only a new unauthorized delta artifact outside the dataset',()=>{const p=setup();try{
 const review=join(p.root,'review.json');writeFileSync(review,JSON.stringify(p.review));const before=readDataset(p.dataset).manifest.datasetVersion;
 const args=['--dataset',p.dataset,'--review',review],out=prepareQ2DraftFromArgs(args) as {state:string;delta:object};assert.equal(out.state,'DRAFT_NOT_AUTHORIZED_OR_PUBLISHED');
 assert.throws(()=>prepareQ2DraftFromArgs([...args,'--output',join(p.dataset,'banking-v3-q2fy27-delta.json')]),/outside/);
 const path=join(p.root,'banking-v3-q2fy27-delta.json'),saved=prepareQ2DraftFromArgs([...args,'--output',path]) as {artifact:string};
 assert.equal(saved.artifact,'NEW_UNAUTHORIZED_DELTA');assert.deepEqual(JSON.parse(readFileSync(path,'utf8')),out.delta);assert.throws(()=>prepareQ2DraftFromArgs([...args,'--output',path]));
 assert.equal(readDataset(p.dataset).manifest.datasetVersion,before);
}finally{rmSync(p.root,{recursive:true,force:true});}});

test('explicit SBI NPA masking can form an unauthorized draft without weakening other fields',()=>{const p=setup();try{
 const base=readDataset(p.dataset),sbi=p.review.evidence[2]!;
 const masked={...sbi,input:{...sbi.input,values:{...sbi.input.values,gnpa:null,nnpa:null},maskReasons:{gnpa:'basis not established',nnpa:'basis not established'}}};
 const review={...p.review,evidence:p.review.evidence.map((e,i)=>i===2?masked:e),definitions:p.review.definitions.map((d,i)=>i===2?{...d,gnpaGrossAdvancesSourceRef:'',nnpaNetAdvancesSourceRef:''}:d)};
 assert.throws(()=>prepareBankingV3Q2Draft(base,review),/GNPA/);
 const out=prepareBankingV3Q2Draft(base,review,{allowMaskedSbiNpa:true});
 assert.equal(out.state,'DRAFT_NOT_AUTHORIZED_OR_PUBLISHED');assert.equal(out.maskedSbiNpaPolicy,'EXPLICIT_OPT_IN_WITHHOLD_IF_MASKED');
 assert.equal(out.delta.evidence[2]!.input.values.gnpa,null);assert.equal(out.delta.evidence[2]!.input.values.nnpa,null);
 const bad={...review,definitions:review.definitions.map((d,i)=>i===2?{...d,gnpaGrossAdvancesSourceRef:'unverified'}:d)};
 assert.throws(()=>prepareBankingV3Q2Draft(base,bad,{allowMaskedSbiNpa:true}),/captured source/);
 const reviewPath=join(p.root,'masked-review.json');writeFileSync(reviewPath,JSON.stringify(review));
 const args=['--dataset',p.dataset,'--review',reviewPath];
 assert.throws(()=>prepareQ2DraftFromArgs(args),/GNPA/);
 const preview=prepareQ2DraftFromArgs([...args,'--allow-masked-sbi-npa']) as {state:string;maskedSbiNpaPolicy:string};
 assert.equal(preview.maskedSbiNpaPolicy,'EXPLICIT_OPT_IN_WITHHOLD_IF_MASKED');
 assert.throws(()=>prepareQ2DraftFromArgs([...args,'--allow-masked-sbi-npa','--allow-masked-sbi-npa']),/Repeated/);
 const partial=prepareQ2DraftFromArgs([...args,'--allow-incomplete']) as {state:string;gaps:string[]};
 assert.equal(partial.state,'PARTIAL_REVIEW_NOT_AUTHORIZED_OR_PUBLISHED');assert.ok(partial.gaps.some(g=>g.endsWith('GNPA')));
 assert.throws(()=>prepareQ2DraftFromArgs([...args,'--allow-incomplete','--allow-masked-sbi-npa']),/mutually exclusive/);
 assert.throws(()=>prepareQ2DraftFromArgs([...args,'--allow-incomplete','--output',join(p.root,'banking-v3-q2fy27-delta.json')]),/cannot write/);
 const artifact=join(p.root,'banking-v3-q2fy27-delta.json');
 prepareQ2DraftFromArgs([...args,'--output',artifact,'--allow-masked-sbi-npa']);
 assert.equal(JSON.parse(readFileSync(artifact,'utf8')).evidence[2].input.values.gnpa,null);
 assert.equal(readDataset(p.dataset).manifest.datasetVersion,base.manifest.datasetVersion);
}finally{rmSync(p.root,{recursive:true,force:true});}});

test('decision design derives both identities and exact input bytes, without a decision or write',async()=>{const p=setup();try{
 const {inspectDecisionProposalFromArgs}=await import('../../src/investment/cli/inspect-banking-v3-decision-proposal');
 const base=readDataset(p.dataset),before=readFileSync(join(p.dataset,'manifest.json'));
 const delta=prepareBankingV3Q2Draft(base,p.review).delta,path=join(p.root,'banking-v3-q2fy27-delta.json');
 writeFileSync(path,JSON.stringify(delta));
 const args=['--dataset',p.dataset,'--delta',path,'--as-of','2026-10-19'];
 const inspect=()=>inspectDecisionProposalFromArgs(args);
 const first=inspect();
 assert.equal(first.state,'DECISION_DESIGN_AID_NOT_REGISTERED_OR_AUTHORIZED');
 assert.equal(first.baseDatasetVersion,base.manifest.datasetVersion);assert.equal(first.baseRightsState,'SYNTHETIC');assert.equal(first.baseProvenanceAvailable,false);
 assert.equal(first.captureTiming.issuers.length,4);assert.ok(first.captureTiming.issuers.every(i=>i.captures[0]!.relation==='CLAIMED_AFTER_AS_OF'));
 assert.notEqual(first.baseExecutionDigest,first.candidateExecutionDigest);
 assert.notEqual(first.candidateDatasetVersion,first.candidateExecutionDigest);
 assert.ok(before.equals(readFileSync(join(p.dataset,'manifest.json'))));
 // Whitespace changes the exact input while leaving the parsed candidate identity intact.
 writeFileSync(path,JSON.stringify(delta,null,2));const second=inspect();
 assert.notEqual(first.deltaInput.inputDigest,second.deltaInput.inputDigest);assert.equal(first.candidateDatasetVersion,second.candidateDatasetVersion);
 assert.throws(()=>inspectDecisionProposalFromArgs([...args,'--allow-masked-sbi-npa','--allow-masked-sbi-npa']),/Repeated/);
 assert.throws(()=>inspectDecisionProposalFromArgs(['--dataset',p.dataset,'--delta',path,'--as-of','2026-02-30']),/real YYYY-MM-DD/);
 const changed={...delta,baseDatasetVersion:'sha256:'+'0'.repeat(64)};writeFileSync(path,JSON.stringify(changed));
 assert.throws(inspect,/base identity mismatch/);assert.ok(before.equals(readFileSync(join(p.dataset,'manifest.json'))));
}finally{rmSync(p.root,{recursive:true,force:true});}});
