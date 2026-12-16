"""Review 7: local context for Consumer Review 6 leads. Python 3.10+, PyMuPDF.
From repo root: py scripts/consumer_v3_context.py HINDUSTAN_UNILEVER
Override pages with --annual 26 102 444 445 --slides 17 25 or --results 2 5.
Output is a review aid, not an admission. Only classification tags, numeric
observations and positions are exported. --local-text prints original context
for private inspection only; do not commit or share that terminal output.
"""
import argparse
import hashlib
import json
import os
import re
import sys
from pathlib import Path

import pymupdf

ANNUAL = 'ANNUAL_REPORT'
SLIDES = 'INVESTOR_PRESENTATION'
RESULTS = 'RESULTS_RELEASE'
DEFAULT = {ANNUAL: [26, 102, 444, 445], SLIDES: [17, 25]}
# Preserve distinctions between scope, period, measure and the meaning of nil.
TERMS = {
    'GROUP': r'consolidated|group', 'STANDALONE': r'standalone|separate financial statements',
    'DOMESTIC': r'domestic|india business', 'EXPORT': r'exports?',
    'CONTINUING': r'continuing operations', 'DISCONTINUED': r'discontinued operations',
    'ANNUAL': r'full year|financial year|year ended|annual|twelve months|12 months',
    'QUARTER': r'quarter(?:ly)?|three months|3 months|[msdj]q ?\d{2,4}|q[1-4]',
    'SEGMENT': r'segment|home care|personal care|beauty|foods?|refreshment|wellbeing',
    'VOLUME_GROWTH': r'uvg|(?:underlying )?volume (?:growth|grew|declined)',
    'VOLUME': r'volumes?', 'USG': r'usg|underlying sales growth',
    'SALES': r'sales|turnover|revenue|value growth', 'PRICE': r'pricing|prices?|upg',
    'MIX': r'mix', 'GROWTH': r'growth|grew|increased|increase',
    'DECLINE': r'declined?|decreased?|fell|negative|lower', 'FLAT': r'flat|unchanged',
    'BORROWINGS': r'borrowings?|loans?|debt', 'OVERDRAFT': r'overdrafts?',
    'LONG_DEBT': r'(?:long term|non current) (?:bank )?(?:borrowings?|loans?|debt)',
    'SHORT_DEBT': r'(?:short term|current) (?:bank )?(?:borrowings?|loans?|debt)',
    'MATURITIES': r'current (?:maturities|maturity|portion|instalments?)',
    'LEASE': r'leases?|lease liabilities', 'NIL': r'nil|none|zero',
    'NEGATION': r'no|not|without|neither', 'DEFAULT': r'default(?:s|ed)?|overdue',
    'SECURITY': r'secured|unsecured|charge|security|collateral',
    'COVENANT': r'covenants?|breaches?', 'RATIO': r'ratios?|numerator|denominator',
    'REPAYMENT': r'repaid|repayments?|repayable', 'INTEREST':r'interest|finance costs?',
    'EXCLUSION': r'excluding|excluding the impact|excludes|other than|except',
    'INR_CRORES': r'crores?|cr', 'PERCENT': r'percent|per cent',
}
PATTERNS = {k: re.compile(r'\b(?:'+v+r')\b') for k,v in TERMS.items()}
NUMBER = re.compile(r'(?<!\w)(?:\(\s*)?[+−–-]?\s*\d[\d,]*(?:\.\d+)?(?:\s*(?:%|bps\b))?\)?(?!\w)',re.I)


def sha(data):
    return hashlib.sha256(data).hexdigest()


def pages_for(review, args):
    requested = {ANNUAL: args.annual, SLIDES: args.slides, RESULTS: args.results}
    if any(requested.values()):
        return {k: sorted(set(v)) for k,v in requested.items() if v}
    if (review['issuer'],review['fiscalYear']) == ('HINDUSTAN_UNILEVER','FY2024-25'):
        return DEFAULT
    selected = {}
    for kind, doc in review['documents'].items():
        hits = {r['pdfPage'] for r in doc['leads'] if
                set(r['terms']) & {'VOLUME','MATURITIES','LONG_DEBT','PRICING'} or
                ('BORROWINGS' in r['terms'] and set(r['terms']) & {'NIL_LANGUAGE','NEAR_NIL_LANGUAGE'})}
        if hits:
            selected[kind] = sorted(hits)
    if not selected:
        raise ValueError('No leads. Specify --annual, --slides or --results with PDF page numbers.')
    return selected


def read_bytes(root, issuer, fy, kind, doc):
    prefix = f'external:{issuer}/{fy}/{kind}/'
    ref = doc['externalRef']
    name = ref.removeprefix(prefix)
    if not ref.startswith(prefix) or not name.lower().endswith('.pdf') or re.search(r'[/\\:]',name):
        raise ValueError('Invalid external reference')
    path = (root/issuer/fy/kind/name).resolve(strict=True)
    if not path.is_relative_to(root):
        raise ValueError('File outside archive root')
    data = path.read_bytes()
    if not data.startswith(b'%PDF-') or len(data)!=doc['bytes'] or sha(data)!=doc['sha256']:
        raise ValueError(kind+': bytes do not match Review 6')
    return data


def tagged(line):
    normalized = re.sub('[^a-z0-9]+',' ',line.lower()).strip()
    # Avoid interpreting the suffix of 'non-current borrowings' as short debt.
    events = []
    for tag,rx in PATTERNS.items():
        for match in rx.finditer(normalized):
            if tag=='SHORT_DEBT' and normalized[:match.start()].endswith('non '):
                continue
            events.append((match.start(),tag))
    # Map normalized token offsets back to the original line, not the text itself.
    tokens=list(re.finditer('[a-z0-9]+',line.lower()))
    return [(tokens[normalized[:pos].count(' ')].start(),tag) for pos,tag in sorted(events)]


def classify(line):
    return [tag for _,tag in tagged(line)]


def context(page, leads, local):
    # Same baselines as Review 6. Retain horizontal positions so a year, a
    # percentage and the label in another column are not silently paired.
    groups=[]
    for w in sorted(page.get_text('words'),key=lambda w:w[3]):
        if not groups or w[3]-groups[-1][0][3]>3:
            groups.append([])
        groups[-1].append(w)
    if not groups:
        return {'status':'NO_TEXT_LAYER','rows':[]}
    fragments=[]
    for group in groups:
        group.sort(key=lambda w:w[0])
        line=' '.join(w[4] for w in group)
        cells=[]
        for word in group:
            if not cells or word[0]-cells[-1][-1][2]>16:
                cells.append([])
            cells[-1].append(word)
        parts=[]
        for cell in cells:
            raw=' '.join(w[4] for w in cell)
            events=tagged(raw)
            events.extend((m.start(),m.group().strip()) for m in NUMBER.finditer(raw))
            periods=re.findall(r'\b(?:FY|[MSDJ]Q|Q[1-4])\s*\d{2,4}(?:[-/–]\d{2,4})?\b',raw,re.I)
            if events or periods or raw in ('–','-','—'):
                parts.append({'x':round(cell[0][0]),'orderedContext':[t for _,t in sorted(events)],'periods':periods,
                              'dashOnly':raw in ('–','-','—')})
        y=round(group[0][3])
        fragments.append((line,dict(y=y,cells=parts)))
    focus={i for i,(line,row) in enumerate(fragments) if
           any(abs(row['y']-y)<=4 for y in leads) or
           set(classify(line)) & {'BORROWINGS','VOLUME','VOLUME_GROWTH','USG','PRICE','MATURITIES','LONG_DEBT'}}
    nearby={j for i in focus for j in range(max(0,i-4),min(len(groups),i+5))}
    rows=[]
    for i,(line,row) in enumerate(fragments):
        # Include column headings and detached chart labels outside the window.
        if i in nearby or re.search(r'%|\b20\d\d\b|\bFY\s*\d',line,re.I) or set(classify(line)) & {'ANNUAL','QUARTER','GROUP','STANDALONE','DOMESTIC'}:
            if local and i in nearby:
                print(row['y'],line)
            if row['cells']:
                rows.append(dict(focus=i in focus,**row))
    return {'status':'REVIEW_ONLY' if focus else 'NO_TARGET_ROW','rows':rows}


def run(args):
    issuer,fy=args.issuer,args.fy
    if not re.fullmatch(r'[A-Z0-9_]+',issuer) or not re.fullmatch(r'FY20\d\d-\d\d',fy):
        raise ValueError('Invalid issuer or fiscal year')
    path=args.input or Path('pilot')/f'{issuer}_{fy}'/'consumer_v3_evidence.review6.json'
    raw=path.read_bytes()
    review=json.loads(raw.decode('utf-8-sig'))
    if review['issuer']!=issuer or review['fiscalYear']!=fy:
        raise ValueError('Review 6 issuer or period mismatch')
    root=Path(os.environ['IIPS_EVIDENCE_ARCHIVE_DIR']).resolve(strict=True)
    output=Path.home()/'Downloads'/f'{issuer}_{fy}_context.review7.json'
    if output.exists():
        raise ValueError('Review 7 already exists in Downloads. Rename it before rerunning.')
    result=dict(issuer=issuer,fiscalYear=fy,status='REVIEW_ONLY',review6Sha256=sha(raw),
                registerDigest=review['registerDigest'],documents={})
    for kind,pages in pages_for(review,args).items():
        if kind not in (ANNUAL,SLIDES,RESULTS):
            raise ValueError('Unknown document kind')
        doc=review['documents'][kind]
        data=read_bytes(root,issuer,fy,kind,doc)
        records=[]
        with pymupdf.open(stream=data,filetype='pdf') as pdf:
            if pdf.needs_pass or len(pdf)!=doc['pageCount']:
                raise ValueError('Encrypted PDF or page-count mismatch')
            for n in pages:
                if not 1<=n<=len(pdf):
                    raise ValueError(f'{kind}: invalid page {n}')
                print(kind,'PDF',n,end='\n' if args.local_text else ': ')
                ys=[lead['y'] for lead in doc['leads'] if lead['pdfPage']==n]
                record=context(pdf[n-1],ys,args.local_text)
                records.append(dict(pdfPage=n,**record))
                print(record['status'],len(record['rows']),'rows')
        result['documents'][kind]=dict(sha256=doc['sha256'],pages=records)
    output.parent.mkdir(exist_ok=True)
    with output.open('x',encoding='utf-8') as stream:
        json.dump(result,stream,ensure_ascii=False,allow_nan=False)
    print('Share only the JSON in Downloads:',output.name)


if __name__=='__main__':
    parser=argparse.ArgumentParser(description='Local Consumer context scan. No filing excerpts in JSON.')
    parser.add_argument('issuer')
    parser.add_argument('--fy',default='FY2024-25')
    parser.add_argument('--input',type=Path,help='path to Review 6')
    for flag in ('annual','slides','results'):
        parser.add_argument('--'+flag,type=int,nargs='+',help='one-based PDF page numbers')
    parser.add_argument('--local-text',action='store_true',help='Private console inspection only. Do not share console text.')
    try:
        run(parser.parse_args())
    except (OSError,ValueError,KeyError,TypeError,RuntimeError) as exc:
        print('Stopped:',exc if not isinstance(exc,OSError) else f'{exc.strerror}: {Path(exc.filename).name if exc.filename else "input"}',file=sys.stderr)
        sys.exit(1)
