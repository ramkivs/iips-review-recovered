"""Build a reproducible non-gate ledger from previously executed independent partial checks.
This does not turn a metric match or transcript into a completed record audit.
"""
import json,subprocess,sys
from pathlib import Path
from consumer_record_audit_filing_check import ROOT,H,POOL_PIN,get

SCRIPTS=['consumer_record_audit_filing_check.py','consumer_record_audit_split_pages.py',
         'consumer_asian_capital_statement_check.py','consumer_hul_remaining_checks.py',
         'consumer_hul_resilience_scope_check.py','consumer_independent_score_audit.py']

def run(name):
 p=subprocess.run([sys.executable,'-B',str(ROOT/'scripts'/name)],cwd=ROOT,check=True,capture_output=True,text=True)
 return json.loads(p.stdout)

def main():
 pool=get(ROOT,H/'reviews/consumer_asian_capital_pool.review.json',POOL_PIN)
 audit=get(ROOT,H/'consumer-record-audit-readiness.json','d975eb5dae1542a2c3612795382c810aee6356487decf542304b906ec8af81ca')
 if audit['poolSha256']!=POOL_PIN or audit['populationRecords']!=14:raise ValueError('Unexpected sample basis')
 reports={name:run(name) for name in SCRIPTS};by={}
 def add(rid,field,status,report,comment=''):
  k=(rid,field)
  if k in by:raise ValueError('Duplicate metric check '+str(k))
  by[k]={'field':field,'status':status,'sourceCheck':report,'note':comment}
 for name in SCRIPTS[:3]:
  for r in reports[name]['results']:
   for check in r['checks']:
    if not check['match']:raise ValueError('Unresolved arithmetic discrepancy '+r['recordId']+' '+check['field'])
    status='CONDITIONAL_SUBTOTAL_MATCH' if name=='consumer_asian_capital_statement_check.py' else 'PARTIAL_ROW_AND_ARITHMETIC_MATCH'
    add(r['recordId'],check['field'],status,name,
      'W07 maturity split, scope and source interpretation not yet independently established.' if status=='CONDITIONAL_SUBTOTAL_MATCH' else '')
 hul=reports['consumer_hul_remaining_checks.py']
 if not hul['pe']['arithmeticMatch'] or not hul['priceContribution']['arithmeticMatch']:raise ValueError('HUL conditional arithmetic differs')
 add('sector.consumer:HINDUSTAN_UNILEVER:2025-03-31','peRatio','CONDITIONAL_ARITHMETIC_MATCH',SCRIPTS[3],
     'FY25 filing availability and complete action coverage remain unverified; owner profit cross-check includes later comparative and FY25 scan lead.')
 add('sector.consumer:HINDUSTAN_UNILEVER:2026-03-31','priceContribution','CONDITIONAL_ARITHMETIC_MATCH',SCRIPTS[3],
     'Whole-percent inputs, underlying versus reported-growth scope and band precision remain unresolved.')
 scope=reports['consumer_hul_resilience_scope_check.py']
 if scope['status']!='SCOPE_REVIEW_REQUIRED':raise ValueError('Unexpected HUL resilience result')
 add(scope['recordId'],'marginResilience','SCOPE_REVIEW_REQUIRED',SCRIPTS[4],
     'FY23 continuing PBT 13,345 versus FY24 total comparative 13,344; discontinued components are unresolved.')
 outputs=reports['consumer_independent_score_audit.py']
 if outputs['records']!=14 or outputs['matching']!=14:raise ValueError('Independent output check not complete')
 output_by={r['recordId']:r for r in outputs['results']}
 sample={r['recordId']:r['reasons'] for r in audit['sample']};results=[]
 for rid,reasons in sorted(sample.items()):
  o=next((o for o in pool['observations'] if o['recordId']==rid),None)
  if o is None:raise ValueError('Sample record absent')
  metrics=[]
  for field in sorted(o['metrics']):
   if (rid,field) not in by:raise ValueError('No audit status '+rid+' '+field)
   metrics.append(by[(rid,field)])
  if rid not in output_by or not output_by[rid]['matches']:raise ValueError('Independent output missing')
  results.append({'recordId':rid,'sampleReasons':reasons,'inputChecks':metrics,
    'outputRecomputedSeparately':True,'classificationIndependentlyAudited':False,'allSourceTermsVerified':False,
    'sourceTimingVerified':False,'zeroEstimateReviewComplete':False,'genuineNaReviewComplete':False,
    'independentRecordAuditComplete':False,'gateCounted':False})
 if len(by)!=sum(len(r['inputChecks']) for r in results):raise ValueError('Unexpected check outside sample')
 statuses={}
 for r in results:
  for m in r['inputChecks']:statuses[m['status']]=statuses.get(m['status'],0)+1
 print(json.dumps({'schema':'consumer-record-audit-ledger/1','status':'PARTIAL_AUDIT_NOT_GATE_EVIDENCE',
  'poolSha256':POOL_PIN,'samplePopulation':14,'proposedSampleRecords':len(results),'metricValues':len(by),
  'inputStatusCounts':statuses,'outputRecomputedMatchingRecords':len(results),'independentRecordsAudited':0,
  'agreementPercent':None,'gateCounted':False,'frozen':False,'records':results,
  'limitations':['All statuses describe partial comparisons, not completed independent record audits.',
   'The source-page PDF extracts were provided by the operator; original PDF bytes were not independently reread in Arena.',
   'Prior comparisons share calibration and do not establish source interpretation, classification or completeness.',
   'The final selected dataset and sample must be pinned before any gate assessment.']},indent=2))
if __name__=='__main__':main()
