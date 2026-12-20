// Offline synthetic only. Snapshot selection runs BEFORE the frozen score engine.
// Does not patch W10/W11, authenticate sources or admit a real bank.
import {calendarDay, Observation, runSyntheticQuarter, SpikeResult, TEST_ISSUER} from './banking_quarterly_score_spike';
export interface Snapshot {issuer:string; scope:string; periodEnd:string; published:string; versionId:string; observations:Observation[]}
type Refusal = {state:'WITHHELD';issues:string[]};
export type Selection = Refusal | {state:'SYNTHETIC_SELECTION_ONLY';snapshot:Snapshot};
export type VersionedResult = Refusal | {state:'SYNTHETIC_SCORE_ONLY';versionId:string; score:Extract<SpikeResult,{state:'SYNTHETIC_SCORE_ONLY'}>};
// Selection is exported for the offline lineage fixture. It makes no completeness,
// authenticity or revision-order claim and must never be used as a production gate.
export function selectSyntheticSnapshot(snapshots:Snapshot[], issuer:string, asOf:string, pinnedEnd?:string):Selection {
  if (issuer !== TEST_ISSUER) return {state:'WITHHELD',issues:['SYNTHETIC_ISSUER_ONLY']};
  const now=calendarDay(asOf), pin=pinnedEnd === undefined ? undefined : calendarDay(pinnedEnd);
  if (now === null || pin === null) return {state:'WITHHELD',issues:['INVALID_DATE']};
  const candidates:Snapshot[]=[];
  for (const snapshot of snapshots) {
    if (snapshot.issuer !== issuer || snapshot.scope !== 'STANDALONE') continue;
    if (pinnedEnd !== undefined && snapshot.periodEnd !== pinnedEnd) continue;
    const end=calendarDay(snapshot.periodEnd), published=calendarDay(snapshot.published);
    if (end === null || published === null) return {state:'WITHHELD',issues:['SNAPSHOT_DATE_INVALID']};
    if (typeof snapshot.versionId !== 'string' || !snapshot.versionId.trim()) return {state:'WITHHELD',issues:['VERSION_ID_MISSING']};
    if (published < end) return {state:'WITHHELD',issues:['PUBLICATION_BEFORE_PERIOD']};
    if (end > now || published > now) continue;
    candidates.push(snapshot);
  }
  if (!candidates.length) return {state:'WITHHELD',issues:['NO_PUBLIC_QUARTER']};
  const latest = candidates.reduce((m,s)=>s.periodEnd > m ? s.periodEnd : m,'');
  const selected = candidates.filter(s=>s.periodEnd === latest);
  if (selected.length !== 1) return {state:'WITHHELD',issues:['AMBIGUOUS_PUBLIC_VERSIONS']};
  const chosen=selected[0];
  if (snapshots.filter(s=>s.issuer===issuer && s.scope==='STANDALONE' && s.versionId===chosen.versionId).length !== 1) return {state:'WITHHELD',issues:['VERSION_ID_AMBIGUOUS']};
  return {state:'SYNTHETIC_SELECTION_ONLY',snapshot:chosen};
}
export function selectAndScore(snapshots:Snapshot[], issuer:string, asOf:string, pinnedEnd?:string):VersionedResult {
  const selection=selectSyntheticSnapshot(snapshots,issuer,asOf,pinnedEnd);
  if (selection.state==='WITHHELD') return selection;
  const chosen=selection.snapshot;
  const result=runSyntheticQuarter(chosen.observations,issuer,chosen.periodEnd,asOf);
  if (result.state==='WITHHELD') return result;
  return {state:'SYNTHETIC_SCORE_ONLY',versionId:chosen.versionId,score:result};
}
