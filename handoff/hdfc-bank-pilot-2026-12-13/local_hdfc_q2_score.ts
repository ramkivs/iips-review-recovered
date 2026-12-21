// Personal, local-only, one-shot Q2 pilot. No API, server, persistence, source
// download or connection to production W10/W11. Reported ratios are never annualised.
import {BankingScoreEngine} from '../../iips-platform/src/sector-engines/banking/scoring/BankingScoreEngine';

const cutoff='2026-12-13',end='2026-09-30';
const specs={
 'BM-001':{name:'ROA',basis:'REPORTED_ROA',min:-100,max:100},
 'BM-002':{name:'ROE',basis:'REPORTED_ROE',min:-1000,max:1000},
 'BM-003':{name:'NIM on interest-earning assets',basis:'REPORTED_NIM_IEA',min:-10,max:25},
 'BM-004':{name:'CASA, period end',basis:'REPORTED_CASA_EOP',min:0,max:100},
 'BM-005':{name:'GNPA',basis:'REPORTED_GNPA',min:0,max:100},
 'BM-006':{name:'NNPA',basis:'REPORTED_NNPA',min:0,max:100},
 'BM-014':{name:'CET1',basis:'REPORTED_CET1',min:0,max:60},
 'BM-015':{name:'Total CAR',basis:'REPORTED_TOTAL_CAR',min:0,max:80},
} as const;
type Id=keyof typeof specs;
export interface LocalRatio {readonly id:Id;readonly value:number;readonly basis:string;readonly dateEvidence:string;readonly dateKind:'BSE_USER_REPORTED_DISSEMINATION'|'SEC_ACCEPTANCE_NOT_DISSEMINATION';readonly source:string}
export interface LocalPilot {readonly issuer:string;readonly scope:string;readonly periodEnd:string;readonly asOfEod:string;readonly ratios:readonly LocalRatio[]}
// Manual transcriptions, NOT automated extraction or certified source admission.
// BSE date is user-reported. The SEC 19 October date is filing acceptance, not
// proof of dissemination; exact availability of the relevant source is unverified.
export const HDFC_LOCAL_PILOT:LocalPilot=Object.freeze({issuer:'HDFC Bank Ltd',scope:'STANDALONE',periodEnd:end,asOfEod:cutoff,ratios:Object.freeze([
 {id:'BM-001',value:1.78,basis:'REPORTED_ROA',dateEvidence:'2026-10-17',dateKind:'BSE_USER_REPORTED_DISSEMINATION',source:'Q2 earnings presentation; BSE presentation date user-reported'},
 {id:'BM-002',value:13.5,basis:'REPORTED_ROE',dateEvidence:'2026-10-17',dateKind:'BSE_USER_REPORTED_DISSEMINATION',source:'Q2 earnings presentation; BSE presentation date user-reported'},
 {id:'BM-003',value:3.32,basis:'REPORTED_NIM_IEA',dateEvidence:'2026-10-17',dateKind:'BSE_USER_REPORTED_DISSEMINATION',source:'Q2 earnings presentation; IEA basis, not total assets'},
 {id:'BM-004',value:31.6,basis:'REPORTED_CASA_EOP',dateEvidence:'2026-10-19',dateKind:'SEC_ACCEPTANCE_NOT_DISSEMINATION',source:'Issuer key-parameters page 2; SEC 6-K standalone release corroboration'},
 {id:'BM-005',value:1.11,basis:'REPORTED_GNPA',dateEvidence:'2026-10-17',dateKind:'BSE_USER_REPORTED_DISSEMINATION',source:'Standalone results; gross advances'},
 {id:'BM-006',value:0.37,basis:'REPORTED_NNPA',dateEvidence:'2026-10-17',dateKind:'BSE_USER_REPORTED_DISSEMINATION',source:'Standalone results; net advances'},
 {id:'BM-014',value:17.1,basis:'REPORTED_CET1',dateEvidence:'2026-10-17',dateKind:'BSE_USER_REPORTED_DISSEMINATION',source:'Q2 earnings presentation'},
 {id:'BM-015',value:18.87,basis:'REPORTED_TOTAL_CAR',dateEvidence:'2026-10-17',dateKind:'BSE_USER_REPORTED_DISSEMINATION',source:'Standalone results; total capital'},
].map(x=>Object.freeze(x as LocalRatio)))});
const day=(s:unknown):s is string=>{if(typeof s!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(s))return false;const d=new Date(s+'T00:00:00Z');return Number.isFinite(d.getTime())&&d.toISOString().slice(0,10)===s;};
/** Validate this fixed local input. This is not the annual W10 contract. */
export function validateLocalHdfcQ2(pilot:LocalPilot): Record<string,number> {
 if(!pilot||pilot.issuer!=='HDFC Bank Ltd'||pilot.scope!=='STANDALONE'||pilot.periodEnd!==end||pilot.asOfEod!==cutoff||!Array.isArray(pilot.ratios)||pilot.ratios.length!==8)throw Error('Pilot must be HDFC standalone Q2 FY27 at 13 Dec 2026 EOD.');
 const values:Record<string,number>={};
 for(const r of pilot.ratios){
  if(!r||typeof r.id!=='string'||!Object.prototype.hasOwnProperty.call(specs,r.id)||Object.prototype.hasOwnProperty.call(values,r.id))throw Error('Unknown or duplicate ratio.');
  const s=specs[r.id as Id];
  if(r.basis!==s.basis||typeof r.value!=='number'||!Number.isFinite(r.value)||r.value<s.min||r.value>s.max)throw Error(`${r.id}: invalid value or reported basis.`);
  if(!day(r.dateEvidence)||r.dateEvidence<end||r.dateEvidence>cutoff||!r.source?.trim()||!['BSE_USER_REPORTED_DISSEMINATION','SEC_ACCEPTANCE_NOT_DISSEMINATION'].includes(r.dateKind))throw Error(`${r.id}: date/source evidence outside pilot cutoff or missing.`);
  values[r.id]=r.value;
 }
 if(values['BM-006']>values['BM-005']||values['BM-014']>values['BM-015'])throw Error('Displayed ratio ordering requires review.');
 return values;
}
export function localHdfcQ2Score(pilot:LocalPilot) {
 const values=validateLocalHdfcQ2(pilot);
 const score=new BankingScoreEngine().score(values);
 return {status:'LOCAL_PROVISIONAL_ONLY' as const,issuer:pilot.issuer,scope:pilot.scope,periodEnd:end,asOfEod:cutoff,ratios:pilot.ratios.map(r=>({...r})),...score,
  caveats:['Personal local use only; not a certified or live score.','Quarterly use of frozen Banking thresholds is UNVALIDATED_FOR_INTERIM.','Ratios and revision checks were manually reviewed; source origin and complete revision history are not independently authenticated.','BSE timing is user-reported; SEC filing acceptance is not dissemination and the exact availability of the CASA source has not been independently verified.','ROA, ROE and IEA NIM are used as reported: exact issuer averaging and annualisation conventions remain unknown; no annualisation is applied.','Growth, operating-efficiency and valuation pillars are fixed at neutral 50 by the frozen engine, not measured from this quarter.','No investment recommendation, decision override or market valuation is calculated.']};
}
if(require.main===module){
 try {if(process.argv.length!==2)throw Error('This fixed local pilot accepts no arguments.');console.log(JSON.stringify(localHdfcQ2Score(HDFC_LOCAL_PILOT),null,2));}
 catch(e){console.error(e instanceof Error?e.message:'Pilot failed');process.exitCode=1;}
}
