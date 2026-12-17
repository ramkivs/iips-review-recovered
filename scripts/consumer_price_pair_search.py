"""Read-only search of the existing 36 pinned filings for annual growth/volume leads.
No filing prose, inferred values, seal writes, or scope approvals are produced.
"""
import hashlib,json,os,re
from pathlib import Path
PIN='b65416e3ad63f2abc48e4768ed268155f2afdfd2122e94ea33f34706a4d44294'
TAGS={
 'volume':r'volume|\buvg\b','sales':r'sales|revenue|turnover|value|\busg\b',
 'growth':r'growth|grew|increase|increased|decline|decreased',
 'domestic':r'domestic|india business|india market','international':r'international|overseas|exports?',
 'consolidated':r'consolidated','standalone':r'standalone','group':r'\bgroup\b',
 'annual':r'full\s*year|financial year|year ended|year under review|12 months|twelve months|\bfy\s*20(?:24|25|26)\b|\bfy\s*(?:24|25|26)\b|2024\s*[-–/]\s*25|2025\s*[-–/]\s*26',
 'quarter':r'quarter|\bq[1-4]\b|three months|3 months','yoy':r'year on year|year over year|\byoy\b',
 'priceMix':r'pric(?:e|ing)|price.mix|mix|realisation|realization',
 'adjusted':r'underlying|like.for.like|\blfl\b|adjusted|comparable|constant currency',
 'acquisition':r'acquisition|acquired|merger','discontinued':r'discontinued|ice cream|demerger',
 'category':r'category|portfolio|segment|brand|product|division',
 '2025':r'\b2025\b|\bfy\s*25\b','2026':r'\b2026\b|\bfy\s*26\b',
}
PERCENT=re.compile(r'(?<![\w.])\(?[-+−]?\d+(?:\.\d+)?\s*%\)?')

def tags(s):return [k for k,v in TAGS.items() if re.search(v,s,re.I)]

def scan(pdf):
 hits=[]
 for page in pdf:
  blocks=page.get_text('blocks');text=[' '.join(b[4].split()) for b in blocks]
  for i,s in enumerate(text):
   if not s:continue
   # Two adjacent source blocks may form one sentence; retain separate panel boundaries.
   candidates=[(s,'single')]
   if i+1<len(blocks):
    a,b=blocks[i],blocks[i+1]
    same_side=(a[0]<page.rect.width/2)==(b[0]<page.rect.width/2)
    if same_side and 0<=b[1]-a[3]<=35:candidates.append((s+' '+text[i+1],'adjacent'))
   for t,join in candidates:
    found=tags(t);rates=[re.sub(r'\s+','',m.group()) for m in PERCENT.finditer(t)]
    if not ({'volume','sales','growth'}<=set(found) and len(rates)>=2):continue
    # Surrounding page/year/scope are signals only; no false attribution to individual percentages.
    pageflags=tags(' '.join(text));b=blocks[i]
    hits.append(dict(pdfPage=page.number+1,panel=('left' if b[0]<page.rect.width/2 else 'right') if page.rect.width>page.rect.height else 'full',
      bbox=[round(v,1) for v in b[:4]],join=join,tags=found,pageTags=pageflags,percentages=rates[:30]))
 return hits

def main():
 import pymupdf
 folder=Path.home()/'Downloads';raw=(folder/'consumer_metric_leads.review.json').read_bytes()
 if hashlib.sha256(raw).hexdigest()!=PIN:raise ValueError('Original 36-document metric leads required')
 docs=json.loads(raw)['documents']
 if len(docs)!=36 or len({d['ref'] for d in docs})!=36:raise ValueError('Unexpected source list')
 root=Path(os.environ['IIPS_EVIDENCE_ARCHIVE_DIR']).resolve(strict=True)
 out=folder/'consumer_price_pair_search.review.json'
 if out.exists() or out.resolve().is_relative_to(root.parent):raise ValueError('Existing or unsafe output')
 results=[]
 for d in docs:
  area,relative=d['ref'].split('/',1)
  if area=='docs':base=root
  elif area=='corrections':base=(root.parent/'corrections').resolve(strict=True)
  else:raise ValueError('Unexpected source area')
  path=(base/relative).resolve(strict=True)
  if not path.is_relative_to(base):raise ValueError('Unsafe source path')
  data=path.read_bytes()
  if hashlib.sha256(data).hexdigest()!=d['sha256']:raise ValueError('Changed source: '+d['ref'])
  with pymupdf.open(stream=data,filetype='pdf') as pdf:hits=scan(pdf)
  results.append(dict(ref=d['ref'],sha256=d['sha256'],hits=hits))
  print(d['ref'].split('/')[1:4],len(hits),'leads',flush=True)
 report=dict(schema='consumer-price-pair-search/1',leadsPin=PIN,status='LEADS_ONLY',gateCounted=False,documents=results)
 with out.open('x',encoding='utf8') as f:json.dump(report,f,indent=2,ensure_ascii=False)
 print('36 source hashes verified. Output:',out)
if __name__=='__main__':main()
