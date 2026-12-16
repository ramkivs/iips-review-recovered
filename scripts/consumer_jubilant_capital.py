"""Jubilant FY25: validate printed totals and identify Note 41 components. No seal writes."""
from decimal import Decimal as D
import hashlib
import json
import os
from pathlib import Path
import re

PIN='a96185f97f5f125ca6345e1e827b641971fd684438cacc725d3bcac221ffeb11'
ID='sector.consumer:JUBILANT_FOODWORKS:2025-03-31'


def require(condition,reason):
    if not condition:raise ValueError(reason)


def load(folder):
    raw=(folder/'consumer_coverage_probe.review.json').read_bytes()
    require(hashlib.sha256(raw).hexdigest()==PIN,'Expected original coverage probe')
    report=json.loads(raw)
    record,=[r for r in report['crosswalk'] if r['recordId']==ID]
    probe,=[r for r in report['capitalProbes'] if r['recordId']==ID]
    require(record['sha256']==probe['sha256'] and probe['scopeLeadMatched'],'Source mismatch')
    return record,probe


def reconcile(probe):
    rows={(t['pdfPage'],t['panel'],r['row']):r for t in probe['tables'] for r in t['rows']}
    evidence=[]
    def get(page,side,n,label=None,index=-2):
        r=rows[page,side,n]
        require(not label or label in r['labels'],f'Unexpected label {page}/{side}/{n}')
        x,token=r['cells'][index]
        require(re.fullmatch(r'\(?[\d,]+\.\d\d\)?',token),'Missing or non-numeric amount')
        evidence.append(dict(pdfPage=page,panel=side,row=n,y=r['y'],x=x,printed=token))
        return D(token.replace(',','').replace('(','-').replace(')',''))
    def bs(n,k=None):return get(75,'left',n,k)
    def pl(n,k=None):return get(75,'right',n,k)
    def lt(n,k=None):return get(93,'right',n,k)
    def cur(n,k=None):return get(94,'left',n,k)
    def disposal(n):return get(106,'right',n,index=-1)
    for side,flag in [('left','bs'),('right','pnl')]:
        table,=[t for t in probe['tables'] if t['pdfPage']==75 and t['panel']==side]
        require({'consolidated','million','march','2025',flag}<=set(table['signals']) and
                'standalone' not in table['signals'],'Scope/period/unit mismatch')
    long=bs(47,'debt');current=bs(55,'debt');maturity=cur(27,'maturity')
    require(lt(45)+lt(46)==lt(47)==long+maturity and lt(48,'maturity')==-maturity and lt(49)==long,'Note 16 mismatch')
    short=cur(25,'debt')+cur(26)
    require(short+maturity==cur(28)==current,'Note 18 mismatch')
    noncurrent_lease=bs(48,'lease');current_lease=bs(60,'lease')
    require(noncurrent_lease==cur(16,'lease') and current_lease==get(94,'right',30,'lease'),'Notes 17/21 mismatch')
    leases=noncurrent_lease+current_lease
    require(long+current==get(110,'right',9,'debt',-1) and leases==get(110,'right',13,'lease',-1),'Financing roll-forward mismatch')
    debt=long+short+maturity+leases
    equity=bs(43,'equity');cash=bs(30,'cash')
    require(bs(39)+bs(40)==bs(41)==equity-bs(42,'nci'),'Total equity mismatch')
    require(equity+bs(52)+bs(66)==bs(67)==bs(36,'assets'),'Balance sheet mismatch')
    held_assets=bs(34,'discontinued');held_liabilities=bs(65,'discontinued')
    require(disposal(40)+disposal(41)==disposal(42)==held_assets,'Note 41 assets mismatch')
    require(sum(disposal(n) for n in (44,45,46))==disposal(47)==held_liabilities,'Note 41 liabilities mismatch')
    pbt=pl(24,'pbt');tax=pl(28,'tax');finance=pl(16,'finance');da=pl(17,'da')
    loss=pl(30,'discontinued')
    require(pl(26)+pl(27)==tax and pbt-tax==pl(29)==pl(31,'pat')-loss,'Income mismatch')
    require(loss==get(107,'left',9,'discontinued')==get(107,'left',12,'discontinued'),'Note 41 loss mismatch')
    require(pl(41)+pl(42)==pl(43)==pbt-tax+loss,'Profit attribution mismatch')
    ebitda=pbt+finance+da;capital=equity+debt-cash
    require(0<=tax<pbt and capital>0 and ebitda>0,'Invalid capital base')
    return dict(unit='INR_MILLIONS',longTerm=long,shortTermExMaturities=short,currentMaturities=maturity,
                currentIncludingMaturities=current,leases=leases,grossDebt=debt,equity=equity,cash=cash,
                pbtContinuing=pbt,taxContinuing=tax,finance=finance,da=da,ebitdaContinuing=ebitda,
                investedCapital=capital,heldAssets=held_assets,heldLiabilities=held_liabilities,
                discontinuedLoss=loss,candidates=dict(debtEbitda=round(debt/ebitda,6),
                roic=round(100*(pbt+finance)*(1-tax/pbt)/capital,6)),evidence=evidence)


# Only export controlled row categories. A dash is never interpreted as a number.
TAGS={'debt':'borrowings?|loans?|debentures?|overdraft|commercialpaper|cashcredit',
      'lease':'lease','bank':'bank','interest':'interest','maturity':'maturit',
      'current':'(?<!non)current','noncurrent':'noncurrent','shortTerm':'shortterm',
      'tradePayable':'tradepayable|tradecreditor','provision':'provision',
      'otherLiabilities':'other(?:current|noncurrent)?liabilit',
      'financialLiabilities':'financialliabilit','cash':'cashandcash','asset':'asset',
      'expense':'expense','otherExpense':'otherexpenses?','finance':'financecost',
      'depreciation':'depreciation|amortis','tax':'tax','total':'total',
      'heldForSale':'heldforsale','discontinued':'discontinued','continuing':'continuing',
      'equity':'equity','payable':'payable','supplier':'supplier','workingCapital':'workingcapital',
      'secured':'secured','unsecured':'unsecured','foreign':'foreigncurrency','related':'relatedpart',
      'other':'other','deferred':'deferred','compensation':'employee|compensation','contract':'contract'}


def details(pdf,probe):
    out=[]
    for page,side,lo,hi in [(75,'left',30,67),(75,'right',24,31),(94,'left',20,32),
                            (94,'right',29,39),(106,'right',30,55),(107,'left',5,13),(110,'right',9,13)]:
        t,=[t for t in probe['tables'] if t['pdfPage']==page and t['panel']==side]
        p=pdf[page-1];bands=[]
        for w in sorted(p.get_text('words'),key=lambda v:v[3]):
            if (w[0]<p.rect.width/2)!=(side=='left'):continue
            if not bands or w[3]-bands[-1][0][3]>2.6:bands.append([])
            bands[-1].append(w)
        for r in t['rows']:
            if not lo<=r['row']<=hi:continue
            line=sorted(bands[r['row']-1],key=lambda v:v[0])
            require(round(line[0][3],1)==r['y'],'Row drift')
            tokens=[(round(v[2],1),v[4].strip('₹ `').replace('−','-')) for v in line]
            require(all((x,token) in tokens for x,token in r['cells']),'Cell drift')
            text=re.sub('[^a-z]','',''.join(v[4] for v in line).lower())
            out.append(dict(pdfPage=page,panel=side,row=r['row'],y=r['y'],cells=r['cells'],
                            tags=[k for k,v in TAGS.items() if re.search(v,text)]))
    return out


def main():
    import pymupdf
    folder=Path.home()/'Downloads';out=folder/'consumer_jubilant_capital.review.json'
    root=Path(os.environ['IIPS_EVIDENCE_ARCHIVE_DIR']).resolve(strict=True)
    require(not out.exists() and not out.resolve().is_relative_to(root.parent),'Existing or unsafe output')
    record,probe=load(folder);result=reconcile(probe)
    area,relative=record['ref'].split('/',1);file=(root/relative).resolve(strict=True)
    require(area=='docs' and file.is_relative_to(root),'Unsafe source path')
    raw=file.read_bytes();require(hashlib.sha256(raw).hexdigest()==record['sha256'],'PDF changed')
    report=dict(schema='consumer-jubilant-capital/1',probePin=PIN,recordId=ID,base=record['base'],ref=record['ref'],
                sha256=record['sha256'],status='SCOPE_REVIEW_REQUIRED',gateCounted=False,**result)
    with pymupdf.open(stream=raw,filetype='pdf') as pdf:
        try:report['rowDetails']=details(pdf,probe)
        except (IndexError,ValueError) as e:report['problem']=str(e)
    with out.open('x',encoding='utf-8') as f:json.dump(report,f,indent=2,default=str)
    print(report['status'],report.get('problem',''),out)


if __name__=='__main__':main()
