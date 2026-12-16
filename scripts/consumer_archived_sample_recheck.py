"""Read the actual evidence-branch PDFs and independently replay sampled P&L rows.
Requires PyMuPDF (python -m pip install pymupdf) and fetched evidence commit.
This is a source-row check, not a record-admission or audit certificate.
"""
import hashlib,json,re,subprocess
from decimal import Decimal,localcontext
from pathlib import Path
import pymupdf
ROOT=Path(__file__).resolve().parent.parent
H=ROOT/'handoff/consumer-e06-2026-12-13'
COMMIT='b7359b0b09c171a611e42b9604bf33d41b7528a3'
POOL_SHA='c1f654fd587a15a4bc2d1c985be4d6f735434a76f14e023673a505a90ae91536'
def read_git(ref):
 return subprocess.run(['git','show',f'{COMMIT}:evidence/consumer-e06-source-archive/{ref}'],cwd=ROOT,check=True,stdout=subprocess.PIPE).stdout
def main():
 invbytes=(H/'consumer-source-inventory.json').read_bytes()
 if hashlib.sha256(invbytes).hexdigest()!='e02f38c410021f73c9390a43ee60e75dc24b4ed01ee3412ee0d75dc22f8870d7':raise ValueError('Inventory pin mismatch')
 inventory=json.loads(invbytes);poolbytes=(H/'reviews/consumer_asian_capital_pool.review.json').read_bytes()
 if hashlib.sha256(poolbytes).hexdigest()!=POOL_SHA or inventory['poolSha256']!=POOL_SHA:raise ValueError('Pool pin mismatch')
 pool=json.loads(poolbytes);pdfs=[r for r in inventory['records'] if r['ref'].endswith('.pdf')]
 if len(pdfs)!=30:raise ValueError('Unexpected PDF count')
 hashes=[];texts={}; needed={
  ('AVENUE_SUPERMARTS','FY2024-25','ANNUAL_REPORT'):196,
  ('DABUR','FY2022-23','ANNUAL_REPORT'):355,('DABUR','FY2023-24','ANNUAL_REPORT'):411,
  ('DABUR','FY2024-25','ANNUAL_REPORT'):346,('DABUR','FY2025-26','ANNUAL_REPORT'):412,
  ('HINDUSTAN_UNILEVER','FY2025-26','ANNUAL_REPORT'):184,
  ('HINDUSTAN_UNILEVER','FY2025-26','INVESTOR_PRESENTATION'):6}
 for r in pdfs:
  ref=r['ref'];data=read_git(ref);digest=hashlib.sha256(data).hexdigest()
  if digest!=r['expectedSha256']:raise ValueError('Source hash mismatch: '+ref)
  hashes.append({'ref':ref,'sha256':digest});parts=ref.split('/');key=tuple(parts[1:4])
  if key in needed:
   if key in texts:raise ValueError('Duplicate source')
   doc=pymupdf.open(stream=data,filetype='pdf');page=needed[key];text=doc[page-1].get_text();doc.close()
   texts[key]=' '.join(text.split())
 if set(texts)!=set(needed):raise ValueError('Missing source')
 def row(text,label,note=None):
  pattern=re.escape(label)+r'\s+'+(re.escape(note)+r'\s+' if note else '')+r'([\d,]+(?:\.\d+)?)\s+([\d,]+(?:\.\d+)?)'
  m=re.search(pattern,text,re.I)
  if not m:raise ValueError('Row not found: '+label)
  return tuple(Decimal(v.replace(',','')) for v in m.groups())
 def get(text,dabur=False):
  if 'consolidated statement of profit and loss' not in text.lower():raise ValueError('Not consolidated P&L')
  rev=row(text,'Revenue from operations','34' if dabur else '27' if '64,468' in text else '26')
  fin=row(text,'Finance costs','39' if dabur else '33' if '64,468' in text else '30')
  dep=row(text,'Depreciation and amortisation expense','40' if dabur else '34' if '64,468' in text else None) if 'amortisation expense' in text else row(text,'Depreciation and amortization expense','40')
  pbt=row(text,'Profit before tax from continuing operations' if '64,468' in text else 'Profit before tax')
  return {'revenue':rev,'finance':fin,'depreciation':dep,'pbt':pbt}
 # Avenue uses plural expenses and a note 31.
 at=texts[('AVENUE_SUPERMARTS','FY2024-25','ANNUAL_REPORT')]
 ave={'revenue':row(at,'Revenue from operations','26'),'finance':row(at,'Finance costs','30'),'depreciation':row(at,'Depreciation and amortisation expenses','31'),'pbt':row(at,'Profit before tax')}
 history=[get(texts[('DABUR',fy,'ANNUAL_REPORT')],True) for fy in ('FY2022-23','FY2023-24','FY2024-25','FY2025-26')]
 for old,new in zip(history,history[1:]):
  if any(old[k][0]!=new[k][1] for k in old):raise ValueError('Dabur comparative mismatch')
 hultext=texts[('HINDUSTAN_UNILEVER','FY2025-26','ANNUAL_REPORT')];hul=get(hultext)
 presentation=texts[('HINDUSTAN_UNILEVER','FY2025-26','INVESTOR_PRESENTATION')]
 if not re.search(r'5\s*%\s+Underlying Sales Growth',presentation,re.I) or not re.search(r'4\s*%\s+Underlying Volume Growth',presentation,re.I):raise ValueError('HUL rate pair missing')
 if not re.search(r'excluding any change resulting from acquisitions and disp',presentation,re.I) or not re.search(r'Volume growth including the impact of mix',presentation,re.I):raise ValueError('HUL basis missing')
 def margin(r):return (r['pbt'][0]+r['finance'][0]+r['depreciation'][0])/r['revenue'][0]
 def resilience(rows):
  m=list(map(margin,rows));mean=sum(m)/len(m);return max(Decimal(0),min(Decimal(1),1-(sum((x-mean)**2 for x in m)/len(m)).sqrt()/mean))
 def growth(r):return 100*(r['revenue'][0]-r['revenue'][1])/r['revenue'][1]
 with localcontext() as c:
  c.prec=28
  vals={'sector.consumer:AVENUE_SUPERMARTS:2025-03-31':{'ebitdaMargin':100*margin(ave)},
   'sector.consumer:DABUR:2025-03-31':{'ebitdaMargin':100*margin(history[2]),'revenueGrowth':growth(history[2]),'marginResilience':resilience(history[:3])},
   'sector.consumer:DABUR:2026-03-31':{'ebitdaMargin':100*margin(history[3]),'revenueGrowth':growth(history[3]),'marginResilience':resilience(history)},
   'sector.consumer:HINDUSTAN_UNILEVER:2026-03-31':{'ebitdaMargin':100*margin(hul),'priceContribution':Decimal(20)}}
  results=[]
  for rid,fields in vals.items():
   candidate=next(o for o in pool['observations'] if o['recordId']==rid)
   for field,value in fields.items():
    delta=abs(value-Decimal(str(candidate['metrics'][field])))
    if delta>Decimal('1e-10'):raise ValueError('Mismatch: '+rid+' '+field)
    results.append({'recordId':rid,'field':field,'sourceRecomputed':str(value),'candidate':candidate['metrics'][field],
     'status':'MATCH_CONDITIONAL_DISCLOSED_ROUNDING_AND_SCOPE' if field=='priceContribution' else 'PDF_ROW_ARITHMETIC_MATCH'})
 print(json.dumps({'schema':'consumer-archived-sample-recheck/1','status':'PARTIAL_SOURCE_ROW_RECHECK_NOT_ADMISSION',
  'evidenceCommit':COMMIT,'poolSha256':POOL_SHA,'verifiedPdfCount':len(hashes),'pdfHashes':hashes,'sampleMetrics':results,
  'independentRecordAuditsCompleted':0,'gateCounted':False,'frozen':False,
  'limitations':['PDF hash and row matches do not independently establish completeness, timing, classification or zero estimates.',
   'HUL contribution is conditional on underlying scope and disclosed whole-percent precision.',
   'Dabur lookback completeness remains unresolved; sample was selected after earlier partial reviews.',
   'Sample rechecks do not constitute a frozen dataset or full independent record audits.']},indent=2))
if __name__=='__main__':main()
