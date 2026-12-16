"""Read-only cross-statement Jubilant total-scope bridge. No scoring or seal."""
import hashlib,json,os,re
from decimal import Decimal as D
from pathlib import Path

PROBE_PIN='a96185f97f5f125ca6345e1e827b641971fd684438cacc725d3bcac221ffeb11'
CAPITAL_PIN='8fe5077d39865b7639d107c82d11e0b41971a83ed2d6dd1dc6a10571ab0806eb'
DETAIL_PIN='f2b795ab802f9cc364d65c0a3389284b186ca1293818c668ee19ea49db620108'
ID='sector.consumer:JUBILANT_FOODWORKS:2025-03-31'
SHA='35a92f90cd4c241df7b293dd851ff2d4f83026536533e57dccefab6be79aa82e'

def check(cond,msg):
 if not cond:raise ValueError(msg)
def read(path,pin):
 raw=path.read_bytes();check(hashlib.sha256(raw).hexdigest()==pin,'Original review required: '+path.name);return json.loads(raw)
def calc(probe,capital,detail):
 check(all(x['recordId']==ID and x['sha256']==SHA for x in (probe,capital,detail)),'Wrong identity')
 check(detail['priorPin']==CAPITAL_PIN and capital['probePin']==PROBE_PIN,'Broken review chain')
 evidence=[]
 def row(page,panel,num,labels=()):
  table,=[x for x in probe['tables'] if (x['pdfPage'],x['panel'])==(page,panel)]
  r,=[x for x in table['rows'] if x['row']==num]
  check(set(labels)<=set(r['labels']) and len(r['cells'])>=2,'Unexpected row labels/columns')
  vals=[]
  for x,token in r['cells'][-2:]:
   check(bool(re.fullmatch(r'\(?[\d,]+\.\d\d\)?',token)),'Numeric value missing')
   vals.append(D(token.replace(',','').replace('(','-').replace(')','')))
  evidence.append(dict(pdfPage=page,panel=panel,row=num,y=r['y'],cells=r['cells'],labels=r['labels']))
  return vals
 def detailrow(page,panel,num,labels,token):
  x,=[r for r in detail['rows'] if (r['pdfPage'],r['panel'],r['row'])==(page,panel,num)]
  check(set(labels)<=set(x['tags']) and any(t==token for _,t in x['cells']),'Unexpected detail row')
  return x
 pl_pbt=row(75,'right',24,['pbt']);pl_finance=row(75,'right',16,['finance']);pl_da=row(75,'right',17,['da'])
 tax=row(75,'right',28,['tax']);continuing=row(75,'right',29);loss=row(75,'right',30,['discontinued']);total_profit=row(75,'right',31,['pat'])
 cf_pbt=row(76,'left',9,['pbt','discontinued']);cf_da=row(76,'left',13,['da']);cf_finance=row(76,'left',17,['finance'])
 for i in (0,1):
  check(pl_pbt[i]-tax[i]==continuing[i] and continuing[i]+loss[i]==total_profit[i],'P&L bridge mismatch')
  check(pl_pbt[i]+loss[i]==cf_pbt[i] and cf_pbt[i]-total_profit[i]==tax[i],'Total PBT/tax bridge mismatch')
  check(pl_finance[i]==cf_finance[i] and pl_da[i]==cf_da[i],'Cash flow adjustments differ')
 check(pl_pbt[0]==D(capital['pbtContinuing']) and loss[0]==D(capital['discontinuedLoss']),'Capital bridge changed')
 # Directly reported classifications, not a conclusion that every held-for-sale
 # liability is non-debt. Book overdraft's treatment is kept as two scenarios.
 book=detailrow(94,'right',34,['overdraft'],'38.27')
 category=detailrow(106,'right',46,['liabilityClass'],'235.75')
 note_loss=detailrow(107,'left',7,['otherExpense'],'149.53')
 debt=D(capital['grossDebt']);equity=D(capital['equity']);cash=D(capital['cash']);ebitda=cf_pbt[0]+cf_finance[0]+cf_da[0]
 check(cf_pbt[0]>0 and D(0)<=tax[0]<=cf_pbt[0] and ebitda>0,'Invalid base')
 scenarios=[]
 for add in (False,True):
  d=debt+(D('38.27') if add else D(0));invested=equity+d-cash
  check(invested>0,'Invalid capital')
  scenarios.append(dict(bookOverdraftIncluded=add,grossDebtMn=str(d),investedCapitalMn=str(invested),
   debtEbitda=str(round(d/ebitda,6)),roicPct=str(round(100*(cf_pbt[0]+cf_finance[0])*(1-tax[0]/cf_pbt[0])/invested,6))))
 return dict(schema='consumer-jubilant-total-scope/1',recordId=ID,sha256=SHA,status='SCOPE_AND_DEBT_REVIEW_REQUIRED',
  gateCounted=False,certified=False,sourceUnit='INR_MILLIONS',totalPbt=str(cf_pbt[0]),totalProfit=str(total_profit[0]),
  totalTaxReconciled=str(tax[0]),cashFlowFinanceAdjustment=str(cf_finance[0]),cashFlowDAAdjustment=str(cf_da[0]),
  ebitdaProxyFromCashFlow=str(ebitda),scenarioOnly=scenarios,evidence=evidence,otherEvidence=[book,category,note_loss],
  caveats=['Cash-flow finance and depreciation adjustments match P&L; whether they satisfy canonical total EBITDA requires source interpretation.',
   'Book overdraft treatment is unresolved; held-for-sale other current liabilities are not disaggregated.',
   'Neither scenario is a scored metric, supplement, independent audit, freeze or gate input.'])

def main():
 import pymupdf
 folder=Path.home()/'Downloads';p=read(folder/'consumer_coverage_probe.review.json',PROBE_PIN)
 c=read(folder/'consumer_jubilant_capital.review.json',CAPITAL_PIN);d=read(folder/'consumer_jubilant_scope_detail.review.json',DETAIL_PIN)
 probe,=[r for r in p['capitalProbes'] if r['recordId']==ID];r,=[r for r in p['crosswalk'] if r['recordId']==ID]
 out=folder/'consumer_jubilant_total_scope.review.json';root=Path(os.environ['IIPS_EVIDENCE_ARCHIVE_DIR']).resolve(strict=True)
 check(not out.exists() and not out.resolve().is_relative_to(root.parent),'Existing or unsafe output')
 area,rel=r['ref'].split('/',1);path=(root/rel).resolve(strict=True);check(area=='docs' and path.is_relative_to(root),'Unsafe source')
 raw=path.read_bytes();check(hashlib.sha256(raw).hexdigest()==SHA and len(raw)==30501976,'Changed PDF')
 result=calc(probe,c,d)
 with pymupdf.open(stream=raw,filetype='pdf') as pdf:
  check(len(pdf)==151,'Unexpected page count')
  # Freshly match the numerical lines to PDF coordinates, independently of the JSON arithmetic.
  for item in result['evidence']:
   pg=pdf[item['pdfPage']-1];bands=[]
   for w in sorted(pg.get_text('words'),key=lambda w:w[3]):
    if (w[0]<pg.rect.width/2)!=(item['panel']=='left'):continue
    if not bands or w[3]-bands[-1][0][3]>2.6:bands.append([])
    bands[-1].append(w)
   # The original probe sorted each baseline by x before taking its y.  Sorting
   # only by y here can choose a different word with a slightly different baseline.
   line=sorted(bands[item['row']-1],key=lambda w:w[0])
   tokens=[(round(w[2],1),w[4].strip('₹ `').replace('−','-')) for w in line]
   check(round(line[0][3],1)==item['y'] and all((x,t) in tokens for x,t in item['cells']),
         f"PDF row mismatch: page {item['pdfPage']}, {item['panel']} panel, row {item['row']}")
 with out.open('x',encoding='utf8') as f:json.dump(result,f,indent=2)
 print(result['status'],out)

if __name__=='__main__':main()
