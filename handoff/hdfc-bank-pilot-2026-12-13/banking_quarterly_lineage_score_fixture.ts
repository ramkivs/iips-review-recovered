// Offline fixture ONLY: reported-cell lineage into the frozen scorer, NOT W11.
// Source metadata, publication, rights, cell values and history are assertions.
import {createHash} from 'node:crypto';
import {readFileSync, realpathSync, statSync} from 'node:fs';
import {isAbsolute, relative, resolve, sep} from 'node:path';
import {calendarDay, fields, runSyntheticQuarter, validateSyntheticQuarter, TEST_ISSUER} from './banking_quarterly_score_spike';
import {selectSyntheticSnapshot, Snapshot} from './banking_versioned_score_spike';

export interface Source {id:string; path:string; sha256:string; published:string; disclosureRef:string; permissionRef:string}
export interface Cell {field:string; issuer:string; scope:string; periodEnd:string; unit:string; value:number; sourceId:string; locator:string; kind:string}
export type Result = {state:'WITHHELD';issues:string[]} | {state:'SYNTHETIC_LINEAGE_SCORE_ONLY';versionId:string;periodEnd:string;asOf:string;composite:number;limitations:string[]};
type Checked = {state:'WITHHELD';issues:string[]} | {state:'CHECKED_FIXTURE_ONLY';snapshot:Snapshot;cells:Cell[];sources:Source[];values:Record<string,number>};
export function checkSyntheticLineage(root:string,snapshots:Snapshot[],sources:Source[],cellsByVersion:Record<string,Cell[]>,issuer:string,asOf:string,pin?:string):Checked {
 const selection=selectSyntheticSnapshot(snapshots,issuer,asOf,pin);
 if(selection.state==='WITHHELD') return selection;
 const s=selection.snapshot, issues=new Set<string>(), cells=cellsByVersion[s.versionId], now=calendarDay(asOf)!, end=calendarDay(s.periodEnd)!;
 if(!Array.isArray(cells)) return {state:'WITHHELD',issues:['VERSION_GRAPH_MISSING']};
 const findSource=(id:string,label:string,claimed:string)=>{
  const matches=sources.filter(x=>x.id===id);
  if(matches.length!==1){issues.add(`${label}:SOURCE_${matches.length?'AMBIGUOUS':'MISSING'}`);return;}
  const source=matches[0], day=calendarDay(source.published);
  if(day===null) issues.add(`${label}:PUBLICATION_INVALID`);
  else {if(day<end)issues.add(`${label}:PUBLICATION_BEFORE_PERIOD`);if(day>now)issues.add(`${label}:NOT_YET_PUBLIC`);}
  if(source.published!==claimed)issues.add(`${label}:PUBLICATION_MISMATCH`);
  if(!source.disclosureRef?.trim())issues.add(`${label}:DISCLOSURE_MISSING`);
  if(!source.permissionRef?.trim())issues.add(`${label}:PERMISSION_MISSING`);
  const validHash=/^[a-f0-9]{64}$/.test(source.sha256);
  if(!validHash)issues.add(`${label}:SHA_INVALID`);
  try {
   const base=realpathSync(root);
   if(isAbsolute(source.path))throw Error('absolute path');
   const path=realpathSync(resolve(base,source.path)), rel=relative(base,path);
   if(!rel || rel==='..' || rel.startsWith('..'+sep) || isAbsolute(rel) || !statSync(path).isFile())throw Error('unsafe path');
   if(validHash && createHash('sha256').update(readFileSync(path)).digest('hex')!==source.sha256)issues.add(`${label}:SHA_MISMATCH`);
  } catch {issues.add(`${label}:FILE_UNAVAILABLE_OR_UNSAFE`);}
 };
 findSource(s.versionId,'BUNDLE',s.published);
 const usedCells=new Set<string>();
 for(const field of Object.keys(fields)){
  const observations=s.observations.filter(x=>x.field===field), matches=cells.filter(x=>x.field===field);
  if(observations.length!==1){issues.add(`${field}:OBSERVATION_${observations.length?'AMBIGUOUS':'MISSING'}`);continue;}
  if(matches.length!==1){issues.add(`${field}:CELL_${matches.length?'AMBIGUOUS':'MISSING'}`);continue;}
  const o=observations[0],c=matches[0];
  if(c.kind!=='CELL')issues.add(`${field}:REPORTED_CELL_REQUIRED`);
  if(c.issuer!==issuer || c.issuer!==TEST_ISSUER)issues.add(`${field}:ISSUER_MISMATCH`);
  if(c.scope!=='STANDALONE')issues.add(`${field}:SCOPE_MISMATCH`);
  if(c.periodEnd!==s.periodEnd)issues.add(`${field}:PERIOD_MISMATCH`);
  if(c.unit!==o.unit)issues.add(`${field}:UNIT_MISMATCH`);
  if(typeof c.value!=='number'||!Number.isFinite(c.value)||c.value!==o.value)issues.add(`${field}:VALUE_MISMATCH`);
  if(c.sourceId!==o.sourceId)issues.add(`${field}:SOURCE_MISMATCH`);
  if(!c.locator?.trim())issues.add(`${field}:LOCATOR_MISSING`);
  else {const key=JSON.stringify([c.sourceId,c.locator]);if(usedCells.has(key))issues.add(`${field}:CELL_REUSED`);usedCells.add(key);}
  findSource(c.sourceId,field,o.published);
 }
 if(issues.size)return {state:'WITHHELD',issues:[...issues].sort()};
 const validation=validateSyntheticQuarter(s.observations,issuer,s.periodEnd,asOf);
 if(validation.state==='WITHHELD')return validation;
 return {state:'CHECKED_FIXTURE_ONLY',snapshot:s,cells,sources,values:validation.values};
}
export function syntheticLineageScore(root:string,snapshots:Snapshot[],sources:Source[],cellsByVersion:Record<string,Cell[]>,issuer:string,asOf:string,pin?:string):Result {
 const checked=checkSyntheticLineage(root,snapshots,sources,cellsByVersion,issuer,asOf,pin);
 if(checked.state==='WITHHELD')return checked;
 const s=checked.snapshot,score=runSyntheticQuarter(s.observations,issuer,s.periodEnd,asOf);
 if(score.state==='WITHHELD')return score;
 return {state:'SYNTHETIC_LINEAGE_SCORE_ONLY',versionId:s.versionId,periodEnd:s.periodEnd,asOf,composite:score.composite,limitations:[...score.limitations,'Fixture lineage is caller-asserted; not W11, certification, or authenticated extraction.']};
}
