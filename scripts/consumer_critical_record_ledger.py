"""Extend the historical nine-record partial ledger with the sole-segment sample lead.
Does not change the earlier sample, turn metrics into audited records or produce a gate freeze.
"""
import json,subprocess,sys
from consumer_record_audit_filing_check import ROOT,H,POOL_PIN,get

PROPOSAL_PIN='ab1111b8d78ea1804a0246dac193fdf1b0600ee260aa6e0a8e58c155d0561177'

def run(name):
 return json.loads(subprocess.run([sys.executable,'-B',str(ROOT/'scripts'/name)],cwd=ROOT,capture_output=True,text=True,check=True).stdout)

def main():
 proposal=get(ROOT,H/'consumer-critical-sample-proposal.json',PROPOSAL_PIN)
 if proposal['poolSha256']!=POOL_PIN or proposal['population']!=14 or proposal['proposedSampleCount']!=10 or proposal['gateCounted'] or proposal['frozen']:raise ValueError('Unexpected proposed sample')
 base=run('consumer_record_audit_ledger.py');jub=run('consumer_jubilant_record_recheck.py')
 if base['poolSha256']!=POOL_PIN or base['proposedSampleRecords']!=9 or base['independentRecordsAudited']!=0:raise ValueError('Unexpected base ledger')
 reasons={r['recordId']:r['reasons'] for r in proposal['sample']};existing={r['recordId'] for r in base['records']}
 if len(reasons)!=10 or len(existing)!=9 or set(reasons)-existing!={jub['recordId']}:raise ValueError('Proposal is not the expected one-record extension')
 pool=get(ROOT,H/'reviews/consumer_asian_capital_pool.review.json',POOL_PIN)
 record=next(o for o in pool['observations'] if o['recordId']==jub['recordId'])
 if set(record['metrics'])!={'ebitdaMargin'} or not jub['arithmeticMatches'] or not jub['separatelyRecomputedOutputsMatch']:raise ValueError('Jubilant partial checks differ')
 results=base['records']
 for r in results:
  r['sampleReasons']=reasons[r['recordId']]
  if r['recordId']=='sector.consumer:HINDUSTAN_UNILEVER:2025-03-31':
   for item in r['inputChecks']:
    if item['field']=='peRatio':item['note']='FY25 annual report and 24 April exchange-addressed result show owners profit; public availability and complete action coverage remain unverified.'
 results.append({'recordId':jub['recordId'],'sampleReasons':reasons[jub['recordId']],
  'inputChecks':[{'field':'ebitdaMargin','status':'CONDITIONAL_SCOPE_ARITHMETIC_MATCH',
    'sourceCheck':'consumer_jubilant_record_recheck.py',
    'note':'Candidate arithmetic matches labelled consolidated P&L rows; discontinued-operation scope remains open.'}],
  'outputRecomputedSeparately':True,'classificationIndependentlyAudited':False,'allSourceTermsVerified':False,
  'sourceTimingVerified':False,'zeroEstimateReviewComplete':False,'genuineNaReviewComplete':False,
  'independentRecordAuditComplete':False,'gateCounted':False})
 results.sort(key=lambda r:r['recordId']);statuses={}
 for r in results:
  for item in r['inputChecks']:statuses[item['status']]=statuses.get(item['status'],0)+1
 print(json.dumps({'schema':'consumer-critical-record-ledger/1','status':'PARTIAL_AUDIT_NOT_GATE_EVIDENCE',
  'poolSha256':POOL_PIN,'sampleProposalSha256':PROPOSAL_PIN,'samplePopulation':14,'proposedSampleRecords':10,
  'metricValues':sum(len(r['inputChecks']) for r in results),'inputStatusCounts':statuses,
  'partialNumericMatches':sum(n for status,n in statuses.items() if status!='SCOPE_REVIEW_REQUIRED'),
  'scopeReviewRequired':statuses.get('SCOPE_REVIEW_REQUIRED',0),'outputRecomputedMatchingRecords':10,
  'independentRecordsAudited':0,'agreementPercent':None,'gateCounted':False,'frozen':False,'records':results,
  'limitations':['Proposed 10-record sample is not precommitted to a selected dataset.',
   'Matching numbers include conditional scope or precision results, not admissibility determinations or record audit passes.',
   'All outputs use common candidate inputs/calibration; source data and operator-reported PDF hashes require separate independent review.',
   'No record meets every classification, timing, no-estimates, missing/NA and independent-source-audit check.']},indent=2))
if __name__=='__main__':main()
