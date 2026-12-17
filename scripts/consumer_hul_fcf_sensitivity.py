"""Read-only illustrative FY25 HUL FCF yield; NOT a qualified valuation."""
import csv,hashlib,io,json,re
from decimal import Decimal
from consumer_lookback_sample_audit import H,I,pinned,pdf
CSV_SHA='137805182c93cab13501b12fe27156daa733744c794c2179eb1cefa4684b9f99'
def check():
 inv=pinned(H/'consumer-source-inventory.json',I)
 text,ref=pdf(inv,'docs/HINDUSTAN_UNILEVER/FY2024-25/ANNUAL_REPORT/',374)
 def amount(pattern):
  m=re.search(pattern,text,re.I)
  if not m:raise ValueError('Expected cash flow wording missing: '+pattern)
  return Decimal(m.group(1).replace(',',''))
 ocf=amount(r'Net cash flows generated from operating activities\s*-\s*\[A\]\s+([\d,]+)')
 ppe=amount(r'Purchase of property, plant and equipment\s+\(([\d,]+)\)')
 intangible=amount(r'Purchase of intangible assets\s+\(([\d,]+)\)')
 if (ocf,ppe,intangible)!=(Decimal(11886),Decimal(1254),Decimal(21)):raise ValueError('Unexpected audited values')
 share_text,share_ref=pdf(inv,'docs/HINDUSTAN_UNILEVER/FY2024-25/ANNUAL_REPORT/',398)
 if '2,34,95,91,262' not in share_text:raise ValueError('Issued share count not found')
 shares=Decimal('2349591262')
 raw=(H/'reviews/BhavCopy_BSE_CM_0_0_0_20250530_F_0000.CSV').read_bytes()
 if hashlib.sha256(raw).hexdigest()!=CSV_SHA:raise ValueError('Price file pin mismatch')
 rows=[r for r in csv.DictReader(io.StringIO(raw.decode('utf-8-sig'))) if r['ISIN']=='INE030A01027' and r['TradDt']=='2025-05-30' and r['Src']=='BSE' and r['FinInstrmTp']=='STK']
 if len(rows)!=1:raise ValueError('No unique HUL price row')
 price=Decimal(rows[0]['ClsPric']);capex=ppe+intangible;market_cap=price*shares/Decimal(10000000)
 if price!=Decimal('2349.35'):raise ValueError('Unexpected closing price')
 return {'recordId':'sector.consumer:HINDUSTAN_UNILEVER:2025-03-31','status':'ILLUSTRATIVE_NOT_QUALIFIED','currency':'INR','cashFlowUnits':'crore','operatingCashFlow':str(ocf),'ppePurchase':str(ppe),'intangiblePurchase':str(intangible),'assumedCapex':str(capex),'capexAssumption':'Cash purchases PPE plus intangibles, excludes sales proceeds and business acquisitions; this scope is an explicit proposal, not independently adjudicated universal capex policy.',
  'freeCashFlow':str(ocf-capex),'priceDate':'2025-05-30','closingPriceINR':str(price),'closingShares':str(shares),'marketCapCrore':str(market_cap),'yieldPercent':str((ocf-capex)*100/market_cap),'pdfSource':ref,'shareSource':share_ref,'priceFileSha256':CSV_SHA,
  'limitations':['No full qualification replay or independent audit of this new metric.','Pre-price report availability uses the accepted HUL timing rule and external corroboration; exact PDF byte identity with that release is not established.', 'Action-screen completeness unknown; subsequent share-count continuity is retrospective, not a complete corporate-action history.','Cash flows are consolidated as filed, not reclassified continuing-only.','30 May price is a historical diagnostic, not necessarily an admissible live price at the shared 4 December 2026 cutoff.']}
if __name__=='__main__':print(json.dumps(check(),indent=2))
