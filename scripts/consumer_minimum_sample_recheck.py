"""Re-run existing independent Decimal source-row checks for the proposed four-record sample.

This is partial evidence only. Operator-extracted pages are not original PDFs, and
matching calculations do not prove source eligibility, completeness or audit independence.
"""
import hashlib,json,subprocess,sys
from decimal import Decimal
from consumer_record_audit_filing_check import ROOT,H,POOL_PIN,get

PROPOSAL_PIN='339f12e567e0c91b23c6df2853126387d0b914c602c19184082a5a5df3f56456'
PROPOSAL=H/'consumer-minimum-audit-proposal.json'
POOL=H/'reviews/consumer_asian_capital_pool.review.json'

def run(name):
 result=subprocess.run([sys.executable,'-B',str(ROOT/'scripts'/name)],cwd=ROOT,check=True,capture_output=True,text=True)
 return json.loads(result.stdout)

def build(proposal,pool,filing,dabur,hul):
 if proposal['poolSha256']!=POOL_PIN or proposal['population']!=14 or proposal['policy']!='MINIMUM_HASH_V3' or proposal['frozen'] or proposal['gateCounted']:
  raise ValueError('Unexpected proposal')
 if len(pool['observations'])!=14 or len({r['recordId'] for r in pool['observations']})!=14:raise ValueError('Invalid pool')
 by_id={r['recordId']:r for r in pool['observations']}
 sample=proposal['sample'];ids=[s['recordId'] for s in sample]
 if len(ids)!=len(set(ids)) or len(ids)!=4 or any(i not in by_id for i in ids):raise ValueError('Invalid sample')
 results=[]
 filing_by={r['recordId']:r for r in filing['results']}
 for spec in sample:
  rid=spec['recordId'];r=by_id[rid];fields=sorted(r['metrics'])
  if spec['metricFields']!=fields:raise ValueError('Sample metrics changed')
  checks={}
  if rid in filing_by:
   for c in filing_by[rid]['checks']:
    if not c['match']:raise ValueError('Filing recheck mismatch')
    checks[c['field']]={'field':c['field'],'rederived':c['independentCalculation'],'sourceCheck':'consumer_record_audit_filing_check.py','status':'PARTIAL_ROW_ARITHMETIC_MATCH'}
  if rid==dabur['recordId']:
   if dabur['poolSha256']!=POOL_PIN:raise ValueError('Dabur pool mismatch')
   for c in dabur['checks']:
    checks[c['field']]={'field':c['field'],'rederived':c['rederived'],'sourceCheck':'consumer_dabur_fy25_recheck.py','status':'PARTIAL_ROW_ARITHMETIC_MATCH'}
  if rid=='sector.consumer:HINDUSTAN_UNILEVER:2026-03-31':
   c=hul['priceContribution']
   if not c['arithmeticMatch']:raise ValueError('HUL recheck mismatch')
   checks['priceContribution']={'field':'priceContribution','rederived':c['sourceReportedRateCalculation'],
    'sourceCheck':'consumer_hul_remaining_checks.py','status':'CONDITIONAL_SCOPE_AND_PRECISION',
    'detail':'5% underlying sales growth and 4% underlying volume growth produce 20%; basis and whole-percent precision remain unresolved.'}
  if sorted(checks)!=fields:raise ValueError('Missing or extra metric check '+rid)
  for field,c in checks.items():
   candidate=Decimal(str(r['metrics'][field]));value=Decimal(c['rederived'])
   if not candidate.is_finite() or not value.is_finite() or abs(value-candidate)>Decimal('1e-10'):raise ValueError('Numerical mismatch '+rid+' '+field)
   c['candidate']=str(candidate);c['absoluteDelta']=str(abs(value-candidate))
  limitations=['Source PDF bytes not reread independently; operator supplied page extracts and hashes.',
    'Classification, source eligibility, complete dispositions and no-estimates status are not established.']
  if ':DABUR:' in rid:limitations.append('Full eligible resilience lookback and period/scope require review; FY22 comparative creates a sensitivity.')
  if ':AVENUE_' in rid:limitations.append('Parent retail activity is supported; consolidated group classification needs review.')
  if ':HINDUSTAN_' in rid:limitations.append('Underlying price-contribution scope and precision are unresolved and may change the scoring band.')
  results.append({'recordId':rid,'checks':[checks[f] for f in fields],'limitations':limitations,
    'independentRecordAuditComplete':False,'gateCounted':False})
 count=sum(len(r['checks']) for r in results)
 if count!=9 or sum(len(r['metrics']) for r in by_id.values())!=43:raise ValueError('Metric denominator changed')
 return {'schema':'consumer-minimum-sample-recheck/1','status':'PARTIAL_NOT_AUDIT','poolSha256':POOL_PIN,
  'proposalSha256':PROPOSAL_PIN,'proposalStatus':'NOT_PRECOMMITTED','population':14,'sampleRecords':len(results),
  'sampleMetricValues':count,'populationMetricValues':43,'arithmeticMatches':count,
  'conditionalScopeOrPrecisionMatches':1,'independentRecordsAudited':0,'agreementPercent':None,'frozen':False,'gateCounted':False,
  'records':results,'limitations':['Re-runs existing methods after prior exploratory reviews; not a precommitted or completed audit.',
   'Nine metric values are not established as 20% of distinct raw filing inputs; the denominator remains unresolved.',
   'Arithmetic agreement does not establish accuracy of source interpretation, eligibility or absence of estimates.']}

def main():
 proposal=get(ROOT,PROPOSAL,PROPOSAL_PIN);pool=get(ROOT,POOL,POOL_PIN)
 report=build(proposal,pool,run('consumer_record_audit_filing_check.py'),run('consumer_dabur_fy25_recheck.py'),run('consumer_hul_remaining_checks.py'))
 print(json.dumps(report,indent=2))
if __name__=='__main__':main()
