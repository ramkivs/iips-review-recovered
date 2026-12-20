import {test} from 'node:test';
import assert from 'node:assert/strict';
import {rmSync} from 'node:fs';
import {createFictionalArchive} from './fictional_quarterly_archive_fixture';
import {makeFictionalAuthority} from './fictional_signed_checkpoint_fixture';

test('omitting a newer signed checkpoint permits stale-history replay: independently governed discovery is required',()=>{
 const old=createFictionalArchive(false),newer=createFictionalArchive(true),a=makeFictionalAuthority();
 try {
  const c1=a.issue(old.root,old.indexDigest,'2026-10-17'),c2=a.issue(newer.root,newer.indexDigest,'2026-12-14');
  const all=a.replay([c1,c2],'2026-12-14');assert.equal(all.state,'WITHHELD');if(all.state==='WITHHELD')assert.ok(all.issues.includes('AMBIGUOUS_PUBLIC_VERSIONS'));
  const omitted=a.replay([c1],'2026-12-14');assert.equal(omitted.state,'SIGNED_FICTIONAL_REPLAY_ONLY');
  // Expected test-only failure mode: the verifier cannot discover omitted checkpoints.
  if(omitted.state==='SIGNED_FICTIONAL_REPLAY_ONLY')assert.match(omitted.limitations.join(' '),/does not prove completeness/);
 } finally {rmSync(old.root,{recursive:true,force:true});rmSync(newer.root,{recursive:true,force:true});}
});
