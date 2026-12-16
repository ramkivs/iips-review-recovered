"""Independently rederive 31 non-sample candidate metrics from pinned PDFs.
This is a source arithmetic check, not source admission or a freeze.
"""
import csv,hashlib,io,json,re
from decimal import Decimal,localcontext
from consumer_lookback_sample_audit import H,I,P,C,pinned,pdf,pair,need,asian,britannia,calc_history

def simple(t,rev,fin,dep):
 return {'revenue':pair(t,r'Revenue from operations\s+'+str(rev)), 'finance':pair(t,r'Finance costs\s+'+str(fin)),
  'depreciation':pair(t,r'Depreciation and amorti[sz]ation expense\s+'+str(dep)), 'pbt':pair(t,r'Profit before tax')}
def main():
 inv=pinned(H/'consumer-source-inventory.json',I);cand=pinned(H/'lookback-working-candidate/consumer_lookback_candidate.json',P)
 sampled={r['recordId'] for r in cand['sample']};others={r['recordId']:r for r in cand['observations'] if r['recordId'] not in sampled}
 refs=[]; values={};qual={}
 def read(prefix,page,panel=None):
  t,r=pdf(inv,prefix,page,panel);refs.append(r);return t
 def add(issuer,year,fields):values[f'sector.consumer:{issuer}:{year}-03-31']=fields
 with localcontext() as ctx:
  ctx.prec=35
  # Each full history independently extracted from original statements, not the candidate's history.
  for issuer,pages,root,note,finance,dep in [
   ('DABUR',[355,411,346,412],['docs']*4,34,39,40),
   ('MARICO',[149,174,171,190],['docs','corrections','corrections','corrections'],19,25,23)]:
   rr=[]
   for idx,(fy,page) in enumerate(zip(('FY2022-23','FY2023-24','FY2024-25','FY2025-26'),pages)):
    t=read(f'{root[idx]}/{issuer}/{fy}/ANNUAL_REPORT/',page,'right' if issuer=='MARICO' else None)
    scope=read(f'{root[idx]}/{issuer}/{fy}/ANNUAL_REPORT/',page) if issuer=='MARICO' else t
    need(scope,r'consolidated statement of profit and loss')
    rr.append(simple(t,note,finance,dep))
   for n,year in [(3,2025),(4,2026)]:add(issuer,year,calc_history(rr[:n])[0])
  # Asian FY26 includes operating-revenue components and long-term note maturity reclassification.
  ap='docs/ASIAN_PAINTS/';aa=[]
  for fy,page,n,f,d in [('FY2022-23',191,'23A','28','29'),('FY2023-24',210,'22A','27','28'),('FY2024-25',223,'22A','27','28'),('FY2025-26',233,'23A','28','29')]:aa.append(asian(read(ap+fy+'/ANNUAL_REPORT/',page,'left'),n,f,d))
  av,aseries=calc_history(aa);bs=read(ap+'FY2025-26/ANNUAL_REPORT/',232);nt=read(ap+'FY2025-26/ANNUAL_REPORT/',258);long=read(ap+'FY2025-26/ANNUAL_REPORT/',256)
  need(bs,'consolidated balance sheet');need(nt,r'Current maturities of Long term borrowings Secured 25\.31 15\.90 Unsecured - - Total 1,046\.09 604\.13');need(nt,r'Lease liabilities 1,306\.94 1,123\.30 328\.73 303\.24')
  # Check both balance sheet borrowing rows, and note explicitly presents maturities in current category.
  borrow=list(re.finditer(r'Borrowings 16 ([\d,.]+) ([\d,.]+)',bs,re.I))
  if len(borrow)!=2:raise ValueError('Asian borrowing rows ambiguous')
  longdebt,curdebt=(Decimal(m.group(1).replace(',','')) for m in borrow)
  need(long,r'Current maturities of Long term borrowings Secured - - \(25\.31\) \(15\.90\) Unsecured - - - - Total 1,247\.17 259\.62 - -');maturity=Decimal('25.31');short=curdebt-maturity
  leases=Decimal('1306.94')+Decimal('328.73');debt=short+maturity+longdebt+leases
  equity=pair(bs,r'Equity attributable to owners of the Company')[0]+pair(bs,r'Non-Controlling Interests 15')[0];cash=pair(bs,r'Cash and Cash Equivalents 9A')[0]
  pl=read(ap+'FY2025-26/ANNUAL_REPORT/',233,'left');tax=pair(pl,r'Total tax expense')[0];z=aseries[-1];ebitda=z['pbt']+z['finance']+z['depreciation']
  av.update(debtEbitda=debt/ebitda,roic=100*(z['pbt']+z['finance'])*(1-tax/z['pbt'])/(equity+debt-cash));add('ASIAN_PAINTS',2026,av)
  qual['sector.consumer:ASIAN_PAINTS:2026-03-31']=['Current and non-current maturity notes and balance sheet reconcile; full record admission remains separate.']
  # Britannia FY25.
  bp='docs/BRITANNIA/';bb=[]
  for fy,page in [('FY2022-23',114),('FY2023-24',117),('FY2024-25',132)]:bb.append(britannia(read(bp+fy+'/ANNUAL_REPORT/',page,'right')))
  bv,bseries=calc_history(bb);bs=read(bp+'FY2024-25/ANNUAL_REPORT/',132,'left');note=read(bp+'FY2024-25/ANNUAL_REPORT/',149,'right');pl=read(bp+'FY2024-25/ANNUAL_REPORT/',132,'right')
  need(note,r'Current maturities of long-term debt from banks \(Refer note \(i\) and \(iii\) below\) 0\.24 0\.17')
  need(note,r'Current maturities of long-term debt from banks \(Refer note \(i\) below\) 191\.67 148\.33');need(note,r'Bank overdraft \(Refer note \(ii\) and \(iii\) below\) 7\.54 3\.35');need(note,r'Working capital loan \(Refer note \(ii\) below\) 312\.38 233\.75')
  current=pair(bs,r'Borrowings 22\(b\)')[0];maturities=Decimal('.24')+Decimal('191.67');short=Decimal('7.54')+Decimal('312.38')
  if current!=short+maturities:raise ValueError('Britannia current note mismatch')
  debt=current+pair(bs,r'Borrowings 22\(a\)')[0]+pair(bs,r'Lease liabilities 23\(a\)')[0]+pair(bs,r'Lease liabilities 23\(b\)')[0]
  equity=pair(bs,r'Total equity')[0];cash=pair(bs,r'Cash and cash equivalents 15')[0];tax=pair(pl,r'Current tax 19')[0]+pair(pl,r'Deferred tax 19')[0];z=bseries[-1];ebitda=z['pbt']+z['finance']+z['depreciation']
  bv.update(debtEbitda=debt/ebitda,roic=100*(z['pbt']+z['finance'])*(1-tax/z['pbt'])/(equity+debt-cash));add('BRITANNIA',2025,bv)
  # HUL FY25: use reclassified FY23 comparative from the FY24 report.
  hp='docs/HINDUSTAN_UNILEVER/';h24=read(hp+'FY2023-24/ANNUAL_REPORT/',179);h25=read(hp+'FY2024-25/ANNUAL_REPORT/',370)
  need(h24,r'reclassified the comparative information for discontinued operation on the same basis')
  def hul(t):return {'revenue':pair(t,r'Revenue from operations 27'),'finance':pair(t,r'Finance costs 33'),'depreciation':pair(t,r'Depreciation and amortisation expense 34'),'pbt':pair(t,r'Profit before tax')}
  h24r=hul(h24);h25r=hul(h25)
  if any(h24r[k][0]!=h25r[k][1] for k in h24r):raise ValueError('HUL comparative mismatch')
  hv,_=calc_history([h24r,h25r]);
  pnl=read(hp+'FY2024-25/ANNUAL_REPORT/',371); shares=read(hp+'FY2024-25/ANNUAL_REPORT/',398)
  owner=pair(pnl,r'Profit attributable to: Owners of the Company')[0]
  m=re.search(r'Issued, subscribed and fully paid up 2,34,95,91,262',shares)
  if not m:raise ValueError('HUL shares missing')
  b=(H/'reviews/BhavCopy_BSE_CM_0_0_0_20250530_F_0000.CSV').read_bytes()
  if hashlib.sha256(b).hexdigest()!='137805182c93cab13501b12fe27156daa733744c794c2179eb1cefa4684b9f99':raise ValueError('BSE pin mismatch')
  prices=[r for r in csv.DictReader(io.StringIO(b.decode('utf-8-sig'))) if r['ISIN']=='INE030A01027' and r['TradDt']=='2025-05-30' and r['FinInstrmId']=='500696']
  if len(prices)!=1:raise ValueError('BSE row not unique')
  hv['peRatio']=(Decimal(prices[0]['ClsPric'])*Decimal('2349591262')/Decimal('10000000')/owner).quantize(Decimal('.000001'));add('HINDUSTAN_UNILEVER',2025,hv)
  qual['sector.consumer:HINDUSTAN_UNILEVER:2025-03-31']=['P/E is total owner earnings, not continuing earnings. Price-date issuer availability is corroborated separately; share action completeness remains unverified.']
  # Nestlé reports a 15-month FY24 comparative; do not annualise it.
  for year,page in [(2025,127),(2026,119)]:
   t=read(f'docs/NESTLE_INDIA/FY{year-1}-{str(year)[-2:]}/ANNUAL_REPORT/',page)
   need(t,'consolidated statement of profit and loss');rev=pair(t,r'Revenue from operations');pbt=pair(t,r'PROFIT BEFORE TAX \(E-F\)')
   fin=pair(t,r'Finance costs \(including interest cost on employee benefit plans\) 29') if year==2025 else pair(t,r'Finance costs 29')
   dep=pair(t,r'Depreciation and amortisation expense 30');vv={'ebitdaMargin':100*(pbt[0]+fin[0]+dep[0])/rev[0]}
   if year==2026:vv['revenueGrowth']=100*(rev[0]/rev[1]-1)
   add('NESTLE_INDIA',year,vv)
  # Retail/restaurant single metrics; discontinued-operation limitation retained.
  for issuer,page,panel,nr,nf,nd in [('AVENUE_SUPERMARTS',196,None,26,30,'31'),('JUBILANT_FOODWORKS',75,'right',24,29,'3g')]:
   t=read(f'docs/{issuer}/FY2024-25/ANNUAL_REPORT/',page,panel);need(t,'consolidated statement of profit and loss')
   rev=pair(t,rf'Revenue from operations {nr}')[0];fin=pair(t,rf'Finance costs {nf}')[0];dep=pair(t,rf'Depreciation and amortisation expenses {nd}')[0];pbt=pair(t,r'Profit before tax \(V\+VI\)' if issuer=='JUBILANT_FOODWORKS' else r'Profit before tax')[0]
   add(issuer,2025,{'ebitdaMargin':100*(pbt+fin+dep)/rev})
  qual['sector.consumer:JUBILANT_FOODWORKS:2025-03-31']=['P&L is continuing operations; discontinued finance/depreciation not separately established.']
  if set(values)!=set(others):raise ValueError('Non-sample population coverage differs '+str(set(others)-set(values)))
  results=[]
  for rid,fields in values.items():
   r=others[rid]
   if set(fields)!=set(r['metrics']):raise ValueError('Field coverage mismatch '+rid)
   for field,v in fields.items():
    diff=abs(v-Decimal(str(r['metrics'][field])))
    results.append({'recordId':rid,'field':field,'sourceValue':str(v),'candidateValue':str(r['metrics'][field]),'absoluteDifference':str(diff),'result':'MATCH' if diff<=Decimal('1e-10') else 'MISMATCH'})
  print(json.dumps({'schema':'consumer-remaining-population-pdf-check/1','status':'SOURCE_ARITHMETIC_NOT_ADMISSION','candidateDigest':cand['candidateDigest'],'evidenceCommit':C,
   'nonSampleRecords':len(others),'metricValues':len(results),'matched':sum(r['result']=='MATCH' for r in results),'mismatches':[r for r in results if r['result']!='MATCH'],
   'checks':results,'sourcePages':refs,'qualifications':qual,'recordAuditsCompleted':0,'estimatedObservationsVerified':None,'gateCounted':False,'frozen':False,
   'limitations':['Source arithmetic does not independently certify classification, source availability, no estimates, complete input provenance or record-level audit.',
    'HUL P/E is total owner profit; use and action coverage are separate from arithmetic. Jubilant is continuing operations.',
    'Inputs derive from filed reports using published closing-balance and as-filed/reclassified conventions; they are not live valuations.']},indent=2))
if __name__=='__main__':main()
