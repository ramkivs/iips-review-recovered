// TEST-ONLY request-shape exploration, not a W11 plan or authority to execute.
import {createHash} from 'node:crypto';
import {canonicalJson} from '../../iips-platform/src/investment/qualification';
import {fields} from './banking_quarterly_score_spike';
import {Snapshot} from './banking_versioned_score_spike';
import {Cell,Source,checkSyntheticLineage} from './banking_quarterly_lineage_score_fixture';

type Line = Readonly<{field:string;value:number;unit:string;basis:string;periodEnd:string;statementScope:'STANDALONE';versionId:string;sourceId:string;sourceSha256:string;sourcePublished:string;disclosureRef:string;permissionRef:string;locator:string}>;
type Bundle = Readonly<{schema:'fictional-quarterly-request/0';issuer:string;engineId:'sector.banking';asOf:string;periodType:'QUARTER';periodEnd:string;statementScope:'STANDALONE';versionId:string;bundleSha256:string;bundlePublished:string;bundleDisclosureRef:string;bundlePermissionRef:string;inputs:Readonly<Record<string,number>>;lineage:readonly Line[]}>;
export type RequestResult={state:'WITHHELD';issues:readonly string[]} | {state:'SYNTHETIC_REQUEST_ONLY';request:Bundle;digest:string};
function freeze<T>(v:T):T {if(v!==null && typeof v==='object' && !Object.isFrozen(v)){for(const child of Object.values(v))freeze(child);Object.freeze(v);}return v;}
export function requestDigest(request:Bundle):string {return 'sha256:'+createHash('sha256').update(canonicalJson(request)).digest('hex');}
export function prepareFictionalQuarter(root:string,snapshots:Snapshot[],sources:Source[],cellsByVersion:Record<string,Cell[]>,issuer:string,asOf:string,pin?:string):RequestResult {
 // Detach from caller-owned mutable objects before any checking or request construction.
 const copy=structuredClone({snapshots,sources,cellsByVersion});
 const checked=checkSyntheticLineage(root,copy.snapshots,copy.sources,copy.cellsByVersion,issuer,asOf,pin);
 if(checked.state==='WITHHELD')return freeze({state:'WITHHELD',issues:[...checked.issues]});
 const s=checked.snapshot;
 const lineage=Object.entries(fields).map(([name,[field]])=>{
  const o=s.observations.find(x=>x.field===name)!,c=checked.cells.find(x=>x.field===name)!,source=checked.sources.find(x=>x.id===c.sourceId)!;
  return {field,value:o.value,unit:o.unit,basis:o.basis,periodEnd:s.periodEnd,statementScope:'STANDALONE' as const,versionId:s.versionId,sourceId:source.id,sourceSha256:source.sha256,sourcePublished:source.published,disclosureRef:source.disclosureRef,permissionRef:source.permissionRef,locator:c.locator};
 });
 const bundle=checked.sources.find(x=>x.id===s.versionId)!;
 const request:Bundle=freeze({schema:'fictional-quarterly-request/0',issuer,engineId:'sector.banking',asOf,periodType:'QUARTER',periodEnd:s.periodEnd,statementScope:'STANDALONE',versionId:s.versionId,bundleSha256:bundle.sha256,bundlePublished:bundle.published,bundleDisclosureRef:bundle.disclosureRef,bundlePermissionRef:bundle.permissionRef,inputs:{...checked.values},lineage});
 return freeze({state:'SYNTHETIC_REQUEST_ONLY',request,digest:requestDigest(request)});
}
