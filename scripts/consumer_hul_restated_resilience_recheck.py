"""FY25 HUL resilience using FY24's disclosed reclassified FY23 comparative.
Arithmetic/source-extract review only: no candidate admission, dataset modification or gate write.
"""
import json,re,subprocess,sys
from decimal import Decimal,localcontext
from consumer_record_audit_filing_check import ROOT,H,REVIEW,REVIEW_PIN,POOL_PIN,get,row

REF24='docs/HINDUSTAN_UNILEVER/FY2023-24/ANNUAL_REPORT/02d8d87d-90ce-4191-8b3f-4167267aee8a.pdf'
REF25='docs/HINDUSTAN_UNILEVER/FY2024-25/ANNUAL_REPORT/hul-integrated-annual-report-2024-25.pdf'
FIELDS={'revenue':(r'revenue from operations',True),'pbt':(r'profit before tax',False),
 'finance':(r'finance costs',True),'da':(r'depreciation and amorti[sz]ation expenses?',True)}

def extract(review,ref,page,years):
 ds=[d for d in review['documents'] if d['ref']==ref]
 if len(ds)!=1:raise ValueError('Missing/duplicate source')
 ps=[p for p in ds[0]['extractedPages'] if p['pdfPage']==page]
 if len(ps)!=1:raise ValueError('Missing/duplicate page')
 text=ps[0]['text'];norm=re.sub(r'\s+',' ',text.lower())
 if not all(x in norm for x in ['consolidated statement of profit and loss','crore',*years]):raise ValueError('Scope, unit or period missing')
 return ds[0],text,{k:row(text,pattern,note) for k,(pattern,note) in FIELDS.items()},ps[0]

def evaluate(review,pool,previous):
 d24,text24,a,page24=extract(review,REF24,179,['31st march, 2024','31st march, 2023'])
 d25,text25,b,_=extract(review,REF25,370,['31st march, 2025','31st march, 2024'])
 # The extraction interleaves facing pages: isolate the right-hand note using coordinates.
 words=[w for w in page24['words'] if w[0]>page24['width']/2 and 275<=w[1]<=315]
 words.sort(key=lambda w:(round(w[1]),w[0]));norm=re.sub(r'\s+',' ',' '.join(w[4] for w in words).lower())
 if not re.search(r'no separate major line of business.*?discontinued operation',norm) or not re.search(r'reclassified the comparative information for discontinued operation on the same basis',norm):
  raise ValueError('Reclassification note missing or changed')
 if any(b[k]['prior']!=a[k]['current'] for k in FIELDS):raise ValueError('FY24 comparative mismatch')
 if a['pbt']['prior']!=Decimal('13344') or previous['fy23ContinuingPbt']!='13345' or previous['fy23TotalPbtAsNextYearComparative']!='13344':
  raise ValueError('FY23 reconciliation mismatch')
 r=next(o for o in pool['observations'] if o['recordId']=='sector.consumer:HINDUSTAN_UNILEVER:2025-03-31')
 with localcontext() as ctx:
  ctx.prec=28
  hist=[{k:a[k]['prior'] for k in FIELDS},{k:a[k]['current'] for k in FIELDS},{k:b[k]['current'] for k in FIELDS}]
  margins=[(h['pbt']+h['finance']+h['da'])/h['revenue'] for h in hist]
  if any(h['revenue']<=0 for h in hist):raise ValueError('Invalid revenue')
  mean=sum(margins)/len(margins)
  if mean<=0:raise ValueError('Invalid mean')
  value=max(Decimal(0),min(Decimal(1),Decimal(1)-(sum((m-mean)**2 for m in margins)/len(margins)).sqrt()/mean))
  if abs(value-Decimal(previous['substitutePbtSensitivity']))>Decimal('1e-20'):raise ValueError('Reclassified result mismatch')
  if abs(Decimal(previous['candidateResilience'])-Decimal(str(r['metrics']['marginResilience'])))>Decimal('1e-10'):raise ValueError('Candidate mismatch')
  vals=[{'periodEnd':str(2023+i)+'-03-31','sourceRef':REF24 if i<2 else REF25,'pdfPage':179 if i<2 else 370,
   'basis':'FY24_RECLASSIFIED_COMPARATIVE' if i==0 else 'CURRENT_AS_FILED',
   'terms':{k:str(v) for k,v in h.items()},'margin':str(margins[i])} for i,h in enumerate(hist)]
  return {'schema':'consumer-hul-restated-resilience-recheck/1','status':'CORRECTION_CANDIDATE_NOT_ADMITTED',
   'recordId':r['recordId'],'poolSha256':POOL_PIN,'extractSha256':REVIEW_PIN,
   'candidateResilience':str(r['metrics']['marginResilience']),'reclassifiedResilience':str(value),
   'difference':str(value-Decimal(str(r['metrics']['marginResilience']))),'periods':vals,
   'sourceNote':norm,'sourceNoteCoordinates':'FY24 p179, right-hand panel, word tops 275–315 PDF points',
   'interpretation':'Use the complete FY23 comparative as printed in the FY24 statement: revenue, PBT, finance and depreciation together. No discontinued component is filled with zero.',
   'independentRecordAuditComplete':False,'sourcePdfBytesRead':False,'gateCounted':False,'frozen':False,
   'limitations':['Derived from operator-extracted pages and reported source hashes, not PDF bytes independently reread here.',
    'Reclassification note supports a comparable reported presentation; applicability and any precision limitations still require source admission.',
    'Actual source dissemination/availability, complete eligible history, classification, remaining inputs, independence and no-estimate status are not established.',
    'Candidate is not replaced; changing a selected value would change the population/sample digest and require a fresh commitment.']}

def main():
 review=get(ROOT,REVIEW,REVIEW_PIN);pool=get(ROOT,H/'reviews/consumer_asian_capital_pool.review.json',POOL_PIN)
 old=json.loads(subprocess.run([sys.executable,'-B',str(ROOT/'scripts/consumer_hul_resilience_scope_check.py')],cwd=ROOT,capture_output=True,text=True,check=True).stdout)
 print(json.dumps(evaluate(review,pool,old),indent=2))
if __name__=='__main__':main()
