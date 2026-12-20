import {test} from 'node:test';
import assert from 'node:assert/strict';
import {JSDOM} from 'jsdom';
import {makeOfflinePortfolioView} from '../../handoff/hdfc-bank-pilot-2026-12-13/make_local_hdfc_portfolio_view';
import {scoreLocalQ2RevisionArchive} from '../../handoff/hdfc-bank-pilot-2026-12-13/local_hdfc_q2_revisions';
import {HDFC_LOCAL_PILOT} from '../../handoff/hdfc-bank-pilot-2026-12-13/local_hdfc_q2_score';

async function load(json:string,html=makeOfflinePortfolioView()){
 const dom=new JSDOM(html,{runScripts:'dangerously',url:'file:///local/portfolio.html'});
 const w=dom.window, input=w.document.getElementById('portfolio-file') as HTMLInputElement;
 const file=new w.File([json],'portfolio.json',{type:'application/json'});
 Object.defineProperty(input,'files',{value:[file],configurable:true});input.dispatchEvent(new w.Event('change'));
 for(let i=0;i<20;i++){await new Promise(resolve=>setTimeout(resolve,10));if(w.document.getElementById('status')!.textContent!=='Reading local file…')break;}
 return dom;
}
test('offline portfolio JSON matching HDFC renders provisional score and caveats with no network interface',async()=>{
 const dom=await load(JSON.stringify({portfolio:{holdings:[{active:true,isin:'INE040A01034',symbol:'HDFCBANK'}]}}));
 const body=dom.window.document.querySelector('main')!.textContent!;assert.match(body,/69\.6 \/ 100/);assert.match(body,/UNVALIDATED_FOR_INTERIM/);assert.match(body,/CASA availability by the score date is uncertain/);assert.match(body,/not ownership or exchange verification/);
 assert.equal(dom.window.document.querySelectorAll('[aria-label="Reported input ratios"] li').length,8);assert.match(body,/NIM \(interest-earning assets\): 3\.32%/);assert.match(body,/Composite:/);
 assert.match(dom.window.document.querySelector('meta[http-equiv="Content-Security-Policy"]')!.getAttribute('content')!,/connect-src 'none'/);
 assert.equal(dom.window.document.querySelectorAll('form,iframe,img,link,script[src]').length,0);dom.window.close();
});
test('wrong, absent, inactive, conflicting or malformed ISIN does not render score',async()=>{
 for(const holding of [{active:true,isin:'INE009A01021',symbol:'HDFCBANK'},{active:true,symbol:'HDFCBANK'},{active:false,isin:'INE040A01034'},{active:true,isin:'INE040A01034',securityIdentity:{isin:'INE009A01021'}},{active:true,isin:'INE040A01034',securityIdentity:{}}]){
  const dom=await load(JSON.stringify({holdings:[holding]}));assert.doesNotMatch(dom.window.document.body.textContent!,/69\.6 \/ 100/);assert.match(dom.window.document.getElementById('status')!.textContent!,/No active holding/);dom.window.close();
 }
});
test('nested identity matches, hostile symbol is plain text, malformed JSON refuses',async()=>{
 const dom=await load(JSON.stringify({holdings:[{active:true,securityIdentity:{isin:'INE040A01034'},symbol:'<img src=x onerror=alert(1)>'}]}));assert.match(dom.window.document.body.textContent!,/69\.6 \/ 100/);assert.equal(dom.window.document.querySelector('img'),null);dom.window.close();
 const bad=await load('{');assert.match(bad.window.document.getElementById('status')!.textContent!,/Invalid portfolio JSON/);bad.window.close();
});

test('published offline page exactly matches score-engine-generated content',async()=>{
 const {readFileSync}=await import('node:fs');
 const {resolve}=await import('node:path');
 const path=resolve(process.cwd(),'../handoff/hdfc-bank-pilot-2026-12-13/local_hdfc_portfolio_view.html');
 assert.equal(readFileSync(path,'utf8'),makeOfflinePortfolioView());
});

test('offline view embeds selected fictional manual revision, including its separate limitations',async()=>{
 const ratios=HDFC_LOCAL_PILOT.ratios.map(r=>({...r,value:r.id==='BM-001'?1.9:r.value}));
 const r=scoreLocalQ2RevisionArchive({schema:'hdfc-q2-manual-revisions-v1',asOfEod:'2026-12-13',versions:[{versionId:'fictional-test-v2',availableDate:'2026-12-12',manualReviewConfirmed:true,ratios}]});
 const dom=await load(JSON.stringify({holdings:[{active:true,isin:'INE040A01034'}]}),makeOfflinePortfolioView(r));
 const body=dom.window.document.querySelector('main')!.textContent!;
 assert.match(body,/fictional-test-v2/);assert.match(body,/only supplied versions/);assert.match(body,new RegExp(r.result.composite.toFixed(1)+' / 100'));assert.match(body,/ROA: 1\.9% → band 90\/100/);assert.notEqual(r.result.composite,69.6);dom.window.close();
});

test('user-provided holding and INR price snapshot is labelled non-live and never changes score',async()=>{
 const holding={active:true,isin:'INE040A01034',symbol:'HDFC',currency:'INR',quantity:7,averageBuyPrice:100,currentPrice:125.5,marketValue:878.5,investedValue:700,unrealisedReturn:178.5};
 const dom=await load(JSON.stringify({metadata:{snapshotDateDisplayed:'2026-12-19'},holdings:[holding]}));
 const main=dom.window.document.querySelector('main')!.textContent!;
 assert.equal(dom.window.document.querySelector('details')!.open,true);
 assert.match(main,/User-provided file capture date: 2026-12-19/);assert.match(main,/Quantity: 7/);assert.match(main,/Snapshot price \(not live\): ₹125\.50/);assert.match(main,/Snapshot market value: ₹878\.50/);assert.match(main,/do not affect the score/);assert.match(main,/69\.6 \/ 100/);dom.window.close();
 const changed=await load(JSON.stringify({metadata:{snapshotDateDisplayed:'bad-date'},holdings:[{...holding,currentPrice:999}]}));
 const other=changed.window.document.querySelector('main')!.textContent!;assert.match(other,/file capture date: not provided/);assert.match(other,/69\.6 \/ 100/);changed.window.close();
});
test('invalid and non-INR snapshot values are not displayed as facts',async()=>{
 const dom=await load(JSON.stringify({holdings:[{active:true,isin:'INE040A01034',currency:'USD',quantity:-1,currentPrice:123,marketValue:999}]}));
 const snapshot=dom.window.document.querySelector('[aria-label="Holding snapshot"]')!.textContent!;
 assert.match(snapshot,/not provided/);assert.doesNotMatch(snapshot,/123|999|Quantity: -1/);dom.window.close();
});

test('each displayed band and weighted pillar contribution reconciles to the local HDFC score',async()=>{
 const dom=await load(JSON.stringify({holdings:[{active:true,isin:'INE040A01034'}]}));
 const ratios=dom.window.document.querySelector('[aria-label="Reported input ratios"]')!.textContent!;
 for(const [label,band] of [['ROA: 1.78%',75],['ROE: 13.5%',75],['NIM (interest-earning assets): 3.32%',70],['CASA (period end): 31.6%',60],['Gross NPA: 1.11%',75],['Net NPA: 0.37%',90],['CET1: 17.1%',85],['Total capital adequacy: 18.87%',85]] as const)assert.ok(ratios.includes(label+' → band '+band+'/100'),label);
 const parts=dom.window.document.querySelector('[aria-label="Pillar contributions"]')!;assert.equal(parts.querySelectorAll('li').length,7);
 assert.match(parts.textContent!,/Asset quality: 82\.5 × 25% = 20\.625/);assert.match(parts.textContent!,/Valuation \(neutral\): 50 × 5% = 2\.500/);
 assert.match(dom.window.document.querySelector('main')!.textContent!,/Composite: 69\.575 before rounding → 69\.6\/100/);dom.window.close();
});

test('local screener lists holdings, limits scores to exact active HDFC matches and filters honestly',async()=>{
 const dom=await load(JSON.stringify({holdings:[
  {active:true,isin:'INE040A01034',symbol:'HDFC'},
  {active:true,isin:'INE009A01021',symbol:'OTHER'},
  {active:false,isin:'INE040A01034',symbol:'INACTIVE'},
  {active:true,isin:'INE040A01034',securityIdentity:{isin:'INE009A01021'},symbol:'CONFLICT'},
 ]}));
 const d=dom.window.document;const rows=Array.from(d.querySelectorAll<HTMLTableRowElement>('[aria-label="Local portfolio screener"] tbody tr'));
 assert.equal(rows.length,4);assert.match(rows[0]!.textContent!,/69\.6 \/ 100 · historical provisional/);
 for(const row of rows.slice(1)){assert.match(row.textContent!,/Unavailable/);assert.doesNotMatch(row.textContent!,/69\.6/);assert.equal(row.querySelector('a'),null)}
 assert.equal(rows[0]!.querySelector('a')!.getAttribute('href'),'#assessment-0');assert.ok(d.getElementById('assessment-0'));
 const filter=d.getElementById('assessment-filter') as HTMLSelectElement;filter.value='available';filter.dispatchEvent(new dom.window.Event('change'));
 assert.equal(rows[0]!.hidden,false);assert.equal(rows[1]!.hidden,true);
 filter.value='unavailable';filter.dispatchEvent(new dom.window.Event('change'));assert.equal(rows[0]!.hidden,true);assert.equal(rows[1]!.hidden,false);
 filter.value='all';filter.dispatchEvent(new dom.window.Event('change'));assert.ok(rows.every(row=>!row.hidden));dom.window.close();
});
test('unmatched-only portfolio lists unavailable rows and replacing file clears old results',async()=>{
 const dom=await load(JSON.stringify({holdings:[{active:true,isin:'INE040A01034',symbol:'HDFC'}]}));
 const d=dom.window.document,input=d.getElementById('portfolio-file') as HTMLInputElement;
 const file=new dom.window.File([JSON.stringify({holdings:[{active:true,isin:'INE009A01021',symbol:'OTHER'}]})],'next.json',{type:'application/json'});
 Object.defineProperty(input,'files',{value:[file],configurable:true});input.dispatchEvent(new dom.window.Event('change'));
 for(let i=0;i<20;i++){await new Promise(resolve=>setTimeout(resolve,10));if(d.getElementById('status')!.textContent!=='Reading local file…')break;}
 assert.match(d.getElementById('status')!.textContent!,/No active holding/);
 assert.match(d.querySelector('[aria-label="Local portfolio screener"]')!.textContent!,/OTHER.*Unavailable/);
 assert.doesNotMatch(d.querySelector('main')!.textContent!,/69\.6 \/ 100/);assert.equal(d.querySelector('.result'),null);dom.window.close();
});
