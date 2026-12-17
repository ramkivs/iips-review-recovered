"""Independent Decimal check of the already-staged Emami valuation lead; no candidate admission."""
import csv,hashlib,io,json,re
from decimal import Decimal,localcontext
from pathlib import Path
ROOT=Path(__file__).resolve().parent.parent
H=ROOT/'handoff/consumer-e06-2026-12-13';R=H/'reviews'
PINS={'consumer_valuation_results.review.json':'f28b27c1d721138a6f9a34ca9f078ee3a1337285e89157f0379bc8041be84c19',
 'consumer_staged_focused_pages.review.json':'fc2e95e093307bac502c7df13de2f9b0ac12a7041a5aedc87ac80977a88e99ee',
 'BhavCopy_BSE_CM_0_0_0_20250530_F_0000.CSV':'137805182c93cab13501b12fe27156daa733744c794c2179eb1cefa4684b9f99',
 'consumer_asian_capital_pool.review.json':'c1f654fd587a15a4bc2d1c985be4d6f735434a76f14e023673a505a90ae91536'}
def load(name):
 b=(R/name).read_bytes()
 if hashlib.sha256(b).hexdigest()!=PINS[name]:raise ValueError('Input pin mismatch: '+name)
 return b

def only_page(documents,ref,page):
 ds=[d for d in documents if d.get('ref')==ref]
 if len(ds)!=1:raise ValueError('Missing/ambiguous document')
 ps=[p for p in ds[0]['extractedPages'] if p['pdfPage']==page]
 if len(ps)!=1:raise ValueError('Missing/ambiguous page')
 return ds[0],ps[0]['text']

def parse_filing(results,cover):
 if not re.search(r'AUDITED CONSOLIDATED FINANCIAL RESULTS FOR THE QUARTER AND YEAR ENDED MARCH 31, 2025',results,re.I) or not re.search(r'₹\s*in\s+Lacs',results,re.I):raise ValueError('Scope/period/unit missing')
 if not re.search(r'Quarter Ended\s+Year Ended\s+31\.03\.2025\s+31\.12\.2024\s+31\.03\.2024\s+31\.03\.2025\s+31\.03\.2024',results,re.I):raise ValueError('Unexpected financial column sequence')
 block=re.search(r'Profit attributable to\s*:\s*\n\s*a\)\s*Equityholders of the parent\s+([^\n]+)',results,re.I)
 if not block:raise ValueError('Owners profit row missing')
 nums=re.findall(r'(?<![\w.])[\d,]+(?:\.\d+)?',block.group(1))
 if len(nums)!=5:raise ValueError('Unexpected owners profit columns')
 owners=Decimal(nums[3].replace(',',''))
 cap=re.search(r'Paid\s*-\s*up Equity Share Capital \(Face Value\s*-\s*Re 1/- per Share\)\s+([^\n]+)',results,re.I)
 if not cap:raise ValueError('Share capital row missing')
 caps=re.findall(r'[\d,]+(?:\.\d+)?',cap.group(1))
 if len(caps)<4:raise ValueError('Unexpected share capital columns')
 shares=Decimal(caps[3].replace(',',''))*100000
 if not re.search(r'Date:\s*16th May,\s*2025',cover,re.I) or not re.search(r'Consolidated Audited Financial Results',cover,re.I):raise ValueError('Dated consolidated release cover missing')
 match=re.search(r'of Re\.\s*1/- each\) on\s*([\d,]+)\s*equity shares',cover,re.I)
 if not match or Decimal(match.group(1).replace(',',''))!=shares:raise ValueError('Release share count mismatch')
 return {'ownersEarningsLakh':owners,'shares':shares,'profitRow':block.group(0),'capitalRow':cap.group(0)}

def market(rows,isin,scrip,symbol):
 selected=[r for r in rows if r['ISIN']==isin]
 if len(selected)!=1:raise ValueError('Missing/ambiguous ISIN')
 r=selected[0]
 for k,v in {'TradDt':'2025-05-30','BizDt':'2025-05-30','Src':'BSE','Sgmt':'CM','FinInstrmTp':'STK','FinInstrmId':scrip,'TckrSymb':symbol}.items():
  if r[k]!=v:raise ValueError('Market identity mismatch '+k)
 price=Decimal(r['ClsPric'])
 if price<=0:raise ValueError('Invalid price')
 return price

def main():
 results=json.loads(load('consumer_valuation_results.review.json'));focused=json.loads(load('consumer_staged_focused_pages.review.json'));pool=json.loads(load('consumer_asian_capital_pool.review.json'))
 ref='docs/EMAMI/FY2024-25/RESULTS_RELEASE/emami-fr-q4-2024-25.pdf'
 d,statement=only_page(results['documents'],ref,13);coverdoc,cover=only_page(focused['documents'],ref,1)
 if d['sha256']!=coverdoc['sha256'] or d['sha256']!='1deb2a63fbf0b0ee8b9c36791a27f585be0d6a71b5c3b65c0c6897a70e571641':raise ValueError('Filing pin mismatch')
 inputs=parse_filing(statement,cover)
 rows=list(csv.DictReader(io.StringIO(load('BhavCopy_BSE_CM_0_0_0_20250530_F_0000.CSV').decode('utf-8-sig'))))
 price=market(rows,'INE548C01032','531162','EMAMILTD')
 hul=next(o for o in pool['observations'] if o['recordId']=='sector.consumer:HINDUSTAN_UNILEVER:2025-03-31')
 with localcontext() as ctx:
  ctx.prec=30;value=price*inputs['shares']/(inputs['ownersEarningsLakh']*100000)
  if abs(value-Decimal('31.617374'))>Decimal('0.0000005'):raise ValueError('Unexpected Emami valuation')
  if not value<32<Decimal(str(hul['metrics']['peRatio'])):raise ValueError('No candidate threshold crossing')
 print(json.dumps({'schema':'consumer-emami-pe-crosscheck/1','status':'PROVISIONAL_NOT_ADMITTED',
 'source':{'ref':ref,'sourcePdfSha256':d['sha256'],'coverPdfPage':1,'statementPdfPage':13,
 'printedProfitRow':inputs['profitRow'],'printedCapitalRow':inputs['capitalRow']},
 'emami':{'periodEnd':'2025-03-31','documentDate':'2025-05-16','priceDate':'2025-05-30','priceINR':str(price),
 'closingShares':str(inputs['shares']),'ownersEarningsINRLakh':str(inputs['ownersEarningsLakh']),
 'peDecimal':str(value),'peToSixDecimals':str(value.quantize(Decimal('.000001')))},
 'hulFY25CandidatePe':hul['metrics']['peRatio'],'threshold':32,'candidateBothSides':True,
 'admittedCrossing':False,'gateCounted':False,'independentRecordAuditComplete':False,
 'limitations':['Emami is not a selected or admitted member of the 14-record pool.',
 'Reported PDF hashes and extracts were supplied by the Windows operator; original PDFs were not re-read here.',
 'An issuer document date is not independently verified exchange dissemination; share action coverage, Consumer classification and full record source audit remain open.',
 'The timely release reports whole lakhs; later annual-report precision is not backdated. Issuer-disclosed rounding is not automatically an estimate; actual interpretation must be recorded.',
 'A V-09 crossing cannot count until both records and both values are admitted and the selected dataset and audit are bound.']},indent=2))
if __name__=='__main__':main()
