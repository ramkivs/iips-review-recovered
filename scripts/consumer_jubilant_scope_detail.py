"""Read selected pinned Jubilant labels as controlled signals; not a seal or scope ruling."""
import hashlib,json,os,re
from pathlib import Path
import pymupdf
PIN='8fe5077d39865b7639d107c82d11e0b41971a83ed2d6dd1dc6a10571ab0806eb'
PATTERNS={
 'borrowing':r'borrowings?', 'loan':r'loans?', 'bank':r'banks?', 'overdraft':r'overdrafts?',
 'shortTerm':r'shortterm', 'currentMaturity':r'currentmaturit', 'interestAccrued':r'interestaccrued',
 'interestPayable':r'interestpayable', 'principal':r'principal', 'lease':r'leaseliabilit',
 'derivative':r'derivative', 'securityDeposit':r'securitydeposits?', 'deposit':r'deposits?',
 'payable':r'payables?', 'vendor':r'vendors?|suppliers?', 'employee':r'employee', 'debt':r'debt',
 'financeCosts':r'financecosts?', 'depreciation':r'depreciation', 'amortisation':r'amorti[sz]ation',
 'profitBeforeTax':r'profitbefore(?:exceptionalitemsand)?tax|profitbeforetax',
 'continuing':r'continuingoperations?', 'discontinued':r'discontinuedoperations?',
 'heldSale':r'heldforsale', 'liabilities':r'liabilit', 'tradePayables':r'tradepayables?',
 'provision':r'provisions?', 'cash':r'cashandcashequivalents?', 'otherExpense':r'otherexpenses?',
 'foreignCurrency':r'foreigncurrency', 'acquisition':r'acquisition', 'relatedParty':r'relatedpart',
 'interestBearing':r'interestbearing', 'interestFree':r'interestfree',
 'tax':r'tax', 'total':r'total', 'secured':r'(?<!un)secured', 'unsecured':r'unsecured',
 'liabilityClass':r'otherfinancialliabilit|othercurrentliabilit',
}
SELECT={(94,'left'):range(20,32),(94,'right'):range(25,40),
        (75,'right'):range(15,32),(106,'right'):range(30,49),(107,'left'):range(5,14),
        (110,'right'):range(5,15)}

def main():
 folder=Path.home()/'Downloads';raw=(folder/'consumer_jubilant_capital.review.json').read_bytes()
 if hashlib.sha256(raw).hexdigest()!=PIN:raise ValueError('Original Jubilant capital report required')
 x=json.loads(raw);root=Path(os.environ['IIPS_EVIDENCE_ARCHIVE_DIR']).resolve(strict=True)
 out=folder/'consumer_jubilant_scope_detail.review.json'
 if out.exists() or out.resolve().is_relative_to(root.parent):raise ValueError('Existing or unsafe output')
 prefix,rel=x['ref'].split('/',1);path=(root/rel).resolve(strict=True)
 if prefix!='docs' or not path.is_relative_to(root):raise ValueError('Unsafe source')
 data=path.read_bytes()
 if hashlib.sha256(data).hexdigest()!=x['sha256']:raise ValueError('Changed PDF')
 known={(r['pdfPage'],r['panel'],r['row']):r for r in x['rowDetails']}; results=[]
 with pymupdf.open(stream=data,filetype='pdf') as pdf:
  for (n,side),indices in SELECT.items():
   page=pdf[n-1];bands=[]
   for w in sorted(page.get_text('words'),key=lambda v:v[3]):
    if (w[0]<page.rect.width/2)!=(side=='left'):continue
    if not bands or w[3]-bands[-1][0][3]>2.6:bands.append([])
    bands[-1].append(w)
   for i in indices:
    k=(n,side,i)
    if k not in known:continue
    prior=known[k];line=sorted(bands[i-1],key=lambda v:v[0])
    tokens=[(round(v[2],1),v[4].strip('₹ `').replace('−','-')) for v in line]
    if round(line[0][3],1)!=prior['y'] or not all((a,b) in tokens for a,b in prior['cells']):raise ValueError('Row drift')
    text=re.sub('[^a-z]','',''.join(v[4] for v in line).lower())
    results.append(dict(pdfPage=n,panel=side,row=i,y=prior['y'],cells=prior['cells'],
                        tags=[k for k,p in PATTERNS.items() if re.search(p,text)]))
 report=dict(schema='consumer-jubilant-scope-detail/1',priorPin=PIN,recordId=x['recordId'],sha256=x['sha256'],
             status='LEADS_ONLY',gateCounted=False,rows=results)
 with out.open('x',encoding='utf8') as f:json.dump(report,f,indent=2,ensure_ascii=False)
 print(out)
if __name__=='__main__':main()
