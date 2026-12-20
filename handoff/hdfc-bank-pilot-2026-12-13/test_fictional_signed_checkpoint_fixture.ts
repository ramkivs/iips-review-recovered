import {test} from 'node:test';
import assert from 'node:assert/strict';
import {rmSync} from 'node:fs';
import {createFictionalArchive} from './fictional_quarterly_archive_fixture';
import {makeFictionalAuthority} from './fictional_signed_checkpoint_fixture';
const clean=(root:string)=>rmSync(root,{recursive:true,force:true});
const has=(r:ReturnType<ReturnType<typeof makeFictionalAuthority>['replay']>,issue:string)=>assert.ok(r.state==='WITHHELD'&&r.issues.includes(issue),JSON.stringify(r));
test('authenticated fictional checkpoint replays no earlier than its date; later revision remains ambiguous',()=>{
 const old=createFictionalArchive(false),latest=createFictionalArchive(true),a=makeFictionalAuthority();try{
  const original=a.issue(old.root,old.indexDigest,'2026-10-17'),updated=a.issue(latest.root,latest.indexDigest,'2026-12-14');
  has(a.replay([original,updated],'2026-10-16'),'NO_PUBLIC_CHECKPOINT');
  const r=a.replay([updated,original],'2026-12-13');assert.equal(r.state,'SIGNED_FICTIONAL_REPLAY_ONLY');if(r.state==='SIGNED_FICTIONAL_REPLAY_ONLY')assert.equal(r.version,'original');
  has(a.replay([original,updated],'2026-12-14'),'AMBIGUOUS_PUBLIC_VERSIONS');
 }finally{clean(old.root);clean(latest.root)}});
test('changed signed claims and unknown signer are not trusted',()=>{
 const old=createFictionalArchive(false),a=makeFictionalAuthority(),b=makeFictionalAuthority();try{const c=a.issue(old.root,old.indexDigest,'2026-10-17');
  has(a.replay([{...c,payload:{...c.payload,indexDigest:'a'.repeat(64)}}],'2026-12-13'),'SIGNATURE_INVALID');
  has(a.replay([b.issue(old.root,old.indexDigest,'2026-10-17')],'2026-12-13'),'SIGNATURE_INVALID');
  has(a.replay([{...c,payload:{...c.payload,permittedUse:'LIVE'}}],'2026-12-13'),'CHECKPOINT_CLAIM_INVALID');
 }finally{clean(old.root)}});
test('a checkpoint cannot claim a version published after checkpoint date',()=>{
 const archive=createFictionalArchive(true),a=makeFictionalAuthority();try{const bad=a.issue(archive.root,archive.indexDigest,'2026-10-17');has(a.replay([bad],'2026-12-13'),'CHECKPOINT_CONTAINS_FUTURE_OR_UNKNOWN_VERSION');}finally{clean(archive.root)}});
test('competing same-day checkpoints withhold without invented ordering',()=>{
 const archive=createFictionalArchive(false),a=makeFictionalAuthority();try{const c=a.issue(archive.root,archive.indexDigest,'2026-10-17');has(a.replay([c,c],'2026-12-13'),'AMBIGUOUS_CHECKPOINT');}finally{clean(archive.root)}});
test('a signed incomplete index is still an unsupported completeness assertion',()=>{
 const old=createFictionalArchive(false),a=makeFictionalAuthority();try{const c=a.issue(old.root,old.indexDigest,'2026-12-14');const r=a.replay([c],'2026-12-14');assert.equal(r.state,'SIGNED_FICTIONAL_REPLAY_ONLY');if(r.state==='SIGNED_FICTIONAL_REPLAY_ONLY')assert.match(r.limitations.join(' '),/does not prove completeness/);}finally{clean(old.root)}});
