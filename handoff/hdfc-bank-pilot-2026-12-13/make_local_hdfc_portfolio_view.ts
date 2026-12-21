// Creates a self-contained file:// portfolio viewer. It reads no portfolio data
// during generation, and the generated page makes no requests.
import {readFileSync,statSync,writeFileSync} from 'node:fs';
import {HDFC_LOCAL_PILOT,type LocalRatio,type LocalPilot} from './local_hdfc_q2_score';
import {runLocalQuarterlyBanking} from './local_quarterly_banking_path';
import {scoreLocalQ2RevisionArchive} from './local_hdfc_q2_revisions';
import {BankingScoreEngine} from '../../iips-platform/src/sector-engines/banking/scoring/BankingScoreEngine';

type RevisionResult=ReturnType<typeof scoreLocalQ2RevisionArchive>;
export function makeOfflinePortfolioView(revision?:RevisionResult):string {
 // Produce the fixed assessment through the same local qualification/execution
 // path; actual portfolio matching happens only after the user selects a file.
 const pilotInput:LocalPilot=revision?{issuer:revision.result.issuer,scope:revision.result.scope,periodEnd:revision.result.periodEnd,asOfEod:revision.result.asOfEod,ratios:revision.result.ratios}:HDFC_LOCAL_PILOT;
 const evaluated=runLocalQuarterlyBanking({active:true,isin:'INE040A01034'},pilotInput);
 if(evaluated.state!=='LOCAL_PROVISIONAL')throw Error('Local quarterly qualification failed.');
 const result=evaluated.score;
 // Asking the frozen scorer for each single input obtains the same band without
 // maintaining a second copy of its threshold tables in this offline view.
 const engine=new BankingScoreEngine();
 const pillarFor={'BM-001':'profitability','BM-002':'profitability','BM-003':'profitability','BM-004':'funding-quality','BM-005':'asset-quality','BM-006':'asset-quality','BM-014':'capital-strength','BM-015':'capital-strength'} as const;
 const ratios=result.ratios.map(({id,value}:LocalRatio)=>({id,value,band:engine.score({[id]:value}).pillars[pillarFor[id]]}));
 const model=JSON.stringify({score:result.composite,pillars:result.pillars,ratios,caveats:['Historical Q2 FY27 result, not a current score; reported figures and availability dates were manually supplied. CASA availability by the score date is uncertain.','Quarterly use of frozen Banking thresholds is UNVALIDATED_FOR_INTERIM.','ROA, ROE and IEA NIM are used as reported; exact issuer averaging and annualisation conventions are unknown, and no annualisation is applied.','Growth, operating-efficiency and valuation pillars are fixed at neutral 50, not measured from this quarter.'],revision:revision?{version:revision.selectedVersion,date:revision.claimedAvailableDate,caveat:revision.caveat}:null}).replace(/</g,'\\u003c');
 return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; connect-src 'none'; form-action 'none'; base-uri 'none'">
<title>Personal HDFC portfolio pilot — holding snapshot edition</title>
<style>body{font:16px/1.55 system-ui,sans-serif;color:#142033;background:#f5f7fa;max-width:850px;margin:3rem auto;padding:0 1rem}main{background:white;border:1px solid #d9e2ec;border-radius:12px;padding:1.5rem}h1{font-size:1.6rem}label{font-weight:650}input{display:block;margin:0.8rem 0 1.4rem;max-width:100%}.notice{border-left:4px solid #bd7a00;background:#fff7e4;padding:1rem}.result{margin:1.5rem 0;padding:1rem;border:1px solid #b9cbe1;border-radius:8px}.score{font-size:2rem;font-weight:700}small{color:#485669}li{margin:.35rem 0}table{width:100%;border-collapse:collapse;margin:1rem 0}th,td{text-align:left;border-bottom:1px solid #d9e2ec;padding:.5rem;overflow-wrap:anywhere}select{margin:.5rem} .table-wrap{overflow-x:auto}</style></head>
<body><main><h1>HDFC Bank — personal portfolio pilot</h1>
<p>Choose a portfolio JSON file from your device. This page runs offline: it does not upload or save your portfolio.</p>
<p class="notice">Historical provisional Q2 FY27 calculation, as of 13 December 2026 EOD—not a current score. A later holding snapshot does not establish quantity or price on that date. Quarterly thresholds are unvalidated; figures and dates were manually supplied, and CASA availability by the score date is uncertain.</p>
<label for="portfolio-file">Local portfolio JSON</label><input id="portfolio-file" type="file" accept=".json,application/json">
<p><small>Supports a portfolio object with a holdings array, or an object containing a portfolio with a holdings array. Only active holdings with the exact domestic equity ISIN are matched.</small></p>
<div id="status" role="status">No file selected.</div><div id="screener"></div><div id="results"></div></main>
<script>
'use strict';
const pilot=${model};
const input=document.getElementById('portfolio-file'),status=document.getElementById('status'),results=document.getElementById('results'),screener=document.getElementById('screener');
let generation=0;
function isin(v){return typeof v==='string'?v.trim().toUpperCase():null}
function resolveHolding(h){
 if(!h||typeof h!=='object'||Array.isArray(h)||h.active!==true)return false;
 const flat=h.isin,nested=h.securityIdentity;
 if(nested!==undefined&&nested!==null&&(typeof nested!=='object'||Array.isArray(nested)))return false;
 const nestedIsin=nested&&nested.isin;
 if(nested!==undefined&&nested!==null&&(typeof nestedIsin!=='string'||!nestedIsin.trim()))return false;
 if(flat!==undefined&&flat!==null&&typeof flat!=='string')return false;
 if(nestedIsin!==undefined&&nestedIsin!==null&&typeof nestedIsin!=='string')return false;
 const a=isin(flat),b=isin(nestedIsin);
 if(a&&b&&a!==b)return false;
 return (a||b)==='INE040A01034';
}
function show(text){status.textContent=text}
function renderPortfolio(value){
 results.replaceChildren();screener.replaceChildren();
 if(!value||typeof value!=='object'||Array.isArray(value)){show('Invalid portfolio JSON.');return}
 const p=Object.prototype.hasOwnProperty.call(value,'portfolio')?value.portfolio:value;
 if(!p||typeof p!=='object'||Array.isArray(p)||!Array.isArray(p.holdings)||p.holdings.length>20000){show('Portfolio holdings are missing or invalid.');return}
 const matches=p.holdings.map((holding,index)=>({holding,index})).filter(row=>resolveHolding(row.holding));
 // All rows remain local. Unavailable is not a zero score or a recommendation.
 const title=document.createElement('h2');title.textContent='Local portfolio screener';screener.appendChild(title);
 const explain=document.createElement('p');explain.textContent='Historical provisional assessment only. Unsupported, inactive or unmatched holdings have no score.';screener.appendChild(explain);
 const filterLabel=document.createElement('label');filterLabel.htmlFor='assessment-filter';filterLabel.textContent='Show';screener.appendChild(filterLabel);
 const filter=document.createElement('select');filter.id='assessment-filter';
 for(const [value,label] of [['all','All holdings'],['available','Assessment available'],['unavailable','Assessment unavailable']]){const o=document.createElement('option');o.value=value;o.textContent=label;filter.appendChild(o)}screener.appendChild(filter);
 const wrap=document.createElement('div');wrap.className='table-wrap';const table=document.createElement('table');table.setAttribute('aria-label','Local portfolio screener');
 const thead=document.createElement('thead'),head=document.createElement('tr');for(const text of ['Holding','Assessment','Details']){const th=document.createElement('th');th.scope='col';th.textContent=text;head.appendChild(th)}thead.appendChild(head);table.appendChild(thead);
 const body=document.createElement('tbody');
 p.holdings.forEach((holding,index)=>{const available=resolveHolding(holding),row=document.createElement('tr');row.dataset.state=available?'available':'unavailable';
  const name=document.createElement('td');name.textContent=holding&&typeof holding==='object'&&!Array.isArray(holding)&&typeof holding.symbol==='string'&&holding.symbol.trim()?holding.symbol.slice(0,100):'Holding '+(index+1);row.appendChild(name);
  const assessment=document.createElement('td');assessment.textContent=available?pilot.score.toFixed(1)+' / 100 · historical provisional':'Unavailable';row.appendChild(assessment);
  const detail=document.createElement('td');if(available){const link=document.createElement('a');link.href='#assessment-'+index;link.textContent='View assessment';detail.appendChild(link)}else detail.textContent='No supported assessment';row.appendChild(detail);body.appendChild(row)});
 table.appendChild(body);wrap.appendChild(table);screener.appendChild(wrap);
 filter.addEventListener('change',()=>{for(const row of body.rows)row.hidden=filter.value!=='all'&&row.dataset.state!==filter.value});
 const meta=value.metadata&&typeof value.metadata==='object'&&!Array.isArray(value.metadata)?value.metadata:null;
 const claimedDate=meta&&typeof meta.snapshotDateDisplayed==='string'?meta.snapshotDateDisplayed:null;
 let snapshotDate=null;
 if(claimedDate&&/^\\d{4}-\\d{2}-\\d{2}$/.test(claimedDate)){const d=new Date(claimedDate+'T00:00:00Z');if(Number.isFinite(d.getTime())&&d.toISOString().slice(0,10)===claimedDate)snapshotDate=claimedDate}
 if(!matches.length){show('No active holding with the exact HDFC Bank domestic equity ISIN was found. No score shown.');return}
 show(matches.length+' matching holding(s). A manual ISIN match is not ownership or exchange verification.');
 for(const {holding,index} of matches){
  const section=document.createElement('section');section.className='result';section.id='assessment-'+index;
  const h=document.createElement('h2');h.textContent='HDFC Bank — '+(typeof holding.symbol==='string'?holding.symbol.slice(0,100):'holding');section.appendChild(h);
  const snapshot=document.createElement('details');snapshot.open=true;const snapshotTitle=document.createElement('summary');snapshotTitle.textContent='Holding snapshot (not live)';snapshot.appendChild(snapshotTitle);
  const snapshotInfo=document.createElement('p');snapshotInfo.textContent='User-provided file capture date: '+(snapshotDate||'not provided')+'. Quote observation time is unknown. These figures do not establish the holding or price on the score date, and do not affect the score.';snapshot.appendChild(snapshotInfo);
  const snapshotList=document.createElement('ul');snapshotList.setAttribute('aria-label','Holding snapshot');
  const numeric=(v,allowNegative)=>typeof v==='number'&&Number.isFinite(v)&&(allowNegative||v>=0);
  const add=(label,value)=>{const li=document.createElement('li');li.textContent=label+': '+value;snapshotList.appendChild(li)};
  if(numeric(holding.quantity,false))add('Quantity',String(holding.quantity));
  if(holding.currency==='INR'){
   const money=v=>'₹'+new Intl.NumberFormat('en-IN',{minimumFractionDigits:2,maximumFractionDigits:2}).format(v);
   for(const [key,label,negative] of [['averageBuyPrice','Average buy price',false],['currentPrice','Snapshot price (not live)',false],['investedValue','Invested value',false],['marketValue','Snapshot market value',false],['unrealisedReturn','Unrealised return',true]])if(numeric(holding[key],negative))add(label,money(holding[key]));
  }
  if(snapshotList.childElementCount===0)add('Holding details','not provided');snapshot.appendChild(snapshotList);section.appendChild(snapshot);
  const s=document.createElement('div');s.className='score';s.textContent=pilot.score.toFixed(1)+' / 100';section.appendChild(s);
  const period=document.createElement('p');period.textContent='Standalone Q2 FY27 · 30 Sep 2026 · 13 Dec 2026 EOD · provisional local result';section.appendChild(period);
  if(pilot.revision){const revision=document.createElement('p');revision.textContent='Manual version '+pilot.revision.version+' · claimed available '+pilot.revision.date+'. '+pilot.revision.caveat;section.appendChild(revision)}
  const ul=document.createElement('ul');for(const item of pilot.caveats){const li=document.createElement('li');li.textContent=item;ul.appendChild(li)}section.appendChild(ul);
  const pillars=document.createElement('p');pillars.textContent='Pillars: asset quality '+pilot.pillars['asset-quality']+', profitability '+pilot.pillars.profitability+', funding '+pilot.pillars['funding-quality']+', capital '+pilot.pillars['capital-strength']+'. Growth, operating efficiency and valuation are neutral 50.';section.appendChild(pillars);
  const details=document.createElement('details');const summary=document.createElement('summary');summary.textContent='Show reported ratios and score calculation';details.appendChild(summary);
  const names={'BM-001':'ROA','BM-002':'ROE','BM-003':'NIM (interest-earning assets)','BM-004':'CASA (period end)','BM-005':'Gross NPA','BM-006':'Net NPA','BM-014':'CET1','BM-015':'Total capital adequacy'};
  const bandNote=document.createElement('p');bandNote.textContent='Each band score is from the frozen Banking engine; it is not the ratio’s direct contribution to the total. Quarterly bands are unvalidated.';details.appendChild(bandNote);
  const ratios=document.createElement('ul');ratios.setAttribute('aria-label','Reported input ratios');for(const r of pilot.ratios){const li=document.createElement('li');li.textContent=names[r.id]+': '+r.value+'% → band '+r.band+'/100';ratios.appendChild(li)}details.appendChild(ratios);
  const contributions=[['Asset quality','asset-quality',25],['Profitability','profitability',20],['Funding quality','funding-quality',15],['Capital strength','capital-strength',15],['Growth (neutral)','growth',10],['Operating efficiency (neutral)','operating-efficiency',10],['Valuation (neutral)','valuation',5]];
  const heading=document.createElement('p');heading.textContent='Pillar contributions to the composite:';details.appendChild(heading);
  const parts=document.createElement('ul');parts.setAttribute('aria-label','Pillar contributions');for(const [label,key,weight] of contributions){const li=document.createElement('li');li.textContent=label+': '+pilot.pillars[key]+' × '+weight+'% = '+(pilot.pillars[key]*weight/100).toFixed(3);parts.appendChild(li)}details.appendChild(parts);
  const raw=contributions.reduce((sum,entry)=>sum+pilot.pillars[entry[1]]*entry[2]/100,0);
  const calculation=document.createElement('p');calculation.textContent='Composite: '+raw.toFixed(3)+' before rounding → '+pilot.score.toFixed(1)+'/100.';details.appendChild(calculation);section.appendChild(details);results.appendChild(section);
 }
}
input.addEventListener('change',()=>{
 const current=++generation;results.replaceChildren();screener.replaceChildren();const file=input.files&&input.files[0];
 if(!file){show('No file selected.');return}if(file.size>2*1024*1024){show('File is too large (maximum 2 MB).');return}
 show('Reading local file…');const reader=new FileReader();reader.onerror=()=>{if(current===generation)show('Could not read the file.')};
 reader.onload=()=>{if(current!==generation)return;try{renderPortfolio(JSON.parse(String(reader.result)))}catch{results.replaceChildren();screener.replaceChildren();show('Invalid portfolio JSON.')}};reader.readAsText(file);
});
</script></body></html>`;
}
if(require.main===module){
 try {
  const args=process.argv.slice(2);let revision:RevisionResult|undefined;let output:string;
  if(args.length===1)output=args[0]!;
  else if(args.length===3&&args[0]==='--manual-revisions'){
   const st=statSync(args[1]!);if(!st.isFile()||st.size>1024*1024)throw Error('Revision input must be a file of at most 1 MB.');
   revision=scoreLocalQ2RevisionArchive(JSON.parse(readFileSync(args[1]!,'utf8')));output=args[2]!;
  } else throw Error('Usage: tsx make_local_hdfc_portfolio_view.ts [--manual-revisions <revisions.json>] <new-output.html>');
  writeFileSync(output,makeOfflinePortfolioView(revision),{encoding:'utf8',flag:'wx',mode:0o600});
  console.log('Offline viewer created; it contains no portfolio holdings.');
 } catch(error){console.error(error instanceof Error?error.message:'Viewer generation failed');process.exitCode=1;}
}
