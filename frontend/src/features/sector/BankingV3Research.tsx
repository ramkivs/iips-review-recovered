import { useEffect, useState } from 'react';

type Issuer = { issuerId:string; legalName:string };
type Details = {
  pillars: Record<string,number|null>;
  effectiveWeights: Record<string,number>;
  valuation: {state:string;reason?:string};
  caveats: string[];
  maskedCells: {field:string;reason:string}[];
  sourceCaptures: {sourceRef:string;retrievedLater:boolean|null;capturePrecision:string;captureDate:string|null;captureTimestamp:string|null}[];
};
type Result = {state:'UNAVAILABLE';reason:string;detail?:string} | {state:'COMPLETED';composite:number;periodEnd:string;asOf:string;datasetVersion:string;datasetRights:'SYNTHETIC'|'OPERATOR_ASSERTED';valuationContext:{financialPublicationDate:string|null;closeDate:string|null;bvpsBasis:string|null;closeSourceRef:string|null};provenance:{bankingV3:Details}};

export function BankingV3Research() {
  const [issuers,setIssuers]=useState<Issuer[]>([]);
  const [id,setId]=useState('');
  const [result,setResult]=useState<Result|null>(null);
  const [error,setError]=useState<string|null>(null);
  const [loading,setLoading]=useState(true);
  useEffect(()=>{let active=true; fetch('/api/investment/banking-v3').then(r=>{if(!r.ok)throw new Error();return r.json() as Promise<{issuers:Issuer[]}>;}).then(d=>{if(!Array.isArray(d.issuers)) throw new Error(); if(active){setIssuers(d.issuers);setError(null);}}).catch(()=>{if(active)setError('Issuer dataset unavailable.');}).finally(()=>{if(active)setLoading(false);}); return ()=>{active=false;};},[]);
  useEffect(()=>{ if(!id){setResult(null);return;} let active=true;setResult(null);setError(null);setLoading(true);fetch(`/api/investment/banking-v3?issuerId=${encodeURIComponent(id)}`).then(r=>{if(!r.ok)throw new Error();return r.json() as Promise<Result>;}).then(d=>{if(active)setResult(d);}).catch(()=>{if(active)setError('V3 evaluation unavailable.');}).finally(()=>{if(active)setLoading(false);});return()=>{active=false;};},[id]);
  const details=result?.state==='COMPLETED' ? result.provenance?.bankingV3 : null;
  return <div data-testid="banking-v3-research">
    <label htmlFor="banking-issuer">Banking issuer </label>
    <select id="banking-issuer" value={id} onChange={e=>{setResult(null);setId(e.target.value);}}><option value="">Select issuer</option>{issuers.map(i=><option key={i.issuerId} value={i.issuerId}>{i.legalName}</option>)}</select>
    {loading && <p>Loading V3 data…</p>}{error && <p role="alert">{error}</p>}
    {result?.state==='UNAVAILABLE' && <p>V3 unavailable / {result.reason==='MISSING_ISSUER_BOUND_EVIDENCE' ? 'missing issuer-bound evidence' : `evaluation refused (${result.reason})`}{result.detail ? `: ${result.detail}` : ''}. No V1 fallback.</p>}
    {result?.state==='COMPLETED' && details && <div>
      <p><strong>OWNER_LOCKED_V3 score: {result.composite}</strong> · standalone quarter ending {result.periodEnd} · as of {result.asOf}</p>
      <p>Dataset: {result.datasetVersion} · Source rights: {result.datasetRights}. Source claims are not independently verified.</p>
      <p>Publication: {result.valuationContext.financialPublicationDate ?? 'unavailable'} · Close: {result.valuationContext.closeDate ?? 'unavailable'} · Close source: {result.valuationContext.closeSourceRef ?? 'unavailable'} · BVPS basis: {result.valuationContext.bvpsBasis ?? 'unavailable'}</p>
      {details.valuation.state==='MASKED' ? <p>Valuation pillar (15%) masked: {details.valuation.reason}. Score renormalized over the remaining eligible pillars (85% when all other pillars are eligible).</p> : <p>Valuation pillar: {details.pillars.valuation} (15% base weight).</p>}
      <ul aria-label="V3 pillar weights">{Object.entries(details.effectiveWeights).map(([k,v])=><li key={k}>{k}: {details.pillars[k] ?? 'masked'} · effective weight {(v*100).toFixed(2)}%</li>)}</ul>
      <ul aria-label="V3 provenance tags">{details.caveats.map((c,i)=><li key={i}>{c}</li>)}</ul>
      <ul aria-label="Masked cells">{details.maskedCells.map((c,i)=><li key={i}>{c.field}: {c.reason}</li>)}</ul>
      <ul aria-label="Source captures">{details.sourceCaptures.map((c,i)=><li key={i}>{c.sourceRef} · retrieved_later: {String(c.retrievedLater)} · {c.capturePrecision}: {c.captureTimestamp ?? c.captureDate ?? 'unknown'}</li>)}</ul>
    </div>}
  </div>;
}
