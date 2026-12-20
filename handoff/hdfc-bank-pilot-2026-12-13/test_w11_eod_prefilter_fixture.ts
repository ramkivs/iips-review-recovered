import assert from 'node:assert/strict';
import {test} from 'node:test';
import { type PortfolioRevisionEvidence } from '../../iips-platform/src/investment/execution';
import { BANK, BANK_PERIODS, FY26, bankDataset, filed } from '../../iips-platform/tests/investment/w10Fixtures';
import {bridge,PublicEvidence} from './w11_eod_prefilter_fixture';
const asOf='2026-09-30', original=BANK_PERIODS[0];
const portfolio:PortfolioRevisionEvidence={portfolioId:'FICTIONAL',revision:1,readSource:'TEST',observedAt:'2026-09-30',holdings:[{holdingIndex:0,securityId:'IN:ISIN:IN0000000037',isin:'IN0000000037',series:'EQ',issuerId:BANK,identityState:'RESOLVED',resolutionBasis:'ISIN',assessable:true,reason:null}]};
const futureRef={kind:'FILING' as const,ref:'FUTURE-FICTIONAL',sha256:'c'.repeat(64)};
const revision={...original,basis:'RESTATED' as const,filedAt:'2026-10-01',restatementOf:original.filingRef,filingRef:futureRef.ref,values:{...original.values,NET_PROFIT:filed(240,FY26.periodEnd,futureRef)}};
const data=()=>bankDataset({periods:[...BANK_PERIODS,revision]});
const evidence=():PublicEvidence[]=>{const d=data();return [...d.periods.map(p=>({sourceId:p.filingRef,publicDate:p.filingRef===futureRef.ref?'2026-10-01':p.filedAt,rightsAsserted:true})),...d.operatingMetrics!.map(m=>({sourceId:m.sourceRef,publicDate:'2026-05-20',rightsAsserted:true}))]};
const execute=(ev=evidence(),d=data(),day=asOf)=>bridge(d,portfolio,ev,day);
const has=(r:ReturnType<typeof execute>,issue:string)=>assert.ok(r.state==='WITHHELD'&&r.issues.includes(issue),JSON.stringify(r));
test('pre-W11 selection prevents future annual restatement contamination',()=>{
 const r=execute();assert.equal(r.state,'SYNTHETIC_W11_RESULT');if(r.state!=='SYNTHETIC_W11_RESULT')return;
 assert.equal(r.report.executions.length,1);assert.equal(r.report.executions[0].inputs['BM-001'],1);assert.equal(r.report.executions[0].output.composite,65.1);
});
test('two publicly available versions withhold before W11',()=>has(execute(evidence(),data(),'2026-10-01'),'AMBIGUOUS_PUBLIC_PERIOD'));
test('unknown or duplicated evidence and unasserted rights withhold',()=>{
 const ev=evidence();has(execute(ev.slice(1)),'EVIDENCE_MISSING');has(execute([...ev,ev[0]]),'EVIDENCE_AMBIGUOUS');
 has(execute(ev.map((x,i)=>i===0?{...x,rightsAsserted:false}:x)),'RIGHTS_UNASSERTED');
});
test('dates use independent public date not a parser observation timestamp',()=>{
 const ev=evidence();has(execute(ev.map((x,i)=>i===0?{...x,publicDate:'bad'}:x)),'DATE_INVALID');
 has(execute(ev.map((x,i)=>i===0?{...x,publicDate:'2026-03-01'}:x)),'PUBLICATION_BEFORE_PERIOD');
 const r=execute(ev.map(x=>x.sourceId.includes('BM_NIM')?{...x,publicDate:'2026-10-01'}:x));
 assert.equal(r.state,'SYNTHETIC_W11_RESULT');if(r.state==='SYNTHETIC_W11_RESULT')assert.equal(r.report.executions.length,0);
});
test('competing public metric records withhold before W11',()=>{
 const d=data();const metric=d.operatingMetrics![0];const other={...metric,sourceRef:'OTHER-FICTIONAL'};
 has(execute([...evidence(),{sourceId:other.sourceRef,publicDate:'2026-05-20',rightsAsserted:true}],{...d,operatingMetrics:[...d.operatingMetrics!,other]}),'AMBIGUOUS_PUBLIC_METRIC');
});
