"""Read-only correction scan. Uses the previous consumer_batch_layout.py beside this file."""
import argparse
import hashlib
import json
import os
from pathlib import Path
import re
import pymupdf
from consumer_batch_layout import page_info, compact, PIN


def scan(data, year):
    leads = []
    markers = {key: [] for key in ('indiaName','indiaISIN','indiaExchange','bangladeshName','taka','inr','yearEnd')}
    patterns = {'indiaName':r'marico(?:limited|ltd)', 'indiaISIN':'ine196a01026',
                'indiaExchange':r'nseindia|bseindia|nationalstockexchangeofindia',
                'bangladeshName':'maricobangladesh',
                'yearEnd':rf'(?:31(?:st)?march|march31(?:st)?){year}'}
    with pymupdf.open(stream=data,filetype='pdf') as pdf:
        if pdf.needs_pass or not len(pdf):
            raise ValueError('Locked or empty report')
        for page in pdf:
            n=page.number+1
            text=page.get_text()
            s=compact(text)
            for k,p in patterns.items():
                if re.search(p,s): markers[k].append(n)
            if re.search(r'\b(?:BDT|taka)\b|৳',text,re.I):markers['taka'].append(n)
            if re.search(r'\bINR\b|₹',text,re.I):markers['inr'].append(n)
            if 'statementofprofit' in s or ('financecost' in s and ('revenue' in s or 'depreciation' in s)):
                for panel in page_info(page):
                    labels={k for r in panel['rows'] for k in r['labels']}
                    if len(labels)>=2 and 'standalone' not in panel['signals']:
                        leads.append(panel)
        pages=len(pdf)
    flags=[]
    if not markers['indiaName'] or not (markers['indiaISIN'] or markers['indiaExchange']):flags.append('CHECK_INDIA_IDENTITY')
    if any(n<=3 for n in markers['bangladeshName']) or len(markers['bangladeshName'])>len(markers['indiaName']):flags.append('CHECK_BANGLADESH_ENTITY')
    if not any('consolidated' in t['signals'] and 'crore' in t['signals'] and 'pnl' in t['signals']
               and any(str(year) in r['years'] for r in t['rows']) for t in leads):flags.append('CHECK_PERIOD_SCOPE_OR_UNIT')
    return dict(pageCount=pages,signalPages=markers,layouts=leads,flags=flags)


def main():
    ap=argparse.ArgumentParser(description=__doc__)
    downloads=Path.home()/'Downloads'
    ap.add_argument('--batch',type=Path,default=downloads/'consumer_batch.review.json')
    ap.add_argument('--out',type=Path,default=downloads/'consumer_marico.review.json')
    a=ap.parse_args()
    root=os.getenv('IIPS_EVIDENCE_ARCHIVE_DIR')
    if not root or not Path(root).is_dir():ap.error('Set IIPS_EVIDENCE_ARCHIVE_DIR to docs')
    docs=Path(root).resolve()
    corrections=docs.parent/'corrections'
    if a.out.exists() or a.out.resolve().is_relative_to(docs.parent):ap.error('Choose a new --out filename outside the evidence tree')
    batch=json.loads(a.batch.read_text(encoding='utf-8-sig'))
    if hashlib.sha256(json.dumps(batch,sort_keys=True,separators=(',',':')).encode()).hexdigest()!=PIN:
        ap.error('Expected the original 72-PDF review')
    seen={d['sha256'] for v in batch['issuers'].values() for d in v['documents']}
    reports=[]
    for year in range(2023,2027):
        fy=f'FY{year-1}-{year%100:02}'
        prefix=f'MARICO/{fy}/ANNUAL_REPORT/'
        old=next(d for d in batch['issuers']['MARICO']['documents'] if d['externalRef'].startswith('external:'+prefix))
        base=docs if year==2023 else corrections
        folder=base/prefix
        files=[p for p in folder.iterdir() if p.is_file() and p.suffix.lower()=='.pdf'] if folder.is_dir() else []
        if len(files)!=1:ap.error(f'{folder}: expected one PDF, found {len(files)}')
        path=files[0]
        if not path.resolve().is_relative_to(base.resolve()):ap.error('Path outside archive')
        data=path.read_bytes();digest=hashlib.sha256(data).hexdigest()
        if year==2023 and digest!=old['sha256']:ap.error('FY2022-23 original has changed')
        if year!=2023 and digest in seen:ap.error(f'{fy}: duplicate or original PDF, not a correction')
        seen.add(digest)
        result=scan(data,year)
        reports.append(dict(fiscalYear=fy,archive=base.name,relativeRef=prefix+path.name,sha256=digest,
                            originalSha256=old['sha256'],bytes=len(data),**result))
        print(fy,len(result['layouts']),'layout leads;',result['flags'] or 'no automatic flags',flush=True)
    body=dict(schema='consumer-marico-corrections/1',batchPin=PIN,issuer='MARICO',status='SCREEN_ONLY',reports=reports)
    with a.out.open('x',encoding='utf-8') as f:json.dump(body,f,ensure_ascii=False)
    print('Review:',a.out)

if __name__=='__main__':main()
