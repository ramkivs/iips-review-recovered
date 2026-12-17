"""Read-only targeted Marico growth/volume evidence; no prices inferred, no filing prose."""
import hashlib,json,os,re
from pathlib import Path
LEADS_PIN='b65416e3ad63f2abc48e4768ed268155f2afdfd2122e94ea33f34706a4d44294'
PAT={
 'volume':'volumegrowth|growthinvolume|volumesgrew|volumegrew|volumegrowthof',
 'salesGrowth':'revenuegrowth|salesgrowth|turnovergrowth|valuegrowth|growthinrevenue|growthinsales|underlyingsalesgrowth',
 'volumeWord':'volumes?|uvg', 'salesWord':'sales|revenue|turnover|value|usg',
 'pricing':'pric(?:e|ing)|realisation|realization|mix',
 'domestic':'domestic|indiabusiness|india', 'international':'international|overseas|global',
 'consolidated':'consolidated', 'standalone':'standalone', 'group':'group',
 'annual':'fullyear|yearended|financialyear|yearonyear|fy202425|fy202526|fy25|fy26|12months|twelvemonths',
 'quarter':'quarter|q4|q3|q2|q1|3months|threemonths', 'constantCurrency':'constantcurrency|ccgrowth',
 '2025':'2025|fy25|fy202425','2026':'2026|fy26|fy202526', 'brand':'saffola|parachute|livon|setwet',
 'adjusted':'likeforlike|underlying|adjusted|comparable','acquisition':'acquisition|acquired|merger',
 'crore':'crore','million':'million','reported':'reported','total':'total',
 'growth':'growth|grew|increase|declin',
}
NUMBER=re.compile(r'[-–—]|\(?[-+]?\d[\d,]*(?:\.\d+)?%?\)?')
# Pages located in the existing 36-document gap scan; results are leads, not accepted inputs.
PAGES={('FY2024-25','INVESTOR_PRESENTATION'):[1,2],('FY2024-25','RESULTS_RELEASE'):[1,2],
       ('FY2025-26','INVESTOR_PRESENTATION'):[1,2],('FY2025-26','RESULTS_RELEASE'):[32,33,36,37],
       ('FY2024-25','ANNUAL_REPORT'):[101,104,136],('FY2025-26','ANNUAL_REPORT'):[117,119]}

def tags(t):
 c=re.sub('[^a-z0-9]','',t.lower())
 return [k for k,v in PAT.items() if re.search(v,c)]

def extract(pdf,pages):
 out=[]
 for n in pages:
  page=pdf[n-1];split=page.rect.width>page.rect.height
  for side in (['left','right'] if split else ['full']):
   lines=[]
   for w in sorted(page.get_text('words'),key=lambda x:x[3]):
    if split and (w[0]<page.rect.width/2)!=(side=='left'):continue
    if not lines or w[3]-lines[-1][0][3]>2.6:lines.append([])
    lines[-1].append(w)
   lines=[sorted(r,key=lambda x:x[0]) for r in lines]
   texts=[' '.join(w[4] for w in r) for r in lines];keep=set()
   for i,t in enumerate(texts):
    a=set(tags(t));b=set(tags((texts[i-1]+' ' if i else '')+t))
    if (a|b)&{'volume','salesGrowth','pricing'}:
     keep.update(range(max(0,i-5),min(len(lines),i+7)))
   if not keep:continue
   rows=[]
   for i in sorted(keep):
    cells=[]
    for w in lines[i]:
     token=w[4].strip('₹ `').replace('−','-')
     if NUMBER.fullmatch(token):cells.append([round(w[0],1),round(w[2],1),token])
    rows.append(dict(row=i+1,y=round(lines[i][0][3],1),tags=tags(texts[i]),
                     adjacentTags=tags((texts[i-1]+' ' if i else '')+texts[i]),cells=cells))
   out.append(dict(pdfPage=n,panel=side,panelTags=tags(' '.join(texts)),rows=rows))
 return out

def main():
 import pymupdf
 folder=Path.home()/'Downloads';source=folder/'consumer_metric_leads.review.json';raw=source.read_bytes()
 if hashlib.sha256(raw).hexdigest()!=LEADS_PIN:raise ValueError('Expected original metric-leads report')
 docs=json.loads(raw)['documents'];root=Path(os.environ['IIPS_EVIDENCE_ARCHIVE_DIR']).resolve(strict=True)
 out=folder/'consumer_marico_price_leads.review.json'
 if out.exists() or out.resolve().is_relative_to(root.parent):raise ValueError('Existing or unsafe output')
 results=[]
 for (fy,kind),pages in PAGES.items():
  matches=[d for d in docs if f'/MARICO/{fy}/{kind}/' in '/'+d['ref']]
  if len(matches)!=1:raise ValueError('Wrong source count '+fy+' '+kind)
  doc=matches[0];prefix,rel=doc['ref'].split('/',1)
  if prefix=='docs':base=root
  elif prefix=='corrections':base=root.parent/'corrections'
  else:raise ValueError('Unexpected source area')
  base=base.resolve(strict=True);path=(base/rel).resolve(strict=True)
  if not path.is_relative_to(base):raise ValueError('Unsafe source path')
  data=path.read_bytes()
  if hashlib.sha256(data).hexdigest()!=doc['sha256']:raise ValueError('PDF hash mismatch')
  with pymupdf.open(stream=data,filetype='pdf') as pdf:
   panels=extract(pdf,pages)
  results.append(dict(ref=doc['ref'],sha256=doc['sha256'],pages=pages,panels=panels))
  print(fy,kind,len(panels),'panels',flush=True)
 report=dict(schema='consumer-marico-price-leads/1',leadsPin=LEADS_PIN,status='LEADS_ONLY',gateCounted=False,documents=results)
 with out.open('x',encoding='utf8') as f:json.dump(report,f,indent=2,ensure_ascii=False)
 print(out)
if __name__=='__main__':main()
