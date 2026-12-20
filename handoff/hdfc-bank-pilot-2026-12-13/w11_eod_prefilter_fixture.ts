// Fictional W11 annual fixture experiment. NOT production, NOT HDFC, NOT quarterly mapping.
// Separate publication metadata are caller assertions; observedAt/filedAt are not proof of publication.
import { executePortfolioEngines, type PortfolioRevisionEvidence } from '../../iips-platform/src/investment/execution';
import type { DatasetContent } from '../../iips-platform/src/investment/fundamentals/types';
import { BANK } from '../../iips-platform/tests/investment/w10Fixtures';
import {calendarDay} from './banking_quarterly_score_spike';
export interface PublicEvidence {sourceId:string; publicDate:string; rightsAsserted:boolean}
type Report=ReturnType<typeof executePortfolioEngines>;
export type BridgeResult={state:'WITHHELD';issues:string[]} | {state:'SYNTHETIC_W11_RESULT';report:Report};
// Original parent-only bridge deliberately retained to reproduce leaf contamination.
export function bridge(content:DatasetContent, portfolio:PortfolioRevisionEvidence, evidence:PublicEvidence[], asOf:string):BridgeResult {
  const now=calendarDay(asOf);
  if(now===null) return {state:'WITHHELD',issues:['INVALID_AS_OF']};
  // Not a security boundary; synthetic fixtures only.
  if(content.issuers.length!==1 || content.issuers[0]?.issuerId!==BANK || portfolio.holdings.some(h=>h.issuerId!==BANK)) return {state:'WITHHELD',issues:['FIXTURE_ISSUER_ONLY']};
  const byId=new Map<string,PublicEvidence[]>();
  for(const e of evidence) {const entries=byId.get(e.sourceId)??[];entries.push(e);byId.set(e.sourceId,entries);}
  const issues=new Set<string>();
  function isPublic(sourceId:string,periodEnd:string):boolean {
    const rows=byId.get(sourceId)??[];
    if(rows.length!==1){issues.add(rows.length?'EVIDENCE_AMBIGUOUS':'EVIDENCE_MISSING');return false;}
    const item=rows[0], published=calendarDay(item.publicDate), end=calendarDay(periodEnd);
    if(published===null||end===null){issues.add('DATE_INVALID');return false;}
    if(item.rightsAsserted!==true){issues.add('RIGHTS_UNASSERTED');return false;}
    if(published<end){issues.add('PUBLICATION_BEFORE_PERIOD');return false;}
    return published<=now && end<=now;
  }
  const periods=content.periods.filter(p=>isPublic(p.filingRef,p.period.periodEnd));
  const metrics=(content.operatingMetrics??[]).filter(m=>isPublic(m.sourceRef,m.periodEnd));
  const periodKeys=new Set<string>(),metricKeys=new Set<string>();
  for(const p of periods){const k=JSON.stringify([p.issuerId,p.period.statementScope,p.period.periodType,p.period.periodEnd]);if(periodKeys.has(k))issues.add('AMBIGUOUS_PUBLIC_PERIOD');periodKeys.add(k);}
  for(const m of metrics){const k=JSON.stringify([m.issuerId,m.statementScope,m.metricId,m.periodEnd]);if(metricKeys.has(k))issues.add('AMBIGUOUS_PUBLIC_METRIC');metricKeys.add(k);}
  if(issues.size) return {state:'WITHHELD',issues:[...issues].sort()};
  const report=executePortfolioEngines({content:{...content,periods,operatingMetrics:metrics},portfolio,asOf,policy:{allowClosingBalanceRatioDerivations:true}});
  return {state:'SYNTHETIC_W11_RESULT',report};
}
