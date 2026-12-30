import {test} from 'node:test';
import assert from 'node:assert/strict';
import {cpSync,mkdtempSync,mkdirSync,readFileSync,readdirSync,rmSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {inspectBankingV3Runtime,run} from '../../src/investment/cli/inspect-banking-v3-runtime';
import {readDataset,writeDataset} from '../../src/investment/ingestion/writer';
import {datasetContentDigest} from '../../src/investment/execution';
import {identitySourceTexts} from './identityFixture';
import {issuer} from './w10Fixtures';
import type {DatasetContent} from '../../src/investment/fundamentals/types';

function files(dir:string):Record<string,string> {
  const out:Record<string,string>={};
  for(const d of readdirSync(dir,{withFileTypes:true})) {
    const p=join(dir,d.name);
    if(d.isDirectory()) for(const [k,v] of Object.entries(files(p))) out[`${d.name}/${k}`]=v;
    else if(d.isFile()) out[d.name]=readFileSync(p,'utf8');
  }
  return out;
}
test('bounded inspection verifies the dataset and identity without writes or portfolio disclosure',()=>{
  const root=mkdtempSync(join(tmpdir(),'bank-v3-inspect-'));
  try {
    const dataset=join(root,'investment','dataset'),identity=join(root,'investment','identity');
    const content:DatasetContent={issuers:[issuer({issuerId:'IN:CIN:L65920MH1994PLC080618',sector:'Banking'})],
      securities:[],listings:[],periods:[],prices:[],corporateActions:[],operatingMetrics:[],issues:[]};
    const written=writeDataset({dir:dataset,content,provider:'synthetic',licence:'synthetic',now:'2026-10-20T00:00:00Z',importRunId:'test',sourceRights:{state:'SYNTHETIC',basis:'',note:''}});
    mkdirSync(identity,{recursive:true});const t=identitySourceTexts();
    writeFileSync(join(identity,'eligible-roster.json'),t.roster);writeFileSync(join(identity,'listing-map.json'),t.listingMap);writeFileSync(join(identity,'corporate-actions.json'),t.corporateActions);
    writeFileSync(join(root,'secret-portfolio.json'),'SECRET_PERSONAL_PORTFOLIO_DO_NOT_PRINT');
    const before=files(root);
    const result=inspectBankingV3Runtime(root) as {dataset:{state:string;manifestDatasetVersion:string;executionContentDigest:string;bankStatuses:{name:string;issuerMatches:number}[]};identity:{state:string;dataClass:string};externalConsumerPin:{state:string};writes:boolean;scoring:boolean;authorization:boolean};
    assert.equal(result.dataset.state,'VERIFIED_READ');assert.equal(result.dataset.manifestDatasetVersion,written.manifest.datasetVersion);
    // Execution identity is computed from the persisted, normalized readback.
    assert.equal(result.dataset.executionContentDigest,datasetContentDigest(readDataset(dataset).content));
    assert.equal(result.dataset.bankStatuses.length,4);assert.equal(result.dataset.bankStatuses[0]?.issuerMatches,1);
    assert.equal(result.identity.state,'AVAILABLE');assert.equal(result.identity.dataClass,'SYNTHETIC_FIXTURE');
    assert.equal(result.externalConsumerPin.state,'NOT_INSPECTED');assert.equal(result.writes,false);assert.equal(result.scoring,false);assert.equal(result.authorization,false);
    assert.doesNotMatch(JSON.stringify(result),/SECRET_PERSONAL_PORTFOLIO/);assert.deepEqual(files(root),before);
    writeFileSync(join(dataset,'issuers.json'),'[]');
    const tamperedBefore=files(root);
    const tampered=inspectBankingV3Runtime(root) as {dataset:{state:string}};
    assert.equal(tampered.dataset.state,'UNAVAILABLE_OR_FAILED_VERIFICATION');
    assert.deepEqual(files(root),tamperedBefore);
  } finally {rmSync(root,{recursive:true,force:true});}
});
test('missing or tampered data is reported without claiming verification and no files are created',()=>{
  const root=mkdtempSync(join(tmpdir(),'bank-v3-inspect-missing-'));
  try {
    const result=inspectBankingV3Runtime(root) as {dataset:{state:string};identity:{state:string};externalConsumerPin:{state:string}};
    assert.equal(result.dataset.state,'UNAVAILABLE_OR_FAILED_VERIFICATION');assert.equal(result.identity.state,'UNAVAILABLE');
    assert.equal(result.externalConsumerPin.state,'NOT_INSPECTED');assert.deepEqual(readdirSync(root),[]);
    assert.equal(run([]),2);
  } finally {rmSync(root,{recursive:true,force:true});}
});
test('identity inspection distinguishes an alternate issuer key from true security absence',()=>{
  const root=mkdtempSync(join(tmpdir(),'bank-v3-alternate-'));
  try {
    const dir=join(root,'investment','identity');mkdirSync(dir,{recursive:true});
    const t=identitySourceTexts();
    const roster=JSON.parse(t.roster) as {issuers:unknown[];securities:unknown[]};
    roster.issuers.push({issuerId:'IN:EQISIN:INE040A01034',legalName:'Synthetic alternate key',cin:null,equityIsin:'INE040A01034',issuerKeyBasis:'EQUITY_ISIN',sector:'Banking',subSegment:null,status:'ELIGIBLE',statusReason:null,foreignIssuer:false});
    roster.securities.push({securityId:'IN:ISIN:INE040A01034',issuerId:'IN:EQISIN:INE040A01034',isin:'INE040A01034',instrumentType:'EQUITY',status:'ASSESSABLE',statusReason:null});
    writeFileSync(join(dir,'eligible-roster.json'),JSON.stringify(roster));writeFileSync(join(dir,'listing-map.json'),t.listingMap);writeFileSync(join(dir,'corporate-actions.json'),t.corporateActions);
    const out=inspectBankingV3Runtime(root) as {identity:{state:string;banks:{name:string;issuerMatches:number;securityMatches:number;sameIsinIssuerMatches:number;sameSecurityAnyIssuerMatches:number;alternateIssuerKeyPresent:boolean}[]}};
    assert.equal(out.identity.state,'AVAILABLE');const hdfc=out.identity.banks.find(b=>b.name === 'HDFC Bank')!;
    assert.equal(hdfc.issuerMatches,0);assert.equal(hdfc.securityMatches,0);
    assert.equal(hdfc.sameIsinIssuerMatches,1);assert.equal(hdfc.sameSecurityAnyIssuerMatches,1);assert.equal(hdfc.alternateIssuerKeyPresent,true);
  } finally {rmSync(root,{recursive:true,force:true});}
});

test('review-only merge uses current source as read, reports conflicts and writes nothing',()=>{
  const root=mkdtempSync(join(tmpdir(),'bank-v3-merge-review-'));
  try {
    const id=join(root,'investment','identity');mkdirSync(join(root,'investment'),{recursive:true});
    const repo=join(__dirname,'../../..');
    cpSync(join(repo,'outputs/iid-s6-3-broad-preserving-composite/source-inputs/arena-coding-uploads'),id,{recursive:true});
    const before=files(root);
    const subset=join(repo,'handoff/banking-v3-blueprint/q2-identity-review-only');
    const out=inspectBankingV3Runtime(root,subset) as {reviewOnlyIdentityMerge:{state:string;counts:{issuers:number;securities:number;listings:number;actions:number};caveat:string}};
    assert.equal(out.reviewOnlyIdentityMerge.state,'SIMULATED_NOT_INSTALLABLE');
    assert.deepEqual(out.reviewOnlyIdentityMerge.counts,{sources:2,issuers:69,securities:69,listings:70,actions:0});
    assert.match(out.reviewOnlyIdentityMerge.caveat,/no promotion.*corporate-action coverage/);
    const dup=inspectBankingV3Runtime(root,id) as {reviewOnlyIdentityMerge:{state:string;refusalCodes:string[]}};
    assert.equal(dup.reviewOnlyIdentityMerge.state,'REFUSED');assert.ok(dup.reviewOnlyIdentityMerge.refusalCodes.includes('DUPLICATE_SOURCE_DIR'));
    assert.deepEqual(files(root),before);
  } finally {rmSync(root,{recursive:true,force:true});}
});
