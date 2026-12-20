// Personal, offline Q2 pilot revision selection. No network, production route,
// source discovery, or W10/W11 change. Source/date assertions are manual only.
import {readFileSync,statSync} from 'node:fs';
import {HDFC_LOCAL_PILOT,localHdfcQ2Score,type LocalPilot,type LocalRatio} from './local_hdfc_q2_score';
const EOD='2026-12-13',END='2026-09-30';
const day=(s:unknown):s is string=>{if(typeof s!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(s))return false;const d=new Date(s+'T00:00:00Z');return Number.isFinite(d.getTime())&&d.toISOString().slice(0,10)===s;};
const object=(v:unknown):Record<string,unknown>|null=>v!==null&&typeof v==='object'&&!Array.isArray(v)?v as Record<string,unknown>:null;
const text=(v:unknown):v is string=>typeof v==='string'&&v.trim().length>0&&v.length<=200;

/** Fixed HDFC Q2 EOD: select latest manually asserted version; no completeness proof. */
export function scoreLocalQ2RevisionArchive(input:unknown) {
 const archive=object(input);
 if(!archive||archive.schema!=='hdfc-q2-manual-revisions-v1'||archive.asOfEod!==EOD||!Array.isArray(archive.versions)||archive.versions.length===0||archive.versions.length>100)throw Error('Invalid revision archive or pilot cutoff.');
 const ids=new Set<string>();
 const versions=archive.versions.map((v:unknown)=>{
  const r=object(v);if(!r||!text(r.versionId)||ids.has(r.versionId)||!day(r.availableDate)||r.availableDate<END)throw Error('Revision identity or date invalid or duplicated.');
  ids.add(r.versionId);return r as {versionId:string;availableDate:string;manualReviewConfirmed:unknown;ratios:unknown};
 });
 const eligible=versions.filter(v=>v.availableDate<=EOD).sort((a,b)=>a.availableDate<b.availableDate?1:a.availableDate>b.availableDate?-1:0);
 if(!eligible.length)throw Error('No version available by pilot EOD.');
 const chosen=eligible[0]!;
 if(eligible.length>1&&eligible[1]!.availableDate===chosen.availableDate)throw Error('Multiple latest versions on same day; manual revision ordering required.');
 if(chosen.manualReviewConfirmed!==true||!Array.isArray(chosen.ratios)||chosen.ratios.length!==8)throw Error('Latest eligible version needs manual review and eight ratios; no older fallback.');
 for(const raw of chosen.ratios){
  const r=object(raw);
  if(!r||!day(r.dateEvidence)||r.dateEvidence>chosen.availableDate)throw Error('Ratio evidence date missing or later than selected version.');
 }
 const pilot:LocalPilot={issuer:'HDFC Bank Ltd',scope:'STANDALONE',periodEnd:END,asOfEod:EOD,ratios:chosen.ratios as LocalRatio[]};
 const result=localHdfcQ2Score(pilot);
 return {state:'LOCAL_PROVISIONAL_ONLY' as const,selectedVersion:chosen.versionId,claimedAvailableDate:chosen.availableDate,
  caveat:'Manual version dates, source details and revision completeness are not independently verified. This considers only supplied versions; no automatic filing discovery.',result};
}
export function manualRevisionTemplate() {
 return {schema:'hdfc-q2-manual-revisions-v1',asOfEod:EOD,versions:[{versionId:'',availableDate:null,manualReviewConfirmed:false,ratios:HDFC_LOCAL_PILOT.ratios.map(r=>({...r}))}]};
}
if(require.main===module){
 try {
  if(process.argv.length===3&&process.argv[2]==='--template'){console.log(JSON.stringify(manualRevisionTemplate(),null,2));}
  else {
  if(process.argv.length!==3)throw Error('Usage: tsx local_hdfc_q2_revisions.ts <manual-revisions.json> | --template');
  const path=process.argv[2]!;const st=statSync(path);if(!st.isFile()||st.size>1024*1024)throw Error('Input must be a file of at most 1 MB.');
  const archive=JSON.parse(readFileSync(path,'utf8'));console.log(JSON.stringify(scoreLocalQ2RevisionArchive(archive),null,2));
  }
 } catch(error){console.error(error instanceof Error?error.message:'Revision selection failed');process.exitCode=1;}
}
