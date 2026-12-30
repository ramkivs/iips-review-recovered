/** Synthetic in-memory status proposals; no real identity is admitted or dataset written. */
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {prepareBankingV3SecurityAdmissionCandidate,type BankingV3SecurityAdmissionProposal} from '../../src/investment/ingestion/bankingV3SecurityAdmissionCandidate';
import {BANKING_V3_Q2_IDENTITIES as banks} from '../../src/investment/ingestion/bankingV3IdentityReadiness';
import {computeContentDigest} from '../../src/investment/fundamentals/manifest';
import {loadIdentitySources,type IdentitySourceTexts} from '../../src/investment/identity/sources';
import {issuer} from './w10Fixtures';
import type {DatasetContent} from '../../src/investment/fundamentals/types';

const review=join(__dirname,'../../../handoff/banking-v3-blueprint/q2-identity-review-only');
const source=():IdentitySourceTexts=>({roster:readFileSync(join(review,'eligible-roster.json'),'utf8'),listingMap:readFileSync(join(review,'listing-map.json'),'utf8'),corporateActions:readFileSync(join(review,'corporate-actions.json'),'utf8')});
function setup() {
  const r=JSON.parse(source().roster);
  r.rosterLabel='TEST ONLY operator supplied declarations';
  for(const i of r.issuers){i.status='ELIGIBLE';i.statusReason='synthetic test';}
  for(const s of r.securities){s.status='ASSESSABLE';s.statusReason='synthetic test';}
  const actions={schemaVersion:'IIPS_INVESTMENT_IDENTITY_V1',actions:[],coverage:banks.map(b=>({issuerId:b.issuerId,securityId:b.securityId,coveredFrom:'2026-09-30',coveredThrough:'2026-12-24',checkedAt:'2026-12-24T23:59:59Z',sourceRef:'SYNTHETIC_TEST_ONLY',status:'COMPLETE'}))};
  const texts={...source(),roster:JSON.stringify(r),corporateActions:JSON.stringify(actions)};
  const loaded=loadIdentitySources(texts);assert.ok(loaded.available,JSON.stringify(loaded.available?[]:loaded.issues));
  if(!loaded.available)throw new Error('fixture invalid');
  const base={issuers:banks.map(b=>issuer({issuerId:b.issuerId,sector:'Banking'})),securities:banks.map(b=>({issuerId:b.issuerId,securityId:b.securityId,instrumentType:'EQUITY',status:'STAGED_NOT_ADMITTED',statusReason:'synthetic staged'})),listings:[],periods:[],prices:[],corporateActions:[],operatingMetrics:[],issues:[]} as unknown as DatasetContent;
  const {rosterVersion,listingMapVersion,corporateActionTableVersion}=loaded.sources.versions;
  const proposal:BankingV3SecurityAdmissionProposal={schema:'IIPS_BANKING_V3_SECURITY_ADMISSION_PROPOSAL_V1',baseDatasetVersion:computeContentDigest(base),asOf:'2026-12-24',identityVersions:{rosterVersion,listingMapVersion,corporateActionTableVersion},updates:banks.map(b=>({issuerId:b.issuerId,securityId:b.securityId,statusReason:'SYNTHETIC TEST ONLY'}))};
  return {base,texts,proposal};
}

test('only a synthetic candidate is constructed, preserving all other records',()=>{
  const {base,texts,proposal}=setup();const before=JSON.stringify({base,texts,proposal});
  const out=prepareBankingV3SecurityAdmissionCandidate(base,texts,proposal);
  assert.equal(out.state,'CANDIDATE_NOT_AUTHORIZED');assert.notEqual(out.candidateDatasetVersion,out.baseDatasetVersion);
  assert.ok(out.content.securities.every(s=>s.status==='ASSESSABLE'));
  assert.deepEqual(out.content.issuers,base.issuers);assert.deepEqual(out.content.periods,base.periods);
  assert.deepEqual(out.content.prices,base.prices);assert.deepEqual(out.content.corporateActions,base.corporateActions);
  assert.equal(JSON.stringify({base,texts,proposal}),before);assert.match(out.caveat,/not established/);
});

test('refuses incorrect base, identity versions, unknown fields and partial updates',()=>{
  const {base,texts,proposal}=setup();
  assert.throws(()=>prepareBankingV3SecurityAdmissionCandidate(base,texts,{...proposal,baseDatasetVersion:'sha256:wrong'}),/base dataset changed/);
  assert.throws(()=>prepareBankingV3SecurityAdmissionCandidate(base,texts,{...proposal,identityVersions:{...proposal.identityVersions,rosterVersion:'wrong'}}),/version changed/);
  assert.throws(()=>prepareBankingV3SecurityAdmissionCandidate(base,texts,{...proposal,updates:proposal.updates.slice(0,3)}),/exactly the four/);
  assert.throws(()=>prepareBankingV3SecurityAdmissionCandidate(base,texts,{...proposal,extra:true} as BankingV3SecurityAdmissionProposal),/Invalid four-bank/);
  assert.throws(()=>prepareBankingV3SecurityAdmissionCandidate(base,texts,{...proposal,asOf:'2026-02-30'}),/Invalid four-bank/);
  assert.throws(()=>prepareBankingV3SecurityAdmissionCandidate(base,texts,{...proposal,asOf:'2026-12-13'}),/active listing/);
});

test('refuses the actual excluded review-only identities and missing action declarations',()=>{
  const {base,texts,proposal}=setup();
  const original=loadIdentitySources(source());assert.ok(original.available);if(!original.available)return;
  const originalVersions=original.sources.versions;
  const aligned={...proposal,identityVersions:{rosterVersion:originalVersions.rosterVersion,listingMapVersion:originalVersions.listingMapVersion,corporateActionTableVersion:originalVersions.corporateActionTableVersion}};
  assert.throws(()=>prepareBankingV3SecurityAdmissionCandidate(base,source(),aligned),/eligible exact identity declarations/);
  const parsed=JSON.parse(texts.corporateActions);parsed.coverage=[];const noCoverage={...texts,corporateActions:JSON.stringify(parsed)};
  const loaded=loadIdentitySources(noCoverage);assert.ok(loaded.available);if(!loaded.available)return;
  const revised={...proposal,identityVersions:{...proposal.identityVersions,corporateActionTableVersion:loaded.sources.versions.corporateActionTableVersion}};
  assert.throws(()=>prepareBankingV3SecurityAdmissionCandidate(base,noCoverage,revised),/declared action coverage/);
});

test('refuses non-staged, mismatched, additional or duplicate securities',()=>{
  const {base,texts,proposal}=setup();
  const already={...base,securities:base.securities.map((s,i)=>i===0?{...s,status:'ASSESSABLE' as const}:s)};
  assert.throws(()=>prepareBankingV3SecurityAdmissionCandidate(already,texts,{...proposal,baseDatasetVersion:computeContentDigest(already)}),/staged dataset security/);
  const extra={...base,securities:[...base.securities,{...base.securities[0]!,securityId:'IN:ISIN:INE090A01021'}]};
  assert.throws(()=>prepareBankingV3SecurityAdmissionCandidate(extra,texts,{...proposal,baseDatasetVersion:computeContentDigest(extra)}),/staged dataset security/);
  const bad={...proposal,updates:proposal.updates.map((u,i)=>i===0?{...u,securityId:'IN:ISIN:INE090A01021'}:u)};
  assert.throws(()=>prepareBankingV3SecurityAdmissionCandidate(base,texts,bad),/exactly one/);
});

test('the exact-byte security proposal cannot reuse an unrelated decision',async()=>{
  const {base,texts,proposal}=setup();
  const {bankingV3SecurityProposalInput,authorizeBankingV3SecurityProposal}=await import('../../src/investment/ingestion/bankingV3SecurityAdmissionAuthorization');
  const {AUTHORIZATION_RECORDS,authorizationBasisOf,citeAuthorizationRecords}=await import('../../src/investment/fundamentals/authorizationRecords');
  const {buildManifest}=await import('../../src/investment/fundamentals/manifest');
  const bytes=Buffer.from(JSON.stringify(proposal));const path='/synthetic/banking-v3-security-admission.json';
  const input=bankingV3SecurityProposalInput(path,bytes);
  assert.notEqual(input.inputDigest,bankingV3SecurityProposalInput(path,Buffer.concat([bytes,Buffer.from(' ')])).inputDigest);
  assert.throws(()=>bankingV3SecurityProposalInput('/synthetic/other.json',bytes),/Unexpected/);
  const record=AUTHORIZATION_RECORDS.find(r=>r.admittedInputs.some(i=>i.datasetVersionsAlone.length===0 && !r.admittedDatasets.some(d=>d.inputDigests.length===1 && d.inputDigests[0]===i.inputDigest)))!;
  const admitted=record.admittedInputs.find(i=>i.datasetVersionsAlone.length===0 && !record.admittedDatasets.some(d=>d.inputDigests.length===1 && d.inputDigests[0]===i.inputDigest))!;
  const recordBytes=readFileSync(join(__dirname,'../../../',record.record));
  const refs=citeAuthorizationRecords([{suppliedPath:record.record,bytes:recordBytes}],[{inputDir:'synthetic',inputDigest:admitted.inputDigest,datasetVersion:()=>''}]);
  const synthetic=buildManifest(base,{provider:'synthetic',licence:'synthetic',now:'2026-10-20T00:00:00Z',importRunId:'synthetic',files:{},sourceRights:{state:'SYNTHETIC',basis:'',note:''}});
  // Manifest is test-only and fabricated in memory; it is not an installed or admitted dataset.
  const manifest={...synthetic,sourceRights:{state:'OPERATOR_ASSERTED' as const,basis:authorizationBasisOf(refs),note:'',authorizationReferences:refs},inputs:[{inputDir:'synthetic',inputDigest:admitted.inputDigest,files:[],issuerIds:[],sectors:[]}]};
  const read={dir:'/synthetic',content:base,manifest};
  assert.throws(()=>authorizeBankingV3SecurityProposal(read,texts,path,bytes,record.record,recordBytes),/not an input/);
  assert.throws(()=>authorizeBankingV3SecurityProposal(read,texts,path,bytes,'fake',Buffer.from('unregistered')),/not an authorization record/);
});

test('the old evidence delta cannot be rebased silently after a security candidate changes the dataset',async()=>{
  const {base,texts,proposal}=setup();
  const candidate=prepareBankingV3SecurityAdmissionCandidate(base,texts,proposal);
  const {prepareBankingV3Delta}=await import('../../src/investment/ingestion/bankingV3Delta');
  assert.throws(()=>prepareBankingV3Delta(candidate.content,{schema:'IIPS_BANKING_V3_Q2FY27_DELTA_V1',baseDatasetVersion:computeContentDigest(base),periods:[],evidence:[]}),/base identity mismatch/);
});

test('synthetic-labelled identities are refused and unrelated dataset security is untouched',()=>{
  const {base,texts,proposal}=setup();
  const syntheticRoster=JSON.parse(texts.roster);syntheticRoster.rosterLabel='SYNTHETIC_FIXTURE';
  assert.throws(()=>prepareBankingV3SecurityAdmissionCandidate(base,{...texts,roster:JSON.stringify(syntheticRoster),dataClass:'OPERATOR_SUPPLIED'},proposal),/Synthetic identity/);
  assert.throws(()=>prepareBankingV3SecurityAdmissionCandidate(base,{...texts,dataClass:'SYNTHETIC_FIXTURE'},proposal),/Synthetic identity/);
  const otherIssuer=issuer({issuerId:'synthetic-unrelated',sector:'Technology'});
  const otherSecurity={issuerId:otherIssuer.issuerId,securityId:'synthetic-other',instrumentType:'EQUITY' as const,status:'OUT_OF_SCOPE' as const,statusReason:'unchanged'};
  const extended={...base,issuers:[...base.issuers,otherIssuer],securities:[...base.securities,otherSecurity]};
  const out=prepareBankingV3SecurityAdmissionCandidate(extended,texts,{...proposal,baseDatasetVersion:computeContentDigest(extended)});
  assert.deepEqual(out.content.securities.at(-1),otherSecurity);
});

test('proposal preparation derives identities but never manufactures authorization or claims coverage',async()=>{
 const {base,texts,proposal}=setup();
 const {buildManifest}=await import('../../src/investment/fundamentals/manifest');
 const {deriveBankingV3SecurityProposal}=await import('../../src/investment/ingestion/bankingV3SecurityProposalPreparation');
 const manifest=buildManifest(base,{provider:'synthetic',licence:'synthetic',now:'2026-10-20T00:00:00Z',importRunId:'synthetic',files:{},sourceRights:{state:'SYNTHETIC',basis:'',note:''}});
 const read={dir:'/synthetic',content:base,manifest},before=JSON.stringify(read);
 const reasons={'HDFC Bank':'test HDFC','ICICI Bank':'test ICICI',SBI:'test SBI','AU SFB':'test AU'};
 const out=deriveBankingV3SecurityProposal(read,texts,proposal.asOf,reasons);
 assert.equal(out.state,'PROPOSAL_NOT_AUTHORIZED_OR_PUBLISHED');assert.equal(out.proposal.baseDatasetVersion,manifest.datasetVersion);
 assert.deepEqual(out.proposal.identityVersions,proposal.identityVersions);assert.equal(JSON.stringify(read),before);
 assert.throws(()=>deriveBankingV3SecurityProposal(read,texts,proposal.asOf,{...reasons,'AU SFB':''}),/bounded status reason/);
 assert.throws(()=>deriveBankingV3SecurityProposal(read,source(),proposal.asOf,reasons),/eligible exact identity/);
 assert.throws(()=>deriveBankingV3SecurityProposal({...read,manifest:{...manifest,datasetVersion:'sha256:changed'}},texts,proposal.asOf,reasons),/base dataset changed/);
});

test('security proposal CLI reads the verified test dataset and source without writing either',async()=>{
 const {mkdtempSync,mkdirSync,writeFileSync,rmSync}=await import('node:fs');const {tmpdir}=await import('node:os');
 const {writeDataset,readDataset}=await import('../../src/investment/ingestion/writer');
 const {prepareSecurityProposalFromArgs}=await import('../../src/investment/cli/prepare-banking-v3-security-proposal');
 const {base,texts,proposal}=setup(),root=mkdtempSync(join(tmpdir(),'security-proposal-test-'));
 try{
  const dataset=join(root,'dataset'),identity=join(root,'identity');mkdirSync(identity);
  writeFileSync(join(identity,'eligible-roster.json'),texts.roster);writeFileSync(join(identity,'listing-map.json'),texts.listingMap);writeFileSync(join(identity,'corporate-actions.json'),texts.corporateActions);
  writeDataset({dir:dataset,content:base,provider:'synthetic',licence:'synthetic',now:'2026-10-20T00:00:00Z',importRunId:'synthetic',sourceRights:{state:'SYNTHETIC',basis:'',note:''}});
  const before=readDataset(dataset).manifest.datasetVersion;
  const args=['--dataset',dataset,'--identity-source',identity,'--as-of',proposal.asOf,'--reason-hdfc','test HDFC','--reason-icici','test ICICI','--reason-sbi','test SBI','--reason-au','test AU'];
  const out=prepareSecurityProposalFromArgs(args) as {state:string;proposal:BankingV3SecurityAdmissionProposal};
  assert.equal(out.state,'PROPOSAL_NOT_AUTHORIZED_OR_PUBLISHED');assert.equal(out.proposal.baseDatasetVersion,before);assert.equal(readDataset(dataset).manifest.datasetVersion,before);
  assert.throws(()=>prepareSecurityProposalFromArgs(args.slice(0,-2)),/Seven named/);
  const output=join(root,'banking-v3-security-admission.json');
  assert.throws(()=>prepareSecurityProposalFromArgs([...args,'--output',join(dataset,'banking-v3-security-admission.json')]),/outside dataset/);
  assert.throws(()=>prepareSecurityProposalFromArgs([...args,'--output',join(root,'wrong.json')]),/Unexpected/);
  const saved=prepareSecurityProposalFromArgs([...args,'--output',output]) as {artifact:string};
  assert.equal(saved.artifact,'NEW_UNAUTHORIZED_PROPOSAL');assert.deepEqual(JSON.parse(readFileSync(output,'utf8')),out.proposal);
  assert.throws(()=>prepareSecurityProposalFromArgs([...args,'--output',output]));
  assert.equal(readDataset(dataset).manifest.datasetVersion,before);
  const actions=JSON.parse(texts.corporateActions);actions.unread=[{id:'hidden'}];writeFileSync(join(identity,'corporate-actions.json'),JSON.stringify(actions));
  assert.throws(()=>prepareSecurityProposalFromArgs(args),/Identity source cannot be read|unread identity records/);assert.equal(readDataset(dataset).manifest.datasetVersion,before);
 }finally{rmSync(root,{recursive:true,force:true});}
});

test('combined preview binds Q2 to the intermediate security candidate, without either admission',async()=>{
 const {base,texts,proposal}=setup();
 const {period}=await import('./w10Fixtures');
 const {buildManifest}=await import('../../src/investment/fundamentals/manifest');
 const {prepareBankingV3CombinedCandidate}=await import('../../src/investment/ingestion/bankingV3CombinedCandidate');
 const manifest=buildManifest(base,{provider:'synthetic',licence:'synthetic',now:'2026-10-20T00:00:00Z',importRunId:'synthetic',files:{},sourceRights:{state:'SYNTHETIC',basis:'',note:''}});
 const read={dir:'/synthetic',content:base,manifest};
 const names=['HDFC_Bank','ICICI_Bank','SBI','AU_SFB'] as const;
 const periods=banks.map(b=>{const q=period({issuerId:b.issuerId,scope:'STANDALONE',fiscal:{periodStart:'2026-07-01',periodEnd:'2026-09-30',fiscalYear:2027},filedAt:'2026-10-17'});return {...q,period:{...q.period,periodType:'QUARTER' as const,quarterIndex:2 as const,quarterForm:'DISCRETE' as const},values:{},derived:{}};});
 const evidence=banks.map((b,i)=>({issuerId:b.issuerId,periodEnd:'2026-09-30',filingRef:periods[i]!.filingRef,input:{issuer:names[i]!,quarter:'Q2FY27',values:{roa:1,roe:10,nim:3,casa:30,gnpa:1,nnpa:0.5,cet1:15,car:20,growth:10,efficiency:40,bookValuePerShare:null,marketClose:null},maskReasons:{},nimBasis:i===0?'IEA':i===2?'WHOLE_BANK':'ISSUER_REPORTED',sourceCaptures:[{sourceRef:'synthetic-source',retrievedLater:true,capturePrecision:'DATE',captureTimestamp:null,captureDate:'2026-10-20'}],valuationProvenance:{bvpsBasis:null,financialPublicationDate:'2026-10-17',closeDate:null}}}));
 const definitions=banks.map(b=>({issuerId:b.issuerId,gnpaGrossAdvancesSourceRef:'synthetic-source',nnpaNetAdvancesSourceRef:'synthetic-source',nimBasisSourceRef:'synthetic-source',coverageSourceRef:'synthetic-source',coveragePercent:75,coverageBasis:'synthetic'}));
 const review={schema:'IIPS_BANKING_V3_Q2_SOURCE_REVIEW_V1',periods,evidence,definitions};
 const reasons={'HDFC Bank':'test HDFC','ICICI Bank':'test ICICI',SBI:'test SBI','AU SFB':'test AU'};
 const before=JSON.stringify({read,texts,review});
 const out=prepareBankingV3CombinedCandidate(read,texts,proposal.asOf,reasons,review);
 assert.equal(out.state,'COMBINED_PREVIEW_NOT_AUTHORIZED_OR_PUBLISHED');
 assert.equal(out.securityProposal.baseDatasetVersion,manifest.datasetVersion);
 assert.equal(out.q2Delta.baseDatasetVersion,out.intermediateDatasetVersion);
 assert.notEqual(out.intermediateDatasetVersion,manifest.datasetVersion);
 assert.notEqual(out.candidateDatasetVersion,out.intermediateDatasetVersion);
 assert.equal(JSON.stringify({read,texts,review}),before);
 assert.match(out.caveat,/no decision/);
 const {prepareBankingV3Delta}=await import('../../src/investment/ingestion/bankingV3Delta');
 assert.throws(()=>prepareBankingV3Delta(base,out.q2Delta),/base identity mismatch/);
 assert.throws(()=>prepareBankingV3CombinedCandidate(read,source(),proposal.asOf,reasons,review),/eligible exact identity declarations/);
 const missing={...evidence[2]!,input:{...evidence[2]!.input,values:{...evidence[2]!.input.values,gnpa:null},maskReasons:{gnpa:'unverified'}}};
 assert.throws(()=>prepareBankingV3CombinedCandidate(read,texts,proposal.asOf,reasons,{...review,evidence:[...evidence.slice(0,2),missing,evidence[3]]}),/GNPA/);
 const masked={...evidence[2]!,input:{...evidence[2]!.input,values:{...evidence[2]!.input.values,gnpa:null,nnpa:null},maskReasons:{gnpa:'SYNTHETIC unresolved basis',nnpa:'SYNTHETIC unresolved basis'}}};
 const partialReview={...review,evidence:[...evidence.slice(0,2),masked,evidence[3]],definitions:definitions.map((d,i)=>i===2?{...d,gnpaGrossAdvancesSourceRef:'',nnpaNetAdvancesSourceRef:''}:d)};
 const partial=prepareBankingV3CombinedCandidate(read,texts,proposal.asOf,reasons,partialReview,true);
 assert.equal(partial.state,'COMBINED_PARTIAL_REVIEW_NOT_AUTHORIZED_OR_PUBLISHED');
 assert.ok(partial.gaps.some(g=>g.includes('GNPA')));assert.ok(partial.gaps.some(g=>g.includes('NNPA')));
 assert.ok(partial.gaps.some(g=>g.includes('GNPA gross-advances source')));assert.ok(partial.gaps.some(g=>g.includes('NNPA net-advances source')));
 assert.equal(partial.q2Delta.evidence[2]!.input.values.gnpa,null);assert.equal(partial.q2Delta.evidence[2]!.input.values.nnpa,null);
 assert.equal(partial.q2Delta.evidence[2]!.input.maskReasons.gnpa,'SYNTHETIC unresolved basis');
 const intermediate=prepareBankingV3SecurityAdmissionCandidate(base,texts,partial.securityProposal);
 const {prepareBankingV3Q2Publication}=await import('../../src/investment/ingestion/bankingV3DeltaPublication');
 const partialBase={...read,content:intermediate.content,manifest:{...manifest,datasetVersion:intermediate.candidateDatasetVersion}};
 assert.throws(()=>prepareBankingV3Q2Publication(partialBase,'/synthetic/banking-v3-q2fy27-delta.json',Buffer.from(JSON.stringify(partial.q2Delta)),'/synthetic/record',Buffer.from('not a decision')),/Q2 core evidence gaps/);
 assert.throws(()=>prepareBankingV3Q2Publication(partialBase,'/synthetic/banking-v3-q2fy27-delta.json',Buffer.from(JSON.stringify(partial.q2Delta)),'/synthetic/record',Buffer.from('not a decision'),{allowMaskedSbiNpa:true}),/verified base with recorded input provenance/);
 assert.equal(JSON.stringify({read,texts,review}),before);

 const {mkdtempSync,mkdirSync,writeFileSync,rmSync,readdirSync}=await import('node:fs');
 const {tmpdir}=await import('node:os');
 const {writeDataset,readDataset}=await import('../../src/investment/ingestion/writer');
 const {inspectCombinedCandidateFromArgs}=await import('../../src/investment/cli/inspect-banking-v3-combined-candidate');
 const root=mkdtempSync(join(tmpdir(),'bank-combined-preview-'));
 try {
  const dataset=join(root,'dataset'),identity=join(root,'identity'),reviewPath=join(root,'review.json');mkdirSync(identity);
  writeFileSync(join(identity,'eligible-roster.json'),texts.roster);writeFileSync(join(identity,'listing-map.json'),texts.listingMap);writeFileSync(join(identity,'corporate-actions.json'),texts.corporateActions);writeFileSync(reviewPath,JSON.stringify(review));
  writeDataset({dir:dataset,content:base,provider:'synthetic',licence:'synthetic',now:'2026-10-20T00:00:00Z',importRunId:'synthetic',sourceRights:{state:'SYNTHETIC',basis:'',note:''}});
  const version=readDataset(dataset).manifest.datasetVersion,files=readdirSync(root);
  const args=['--dataset',dataset,'--identity-source',identity,'--review',reviewPath,'--as-of',proposal.asOf,'--reason-hdfc','test HDFC','--reason-icici','test ICICI','--reason-sbi','test SBI','--reason-au','test AU'];
  const cli=inspectCombinedCandidateFromArgs(args) as {state:string;intermediateDatasetVersion:string;q2Delta:{baseDatasetVersion:string}};
  assert.equal(cli.state,'COMBINED_PREVIEW_NOT_AUTHORIZED_OR_PUBLISHED');assert.equal(cli.q2Delta.baseDatasetVersion,cli.intermediateDatasetVersion);
  assert.equal(readDataset(dataset).manifest.datasetVersion,version);assert.deepEqual(readdirSync(root),files);
  assert.throws(()=>inspectCombinedCandidateFromArgs([...args,'--output',join(root,'output.json')]),/Eight named/);
  writeFileSync(reviewPath,JSON.stringify(partialReview));
  assert.throws(()=>inspectCombinedCandidateFromArgs(args),/GNPA/);
  const cliMasked=inspectCombinedCandidateFromArgs([...args,'--allow-masked-sbi-npa']) as {state:string;maskedSbiNpaPolicy:string;q2Delta:{evidence:{input:{values:{gnpa:number|null}}}[]}};
  assert.equal(cliMasked.state,'COMBINED_PREVIEW_NOT_AUTHORIZED_OR_PUBLISHED');assert.equal(cliMasked.maskedSbiNpaPolicy,'EXPLICIT_OPT_IN_WITHHOLD_IF_MASKED');assert.equal(cliMasked.q2Delta.evidence[2]!.input.values.gnpa,null);
  assert.throws(()=>inspectCombinedCandidateFromArgs([...args,'--allow-masked-sbi-npa','--allow-incomplete']),/mutually exclusive/);
  assert.throws(()=>inspectCombinedCandidateFromArgs([...args,'--allow-masked-sbi-npa','--allow-masked-sbi-npa']),/Repeated/);
  const cliPartial=inspectCombinedCandidateFromArgs([...args,'--allow-incomplete']) as {state:string;gaps:string[]};
  assert.equal(cliPartial.state,'COMBINED_PARTIAL_REVIEW_NOT_AUTHORIZED_OR_PUBLISHED');assert.ok(cliPartial.gaps.some(g=>g.includes('NNPA')));
  assert.equal(readDataset(dataset).manifest.datasetVersion,version);assert.deepEqual(readdirSync(root),files);

 } finally {rmSync(root,{recursive:true,force:true});}
});


test('security authorization CLI cannot turn a synthetic base or invented record into an admission',async()=>{
 const {base,texts,proposal}=setup();
 const {mkdtempSync,mkdirSync,writeFileSync,rmSync,readdirSync}=await import('node:fs');
 const {tmpdir}=await import('node:os');
 const {writeDataset,readDataset}=await import('../../src/investment/ingestion/writer');
 const {inspectSecurityAuthorizationFromArgs}=await import('../../src/investment/cli/inspect-banking-v3-security-authorization');
 const root=mkdtempSync(join(tmpdir(),'bank-security-decision-'));
 try {
  const dataset=join(root,'dataset'),identity=join(root,'identity'),candidate=join(root,'banking-v3-security-admission.json'),record=join(root,'record.md');mkdirSync(identity);
  writeFileSync(join(identity,'eligible-roster.json'),texts.roster);writeFileSync(join(identity,'listing-map.json'),texts.listingMap);writeFileSync(join(identity,'corporate-actions.json'),texts.corporateActions);
  writeDataset({dir:dataset,content:base,provider:'synthetic',licence:'synthetic',now:'2026-10-20T00:00:00Z',importRunId:'synthetic',sourceRights:{state:'SYNTHETIC',basis:'',note:''}});
  writeFileSync(candidate,JSON.stringify(proposal));writeFileSync(record,'not a registered decision');
  const version=readDataset(dataset).manifest.datasetVersion,files=readdirSync(root);
  const args=['--dataset',dataset,'--identity-source',identity,'--proposal',candidate,'--authorization-record',record];
  assert.throws(()=>inspectSecurityAuthorizationFromArgs(args),/verified base with recorded input provenance/);
  assert.throws(()=>inspectSecurityAuthorizationFromArgs([...args,'--execute']),/Four named/);
  assert.throws(()=>inspectSecurityAuthorizationFromArgs([...args.slice(0,-2),'--proposal',record]),/duplicate/);
  assert.equal(readDataset(dataset).manifest.datasetVersion,version);assert.deepEqual(readdirSync(root),files);
 } finally {rmSync(root,{recursive:true,force:true});}
});
