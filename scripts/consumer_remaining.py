"""Targeted diagnostics for Britannia and Marico. No filing text or local paths exported."""
import argparse
import hashlib
import json
import os
from pathlib import Path
import re
import pymupdf

PIN='0b5fb9c1609893ca6d436c1244a6978da42771b5043291a9c896a2e32a741e7d'
PAGES={'FY2022-23':114,'FY2023-24':117,'FY2024-25':132,'FY2025-26':132}
INDICATORS={'indiaIssuer':'marico(?:limited|ltd)','bangladeshIssuer':'maricobangladesh(?:limited|ltd|plc)',
    'indiaExchange':'nseindia|bseindia|nationalstockexchangeofindia','bangladeshExchange':'dhakastockexchange|chittagongstockexchange',
    'bangladeshCurrency':r'\b(?:bdt|taka)\b|৳','indiaCurrency':r'\binr\b|₹',
    'consolidated':'consolidated','standalone':'standalone','crore':'crore','million':'million',
    'pnl':'statementofprofit(?:and)?loss|statementofprofitorloss','financialResults':'financialresults',
    'annual':'yearended|yearsended','march':'march','revenue':'revenuefromoperations'}
LABELS={'revenue':'revenuefromoperations','goods':'saleof(?:goods|products)','otherOperating':'otheroperating',
        'otherIncome':'otherincome','totalIncome':'totalincome','total':'total','finance':'financecost',
        'depreciation':'depreciation','pbt':'profitbefore(?:income)?tax','expenses':'expenses'}

def compact(s):return re.sub('[^a-z0-9]','',s.lower())

def signals(text):
    normalized=compact(text)
    return [k for k,v in INDICATORS.items() if re.search(v,text.lower() if k.endswith('Currency') else normalized)]

def window(page,right=False):
    lines=[]
    for t in sorted(page.get_text('words'),key=lambda t:t[3]):
        if right and t[0]<page.rect.width/2:continue
        if not lines or t[3]-lines[-1][0][3]>2.6:lines.append([])
        lines[-1].append(t)
    rows=[]
    for i,line in enumerate(lines):
        line.sort(key=lambda w:w[0]);text=' '.join(t[4] for t in line);s=compact(text)
        labels=[k for k,v in LABELS.items() if re.search(v,s)]
        cells=[]
        for t in line:
            n=t[4].strip('₹ `').replace('−','-')
            if re.fullmatch(r'[-–—]|\(?-?\d[\d,]*(?:\.\d+)?\)?',n):cells.append([round(t[2],1),n])
        rows.append(dict(row=i+1,labels=labels,years=re.findall(r'\b20(?:2[0-6])\b',text),cells=cells))
    # Retain unlabeled subtotals and neighbouring rows. Never sum or pick a first number here.
    anchors=[i for i,r in enumerate(rows) if 'revenue' in r['labels']]
    return [r for i,r in enumerate(rows) if (r['labels'] or r['cells'] or r['years']) and
            (i<18 or any(-3<=i-j<=10 for j in anchors) or r['labels'])]

def inspect(data,issuer,fy,kind):
    signals_by_page={};tables=[];front=[]
    with pymupdf.open(stream=data,filetype='pdf') as pdf:
        for page in pdf:
            number=page.number+1;text=page.get_text();tags=signals(text)
            for k in tags:signals_by_page.setdefault(k,[]).append(number)
            if number<=5:
                front.append(dict(pdfPage=number,signals=tags,years=sorted(set(re.findall(r'\b202[0-6](?: *[-–/] *\d\d)?\b',text)))))
            brit=issuer=='BRITANNIA'; annual=kind=='ANNUAL_REPORT'
            if brit and annual and number==PAGES[fy]:
                tables.append(dict(pdfPage=number,panel='right',rows=window(page,True)))
            elif not annual and 'consolidated' in tags and 'revenue' in tags and 'financecost' in compact(text):
                tables.append(dict(pdfPage=number,panel='full',rows=window(page)))
    return dict(front=front,signalPages=signals_by_page,tables=tables)

def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--batch',type=Path,default=Path.home()/'Downloads'/'consumer_batch.review.json')
    parser.add_argument('--out',type=Path,default=Path.home()/'Downloads'/'consumer_remaining.review.json')
    a=parser.parse_args();base=os.getenv('IIPS_EVIDENCE_ARCHIVE_DIR')
    if not base or not Path(base).is_dir():parser.error('Set IIPS_EVIDENCE_ARCHIVE_DIR to docs')
    root=Path(base).resolve()
    if a.out.exists() or a.out.resolve().is_relative_to(root):parser.error('Choose --out with a new filename outside the archive')
    batch=json.loads(a.batch.read_text(encoding='utf-8-sig'))
    if hashlib.sha256(json.dumps(batch,sort_keys=True,separators=(',',':')).encode()).hexdigest()!=PIN:
        parser.error('Expected the original 72-PDF batch report')
    results=[]
    for issuer in ('BRITANNIA','MARICO'):
        for d in batch['issuers'][issuer]['documents']:
            ref=d['externalRef'];rel=ref.removeprefix('external:');_,fy,kind,name=rel.split('/')
            path=(root/rel).resolve(strict=True)
            if not path.is_relative_to(root):parser.error('Invalid path')
            data=path.read_bytes()
            if len(data)!=d['bytes'] or hashlib.sha256(data).hexdigest()!=d['sha256']:parser.error('Changed: '+ref)
            record=inspect(data,issuer,fy,kind)
            results.append(dict(externalRef=ref,sha256=d['sha256'],**record))
            if kind=='ANNUAL_REPORT':
                print(issuer,fy,'tables:',len(record['tables']),'first 5 pages:',sorted({s for p in record['front'] for s in p['signals']}),flush=True)
    body=json.dumps(dict(schema='consumer-remaining/1',batchPin=PIN,documents=results,gateCounted=False),ensure_ascii=False)
    with a.out.open('x',encoding='utf-8') as f:f.write(body+'\n')
    print('24 hashes matched. Review:',a.out)

if __name__=='__main__':main()
