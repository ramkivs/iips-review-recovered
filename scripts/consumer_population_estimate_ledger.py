"""Combine source arithmetic into a qualified estimate/provenance review.
No flag, arithmetic match, or document hash can establish missing market action coverage.
"""
import hashlib,json
from pathlib import Path
H=Path(__file__).resolve().parent.parent/'handoff/consumer-e06-2026-12-13'
PINS={'candidate':('lookback-working-candidate/consumer_lookback_candidate.json','117eeba45710188ec42798c79692df42308bcbc7006f70b45111838d1a524b13'),
'sample':('consumer-lookback-sample-independent-check.json','55a46a7c26ffa8350ff7b024a90b2eef7059c03f399b37352b0ab4672d327a5e'),
'other':('consumer-remaining-population-pdf-check.json','9c7257d2a1b22e2fbd59b501516a32d7391ba62a7868b1b3ad28eebf4c558bdf'),
'provenance':('consumer-population-provenance.json','e402d1af78d038cbbc3f41b1877c59039b841ff537846661874fbc9a3b7ff754')}
def load(name):
 path,sha=PINS[name];b=(H/path).read_bytes()
 if hashlib.sha256(b).hexdigest()!=sha:raise ValueError('Pinned evidence changed '+name)
 return json.loads(b)
def combine(c,s,o,p):
 for evidence in (s,o,p):
  if evidence['candidateDigest']!=c['candidateDigest']:raise ValueError('Evidence candidate mismatch')
 checks={}
 for report,source in ((s,'sample'),(o,'non_sample')):
  for row in report['checks']:
   key=(row['recordId'],row['field']);status=row.get('arithmeticStatus',row.get('result'))
   if key in checks or status!='MATCH':raise ValueError('Duplicate or unmatched metric '+str(key))
   checks[key]=source
 rows=[]
 for r in c['observations']:
  for field in r['metrics']:
   key=(r['recordId'],field)
   if key not in checks:raise ValueError('Missing source rederivation '+str(key))
   price=field=='peRatio';rounded=field=='priceContribution';jub=r['issuer']=='JUBILANT_FOODWORKS'
   rows.append({'recordId':r['recordId'],'field':field,'arithmetic':'MATCH','independentSourceCheck':checks[key],
    'valueOrigin':'FILED_TERMS_PLUS_MARKET_CLOSE_AND_SHARES' if price else 'ISSUER_PRINTED_GROWTH_RATES' if rounded else 'FILED_STATEMENT_TERMS_AND_DECLARED_FORMULA',
    'estimateReview':'CONDITIONAL_MARKET_ACTION_COMPLETENESS' if price else 'NO_IMPUTATION_FOUND_IN_SOURCE_ARITHMETIC',
    'qualifications':(['FY25 annual report public by May 29 is corroborated separately; completeness of actions to May 30 is not independently established.'] if price else [])+
       (['Computed from printed whole percentages; underlying rates not known and score sensitivity exists.'] if rounded else [])+
       (['Continuing-operations P&L; discontinued finance/depreciation are not established.'] if jub else [])})
 if len(rows)!=43 or len(checks)!=43:raise ValueError('Unexpected field coverage')
 return {'schema':'consumer-population-estimate-ledger/1','status':'SOURCE_ARITHMETIC_REVIEW_42_CLEAR_ONE_CONDITIONAL_NOT_ZERO_ESTIMATE_CERTIFICATE',
  'candidateDigest':c['candidateDigest'],'population':len(c['observations']),'metricValues':len(rows),
  'sourceArithmeticMatches':len(rows),'noImputationFoundInSourceArithmetic':sum(x['estimateReview']=='NO_IMPUTATION_FOUND_IN_SOURCE_ARITHMETIC' for x in rows),
  'marketActionConditional':sum(x['estimateReview']=='CONDITIONAL_MARKET_ACTION_COMPLETENESS' for x in rows),'checks':rows,
  'limitations':['This is a field-origin review, not a certification of the entire observation including classification, timing, operator adjustments and missing values.',
   'A filed accounting figure can include issuer accounting estimates: the policy here concerns estimates, interpolations or filled-forward synthetic observations introduced in the evidence pipeline, not ordinary audited accounting judgments.',
   'The HUL price-date share count/action coverage remains conditional. A rounded disclosed rate is used at its printed precision, not treated as an unrounded number.',
   'Match does not by itself establish sample-level full record audit or final gate admissibility.'],
  'estimatedObservationsVerified':None,'recordAuditsCompleted':0,'gateCounted':False,'frozen':False}
def main():print(json.dumps(combine(*(load(k) for k in ('candidate','sample','other','provenance'))),indent=2))
if __name__=='__main__':main()
