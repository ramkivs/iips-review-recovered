"""Independently recompute Asian Paints capital ratios from consolidated statement subtotals.
Arithmetic check only: W07 component interpretation, estimates and source admissibility are not certified.
"""
import json,re
from decimal import Decimal,localcontext
from consumer_record_audit_filing_check import ROOT,H,REVIEW,REVIEW_PIN,POOL_PIN,get,row
from consumer_record_audit_split_pages import SOURCES,read_year
N=r'([\d,]+\.\d{2})'

def two_lines(text,label,note):
 pattern=re.compile(label+r'\s+'+str(note)+r'\s+'+N+r'\s+'+N,re.I);hits=[]
 for line in text.splitlines():
  for m in pattern.finditer(line):hits.append({'current':Decimal(m.group(1).replace(',','')),'prior':Decimal(m.group(2).replace(',','')),'line':line.strip()})
 if len(hits)!=2:raise ValueError('Expected current and noncurrent rows for '+label+'; got '+str(len(hits)))
 return hits

def main():
 review=get(ROOT,REVIEW,REVIEW_PIN);pool=get(ROOT,H/'reviews/consumer_asian_capital_pool.review.json',POOL_PIN)
 docs={d['ref']:d for d in review['documents']};results=[]
 for fy,ref,pnlpage in SOURCES['ASIAN_PAINTS'][-2:]:
  doc=docs[ref];bs=222 if fy=='FY2024-25' else 232;note=15 if fy=='FY2024-25' else 16;lease=note+1
  text=next(p['text'] for p in doc['extractedPages'] if p['pdfPage']==bs);pnl=next(p['text'] for p in doc['extractedPages'] if p['pdfPage']==pnlpage)
  if 'consolidated' not in text.lower():raise ValueError('Scope missing')
  borrow=two_lines(text,'borrowings',note);leases=two_lines(text,'lease liabilities',lease)
  # In these split-page extractions the current section is on the right and appears first.
  # The non-current section is on the left and appears second; labels and full lines are preserved.
  current,long=borrow;lease_current,lease_long=leases
  equity=row(text,r'equity attributable to owners of the company',False);nci=row(text,r'non-controlling interests',True)
  cash=row(text,r'cash and cash equivalents',True);tax=row(pnl,r'total tax expense',False)
  annual=read_year(doc,pnlpage,'ASIAN_PAINTS',fy)['values']
  vals={'currentBorrowings':current['current'],'longTermBorrowings':long['current'],
        'currentLease':lease_current['current'],'longTermLease':lease_long['current'],
        'totalEquity':equity['current']+nci['current'],'cash':cash['current'],
        'pbt':annual['pbt'],'finance':annual['finance'],'da':annual['da'],'tax':tax['current']}
  with localcontext() as ctx:
   ctx.prec=28;gross=sum(vals[k] for k in ('currentBorrowings','longTermBorrowings','currentLease','longTermLease'))
   ebitda=vals['pbt']+vals['finance']+vals['da'];capital=vals['totalEquity']+gross-vals['cash']
   measured={'debtEbitda':gross/ebitda,'roic':Decimal(100)*(vals['pbt']+vals['finance'])*(Decimal(1)-vals['tax']/vals['pbt'])/capital}
   candidate=next(r for r in pool['observations'] if r['issuer']=='ASIAN_PAINTS' and r['fiscalYear']==fy);checks=[]
   for field,value in measured.items():
    delta=abs(value-Decimal(str(candidate['metrics'][field])));checks.append({'field':field,'calculated':str(value),'candidate':candidate['metrics'][field],'absoluteDelta':str(delta),'match':delta<Decimal('0.0000000001')})
   results.append({'recordId':candidate['recordId'],'ref':ref,'sha256':doc['sha256'],'balanceSheetPage':bs,'profitLossPage':pnlpage,
    'terms':{k:str(v) for k,v in vals.items()},'sourceLines':{'currentBorrowings':current['line'],'longTermBorrowings':long['line'],
    'currentLease':lease_current['line'],'longTermLease':lease_long['line'],'equity':equity['sourceLine'],'nci':nci['sourceLine'],
    'cash':cash['sourceLine'],'tax':tax['sourceLine']},'checks':checks})
 print(json.dumps({'schema':'consumer-asian-capital-statement-check/1','status':'ARITHMETIC_AND_STATEMENT_SUBTOTALS_ONLY',
  'matches':sum(c['match'] for r in results for c in r['checks']),'checks':sum(len(r['checks']) for r in results),
  'results':results,'fullyAuditedRecords':0,'gateCounted':False,
  'limitations':['This checks statement subtotals, not an independent verification of the W07 maturity decomposition or all notes.',
   'No dash is converted to zero; source or scope judgment is not replaced by the arithmetic equality.',
   'Only PDF page extracts, not original PDF bytes, were independently read in Arena.',
   'Classification, source timing, estimates, all record inputs and outputs remain to be independently audited.']},indent=2))
if __name__=='__main__':main()
