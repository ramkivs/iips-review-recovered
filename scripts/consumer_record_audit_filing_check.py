"""Independent labelled-row re-derivation from the user-uploaded page text, partial only."""
import ast,hashlib,json,re
from decimal import Decimal,localcontext
from pathlib import Path
ROOT=Path(__file__).resolve().parent.parent
H=ROOT/'handoff/consumer-e06-2026-12-13'
REVIEW=H/'reviews/consumer_record_audit_pages.review.json'
REVIEW_PIN='9183090774070b81c3852645a9dc6c1131faf9ecedcfd2c8b138b3bc4f031427'
POOL_PIN='c1f654fd587a15a4bc2d1c985be4d6f735434a76f14e023673a505a90ae91536'
NUM=r'([\d,]+(?:\.\d+)?)'

def get(root,path,pin):
 b=path.read_bytes()
 if hashlib.sha256(b).hexdigest()!=pin:raise ValueError('Changed input '+path.name)
 return json.loads(b)

def row(text,label,has_note):
 # The label and amounts must occur on exactly one line; no fixed row number or expected value.
 # Current and comparative amounts immediately follow an optional printed note reference.
 pat=re.compile(label+r'\s+'+(r'(?:\d{1,2}[A-Z]?\s+)?' if has_note else '')+NUM+r'\s+'+NUM,re.I)
 hits=[]
 for line in text.splitlines():
  m=pat.search(line)
  if m:hits.append((m.groups(),line.strip()))
 if len(hits)!=1:raise ValueError('Ambiguous/missing labelled row '+label+' '+str(len(hits)))
 (a,b),line=hits[0]
 return {'current':Decimal(a.replace(',','')),'prior':Decimal(b.replace(',','')),'sourceLine':line}

def main():
 review=get(ROOT,REVIEW,REVIEW_PIN);pool=get(ROOT,H/'reviews/consumer_asian_capital_pool.review.json',POOL_PIN)
 if review['failures'] or len(review['documents'])!=20:raise ValueError('Incomplete extract')
 tree=ast.parse((ROOT/'scripts/consumer_record_audit_pages.py').read_text(encoding='utf-8'))
 manifest=next(ast.literal_eval(n.value) for n in tree.body if isinstance(n,ast.Assign) and any(isinstance(t,ast.Name) and t.id=='MANIFEST' for t in n.targets))
 expected={e['ref']:e for e in manifest};actual={e['ref']:e for e in review['documents']}
 if len(expected)!=20 or len(actual)!=20 or set(expected)!=set(actual):raise ValueError('Source manifest mismatch')
 for ref,e in expected.items():
  d=actual[ref]
  if any(d[k]!=e[k] for k in ('sha256','pages','recordIds')) or [p['pdfPage'] for p in d['extractedPages']]!=e['pages']:raise ValueError('Source page mismatch '+ref)
 docs={d['ref']:d for d in review['documents']};results=[]
 specs=[
 ('AVENUE_SUPERMARTS','FY2024-25','docs/AVENUE_SUPERMARTS/FY2024-25/ANNUAL_REPORT/dmart-annual-report-2024-25.pdf',196,'crore'),
 ('DABUR','FY2025-26','docs/DABUR/FY2025-26/ANNUAL_REPORT/dabur-annual-report-2025-26.pdf',412,'crore'),
 ('HINDUSTAN_UNILEVER','FY2024-25','docs/HINDUSTAN_UNILEVER/FY2024-25/ANNUAL_REPORT/hul-integrated-annual-report-2024-25.pdf',370,'crores'),
 ('HINDUSTAN_UNILEVER','FY2025-26','docs/HINDUSTAN_UNILEVER/FY2025-26/ANNUAL_REPORT/annual-report-2025-26.pdf',184,'crores'),
 ('NESTLE_INDIA','FY2024-25','docs/NESTLE_INDIA/FY2024-25/ANNUAL_REPORT/Nestlé-India-AR-2024-25.pdf',127,'million')]
 for issuer,fy,ref,page,unit in specs:
  d=docs[ref];p=next(p for p in d['extractedPages'] if p['pdfPage']==page);text=p['text']
  if not re.search('consolidated statement of profit',text,re.I) or unit not in text.lower():raise ValueError('Scope or unit unclear '+ref)
  revenue=row(text,r'revenue from operations',issuer!='NESTLE_INDIA')
  finance=row(text,r'finance costs(?:\s*\(including interest cost on employee)?',True)
  da=row(text,r'depreciation and amorti[sz]ation expenses?',True)
  pbt=row(text,r'profit before tax(?: from continuing operations)?(?:\s*\(E-F\))?',False)
  c={k:v['current'] for k,v in [('revenue',revenue),('finance',finance),('da',da),('pbt',pbt)]}
  o=next(o for o in pool['observations'] if o['issuer']==issuer and o['fiscalYear']==fy)
  with localcontext() as ctx:
   ctx.prec=28; margin=Decimal(100)*(c['pbt']+c['finance']+c['da'])/c['revenue']
   delta=abs(margin-Decimal(str(o['metrics']['ebitdaMargin'])))
   if delta>Decimal('0.0000000001'):raise ValueError('Margin mismatch '+o['recordId'])
   checks=[{'field':'ebitdaMargin','independentCalculation':str(margin),'candidate':o['metrics']['ebitdaMargin'],'absoluteDelta':str(delta),'match':True}]
   if 'revenueGrowth' in o['metrics']:
    growth=Decimal(100)*(revenue['current']-revenue['prior'])/revenue['prior'];delta=abs(growth-Decimal(str(o['metrics']['revenueGrowth'])))
    if delta>Decimal('0.0000000001'):raise ValueError('Revenue growth mismatch '+o['recordId'])
    checks.append({'field':'revenueGrowth','independentCalculation':str(growth),'candidate':o['metrics']['revenueGrowth'],'absoluteDelta':str(delta),'match':True})
  results.append({'recordId':o['recordId'],'source':ref,'sha256':d['sha256'],'pdfPage':page,'unit':unit,
   'rows':{k:{'current':str(v['current']),'prior':str(v['prior']),'line':v['sourceLine']} for k,v in [('revenue',revenue),('finance',finance),('da',da),('pbt',pbt)]},'checks':checks})
 # Independently reconstruct Dabur FY26's four consecutive annual margins from the new page text.
 dabur=next(r for r in results if r['recordId']=='sector.consumer:DABUR:2026-03-31')
 history=[]
 for fy in ('FY2022-23','FY2023-24','FY2024-25','FY2025-26'):
  candidates=[d for ref,d in docs.items() if ref.startswith('docs/DABUR/'+fy+'/ANNUAL_REPORT/')]
  if len(candidates)!=1:raise ValueError('Dabur source ambiguous '+fy)
  d=candidates[0];p=d['extractedPages'][0];text=p['text']
  if 'consolidated statement of profit' not in text.lower() or 'crore' not in text.lower():raise ValueError('Dabur scope/unit unclear '+fy)
  rows={'revenue':row(text,r'revenue from operations',True),
        'finance':row(text,r'finance costs',True),
        'da':row(text,r'depreciation and amorti[sz]ation expenses?',True),
        'pbt':row(text,r'profit before tax',False)}
  if history and any(rows[k]['prior']!=history[-1]['values'][k] for k in rows):raise ValueError('Dabur comparative differs '+fy)
  history.append({'fiscalYear':fy,'source':d['ref'],'sha256':d['sha256'],'pdfPage':p['pdfPage'],
                  'values':{k:v['current'] for k,v in rows.items()},'lines':{k:v['sourceLine'] for k,v in rows.items()}})
 with localcontext() as ctx:
  ctx.prec=28
  margins=[(h['values']['pbt']+h['values']['finance']+h['values']['da'])/h['values']['revenue'] for h in history]
  mean=sum(margins)/Decimal(len(margins));deviation=(sum((m-mean)**2 for m in margins)/Decimal(len(margins))).sqrt()
  resilience=max(Decimal(0),min(Decimal(1),Decimal(1)-deviation/mean))
  o=next(o for o in pool['observations'] if o['recordId']==dabur['recordId']);delta=abs(resilience-Decimal(str(o['metrics']['marginResilience'])))
  if delta>Decimal('0.0000000001'):raise ValueError('Dabur resilience mismatch')
  dabur['checks'].append({'field':'marginResilience','independentCalculation':str(resilience),'candidate':o['metrics']['marginResilience'],'absoluteDelta':str(delta),'match':True,
    'history':[{'fiscalYear':h['fiscalYear'],'source':h['source'],'sha256':h['sha256'],'pdfPage':h['pdfPage'],
                'values':{k:str(v) for k,v in h['values'].items()},'lines':h['lines']} for h in history],
    'formula':'clamp(1 - populationSD(annual EBITDA margins) / mean(annual EBITDA margins), 0, 1)'})
 print(json.dumps({'schema':'consumer-record-filing-check/1','status':'PARTIAL_INDEPENDENT_ROW_AND_ARITHMETIC_CHECK',
  'reviewSha256':REVIEW_PIN,'recordsWithPartialChecks':len(results),'metricChecks':sum(len(r['checks']) for r in results),
  'fullyAuditedRecords':0,'auditAgreementPercent':None,'gateCounted':False,'results':results,
  'limits':['Source page extracts and reported hash checks were provided by Windows; original PDFs not available in Arena.',
   'Label-based row extraction and Decimal arithmetic are independently rerun; verify layout and availability dates separately.',
   'Not a complete record audit: classification, all source inputs, NA, estimates, filing dates and independent scoring remain unverified.',
   'HUL FY26 refers to continuing operations; its separate rounded price contribution requires further review.',
   'Nestlé prior period is fifteen months and is not used for annual revenue-growth comparison.']},indent=2))
if __name__=='__main__':main()
