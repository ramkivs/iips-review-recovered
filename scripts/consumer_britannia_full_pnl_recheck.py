"""Re-derive Britannia P&L metric candidates from two pinned operator layout extracts.
Row arithmetic only; not original PDF rehash, input admission or an independent record audit.
"""
import json
from decimal import Decimal,localcontext
import consumer_remaining_pool_source_recheck as earlier
from consumer_record_audit_filing_check import ROOT,H,POOL_PIN,get

SOURCE=H/'reviews/consumer_remaining.review.json'
SOURCE_PIN='d806df8abca4c5b20d540303a580c81f1f38b8c307bde83de54a90c139f946d9'
SPECS=[('FY2022-23',114,'f8a1ed521b658b24eecdcc897ceef7127508b525a73c5875eb673c38c40f2ddc',1080.3,1142.6,2023),
 ('FY2023-24',117,'2d57301f8f927f01f1ba29b3b91107c9ca21a5e4c518447e660dab2f993b56c8',1079.1,1141.5,2024),
 ('FY2024-25',132,'7beb4f068f51ee4e4efca4b6146355faa8ad66eef49973a920f2649e387a5f80',1079.1,1141.5,2025),
 ('FY2025-26',132,'5af1b6c1b6519339fc64720a7d7747d2e773263265ba67118270d1d4ada4a461',1067.2,1140.9,2026)]

def table(source,fy,page,sha,year):
 docs=[d for d in source['documents'] if d['externalRef'].startswith('external:BRITANNIA/'+fy+'/ANNUAL_REPORT/')]
 if len(docs)!=1 or docs[0]['sha256']!=sha:raise ValueError('Missing or changed source '+fy)
 tables=[t for t in docs[0]['tables'] if t['pdfPage']==page and t['panel']=='right']
 if len(tables)!=1:raise ValueError('Missing or ambiguous statement '+fy)
 t=tables[0];head=[r for r in t['rows'] if r['row']==4]
 if len(head)!=1 or head[0]['years']!=[str(year),str(year-1)]:raise ValueError('Year-column mismatch '+fy)
 return t

def row(t,index,label=None):
 hits=[r for r in t['rows'] if r['row']==index]
 if len(hits)!=1 or (label is not None and label not in hits[0]['labels']):raise ValueError('Missing or wrong row '+str(index))
 return hits[0]

def amount(r,coord):
 cells=[v for x,v in r['cells'] if abs(Decimal(str(x))-Decimal(str(coord)))<=Decimal('2')]
 if len(cells)!=1:raise ValueError('Ambiguous column')
 try:return Decimal(cells[0].replace(',',''))
 except Exception as e:raise ValueError('Non-numeric source term') from e

def evaluate(source,layout,pool,seals):
 prior_check=earlier.evaluate_britannia(layout,pool,seals);history=[]
 for fy,page,sha,x,y,year in SPECS:
  t=table(source,fy,page,sha,year)
  # Printed total on row 8 is independently checked as goods + other operating revenue.
  row(t,5,'revenue'); g=row(t,6,'goods');other=row(t,7,'otherOperating');total=row(t,8)
  values={}
  for col,coord in [('current',x),('prior',y)]:
   a,b,c=amount(g,coord),amount(other,coord),amount(total,coord)
   if a+b!=c:raise ValueError('Revenue subtotal mismatch '+fy+' '+col)
   values[col]={'revenue':c,'goods':a,'otherOperating':b}
   for name,index,label in [('financeCosts',16,'finance'),('depreciationAndAmortisation',17,'depreciation'),('pbt',24,'pbt')]:
    values[col][name]=amount(row(t,index,label),coord)
  if history and any(values['prior'][k]!=history[-1]['current'][k] for k in ('revenue','financeCosts','depreciationAndAmortisation','pbt')):
   raise ValueError('Year-to-year comparative mismatch '+fy)
  source_terms=next(r for r in prior_check['history'] if r['fiscalYear']==fy)['checks']
  if any(values['current'][k]!=Decimal(source_terms[k]['current']) or values['prior'][k]!=Decimal(source_terms[k]['prior']) for k in source_terms):
   raise ValueError('Layout extract disagreement '+fy)
  history.append({'fiscalYear':fy,'sha256':sha,'pdfPage':page,**values})
 def margin(v):
  if v['revenue']<=0:raise ValueError('Invalid revenue')
  return (v['pbt']+v['financeCosts']+v['depreciationAndAmortisation'])/v['revenue']
 def resilience(seq):
  m=[margin(v) for v in seq];mean=sum(m)/Decimal(len(m))
  if mean<=0:raise ValueError('Invalid margin mean')
  return max(Decimal(0),min(Decimal(1),1-(sum((v-mean)**2 for v in m)/Decimal(len(m))).sqrt()/mean))
 with localcontext() as ctx:
  ctx.prec=28;checks=[]
  for target,year,count in [('FY2024-25',2025,3),('FY2025-26',2026,4)]:
   used=history[:count];cur=used[-1]['current'];prev=used[-2]['current'];r=next(o for o in pool['observations'] if o['recordId']==f'sector.consumer:BRITANNIA:{year}-03-31')
   computed={'ebitdaMargin':100*margin(cur),'revenueGrowth':100*(cur['revenue']-prev['revenue'])/prev['revenue'],
             'marginResilience':resilience([h['current'] for h in used])}
   metrics=[]
   for field,value in computed.items():
    delta=abs(value-Decimal(str(r['metrics'][field])))
    if delta>Decimal('1e-10'):raise ValueError('Candidate mismatch '+target+' '+field)
    metrics.append({'field':field,'candidate':r['metrics'][field],'rederived':str(value),'absoluteDelta':str(delta),'status':'PARTIAL_COORDINATE_ARITHMETIC_MATCH'})
   comparison=resilience([history[0]['prior']]+[h['current'] for h in used])
   checks.append({'recordId':r['recordId'],'metrics':metrics,'fy22ComparativeSensitivity':str(comparison),
     'sensitivityStatus':'HYPOTHETICAL_NOT_ADMITTED','sensitivityNote':'FY22 is from the FY23 comparative; independent annual-period eligibility and completeness are unverified.'})
 return {'schema':'consumer-britannia-full-pnl-recheck/1','status':'PARTIAL_NOT_RECORD_AUDIT','poolSha256':POOL_PIN,
  'remainingExtractSha256':SOURCE_PIN,'layoutExtractSha256':earlier.LAYOUT_PIN,'sourcePeriods':[
   {'fiscalYear':h['fiscalYear'],'sourceSha256':h['sha256'],'pdfPage':h['pdfPage'],
    'current':{k:str(v) for k,v in h['current'].items()},'prior':{k:str(v) for k,v in h['prior'].items()}} for h in history],
  'records':checks,'arithmeticComparisons':6,'independentRecordsAudited':0,'auditAgreementPercent':None,'sourcePdfBytesRead':False,
  'frozen':False,'gateCounted':False,'limitations':['Operator-extracted row labels and coordinates, not independently reread original PDF bytes.',
   'Source selection, interpretation, publication timing, eligible history, classification, all input dispositions and no-estimate status remain unverified.',
   'Debt/EBITDA and ROIC are not re-derived in this P&L check; no complete record audit is claimed.']}

def main():
 source=get(ROOT,SOURCE,SOURCE_PIN);layout=get(ROOT,earlier.LAYOUT,earlier.LAYOUT_PIN);pool=get(ROOT,H/'reviews/consumer_asian_capital_pool.review.json',POOL_PIN)
 seals={fy:get(ROOT,H/f'reconstructed-pilot/BRITANNIA_{fy}/consumer_v3_local_seal.json',pin) for fy,(pin,_) in earlier.SEALS.items()}
 print(json.dumps(evaluate(source,layout,pool,seals),indent=2))
if __name__=='__main__':main()
