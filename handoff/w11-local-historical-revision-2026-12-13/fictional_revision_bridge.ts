// Fictional annual W11 experiment only. No shared runtime, UI, real issuer or quarterly route.
// Source/public dates below are caller assertions, not proof of availability or complete revision history.
import type { DatasetContent, NormalizedPeriod } from '../../iips-platform/src/investment/fundamentals/types';
import type { PortfolioRevisionEvidence } from '../../iips-platform/src/investment/execution';
import { BANK } from '../../iips-platform/tests/investment/w10Fixtures';
import { calendarDay, fictionalLeafGuard, type BridgeResult, type PublicEvidence } from './fictional_leaf_guard';

/** Select a unique, explicitly linked revision chain on asserted public calendar dates.
 * This is a synthetic demonstration, not a point-in-time evidence authority. */
export function fictionalRevisionBridge(content: DatasetContent, portfolio: PortfolioRevisionEvidence, evidence: PublicEvidence[], asOf: string): BridgeResult {
  const now=calendarDay(asOf);
  if(now===null)return {state:'WITHHELD',issues:['INVALID_AS_OF']};
  if(content.issuers.length!==1 || content.issuers[0]?.issuerId!==BANK || portfolio.holdings.some(h=>h.issuerId!==BANK))return {state:'WITHHELD',issues:['FIXTURE_ISSUER_ONLY']};
  const byId=new Map<string,PublicEvidence[]>();
  for(const e of evidence)byId.set(e.sourceId,[...(byId.get(e.sourceId)??[]),e]);
  const issues=new Set<string>();
  const groups=new Map<string,Array<{period:NormalizedPeriod; published:number; filed:number}>>();
  for(const p of content.periods){
    const records=byId.get(p.filingRef)??[];
    if(records.length!==1){issues.add(records.length?'EVIDENCE_AMBIGUOUS':'EVIDENCE_MISSING');continue;}
    const pub=calendarDay(records[0]!.publicDate),filed=calendarDay(p.filedAt),end=calendarDay(p.period.periodEnd);
    if(pub===null||filed===null||end===null){issues.add('DATE_INVALID');continue;}
    if(!records[0]!.rightsAsserted){issues.add('RIGHTS_UNASSERTED');continue;}
    if(pub<end||filed<end){issues.add('DATE_BEFORE_PERIOD');continue;}
    if(pub>now||filed>now||end>now)continue;
    const key=JSON.stringify([p.issuerId,p.period.statementScope,p.period.periodType,p.period.periodStart,p.period.periodEnd]);
    const list=groups.get(key)??[];list.push({period:p,published:pub,filed});groups.set(key,list);
  }
  const periods:NormalizedPeriod[]=[];
  for(const entries of groups.values()){
    const roots=entries.filter(e=>e.period.basis==='AS_FILED'&&e.period.restatementOf===null);
    if(roots.length!==1){issues.add('REVISION_ROOT_AMBIGUOUS');continue;}
    const uniqueRefs=new Set(entries.map(e=>e.period.filingRef));
    if(uniqueRefs.size!==entries.length){issues.add('REVISION_REFERENCE_AMBIGUOUS');continue;}
    let current=roots[0]!,count=1;
    while(true){
      const children=entries.filter(e=>e.period.restatementOf===current.period.filingRef);
      if(children.length>1){issues.add('REVISION_CHAIN_FORK');break;}
      if(children.length===0)break;
      const next=children[0]!;
      if(next.period.basis!=='RESTATED'||next.published<=current.published||next.filed<current.filed||count>=entries.length){issues.add('REVISION_ORDER_AMBIGUOUS');break;}
      current=next;count++;
    }
    if(count!==entries.length){issues.add('REVISION_CHAIN_INCOMPLETE');continue;}
    periods.push(current.period);
  }
  if(issues.size)return {state:'WITHHELD',issues:[...issues].sort()};
  // Local synthetic guard refuses unknown/future leaves, unsupported derived
  // lineage and ambiguous operating-metric revisions before calling W11.
  return fictionalLeafGuard({...content,periods},portfolio,evidence,asOf);
}
