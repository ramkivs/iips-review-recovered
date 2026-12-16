"""HUL FY26 CM-006 source-basis and disclosure-precision diagnostics, never a gate decision."""
import json,re
from decimal import Decimal,localcontext
from consumer_record_audit_filing_check import ROOT,H,REVIEW,REVIEW_PIN,POOL_PIN,get,row

def diagnostic(g,v):
 if g<=0:raise ValueError('Non-positive growth')
 return Decimal(100)*(g-v)/g

def main():
 review=get(ROOT,REVIEW,REVIEW_PIN);pool=get(ROOT,H/'reviews/consumer_asian_capital_pool.review.json',POOL_PIN)
 docs={d['ref']:d for d in review['documents']}
 def source(ref,n):
  p=[p['text'] for p in docs[ref]['extractedPages'] if p['pdfPage']==n]
  if len(p)!=1:raise ValueError('Missing or ambiguous source page')
  return p[0]
 presentation=source('docs/HINDUSTAN_UNILEVER/FY2025-26/INVESTOR_PRESENTATION/hul-mq-26-and-fy-26-results-presentation.pdf',6)
 release=source('docs/HINDUSTAN_UNILEVER/FY2025-26/RESULTS_RELEASE/HINDUNILVR_30042026102743_OutcomeofBoardMeeting30042026signed.pdf',47)
 pnl=source('docs/HINDUSTAN_UNILEVER/FY2025-26/ANNUAL_REPORT/annual-report-2025-26.pdf',184)
 for pattern in [r'FY[’\']26:\s*Consolidated Revenue growth at 5%',r'Underlying Sales Growth',r'Underlying Volume Growth',
   r'excluding any change resulting from acquisitions',r'Volume growth including the impact of mix']:
  if not re.search(pattern,presentation,re.I):raise ValueError('Presentation context missing: '+pattern)
 if not re.search(r'Turnover of FY[’\']26 at Rs\.\s*63,763 crores grew 5% driven by 4% UVG',release):raise ValueError('FY26 paired values missing')
 for pattern in [r'excluding any change in turnover resulting from acquisitions and disposals',
   r'volume growth including the impact of mix of turnover realisation of products sold',
   r'All reported figures exclude Ice Cream results for the full reporting period']:
  if not re.search(pattern,release,re.I):raise ValueError('Release footnote missing: '+pattern)
 if 'CONTINUING OPERATIONS' not in pnl or 'Consolidated Statement of Profit and Loss' not in pnl:raise ValueError('P&L scope missing')
 rev=row(pnl,r'Revenue from operations',True);a,b=rev['current'],rev['prior']
 if (a,b)!=(Decimal(64468),Decimal(61328)):raise ValueError('Unexpected P&L amounts')
 candidate=next(o for o in pool['observations'] if o['recordId']=='sector.consumer:HINDUSTAN_UNILEVER:2026-03-31')
 with localcontext() as c:
  c.prec=28;pair=diagnostic(Decimal(5),Decimal(4));reported_growth=100*(a-b)/b
  lo=diagnostic(Decimal('4.8'),Decimal('4.2'));hi=diagnostic(Decimal('5.4'),Decimal('3.6'))
  bound_hi=diagnostic(Decimal('5.5'),Decimal('3.5'))
 if pair!=Decimal(str(candidate['metrics']['priceContribution'])) or not (lo<30<hi):raise ValueError('Unexpected result')
 print(json.dumps({'schema':'consumer-hul-contribution-contract-review/1','status':'REVIEW_REQUIRED_NOT_ADMITTED',
  'recordId':candidate['recordId'],'sourceExtractPin':REVIEW_PIN,'poolPin':POOL_PIN,
  'issuerDisclosure':{'annualConsolidatedHeadline':'5% underlying sales growth, 4% underlying volume growth',
   'definitions':['USG excludes changes from acquisitions and disposals','UVG includes mix of turnover realisation','reported figures exclude Ice Cream for the full period'],
   'sources':['FY26 investor presentation PDF p6','FY26 results release PDF p47'],
   'pairPrecision':'whole percentage points; rounding method not established'},
  'contract':{'metric':'CM_PRICE_CONTRIBUTION_PCT','formula':'100*(g_rev-g_vol)/g_rev',
   'required':'same consolidated period and scope; positive revenue-growth basis and disclosed volume growth',
   'limitation':'The disclosed underlying basis adjusts acquisitions/disposals, and volume already includes mix; applicability to the governed residual is not established solely by the consolidated headline.'},
  'reportedPairArithmetic':str(pair),'candidate':candidate['metrics']['priceContribution'],
  'continuingStatementRevenueINRCrore':{'fy2026':str(a),'fy2025Restated':str(b),'growthPct':str(reported_growth),
   'note':'Not substituted into the USG/UVG pair: differing underlying basis and 4% disclosure precision make this an invalid cross-basis derivation.'},
  'conditionalNearestWholeRoundingSensitivity':{'assumption':'Hypothetical nearest whole percentage; no issuer rounding method has been established.',
   'gRange':'[4.5, 5.5)','vRange':'[3.5, 4.5)','infimumContributionPct':'0','supremumContributionPct':str(bound_hi),
   'boundsAttained':False,'examples':[{'g':'4.8','v':'4.2','contributionPct':str(lo)},{'g':'5.4','v':'3.6','contributionPct':str(hi)}],
   'interpretation':'Both sides of the 30% score threshold are possible under this hypothetical assumption, not evidence of actual unrounded rates.'},
  'scopeAndPrecisionDetermination':'REVIEW_REQUIRED','independentRecordAuditPassed':False,'gateCounted':False,'frozen':False,
  'limitations':['Neither hypothetical rates nor P&L-derived growth are substituted into the candidate.',
   'Zero-estimate/source-admission treatment is not decided by this numerical sensitivity.',
   'Operator-supplied extracted text and reported PDF hashes do not replace PDF byte verification or a complete source audit.']},indent=2))
if __name__=='__main__':main()
