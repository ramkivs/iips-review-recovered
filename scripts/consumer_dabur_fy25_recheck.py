"""Partial FY25 Dabur source-row recheck; no observation admission or record audit."""
import json,re
from decimal import Decimal,localcontext
from consumer_record_audit_filing_check import ROOT,H,REVIEW,REVIEW_PIN,POOL_PIN,get,row

FIELDS={'revenue':(r'revenue from operations',True),'totalIncome':(r'total income',False),
        'finance':(r'finance costs',True),'da':(r'depreciation and amorti[sz]ation expenses?',True),'pbt':(r'profit before tax',False)}
PAGES={'FY2022-23':355,'FY2023-24':411,'FY2024-25':346,'FY2025-26':412}

def read_history(docs):
 history=[]
 for fy,page in PAGES.items():
  matches=[d for d in docs if d['ref'].startswith('docs/DABUR/'+fy+'/ANNUAL_REPORT/')]
  if len(matches)!=1:raise ValueError('Missing/ambiguous document '+fy)
  d=matches[0];pages=[p for p in d['extractedPages'] if p['pdfPage']==page]
  if len(pages)!=1:raise ValueError('Missing/ambiguous page '+fy)
  text=pages[0]['text'];year=int(fy[-2:])+2000
  if not re.search(r'consolidated statement of profit and loss\s*for the year ended\s*31 march '+str(year),text,re.I):raise ValueError('Scope/annual period missing '+fy)
  if not re.search(r'crores',text,re.I) or not re.search(r'Particulars\s+Note\s+31 March '+str(year)+r'\s+31 March '+str(year-1),text,re.I):raise ValueError('Unit or column order missing '+fy)
  rows={name:row(text,pattern,note) for name,(pattern,note) in FIELDS.items()}
  if history and any(rows[k]['prior']!=history[-1]['rows'][k]['current'] for k in FIELDS):raise ValueError('Comparative mismatch '+fy)
  history.append({'fiscalYear':fy,'ref':d['ref'],'sha256':d['sha256'],'pdfPage':page,'rows':rows})
 return history

def calculate(history,candidate):
 with localcontext() as c:
  c.prec=28; used=history[:3];last=used[-1]['rows'];current=lambda k:last[k]['current'];prior=lambda k:last[k]['prior']
  ebitda=current('pbt')+current('finance')+current('da')
  margins=[(h['rows']['pbt']['current']+h['rows']['finance']['current']+h['rows']['da']['current'])/h['rows']['revenue']['current'] for h in used]
  mean=sum(margins)/Decimal(len(margins));sd=(sum((v-mean)**2 for v in margins)/Decimal(len(margins))).sqrt()
  vals={'ebitdaMargin':100*ebitda/current('revenue'),'revenueGrowth':100*(current('revenue')-prior('revenue'))/prior('revenue'),
        'marginResilience':min(Decimal(1),max(Decimal(0),1-sd/mean))}
  results=[]
  for key,val in vals.items():
   delta=abs(val-Decimal(str(candidate['metrics'][key])))
   if delta>Decimal('1e-10'):raise ValueError('Candidate mismatch '+key)
   results.append({'field':key,'candidate':candidate['metrics'][key],'rederived':str(val),'absoluteDelta':str(delta),'status':'PARTIAL_ROW_AND_ARITHMETIC_MATCH'})
  alt=100*ebitda/current('totalIncome')
  # The FY23 comparative provides a possible fourth year. This does not establish
  # that FY22 is an eligible, independently archived annual-series observation.
  first=used[0]['rows'];p=lambda k:first[k]['prior']
  prior_margin=(p('pbt')+p('finance')+p('da'))/p('revenue')
  four=[prior_margin]+margins;mean4=sum(four)/Decimal(4)
  sd4=(sum((v-mean4)**2 for v in four)/Decimal(4)).sqrt()
  extra={'fy2022Source':'FY2022-23 comparative column only','hypotheticalFourPeriodResilience':str(max(Decimal(0),min(Decimal(1),1-sd4/mean4))),
   'status':'SENSITIVITY_NOT_ADMITTED','note':'Do not substitute; FY22 duration, scope, eligibility and whether it belongs in the selected annual series remain unverified.'}
  return results,{'ebitda':str(ebitda),'operatingRevenue':str(current('revenue')),'totalIncome':str(current('totalIncome')),
    'totalIncomeMarginSensitivity':str(alt),'additionalPriorYearScenario':extra,
    'note':'Sensitivity only; historical plan wording differs from implemented resolver; no contract change.'}

def main():
 review=get(ROOT,REVIEW,REVIEW_PIN);pool=get(ROOT,H/'reviews/consumer_asian_capital_pool.review.json',POOL_PIN)
 if review['failures'] or len(review['documents'])!=20:raise ValueError('Incomplete source extract')
 history=read_history(review['documents']);candidate=next(o for o in pool['observations'] if o['recordId']=='sector.consumer:DABUR:2025-03-31')
 checks,perimeter=calculate(history,candidate)
 historyout=[{'fiscalYear':h['fiscalYear'],'source':h['ref'],'sourceSha256':h['sha256'],'pdfPage':h['pdfPage'],
  'rows':{k:{'current':str(v['current']),'prior':str(v['prior']),'line':v['sourceLine']} for k,v in h['rows'].items()}} for h in history]
 print(json.dumps({'schema':'consumer-dabur-fy25-recheck/1','status':'PARTIAL_NOT_AN_AUDIT','recordId':candidate['recordId'],
  'reviewSha256':REVIEW_PIN,'poolSha256':POOL_PIN,'checks':checks,'perimeter':perimeter,'sourceHistory':historyout,
  'independentRecordAuditComplete':False,'agreementPercent':None,'gateCounted':False,'frozen':False,
  'limitations':['Windows operator supplied extracted text and reported source hashes; original PDFs were not re-read here.',
   'Reuses source pages previously used for FY26; no independent determination of filing eligibility, full record inputs, classification, estimates or NA.',
   'The FY26 comparative checks FY25 line consistency but must not be used to establish FY25 information availability.']},indent=2))
if __name__=='__main__':main()
