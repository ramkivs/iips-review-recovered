"""Re-derive corrected candidate sample's P&L metrics from evidence-branch PDF bytes."""
import csv,hashlib,io,json,re,subprocess
from decimal import Decimal,localcontext
from pathlib import Path
import pymupdf
ROOT=Path(__file__).resolve().parent.parent;H=ROOT/'handoff/consumer-e06-2026-12-13';COMMIT='b7359b0b09c171a611e42b9604bf33d41b7528a3'
def load_pinned(path,pin):
 b=path.read_bytes()
 if hashlib.sha256(b).hexdigest()!=pin:raise ValueError('Pinned file changed '+path.name)
 return json.loads(b)
def source(inv,prefix,page,side=None):
 matches=[r for r in inv['records'] if r['ref'].startswith(prefix) and r['ref'].endswith('.pdf')]
 if len(matches)!=1:raise ValueError('Ambiguous source '+prefix)
 item=matches[0];b=subprocess.run(['git','show',COMMIT+':evidence/consumer-e06-source-archive/'+item['ref']],cwd=ROOT,check=True,stdout=subprocess.PIPE).stdout
 if hashlib.sha256(b).hexdigest()!=item['expectedSha256']:raise ValueError('Source hash changed '+item['ref'])
 doc=pymupdf.open(stream=b,filetype='pdf');p=doc[page-1];clip=None
 if side=='left':clip=pymupdf.Rect(0,0,p.rect.width/2,p.rect.height)
 if side=='right':clip=pymupdf.Rect(p.rect.width/2,0,p.rect.width,p.rect.height)
 text=' '.join(p.get_text(clip=clip).split());doc.close()
 return text,{'ref':item['ref'],'sha256':item['expectedSha256'],'pdfPage':page,'panel':side or 'full'}
def row(t,label,note=None):
 num=r'([\d,]+(?:\.\d+)?)';pat=label+r'\s+'+(re.escape(str(note))+r'\s+' if note is not None else '')+num+r'\s+'+num
 matches=list(re.finditer(pat,t,re.I))
 if len(matches)!=1:raise ValueError(f'Missing/ambiguous row {label}: {len(matches)}')
 return tuple(Decimal(v.replace(',','')) for v in matches[0].groups())
def normal(t,revnote,fin,dep):
 return {'revenue':row(t,r'Revenue from operations',revnote),'finance':row(t,r'Finance costs',fin),
 'depreciation':row(t,r'Depreciation and amorti[sz]ation expense',dep),'pbt':row(t,r'Profit before tax')}
def main():
 inv=load_pinned(H/'consumer-source-inventory.json','e02f38c410021f73c9390a43ee60e75dc24b4ed01ee3412ee0d75dc22f8870d7')
 candidate=load_pinned(H/'hul-fy25-corrected-local/consumer_corrected_pool_candidate.json','3ac60d13951a048eb75090e32f3fcd7d56f25b5ec25cb236190d2a0be9c16471')
 if candidate['gateCounted'] or candidate['frozen'] or candidate['independentAuditComplete']:raise ValueError('Unexpected candidate status')
 sample={s['recordId'] for s in candidate['sample']}
 expected={'sector.consumer:ASIAN_PAINTS:2025-03-31','sector.consumer:HINDUSTAN_UNILEVER:2025-03-31',
 'sector.consumer:MARICO:2025-03-31','sector.consumer:NESTLE_INDIA:2025-03-31'}
 if sample!=expected:raise ValueError('Sample changed')
 history={};refs=[];asian25text=None
 for fy,pn,notes in [('FY2022-23',191,('23A','28','29')),('FY2023-24',210,('22A','27','28')),('FY2024-25',223,('22A','27','28'))]:
  t,ref=source(inv,'docs/ASIAN_PAINTS/'+fy+'/ANNUAL_REPORT/',pn,'left');refs.append(ref)
  if 'consolidated statement of profit and loss' not in t.lower():raise ValueError('Asian P&L scope missing')
  if fy=='FY2024-25':asian25text=t
  products=row(t,r'Revenue from Sale of Products',notes[0]);services=row(t,r'Revenue from Sale of Services',notes[0]);other=row(t,r'Other Operating Revenue',notes[0])
  history.setdefault('ASIAN_PAINTS',[]).append({'revenue':tuple(sum(x) for x in zip(products,services,other)),
   'finance':row(t,r'Finance Costs',notes[1]),'depreciation':row(t,r'Depreciation and Amortisation Expense',notes[2]),'pbt':row(t,r'PROFIT BEFORE TAX')})
 for fy,pn,root in [('FY2022-23',149,'docs'),('FY2023-24',174,'corrections'),('FY2024-25',171,'corrections')]:
  t,ref=source(inv,root+'/MARICO/'+fy+'/ANNUAL_REPORT/',pn,'right');refs.append(ref)
  if 'consolidated statement of profit and loss' not in t.lower():raise ValueError('Marico P&L scope missing')
  history.setdefault('MARICO',[]).append(normal(t,19,25,23))
 h24,ref=source(inv,'docs/HINDUSTAN_UNILEVER/FY2023-24/ANNUAL_REPORT/',179);refs.append(ref)
 h25,ref=source(inv,'docs/HINDUSTAN_UNILEVER/FY2024-25/ANNUAL_REPORT/',370);refs.append(ref)
 if 'reclassified the comparative information for discontinued operation on the same basis' not in h24.lower():raise ValueError('Restatement note missing')
 h24rows=normal(h24,27,33,34);h25rows=normal(h25,27,33,34)
 if any(h24rows[k][0]!=h25rows[k][1] for k in h24rows):raise ValueError('HUL FY24 comparative mismatch')
 # FY23 is the FY24 consolidated statement's reclassified comparative, not the FY23 as-filed continuing PBT.
 h23rows={k:(v[1],Decimal(0)) for k,v in h24rows.items()};history['HINDUSTAN_UNILEVER']=[h23rows,h24rows,h25rows]
 t,ref=source(inv,'docs/NESTLE_INDIA/FY2024-25/ANNUAL_REPORT/',127);refs.append(ref)
 if not re.search('consolidated statement of profit and loss',t,re.I):raise ValueError('Nestle scope missing')
 history['NESTLE_INDIA']=[{'revenue':row(t,r'Revenue from operations'),'finance':row(t,r'Finance costs \(including interest cost on employee benefit plans\)',29),
  'depreciation':row(t,r'Depreciation and amortisation expense',30),'pbt':row(t,r'PROFIT BEFORE TAX \(E-F\)')}]
 bs,ref=source(inv,'docs/ASIAN_PAINTS/FY2024-25/ANNUAL_REPORT/',222);refs.append(ref)
 notes,ref=source(inv,'docs/ASIAN_PAINTS/FY2024-25/ANNUAL_REPORT/',248);refs.append(ref)
 if 'consolidated balance sheet' not in bs.lower():raise ValueError('Asian balance sheet scope missing')
 borrows=list(re.finditer(r'Borrowings 15 ([\d,.]+) ([\d,.]+)',bs,re.I));leases=list(re.finditer(r'Lease Liabilities 16 ([\d,.]+) ([\d,.]+)',bs,re.I))
 if len(borrows)!=2 or len(leases)!=2:raise ValueError('Asian current/noncurrent split unclear')
 d=lambda x:Decimal(x.replace(',',''))
 longterm,current=[d(m.group(1)) for m in borrows];leaselong,leasecommon=[d(m.group(1)) for m in leases]
 if not re.search(r'Current maturities of Long term borrowings Secured 15\.90 21\.37 Unsecured - 10\.43 Total 604\.13 1,052\.76',notes,re.I):raise ValueError('Current maturities reconciliation missing')
 equity=row(bs,r'Equity attributable to owners of the Company')[0]+row(bs,r'Non-Controlling Interests',14)[0]
 cash=row(bs,r'Cash and Cash Equivalents','8A')[0];tax=row(asian25text,r'Total tax expense')[0]
 prof,ref=source(inv,'docs/HINDUSTAN_UNILEVER/FY2024-25/ANNUAL_REPORT/',371);refs.append(ref)
 sharespage,ref=source(inv,'docs/HINDUSTAN_UNILEVER/FY2024-25/ANNUAL_REPORT/',398);refs.append(ref)
 profit=row(prof,r'Profit attributable to: Owners of the Company')[0]
 sharesmatch=re.search(r'Issued, subscribed and fully paid up\s+([\d,]+)\s+\(31st March, 2024:',sharespage,re.I)
 if not sharesmatch:raise ValueError('HUL issued shares not found')
 shares=d(sharesmatch.group(1));csvbytes=(H/'reviews/BhavCopy_BSE_CM_0_0_0_20250530_F_0000.CSV').read_bytes()
 if hashlib.sha256(csvbytes).hexdigest()!='137805182c93cab13501b12fe27156daa733744c794c2179eb1cefa4684b9f99':raise ValueError('BSE file pin mismatch')
 prices=[r for r in csv.DictReader(io.StringIO(csvbytes.decode('utf-8-sig'))) if r['ISIN']=='INE030A01027']
 if len(prices)!=1 or prices[0]['TradDt']!='2025-05-30' or prices[0]['FinInstrmId']!='500696':raise ValueError('HUL price identity mismatch')
 price=Decimal(prices[0]['ClsPric'])
 def margin(x):return (x['pbt'][0]+x['finance'][0]+x['depreciation'][0])/x['revenue'][0]
 def resilience(rows):
  m=[margin(r) for r in rows];mean=sum(m)/len(m);return max(Decimal(0),min(Decimal(1),1-(sum((x-mean)**2 for x in m)/len(m)).sqrt()/mean))
 results=[]
 with localcontext() as c:
  c.prec=28
  for issuer,rows in history.items():
   record=next(r for r in candidate['observations'] if r['issuer']==issuer and r['fiscalYear']=='FY2024-25')
   vals={'ebitdaMargin':100*margin(rows[-1])}
   if len(rows)>1:vals.update({'revenueGrowth':100*(rows[-1]['revenue'][0]-rows[-1]['revenue'][1])/rows[-1]['revenue'][1], 'marginResilience':resilience(rows)})
   if issuer=='ASIAN_PAINTS':
    gross=longterm+current+leaselong+leasecommon;pbt=rows[-1]['pbt'][0];finance=rows[-1]['finance'][0];ebitda=pbt+finance+rows[-1]['depreciation'][0]
    vals.update({'debtEbitda':gross/ebitda,'roic':100*(pbt+finance)*(1-tax/pbt)/(equity+gross-cash)})
   if issuer=='HINDUSTAN_UNILEVER':vals['peRatio']=(price*shares/Decimal('10000000')/profit).quantize(Decimal('0.000001'))
   for field,value in vals.items():
    recorded=Decimal(str(record['metrics'][field]));delta=abs(value-recorded)
    if delta>Decimal('1e-10'):raise ValueError(f'Mismatch {issuer} {field}: {value} vs {recorded}')
    results.append({'recordId':record['recordId'],'field':field,'sourceValue':str(value),'candidateValue':str(recorded),'delta':str(delta),'result':'CONDITIONAL_SOURCE_ARITHMETIC_MATCH' if field in ('debtEbitda','roic','peRatio') else 'PDF_ROW_ARITHMETIC_MATCH'})
 outstanding=[{'recordId':r['recordId'],'field':field} for r in candidate['observations'] if r['recordId'] in sample for field in r['metrics'] if (r['recordId'],field) not in {(x['recordId'],x['field']) for x in results}]
 print(json.dumps({'schema':'consumer-corrected-sample-pdf-audit/1','status':'SOURCE_ROW_CHECKS_INCOMPLETE_NOT_AUDIT_PASS',
  'candidateDigest':candidate['candidateDigest'],'evidenceCommit':COMMIT,'sampleRecords':len(sample),'sampleMetricValues':len(results)+len(outstanding),
  'pdfArithmeticMatches':sum(x['result']=='PDF_ROW_ARITHMETIC_MATCH' for x in results),'conditionalArithmeticMatches':sum(x['result']=='CONDITIONAL_SOURCE_ARITHMETIC_MATCH' for x in results),'outstandingMetricChecks':outstanding,'sourcePages':refs,'checks':results,
  'independentRecordsAudited':0,'auditAgreementPercent':None,'gateCounted':False,'frozen':False,
  'limitations':['Arithmetic matches do not establish record source timing, classification, lookback completeness, estimate status or independent record audit.',
   'HUL restated FY23 comparative is used; admissibility and full lookback are not established.',
   'Asian debt/ROIC ratios match balance-sheet subtotals and maturity note; full W07 debt classification and interpretation require complete review.',
   'HUL P/E matches price, shares and owner earnings, but independent dissemination timing and complete share-action coverage remain unresolved.']},indent=2))
if __name__=='__main__':main()
