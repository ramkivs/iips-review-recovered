"""Britannia two-year component reconciliation. Writes only a non-scoring sidecar."""
import hashlib
import json
import os
import re
from decimal import Decimal as D
from pathlib import Path
import pymupdf

PIN='b65416e3ad63f2abc48e4768ed268155f2afdfd2122e94ea33f34706a4d44294'
SEALS=['9f73c8117a9ec74af85c74ee3948ed27b87b21bdd93fa305c73d9dc7568a4560','c4b7caac32a432248aeaf38933d832888f9ff6fc7b6ceaaa22959731ff5110ca']

def check(condition,reason):
    if not condition:raise ValueError(reason)

def panel(pdf,page,side):
    p=pdf[page-1];rows=[]
    for t in sorted(p.get_text('words'),key=lambda w:w[3]):
        if (t[0]<p.rect.width/2)!=(side=='left'):continue
        if not rows or t[3]-rows[-1][0][3]>2.6:rows.append([])
        rows[-1].append(t)
    return [sorted(r,key=lambda w:w[0]) for r in rows]

def num(t):
    t=t.replace(',','')
    return -D(t[1:-1]) if t.startswith('(') else D(t)

def pair(row):
    cells=[w[4] for w in row if re.fullmatch(r'\(?[0-9,]+\.\d\d\)?',w[4])]
    check(len(cells)==2,'Expected two amount columns')
    return [num(c) for c in cells]

def note_rows(rows,start,stop):
    out=[]
    for n,words in enumerate(rows,1):
        if not start<=n<=stop:continue
        text=''.join(w[4] for w in words).lower()
        tags=[key for key,pattern in [('maturity','currentmaturit'),('noncurrent','noncurrent'),('current','(?<!non)current'),('borrowing','borrowing'),('loan','loan'),('commercialPaper','commercialpaper'),('bank','bank'),('secured','secured'),('debenture','debenture'),('closing','attheend|closing|asat31'),('shares','shares'),('total','total'),('issued','issued'),('paid','paidup')] if re.search(pattern,text)]
        cells=[[round(w[2],1),w[4]] for w in words if re.fullmatch(r'[-–—]|\(?\d[\d,]*(?:\.\d+)?\)?',w[4])]
        if tags or cells:out.append(dict(row=n,signals=tags,cells=cells))
    return out

def calculate(j,src,read):
    # read returns the current and preceding columns. The note is a split of
    # current borrowings, not a fifth component to add to the balance sheet.
    bs=lambda n:read(132,'left',n)[0]
    pl=lambda n:read(132,'right',n)[0]
    lt,cur=bs(44-j),bs(52-j)
    leases=bs(45-j)+bs(53-j)
    mat=sum(read(149+j,'right',n)[0] for n in [(23,33),(17,23)][j])
    check(0<=mat<=cur,'Maturities exceed current borrowings')
    check(read(149+j,'right',18-7*j)[0]==lt,'Long-term note mismatch')
    lease=lambda n:read(150+j,'left',n)[0]
    check(lease(8)+lease(11)==bs(45-j) and lease(16+j)+lease(19+j)==bs(53-j),'Lease split differs')
    equity,cash=bs(40-j),bs(26)
    check(bs(38-j)+bs(39-j)==equity and equity+bs(62-j)==bs(63-j),'Equity/total mismatch')
    pbt=pl(24); tax=pl(26)+pl(27); owners=pl(39)
    check(pbt-tax==pl(41)==owners+pl(40),'Tax or profit attribution mismatch')
    v=src['values'];finance=D(str(v['financeCosts']));ebitda=D(str(src['ebitda']))
    check((finance,ebitda)==[(D('138.80'),D('3378.71')),(D('112.76'),D('3738.37'))][j],'Prior P&L changed')
    check(pbt==D(str(v['pbt'])) and pbt+finance+D(str(v['depreciationAndAmortisation']))==ebitda,'Sealed P&L mismatch')
    debt=lt+(cur-mat)+mat+leases
    capital=equity+debt-cash
    check(capital>0 and ebitda>0 and 0<=tax<pbt,'Invalid base')
    return dict(longTerm=lt,currentIncludingMaturities=cur,identifiedMaturities=mat,
        residualCurrent=cur-mat,leases=leases,grossDebtCandidate=debt,equity=equity,cash=cash,
        pbt=pbt,taxExpense=tax,ownersProfit=owners,ebitda=ebitda,investedCapital=capital,
        debtEbitda=round(debt/ebitda,6),roic=round(100*(pbt+finance)*(1-tax/pbt)/capital,6))

def main():
    base=os.getenv('IIPS_EVIDENCE_ARCHIVE_DIR');check(base and Path(base).is_dir(),'Set archive directory')
    root=Path(base).resolve();pilot=Path.cwd()/'pilot';downloads=Path.home()/'Downloads'
    out=downloads/'consumer_capital_bridge.review.json'
    check(not out.exists(),'Output exists; rename before rerunning')
    raw=(downloads/'consumer_metric_leads.review.json').read_bytes()
    check(hashlib.sha256(raw).hexdigest()==PIN,'Expected original 36-PDF metric scan')
    documents=json.loads(raw)['documents'];records=[];previous={}
    for j,fy in enumerate(['FY2024-25','FY2025-26']):
        record=json.loads((pilot/f'BRITANNIA_{fy}'/'consumer_v3_local_seal.json').read_text(encoding='utf-8-sig'))
        check(record['seal']['recordDigest']==SEALS[j] and record['fiscalYear']==fy,'Unexpected seal reference')
        src=record['sources'][-1];doc=documents[6+3*j];path=(root/doc['ref'].removeprefix('docs/')).resolve(strict=True)
        check(path.is_relative_to(root),'Archive escape');data=path.read_bytes()
        check(hashlib.sha256(data).hexdigest()==doc['sha256']==src['annualReport']['sha256'],'Source changed')
        evidence=[]
        with pymupdf.open(stream=data,filetype='pdf') as pdf:
            tables={(p,s):panel(pdf,p,s) for p,s in [(132,'left'),(132,'right'),(149+j,'right'),(150+j,'left'),(147+j,['right','left'][j])]}
            def read(p,s,n):
                a,b=pair(tables[p,s][n-1]);evidence.append(dict(pdfPage=p,panel=s,row=n,current=a,prior=b));return a,b
            metrics=calculate(j,src,read)
            debtRows=note_rows(tables[149+j,'right'],[19,12][j],[49,43][j])
            shares=note_rows(tables[147+j,['right','left'][j]],5,44)
        for k in ['longTerm','currentIncludingMaturities','leases','cash','equity','ownersProfit']:
            loc={'longTerm':[43],'currentIncludingMaturities':[51],'leases':[44,52],'cash':[26],'equity':[39],'ownersProfit':[39]}[k]
            if j:check(sum(pair(tables[132,'right' if k=='ownersProfit' else 'left'][n-1])[1] for n in loc)==previous[k],f'Comparative mismatch: {k}')
        previous=metrics
        records.append(dict(fiscalYear=fy,sealRef=SEALS[j],source=doc['ref'],sha256=doc['sha256'],unit='INR_CRORES',
            candidate=metrics,evidence=evidence,borrowingsNote=dict(pdfPage=149+j,panel='right',rows=debtRows),
            closingSharesLead=dict(pdfPage=147+j,panel=['right','left'][j],rows=shares)))
        print(fy,'candidate debt/EBITDA:',metrics['debtEbitda'],'ROIC %:',metrics['roic'])
    result=dict(schema='consumer-capital-bridge/1',status='REVIEW_ONLY',issuer='BRITANNIA',gateCounted=False,
        checks=['Confirm current note subtotal and residual short-term debt before W07 replay','Verify closing shares independently of EPS denominator'],records=records)
    with out.open('x',encoding='utf-8') as f:json.dump(result,f,default=float,indent=2)
    print(out)

if __name__=='__main__':main()
