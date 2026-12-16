"""Jubilant proposed-sample source-row check; never a record audit pass or gate freeze."""
import json,re,subprocess,sys
from decimal import Decimal,localcontext
from consumer_record_audit_filing_check import ROOT,H,POOL_PIN,get
from consumer_critical_source_review import SOURCE,PIN

RID='sector.consumer:JUBILANT_FOODWORKS:2025-03-31'

def aligned_rows(words):
 # p75 is a two-up spread; x >= 600 selects the consolidated statement, excluding standalone/other page.
 lines={}
 for w in words:
  if w[0]>=600:lines.setdefault(round(w[1]),[]).append(w)
 return [sorted(v,key=lambda x:x[0]) for _,v in sorted(lines.items())]

def current_prior(rows,label):
 found=[]
 for words in rows:
  # Restrict the description and amounts to distinct statement columns.
  desc=' '.join(w[4] for w in words if w[0]<1000)
  if not re.search(label,desc,re.I):continue
  nums=[w[4].replace(',','') for w in words if w[0]>=1000 and re.fullmatch(r'[\d,]+(?:\.\d+)?',w[4])]
  if len(nums)!=2:raise ValueError('Expected exactly two year columns for '+label)
  found.append({'description':desc,'current':Decimal(nums[0]),'prior':Decimal(nums[1]),'y':words[0][1]})
 if len(found)!=1:raise ValueError('Missing or ambiguous labelled row '+label)
 return found[0]

def main():
 x=get(ROOT,SOURCE,PIN);pool=get(ROOT,H/'reviews/consumer_asian_capital_pool.review.json',POOL_PIN)
 d=next(d for d in x['documents'] if d['ref']=='docs/JUBILANT_FOODWORKS/FY2024-25/ANNUAL_REPORT/jubilant-foodworks-annual-report-2024-25.pdf')
 if d['sha256']!='35a92f90cd4c241df7b293dd851ff2d4f83026536533e57dccefab6be79aa82e':raise ValueError('Wrong source hash')
 p=next(p for p in d['extractedPages'] if p['pdfPage']==75);rows=aligned_rows(p['words']);text='\n'.join(' '.join(w[4] for w in line) for line in rows)
 for pattern in [r'Consolidated Statement of Profit and Loss',r'for the year ended March 31, 2025',r'INR in Million',r'Profit from continued operations']:
  if not re.search(pattern,text,re.I):raise ValueError('P&L context missing: '+pattern)
 years=[w for line in rows for w in line if w[4] in ('2025','2024') and w[0]>=1000 and 100<w[1]<130]
 if len(years)!=2 or [w[4] for w in sorted(years,key=lambda w:w[0])]!=['2025','2024']:raise ValueError('Current/prior columns ambiguous')
 data={
  'revenue':current_prior(rows,r'^Revenue from operations\b'),
  'finance':current_prior(rows,r'^Finance costs\b'),
  'depreciation':current_prior(rows,r'^Depreciation and amortisation expenses\b'),
  'pbt':current_prior(rows,r'^(?:VII\s+)?Profit before tax \(V\+VI\)\s*$'),
 }
 # Parenthesised negatives are handled separately as contextual text, not as a substituted EBITDA term.
 if not re.search(r'Loss from discontinued operations\s+41\s+\(149\.53\)',text,re.I):raise ValueError('Discontinued loss context missing')
 o=next(o for o in pool['observations'] if o['recordId']==RID)
 with localcontext() as ctx:
  ctx.prec=28;ebitda=data['pbt']['current']+data['finance']['current']+data['depreciation']['current'];margin=100*ebitda/data['revenue']['current']
  delta=abs(margin-Decimal(str(o['metrics']['ebitdaMargin'])))
  if delta>Decimal('0.0000000001'):raise ValueError('Candidate margin differs')
 result=json.loads(subprocess.run([sys.executable,'-B',str(ROOT/'scripts/consumer_independent_score_audit.py')],cwd=ROOT,capture_output=True,text=True,check=True).stdout)
 score=next(r for r in result['results'] if r['recordId']==RID)
 if not score['matches']:raise ValueError('Score output mismatch')
 print(json.dumps({'schema':'consumer-jubilant-record-recheck/1','status':'PARTIAL_CONDITIONAL_NOT_AN_AUDIT','recordId':RID,
  'sourceExtractSha256':PIN,'pdfRef':d['ref'],'operatorReportedPdfSha256':d['sha256'],'pdfPage':75,
  'unit':'INR_MILLIONS','statementScope':'CONSOLIDATED','yearEnd':'2025-03-31',
  'rows':{k:{'description':v['description'],'current':str(v['current']),'prior':str(v['prior']),'y':v['y']} for k,v in data.items()},
  'candidateMetric':'ebitdaMargin','sumPbtFinanceDa':str(ebitda),'recomputedMarginPct':str(margin),
  'candidate':o['metrics']['ebitdaMargin'],'arithmeticMatches':True,'separatelyRecomputedOutputsMatch':True,
  'scoreChecks':score['checks'],'classificationIndependentlyAudited':False,'zeroEstimateReviewComplete':False,
  'sourceTimingVerified':False,'genuineNaReviewComplete':False,'independentRecordAuditComplete':False,'gateCounted':False,
  'limitations':['FY25 P&L discontinued operations require an explicit perimeter review; subtotal arithmetic alone does not resolve alignment.',
   'The independent output scorer uses the same candidate inputs and calibration; it does not independently derive financial inputs.',
   'Jubilant p79 activity locator is unsupported; restaurant classification of the group is not established by that page.',
   'Operator extracted source text and reported PDF hashes; original PDF bytes were not independently reread in Arena.']},indent=2))
if __name__=='__main__':main()
