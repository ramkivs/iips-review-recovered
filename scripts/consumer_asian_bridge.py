"""Read-only Asian Paints reconciliation. Numeric trace only; never writes seals."""
import hashlib
import json
import os
import re
from decimal import Decimal as D
from pathlib import Path
from statistics import mean, pstdev

POOL = 'c2a1fc34774b773538629e3e5f9734fa7bb4f019f3c811f55e3ea565f9774e40'
PAGES = {2023:(191,460,529), 2024:(210,478.3,538.7),
         2025:(223,466.9,537.9), 2026:(233,477.1,548.2)}
LABELS = {
    'products':r'sales?ofproducts|sales?ofgoods',
    'services':r'services|renderingofservice',
    'otherOperating':r'otheroperating|otherrevenuefromoperations',
    'otherIncome':r'otherincome', 'totalIncome':r'totalincome',
    'finance':r'financecost|financeexpense', 'da':r'depreciation|amorti[sz]ation',
    'pbt':r'profit(?:loss)?before(?:income)?tax',
}


def verify(data, pin):
    if hashlib.sha256(data).hexdigest()!=pin:
        raise ValueError('Byte pin mismatch')
    return data


def scan(words, year, x, prev):
    def compact(line):
        return re.sub('[^a-z0-9]', '', ''.join(t[4] for t in sorted(line,key=lambda t:t[0])).lower())
    lines=[]
    for w in sorted(words,key=lambda t:(t[3],t[0])):
        if not lines or w[3]-lines[-1][0][3]>2.6:
            lines.append([])
        lines[-1].append(w)
    text=''.join(compact(line) for line in lines)
    if (not all(k in text for k in ('consolidated','statementofprofit','march',str(year),'crore','revenuefromoperations'))
            or not re.search('years?ended',text) or any(k in text for k in ('standalone','million','lakh'))):
        raise ValueError('Scope, heading, year or unit unclear')
    rows=[]
    for line in lines:
        cells=[[w for w in line if abs(w[2]-edge)<2 and re.fullmatch(r'(?:[0-9,]+\.\d{2}|\([0-9,]+\.\d{2}\))',w[4])]
               for edge in (x,prev)]
        if not all(len(c)==1 for c in cells):
            continue
        w=cells[0][0]
        title=compact([t for t in line if t[0]<w[0]])
        tags=[k for k,v in LABELS.items() if re.search(v,title)]
        if 'exceptional' in title and 'pbt' in tags:
            tags.remove('pbt')
        if 'profit' in title:
            tags=[k for k in tags if k not in ('finance','da')]
        notes=[v[4] for v in line if 0<x-v[2]<115 and re.fullmatch(r'\d{2}',v[4])]
        current,prior=[D(c[0][4].replace(',','').replace('(','-').replace(')','')) for c in cells]
        rows.append(dict(y=round(w[3],1),labels=tags,notes=notes,amount=current,prior=prior))
    return rows


def reconcile(rows):
    def unique(tag):
        hits=[r for r in rows if r['labels']==[tag] and (tag!='da' or len(r['notes'])==1)]
        if len(hits)!=1:
            raise ValueError('Missing or ambiguous: '+tag)
        return hits[0]
    names=['products','services','otherOperating','otherIncome','totalIncome']
    selected={k:unique(k) for k in names+['finance','da','pbt']}
    if rows[:5]!=[selected[k] for k in names]:
        raise ValueError('Unexpected income block')
    result={}
    for key,col in [('current','amount'),('prior','prior')]:
        values={k:r[col] for k,r in selected.items()}
        revenue=values['totalIncome']-values['otherIncome']
        if revenue<=0 or revenue!=sum(values[k] for k in names[:3]):
            raise ValueError('Income bridge mismatch: '+key)
        result[key]=dict(**values,revenue=revenue)
    return result


def metrics(history):
    margins=[]
    for r in history:
        v=r['current']
        margins.append(100*(v['pbt']+v['finance']+v['da'])/v['revenue'])
    if mean(margins)<=0:
        raise ValueError('Invalid mean')
    return dict(ebitdaMargin=margins[-1],
                revenueGrowth=100*(history[-1]['current']['revenue']/history[-2]['current']['revenue']-1),
                marginResilience=max(D(0),1-pstdev(margins)/mean(margins)))


def main():
    import pymupdf
    root=Path(os.environ['IIPS_EVIDENCE_ARCHIVE_DIR']).resolve(strict=True)
    downloads=Path.home()/'Downloads'
    pool=json.loads(verify((downloads/'consumer_pool_audit.review.json').read_bytes(),POOL))
    out=downloads/'consumer_asian_bridge.review.json'
    if out.exists() or out.resolve().is_relative_to(root):
        raise ValueError('Unsafe or existing output')
    history=[]
    report=dict(schema='consumer-asian-bridge/1',poolPin=POOL,unit='INR_CRORES',
                status='REVIEW_REQUIRED',history=history,candidates=[],gateCounted=False)
    for year,(page,x,prev) in PAGES.items():
        fy=f'FY{year-1}-{year%100}'
        prefix=f'docs/ASIAN_PAINTS/{fy}/ANNUAL_REPORT/'
        entry=dict(fiscalYear=fy,pdfPage=page,panel='left')
        history.append(entry)
        try:
            (ref,pin),=[item for item in pool['sourcePins'].items() if item[0].startswith(prefix)]
            entry.update(ref=ref,sha256=pin)
            path=(root/ref[5:]).resolve(strict=True)
            if not path.is_relative_to(root):
                raise ValueError('Outside archive')
            with pymupdf.open(stream=verify(path.read_bytes(),pin),filetype='pdf') as pdf:
                p=pdf[page-1]
                rows=scan([w for w in p.get_text('words') if w[0]<p.rect.width/2],year,x,prev)
            entry['numericTrace']=rows
            entry.update(reconcile(rows))
        except (ValueError,RuntimeError,IndexError,OSError) as e:
            entry['problem']=str(e) if isinstance(e,ValueError) else type(e).__name__
        print(fy,entry.get('problem','RECONCILED'))
    if all('current' in r for r in history):
        if any(a['current']!=b['prior'] for a,b in zip(history,history[1:])):
            report['problem']='COMPARATIVE_CHANGED'
        else:
            for end in (3,4):
                fy=history[end-1]['fiscalYear']
                old,=[r for r in pool['observations'] if r['issuer']=='ASIAN_PAINTS' and r['fiscalYear']==fy]
                report['candidates'].append(dict(recordId=old['recordId'],originalSeal=old['base'],
                    original=old['metrics'],recomputed=metrics(history[end-3:end])))
            report['status']='BRIDGED_NOT_SEALED'
    with out.open('x',encoding='utf-8') as f:
        json.dump(report,f,indent=2,default=str)
    print(report['status'],out)
    if report['status']=='REVIEW_REQUIRED':
        raise SystemExit(1)


if __name__=='__main__':
    main()
