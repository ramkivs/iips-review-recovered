"""DMart source check: balance sheet structure and explicit nil-debt leads; no seal."""
import hashlib,json,os,re
from decimal import Decimal as D
from pathlib import Path
PROBE_PIN='a96185f97f5f125ca6345e1e827b641971fd684438cacc725d3bcac221ffeb11'
SHA='f5badec3455877b19c1638a043dae08936bc5f479c5537ab3e296f3d64317019'
ID='sector.consumer:AVENUE_SUPERMARTS:2025-03-31'
NUM=re.compile(r'[-–—]|\(?[-+]?\d[\d,]*(?:\.\d+)?%?\)?')
PAT={
 'borrowings':r'borrowings?|borrowed', 'loan':r'loans?', 'bankOverdraft':r'bankoverdraft|overdraft',
 'cashCredit':r'cashcredit', 'debenture':r'debentures?', 'commercialPaper':r'commercialpaper',
 'lease':r'leaseliabilit|leaseobligation', 'maturity':r'currentmaturit|currentportion',
 'nonCurrent':r'noncurrent', 'current':r'(?<!non)current', 'nil':r'\bnil\b|\bnone\b',
 'noBorrowings':r'no(?:outstanding)?borrowings?|hasnotborrowed|didnothaveanyborrowings?|hasnoborrowings?',
 'noLoans':r'no(?:outstanding)?loans?|hasnotavailed(?:any)?loans?', 'debtFree':r'debtfree',
 'noDebt':r'no(?:outstanding)?debt', 'shortTerm':r'shortterm','longTerm':r'longterm',
 'secured':r'(?<!un)secured','unsecured':r'unsecured', 'equity':r'equity',
 'cashEquivalents':r'cashandcashequivalents?', 'otherBankBalances':r'bankbalancesotherthan',
 'total':r'total', 'financialLiabilities':r'financialliabilit', 'otherLiabilities':r'otherliabilit',
 'assets':r'totalassets', 'tradePayables':r'tradepayables?', 'tax':r'tax',
 'consolidated':r'consolidated', 'standalone':r'standalone','crore':r'crore',
 '2025':r'2025','2024':r'2024','restated':r'restated',
}
def tags(text):
 c=re.sub('[^a-z0-9]','',text.lower())
 return [k for k,p in PAT.items() if re.search(p,c)]

def lines(page):
 out=[]
 for w in sorted(page.get_text('words'),key=lambda v:v[3]):
  if not out or w[3]-out[-1][0][3]>2.6:out.append([])
  out[-1].append(w)
 return [sorted(r,key=lambda v:v[0]) for r in out]

def row(i,line,previous=''):
 text=' '.join(w[4] for w in line);cells=[]
 for w in line:
  token=w[4].strip('₹ `').replace('−','-')
  if NUM.fullmatch(token):cells.append([round(w[2],1),token])
 return dict(row=i+1,y=round(line[0][3],1),tags=tags(text),adjacentTags=tags(previous+' '+text),cells=cells)

def scan(pdf,probe):
 page=pdf[194];bands=lines(page);old,=[t for t in probe['tables'] if t['pdfPage']==195 and t['panel']=='full']
 for r in old['rows']:
  line=bands[r['row']-1];tokens=[(round(w[2],1),w[4].strip('₹ `').replace('−','-')) for w in line]
  if round(line[0][3],1)!=r['y'] or not all((x,v) in tokens for x,v in r['cells']):raise ValueError('Balance sheet row drift')
 bs=[row(i,line,' '.join(w[4] for w in bands[i-1]) if i else '') for i,line in enumerate(bands) if 35<=i+1<=67]
 leads=[]
 for page in pdf:
  bands=lines(page);txt=[' '.join(w[4] for w in line) for line in bands]
  for i,text in enumerate(txt):
   pair=(txt[i-1]+' ' if i else '')+text; signals=set(tags(pair))
   if not signals&{'noBorrowings','noLoans','noDebt','debtFree'}:continue
   lo=max(0,i-2);hi=min(len(bands),i+3)
   leads.append(dict(pdfPage=page.number+1,rows=[row(j,bands[j],txt[j-1] if j else '') for j in range(lo,hi)]))
 return bs,leads

def main():
 import pymupdf
 folder=Path.home()/'Downloads';raw=(folder/'consumer_coverage_probe.review.json').read_bytes()
 if hashlib.sha256(raw).hexdigest()!=PROBE_PIN:raise ValueError('Original coverage probe required')
 report=json.loads(raw);r,=[x for x in report['crosswalk'] if x['recordId']==ID];probe,=[x for x in report['capitalProbes'] if x['recordId']==ID]
 if r['sha256']!=SHA or probe['sha256']!=SHA:raise ValueError('Source changed')
 root=Path(os.environ['IIPS_EVIDENCE_ARCHIVE_DIR']).resolve(strict=True);out=folder/'consumer_dmart_debt_check.review.json'
 if out.exists() or out.resolve().is_relative_to(root.parent):raise ValueError('Existing or unsafe output')
 area,rel=r['ref'].split('/',1);path=(root/rel).resolve(strict=True)
 if area!='docs' or not path.is_relative_to(root):raise ValueError('Unsafe source')
 raw=path.read_bytes()
 if hashlib.sha256(raw).hexdigest()!=SHA:raise ValueError('PDF hash mismatch')
 with pymupdf.open(stream=raw,filetype='pdf') as pdf:
  if len(raw)!=3374853 or len(pdf)!=273:raise ValueError('Source size/page mismatch')
  bs,leads=scan(pdf,probe)
 # A sensitivity calculation only: other debt is NOT presumed to be zero.
 pbt=D('3672.67');finance=D('69.45');da=D('869.52');tax=D('965.22')
 lease=D('819.62');equity=D('21426.70');cash=D('355.48');capital=equity+lease-cash
 result=dict(schema='consumer-dmart-debt-check/1',probePin=PROBE_PIN,recordId=ID,sha256=SHA,
   status='NIL_DEBT_REVIEW_REQUIRED',gateCounted=False,balanceSheetRows=bs,explicitNilLeads=leads,
   scenarioOnly=dict(assumption='ALL_NON_LEASE_DEBT_ZERO_UNPROVEN',ebitda=str(pbt+finance+da),leaseDebt=str(lease),
      cashEquivalents=str(cash),otherBankBalancesExcluded='2.72',investedCapital=str(capital),
      debtEbitda=str(round(lease/(pbt+finance+da),6)),roic=str(round(100*(pbt+finance)*(1-tax/pbt)/capital,6))))
 with out.open('x',encoding='utf8') as f:json.dump(result,f,indent=2,ensure_ascii=False)
 print('Nil-debt leads:',len(leads),'|',out)
if __name__=='__main__':main()
