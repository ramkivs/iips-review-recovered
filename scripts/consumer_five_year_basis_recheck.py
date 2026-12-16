"""Examine all nine resilience histories against five-year preference using archived PDFs.
Does not assume FY21 was unfiled or choose a mixed-scope HUL series.
"""
import hashlib,json,re
from decimal import Decimal,localcontext
from consumer_corrected_sample_pdf_audit import H,COMMIT,load_pinned,source,row,normal
INV='e02f38c410021f73c9390a43ee60e75dc24b4ed01ee3412ee0d75dc22f8870d7'
POOL='3ac60d13951a048eb75090e32f3fcd7d56f25b5ec25cb236190d2a0be9c16471'
def get_source(inv,prefix,pages,side):
 out=[]
 for fy,pn in pages:
  t,ref=source(inv,prefix(fy),pn,side);out.append((fy,t,ref))
 return out
def parse_asian(t,fy):
 if 'consolidated statement of profit and loss' not in t.lower():raise ValueError('Asian scope missing')
 note='22A' if fy in ('FY2023-24','FY2024-25') else '23A';f='27' if note=='22A' else '28';d='28' if note=='22A' else '29'
 revenue=tuple(sum(parts) for parts in zip(row(t,r'Revenue from Sale of Products',note),row(t,r'Revenue from Sale of Services',note),row(t,r'Other Operating Revenue',note)))
 return {'revenue':revenue,'pbt':row(t,r'PROFIT BEFORE TAX'),'finance':row(t,r'Finance Costs',f),'depreciation':row(t,r'Depreciation and Amortisation Expense',d)}
def parse_britannia(t):
 if 'consolidated statement of profit and loss' not in t.lower():raise ValueError('Britannia scope missing')
 revenue=tuple(sum(parts) for parts in zip(row(t,r'Sale of goods',29),row(t,r'Other operating revenues',29)))
 return {'revenue':revenue,'pbt':row(t,r'Profit before tax \(VII-VIII\)'),'finance':row(t,r'Finance costs',34),'depreciation':row(t,r'Depreciation and amortisation expense\s+4,\s*5,\s*6')}
def parse_marico(t):return normal(t,19,25,23)
def parse_dabur(t):return normal(t,34,39,40)
def margin(values):return (values['pbt']+values['finance']+values['depreciation'])/values['revenue']
def resilience(rows):
 m=[margin(r) for r in rows];mean=sum(m)/len(m)
 if mean<=0:raise ValueError('Non-positive mean')
 return max(Decimal(0),min(Decimal(1),1-(sum((v-mean)**2 for v in m)/len(m)).sqrt()/mean))
def main():
 inv=load_pinned(H/'consumer-source-inventory.json',INV);pool=load_pinned(H/'hul-fy25-corrected-local/consumer_corrected_pool_candidate.json',POOL)
 specs={
  'ASIAN_PAINTS':(lambda fy:'docs/ASIAN_PAINTS/'+fy+'/ANNUAL_REPORT/',[('FY2022-23',191),('FY2023-24',210),('FY2024-25',223),('FY2025-26',233)],'left',parse_asian),
  'BRITANNIA':(lambda fy:'docs/BRITANNIA/'+fy+'/ANNUAL_REPORT/',[('FY2022-23',114),('FY2023-24',117),('FY2024-25',132),('FY2025-26',132)],'right',lambda t,fy:parse_britannia(t)),
  'DABUR':(lambda fy:'docs/DABUR/'+fy+'/ANNUAL_REPORT/',[('FY2022-23',355),('FY2023-24',411),('FY2024-25',346),('FY2025-26',412)],None,lambda t,fy:parse_dabur(t)),
  'MARICO':(lambda fy:('docs' if fy=='FY2022-23' else 'corrections')+'/MARICO/'+fy+'/ANNUAL_REPORT/',[('FY2022-23',149),('FY2023-24',174),('FY2024-25',171),('FY2025-26',190)],'right',lambda t,fy:parse_marico(t))}
 records=[];sourcechecks=[]
 with localcontext() as ctx:
  ctx.prec=28
  for issuer,(prefix,pages,side,parser) in specs.items():
   rows=[];citations=[];first=None
   for fy,t,ref in get_source(inv,prefix,pages,side):
    values=parser(t,fy);current={k:v[0] for k,v in values.items()};prior={k:v[1] for k,v in values.items()}
    if first is None:first=prior
    elif any(prior[k]!=rows[-1][k] for k in prior):raise ValueError('Changed comparative '+issuer+' '+fy)
    rows.append(current);citations.append(ref)
   sourcechecks.append({'issuer':issuer,'fy22Comparative':{k:str(v) for k,v in first.items()},'source':citations[0]})
   for end in (2025,2026):
    n=end-2022;baseline=resilience(rows[:n]);updated=resilience([first]+rows[:n])
    rec=next(r for r in pool['observations'] if r['issuer']==issuer and r['fiscalYear']==('FY2024-25' if end==2025 else 'FY2025-26'))
    if abs(baseline-Decimal(str(rec['metrics']['marginResilience'])))>Decimal('1e-10'):raise ValueError('Baseline mismatch '+rec['recordId'])
    records.append({'recordId':rec['recordId'],'baselineYears':list(range(2023,end+1)),
     'baseline':str(baseline),'fy22InclusiveYears':list(range(2022,end+1)),'fy22Inclusive':str(updated),
     'delta':str(updated-baseline),'fy22Source':citations[0],
     'periods':[{'periodEnd':str(year)+'-03-31','terms':{k:str(v) for k,v in terms.items()},'source':cit} for year,terms,cit in zip(range(2022,end+1),[first]+rows[:n],[citations[0]]+citations[:n])],
     'status':'FY22_INCLUSIVE_CANDIDATE_NOT_ADMITTED',
     'remaining':'FY21 source and eligibility needed for five years' if end==2025 else 'Five source periods available; as-of/series policy still required'})
  ht,href=source(inv,'docs/HINDUSTAN_UNILEVER/FY2022-23/ANNUAL_REPORT/',141,'left')
  if not re.search(r'Consolidated Statement of Profit and Loss.*31st March, 2023',ht,re.I):raise ValueError('HUL FY23 P&L scope')
  hul={'revenue':row(ht,r'Revenue from operations',27),'finance':row(ht,r'Finance costs',33),'depreciation':row(ht,r'Depreciation and amortisation expense',34),
   'pbtContinuing':row(ht,r'Profit before tax from Continuing Operations')}
  if not re.search(r'Profit/\(Loss\) from discontinued operations before tax 37A \(1\) 3',ht,re.I):raise ValueError('HUL discontinued perimeter changed')
  hulcheck={'recordId':'sector.consumer:HINDUSTAN_UNILEVER:2025-03-31','source':href,
   'fy22ComparativeContinuing':{k:str(v[1]) for k,v in hul.items()},'fy23AsFiledContinuingPbt':str(hul['pbtContinuing'][0]),
   'fy23ReclassifiedPbt':'13344','fy22DiscontinuedPbt':'3',
   'status':'COMPARABILITY_REVIEW_REQUIRED',
   'reason':'FY22 PBT 11874 is continuing; FY24 reclassified FY23 PBT is 13344. FY22 discontinued PBT is 3 but separate discontinued finance and depreciation components are not established. Do not insert zero or mix a restated full series with continuing-only components.'}
 print(json.dumps({'schema':'consumer-five-year-basis-recheck/1','status':'DIRECT_COMPARATIVES_CHECKED_NOT_FINAL_DATASET_BASIS',
  'evidenceCommit':COMMIT,'proposedObservationAsOf':'2026-12-04','asOfBasis':'Existing PA-WR4-063 acquisition window; P/E retains its separate 2025-05-30 price date.',
  'currentCandidateDigest':pool['candidateDigest'],'resilienceRecordCount':9,'directPdfComparatives':sourcechecks,'records':records,'hul':hulcheck,
  'fy21SourceStatus':'No FY21 annual report is listed in the 30-PDF archive. The inspected FY23 multi-year summaries did not establish the required consolidated FY21 P&L terms; this is not proof that a report was not filed or that every possible archived disclosure has been exhausted.',
  'boundary':'48-month observation eligibility is not automatically a limit on historical inputs to multi-period derivations; five periods preferred, three minimum.',
  'finalBasisEstablished':False,'sampleRecomputedForAlternative':False,'gateCounted':False,'frozen':False},indent=2))
if __name__=='__main__':main()
