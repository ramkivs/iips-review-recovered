"""Check the previously extracted HUL FY23 continuing/total perimeter in the resilience history."""
import json,re
from decimal import Decimal,localcontext
from consumer_record_audit_filing_check import ROOT,H,REVIEW,REVIEW_PIN,POOL_PIN,get,row

def main():
 review=get(ROOT,REVIEW,REVIEW_PIN);pool=get(ROOT,H/'reviews/consumer_asian_capital_pool.review.json',POOL_PIN)
 refs=[('FY2022-23','docs/HINDUSTAN_UNILEVER/FY2022-23/ANNUAL_REPORT/dbf3868a-97f3-43ed-b5ce-47e83261fdc4.pdf',141),('FY2023-24','docs/HINDUSTAN_UNILEVER/FY2023-24/ANNUAL_REPORT/02d8d87d-90ce-4191-8b3f-4167267aee8a.pdf',179),('FY2024-25','docs/HINDUSTAN_UNILEVER/FY2024-25/ANNUAL_REPORT/hul-integrated-annual-report-2024-25.pdf',370)]
 docs={d['ref']:d for d in review['documents']};hist=[]
 for fy,ref,page in refs:
  d=docs[ref];text=next(p['text'] for p in d['extractedPages'] if p['pdfPage']==page)
  if not all(term in text.lower() for term in ('consolidated','profit and loss','crore')):raise ValueError('P&L scope or unit unclear '+fy)
  revenue=row(text,r'revenue from operations',True);finance=row(text,r'finance costs',True);da=row(text,r'depreciation and amorti[sz]ation expenses?',True)
  pbt=row(text,r'profit before tax(?: from continuing operations)?',False)
  hist.append({'fy':fy,'ref':ref,'pdfPage':page,'sha256':d['sha256'],
   'values':{k:r['current'] for k,r in [('revenue',revenue),('finance',finance),('da',da),('pbt',pbt)]},
   'prior':{k:r['prior'] for k,r in [('revenue',revenue),('finance',finance),('da',da),('pbt',pbt)]},
   'lines':{k:r['sourceLine'] for k,r in [('revenue',revenue),('finance',finance),('da',da),('pbt',pbt)]}})
  if fy=='FY2022-23':
   lines=[l.strip() for l in text.splitlines() if re.search(r'profit/\(loss\) from discontinued operations before tax',l,re.I)]
   if len(lines)!=1 or not re.search(r'\(1\)\s+3\b',lines[0]):raise ValueError('FY23 discontinued operations disclosure unclear')
   discontinued=lines[0]
 # FY23 reported PBT is continuing, while the next year comparative is total (one crore lower).
 if hist[0]['values']['pbt']!=Decimal(13345) or hist[1]['prior']['pbt']!=Decimal(13344):raise ValueError('FY23 PBT values changed')
 for i in (1,2):
  for k in ('revenue','finance','da'):
   if hist[i]['prior'][k]!=hist[i-1]['values'][k]:raise ValueError('Other comparative differs '+k)
 if hist[2]['prior']['pbt']!=hist[1]['values']['pbt']:raise ValueError('FY24 PBT comparative differs')
 def res(pbt):
  with localcontext() as ctx:
   ctx.prec=28
   margins=[(pbt+h['values']['finance']+h['values']['da'])/h['values']['revenue'] if i==0 else (h['values']['pbt']+h['values']['finance']+h['values']['da'])/h['values']['revenue'] for i,h in enumerate(hist)]
   mean=sum(margins)/len(margins);sd=(sum((m-mean)**2 for m in margins)/len(margins)).sqrt()
   return Decimal(1)-sd/mean
 original=res(hist[0]['values']['pbt']);total_pbt=hist[1]['prior']['pbt'];alternative=res(total_pbt)
 record=next(r for r in pool['observations'] if r['recordId']=='sector.consumer:HINDUSTAN_UNILEVER:2025-03-31')
 if abs(original-Decimal(str(record['metrics']['marginResilience'])))>Decimal('0.0000000001'):raise ValueError('Candidate does not match reconstructed original')
 print(json.dumps({'schema':'consumer-hul-resilience-scope-check/1','status':'SCOPE_REVIEW_REQUIRED',
  'recordId':record['recordId'],'pdf2023':refs[0][1],'pdfPage2023':141,
  'fy23ContinuingPbt':str(hist[0]['values']['pbt']),'fy23DiscontinuedBeforeTaxLine':discontinued,
  'fy23TotalPbtAsNextYearComparative':str(total_pbt),'candidateUsesFy23ContinuingPbt':True,
  'fy23ContinuingRevenue':str(hist[0]['values']['revenue']),
  'otherYearsPbtBasis':'FY24 and FY25 filed profit-before-tax rows; scope comparability requires review',
  'candidateResilience':str(original),'substitutePbtSensitivity':str(alternative),
  'alternativeCaveat':'Only PBT is substituted; not proof that discontinued finance costs, depreciation or revenue are aligned or nil.',
  'needsReview':['Continuing versus total-operations EBITDA perimeter, including discontinued components.',
   'Three-period source timing/basis and auditor comparison, classification, and all remaining record inputs.'],
  'gateCounted':False,'independentRecordAuditPassed':False,
  'sourceRows':[{'fy':h['fy'],'ref':h['ref'],'pdfPage':h['pdfPage'],'sha256':h['sha256'],'lines':h['lines']} for h in hist]},indent=2))
if __name__=='__main__':main()
