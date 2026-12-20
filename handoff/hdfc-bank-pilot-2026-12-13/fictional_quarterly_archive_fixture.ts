// Offline archive/replay experiment. No arbitrary source bytes or issuer inputs:
// createFictionalArchive writes only literals below into a NEW system temp folder.
// It is NOT an authorized evidence producer and must never be used for real filings.
import {createHash} from 'node:crypto';
import {mkdtempSync,mkdirSync,writeFileSync,readFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {inspectQuarterlyEvidenceBytes, QUARTERLY_BANKING_SCHEMA, type QuarterlyBankingRequestClaim, type QuarterlyBankingLeafClaim} from '../../iips-platform/src/investment/quarterly-banking';

const ISSUER='FICTIONAL_TEST_BANK_ONLY',END='2026-09-30',ORIGINAL_DATE='2026-10-17',REVISION_DATE='2026-12-14';
const bases:Record<string,string>={ROA:'REPORTED_ANNUALIZED_AVERAGE_ASSETS',ROE:'REPORTED_ANNUALIZED_AVERAGE_EQUITY',NIM:'REPORTED_ANNUALIZED_AVERAGE_INTEREST_EARNING_ASSETS',CASA:'PERIOD_END_CASA_TO_DEPOSITS',GNPA:'PERIOD_END_GROSS_NPA_TO_GROSS_ADVANCES',NNPA:'PERIOD_END_NET_NPA_TO_NET_ADVANCES',CET1:'PERIOD_END_CET1_TO_RWA',CAR:'PERIOD_END_TOTAL_CAPITAL_TO_RWA'};
const digest=(bytes:Uint8Array)=>createHash('sha256').update(bytes).digest('hex');
const bytesByVersion={original:Buffer.from('fictional original bundle and cells'),revision:Buffer.from('fictional revised bundle and cells')} as const;
type Version='original'|'revision';
type Entry={version:Version;sha256:string;published:string};
type Archive={schema:'fictional-quarter-archive/1';issuer:string;periodEnd:string;versions:Entry[]};
export function createFictionalArchive(includeRevision:boolean):{root:string;indexDigest:string} {
 const root=mkdtempSync(join(tmpdir(),'quarterly-fictional-archive-'));mkdirSync(join(root,'objects'));
 const ids:Version[]=includeRevision?['original','revision']:['original'];
 const versions:Entry[]=ids.map((version:Version)=>{
  const b=bytesByVersion[version],sha256=digest(b);writeFileSync(join(root,'objects',sha256),b,{flag:'wx'});
  return {version,sha256,published:version==='original'?ORIGINAL_DATE:REVISION_DATE};
 });
 const archive:Archive={schema:'fictional-quarter-archive/1',issuer:ISSUER,periodEnd:END,versions};
 const index=Buffer.from(JSON.stringify(archive));writeFileSync(join(root,'index.json'),index,{flag:'wx'});
 return {root,indexDigest:digest(index)};
}
const day=(x:unknown):number|null=>{
 if(typeof x!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(x))return null;
 const d=new Date(x+'T00:00:00Z');return Number.isFinite(d.getTime())&&d.toISOString().slice(0,10)===x?d.getTime()/86400000:null;
};
export type ReplayResult={state:'WITHHELD';issues:readonly string[]} | {state:'FICTIONAL_REPLAY_ONLY';version:Version;sourceDigest:string;indexDigest:string;limitations:readonly string[]};
export function replayFictionalArchive(root:string,expectedIndexDigest:string,asOf:string):ReplayResult {
 const no=(...issues:string[]):ReplayResult=>({state:'WITHHELD',issues});
 const now=day(asOf);if(now===null)return no('INVALID_DATE');
 if(!/^[a-f0-9]{64}$/.test(expectedIndexDigest))return no('INDEX_DIGEST_INVALID');
 try {
  const index=readFileSync(join(root,'index.json'));
  if(digest(index)!==expectedIndexDigest)return no('INDEX_DIGEST_MISMATCH');
  const a=JSON.parse(index.toString('utf8')) as Archive;
  if(a.schema!=='fictional-quarter-archive/1'||a.issuer!==ISSUER||a.periodEnd!==END||!Array.isArray(a.versions))return no('INDEX_INVALID');
  const seen=new Set<string>(),eligible:Entry[]=[];
  for(const e of a.versions){
   if((e.version!=='original'&&e.version!=='revision')||seen.has(e.version)||!/^[a-f0-9]{64}$/.test(e.sha256))return no('VERSION_INVALID');
   seen.add(e.version);const published=day(e.published),end=day(a.periodEnd)!;
   if(published===null||published<end)return no('PUBLICATION_DATE_INVALID');
   if(published<=now&&end<=now)eligible.push(e);
  }
  if(eligible.length===0)return no('NO_PUBLIC_VERSION');
  if(eligible.length!==1)return no('AMBIGUOUS_PUBLIC_VERSIONS');
  const selected=eligible[0],contents=readFileSync(join(root,'objects',selected.sha256));
  // Verify bytes independently of path and declared object identifier.
  if(digest(contents)!==selected.sha256)return no('OBJECT_SHA_MISMATCH');
  const leaves:QuarterlyBankingLeafClaim[]=Object.entries(bases).map(([field,basis])=>({field,valueDecimal:'1.2',unit:'PERCENT',basis,issuerId:ISSUER,statementScope:'STANDALONE',periodEnd:END,snapshotVersion:selected.version,sourceRef:'fictional-object',sourceSha256:selected.sha256,sourcePublishedDate:selected.published,cellLocator:'fictional row '+field,disclosureEvidenceRef:'fictional-notice',permissionEvidenceRef:'fictional-permission'}));
  const claim:QuarterlyBankingRequestClaim={schema:QUARTERLY_BANKING_SCHEMA,asOfEodDate:asOf,portfolioId:'fictional',portfolioRevision:1,holdingIndex:0,securityId:'fictional',issuerId:ISSUER,periodType:'QUARTER',statementScope:'STANDALONE',periodStart:'2026-07-01',periodEnd:END,snapshotVersion:selected.version,snapshotSha256:selected.sha256,snapshotPublishedDate:selected.published,leaves};
  const evidence={snapshotSourceRef:'fictional-object',sources:[{sourceRef:'fictional-object',publishedDate:selected.published,disclosureEvidenceRef:'fictional-notice',permissionEvidenceRef:'fictional-permission',bytes:contents}]};
  const checked=inspectQuarterlyEvidenceBytes(claim,evidence);
  const baseline=new Set(['QUARTERLY_PATH_DISABLED','IDENTITY_UNVERIFIED','SOURCE_AUTHENTICITY_UNVERIFIED','SOURCE_HISTORY_UNVERIFIED','SOURCE_RIGHTS_UNVERIFIED','METHODOLOGY_AND_POLICY_UNAPPROVED']);
  const errors=checked.issues.filter(issue=>!baseline.has(issue));
  if(errors.length)return no(...errors);
  return {state:'FICTIONAL_REPLAY_ONLY',version:selected.version,sourceDigest:selected.sha256,indexDigest:expectedIndexDigest,limitations:['Fixed fictional literals only, not HDFC or a score.','Index pin and completeness are caller assertions; neither proves provenance or historical availability.','No identity, source rights, value extraction or approved methodology.','No production route or certified W11 execution.']};
 }catch{return no('ARCHIVE_UNAVAILABLE_OR_INVALID');}
}
