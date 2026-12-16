/** Local canonical JSON digest, equivalent to w11deGate.datasetDigestOf, for Consumer-only artifacts. */
import {createHash} from 'node:crypto';
export function consumerDigestOf(value:unknown):string {
 const canonical=(x:unknown):unknown=>{
  if(Array.isArray(x))return x.map(canonical);
  if(x!==null&&typeof x==='object')return Object.fromEntries(Object.entries(x as Record<string,unknown>)
   .filter(([,v])=>v!==undefined).sort(([a],[b])=>a<b?-1:a>b?1:0).map(([k,v])=>[k,canonical(v)]));
  return x;
 };
 return createHash('sha256').update(JSON.stringify(canonical(value))).digest('hex');
}
