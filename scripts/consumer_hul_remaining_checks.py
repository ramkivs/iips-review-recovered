"""HUL partial source/arithmetic review; no estimate, full audit, or gate claim."""
import csv,hashlib,io,json,re
from decimal import Decimal,localcontext
from consumer_record_audit_filing_check import ROOT,H,REVIEW,REVIEW_PIN,POOL_PIN,get

BSE=H/'reviews/BhavCopy_BSE_CM_0_0_0_20250530_F_0000.CSV'
BSE_PIN='137805182c93cab13501b12fe27156daa733744c794c2179eb1cefa4684b9f99'
LEADS=H/'reviews/consumer_metric_leads.review.json'
LEADS_PIN='b65416e3ad63f2abc48e4768ed268155f2afdfd2122e94ea33f34706a4d44294'

def main():
 pool=get(ROOT,H/'reviews/consumer_asian_capital_pool.review.json',POOL_PIN)
 review=get(ROOT,REVIEW,REVIEW_PIN);leads=get(ROOT,LEADS,LEADS_PIN)
 raw=BSE.read_bytes()
 if hashlib.sha256(raw).hexdigest()!=BSE_PIN:raise ValueError('Price file pin mismatch')
 rows=list(csv.DictReader(io.StringIO(raw.decode('utf-8-sig'),newline='')))
 matches=[r for r in rows if r['ISIN']=='INE030A01027']
 if len(matches)!=1:raise ValueError('Ambiguous BSE identity')
 b=matches[0];expected={'TradDt':'2025-05-30','BizDt':'2025-05-30','Sgmt':'CM','Src':'BSE','FinInstrmTp':'STK','FinInstrmId':'500696','TckrSymb':'HINDUNILVR'}
 if any(b[k]!=v for k,v in expected.items()):raise ValueError('BSE identity or date mismatch')
 docs={d['ref']:d for d in review['documents']}
 def page(ref,n):return next(p['text'] for p in docs[ref]['extractedPages'] if p['pdfPage']==n)
 ref25='docs/HINDUSTAN_UNILEVER/FY2024-25/ANNUAL_REPORT/hul-integrated-annual-report-2024-25.pdf'
 ref26='docs/HINDUSTAN_UNILEVER/FY2025-26/ANNUAL_REPORT/annual-report-2025-26.pdf'
 sharetext=page(ref25,398);line=next(l for l in sharetext.splitlines() if 'equity shares of' in l and '2,34,95,91,262' in l)
 shares=Decimal(line.strip().split()[0].replace(',',''))
 if 'NOTE 17 EQUITY SHARE CAPITAL' not in sharetext or shares!=Decimal('2349591262'):raise ValueError('Closing share count unclear')
 pnl=page(ref26,184)
 if 'Net profit attributable to:' not in pnl:raise ValueError('Owner profit context missing')
 profitLines=[l for l in pnl.splitlines() if 'Owners of the Holding Company' in l and re.search(r'\b10,649\b',l)]
 if len(profitLines)!=1:raise ValueError('FY26 comparative owners profit ambiguous')
 fy25doc=next(d for d in leads['documents'] if d['ref']==ref25)
 p371=[p for p in fy25doc['leads'] if p['pdfPage']==371 and p['panel']=='full']
 if len(p371)!=1:raise ValueError('FY25 source lead not available')
 leadrows=[r for r in p371[0]['rows'] if 'ownersProfit' in r['labels'] and any(c[1]=='10,649' for c in r['cells'])]
 if len(leadrows)!=1:raise ValueError('FY25 owner profit lead ambiguous')
 profit=Decimal('10649') # comparative label independently located above; prior FY25 report lead corroborates.
 price=Decimal(b['ClsPric'])
 with localcontext() as ctx:
  ctx.prec=28;pe=price*shares/Decimal('10000000')/profit
  o25=next(o for o in pool['observations'] if o['recordId']=='sector.consumer:HINDUSTAN_UNILEVER:2025-03-31')
  o26=next(o for o in pool['observations'] if o['recordId']=='sector.consumer:HINDUSTAN_UNILEVER:2026-03-31')
  rounded=pe.quantize(Decimal('.000001'))
  if rounded!=Decimal(str(o25['metrics']['peRatio'])):raise ValueError('P/E arithmetic mismatch')
  presentation=page('docs/HINDUSTAN_UNILEVER/FY2025-26/INVESTOR_PRESENTATION/hul-mq-26-and-fy-26-results-presentation.pdf',6)
  release=page('docs/HINDUSTAN_UNILEVER/FY2025-26/RESULTS_RELEASE/HINDUNILVR_30042026102743_OutcomeofBoardMeeting30042026signed.pdf',47)
  if not re.search(r'Turnover of FY[’\']26 at Rs\.\s*63,763 crores grew 5% driven by 4% UVG',release):raise ValueError('FY26 sales/volume claim unclear')
  if not all(x in presentation for x in ['Underlying Sales Growth','Underlying Volume Growth','excluding any change resulting from acquisitions']):raise ValueError('Definitions unavailable')
  reported=Decimal(100)*(Decimal(5)-Decimal(4))/Decimal(5)
  if reported!=Decimal(str(o26['metrics']['priceContribution'])):raise ValueError('Reported-rate calculation mismatch')
  # Counterfactuals, not data: given nearest-whole rounding, rates 4.8/4.2 and 5.4/3.6
  # yield the same printed 5% and 4% but different scoring bands. No claim about actual rounding.
  cases=[]
  for g,v in [(Decimal('4.8'),Decimal('4.2')),(Decimal('5.4'),Decimal('3.6'))]:
   c=100*(g-v)/g;cases.append({'hypotheticalGrowth':str(g),'hypotheticalVolume':str(v),
      'result':str(c),'band':'below 30' if c<30 else '30 or above'})
 print(json.dumps({'schema':'consumer-hul-remaining-checks/1','status':'PARTIAL_CROSSCHECK_ONLY','gateCounted':False,'fullyAuditedRecords':0,
  'pe':{'sourceClose':str(price),'asOf':b['TradDt'],'isin':b['ISIN'],'sourceShares':str(shares),
   'sharesSource':ref25+'#page=398','ownerProfitINRCrore':str(profit),'ownerProfitSourceLaterComparative':ref26+'#page=184',
   'fy25Page371Lead':{'source':ref25,'pdfPage':371,'row':leadrows[0]},
   'computedUnrounded':str(pe),'candidate':o25['metrics']['peRatio'],'arithmeticMatch':True,
   'limitations':['Owner-profit current-period FY25 evidence is a prior text-scan lead; this pass did not independently read p371.',
    'The actual FY26 comparative was released after the 2025 price date and cannot by itself establish time eligibility.',
    'The FY25 annual report publication date and complete share-changing action coverage remain user-reported, not independently established.']},
  'priceContribution':{'sourcePrintedSalesGrowthPct':5,'sourcePrintedVolumeGrowthPct':4,'sourceReportedRateCalculation':str(reported),
   'candidate':o26['metrics']['priceContribution'],'arithmeticMatch':True,'source':release[release.find('Financial Year 2025-26'):release.find('Financial Year 2025-26')+300],
   'hypotheticalRoundingSensitivity':cases,'limitations':['Both inputs were reported as whole percentages; their rounding method is not established.',
    'Sensitivity scenarios are hypothetical, not observed or admissible inputs.',
    'USG excludes acquisitions/disposals and UVG includes product-realisation mix; applicability and precision require explicit technical review.']},
  'independentRecordAuditPassed':False},indent=2,ensure_ascii=False))
if __name__=='__main__':main()
