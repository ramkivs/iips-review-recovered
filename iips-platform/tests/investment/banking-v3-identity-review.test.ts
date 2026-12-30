import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {readIdentitySourceSet,mergeIdentitySourceSets} from '../../src/investment/identity/provision';

const repo=join(__dirname,'../../..');
const review=join(repo,'handoff/banking-v3-blueprint/q2-identity-review-only');
const p3a=join(repo,'evidence/real-issuer/P3A-CUSTODY-2026-12-25');
const knownBaseline=join(repo,'outputs/iid-s6-3-broad-preserving-composite/source-inputs/arena-coding-uploads');
const ids=new Set(['IN:CIN:L65920MH1994PLC080618','IN:CIN:L65190GJ1994PLC021012','IN:EQISIN:INE062A01020','IN:CIN:L36911RJ1996PLC011381']);
const json=(dir:string,file:string)=>JSON.parse(readFileSync(join(dir,file),'utf8')) as Record<string,any>;

test('review-only bank identities preserve source records and make no action coverage claim',()=>{
  const source=json(p3a,'eligible-roster.json'),r=json(review,'eligible-roster.json');
  const sourceMap=json(p3a,'listing-map.json'),map=json(review,'listing-map.json');
  for(const field of ['issuers','securities'] as const) {
    assert.deepEqual(r[field],source[field].filter((row:{issuerId:string})=>ids.has(row.issuerId)));
    assert.equal(r[field].length,4);
  }
  assert.deepEqual(map.entries,sourceMap.entries.filter((row:{issuerId:string})=>ids.has(row.issuerId)));
  assert.equal(map.entries.length,4);
  assert.ok(r.issuers.every((i:{status:string})=>i.status === 'EXCLUDED'));
  assert.ok(r.securities.every((s:{status:string})=>s.status === 'OUT_OF_SCOPE'));
  assert.ok(map.entries.every((l:{effectiveFrom:string})=>l.effectiveFrom === '2026-12-24'));
  assert.deepEqual(json(review,'corporate-actions.json'),{schemaVersion:'IIPS_INVESTMENT_IDENTITY_V1',actions:[]});
});

test('the governed merger can simulate the staged subset with the separate known baseline, without publishing',()=>{
  const a=readIdentitySourceSet(knownBaseline),b=readIdentitySourceSet(review);
  assert.ok(a.ok);assert.ok(b.ok);
  if(!a.ok || !b.ok) return;
  const merged=mergeIdentitySourceSets([a.set,b.set]);
  assert.equal(merged.ok,true);assert.deepEqual(merged.counts,{sources:2,issuers:69,securities:69,listings:70,actions:0});
  assert.ok(merged.disclosures.some(v=>v.includes('EMPTY')));
  // This fixture has a different roster digest from the operator-reported H: roster.
  // Success here is not proof that an installed merge would succeed.
});
