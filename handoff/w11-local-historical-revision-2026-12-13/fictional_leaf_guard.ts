// Synthetic annual W11 fixture guard. Caller dates are assertions, not source proof.
// Not a shared scoring route or a real-data backtest boundary.
import { executePortfolioEngines, type PortfolioRevisionEvidence } from '../../iips-platform/src/investment/execution';
import type { DatasetContent } from '../../iips-platform/src/investment/fundamentals/types';
import { BANK } from '../../iips-platform/tests/investment/w10Fixtures';

export interface PublicEvidence { readonly sourceId:string; readonly publicDate:string; readonly rightsAsserted:boolean }
export type BridgeResult = {state:'WITHHELD';issues:string[]} | {state:'SYNTHETIC_W11_RESULT';report:ReturnType<typeof executePortfolioEngines>};

export function calendarDay(value: unknown): number | null {
  if(typeof value!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(value))return null;
  const parsed=new Date(`${value}T00:00:00.000Z`);
  return Number.isFinite(parsed.getTime())&&parsed.toISOString().slice(0,10)===value ? parsed.getTime()/86400000 : null;
}

export function fictionalLeafGuard(content:DatasetContent, portfolio:PortfolioRevisionEvidence, evidence:readonly PublicEvidence[], asOf:string):BridgeResult {
  const parsedDay=calendarDay(asOf);
  if(parsedDay===null)return {state:'WITHHELD',issues:['INVALID_AS_OF']};
  const now:number=parsedDay;
  const observedDay=calendarDay(portfolio.observedAt);
  if(observedDay===null)return {state:'WITHHELD',issues:['PORTFOLIO_DATE_ONLY_REQUIRED']};
  if(observedDay>now)return {state:'WITHHELD',issues:['PORTFOLIO_OBSERVED_AFTER_EOD']};
  if(content.issuers.length!==1||content.issuers[0]?.issuerId!==BANK||portfolio.holdings.some(h=>h.issuerId!==BANK))return {state:'WITHHELD',issues:['FIXTURE_ISSUER_ONLY']};
  const byId=new Map<string,PublicEvidence[]>();
  for(const e of evidence)byId.set(e.sourceId,[...(byId.get(e.sourceId)??[]),e]);
  const issues=new Set<string>();
  function isPublic(id:string|undefined,period:string,leaf:boolean):boolean {
    const prefix=leaf?'LEAF_':'';
    if(!id){issues.add(`${prefix}SOURCE_MISSING`);return false;}
    const rows=byId.get(id)??[];
    if(rows.length!==1){issues.add(`${prefix}${rows.length?'EVIDENCE_AMBIGUOUS':'EVIDENCE_MISSING'}`);return false;}
    const published=calendarDay(rows[0]!.publicDate), end=calendarDay(period);
    if(published===null||end===null){issues.add(`${prefix}DATE_INVALID`);return false;}
    if(rows[0]!.rightsAsserted!==true){issues.add(`${prefix}RIGHTS_UNASSERTED`);return false;}
    if(published<end){issues.add(`${prefix}PUBLICATION_BEFORE_PERIOD`);return false;}
    return published<=now && end<=now;
  }
  function checkLeaf(source:{kind:string;ref:string}|undefined, period:string):void {
    if(!source || source.kind!=='FILING'){issues.add('LEAF_SOURCE_UNSUPPORTED');return;}
    if(!isPublic(source.ref,period,true))issues.add('LEAF_NOT_PUBLIC_OR_UNVERIFIED');
  }
  const periods=content.periods.filter(p=>isPublic(p.filingRef,p.period.periodEnd,false));
  const metrics=(content.operatingMetrics??[]).filter(m=>isPublic(m.sourceRef,m.periodEnd,false));
  const periodKeys=new Set<string>(),metricKeys=new Set<string>();
  for(const p of periods){
    const key=JSON.stringify([p.issuerId,p.period.statementScope,p.period.periodType,p.period.periodEnd]);
    if(periodKeys.has(key))issues.add('AMBIGUOUS_PUBLIC_PERIOD');periodKeys.add(key);
    if(Object.keys(p.derived).length)issues.add('DERIVED_LINEAGE_UNSUPPORTED');
    for(const o of Object.values(p.values))if(o&&(o.presence==='PRESENT'||o.presence==='NIL_BY_DISCLOSURE'))checkLeaf(o.source,p.period.periodEnd);
  }
  for(const m of metrics){
    // EOD-only local convention: never truncate a timestamp or treat malformed
    // observedAt as evidence that this particular record existed at the cutoff.
    const observed=calendarDay(m.observedAt);
    if(observed===null)issues.add('METRIC_OBSERVATION_DATE_ONLY_REQUIRED');
    else if(observed>now)issues.add('METRIC_OBSERVED_AFTER_EOD');
    const key=JSON.stringify([m.issuerId,m.statementScope,m.metricId,m.periodEnd]);
    if(metricKeys.has(key))issues.add('AMBIGUOUS_PUBLIC_METRIC');metricKeys.add(key);
    if(m.observation.presence==='PRESENT'||m.observation.presence==='NIL_BY_DISCLOSURE')checkLeaf(m.observation.source,m.periodEnd);
  }
  if(issues.size)return {state:'WITHHELD',issues:[...issues].sort()};
  return {state:'SYNTHETIC_W11_RESULT',report:executePortfolioEngines({content:{...content,periods,operatingMetrics:metrics},portfolio,asOf,policy:{allowClosingBalanceRatioDerivations:true}})};
}
