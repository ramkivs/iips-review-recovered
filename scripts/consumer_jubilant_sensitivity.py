"""Read-only sensitivity on pinned Jubilant evidence. Never emits a seal or gate result."""
import hashlib,json,sys
from decimal import Decimal as D
from pathlib import Path
from consumer_jubilant_capital import load,reconcile

DETAIL='f2b795ab802f9cc364d65c0a3389284b186ca1293818c668ee19ea49db620108'
CAPITAL='8fe5077d39865b7639d107c82d11e0b41971a83ed2d6dd1dc6a10571ab0806eb'

def read(folder,name,pin):
 data=(folder/name).read_bytes()
 if hashlib.sha256(data).hexdigest()!=pin:raise ValueError('Unexpected bytes: '+name)
 return json.loads(data)

def replay(folder):
 record,probe=load(folder)
 original=reconcile(probe)
 capital=read(folder,'consumer_jubilant_capital.review.json',CAPITAL)
 detail=read(folder,'consumer_jubilant_scope_detail.review.json',DETAIL)
 for k in ('longTerm','shortTermExMaturities','currentMaturities','leases','grossDebt','equity','cash','pbtContinuing','taxContinuing','finance','da','ebitdaContinuing','investedCapital','heldAssets','heldLiabilities','discontinuedLoss'):
  if D(capital[k])!=original[k]:raise ValueError('Capital replay mismatch: '+k)
 if capital['recordId']!=record['recordId'] or detail['recordId']!=record['recordId'] or capital['sha256']!=record['sha256'] or detail['sha256']!=record['sha256'] or detail['priorPin']!=CAPITAL:raise ValueError('Source linkage changed')
 def row(page,side,n):
  matches=[r for r in detail['rows'] if (r['pdfPage'],r['panel'],r['row'])==(page,side,n)]
  if len(matches)!=1:raise ValueError('Missing source row')
  return matches[0]
 overdraft=row(94,'right',34)
 if 'overdraft' not in overdraft['tags'] or len(overdraft['cells'])!=2 or overdraft['cells'][0][1]!='38.27' or overdraft['cells'][1][1]!='-':raise ValueError('Overdraft lead changed')
 for page,side,n,tag,token in [(106,'right',44,'tradePayables','362.02'),(106,'right',45,'provision','80.14'),(106,'right',46,'liabilityClass','235.75'),(107,'left',7,'otherExpense','149.53')]:
  x=row(page,side,n)
  if tag not in x['tags'] or not any(c[1]==token for c in x['cells']):raise ValueError('Held-for-sale trace changed')
 pbt=original['pbtContinuing'];finance=original['finance'];tax=original['taxContinuing'];debt=original['grossDebt'];ebitda=original['ebitdaContinuing'];eq=original['equity'];cash=original['cash'];loss=original['discontinuedLoss'];book=D('38.27')
 scenarios=[]
 for book_added in (False,True):
  for loss_added in (False,True):
   # The loss-adjusted case is an arithmetic proxy, not a fully established total EBITDA.
   pd=pbt+(loss if loss_added else D(0));ed=ebitda+(loss if loss_added else D(0));dd=debt+(book if book_added else D(0));ic=eq+dd-cash
   if min(pd,ed,ic)<=0 or not D(0)<=tax<=pd:raise ValueError('Invalid base')
   scenarios.append(dict(bookOverdraftAdded=book_added,includeDiscontinuedLossProxy=loss_added,
     grossDebtMn=str(dd),ebitdaMn=str(ed),pbtMn=str(pd),taxMn=str(tax),investedCapitalMn=str(ic),
     debtEbitda=str(round(dd/ed,6)),roicPct=str(round(100*(pd+finance)*(1-tax/pd)/ic,6))))
 return dict(schema='consumer-jubilant-sensitivity/1',recordId=record['recordId'],sha256=record['sha256'],
   status='SENSITIVITY_ONLY',gateCounted=False,certified=False,scenarios=scenarios,
   caveats=['Book-overdraft classification unresolved.','Discontinued-loss adjustment is an illustrative proxy, not established total EBITDA or audited scope alignment.',
   'Held-for-sale other current liabilities are not disaggregated; balance-sheet and earnings scope remain unresolved.',
   'No score, supplement, freeze or gate inputs generated.'])

if __name__=='__main__':
 print(json.dumps(replay(Path(sys.argv[1] if len(sys.argv)>1 else Path.home()/'Downloads')),indent=2))
