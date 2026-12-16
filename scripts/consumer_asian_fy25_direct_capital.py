"""Reconcile Asian Paints FY25 debt components with original statements/notes."""
import json,re
from decimal import Decimal,localcontext
from consumer_corrected_sample_pdf_audit import H,COMMIT,load_pinned,source,row
PIN='e02f38c410021f73c9390a43ee60e75dc24b4ed01ee3412ee0d75dc22f8870d7'
PREFIX='docs/ASIAN_PAINTS/FY2024-25/ANNUAL_REPORT/'
def must(text,pat):
 m=re.search(pat,text,re.I)
 if not m:raise ValueError('Missing or changed issuer note: '+pat)
 return m.group(0)
def build(inv):
 bs,bsref=source(inv,PREFIX,222);pl,plref=source(inv,PREFIX,223,'left');longnote,longref=source(inv,PREFIX,246);currentnote,currref=source(inv,PREFIX,248)
 if 'consolidated balance sheet' not in bs.lower() or 'consolidated statement of profit and loss' not in pl.lower():raise ValueError('Consolidated source missing')
 def pair(label,note):
  matches=list(re.finditer(label+r'\s+'+str(note)+r'\s+([\d,.]+)\s+([\d,.]+)',bs,re.I))
  if len(matches)!=2:raise ValueError('Ambiguous current/non-current '+label)
  return [Decimal(x.group(1).replace(',','')) for x in matches]
 long,cur=pair('Borrowings',15);longlease,curlease=pair('Lease Liabilities',16)
 # The current-note total explicitly incorporates current maturities; no dash is interpreted as zero.
 current=must(currentnote,r'Current maturities of Long term borrowings Secured 15\.90 21\.37 Unsecured - 10\.43 Total 604\.13 1,052\.76')
 longtext=must(longnote,r'Current maturities of Long term borrowings Secured - - \(15\.90\) \(21\.37\) Unsecured - - - \(10\.43\) Total 259\.62 54\.38 - -')
 lease=must(currentnote,r'Lease liabilities 1,123\.30 1,095\.29 303\.24 271\.95 Total 1,123\.30 1,095\.29 303\.24 271\.95')
 maturity=Decimal('15.90');short=cur-maturity
 if cur!=Decimal('604.13') or long!=Decimal('259.62') or longlease!=Decimal('1123.30') or curlease!=Decimal('303.24') or short!=Decimal('588.23'):raise ValueError('Balance and note mismatch')
 eq=row(bs,r'Equity attributable to owners of the Company')[0]+row(bs,r'Non-Controlling Interests',14)[0]
 cash=row(bs,r'Cash and Cash Equivalents','8A')[0];pbt=row(pl,r'PROFIT BEFORE TAX')[0];finance=row(pl,r'Finance Costs',27)[0];da=row(pl,r'Depreciation and Amortisation Expense',28)[0];tax=row(pl,r'Total tax expense')[0]
 with localcontext() as c:
  c.prec=28;leases=longlease+curlease;gross=short+maturity+long+leases;ebitda=pbt+finance+da;invested=eq+gross-cash
  debt=gross/ebitda;roic=100*(pbt+finance)*(1-tax/pbt)/invested
 return {'schema':'consumer-asian-fy25-direct-capital/1','status':'SOURCE_RECONCILED_NOT_RECORD_ADMISSION','evidenceCommit':COMMIT,
  'recordId':'sector.consumer:ASIAN_PAINTS:2025-03-31','periodEnd':'2025-03-31','sourcePages':[bsref,plref,longref,currref],
  'components':{k:str(v) for k,v in {'shortTermBorrowings':short,'currentMaturities':maturity,'nonCurrentBorrowings':long,'leaseLiabilities':leases,
   'cash':cash,'equity':eq,'pbt':pbt,'finance':finance,'depreciation':da,'tax':tax,'grossDebt':gross,'ebitda':ebitda,'investedCapital':invested}.items()},
  'debtEbitda':str(debt),'roic':str(roic),'issuerNoteEvidence':{'current':current,'nonCurrentReclassification':longtext,'leases':lease},
  'findings':['Current borrowing 604.13 includes 15.90 current maturities; short-term remainder 588.23 excludes them, avoiding double counting.',
   'The 259.62 non-current total is after removal of the 15.90 current maturity; the notes show its reclassification.',
   'Current and non-current lease amounts sum to 1426.54; all figures are consolidated at the same instant.'],
  'gateCounted':False,'frozen':False,'recordAuditComplete':False,
  'limitations':['No whole-record admission, publication-timing decision, full lookback completeness or dataset-level no-estimate audit is asserted.',
   'Short-term amount is the current borrowing total less identified current maturities, not a separately labelled total in the financial statement.']}
def main():print(json.dumps(build(load_pinned(H/'consumer-source-inventory.json',PIN)),indent=2))
if __name__=='__main__':main()
