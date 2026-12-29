/** Local-only manual Banking V3 candidate; never dispatches a platform engine route. */
import { useState, type FormEvent } from 'react';
import leads from './localBankingV3Leads.generated.json';
import {
  BANKING_V3_FIELDS, scoreBankingV3Local,
  type BankingV3Field, type BankingV3Input, type BankingV3Issuer, type BankingV3Quarter,
  type BankingV3Result, type BankingV3Values,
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
  const [basis,setBasis]=useState<BankingV3Input['nimBasis']>(null);
  const [values,setValues]=useState(empty);
  const [result,setResult]=useState<BankingV3Result|null>(null);
  const [error,setError]=useState('');
  function submit(event:FormEvent) {
    event.preventDefault();setError('');setResult(null);
    try {
      const parsed=Object.fromEntries(BANKING_V3_FIELDS.map(f=>[f,values[f].trim()===''?null:Number(values[f])])) as unknown as BankingV3Values;
      const reasons=Object.fromEntries(BANKING_V3_FIELDS.filter(f=>parsed[f]===null).map(f=>[f,'Not reported or not supplied']));
      setResult(scoreBankingV3Local({issuer,quarter,values:parsed,maskReasons:reasons,nimBasis:basis,sourceCaptures:[]}));
    } catch(e) {setError(e instanceof Error?e.message:'Unable to calculate');}
  }
  function changeIssuer(next:BankingV3Issuer){setIssuer(next);setBasis(null);setValues(empty());setResult(null);setError('');}
  function loadLeads(){
    setError('');setResult(null);const row=leads.rows.find(x=>x.issuer===issuer && x.quarter===quarter);
    if(!row){setValues(empty());setBasis(null);setError('No saved research leads for this bank and quarter.');return;}
    const source=row.values as Record<BankingV3Field,string|null>;
    setValues(Object.fromEntries(BANKING_V3_FIELDS.map(f=>[f,source[f] ?? ''])) as Record<BankingV3Field,string>);
    setBasis(issuer==='HDFC_Bank'?'IEA':issuer==='SBI'?'WHOLE_BANK':'ISSUER_REPORTED');
  }
  return <details>
    <summary>Banking V3 local calculation</summary>
    <p>Research only. Draft unverified calibration; results are not investment signals. Shadow and live routing remain disabled. Inputs are entered locally and are not source-verified.</p>
    <form onSubmit={submit}>
      <label>Bank <select value={issuer} onChange={e=>changeIssuer(e.target.value as BankingV3Issuer)}>
        <option value="HDFC_Bank">HDFC Bank</option><option value="ICICI_Bank">ICICI Bank</option><option value="AU_SFB">AU Small Finance Bank</option><option value="SBI">SBI</option>
      </select></label>{' '}
      <label>Quarter <select value={quarter} onChange={e=>{setQuarter(e.target.value as BankingV3Quarter);setValues(empty());setBasis(null);setError('');setResult(null);}}>
        <option value="Q3FY26">Q3 FY26</option><option value="Q4FY26">Q4 FY26</option><option value="Q1FY27">Q1 FY27</option><option value="Q2FY27">Q2 FY27</option>
      </select></label>{' '}
      <label>NIM basis <select value={basis ?? ''} onChange={e=>{setBasis((e.target.value || null) as BankingV3Input['nimBasis']);setResult(null);}}>
        <option value="">Select a basis</option><option value="IEA">Interest-earning assets</option><option value="WHOLE_BANK">Whole bank</option><option value="ISSUER_REPORTED">Issuer-reported basis</option>
      </select></label>
      <p><button type="button" onClick={loadLeads}>Load saved research leads</button> Unverified, historical leads for AU, HDFC, ICICI and SBI; not certified inputs.</p>
      <p>Enter reported values. Leave unavailable fields blank; they remain masked, not zero. BVPS and close are not used for valuation in this draft.</p>
      <div style={{display:'grid',gridTemplateColumns:'repeat(auto-fit,minmax(180px,1fr))',gap:'0.5rem'}}>
        {BANKING_V3_FIELDS.map(f=><label key={f}>{LABELS[f]} <input type="number" step="any" value={values[f]} onChange={e=>{setValues({...values,[f]:e.target.value});setResult(null);}} /></label>)}
      </div>
      <button type="submit">Calculate Banking V3 locally</button>
    </form>
    {error ? <p role="alert">{error}</p> : null}
    {result ? <div aria-live="polite">
      <p><strong>{result.state==='COMPLETED' ? `Provisional V3 score: ${result.composite?.toFixed(2)} / 100` : 'V3 score withheld: required coverage is missing.'}</strong> · {result.metadata.calibration} · routing disabled</p>
      <p>Valuation: withheld. No certified score, recommendation, automatic comparison or V1 fallback.</p>
      <ul>{result.metadata.caveats.map(c=><li key={c}>{c}</li>)}</ul>
      <p>Masked ({result.maskedCells.length}): {result.maskedCells.length ? result.maskedCells.map(x=>`${LABELS[x.field]} — ${x.reason}`).join('; ') : 'none'}</p>
      <table aria-label="Banking V3 local pillars"><thead><tr><th scope="col">Pillar</th><th scope="col">Score</th></tr></thead><tbody>
        {Object.entries(result.pillars).map(([name,value])=><tr key={name}><th scope="row">{name}</th><td>{value===null?'Not scored':value.toFixed(2)}</td></tr>)}
      </tbody></table>
    </div> : null}
  </details>;
}
