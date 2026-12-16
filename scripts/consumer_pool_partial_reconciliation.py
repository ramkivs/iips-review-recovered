"""Unify existing partial evidence checks across the pinned 14/43 pool; NOT a record audit."""
import json,subprocess,sys
from decimal import Decimal
from consumer_record_audit_filing_check import ROOT,H,POOL_PIN,get

def run(script):return json.loads(subprocess.run([sys.executable,'-B',str(ROOT/'scripts'/script)],cwd=ROOT,capture_output=True,text=True,check=True).stdout)

def reconcile(pool,ledger,dabur,remaining,britannia,capital,restated):
 if any(r.get('poolSha256')!=POOL_PIN or r.get('gateCounted') for r in [ledger,dabur,remaining,britannia,capital]):raise ValueError('Report pool/status mismatch')
 by={}
 def add(rid,field,status,source,candidate=None):
  key=(rid,field)
  if key in by:raise ValueError('Duplicate metric evidence')
  record=next((o for o in pool['observations'] if o['recordId']==rid),None)
  if record is None or field not in record['metrics']:raise ValueError('Unknown metric evidence')
  if candidate is not None and abs(Decimal(str(candidate))-Decimal(str(record['metrics'][field])))>Decimal('1e-10'):raise ValueError('Evidence candidate differs')
  by[key]={'field':field,'status':status,'sourceCheck':source}
 for r in ledger['records']:
  for c in r['inputChecks']:
   if r['recordId']=='sector.consumer:HINDUSTAN_UNILEVER:2025-03-31' and c['field']=='marginResilience':
    if restated.get('poolSha256')!=POOL_PIN or restated.get('recordId')!=r['recordId'] or restated.get('gateCounted') or restated.get('independentRecordAuditComplete') or c['status']!='SCOPE_REVIEW_REQUIRED':
     raise ValueError('Unexpected HUL restatement report')
    candidate=Decimal(restated['candidateResilience']);corrected=Decimal(restated['reclassifiedResilience'])
    if candidate==corrected or corrected-candidate!=Decimal(restated['difference']):raise ValueError('Invalid HUL correction difference')
    add(r['recordId'],c['field'],'RESTATED_COMPARATIVE_DIFFERENCE_REVIEW_REQUIRED','consumer_hul_restated_resilience_recheck.py',candidate)
    by[(r['recordId'],c['field'])].update({'originalStatus':c['status'],'reclassifiedValue':str(corrected),'difference':str(corrected-candidate)})
   else:add(r['recordId'],c['field'],c['status'],'consumer_critical_record_ledger.py')
 for c in dabur['checks']:add(dabur['recordId'],c['field'],c['status'],'consumer_dabur_fy25_recheck.py',c['candidate'])
 nestle=remaining['nestle']
 for c in nestle['checks']:add(nestle['recordId'],c['field'],c['status'],'consumer_remaining_pool_source_recheck.py',c['candidate'])
 for source,report in [('consumer_britannia_full_pnl_recheck.py',britannia),('consumer_britannia_capital_recheck.py',capital)]:
  for r in report['records']:
   for c in r.get('metrics',r.get('checks',[])):add(r['recordId'],c['field'],c['status'],source,c['candidate'])
 records=[]
 for r in pool['observations']:
  checks=[]
  for f in sorted(r['metrics']):
   if (r['recordId'],f) not in by:raise ValueError('Missing metric evidence '+r['recordId']+' '+f)
   checks.append(by[(r['recordId'],f)])
  records.append({'recordId':r['recordId'],'checks':checks,'independentRecordAuditComplete':False,'gateCounted':False})
 if len(records)!=14 or len(by)!=43:raise ValueError('Unexpected pool cardinality')
 statuses={}
 for item in by.values():statuses[item['status']]=statuses.get(item['status'],0)+1
 pending=sum(v for k,v in statuses.items() if k=='RESTATED_COMPARATIVE_DIFFERENCE_REVIEW_REQUIRED')
 if pending!=1:raise ValueError('Unexpected unresolved-scope count')
 return {'schema':'consumer-pool-partial-reconciliation/1','status':'PARTIAL_NOT_GATE_EVIDENCE','poolSha256':POOL_PIN,
  'records':records,'population':14,'populatedMetricValues':len(by),'partialNumericalMatches':len(by)-pending,'scopeReviewRequired':pending,
  'inputStatusCounts':statuses,'independentRecordsAudited':0,'auditAgreementPercent':None,'sourcePdfBytesRead':False,'gateCounted':False,'frozen':False,
  'limitations':['Includes conditional calculations and reuses operator-extracted rows; numeric match is not source admission or 100% audit agreement.',
   'Original PDF bytes were not independently reread here; classification, timing, scope and zero-estimate status remain unverified.',
   'The population is not a selected or frozen dataset, and prior exploratory work predates the proposed minimum sample.']}

def main():
 pool=get(ROOT,H/'reviews/consumer_asian_capital_pool.review.json',POOL_PIN)
 report=reconcile(pool,run('consumer_critical_record_ledger.py'),run('consumer_dabur_fy25_recheck.py'),
  run('consumer_remaining_pool_source_recheck.py'),run('consumer_britannia_full_pnl_recheck.py'),run('consumer_britannia_capital_recheck.py'),
  run('consumer_hul_restated_resilience_recheck.py'))
 print(json.dumps(report,indent=2))
if __name__=='__main__':main()
