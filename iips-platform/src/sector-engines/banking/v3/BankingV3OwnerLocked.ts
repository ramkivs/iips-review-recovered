/** Owner-locked local proposal; not registered or live until integration gates pass. */
import { BANKING_V3_FIELDS, isBankingV3Quarter, validateCapture, type BankingV3Input, type BankingV3Field } from './BankingV3Local';
import { scoreBankingValuation, type BankingValuationInput } from './BankingV3Valuation';
type Field = Exclude<BankingV3Field,'bookValuePerShare'|'marketClose'>;
const pillars: Readonly<Record<string,{fields:readonly Field[], weight:number}>> = {
  profitability:{fields:['roa','roe','nim'],weight:20}, funding:{fields:['casa'],weight:10},
  'asset-quality':{fields:['gnpa','nnpa'],weight:15}, 'capital-strength':{fields:['cet1','car'],weight:15},
  growth:{fields:['growth'],weight:15}, 'operating-efficiency':{fields:['efficiency'],weight:10},
};
const bounds: Record<Field,readonly [number,number,boolean]> = {roa:[0,3,false],roe:[0,25,false],nim:[0,8,false],casa:[0,60,false],gnpa:[0,10,true],nnpa:[0,5,true],cet1:[0,25,false],car:[0,30,false],growth:[0,40,false],efficiency:[0,100,true]};
export type BankingOwnerLockedInput = BankingV3Input & {readonly valuationProvenance: Omit<BankingValuationInput,'bookValuePerShare'|'marketClose'>};
export function scoreBankingOwnerLocked(input: BankingOwnerLockedInput) {
  if (!input || !['AU_SFB','HDFC_Bank','ICICI_Bank','SBI'].includes(input.issuer) || !isBankingV3Quarter(input.quarter) || !input.values || !input.maskReasons || !Array.isArray(input.sourceCaptures)) throw new Error('Invalid Banking V3 input');
  if (Object.keys(input.values).length !== BANKING_V3_FIELDS.length || Object.keys(input.values).some(k=>!(BANKING_V3_FIELDS as readonly string[]).includes(k))) throw new Error('Exactly 12 metric fields are required');
  input.sourceCaptures.forEach(validateCapture);
  const maskedCells: {field:BankingV3Field;reason:string}[]=[];
  const present = new Set<Field>();
  for (const field of BANKING_V3_FIELDS) {
    const n=input.values[field];
    if (field === 'bookValuePerShare' || field === 'marketClose') {
      if (n === null || typeof n !== 'number' || !Number.isFinite(n) || n <= 0) maskedCells.push({field,reason:input.maskReasons[field] || 'MISSING_OR_NON_POSITIVE'});
      continue;
    }
    if (n===null) { const reason=input.maskReasons[field]; if (!reason || !reason.trim()) throw new Error(`Mask reason required: ${field}`); maskedCells.push({field,reason}); }
    else if (typeof n !== 'number' || !Number.isFinite(n) || n<0) throw new Error(`Invalid input: ${field}`);
    else present.add(field);
  }
  if (Object.keys(input.maskReasons).some(k=>!(BANKING_V3_FIELDS as readonly string[]).includes(k) || (input.values[k as BankingV3Field] !== null && !(['bookValuePerShare','marketClose'].includes(k) && Number(input.values[k as BankingV3Field])<=0)))) throw new Error('Mask reasons must refer only to masked inputs');
  const v=input.values;
  if(v.gnpa!==null && v.nnpa!==null && v.nnpa>v.gnpa) throw new Error('NNPA exceeds GNPA');
  if(v.car!==null && v.cet1!==null && v.cet1>v.car) throw new Error('CET1 exceeds CAR');
  if(v.nim!==null && ((input.issuer==='HDFC_Bank' && input.nimBasis!=='IEA') || (input.issuer==='SBI' && input.nimBasis!=='WHOLE_BANK') || (!['HDFC_Bank','SBI'].includes(input.issuer) && input.nimBasis!=='ISSUER_REPORTED'))) throw new Error('Invalid issuer NIM basis');
  if(input.issuer==='SBI' && input.quarter==='Q3FY26' && v.nim!==null && v.nim!==2.99) throw new Error('SBI Q3 policy selects 2.99%');
  const valuation=scoreBankingValuation({bookValuePerShare:v.bookValuePerShare,marketClose:v.marketClose,bvpsBasis:input.valuationProvenance?.bvpsBasis ?? null,financialPublicationDate:input.valuationProvenance?.financialPublicationDate ?? null,closeDate:input.valuationProvenance?.closeDate ?? null});
  const active=Object.entries(pillars).filter(([,p])=>p.fields.some(f=>present.has(f)));
  const core=['roa','gnpa','nnpa'].every(f=>present.has(f as Field)) && (present.has('cet1') || present.has('car'));
  const waived=input.issuer==='AU_SFB' && input.quarter==='Q3FY26' && present.size>=8 && !present.has('casa') && !present.has('growth') && core && active.length===4;
  const eligible=core && ((present.size>=8 && active.length>=5) || waived);
  const total=active.reduce((n,[,p])=>n+p.weight,0)+(valuation.state==='SCORED'?15:0);
  const scores:Record<string,number|null>={profitability:null,funding:null,'asset-quality':null,'capital-strength':null,growth:null,'operating-efficiency':null,valuation:valuation.state==='SCORED'?valuation.score:null};
  const effectiveWeights:Record<string,number>={}; let composite=0;
  for(const [name,p] of active){const fs=p.fields.filter(f=>present.has(f)); let sum=0; for(const f of fs){const [lo,hi,invert]=bounds[f]; let x=Math.max(0,Math.min(1,((v[f] as number)-lo)/(hi-lo))); if(invert)x=1-x; sum+=x*100;} const score=sum/fs.length;scores[name]=score;effectiveWeights[name]=p.weight/total;composite+=score*p.weight/total;}
  if(valuation.state==='SCORED'){effectiveWeights.valuation=15/total;composite+=valuation.score*15/total;}
  const caveats=['owner-locked, previously unverified engineering calibration','Source claims are caller declared, not independently verified'];
  if(input.issuer==='HDFC_Bank') caveats.push('HDFC_NIM_DENOMINATOR_NOTE');
  if(input.issuer==='SBI' && input.quarter==='Q3FY26' && v.nim!==null) caveats.push('SBI_Q3_NIM_1BP_FLAG');
  if(waived)caveats.push('AU_Q3_COVERAGE_WAIVER');
  return {state:eligible?'COMPLETED' as const:'WITHHELD' as const,composite:eligible?Math.round((composite+Number.EPSILON)*100)/100:null,pillars:scores,effectiveWeights,valuation,maskedCells,caveats,sourceCaptures:input.sourceCaptures.map(c=>({...c})),calibration:'OWNER_LOCKED_PREVIOUSLY_UNVERIFIED_ENGINEERING' as const};
}
