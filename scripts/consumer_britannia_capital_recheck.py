"""Decimal check of Britannia supplement arithmetic and recorded borrowing-note rows.
Recorded source terms remain provisional: no original PDFs, semantic audit or gate admission.
"""
import json
from decimal import Decimal,localcontext
import consumer_britannia_full_pnl_recheck as pnl
from consumer_record_audit_filing_check import ROOT,H,POOL_PIN,get

SUPPLEMENT_PINS={'FY2024-25':'7717e048fbbed7f944a12e813be9091dc6aca86baeb27c72a013ab72af1ff74b',
 'FY2025-26':'7c6fff6fa275ba653812b5bedd51b04624997a05733afc2336010d71aff4ec97'}
D=lambda x:Decimal(str(x))

def evaluate(pool,pnl_report,supplements):
 if pnl_report['poolSha256']!=POOL_PIN or pnl_report['gateCounted'] or pnl_report['sourcePdfBytesRead']:raise ValueError('Unexpected P&L report')
 out=[]
 for fy,year,x,total_row in [('FY2024-25',2025,'1067.8',38),('FY2025-26',2026,'1066.4',28)]:
  r=next(o for o in pool['observations'] if o['recordId']==f'sector.consumer:BRITANNIA:{year}-03-31')
  s=supplements[fy];p=s['parts'];note=s['borrowingsNote']
  if s['recordId']!=r['recordId'] or s['baseSeal']!=r['base'] or s['seal']['recordDigest']!=r['supplement'] or s['independentAudit']!='NOT_PERFORMED' or s['gateCounted']:
   raise ValueError('Supplement binding mismatch')
  def note_value(n):
   rows=[v for v in note['rows'] if v['row']==n]
   if len(rows)!=1:raise ValueError('Missing/duplicate note row')
   cells=[v for pos,v in rows[0]['cells'] if abs(D(pos)-D(x))<=D('2')]
   if len(cells)!=1:raise ValueError('Ambiguous note current column')
   return D(cells[0].replace(',',''))
  maturity=sum((note_value(n) for n in p['maturities']),D(0));short=sum((note_value(n) for n in p['short']),D(0))
  subtotal=note_value(total_row)
  if maturity!=D(p['currentMaturities']) or short!=D(p['shortTerm']) or maturity+short!=subtotal or subtotal!=D(p['subtotal']):
   raise ValueError('Borrowing decomposition mismatch')
  v=next(a for a in pnl_report['sourcePeriods'] if a['fiscalYear']==fy)['current']
  with localcontext() as ctx:
   ctx.prec=28;ebitda=D(v['pbt'])+D(v['financeCosts'])+D(v['depreciationAndAmortisation'])
   debt=D(s['longTerm'])+subtotal+D(s['leases']);capital=D(s['equity'])+debt-D(s['cash'])
   if D(v['pbt'])<=0 or capital<=0 or ebitda<=0:raise ValueError('Invalid denominator')
   if debt!=D(s['debt']) or capital!=D(s['capital']):raise ValueError('Debt/capital subtotal mismatch')
   vals={'debtEbitda':debt/ebitda,'roic':100*(D(v['pbt'])+D(v['financeCosts']))*(1-D(s['tax'])/D(v['pbt']))/capital}
   checks=[]
   for field,value in vals.items():
    delta=abs(value-D(r['metrics'][field]))
    if delta>D('1e-10'):raise ValueError('Capital metric mismatch '+field)
    checks.append({'field':field,'candidate':r['metrics'][field],'rederived':str(value),'absoluteDelta':str(delta),'status':'CONDITIONAL_SUPPLEMENT_ARITHMETIC_MATCH'})
  out.append({'recordId':r['recordId'],'notePage':note['pdfPage'],'maturity':str(maturity),'shortTerm':str(short),'currentBorrowing':str(subtotal),
   'grossDebt':str(debt),'capital':str(capital),'ebitda':str(ebitda),'checks':checks,
   'limitations':['Note cells and classifications are operator-extracted supplement data, not re-read PDF text.',
    'Current-maturity categories and source completeness remain conditional, including the FY26 unlabeled row; note arithmetic alone is not W07 validation.',
    'Long-term borrowings, leases, equity, cash, tax scope and time eligibility are not independently source-admitted.']})
 return {'schema':'consumer-britannia-capital-recheck/1','status':'CONDITIONAL_NOT_RECORD_AUDIT','poolSha256':POOL_PIN,
  'records':out,'metricComparisons':4,'independentRecordsAudited':0,'auditAgreementPercent':None,'sourcePdfBytesRead':False,'gateCounted':False,'frozen':False}

def main():
 source=get(ROOT,pnl.SOURCE,pnl.SOURCE_PIN);layout=get(ROOT,pnl.earlier.LAYOUT,pnl.earlier.LAYOUT_PIN);pool=get(ROOT,H/'reviews/consumer_asian_capital_pool.review.json',POOL_PIN)
 seals={fy:get(ROOT,H/f'reconstructed-pilot/BRITANNIA_{fy}/consumer_v3_local_seal.json',pin) for fy,(pin,_) in pnl.earlier.SEALS.items()}
 supplements={fy:get(ROOT,H/f'reconstructed-pilot/BRITANNIA_{fy}/consumer_v3_capital_supplement.json',pin) for fy,pin in SUPPLEMENT_PINS.items()}
 print(json.dumps(evaluate(pool,pnl.evaluate(source,layout,pool,seals),supplements),indent=2))
if __name__=='__main__':main()
