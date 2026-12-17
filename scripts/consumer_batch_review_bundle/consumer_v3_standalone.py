"""Consumer pilot evidence pipeline. Python >=3.10 + PyMuPDF. Run from repo root.
py scripts/consumer_v3_standalone.py HINDUSTAN_UNILEVER
py scripts/consumer_v3_standalone.py --all --fy FY2024-25 FY2025-26
Read-only inputs. One new, deterministic evidence review per issuer and period.
No gate, seal, automatic promotion, network requests or market-data assumptions.
"""
import argparse
import json
import math
import os
import re
import statistics
from pathlib import Path

import pymupdf
import hashlib
from decimal import Decimal

# Annual P&L
ISSUERS = ('HINDUSTAN_UNILEVER', 'NESTLE_INDIA', 'BRITANNIA', 'DABUR', 'MARICO', 'ASIAN_PAINTS')
REGISTER_DIR = Path('iips-platform/qualification/hospitality-batch-1/external-registers')
RAW = 'consumer_v3_raw_extraction.json'
LABELS = {
    'REVENUE_FROM_OPERATIONS': r'(?:total )?revenue from operations(?: net)?',
    'PROFIT_BEFORE_TAX': r'profit before (?:income )?tax(?:ation| expense)?',
    'FINANCE_COSTS': r'finance costs?',
    'DEPRECIATION_AND_AMORTISATION': r'depreciation and amorti[sz]ation(?: expenses?)?',
}
FIELDS = (*LABELS, 'TAX_EXPENSE', 'TOTAL_EQUITY', 'CASH_AND_CASH_EQUIVALENTS',
          'CURRENT_INVESTMENTS', 'GROSS_DEBT', 'SHARES_OUTSTANDING',
          'NET_PROFIT_ATTRIBUTABLE_TO_OWNERS', 'CM_PRICE_CONTRIBUTION_PCT')
UNITS = {'SHARES_OUTSTANDING': 'COUNT', 'CM_PRICE_CONTRIBUTION_PCT': 'PERCENT'}
TITLE = re.compile(r'\bconsolidated (?:financial )?statement of profit (?:and )?loss\b')
NUMBER = re.compile(r'(?:\d+|\d{1,3}(?:,\d{2})*,\d{3}|\d{1,3}(?:,\d{3})+)(?:\.\d+)?')


def sha(data):
    return hashlib.sha256(data).hexdigest()


def load_register(path, issuer):
    obj = json.loads(path.read_text(encoding='utf-8-sig'))
    expected = obj.pop('registerDigest')
    # Match register writer's JSON.stringify, not a hash of the indented file.
    compact = json.dumps(obj, ensure_ascii=False, separators=(',', ':'), allow_nan=False)
    if sha(compact.encode()) != expected or obj['issuerFolder'] != issuer:
        raise ValueError('register digest or issuer mismatch')
    docs = obj['documents']
    if (obj['refusals'] or obj['counts']['documentsRefused'] or
            len(docs) != obj['counts']['documentsRegistered'] or
            sum(d['bytes'] for d in docs) != obj['counts']['totalBytes']):
        raise ValueError('register has refusals or inconsistent counts')
    reports = [d for d in docs if d['docType'] == 'ANNUAL_REPORT']
    if not reports or len({d['fiscalYear'] for d in reports}) != len(reports):
        raise ValueError('missing or duplicate annual reports')
    return expected, reports


def words_only(text):
    return re.sub('[^a-z]+', ' ', text.lower()).strip()


def rows(words):
    # PDF text streams often put each cell in its own block. Rebuild by baseline.
    result = []
    for w in sorted(words, key=lambda w: w[3]):
        if not result or w[3] - result[-1][0][3] > 3:
            result.append([])
        result[-1].append(w)
    return [sorted(row, key=lambda w: w[0]) for row in result]


def amount(text):
    text = text.replace('−', '-').lstrip('₹')
    negative = text.startswith('(') and text.endswith(')')
    raw = text[1:-1] if negative else text.removeprefix('-')
    if not NUMBER.fullmatch(raw):
        return None
    n = Decimal(raw.replace(',', ''))
    if negative or text.startswith('-'):
        n = -n
    return int(n) if n == int(n) else float(n)


def scan_page(words, end):
    """Accept only clear, side-by-side March annual columns; no first-number guess."""
    lines = rows(words)
    text = ' '.join(w[4] for row in lines for w in row)
    normalized = words_only(text)
    if not TITLE.search(normalized):
        return None
    if re.search(r'\bstandalone\b|\bnotes to (?:the )?consolidated\b', normalized):
        return None
    if (not re.search(r'\bcrores?\b', normalized) or re.search(r'\b(?:million|millions|lakhs?)\b', normalized)
            or not re.search(r'year ended|years ended', normalized)
            or re.search(r'\b(?:15|fifteen|18|eighteen|9|nine)\s*[- ]?months?', text, re.I)):
        return None
    # Require an actual March 31 header, not merely the folder-derived year.
    if not re.search(r'31(?:st)?[ ,.-]*march|march[ ,.-]*31', text, re.I):
        return None
    # A title can repeat the year, and a two-page spread can repeat both
    # columns. Only consider adjacent year pairs on the same header line.
    matches = []
    for line in lines:
        headers = [w for w in line if w[4].strip(',.') in (str(end), str(end-1))]
        for a, b in zip(headers, headers[1:]):
            if a[4].strip(',.') == b[4].strip(',.') or not 35 <= b[2] - a[2] <= 240:
                continue
            years = (a,b) if a[4].strip(',.') == str(end) else (b,a)
            preceding = [w[2] for w in headers if w[2] < a[2]]
            values = read_columns(lines, years, max(preceding, default=0))
            if 'REVENUE_FROM_OPERATIONS' in values and len(values) >= 2:
                matches.append(values)
    return matches[0] if len(matches) == 1 else None


def read_columns(lines, years, start):
    current, prior = years
    gap = abs(current[2] - prior[2])
    right = max(current[2], prior[2]) + min(34, gap * .39)
    found = {k: [] for k in LABELS}
    for row in lines:
        if row[0][3] <= max(current[3], prior[3]):
            continue
        # Ignore unrelated cells and signs on the facing page.
        row = [w for w in row if start <= w[0] <= right]
        # Locate both amount columns by right edge. Note numbers are not values.
        pair = []
        for header in years:
            cells = [w for w in row if abs(w[2] - header[2]) < min(34, gap * .39) and amount(w[4]) is not None]
            if len(cells) != 1:
                break
            pair.append(cells[0])
        if len(pair) != 2:
            continue
        left = min(w[0] for w in pair)
        if any(w[4] in ('(', ')', '-', '−', '–') and w[2] >= left-6 for w in row):
            continue
        label = words_only(' '.join(w[4] for w in row if w[2] < left).replace('&', ' and '))
        label = re.sub(r'^(?:[ivx]+|[a-z]) ', '', label)
        label = re.sub(r' (?:i|ii|iii|iv|v|vi|vii|viii|ix|x)(?: [ivx]+)*$', '', label)
        for key, pattern in LABELS.items():
            if re.fullmatch(pattern, label):
                found[key].append(amount(pair[0][4]))
    return {key: vals[0] for key, vals in found.items() if len(vals) == 1}


def scan(data, year):
    matches = []
    with pymupdf.open(stream=data, filetype='pdf') as pdf:
        if pdf.needs_pass:
            raise ValueError('encrypted PDF')
        for page in pdf:
            words = page.get_text('words')
            if not any(w[4].lower() == 'consolidated' for w in words):
                continue
            result = scan_page(words, year)
            if result and 'REVENUE_FROM_OPERATIONS' in result and len(result) >= 2:
                matches.append((page.number + 1, result))
        count = len(pdf)
    return count, matches



# Capital structure
SHORT = 'SHORT_TERM_BORROWINGS'
MATURITY = 'CURRENT_MATURITIES_OF_LONG_TERM_DEBT'
LONG = 'LONG_TERM_BORROWINGS'
LEASE = 'LEASE_LIABILITIES'
INV = 'CURRENT_INVESTMENTS'
SHARES = 'SHARES_OUTSTANDING'
W07 = (SHORT, MATURITY, LONG, LEASE)
SECTIONS = ('non current assets', 'current assets', 'non current liabilities', 'current liabilities')
BS = re.compile(r'\bconsolidated balance sheet\b|\bconsolidated statement of financial position\b')
NOTES = re.compile(r'\bnotes (?:to|forming part of) (?:the )?consolidated financial statements\b')


def text(row):
    return ' '.join(w[4] for w in row)


def field(label, section):
    label = re.sub(r'^(?:[ivx]+|[a-z]) ', '', label)
    if label == 'current investments' or (label == 'investments' and section == 'current assets'):
        return INV
    if label in ('current maturities of long term debt', 'current maturities of long term borrowings'):
        return MATURITY
    if label in ('short term borrowings', 'long term borrowings'):
        return SHORT if label.startswith('short') else LONG
    if label in ('borrowings', 'loans and borrowings'):
        return {'current liabilities': 'CURRENT_BORROWINGS_TOTAL',
                'non current liabilities': LONG}.get(section, 'BORROWINGS_UNCLASSIFIED')
    if label in ('lease liabilities', 'lease liability'):
        return {'current liabilities': 'CURRENT_LEASE_LIABILITIES',
                'non current liabilities': 'NON_CURRENT_LEASE_LIABILITIES'}.get(section, 'LEASE_UNCLASSIFIED')
    if label in ('current lease liabilities', 'non current lease liabilities'):
        return label.upper().replace(' ', '_')
    if label == 'cash and cash equivalents':
        return 'CASH_AND_CASH_EQUIVALENTS'
    if label == 'total equity':
        return 'TOTAL_EQUITY'
    return None


def bs_rows(lines, year):
    # Find a pair of year labels on one baseline, not a year in the page title.
    headers = []
    for i, row in enumerate(lines):
        years = [w for w in row if w[4].strip(',.') in (str(year), str(year-1))]
        if len(years) == 2 and years[0][4].strip(',.') != years[1][4].strip(',.'):
            headers.append((i, years))
    if len(headers) != 1:
        return
    index, pair = headers[0]
    gap = pair[1][2] - pair[0][2]
    if not 35 <= gap <= 250:
        return
    current = int(pair[1][4].strip(',.') == str(year))
    section = None
    for row in lines[index+1:]:
        label = words_only(text(row).replace('&', ' and '))
        heading = re.sub(r'^(?:[ivx]+|[a-z]) ', '', label)
        if heading in SECTIONS:
            section = heading
            continue
        if heading.startswith('total ') and heading[6:] in SECTIONS:
            section = None
        values = []
        for head in pair:
            cells = [w for w in row if abs(w[2]-head[2]) < min(30, gap*.35)
                     and (amount(w[4]) is not None or w[4] in ('-', '–', '—'))]
            if len(cells) != 1:
                break
            values.append(cells[0])
        if len(values) != 2:
            continue
        key = field(label, section)
        if not key:
            continue
        value = amount(values[current][4])
        if any(w[4] in ('(', ')', '−', '-', '–', '—') and w not in values
               and w[2] >= values[0][0]-10 for w in row):
            continue
        if value is not None and value >= 0:
            yield key, value


def closing_counts(lines, year):
    """Match a closing reconciliation row to an explicitly dated number column."""
    raw = ' '.join(text(row) for row in lines)
    norm = words_only(raw)
    if ('equity share' not in norm or 'preference share' in norm or
            not re.search(r'31(?:st)?[ ,.-]*march|march[ ,.-]*31', raw, re.I) or
            re.search(r'shares? in (?:lakhs?|crores?|millions?|thousands?)', norm)):
        return
    for i, row in enumerate(lines):
        label = words_only(text(row))
        if not re.search(r'(?:outstanding|balance|shares).*end of (?:the )?(?:year|period)', label):
            continue
        if re.search(r'weighted|diluted|options?|treasury', label):
            continue
        # An explicit count header is essential: amounts in crore are not shares.
        before = lines[max(0,i-12):i]
        for w in row:
            n = amount(w[4])
            if type(n) is not int or n < 100000:
                continue
            column = [cell[4].strip(',.').lower() for line in before for cell in line
                      if w[2]-62 <= cell[2] <= w[2]+18]
            if (str(year) in column and str(year-1) not in column and
                    re.search(r'\b(?:no|number) (?:of )?shares?\b', ' '.join(column))):
                yield n


def note_leads(lines):
    # Do not assume that a reconciliation table uses the BS column order.
    # Report possible raw counts separately; no EPS, face-value or capital conversion.
    for i, row in enumerate(lines):
        label = words_only(text(row))
        if 'current maturit' in label or 'current portion of long term' in label:
            yield MATURITY, []
        if 'borrowing' in label or 'commercial paper' in label or 'bank overdraft' in label:
            yield 'BORROWINGS_BREAKDOWN', []
        if 'lease liabilit' in label:
            yield LEASE, []
        if 'current investments' in label and 'non current investments' not in label:
            yield INV, []
        if ('share' in label or 'paid up' in label or 'outstanding' in label or
                ('end of' in label and 'share' in words_only(' '.join(text(r) for r in lines[max(0,i-7):i])))):
            if re.search(r'weighted average|diluted|earnings per share|share based', label):
                continue
            numbers = [amount(w[4].rstrip('.,*')) for w in row]
            counts = [v for v in numbers if type(v) is int and v >= 100000]
            if counts or 'outstanding' in label or 'paid up' in label or 'equity share capital' in label:
                yield SHARES, counts


def scan_capital(data, year):
    candidates, hints, bs_pages = [], {}, set()
    with pymupdf.open(stream=data, filetype='pdf') as pdf:
        if pdf.needs_pass:
            raise ValueError('encrypted report')
        count = len(pdf)
        for page in pdf:
            words = page.get_text('words')
            if not any(w[4].lower() == 'consolidated' for w in words):
                continue
            number = page.number+1
            spread = page.rect.width > 1.25 * page.rect.height
            halves = ('left','right') if spread else ('full',)
            for part in halves:
                region = [w for w in words if not spread or
                          ((w[0]+w[2] < page.rect.width) == (part == 'left'))]
                lines = rows(region)
                raw = ' '.join(text(r) for r in lines)
                norm = words_only(raw)
                if 'standalone' in norm or not (BS.search(norm) or NOTES.search(norm)):
                    continue
                for key, nums in note_leads(lines):
                    hints.setdefault((key, number, part), set()).update(nums)
                if NOTES.search(norm):
                    for value in closing_counts(lines, year):
                        candidates.append(dict(field=SHARES, value=value, unit='COUNT', pdfPage=number,
                                               panel=part, status='CANDIDATE_REVIEW_REQUIRED'))
                if not BS.search(norm) or NOTES.search(norm):
                    continue
                bs_pages.add(number)
                if (not re.search(r'\bcrores?\b', norm) or re.search(r'\b(?:lakhs?|millions?)\b', norm)
                        or not re.search(r'31(?:st)?[ ,.-]*march|march[ ,.-]*31', raw, re.I)):
                    continue
                for key, value in bs_rows(lines, year):
                    candidates.append(dict(field=key, value=value, unit='INR_CRORES', pdfPage=number,
                                           panel=part, status='CANDIDATE_REVIEW_REQUIRED'))
    leads = [dict(field=k, pdfPage=n, panel=p, **({'possibleCountsAnyColumn':sorted(nums)} if nums else {}))
             for (k,n,p),nums in sorted(hints.items())]
    return dict(pageCount=count, balanceSheetPages=sorted(bs_pages), candidates=candidates, noteLeads=leads)



# Disclosure screening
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



# Batch review
METRICS = ('revenueGrowth', 'ebitdaMargin', 'marginResilience', 'priceContribution',
           'debtEbitda', 'roic', 'peRatio')


def end_year(fy):
    if not re.fullmatch(r'FY20\d\d-\d\d', fy) or (int(fy[2:6])+1)%100 != int(fy[-2:]):
        raise ValueError('Expected a fiscal year like FY2024-25')
    return int(fy[2:6])+1


def archive_document(root, issuer, d):
    year = end_year(d['fiscalYear'])
    kind = d['docType']
    if (not re.fullmatch('[A-Z_]+', kind) or d['periodEnd'] != f'{year}-03-31'
            or d['periodStart'] != f'{year-1}-04-01'):
        raise ValueError('Invalid kind or registered period')
    prefix = f"external:{issuer}/{d['fiscalYear']}/{kind}/"
    name = d['externalRef'].removeprefix(prefix)
    if not name.lower().endswith('.pdf') or re.search(r'[/\\:]', name):
        raise ValueError('Invalid external reference')
    path = (root / issuer / d['fiscalYear'] / kind / name).resolve(strict=True)
    if not path.is_relative_to(root):
        raise ValueError('Reference escapes archive')
    data = path.read_bytes()
    if (not d['isPdf'] or not data.startswith(b'%PDF-') or len(data) != d['bytes']
            or sha(data) != d['sha256']):
        raise ValueError(f"{d['fiscalYear']} {kind}: original bytes differ from register")
    return data


def leads(data, year):
    groups = {'growthPair': [], 'volume': [], 'debtDisclosure': [], 'noText': []}
    with pymupdf.open(stream=data, filetype='pdf') as pdf:
        if pdf.needs_pass:
            raise ValueError('Encrypted filing')
        for page in pdf:
            hits = coordinates(page, year)
            if hits is None:
                groups['noText'].append(page.number+1)
                continue
            terms = {t for h in hits for t in h['terms']}
            if 'VOLUME' in terms:
                groups['volume'].append(page.number+1)
                if 'SALES' in terms or 'PRICING' in terms:
                    groups['growthPair'].append(page.number+1)
            if terms & {'LONG_DEBT','MATURITIES'} or ('BORROWINGS' in terms and terms & {'NIL_LANGUAGE','NEAR_NIL_LANGUAGE'}):
                groups['debtDisclosure'].append(page.number+1)
    return groups


def verify_prior(prior, issuer, doc, digest):
    source = prior['source']
    period = prior['period']
    if not (prior['schema']=='consumer-pilot-review/1' and prior['issuer']['issuer_key']==issuer
            and prior['engineId']=='sector.consumer' and prior['calibrationVersion']=='3.0.0'
            and period['scope']=='CONSOLIDATED' and all(period[k]==doc[k] for k in ('fiscalYear','periodStart','periodEnd'))
            and source['sha256']==doc['sha256'] and source['byte_length']==doc['bytes']
            and source['external_ref']==doc['externalRef'] and source['register_digest']==digest):
        raise ValueError('Pilot identity, period, register or PDF pin conflict')


def reconcile(report, prior, issues):
    record = dict(report, values=dict(report['values']))
    if not prior:
        return record
    fy = record['fiscalYear']
    old = prior['marginHistory'].get(fy)
    if not old:
        return record
    if old['sourceSha256'] != record['sha256'] or old['periodEnd'] != record['periodEnd']:
        raise ValueError(f'{fy}: history source mismatch')
    if old['pdfPage'] != record['pdfPage']:
        issues.append(f'{fy}: prior P&L page not uniquely reproduced')
        record['values'].clear()
        return record
    for k in LABELS:
        prev = old['inputs'][k]
        value = record['values'].get(k)
        if value is not None and value != prev['value']:
            issues.append(f'{fy}: conflicting {k}; excluded')
            del record['values'][k]
        elif (value is None and prev['status']=='CONFIRMED_FROM_PDF'
              and type(prev['value']) in (int,float) and math.isfinite(prev['value'])):
            record['values'][k] = prev['value']
            record.setdefault('operatorCarryovers', []).append(k)
    return record


def calculate(series, year):
    metrics = dict.fromkeys(METRICS)
    for item in series.values():
        v = item['values']
        if not set(LABELS).issubset(v) or v['REVENUE_FROM_OPERATIONS'] <= 0:
            continue
        ebitda = v['PROFIT_BEFORE_TAX']+v['FINANCE_COSTS']+v['DEPRECIATION_AND_AMORTISATION']
        item['ebitdaINRCrores'] = ebitda
        item['marginPercent'] = 100*ebitda/v['REVENUE_FROM_OPERATIONS']
    rev = series[year]['values'].get('REVENUE_FROM_OPERATIONS')
    prev = series.get(year-1,{}).get('values',{}).get('REVENUE_FROM_OPERATIONS')
    if rev is not None and rev > 0 and prev is not None and prev > 0:
        metrics['revenueGrowth'] = 100*(rev-prev)/prev
    metrics['ebitdaMargin'] = series[year].get('marginPercent')
    margins = [series[y].get('marginPercent') for y in range(min(series),year+1) if y in series]
    if len(margins)==year-min(series)+1 and len(margins)>=3 and None not in margins:
        mean = statistics.mean(margins)
        if mean>0:
            metrics['marginResilience'] = max(0,min(1,1-statistics.pstdev(margins)/mean))
    return {k:round(v,6) if v is not None else None for k,v in metrics.items()}


def check_market(prior):
    if not prior or not prior.get('valuation'):
        return {'status':'NEEDS_MARKET_EVIDENCE'}
    v = prior['valuation']
    b, n = v['bse'], v['nseScreen']
    p, = b['prices']
    if not (p['securityId']=='IN:ISIN:'+prior['issuer']['isin'] and n['isin']==prior['issuer']['isin']
            and p['value']==n['price']['closeINR'] and p['value']>0 and p['currency']=='INR'
            and p['source'] in ('DATASET_EOD','PIT_D01') and b['csvSha256']==n['price']['csvSha256']
            and b['periodEnd']==prior['period']['periodEnd']==n['periodEndExclusive']
            and b['reportSha256']==prior['source']['sha256'] and p['asOf']==n['price']['asOf']
            and b['closingShares']==prior['capital']['closingShares']['value']>0
            and b['ownerProfitINRCrores']==prior['financialStatements']['consolidated_pnl']['profit_attributable_to_owners']>0):
        raise ValueError('Prior market evidence conflicts with identity or financials')
    ratio = round(p['value']*b['closingShares']/(10000000*b['ownerProfitINRCrores']),6)
    if ratio!=b['indicativePE']:
        raise ValueError('Prior indicative P/E failed arithmetic replay')
    return dict(status='ARITHMETIC_ONLY_NOT_R6', indicativePE=ratio, exDateScreen=n['actions']['status'],
                priceDate=p['asOf'], sourceRef=p['sourceRef'])


def pipeline(issuer, args):
    path = args.register_dir/(issuer.lower()+'.json')
    digest, reports = load_register(path,issuer)
    docs = json.loads(path.read_text(encoding='utf-8-sig'))['documents']
    if len({(d['fiscalYear'],d['docType']) for d in docs})!=len(docs):
        raise ValueError('Duplicate archive references')
    target = {end_year(fy):fy for fy in args.fy}
    annual = {end_year(d['fiscalYear']):d for d in reports}
    if set(target)-set(annual):
        raise ValueError('Missing requested annual report')
    scans, capital, pages = {}, {}, {}
    for d in docs:
        data = archive_document(args.archive,issuer,d)
        year = end_year(d['fiscalYear'])
        if year in target:
            pages[d['externalRef']] = leads(data,year)
        if d['docType']!='ANNUAL_REPORT' or not any(0<=y-year<5 for y in target):
            continue
        count, matches = scan(data,year)
        page, values = matches[0] if len(matches)==1 else (None,{})
        scans[year] = dict(fiscalYear=d['fiscalYear'],periodEnd=d['periodEnd'],sha256=d['sha256'],
                           pdfPage=page,pageCount=count,values=values)
        if year in target:
            capital[year] = scan_capital(data,year)
    for year,fy in target.items():
        folder = args.pilot_dir/f'{issuer}_{fy}'
        baseline = folder/'consumer_v3_pilot_review.json'
        prior, pin = None,None
        if baseline.exists():
            data = baseline.read_bytes()
            prior,pin = json.loads(data.decode('utf-8-sig')),sha(data)
            verify_prior(prior,issuer,annual[year],digest)
        issues=[]
        series={y:reconcile(scans[y],prior,issues) for y in sorted(scans) if y<=year}
        metrics=calculate(series,year)
        for entry in series.values():
            entry['pending'] = sorted(set(LABELS)-set(entry['values']))
        if prior:
            for key in ('revenueGrowth','ebitdaMargin','marginResilience'):
                if metrics[key]!=prior['reviewCalculations'][key]:
                    issues.append(f'{key}: prior calculation not reproduced')
        checks=['Confirm consolidated scope, annual dates, comparative restatements and candidate rows.',
                'Review page leads for same-basis volume and sales, explicit debt components and closing shares.',
                'Confirm filing cutoff, security identity, actions and R-6. No automatically admitted metrics.']
        result=dict(schema='consumer-evidence-screen/1',status='REVIEW_REQUIRED',issuer=issuer,fiscalYear=fy,
                    engineId='sector.consumer',calibrationVersion='3.0.0',registerDigest=digest,
                    archiveDocumentsMatched=len(docs),pilotReviewSha256=pin,conflicts=issues,
                    pnlHistory=list(series.values()),candidateMetrics=metrics,admittedMetrics=dict.fromkeys(METRICS),
                    marketReview=check_market(prior),capitalCandidates=capital[year],
                    evidencePages={d['docType']:dict(sha256=d['sha256'],pages=pages[d['externalRef']])
                                   for d in docs if d['fiscalYear']==fy},
                    priorChecks=prior['remainingChecks'] if prior else [],nextChecks=checks,
                    sealed=False,gateCounted=False)
        body=(json.dumps(result,indent=2,ensure_ascii=False,allow_nan=False)+'\n').encode()
        folder.mkdir(parents=True,exist_ok=True)
        out=folder/'consumer_v3_pipeline.review.json'
        if out.exists():
            if out.read_bytes()!=body:
                raise ValueError(f'{fy}: different review exists; rename it before rerunning')
        else:
            with out.open('xb') as f:
                f.write(body)
        print(f'{issuer} {fy}: {len(docs)} archive matches, {sum(v is not None for v in metrics.values())} candidate metrics, {len(issues)} conflicts. Review: {out}')


def main():
    parser=argparse.ArgumentParser(description='Consumer V3 local evidence screening, not certification')
    parser.add_argument('issuers',nargs='*')
    parser.add_argument('--all',action='store_true')
    parser.add_argument('--fy',nargs='+',default=['FY2024-25'])
    parser.add_argument('--register-dir',type=Path,default=REGISTER_DIR)
    parser.add_argument('--pilot-dir',type=Path,default=Path('pilot'))
    args=parser.parse_args()
    if args.all==bool(args.issuers) or set(args.issuers)-set(ISSUERS):
        parser.error('Use --all or issuers: '+', '.join(ISSUERS))
    root=os.getenv('IIPS_EVIDENCE_ARCHIVE_DIR')
    if not root or not Path(root).is_dir():
        parser.error('Set IIPS_EVIDENCE_ARCHIVE_DIR to your archive root.')
    args.archive=Path(root).resolve()
    failed=False
    for issuer in ISSUERS if args.all else args.issuers:
        try:
            pipeline(issuer,args)
        except (OSError,KeyError,ValueError,TypeError,RuntimeError) as exc:
            print(issuer,'stopped:',exc.strerror if isinstance(exc,OSError) else exc)
            failed=True
    return int(failed)


if __name__=='__main__':
    raise SystemExit(main())
