"""Read-only follow-up to the 72-document Consumer batch. No PDF text exported."""
import argparse
import hashlib
import json
import os
from pathlib import Path
import re
import statistics
from decimal import Decimal
import pymupdf

PIN = '0b5fb9c1609893ca6d436c1244a6978da42771b5043291a9c896a2e32a741e7d'
FIELDS = {'REVENUE_FROM_OPERATIONS':r'revenuefromoperations|revenuefromsaleofproducts',
          'PROFIT_BEFORE_TAX':r'profit(?:loss)?before(?:income)?tax',
          'FINANCE_COSTS':r'financecost|financecharge',
          'DEPRECIATION_AND_AMORTISATION':r'depreciationandamorti|depreciationamorti'}
SIGNALS = {'consolidated':'consolidated','standalone':'standalone','pnl':'statementofprofit(?:and)?loss',
           'results':'financialresults','audited':'audited','unaudited':'unaudited','quarter':'quarterended',
           'annual':'yearended|yearsended','period':'periodended','march':'march','december':'december',
           'crore':'crore','million':'million','lakh':'lakh','discontinued':'discontinuedoperations',
           'continuing':'continuingoperations','exceptional':'exceptionalitem','transition':'fifteenmonths|15months'}

def compact(s):
    return re.sub('[^a-z0-9]','',s.lower())

def tags(s):
    return [k for k,v in SIGNALS.items() if re.search(v,s)]

def lines(words):
    grouped=[]
    for w in sorted(words,key=lambda w:w[3]):
        if not grouped or w[3]-grouped[-1][0][3]>2.6:
            grouped.append([])
        grouped[-1].append(w)
    return [sorted(g,key=lambda w:w[0]) for g in grouped]

def page_info(page):
    words=page.get_text('words')
    w=page.rect.width
    out=[]
    for panel,group in [('full',words),('left',[t for t in words if t[0]<w/2]),('right',[t for t in words if t[0]>=w/2])]:
        if panel!='full' and w<page.rect.height: continue
        if panel=='full' and w>=page.rect.height: continue
        rows=lines(group)
        raw=[' '.join(t[4] for t in row) for row in rows]
        text=compact(' '.join(raw))
        flags=tags(text)
        hits=[]
        for i,row in enumerate(rows):
            s=compact(raw[i]); keys=[k for k,v in FIELDS.items() if re.search(v,s)]
            if not keys and i and len(s)<120:
                keys=[k for k,v in FIELDS.items() if re.search(v,compact(raw[i-1])+s) and not re.search(v,compact(raw[i-1]))]
            years=re.findall(r'(?<![\d,.])20(?:2[0-7])(?![\d,.])',raw[i])
            if not keys and not years: continue
            cells=[]
            for t in row:
                num=t[4].strip('₹ `').replace('−','-')
                if re.fullmatch(r'[-–—]|\(?-?\d[\d,]*(?:\.\d+)?\)?',num):
                    cells.append([round(t[2],1),num])
            if keys or (cells and i<30):
                hits.append(dict(row=i+1,labels=keys,years=years,signals=tags(s),numericCells=cells))
        fields=set(k for h in hits for k in h['labels'])
        if len(fields)>=2 or ('pnl' in flags and ('consolidated' in flags or fields)):
            out.append(dict(pdfPage=page.number+1,panel=panel,signals=flags,rows=hits))
    return out

def dabur(docs):
    result=[]; margins=[]; prev=None
    for doc in sorted(docs,key=lambda d:d['folderYear']):
        row=doc['pnlCandidate']; v=row['values']
        rev,pbt,fc,da=[Decimal(str(v[k])) for k in FIELDS]
        e=pbt+fc+da; margins.append(100*e/rev)
        if len(margins)>=3:
            result.append(dict(fiscalYear=doc['folderYear'],unit=row['unit'],pdfPage=row['pdfPage'],sha256=doc['sha256'],
                revenue=float(rev),ebitda=float(e),ebitdaMargin=round(float(margins[-1]),6),
                revenueGrowth=round(float(100*(rev-prev)/prev),6),
                marginResilience=round(float(1-statistics.pstdev(margins)/statistics.mean(margins)),6)))
        prev=rev
    return result

def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--batch',type=Path,default=Path.home()/'Downloads'/'consumer_batch.review.json')
    parser.add_argument('--out',type=Path,default=Path.home()/'Downloads'/'consumer_layout.review.json')
    args=parser.parse_args()
    root=os.getenv('IIPS_EVIDENCE_ARCHIVE_DIR')
    if not root or not Path(root).is_dir():parser.error('Set IIPS_EVIDENCE_ARCHIVE_DIR to the docs folder.')
    root=Path(root).resolve()
    if args.out.exists() or args.out.resolve().is_relative_to(root):parser.error('Choose a new --out file outside the archive.')
    x=json.loads(args.batch.read_text(encoding='utf-8-sig'))
    if hashlib.sha256(json.dumps(x,sort_keys=True,separators=(',',':')).encode()).hexdigest()!=PIN:
        parser.error('Expected the original 72-PDF consumer_batch.review.json, not a regenerated or edited batch.')
    result=dict(schema='consumer-layout/1',batchPin=PIN,status='CANDIDATES_ONLY',sealed=False,gateCounted=False,
                numericFormat='[PDF x-right, numeric token]; includes note numbers, both columns and dashes. No inferred ordering.',documents=[])
    for issuer,entry in x['issuers'].items():
        print('Checking',issuer,flush=True)
        annual=[]
        for doc in entry['documents']:
            ref=doc['externalRef']; rel=ref.removeprefix('external:'); _,fy,kind,name=rel.split('/')
            source=(root/rel).resolve(strict=True)
            if not source.is_relative_to(root):parser.error('Archive path escapes root')
            data=source.read_bytes()
            if len(data)!=doc['bytes'] or hashlib.sha256(data).hexdigest()!=doc['sha256']:
                parser.error('Changed file: '+ref)
            if kind=='ANNUAL_REPORT':annual.append(doc)
            elif not (kind=='RESULTS_RELEASE' and ('BRITANNIA/FY2024-25' in rel or issuer=='MARICO')):continue
            if issuer=='HINDUSTAN_UNILEVER':continue
            record=dict(issuer=issuer,folderYear=fy,kind=kind,sourcePdf=name,sha256=doc['sha256'],
                        frontYearSignals=[],layouts=[],textPages=0)
            with pymupdf.open(stream=data,filetype='pdf') as pdf:
                for page in pdf:
                    raw=page.get_text(); text=compact(raw)
                    if len(text)>30:record['textPages']+=1
                    if page.number<6:
                        record['frontYearSignals'].append(dict(pdfPage=page.number+1,signals=tags(text),
                            dates=sorted(set(re.findall(r'\b20(?:2[0-7])(?:[ ]*[-–/][ ]*(?:20)?\d\d)?\b',raw)))))
                    if (any(re.search(p,text) for p in FIELDS.values()) or 'statementofprofit' in text
                        or page.number+1 in doc['evidencePages'].get('pnlLead',[])):
                        record['layouts'].extend(page_info(page))
            result['documents'].append(record)
            print(' ',fy,kind,len(record['layouts']),'layout leads',flush=True)
        if issuer=='DABUR':result['daburCandidates']=dabur(annual)
    result['rehashedDocuments']=sum(len(e['documents']) for e in x['issuers'].values())
    body=json.dumps(result,ensure_ascii=False,allow_nan=False,separators=(',',':'))
    with args.out.open('x',encoding='utf-8') as f:f.write(body+'\n')
    print('All 72 PDF hashes match. Review:',args.out)

if __name__=='__main__':main()
