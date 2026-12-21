// Narrow fictional annual fixture guard, NOT a production provenance system.
// Caller-supplied source-date assertions are not authenticated.
import {type DatasetContent} from '../../iips-platform/src/investment/fundamentals/types';
import {type PortfolioRevisionEvidence} from '../../iips-platform/src/investment/execution';
import {calendarDay} from './banking_quarterly_score_spike';
import {bridge,type PublicEvidence,type BridgeResult} from './w11_eod_prefilter_fixture';

export function bridgeWithLeafChecks(content:DatasetContent, portfolio:PortfolioRevisionEvidence, evidence:PublicEvidence[], asOf:string):BridgeResult {
 const now=calendarDay(asOf);if(now===null)return {state:'WITHHELD',issues:['INVALID_AS_OF']};
 const byId=new Map<string,PublicEvidence[]>();for(const e of evidence)byId.set(e.sourceId,[...(byId.get(e.sourceId)??[]),e]);
 const issues=new Set<string>();
 function publicStatus(id:string|undefined, period:string):boolean {
  if(!id){issues.add('LEAF_SOURCE_MISSING');return false;}
  const rows=byId.get(id)??[];if(rows.length!==1){issues.add(rows.length?'LEAF_EVIDENCE_AMBIGUOUS':'LEAF_EVIDENCE_MISSING');return false;}
  const d=calendarDay(rows[0].publicDate),end=calendarDay(period);
  if(d===null||end===null){issues.add('LEAF_DATE_INVALID');return false;}
  if(rows[0].rightsAsserted!==true){issues.add('LEAF_RIGHTS_UNASSERTED');return false;}
  if(d<end){issues.add('LEAF_PUBLICATION_BEFORE_PERIOD');return false;}
  return d<=now && end<=now;
 }
 function leaf(source:{kind:string;ref:string}|undefined,period:string):void {
  if(!source || source.kind!=='FILING'){issues.add('LEAF_SOURCE_UNSUPPORTED');return;}
  if(!publicStatus(source.ref,period))issues.add('LEAF_NOT_PUBLIC_OR_UNVERIFIED');
 }
 for(const p of content.periods) {
  if(!publicStatus(p.filingRef,p.period.periodEnd))continue;
  if(Object.keys(p.derived).length)issues.add('DERIVED_LINEAGE_UNSUPPORTED');
  for(const o of Object.values(p.values))if(o && (o.presence==='PRESENT'||o.presence==='NIL_BY_DISCLOSURE'))leaf(o.source,p.period.periodEnd);
 }
 for(const m of content.operatingMetrics??[]) {
  if(!publicStatus(m.sourceRef,m.periodEnd))continue;
  if(m.observation.presence==='PRESENT'||m.observation.presence==='NIL_BY_DISCLOSURE')leaf(m.observation.source,m.periodEnd);
 }
 if(issues.size)return {state:'WITHHELD',issues:[...issues].sort()};
 return bridge(content,portfolio,evidence,asOf);
}
