'use strict';
// Download-only preview. An explicitly enabled private holding download expires
// after ten minutes. Preview access is not authentication; anyone with the link
// can download it during that window. No uploads or scoring endpoints.
const http=require('node:http');
const fs=require('node:fs');
const path=require('node:path');
const dir=__dirname;
const privateEnabled=process.env.ENABLE_HOLDING_DOWNLOAD==='1';
const privateExpires=Date.now()+10*60*1000;
const privatePath=path.resolve(dir,'../../LOCAL-ONLY-DO-NOT-PUBLISH/hdfc-holding.json');
const files=Object.freeze({
 '/download/hdfc-local-portfolio-screener.html':{name:'local_hdfc_portfolio_view.html',downloadAs:'hdfc-local-portfolio-screener.html',type:'text/html; charset=utf-8'},
 '/download/hdfc-portfolio-score-breakdown.html':{name:'local_hdfc_portfolio_view.html',downloadAs:'hdfc-portfolio-score-breakdown.html',type:'text/html; charset=utf-8'},
 '/download/hdfc-portfolio-with-holding-snapshot.html':{name:'local_hdfc_portfolio_view.html',downloadAs:'hdfc-portfolio-with-holding-snapshot.html',type:'text/html; charset=utf-8'},
 '/download/offline-view.html':{name:'local_hdfc_portfolio_view.html',downloadAs:'hdfc-portfolio-with-holding-snapshot.html',type:'text/html; charset=utf-8'},
 '/download/instructions.md':{name:'P3-OFFLINE-PORTFOLIO-VIEW.md',type:'text/markdown; charset=utf-8'},
});
const page=`<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Personal portfolio downloads</title><style>body{font:16px/1.6 system-ui,sans-serif;color:#17263a;background:#f4f7fb;margin:0;padding:2rem}main{max-width:720px;margin:3rem auto;background:#fff;padding:2rem;border:1px solid #dce5ef;border-radius:14px}h1{font-size:1.8rem}a.button{display:inline-block;background:#164c83;color:white;padding:.8rem 1.2rem;border-radius:8px;text-decoration:none;font-weight:650}li{margin:.7rem 0}.note{background:#fff8e8;border-left:4px solid #bd7a00;padding:1rem;color:#3e3525}small{color:#5b6778}</style></head><body><main><h1>Personal portfolio downloads</h1><p>Updated viewer: local portfolio screener edition. Download this new file and open it in a browser on your own computer. The screener lists your holdings and links available assessments to the detailed breakdown.</p><p><a class="button" href="/download/hdfc-local-portfolio-screener.html" download>Download updated viewer — local screener</a></p><ul><li><a href="/download/instructions.md" download>Download instructions</a></li>__PRIVATE_LINK__</ul><p class="note">Choose your portfolio JSON only after opening the downloaded file locally. Do not upload it here. The viewer shows a historical, provisional Q2 FY27 result only for an exact HDFC Bank domestic ISIN match.</p><small>The holding download is temporary. Anyone with this preview link can access it while enabled. No scoring API or upload is available.</small></main></body></html>`;
const server=http.createServer((req,res)=>{
 res.setHeader('X-Content-Type-Options','nosniff');res.setHeader('Cache-Control','no-store');
 res.setHeader('Content-Security-Policy',"default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'; frame-ancestors *");
 if(req.method!=='GET'&&req.method!=='HEAD'){res.writeHead(405,{'Allow':'GET, HEAD'});res.end();return;}
 const pathname=(req.url||'').split('?')[0];
 if(pathname==='/'){const link=privateEnabled&&Date.now()<privateExpires?'<li><a href="/download/hdfc-holding.json" download>Download your HDFC holding JSON (available for 10 minutes)</a></li>':'';res.writeHead(200,{'Content-Type':'text/html; charset=utf-8'});res.end(req.method==='HEAD'?undefined:page.replace('__PRIVATE_LINK__',link));return;}
 if(pathname==='/download/hdfc-holding.json'){
  if(!privateEnabled||Date.now()>=privateExpires){res.writeHead(404);res.end();return;}
  try{const bytes=fs.readFileSync(privatePath);res.writeHead(200,{'Content-Type':'application/json; charset=utf-8','Content-Length':bytes.length,'Content-Disposition':'attachment; filename="hdfc-holding.json"'});res.end(req.method==='HEAD'?undefined:bytes);}
  catch{res.writeHead(503);res.end();}return;
 }
 if(!Object.prototype.hasOwnProperty.call(files,pathname)){res.writeHead(404,{'Content-Type':'text/plain; charset=utf-8'});res.end(req.method==='HEAD'?undefined:'Not found');return;}
 const file=files[pathname];
 try{const bytes=fs.readFileSync(path.join(dir,file.name));res.writeHead(200,{'Content-Type':file.type,'Content-Length':bytes.length,'Content-Disposition':`attachment; filename="${file.downloadAs||file.name}"`});res.end(req.method==='HEAD'?undefined:bytes);}
 catch{res.writeHead(503,{'Content-Type':'text/plain; charset=utf-8'});res.end(req.method==='HEAD'?undefined:'File unavailable');}
});
const port=Number(process.env.PORT||4177);
if(!Number.isInteger(port)||port<1||port>65535)throw new Error('Invalid port');
server.listen(port,'0.0.0.0',()=>console.log(`Download page listening on port ${port}`));
