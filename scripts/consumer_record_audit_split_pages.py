"""Independent labelled source-row arithmetic on the Marico and Asian Paints sample P&Ls.
Extracted page text and reported source hashes are user-supplied; this is partial, not a full audit.
"""
import json,re
from decimal import Decimal,localcontext
from consumer_record_audit_filing_check import ROOT,H,REVIEW,REVIEW_PIN,POOL_PIN,get,row

SOURCES={
 'MARICO':[
 ('FY2022-23','docs/MARICO/FY2022-23/ANNUAL_REPORT/Marico_Annual_Report_2024_Final.pdf',149),
 ('FY2023-24','corrections/MARICO/FY2023-24/ANNUAL_REPORT/Marico_Annual_Report_FY24.pdf',174),
 ('FY2024-25','corrections/MARICO/FY2024-25/ANNUAL_REPORT/AR_27099_MARICO_2024_2025_U_24072025194510.pdf',171),
 ('FY2025-26','corrections/MARICO/FY2025-26/ANNUAL_REPORT/Marico_Annual_Report_FY26.pdf',190)],
 'ASIAN_PAINTS':[
 ('FY2022-23','docs/ASIAN_PAINTS/FY2022-23/ANNUAL_REPORT/Asian-Paints-rev-ar-22-23.pdf',191),
 ('FY2023-24','docs/ASIAN_PAINTS/FY2023-24/ANNUAL_REPORT/AR_24066_ASIANPAINT_2023_2024_3105202418521.pdf',210),
 ('FY2024-25','docs/ASIAN_PAINTS/FY2024-25/ANNUAL_REPORT/Asian_Paints_IR_2024-25.pdf',223),
 ('FY2025-26','docs/ASIAN_PAINTS/FY2025-26/ANNUAL_REPORT/Asian-Paints-rev-ar-25-26.pdf',233)]}

def read_year(d,page,issuer,fy):
 p=next(p for p in d['extractedPages'] if p['pdfPage']==page);text=p['text']
 head=text[:5000].lower()
 if 'consolidated' not in head or 'statement of profit' not in head or 'crore' not in head:raise ValueError('scope/unit unresolved '+d['ref'])
 expected_end=fy[-2:]
 # Verify reported year for period label, independently of the directory name.
 if not re.search(r'(?<!\d)20'+expected_end+r'(?!\d)',head):raise ValueError('Missing period year '+d['ref'])
 finance=row(text,r'finance costs',True);da=row(text,r'depreciation and amorti[sz]ation expenses?',True)
 pbt=row(text,r'profit before tax',False)
 lines={k:v['sourceLine'] for k,v in [('finance',finance),('da',da),('pbt',pbt)]}
 if issuer=='MARICO':
  rv=row(text,r'revenue from operations',True);rev=rv['current'];prior=rv['prior'];lines['revenue']=rv['sourceLine']
 else:
  labels={'products':r'revenue from sale of products','services':r'revenue from sale of services','otherOperating':r'other operating revenue'}
  parts={k:row(text,label,True) for k,label in labels.items()}
  other=row(text,r'other income',True);total=row(text,r'total income\s*\(I\)',False)
  rev=sum(v['current'] for v in parts.values());prior=sum(v['prior'] for v in parts.values())
  if rev!=total['current']-other['current'] or prior!=total['prior']-other['prior']:raise ValueError('Revenue bridge mismatch '+d['ref'])
  lines.update({k:v['sourceLine'] for k,v in parts.items()});lines['otherIncome']=other['sourceLine'];lines['totalIncome']=total['sourceLine']
 return {'fiscalYear':fy,'ref':d['ref'],'sha256':d['sha256'],'pdfPage':page,
  'values':{'revenue':rev,'finance':finance['current'],'da':da['current'],'pbt':pbt['current']},
  'comparative':{'revenue':prior,'finance':finance['prior'],'da':da['prior'],'pbt':pbt['prior']},'sourceLines':lines}

def main():
 review=get(ROOT,REVIEW,REVIEW_PIN);pool=get(ROOT,H/'reviews/consumer_asian_capital_pool.review.json',POOL_PIN)
 if review['failures']:raise ValueError('Incomplete extract')
 docs={d['ref']:d for d in review['documents']};results=[]
 for issuer,sources in SOURCES.items():
  history=[]
  for fy,ref,page in sources:
   d=docs[ref]
   if page not in d['pages']:raise ValueError('Page not listed '+ref)
   y=read_year(d,page,issuer,fy)
   if history and y['comparative']!=history[-1]['values']:raise ValueError('Comparative mismatch '+ref)
   history.append(y)
  for count in (3,4):
   h=history[:count];o=next(o for o in pool['observations'] if o['issuer']==issuer and o['fiscalYear']==h[-1]['fiscalYear'])
   with localcontext() as ctx:
    ctx.prec=28;v=h[-1]['values'];old=h[-2]['values'];margins=[(r['values']['pbt']+r['values']['finance']+r['values']['da'])/r['values']['revenue'] for r in h]
    mean=sum(margins)/Decimal(len(margins));variance=sum((m-mean)**2 for m in margins)/Decimal(len(margins));res=max(Decimal(0),min(Decimal(1),Decimal(1)-variance.sqrt()/mean))
    measured={'ebitdaMargin':100*margins[-1], 'revenueGrowth':100*(v['revenue']-old['revenue'])/old['revenue'],'marginResilience':res}
    checks=[]
    for metric,value in measured.items():
     expected=Decimal(str(o['metrics'][metric]));delta=abs(value-expected)
     checks.append({'field':metric,'calculated':str(value),'candidate':str(expected),'absoluteDelta':str(delta),'match':delta<Decimal('0.0000000001')})
    results.append({'recordId':o['recordId'],'checks':checks,'history':[{'fiscalYear':r['fiscalYear'],'ref':r['ref'],'sha256':r['sha256'],'pdfPage':r['pdfPage'],
     'values':{k:str(v) for k,v in r['values'].items()},'sourceLines':r['sourceLines']} for r in h]})
 print(json.dumps({'schema':'consumer-split-source-check/1','status':'PARTIAL_LABELLED_ROW_CHECK',
  'recordsWithPartialChecks':len(results),'metricChecks':sum(len(r['checks']) for r in results),
  'matches':sum(c['match'] for r in results for c in r['checks']),'results':results,'fullyAuditedRecords':0,'gateCounted':False,
  'limitations':['PDF text from operator upload; PDF bytes not independently read in Arena.',
   'Rows are re-extracted by labels; layout and interpretation remain reviewable via included source lines.',
   'Capital inputs, source timeliness, classification, NA, zero-estimate checks and complete record outputs are not independently audited.']},indent=2))
if __name__=='__main__':main()
