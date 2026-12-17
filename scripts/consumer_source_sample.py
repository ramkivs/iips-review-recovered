"""Phase D: directly re-read one FY25 observation per segment. No seal inputs in extraction.
Only pinned PDFs, numeric amounts, locations and comparison results. No source text exported.
"""
import argparse
from decimal import Decimal as D
import hashlib
import json
import os
from pathlib import Path
import re
import statistics

PIN='c2a1fc34774b773538629e3e5f9734fa7bb4f019f3c811f55e3ea565f9774e40'
# Fixed before comparison, no replacement of failed samples. PDF page, panel, current and
# prior column right edges in points. No target amounts or extraction-script row numbers.
PLAN={
 'DABUR':[(355,'full',458.5,538.5),(411,'full',456.3,535.4),(346,'full',456.3,535.4)],
 'ASIAN_PAINTS':[(191,'left',460,529),(210,'left',478.3,538.7),(223,'left',466.9,537.9)],
 'AVENUE_SUPERMARTS':[(196,'full',471.4,550.8)],
 'JUBILANT_FOODWORKS':[(75,'right',1065.8,1145.2)]}
RULES={'revenue':r'revenuefromoperations|operatingrevenue',
       'finance':r'financecost|financeexpense', 'da':r'depreciation|amorti[sz]ation',
       'pbt':r'profit(?:loss)?before(?:income)?tax'}

def sha(data):return hashlib.sha256(data).hexdigest()
def require(ok,msg):
    if not ok:raise ValueError(msg)
def compact(text):return re.sub('[^a-z0-9]','',text.lower())

def sales_bridge(rows):
    """Find one subtotal that reconciles both printed columns, never by magnitude."""
    def amounts(r):return D(r['amount']),D(r['prior'])
    def sums(a,b,c):return all(x+y==z for x,y,z in zip(amounts(a),amounts(b),amounts(c)))
    candidates=[]
    for i,row in enumerate(rows):
        if row['labels'] not in ([],['revenue']):continue
        components=(i>=2 and 'sales' in rows[i-2]['labels'] and
                    'otherOperating' in rows[i-1]['labels'])
        income=(i+2<len(rows) and 'otherIncome' in rows[i+1]['labels'] and
                'totalIncome' in rows[i+2]['labels'])
        if not components and not income:continue
        if not row['labels'] and not (components and income):continue
        if components and not sums(rows[i-2],rows[i-1],row):continue
        if income and not sums(row,rows[i+1],rows[i+2]):continue
        candidates.append((amounts(row),dict(subtotalY=row['y'],componentsChecked=components,
                                             incomeChecked=income,bothColumns=True)))
    return candidates[0] if len(candidates)==1 else (None,None)


def extract(words,year,million,x,prior,check_sales=False):
    # Start from numeric cells rather than text lines. Match an adjacent amount in
    # the prior column at the same height, then inspect only the label to the left.
    words=sorted(words,key=lambda w:(w[3],w[0]))
    bands=[]
    for w in words:
        if not bands or w[3]-bands[-1][0][3]>2.6:bands.append([])
        bands[-1].append(w)
    text=compact(' '.join(w[4] for line in bands for w in sorted(line,key=lambda t:t[0])))
    require('consolidated' in text and 'standalone' not in text and 'statementofprofit' in text,'AMBIGUOUS_SCOPE')
    require('march' in text and str(year) in text and re.search('years?ended',text),'PERIOD_UNCLEAR')
    require(('million' if million else 'crore') in text and not any(u in text for u in (['crore','lakh'] if million else ['million','lakh'])),'UNIT_UNCLEAR')
    def column(edge):
        return [w for w in words if abs(w[2]-edge)<2 and re.fullmatch(r'\(?[\d,]+\.\d\d\)?',w[4])]
    def amount(w):return D(w[4].replace(',','').replace('(','-').replace(')',''))
    other=column(prior); found={k:[] for k in RULES};trace=[]
    for w in column(x):
        pair=[v for v in other if abs(v[3]-w[3])<=2.6]
        if len(pair)!=1:continue
        label=compact(' '.join(v[4] for v in sorted(words,key=lambda v:v[0]) if v[2]<w[0] and abs(v[3]-w[3])<=3))
        keys=[k for k,r in RULES.items() if re.search(r,label)]
        if check_sales:
            # Separate sale of products and other operating revenue from the total.
            # Use the entire baseline, including wrapped or differently aligned labels.
            line=next(line for line in bands if w in line)
            title=compact(' '.join(t[4] for t in sorted(line,key=lambda t:t[0]) if t[0]<w[0]))
            if re.search(r'otheroperating|otherrevenuefromoperations',title):keys=['otherOperating']
            elif 'otherincome' in title:keys=['otherIncome']
            elif 'totalincome' in title:keys=['totalIncome']
            elif re.search(r'saleofproducts|saleofgoods|salesofproducts|salesofgoods',title):keys=['sales']
            elif 'revenuefromoperations' in title:keys=['revenue']
            elif 'revenue' in keys:keys.remove('revenue')
        if ('profit' in label or 'ebitda' in label) and 'da' in keys:keys.remove('da')
        if 'profit' in label and 'finance' in keys:keys.remove('finance')
        if 'exceptional' in label and 'pbt' in keys:keys.remove('pbt')
        trace.append(dict(y=round(w[3],1),labels=keys,amount=str(amount(w)),prior=str(amount(pair[0]))))
        if len(keys)==1 and keys[0] in found:found[keys[0]].append((amount(w),amount(pair[0])))
    proof=None
    if check_sales:
        subtotal,proof=sales_bridge(trace)
        if subtotal is None:
            return dict(problem='REVENUE_SUBTOTAL_UNPROVEN',numericTrace=trace)
        found['revenue']=[subtotal]
        for item in trace:
            if item['y']==proof['subtotalY']:item['labels']=['revenue']
    # Asian Paints: intermediate profit subtotal can also mention depreciation.
    # A duplicate is resolvable only when exactly one expense carries a note number.
    if len(found['da'])>1:
        backed=[]
        for t in trace:
            if t['labels']==['da'] and any(0<x-v[2]<115 and abs(v[3]-t['y'])<=3 and re.fullmatch(r'\d{2}',v[4]) for v in words):
                backed.append((D(t['amount']),D(t['prior'])))
        if len(backed)==1:found['da']=backed
    missing=[k for k,v in found.items() if len(v)!=1]
    if missing:return {'problem':'NON_UNIQUE_OR_MISSING','fields':missing,'numericTrace':trace}
    current,previous=[{k:v[0][i] for k,v in found.items()} for i in (0,1)]
    require(current['revenue']>0,'NON_POSITIVE_REVENUE')
    return dict(current=current,prior=previous,unit='INR_MILLIONS' if million else 'INR_CRORES',
                numericTrace=[t for t in trace if t['labels']],revenueBridge=proof)

def derive(history):
    margins=[]
    for row in history:
        v=row['current'];margins.append(100*(v['pbt']+v['finance']+v['da'])/v['revenue'])
    result={'ebitdaMargin':margins[-1]}
    if len(history)==3:
        for prev,nxt in zip(history,history[1:]):require(prev['current']==nxt['prior'],'COMPARATIVE_CHANGED')
        result['revenueGrowth']=100*(history[-1]['current']['revenue']/history[-2]['current']['revenue']-1)
        avg=statistics.mean(margins);require(avg>0,'INVALID_MARGIN_MEAN')
        result['marginResilience']=max(D(0),min(D(1),1-statistics.pstdev(margins)/avg))
    return result

def run(root,pool):
    import pymupdf
    sample=[]
    for issuer,plan in PLAN.items():
        target=next(r for r in pool['observations'] if r['issuer']==issuer and r['fiscalYear']=='FY2024-25')
        history=[];entry=dict(recordId=target['recordId'],segment=target['segment'],history=history,status='REVIEW_REQUIRED');sample.append(entry)
        for year,(number,panel,x,prior) in enumerate(plan,2026-len(plan)):
            prefix=f'docs/{issuer}/FY{year-1}-{year%100}/ANNUAL_REPORT/'
            matches=[(k,v) for k,v in pool['sourcePins'].items() if k.startswith(prefix)]
            require(len(matches)==1,'Missing or duplicate reference: '+prefix)
            ref,pin=matches[0];file=(root/ref[5:]).resolve(strict=True)
            require(file.is_relative_to(root),'Source outside archive')
            data=file.read_bytes();require(sha(data)==pin,'Changed PDF: '+ref)
            with pymupdf.open(stream=data,filetype='pdf') as pdf:
                page=pdf[number-1];half=page.rect.width/2
                words=[w for w in page.get_text('words') if panel=='full' or (w[0]<half)==(panel=='left')]
                try:result=extract(words,year,issuer=='JUBILANT_FOODWORKS',x,prior,check_sales=issuer=='ASIAN_PAINTS')
                except ValueError as e:result={'problem':str(e)}
            history.append(dict(ref=ref,sha256=pin,pdfPage=number,panel=panel,**result))
        if not any('problem' in r for r in history):
            try:
                values=derive(history);entry['recomputed']=values
                expected=target['metrics']
                if set(values)==set(expected) and all(abs(v-D(str(expected[k])))<=D('0.00000001') for k,v in values.items()):entry['status']='MATCH'
                else:entry['status']='MISMATCH'
            except ValueError as e:entry['problem']=str(e)
        print(issuer,entry['status'],flush=True)
    matched=sum(e['status']=='MATCH' for e in sample)
    return dict(schema='consumer-source-sample/2',poolPin=PIN,poolSize=pool['records'],sampleSize=len(sample),matched=matched,
        method='Fixed FY2024-25 P&L sample, one per provisional segment; independent column extraction and Decimal arithmetic',
        scope='Numeric P&L inputs and metrics only; not an independent review of classification or supplements',
        records=sample,gateCounted=False)

def main():
    parser=argparse.ArgumentParser(description=__doc__);parser.add_argument('--dir',type=Path,default=Path.home()/'Downloads');args=parser.parse_args()
    root=os.getenv('IIPS_EVIDENCE_ARCHIVE_DIR');require(root and Path(root).is_dir(),'Set IIPS_EVIDENCE_ARCHIVE_DIR to docs')
    raw=(args.dir/'consumer_pool_audit.review.json').read_bytes();require(sha(raw)==PIN,'Expected original uploaded pool audit bytes')
    out=args.dir/'consumer_source_sample_v2.review.json';require(not out.exists() and not out.resolve().is_relative_to(Path(root).resolve()),'Choose a new output directory or rename prior report')
    report=run(Path(root).resolve(),json.loads(raw));body=json.dumps(report,indent=2,default=str,ensure_ascii=False)
    with out.open('x',encoding='utf-8') as f:f.write(body+'\n')
    print('Matched',report['matched'],'of 4. Review:',out)
    if report['matched']!=4:raise SystemExit(1)
if __name__=='__main__':main()
