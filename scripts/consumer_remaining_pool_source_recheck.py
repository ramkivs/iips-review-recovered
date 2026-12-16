"""Independent Decimal and coordinate rechecks of already-supplied layout extracts.
No PDF bytes, independent record audit, admitted evidence or gate state are produced.
"""
import json
from decimal import Decimal,localcontext
from consumer_record_audit_filing_check import ROOT,H,POOL_PIN,get

LAYOUT=H/'reviews/consumer_layout.review.json'
LAYOUT_PIN='970bd5c0445a045e3ff3e133f1a777f4dc1014f601a1a9bd3716743b0e4d250a'
SEALS={'FY2024-25':('b0e83b4b0dbf31d3308fe7511ae0593a731dbc0a7ddda17683540c34b065bb19',2025),
       'FY2025-26':('3c9dd92a816bb6078775d73f842486b4a3bd9f8e6fc9875bd88222939537d415',2026)}
LABELS={'revenue':'REVENUE_FROM_OPERATIONS','pbt':'PROFIT_BEFORE_TAX','financeCosts':'FINANCE_COSTS','depreciationAndAmortisation':'DEPRECIATION_AND_AMORTISATION'}

def doc(layout,issuer,fy,page,panel,source_hash):
 ds=[d for d in layout['documents'] if d['issuer']==issuer and d['folderYear']==fy and d['kind']=='ANNUAL_REPORT']
 if len(ds)!=1 or ds[0]['sha256']!=source_hash:raise ValueError('Source document mismatch '+issuer+' '+fy)
 pages=[p for p in ds[0]['layouts'] if p['pdfPage']==page and p['panel']==panel]
 if len(pages)!=1:raise ValueError('Missing or ambiguous page '+issuer+' '+fy)
 p=pages[0]
 if not {'consolidated','pnl','annual','march'}.issubset(p['signals']):raise ValueError('Scope/period signal missing')
 return p

def cell(row,coord):
 # Match numeric amount near its printed year column, not a note number.
 found=[str(value) for x,value in row['numericCells'] if abs(Decimal(str(x))-Decimal(str(coord)))<=Decimal('2')]
 if len(found)!=1:raise ValueError('Ambiguous or missing year column')
 try:return Decimal(found[0].replace(',',''))
 except Exception as e:raise ValueError('Not numeric') from e

def row(page,label,row_number):
 hits=[r for r in page['rows'] if r['row']==row_number and label in r['labels']]
 if len(hits)!=1:raise ValueError('Missing/ambiguous label '+label)
 return hits[0]

def evaluate_nestle(layout,pool):
 FY25='b49092b9f95b3814fad4fc25c90615c80cca4827649ab3e994da22db1373afd4'
 FY26='07b4c191fe120dde26d0561f7d82fc47382871a1163dea4bc4d0bb1e14bc6b1e'
 p25=doc(layout,'NESTLE_INDIA','FY2024-25',127,'full',FY25);p26=doc(layout,'NESTLE_INDIA','FY2025-26',119,'full',FY26)
 if 'million' not in p25['signals'] or 'million' not in p26['signals']:raise ValueError('Unit mismatch')
 year25=[r for r in p25['rows'] if r['row'] in (7,8)]
 year26=[r for r in p26['rows'] if r['row']==7]
 if len(year25)!=2 or year25[0]['years']!=['2025'] or year25[1]['years']!=['2024'] or len(year26)!=1 or year26[0]['years']!=['2026','2025']:
  raise ValueError('Column years mismatch')
 rows25={'revenue':12,'pbt':34,'financeCosts':21,'depreciationAndAmortisation':23}
 rows26={'revenue':11,'pbt':28,'financeCosts':19,'depreciationAndAmortisation':20}
 vals={}
 for key,label in LABELS.items():
  p25row=row(p25,label,rows25[key]);p26row=row(p26,label,rows26[key]);prior=cell(p25row,402.3);current=cell(p26row,435.4);comparative=cell(p26row,512.1)
  if prior!=comparative:raise ValueError('Prior/comparative mismatch '+key)
  vals[key]={'prior':prior,'current':current,'fy25Page':127,'fy25Row':rows25[key],'fy26Page':119,'fy26Row':rows26[key]}
 with localcontext() as ctx:
  ctx.prec=28
  value=lambda k:vals[k]['current'];prior=vals['revenue']['prior'];rev=value('revenue')
  result={'ebitdaMargin':100*(value('pbt')+value('financeCosts')+value('depreciationAndAmortisation'))/rev,
          'revenueGrowth':100*(rev-prior)/prior}
  record=next(o for o in pool['observations'] if o['recordId']=='sector.consumer:NESTLE_INDIA:2026-03-31')
  if sorted(result)!=sorted(record['metrics']):raise ValueError('Unexpected Nestle metric set')
  checks=[]
  for k,v in result.items():
   delta=abs(v-Decimal(str(record['metrics'][k])))
   if delta>Decimal('1e-10'):raise ValueError('Nestle value mismatch '+k)
   checks.append({'field':k,'candidate':record['metrics'][k],'rederived':str(v),'delta':str(delta),'status':'PARTIAL_COORDINATE_ARITHMETIC_MATCH'})
  return {'recordId':record['recordId'],'sourceUnit':'INR_MILLIONS','rows':{k:{a:str(b) if isinstance(b,Decimal) else b for a,b in v.items()} for k,v in vals.items()},
   'checks':checks,'caveats':['Column and numerical checks use operator-extracted labels/coordinates; original PDFs not reread.',
   'FY26 growth compares FY26 with FY25; the FY25 statement also contains a 15-month FY24 comparative, not used as an annual growth denominator.',
   'Period eligibility, publication timing, classification, no-estimates and complete record audit remain unverified.']}

def evaluate_britannia(layout,pool,seals):
 specs=[('FY2022-23',114,'f8a1ed521b658b24eecdcc897ceef7127508b525a73c5875eb673c38c40f2ddc',1080.3,1142.6,2023),
 ('FY2023-24',117,'2d57301f8f927f01f1ba29b3b91107c9ca21a5e4c518447e660dab2f993b56c8',1079.1,1141.5,2024),
 ('FY2024-25',132,'7beb4f068f51ee4e4efca4b6146355faa8ad66eef49973a920f2649e387a5f80',1079.1,1141.5,2025),
 ('FY2025-26',132,'5af1b6c1b6519339fc64720a7d7747d2e773263265ba67118270d1d4ada4a461',1067.2,1140.9,2026)]
 history=[]
 for fy,page,sha,x,y,year in specs:
  p=doc(layout,'BRITANNIA',fy,page,'right',sha)
  if 'crore' not in p['signals']:raise ValueError('Britannia unit mismatch')
  header=[r for r in p['rows'] if r['row']==4]
  if len(header)!=1 or header[0]['years']!=[str(year),str(year-1)]:raise ValueError('Britannia column years mismatch')
  checks={}
  for field,n in [('financeCosts',16),('depreciationAndAmortisation',17),('pbt',24)]:
   r=row(p,LABELS[field],n);checks[field]={'current':cell(r,x),'prior':cell(r,y),'pdfPage':page,'row':n}
  if history and any(checks[k]['prior']!=history[-1]['checks'][k]['current'] for k in checks):raise ValueError('Britannia comparative mismatch')
  history.append({'fiscalYear':fy,'sourceSha256':sha,'pdfPage':page,'checks':checks})
 for fy,(pin,year) in SEALS.items():
  seal=seals[fy];record=next(o for o in pool['observations'] if o['recordId']==f'sector.consumer:BRITANNIA:{year}-03-31')
  if seal['seal']['recordDigest']!=record['base'] or seal['recordId']!=record['recordId']:raise ValueError('Britannia seal linkage mismatch')
  for h in history:
   if h['fiscalYear']>fy:continue
   matching=[s for s in seal['sources'] if s['fiscalYear']==h['fiscalYear']]
   if len(matching)!=1:raise ValueError('Missing source period')
   for field,c in h['checks'].items():
    if Decimal(str(matching[0]['values'][field]))!=c['current']:raise ValueError('Britannia row differs from seal '+field)
 return {'recordIds':[f'sector.consumer:BRITANNIA:{year}-03-31' for _,year in SEALS.values()],
  'currentSourceTermComparisons':12,'comparativeContinuityComparisons':9,'history':[
   {'fiscalYear':h['fiscalYear'],'sourceSha256':h['sourceSha256'],'pdfPage':h['pdfPage'],
    'checks':{k:{a:str(b) if isinstance(b,Decimal) else b for a,b in v.items()} for k,v in h['checks'].items()}} for h in history],
  'caveats':['Revenue amounts are not present on the labelled rows in this layout extract; no full EBITDA, revenue-growth or resilience audit is claimed.',
   'Debt and ROIC, filing timing, classification and no-estimate status are not verified.',
   'Extracted row numbers and coordinates are partial machine output, not independently re-read PDFs.']}

def main():
 layout=get(ROOT,LAYOUT,LAYOUT_PIN);pool=get(ROOT,H/'reviews/consumer_asian_capital_pool.review.json',POOL_PIN)
 seals={fy:get(ROOT,H/f'reconstructed-pilot/BRITANNIA_{fy}/consumer_v3_local_seal.json',pin) for fy,(pin,_) in SEALS.items()}
 output={'schema':'consumer-remaining-pool-source-recheck/1','status':'PARTIAL_NOT_RECORD_AUDIT','poolSha256':POOL_PIN,'layoutSha256':LAYOUT_PIN,
 'nestle':evaluate_nestle(layout,pool),'britannia':evaluate_britannia(layout,pool,seals),'independentRecordsAudited':0,'agreementPercent':None,
 'sourcePdfBytesRead':False,'frozen':False,'gateCounted':False}
 print(json.dumps(output,indent=2))
if __name__=='__main__':main()
