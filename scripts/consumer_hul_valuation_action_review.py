"""HUL FY25 valuation action-coverage and thresholds, read-only and not an audit."""
import csv,hashlib,io,json,re
from datetime import datetime,date
from decimal import Decimal,localcontext
from consumer_record_audit_filing_check import ROOT,H,REVIEW,REVIEW_PIN,POOL_PIN,get
from consumer_critical_source_review import SOURCE as CRITICAL, PIN as CRITICAL_PIN

CSV_PIN='0f2ff46d3697d4cd2f3e3dc4607d2b7ec0635e85d8506c7ec5315764e5f9bf69'

def main():
 r=get(ROOT,REVIEW,REVIEW_PIN); c=get(ROOT,CRITICAL,CRITICAL_PIN);pool=get(ROOT,H/'reviews/consumer_asian_capital_pool.review.json',POOL_PIN)
 p=H/'reviews/nse_actions.csv';b=p.read_bytes()
 if hashlib.sha256(b).hexdigest()!=CSV_PIN:raise ValueError('Action screen hash mismatch')
 rows=list(csv.DictReader(io.StringIO(b.decode('utf-8-sig'),newline='')))
 if len(rows)!=339:raise ValueError('Unexpected action count')
 parsed=[]
 for row in rows:
  try:dt=datetime.strptime(row['EX-DATE'],'%d-%b-%Y').date()
  except ValueError:raise ValueError('Unexpected ex-date')
  parsed.append((dt,row))
 hul=[(d,a) for d,a in parsed if a['SYMBOL'].strip().upper()=='HINDUNILVR']
 if len(hul)!=1 or hul[0][1]['SERIES']!='EQ' or hul[0][1]['COMPANY NAME']!='Hindustan Unilever Limited':raise ValueError('Unexpected HUL screen identity')
 start=date(2025,3,31);end=date(2025,5,30);within=[a for d,a in hul if start<d<=end]
 ar=next(d for d in r['documents'] if d['ref'].endswith('hul-integrated-annual-report-2024-25.pdf'))
 share=next(p['text'] for p in ar['extractedPages'] if p['pdfPage']==398)
 if not re.search(r'2,34,95,91,262\s*\(31st March, 2024: 2,34,95,91,262\) equity shares',share):raise ValueError('Share identity mismatch')
 if not re.search(r'There is no change in the number of equity shares during the year ended 31st March, 2025 and 31st March, 2024',share):raise ValueError('Prior-period share reconciliation absent')
 release=next(d for d in c['documents'] if d['ref'].endswith('hul-mq25-results.pdf'))
 t1=next(p['text'] for p in release['extractedPages'] if p['pdfPage']==1);t16=next(p['text'] for p in release['extractedPages'] if p['pdfPage']==16)
 if '24th April, 2025' not in t1 or not re.search(r'Net Profit attributable to\s*(?:[\d,()]+\s+)*a\) Owners of the Holding Company\s+10,649\s+10,277',t16,re.S|re.I):raise ValueError('Timely issuer-source claim missing')
 # Reuse the separately pinned BSE/share/profit source check; it independently validates quote identity.
 from consumer_hul_remaining_checks import BSE,BSE_PIN
 raw=BSE.read_bytes()
 if hashlib.sha256(raw).hexdigest()!=BSE_PIN:raise ValueError('BSE quote hash mismatch')
 bse=[q for q in csv.DictReader(io.StringIO(raw.decode('utf-8-sig'),newline='')) if q['ISIN']=='INE030A01027']
 if len(bse)!=1:raise ValueError('Ambiguous BSE quote')
 q=bse[0]
 for k,v in {'TradDt':'2025-05-30','BizDt':'2025-05-30','Src':'BSE','Sgmt':'CM','FinInstrmTp':'STK','FinInstrmId':'500696','TckrSymb':'HINDUNILVR'}.items():
  if q[k]!=v:raise ValueError('BSE quote identity mismatch')
 shares=Decimal('2349591262');price=Decimal(q['ClsPric']);profit=Decimal('10649')*Decimal('10000000')
 o=next(x for x in pool['observations'] if x['recordId']=='sector.consumer:HINDUSTAN_UNILEVER:2025-03-31')
 with localcontext() as ctx:
  ctx.prec=28;pe=price*shares/profit
  if pe.quantize(Decimal('.000001'))!=Decimal(str(o['metrics']['peRatio'])):raise ValueError('Candidate P/E mismatch')
  t=Decimal(32);threshold_shares=t*profit/price;relative_change=100*(1-threshold_shares/shares)
 print(json.dumps({'schema':'consumer-hul-valuation-action-review/1','status':'COVERAGE_NOT_INDEPENDENTLY_ESTABLISHED',
  'recordId':o['recordId'],'csvPin':CSV_PIN,'screenRows':len(rows),'earliestRowExDate':min(d for d,_ in parsed).isoformat(),
  'latestRowExDate':max(d for d,_ in parsed).isoformat(),'screenUniverseCompleteness':'UNKNOWN',
  'issuerRows':[{'exDate':d.isoformat(),'purpose':a['PURPOSE'],'series':a['SERIES']} for d,a in hul],
  'screenMatchesInWindow':len(within),'window':{'after':'2025-03-31','through':'2025-05-30'},
  'screenInterpretation':'Only a screen of ex-dated rows; no issuer-and-security effective-action completeness evidence. June dividend is outside the valuation window.',
  'filingShareReconciliation':'FY25 report says no change during FY24 and FY25; this ends at 2025-03-31 and does not cover the subsequent price window.',
  'issuerResultEvidence':'24 April exchange-addressed letter with consolidated results and owners profit; exchange receipt/public availability time not independently established.',
  'pe':{'close':str(price),'closingShares':str(shares),'ownerProfitINRCrore':'10649','unrounded':str(pe),'candidate':o['metrics']['peRatio'],
   'v09ThresholdSensitivity':{'threshold':32,'hypotheticalBreakEvenShares':str(threshold_shares),
     'hypotheticalShareReductionPct':str(relative_change),'assumptions':'price and earnings held fixed; scenario does not establish action history or actual shares'}},
  'independentRecordAuditPassed':False,'gateCounted':False,'frozen':False,
  'limitations':['CSV date range does not establish query universe, completeness or effective-date/allotment coverage.',
   'Share-change sensitivity is purely mathematical; it cannot substitute for action verification.',
   'The original PDF bytes were operator-verified, not re-read in Arena.']},indent=2))
if __name__=='__main__':main()
