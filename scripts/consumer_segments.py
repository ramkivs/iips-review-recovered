"""FY25 retail/restaurant evidence scan. Requires Python 3.10+ and PyMuPDF.
Read-only PDFs; output only page references, numeric cells and controlled tags.
"""
import argparse
from hashlib import sha256
import json
import os
from pathlib import Path
import re
import pymupdf

FILES = {
    'AVENUE_SUPERMARTS': ('dmart-annual-report-2024-25.pdf',3374853,'retailer',
        {'legalName':'avenuesupermarts(?:limited|ltd)','brand':'dmart','retail':'retail','stores':'supermarkets?|hypermarkets?|stores?'}),
    'JUBILANT_FOODWORKS': ('jubilant-foodworks-annual-report-2024-25.pdf',30501976,'restaurant',
        {'legalName':'jubilantfoodworks(?:limited|ltd)','brand':'dominos','restaurants':'restaurant|qsr','franchise':'franchise|foodservice'}),
}
FY='FY2024-25'
FIELDS={
    'revenue':r'revenuefromoperations|operatingrevenue', 'goods':'saleofgoods|saleofproducts',
    'otherOperating':'otheroperating', 'otherIncome':'otherincome', 'totalIncome':'totalincome',
    'pbt':r'profit(?:or)?(?:loss)?before(?:income)?tax|profitbeforeexceptional',
    'exceptional':'exceptionalitem', 'finance':'financecost|financeexpense|financecharge',
    'da':'depreciation|amorti[sz]ation', 'expenses':'totalexpenses',
    'tax':'taxexpense|currenttax|deferredtax','pat':'profitfortheyear|profitaftertax',
    'owners':'owners|equityholders','minority':'noncontrollinginterest',
}
FLAGS={
    'consolidated':'consolidated','standalone':'standalone|separatefinancialstatements',
    'pnl':'statementofprofit(?:and|or)?loss','annual':'years?ended|financialyearended',
    'march25':'31(?:st)?march2025|march31(?:st)?2025|31032025',
    'march24':'31(?:st)?march2024|march31(?:st)?2024|31032024',
    'crore':'crore','million':'million|inmn','lakh':'lakh|inlac','thousand':'inthousand',
    'quarter':'quarterended','restated':'restated|regrouped|reclassified',
    'acquisition':'acquisition|businesscombination','discontinued':'discontinuedoperations',
    'scopeChange':'changeinscope|changeinownership|subsidiarywitheffect',
    'principalActivity':'principalactivit|primarilyengaged|engagedinthe|natureofbusiness',
    'audit':'independentauditor|auditorsreport|wehaveaudited',
}

def compact(s):return re.sub('[^a-z0-9]','',s.lower())
def tags(s,patterns):return [k for k,v in patterns.items() if re.search(v,s)]

def table(words):
    groups=[]
    for t in sorted(words,key=lambda t:t[3]):
        if not groups or t[3]-groups[-1][0][3]>2.6:groups.append([])
        groups[-1].append(t)
    rows=[];prev='';keep=set()
    for i,group in enumerate(groups):
        line=sorted(group,key=lambda w:w[0]);raw=' '.join(w[4] for w in line);s=compact(raw)
        labels=tags(s,FIELDS)
        if not labels:
            labels=[k for k in tags(prev+s,FIELDS) if k not in tags(prev,FIELDS)]
        prev=s
        cells=[]
        for w in line:
            token=w[4].strip('₹ `').replace('−','-')
            if re.fullmatch(r'[-–—]|\(?-?\d[\d,]*(?:\.\d+)?%?\)?',token):
                cells.append([round(w[2],1),token])
        years=re.findall(r'\b202[345]\b',raw)
        flags=tags(s,FLAGS)
        if labels:keep.update(range(i-1,i+4))
        if flags or years or i<12:keep.add(i)
        rows.append(dict(row=i+1,labels=labels,years=years,signals=flags,cells=cells))
    return [r for i,r in enumerate(rows) if i in keep and (r['labels'] or r['signals'] or r['cells'] or r['years'])]

def scan(data,identity):
    markers={};layouts=[];textPages=0
    with pymupdf.open(stream=data,filetype='pdf') as pdf:
        if pdf.needs_pass or not len(pdf):raise ValueError('Locked or empty PDF')
        for page in pdf:
            n=page.number+1
            s=compact(page.get_text());textPages+=int(len(s)>40)
            for k in tags(s,{**identity,**FLAGS}):markers.setdefault(k,[]).append(n)
            if not ('statementofprofit' in s or len(tags(s,FIELDS))>=3):continue
            words=page.get_text('words');panels={'full':words}
            if page.rect.width>page.rect.height:
                mid=page.rect.width/2
                panels.update(left=[t for t in words if t[0]<mid],right=[t for t in words if t[0]>=mid])
            for panel,group in panels.items():
                normalized=compact(' '.join(w[4] for w in group))
                flags=tags(normalized,FLAGS)
                rows=table(group);keys={k for r in rows for k in r['labels']}
                core=keys.intersection({'pbt','da','finance','revenue'})
                if len(core)<3 and not ('pnl' in flags and len(core)>=1):continue
                if 'standalone' in flags and 'consolidated' not in flags:continue
                layouts.append(dict(pdfPage=n,panel=panel,signals=flags,core=sorted(core),rows=rows))
        count=len(pdf)
    possible=sorted({t['pdfPage'] for t in layouts if 'consolidated' in t['signals'] and 'standalone' not in t['signals'] and len(t['core'])==4})
    warnings=[]
    if not markers.get('legalName'):warnings.append('CHECK_ENTITY')
    if not markers.get('march25'):warnings.append('CHECK_PERIOD')
    if not possible:warnings.append('CHECK_CONSOLIDATED_LAYOUT')
    if not textPages:warnings.append('NO_TEXT_LAYER')
    return dict(pageCount=count,textPages=textPages,signalPages=markers,possiblePnlPages=possible,layouts=layouts,warnings=warnings)

def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--out',type=Path,default=Path.home()/'Downloads'/'consumer_segments.review.json')
    a=parser.parse_args();base=os.getenv('IIPS_EVIDENCE_ARCHIVE_DIR')
    if not base or not Path(base).is_dir():parser.error('Set IIPS_EVIDENCE_ARCHIVE_DIR to docs')
    root=Path(base).resolve();out=a.out.resolve()
    if out.is_relative_to(root) or out.exists() or not out.parent.is_dir():parser.error('Use --out with a new filename in an existing folder outside docs')
    docs=[]
    for issuer,(name,size,segment,identity) in FILES.items():
        rel=f'{issuer}/{FY}/ANNUAL_REPORT/{name}'
        path=(root/rel).resolve()
        if not path.is_relative_to(root) or not path.is_file():parser.error('Missing or invalid archive reference: '+rel)
        data=path.read_bytes()
        if len(data)!=size or not data.startswith(b'%PDF-'):parser.error('Unexpected size or PDF header: '+rel)
        digest=sha256(data).hexdigest()
        print('Scanning',issuer,flush=True)
        result=scan(data,identity)
        docs.append(dict(issuer=issuer,folderYear=FY,segmentCandidate=segment,externalRef='external:'+rel,
                         bytes=len(data),sha256=digest,**result))
        print(issuer,digest,'P&L leads:',result['possiblePnlPages'],'warnings:',result['warnings'])
    report=dict(schema='consumer-segments/1',status='SCREEN_ONLY',sealed=False,gateCounted=False,
                cellFormat='PDF right edge and numeric token; includes note numbers and comparatives',documents=docs)
    content=json.dumps(report,ensure_ascii=False,allow_nan=False,separators=(',',':'))
    with out.open('x',encoding='utf-8') as stream:stream.write(content+'\n')
    print('Review:',out)

if __name__=='__main__':main()
