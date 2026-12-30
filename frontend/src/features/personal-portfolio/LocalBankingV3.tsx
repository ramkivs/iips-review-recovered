/** Historical local-only shadow request, separate from the owner-locked live V3 route. */
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { executeBankingV3Shadow, type BankingV3ShadowView } from '../../api/bankingV3Shadow';
import leads from './localBankingV3Leads.generated.json';
import {
  BANKING_V3_FIELDS,
  type BankingV3Field, type BankingV3Input, type BankingV3Issuer, type BankingV3Quarter,
  type BankingV3Values,
} from '../../../../iips-platform/src/sector-engines/banking/v3/BankingV3Local';

const LABELS: Record<BankingV3Field,string> = {
  roa:'ROA (%)',roe:'ROE (%)',nim:'NIM (%)',casa:'CASA (%)',gnpa:'Gross NPA (%)',nnpa:'Net NPA (%)',
  cet1:'CET1 (%)',car:'CAR (%)',growth:'Gross advances growth (%)',efficiency:'Cost to income (%)',
  bookValuePerShare:'Reported BVPS (₹)',marketClose:'Unadjusted closing price (₹)',
};
const empty = (): Record<BankingV3Field,string> => Object.fromEntries(BANKING_V3_FIELDS.map(f=>[f,''])) as Record<BankingV3Field,string>;
export function LocalBankingV3() {
  const [issuer,setIssuer]=useState<BankingV3Issuer>('HDFC_Bank');
  const [quarter,setQuarter]=useState<BankingV3Quarter>('Q2FY27');
  const [customQuarter,setCustomQuarter]=useState('');
  const actualQuarter=quarter==='OTHER' ? customQuarter.trim().toUpperCase() : quarter;
  const [basis,setBasis]=useState<BankingV3Input['nimBasis']>(null);
  const [values,setValues]=useState(empty);
  const [response,setResponse]=useState<BankingV3ShadowView|null>(null);
  const [pending,setPending]=useState(false);
  const sequence=useRef(0);
  useEffect(()=>()=>{sequence.current++;},[]);
  const clearResult=()=>{sequence.current++;setPending(false);setResponse(null);};
  const result=response?.shadowV3.result ?? null;
  const [error,setError]=useState('');
  async function submit(event:FormEvent) {
    event.preventDefault();setError('');clearResult();const current=sequence.current;setPending(true);
    try {
      const parsed=Object.fromEntries(BANKING_V3_FIELDS.map(f=>[f,values[f].trim()===''?null:Number(values[f])])) as unknown as BankingV3Values;
      const reasons=Object.fromEntries(BANKING_V3_FIELDS.filter(f=>parsed[f]===null).map(f=>[f,'Not reported or not supplied']));
      const output=await executeBankingV3Shadow({issuer,quarter:actualQuarter,values:parsed,maskReasons:reasons,nimBasis:basis,sourceCaptures:[]},`banking-shadow-${Date.now()}-${current}`);
      if(sequence.current===current)setResponse(output);
    } catch(e) {if(sequence.current===current)setError(e instanceof Error?e.message:'Unable to calculate');}
    finally {if(sequence.current===current)setPending(false);}
  }
  function changeIssuer(next:BankingV3Issuer){setIssuer(next);setBasis(null);setValues(empty());clearResult();setError('');}
  function loadLeads(){
    setError('');clearResult();const row=leads.rows.find(x=>x.issuer===issuer && x.quarter===actualQuarter);
    if(!row){setValues(empty());setBasis(null);setError('No saved research leads for this bank and quarter.');return;}
    const source=row.values as Record<BankingV3Field,string|null>;
    setValues(Object.fromEntries(BANKING_V3_FIELDS.map(f=>[f,source[f] ?? ''])) as Record<BankingV3Field,string>);
    setBasis(issuer==='HDFC_Bank'?'IEA':issuer==='SBI'?'WHOLE_BANK':'ISSUER_REPORTED');
  }
  return <details>
    <summary>Banking V3 local calculation</summary>
    <p>Research shadow only. Draft unverified calibration; results are not investment signals and inputs are not source-verified. The separate owner-locked V3 route requires issuer-bound evidence; this tool does not invoke it.</p>
    <form onSubmit={submit}>
      <label>Bank <select value={issuer} onChange={e=>changeIssuer(e.target.value as BankingV3Issuer)}>
        <option value="HDFC_Bank">HDFC Bank</option><option value="ICICI_Bank">ICICI Bank</option><option value="AU_SFB">AU Small Finance Bank</option><option value="SBI">SBI</option>
      </select></label>{' '}
      <label>Quarter <select value={quarter} onChange={e=>{setQuarter(e.target.value as BankingV3Quarter);setValues(empty());setBasis(null);setError('');clearResult();}}>
        <option value="Q3FY26">Q3 FY26</option><option value="Q4FY26">Q4 FY26</option><option value="Q1FY27">Q1 FY27</option><option value="Q2FY27">Q2 FY27</option><option value="OTHER">Another quarter</option>
      </select></label>{' '}
      {quarter==='OTHER' ? <label>Quarter identifier <input value={customQuarter} placeholder="Q3FY27" onChange={e=>{setCustomQuarter(e.target.value);setValues(empty());setBasis(null);setError('');clearResult();}} /></label> : null}
      <label>NIM basis <select value={basis ?? ''} onChange={e=>{setBasis((e.target.value || null) as BankingV3Input['nimBasis']);clearResult();}}>
        <option value="">Select a basis</option><option value="IEA">Interest-earning assets</option><option value="WHOLE_BANK">Whole bank</option><option value="ISSUER_REPORTED">Issuer-reported basis</option>
      </select></label>
      <p><button type="button" onClick={loadLeads}>Load saved research leads</button> Unverified, historical leads for AU, HDFC, ICICI and SBI; not certified inputs.</p>
      <p>Enter reported values. Leave unavailable fields blank; they remain masked, not zero. BVPS and close are not used for valuation in this draft.</p>
      <div style={{display:'grid',gridTemplateColumns:'repeat(auto-fit,minmax(180px,1fr))',gap:'0.5rem'}}>
        {BANKING_V3_FIELDS.map(f=><label key={f}>{LABELS[f]} <input type="number" step="any" value={values[f]} onChange={e=>{setValues({...values,[f]:e.target.value});clearResult();}} /></label>)}
      </div>
      <button type="submit" disabled={pending}>Run Banking V3 shadow</button>
    </form>
    {error ? <p role="alert">Shadow unavailable: {error}. V1 was not substituted.</p> : null}
    {result ? <div aria-live="polite">
      <p>V1 baseline: {response?.baselineV1.state==='COMPLETED' && typeof response.baselineV1.composite==='number' ? `${response.baselineV1.composite.toFixed(2)} / 100` : 'Unavailable'} (V1 uses its own missing-input rules).</p>
      <p><strong>{result.state==='COMPLETED' ? `Provisional V3 score: ${result.composite?.toFixed(2)} / 100` : 'V3 score withheld: required coverage is missing.'}</strong> · {result.metadata.calibration} · SHADOW ONLY · not saved in baseline or delta history</p>
      <p>Valuation: withheld in this shadow calculation. No certified score, recommendation or V1 fallback.</p>
      <ul>{result.metadata.caveats.map(c=><li key={c}>{c}</li>)}</ul>
      {result.metadata.sourceCaptures.length ? <ul aria-label="Source capture provenance">{result.metadata.sourceCaptures.map((c,i)=><li key={`${c.sourceRef}-${i}`}>{c.sourceRef} — retrieved later: {c.retrievedLater===null?'unknown':c.retrievedLater?'yes':'no'}; capture: {c.captureTimestamp ?? c.captureDate ?? 'unknown'}</li>)}</ul> : null}
      <p>Masked ({result.maskedCells.length}): {result.maskedCells.length ? result.maskedCells.map(x=>`${LABELS[x.field]} — ${x.reason}`).join('; ') : 'none'}</p>
      <table aria-label="Banking V3 local pillars"><thead><tr><th scope="col">Pillar</th><th scope="col">Score</th></tr></thead><tbody>
        {Object.entries(result.pillars).map(([name,value])=><tr key={name}><th scope="row">{name}</th><td>{value===null?'Not scored':value.toFixed(2)}</td></tr>)}
      </tbody></table>
    </div> : null}
  </details>;
}
