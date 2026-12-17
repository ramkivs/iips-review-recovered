"""Independent Decimal rederivation of working sample from original pinned PDFs.
Does not call the candidate builder, resolver, previous numeric rechecks or engine.
"""
import hashlib,json,re,subprocess
from decimal import Decimal,localcontext
from pathlib import Path
import pymupdf
R=Path(__file__).resolve().parent.parent; H=R/'handoff/consumer-e06-2026-12-13'
C='b7359b0b09c171a611e42b9604bf33d41b7528a3'
I='e02f38c410021f73c9390a43ee60e75dc24b4ed01ee3412ee0d75dc22f8870d7'
P='117eeba45710188ec42798c79692df42308bcbc7006f70b45111838d1a524b13'
def pinned(path,digest):
 b=path.read_bytes()
 if hashlib.sha256(b).hexdigest()!=digest:raise ValueError('Pin mismatch: '+str(path))
 return json.loads(b)
def pdf(inv,prefix,page,panel=None):
 docs=[x for x in inv['records'] if x['ref'].startswith(prefix) and x['ref'].endswith('.pdf')]
 if len(docs)!=1:raise ValueError('Ambiguous source '+prefix)
 s=docs[0];b=subprocess.check_output(['git','show',C+':evidence/consumer-e06-source-archive/'+s['ref']],cwd=R)
 if hashlib.sha256(b).hexdigest()!=s['expectedSha256']:raise ValueError('PDF digest mismatch')
 doc=pymupdf.open(stream=b,filetype='pdf');p=doc[page-1];w=p.rect.width
 clip={'left':pymupdf.Rect(0,0,w/2,p.rect.height),'right':pymupdf.Rect(w/2,0,w,p.rect.height)}.get(panel)
 t=' '.join(p.get_text(clip=clip).split());doc.close()
 return t,{'ref':s['ref'],'sha256':s['expectedSha256'],'pdfPage':page,'panel':panel or 'full'}
def pair(text,label):
 pat=label+r'\s+([\d,]+(?:\.\d+)?)\s+([\d,]+(?:\.\d+)?)'
 hits=list(re.finditer(pat,text,re.I))
 if len(hits)!=1:raise ValueError('Missing or ambiguous row: '+label)
 return tuple(Decimal(x.replace(',','')) for x in hits[0].groups())
def need(t,pattern):
 if not re.search(pattern,t,re.I):raise ValueError('Source wording missing: '+pattern)
def asian(t,note,fin,dep):
 need(t,'consolidated statement of profit and loss')
 rv=[pair(t,r'Revenue from Sale of '+x+r'\s+'+note) for x in ('Products','Services')]+[pair(t,r'Other Operating Revenue\s+'+note)]
 return {'revenue':tuple(sum(z) for z in zip(*rv)),'pbt':pair(t,'PROFIT BEFORE TAX'),
  'finance':pair(t,r'Finance Costs\s+'+fin),'depreciation':pair(t,r'Depreciation and Amortisation Expense\s+'+dep)}
def britannia(t):
 need(t,'consolidated statement of profit and loss')
 a=pair(t,r'Sale of goods\s+29');b=pair(t,r'Other operating revenues\s+29')
 return {'revenue':tuple(x+y for x,y in zip(a,b)),'pbt':pair(t,r'Profit before tax \(VII-VIII\)'),
  'finance':pair(t,r'Finance costs\s+34'),'depreciation':pair(t,r'Depreciation and amortisation expense\s+4,\s*5,\s*6')}
def calc_history(rows):
 # First filing provides FY22 comparative plus its FY23 current figure.
 series=[{k:v[1] for k,v in rows[0].items()}]+[{k:v[0] for k,v in row.items()} for row in rows]
 for before,after in zip(rows,rows[1:]):
  if any(before[k][0]!=after[k][1] for k in before):raise ValueError('Comparatives disagree')
 margins=[(r['pbt']+r['finance']+r['depreciation'])/r['revenue'] for r in series]
 avg=sum(margins)/Decimal(len(margins));variance=sum((v-avg)**2 for v in margins)/Decimal(len(margins))
 return {'ebitdaMargin':100*margins[-1],'revenueGrowth':100*(series[-1]['revenue']/series[-2]['revenue']-1),
  'marginResilience':max(Decimal(0),min(Decimal(1),1-variance.sqrt()/avg))},series
def main():
 inv=pinned(H/'consumer-source-inventory.json',I);candidate=pinned(H/'lookback-working-candidate/consumer_lookback_candidate.json',P)
 sample={s['recordId'] for s in candidate['sample']};expected={'sector.consumer:ASIAN_PAINTS:2025-03-31','sector.consumer:BRITANNIA:2026-03-31','sector.consumer:HINDUSTAN_UNILEVER:2026-03-31'}
 if sample!=expected or candidate['gateCounted'] or candidate['frozen']:raise ValueError('Unexpected candidate/sample')
 records={r['recordId']:r for r in candidate['observations'] if r['recordId'] in sample};refs=[]
 def read(prefix,page,panel=None):
  t,r=pdf(inv,prefix,page,panel);refs.append(r);return t
 with localcontext() as ctx:
  ctx.prec=35
  ap='docs/ASIAN_PAINTS/'; ar=[]
  for fy,page,n,f,d in [('FY2022-23',191,'23A','28','29'),('FY2023-24',210,'22A','27','28'),('FY2024-25',223,'22A','27','28')]:
   ar.append(asian(read(ap+fy+'/ANNUAL_REPORT/',page,'left'),n,f,d))
  avals,aseries=calc_history(ar)
  absheet=read(ap+'FY2024-25/ANNUAL_REPORT/',222);notelong=read(ap+'FY2024-25/ANNUAL_REPORT/',246);notecurr=read(ap+'FY2024-25/ANNUAL_REPORT/',248)
  need(absheet,'consolidated balance sheet')
  need(notelong,r'Current maturities of Long term borrowings Secured - - \(15\.90\) \(21\.37\) Unsecured - - - \(10\.43\) Total 259\.62 54\.38 - -')
  need(notecurr,r'Current maturities of Long term borrowings Secured 15\.90 21\.37 Unsecured - 10\.43 Total 604\.13 1,052\.76')
  need(notecurr,r'Lease liabilities 1,123\.30 1,095\.29 303\.24 271\.95')
  equity=pair(absheet,'Equity attributable to owners of the Company')[0]+pair(absheet,r'Non-Controlling Interests\s+14')[0]
  cash=pair(absheet,r'Cash and Cash Equivalents\s+8A')[0]
  debt=Decimal('588.23')+Decimal('15.90')+Decimal('259.62')+Decimal('1123.30')+Decimal('303.24')
  # Pin the note-derived borrowings to the actual balance-sheet rows too.
  need(absheet,r'Borrowings 15 259\.62 54\.38');need(absheet,r'Borrowings 15 604\.13 1,052\.76')
  aptax=pair(read(ap+'FY2024-25/ANNUAL_REPORT/',223,'left'),r'Total tax expense')[0];last=aseries[-1];ebitda=last['pbt']+last['finance']+last['depreciation']
  avals.update(debtEbitda=debt/ebitda,roic=100*(last['pbt']+last['finance'])*(1-aptax/last['pbt'])/(equity+debt-cash))
  acapital={'currentBorrowing':Decimal('604.13'),'maturities':Decimal('15.90'),'longTerm':Decimal('259.62'),'leases':Decimal('1426.54'),'cash':cash,'equity':equity,'tax':aptax}
  bp='docs/BRITANNIA/';br=[]
  for fy,page in [('FY2022-23',114),('FY2023-24',117),('FY2024-25',132),('FY2025-26',132)]:br.append(britannia(read(bp+fy+'/ANNUAL_REPORT/',page,'right')))
  bvals,bseries=calc_history(br)
  bs=read(bp+'FY2025-26/ANNUAL_REPORT/',132,'left');bn=read(bp+'FY2025-26/ANNUAL_REPORT/',150,'right');pl=read(bp+'FY2025-26/ANNUAL_REPORT/',132,'right')
  need(bs,'consolidated balance sheet');need(bn,r'Current maturities of long-term debt from banks \(Refer note \(i\) and \(iii\) below\) 0\.36 0\.24')
  need(bn,r'Current maturities of long-term debt from banks \(Refer note \(i\) below\) 426\.67 191\.67')
  need(bn,r'Bank overdraft \(Refer note \(ii\) and \(iii\) below\) 7\.16 7\.54');need(bn,r'Working capital loan \(Refer note \(ii\) below\) 633\.66 312\.38')
  need(bn,r'Vendor invoice discounting \(Refer note \(ii\) below\) 3\.87 - 1,071\.72 511\.83')
  maturities=Decimal('.36')+Decimal('426.67');short=Decimal('7.16')+Decimal('633.66')+Decimal('3.87')
  current=pair(bs,r'Borrowings 22\(b\)')[0];long=pair(bs,r'Borrowings 22\(a\)')[0]
  if maturities+short!=current:raise ValueError('Borrowing note does not reconcile')
  lease=pair(bs,r'Lease liabilities 23\(a\)')[0]+pair(bs,r'Lease liabilities 23\(b\)')[0]
  debt=short+maturities+long+lease;eq=pair(bs,r'Total equity')[0];cash=pair(bs,r'Cash and cash equivalents 15')[0];tax=pair(pl,r'Total tax expenses')[0]
  last=bseries[-1];ebitda=last['pbt']+last['finance']+last['depreciation']
  bvals.update(debtEbitda=debt/ebitda,roic=100*(last['pbt']+last['finance'])*(1-tax/last['pbt'])/(eq+debt-cash))
  hp='docs/HINDUSTAN_UNILEVER/FY2025-26/';ht=read(hp+'ANNUAL_REPORT/',184)
  need(ht,r'CONTINUING OPERATIONS');rev=pair(ht,r'Revenue from operations 27')[0];fin=pair(ht,r'Finance costs 33')[0];dep=pair(ht,r'Depreciation and amortisation expense 34')[0];pbt=pair(ht,r'Profit before tax from continuing operations')[0]
  pres=read(hp+'INVESTOR_PRESENTATION/',6);rel=read(hp+'RESULTS_RELEASE/',47)
  need(pres,r'FY[’\']26:\s*Consolidated Revenue growth at 5%');need(pres,r'5\s*%\s+Underlying Sales Growth');need(pres,r'4\s*%\s+Underlying Volume Growth')
  need(rel,r'Turnover of FY[’\']26 at Rs\.\s*63,763 crores grew 5% driven by 4% UVG')
  need(rel,r'Underlying Sales Growth \(USG\) refers to the increase in turnover for the period, excluding any change in turnover resulting from acquisitions and disposals')
  need(rel,r'Underlying Volume Growth \(UVG\) refers to volume growth including the impact of mix of turnover realisation of products sold')
  need(rel,r'All reported figures exclude Ice Cream results for the full reporting period')
  hvals={'ebitdaMargin':100*(pbt+fin+dep)/rev,'priceContribution':100*(Decimal(5)-Decimal(4))/Decimal(5)}
  rawchecks=[]
  def compare(rid,label,actual,expected):
   diff=abs(Decimal(str(actual))-Decimal(str(expected)));rawchecks.append({'recordId':rid,'term':label,'sourceValue':str(actual),'candidateValue':str(expected),'status':'MATCH' if diff<=Decimal('1e-10') else 'MISMATCH'})
  for issuer,fy,series in [('ASIAN_PAINTS','FY2024-25',aseries),('BRITANNIA','FY2025-26',bseries)]:
   rid=next(x for x in sample if ':'+issuer+':' in x)
   b=json.loads((H/'lookback-working-candidate'/f'{issuer}_{fy}'/'base.json').read_bytes());periods=b['lookbackBasis']['periods']
   if len(periods)!=len(series):raise ValueError('Candidate history length mismatch')
   for period,actual in zip(periods,series):
    for label in ('revenue','pbt','finance','depreciation'):compare(rid,period['periodEnd']+':'+label,actual[label],period['terms'][label])
  aid=next(x for x in sample if ':ASIAN_' in x);bid=next(x for x in sample if ':BRITANNIA:' in x);hid=next(x for x in sample if ':HINDUSTAN_' in x)
  asc=json.loads((H/'lookback-working-candidate/ASIAN_PAINTS_FY2024-25/supplement.json').read_bytes())['capital']['result']
  for label,v in acapital.items():compare(aid,'capital:'+label,v,asc[label])
  bsc=json.loads((H/'lookback-working-candidate/BRITANNIA_FY2025-26/supplement.json').read_bytes())
  for label,v,expected in [('currentMaturities',maturities,bsc['parts']['currentMaturities']),('shortTerm',short,bsc['parts']['shortTerm']),('currentBorrowing',current,bsc['parts']['subtotal']),('longTerm',long,bsc['longTerm']),('leases',lease,bsc['leases']),('equity',eq,bsc['equity']),('cash',cash,bsc['cash']),('tax',tax,bsc['tax'])]:compare(bid,'capital:'+label,v,expected)
  hb=json.loads((H/'reconstructed-pilot/HINDUSTAN_UNILEVER_FY2025-26/consumer_v3_local_seal.json').read_bytes())['sources'][0]['values']
  for label,actual,key in [('revenue',rev,'REVENUE_FROM_OPERATIONS'),('pbt',pbt,'PROFIT_BEFORE_TAX'),('finance',fin,'FINANCE_COSTS'),('depreciation',dep,'DEPRECIATION_AND_AMORTISATION')]:compare(hid,'2026:'+label,actual,hb[key])
  hs=json.loads((H/'reconstructed-pilot/HINDUSTAN_UNILEVER_FY2025-26/consumer_v3_contribution_supplement.json').read_bytes())['pair']
  compare(hid,'2026:disclosed_sales_growth',Decimal(5),hs['usg']);compare(hid,'2026:disclosed_volume_growth',Decimal(4),hs['uvg'])
  classification=[]
  for rid,prefix,page,required,description in [
   (next(x for x in sample if ':ASIAN_' in x),ap+'FY2024-25/ANNUAL_REPORT/',11,[r'DECORATIVE',r'HOME DÉCOR',r'INDUSTRIAL'], 'Decorative/home décor is the largest activity; industrial activities also exist.'),
   (next(x for x in sample if ':BRITANNIA:' in x),bp+'FY2025-26/ANNUAL_REPORT/',4,[r'core brands',r'Breads',r'Bourbon'], 'Food brands include bread and biscuit products.'),
   (next(x for x in sample if ':HINDUSTAN_' in x),hp+'ANNUAL_REPORT/',11,[r'Home Care',r'Personal Care',r'Foods'], 'Portfolio covers home care, personal care and foods.')]:
   text=read(prefix,page)
   for pattern in required:need(text,pattern)
   classification.append({'recordId':rid,'candidateSegment':records[rid]['segment'],'candidateBusinessModel':records[rid]['businessModel'],
    'issuerDescription':description,'sourcePage':refs[-1],'status':'ISSUER_ACTIVITY_SUPPORTS_REVIEW_NOT_INDEPENDENT_TAXONOMY_CERTIFICATION'})
  results=[]
  for rid,values in [(next(x for x in sample if ':ASIAN_' in x),avals),(next(x for x in sample if ':BRITANNIA:' in x),bvals),(next(x for x in sample if ':HINDUSTAN_' in x),hvals)]:
   actual=records[rid]['metrics']
   if set(actual)!=set(values):raise ValueError('Sample field coverage mismatch '+rid)
   for field,value in values.items():
    delta=abs(value-Decimal(str(actual[field])))
    results.append({'recordId':rid,'field':field,'independentValue':str(value),'candidateValue':str(actual[field]),'absoluteDifference':str(delta),
     'arithmeticStatus':'MATCH' if delta<=Decimal('1e-10') else 'MISMATCH',
     'qualification':'Printed whole-percent rates; underlying sales/volume scope and score sensitivity apply' if field=='priceContribution' else None})
  print(json.dumps({'schema':'consumer-lookback-sample-independent-row-check/1','candidateDigest':candidate['candidateDigest'],'evidenceCommit':C,
   'status':'INDEPENDENT_NUMERIC_CHECK_NOT_COMPLETE_RECORD_AUDIT','sampleRecords':len(sample),'sampleMetricValues':len(results),
   'matchedMetricValues':sum(r['arithmeticStatus']=='MATCH' for r in results),'mismatches':[r for r in results if r['arithmeticStatus']=='MISMATCH'],
   'checks':results,'normalizedSourceTermComparisons':rawchecks,'normalizedTermCount':len(rawchecks),'normalizedTermMatches':sum(r['status']=='MATCH' for r in rawchecks),'normalizedTermMismatches':[r for r in rawchecks if r['status']=='MISMATCH'],'classificationSourceChecks':classification,'sourcePages':refs,'recordAuditCompleted':0,'gateCounted':False,'frozen':False,
   'limitations':['Independent Decimal extraction/calculation is separate from resolver and scorer, but reuses the same archived evidence and is not blinded.',
    '12 derived metrics are not a validated denominator of raw filing inputs. Source availability by as-of, record classifications, withheld fields and zero estimates are not fully audited.',
    'HUL underlying USG and UVG are whole-percent printed inputs; displayed-rate result is not an unrounded or pure-price value, and hypothetical rounding can cross a score band.',
    'The 2026-12-04 runtime resolver returns STALE; a diagnostic arithmetic replay is not a historical-dataset freshness policy decision.']},indent=2))
if __name__=='__main__':main()
