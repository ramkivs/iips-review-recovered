"""Read-only filing scan; writes a new Review 6 evidence sidecar, never scores.
Python 3.10+, PyMuPDF. Run from repo root with IIPS_EVIDENCE_ARCHIVE_DIR set:
  py scripts/consumer_v3_evidence.py HINDUSTAN_UNILEVER
Optional --market FILE: JSON with issuer, securityId, filedAt, assessmentAsOf,
prices (platform PriceRecord array), corporateActions. Only preliminary arithmetic;
platform selectPrice must still verify identity, actions, source and chronology.
"""
import argparse
import hashlib
import json
import math
import os
import re
import sys
from datetime import date
from pathlib import Path

import pymupdf

REGISTERS = Path('iips-platform/qualification/hospitality-batch-1/external-registers')
KINDS = ('ANNUAL_REPORT', 'INVESTOR_PRESENTATION', 'RESULTS_RELEASE')
TERMS = {
    'VOLUME': r'\b(?:uvg|volume growth|volume declined|volume grew|volumes?)\b',
    'SALES': r'\b(?:usg|turnover|sales|revenue|value growth)\b',
    'PRICING': r'\b(?:pricing|price(?:s| led| mix| growth| realisation)?|realizations?)\b',
    'MATURITIES': r'\bcurrent (?:maturit(?:y|ies)|portion|instalments?)\b',
    'LONG_DEBT': r'\b(?:non current|long term) (?:bank )?(?:borrowings?|loans?|debt)\b',
    'BORROWINGS': r'\b(?:borrowings?|bank overdrafts?|debt free|borrowed funds)\b',
    'NIL_LANGUAGE': r'\b(?:nil|none|no|does not have|did not have|has not|zero)\b',
}
PERCENT = re.compile(r'(?<![\d.])(?:[−–+\-]?\s*\d+(?:\.\d+)?\s*%|\(\s*\d+(?:\.\d+)?\s*%\s*\))')


def sha(data):
    return hashlib.sha256(data).hexdigest()


def normalize(s):
    return re.sub('[^a-z0-9]+', ' ', s.lower()).strip()


def coordinates(page, year, annual=True):
    """Return row-level search leads. Same-row percentages may be other periods."""
    words = page.get_text('words')
    if not words:
        return None
    leads = []
    spread = annual and page.rect.width > 1.25 * page.rect.height
    # Treat only wide A3-like annual spreads as separate panels in caller.
    if page.rect.width < 1000:
        spread = False
    for panel in (('left','right') if spread else ('full',)):
        cells = [w for w in words if not spread or (w[0]+w[2] < page.rect.width) == (panel=='left')]
        rows = []
        for cell in sorted(cells,key=lambda w:w[3]):
            if not rows or cell[3]-rows[-1][0][3] > 3:
                rows.append([])
            rows[-1].append(cell)
        lines = [' '.join(w[4] for w in sorted(row,key=lambda w:w[0])) for row in rows]
        whole = normalize(' '.join(lines))
        markers = [tag for tag,rx in {
            'CONSOLIDATED':r'\bconsolidated\b', 'STANDALONE':r'\bstandalone\b',
            'ANNUAL':rf'\b(?:full year|year ended|fy ?(?:{year}|{year%100:02}|{year-1} {year%100:02}))\b',
            'QUARTER':r'\b(?:quarter|mq ?\d+|q[1-4])\b',
            'DOMESTIC':r'\b(?:domestic|india business)\b'}.items() if re.search(rx,whole)]
        for i,line in enumerate(lines):
            norm = normalize(line)
            tags = [k for k,rx in TERMS.items() if re.search(rx,norm)]
            pricing = any(t in tags for t in ('VOLUME','PRICING','SALES'))
            debt = any(t in tags for t in ('BORROWINGS','LONG_DEBT','MATURITIES'))
            if not pricing and not debt:
                continue
            nearby = normalize(' '.join(lines[max(i-1,0):i+2]))
            if debt and 'NIL_LANGUAGE' not in tags and re.search(TERMS['NIL_LANGUAGE'],nearby):
                tags.append('NEAR_NIL_LANGUAGE')
            percentages = [v.strip() for v in PERCENT.findall(line)] if pricing else []
            if not debt and not percentages and 'VOLUME' not in tags and 'PRICING' not in tags:
                continue
            adjacent = []
            if pricing and not percentages:
                for j in (i-1,i+1):
                    if 0<=j<len(lines):
                        adjacent.extend(v.strip() for v in PERCENT.findall(lines[j]))
            leads.append(dict(adjacentPercentTokens=adjacent, panel=panel, y=round(rows[i][0][3]), markers=markers,
                              terms=tags, sameRowPercentTokens=percentages))
    return leads


def scan(root, issuer, doc, prior, year):
    kind,fy,ref=doc['docType'],doc['fiscalYear'],doc['externalRef']
    prefix=f'external:{issuer}/{fy}/{kind}/'
    name=ref.removeprefix(prefix)
    if not ref.startswith(prefix) or not name.lower().endswith('.pdf') or re.search(r'[/\\:]',name):
        raise ValueError('Invalid archive reference')
    path=(root/issuer/fy/kind/name).resolve(strict=True)
    if not path.is_relative_to(root):
        raise ValueError('Outside configured archive')
    data=path.read_bytes()
    if (not doc['isPdf'] or not data.startswith(b'%PDF-') or len(data)!=doc['bytes'] or
            sha(data)!=doc['sha256'] or prior['sha256']!=doc['sha256'] or prior['fileName']!=name
            or prior['byteLength']!=len(data)):
        raise ValueError(f'{kind}: archive, register or Review 5 mismatch')
    hits,unreadable=[],[]
    with pymupdf.open(stream=data,filetype='pdf') as pdf:
        if pdf.needs_pass or prior['pageCount']!=len(pdf):
            raise ValueError(f'{kind}: encrypted or page count mismatch')
        for page in pdf:
            leads=coordinates(page,year,kind=='ANNUAL_REPORT')
            if leads is None:
                unreadable.append(page.number+1)
            for lead in leads or []:
                hits.append(dict(pdfPage=page.number+1,**lead))
    def pages(*tags):
        return sorted({h['pdfPage'] for h in hits if set(tags).intersection(h['terms'])})
    print(kind, 'volume:',pages('VOLUME'),'debt/nil leads:',pages('MATURITIES','LONG_DEBT','NIL_LANGUAGE','NEAR_NIL_LANGUAGE'), 'no text:',unreadable)
    return dict(externalRef=ref,sha256=doc['sha256'],bytes=len(data),pageCount=prior['pageCount'],
                noTextPages=unreadable,leads=hits)


def market_review(path, issuer, period, raw):
    if not path:
        return {'status':'PENDING_R6_PRICE','acceptedSources':['PIT_D01','DATASET_EOD']}
    data=path.read_bytes()
    m=json.loads(data.decode('utf-8-sig'))
    sid=m['securityId']
    if m['issuer']!=issuer or not sid or not isinstance(m['corporateActions'],list):
        raise ValueError('Market evidence identity or actions missing')
    filed=date.fromisoformat(m['filedAt'][:10])
    asof=date.fromisoformat(m['assessmentAsOf'][:10])
    if not period<=filed<=asof:
        raise ValueError('Invalid filing/assessment chronology')
    prices=[p for p in m['prices'] if p['securityId']==sid and date.fromisoformat(p['asOf'])<=asof]
    result=dict(inputSha256=sha(data),securityId=sid,assessmentAsOf=asof.isoformat(),filedAt=filed.isoformat())
    if not prices:
        return dict(result,status='NO_ELIGIBLE_DATE')
    latest=max(p['asOf'] for p in prices)
    selected=[p for p in prices if p['asOf']==latest]
    if len(selected)!=1:
        return dict(result,status='AMBIGUOUS_PRICE')
    p=selected[0]
    d=date.fromisoformat(latest)
    def positive(n):
        return type(n) in (int,float) and math.isfinite(n) and n>0
    if (d<filed or (asof-d).days>7 or p['currency']!='INR' or not positive(p['value'])
            or p['source'] not in ('PIT_D01','DATASET_EOD') or not p['sourceRef']
            or p['kind'] not in ('CLOSE','LAST','VWAP')):
        return dict(result,status='PRICE_REVIEW_FAILED')
    if m['corporateActions'] or p['adjustment'] is not None:
        return dict(result,status='REQUIRES_PLATFORM_ACTION_REVIEW')
    shares=raw['SHARES_OUTSTANDING']; earnings=raw['NET_PROFIT_ATTRIBUTABLE_TO_OWNERS']
    if (shares['unit']!='COUNT' or type(shares['value']) is not int or not positive(shares['value'])
            or earnings['unit']!='INR_CRORES' or not positive(earnings['value'])):
        return dict(result,status='REQUIRES_SHARES_OR_EARNINGS')
    return dict(result,status='ILLUSTRATIVE_ONLY_PENDING_PLATFORM_R6',priceDate=latest,
                priceINR=p['value'],source=p['source'],
                indicativePE=p['value']*shares['value']/(earnings['value']*10000000))


def run(args):
    issuer,fy=args.issuer,args.fy
    if not re.fullmatch('[A-Z0-9_]+',issuer) or not re.fullmatch(r'FY20\d\d-\d\d',fy):
        raise ValueError('Invalid issuer or FY')
    year=int(fy[2:6])+1
    if year%100!=int(fy[-2:]):
        raise ValueError('Inconsistent fiscal year')
    source=args.input or Path('pilot')/f'{issuer}_{fy}'/'consumer_v3_raw_extraction.review5.json'
    target=source.with_name('consumer_v3_evidence.review6.json')
    if target.exists():
        raise ValueError('Review 6 exists; rename it before rerunning')
    data=source.read_bytes()
    prior=json.loads(data.decode('utf-8-sig'))
    reg=json.loads((args.register_dir/(issuer.lower()+'.json')).read_text(encoding='utf-8-sig'))
    digest=reg.pop('registerDigest')
    if (sha(json.dumps(reg,separators=(',',':'),ensure_ascii=False,allow_nan=False).encode())!=digest
            or digest!=prior['registerDigest'] or issuer!=reg['issuerFolder'] or issuer!=prior['issuer']
            or prior['scope']!='CONSOLIDATED' or prior['engineVersion']!='3.0.0' or reg['refusals']):
        raise ValueError('Register digest, issuer, scope or version mismatch, or register refusals')
    period=date(year,3,31)
    out=dict(issuer=issuer,fiscalYear=fy,registerDigest=digest,inputSha256=sha(data),
             status='REVIEW_ONLY',documents={},pricing='REQUIRES_SAME_BASIS_ANNUAL_CONSOLIDATED_GROWTH_PAIR',
             debt='REQUIRES_EXPLICIT_COMPONENT_EVIDENCE')
    root=Path(os.environ['IIPS_EVIDENCE_ARCHIVE_DIR']).resolve(strict=True)
    for kind in KINDS:
        docs=[d for d in reg['documents'] if d['fiscalYear']==fy and d['docType']==kind]
        refs=[d for d in prior['archiveDocuments'] if d['fiscalYear']==fy and d['documentKind']==kind]
        if len(docs)!=1 or len(refs)!=1 or docs[0]['periodEnd']!=period.isoformat():
            raise ValueError(f'{kind}: expected one matching document in both register and input')
        out['documents'][kind]=scan(root,issuer,docs[0],refs[0],year)
    out['valuation']=market_review(args.market,issuer,period,prior['rawFinancialInputsByFiscalYear'][fy])
    with target.open('x',encoding='utf-8') as f:
        json.dump(out,f,ensure_ascii=False,indent=2,allow_nan=False)
        f.write('\n')
    print('Valuation:',out['valuation']['status'],'| Written:',target.name)


if __name__=='__main__':
    parser=argparse.ArgumentParser(description='Consumer Review 6: local pricing, debt and market evidence screening')
    parser.add_argument('issuer')
    parser.add_argument('--fy',default='FY2024-25')
    parser.add_argument('--input',type=Path)
    parser.add_argument('--register-dir',type=Path,default=REGISTERS)
    parser.add_argument('--market',type=Path,help='Optional local market evidence JSON, not a filing')
    try:
        run(parser.parse_args())
    except (OSError,ValueError,KeyError,TypeError,RuntimeError) as exc:
        print('Stopped:',exc if not isinstance(exc,OSError) else f'{exc.strerror}: {Path(exc.filename).name if exc.filename else "input"}',file=sys.stderr)
        sys.exit(1)
