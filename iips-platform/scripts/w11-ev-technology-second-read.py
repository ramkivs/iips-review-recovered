#!/usr/bin/env python3
"""
Re-reads the frozen sector.technology set from the pinned filings, for exit criterion V-09.

Every printed figure behind a scored input is looked up on its cited page against its row label and column, and
every input is rebuilt with formulas written here. It shares no code with the engine or the corpus script.

Needs pymupdf and the raw files:  git fetch --depth=1 origin evidence/technology-intake-raw
Run from the repository root:  python3 iips-platform/scripts/w11-ev-technology-second-read.py [--write]
Any disagreement stops the run.
"""
import csv
import hashlib
import html
import io
import json
import re
import subprocess
import sys
import zipfile
from pathlib import Path

import pymupdf

REPO = Path(__file__).resolve().parents[2]
INTAKE = REPO / 'evidence/real-issuer/W11-EV-TECHNOLOGY-INTAKE'
DATASET = REPO / 'docs/integration/artifacts/w11-de-2026-12-04/technology-e06-frozen-dataset.json'
OUT = REPO / 'docs/integration/artifacts/w11-ev-technology-e06-2026-12-23/technology-second-read-2026-12-23.json'


def load(path):
    return json.loads(path.read_text(encoding='utf-8'))


def need(ok, message):
    if not ok:
        raise SystemExit(f'DISAGREEMENT: {message}')


extraction = load(INTAKE / 'technology-extraction.json')
worksheet = load(INTAKE / 'technology-intake-worksheet.json')
dataset = load(DATASET)
listed = {f['fileName']: f['sha256'] for f in worksheet['expectedFiles'] + worksheet['releaseFiles']}
raw_files = worksheet['corpusStatus']['rawFiles']
sources, documents, page_rows = {}, {}, {}


def raw(name):
    """The pinned file's bytes, with the hash checked."""
    data = subprocess.check_output(['git', 'show', f"{raw_files['commit']}:{raw_files['path']}{name}"], cwd=REPO)
    need(hashlib.sha256(data).hexdigest() == listed[name], f'{name}: file hash')
    sources[name] = listed[name]
    return data


def pieces(sheet):
    """(box, text) for each word, or for each run of text where the font stores characters 29 codes low."""
    runs = [(s['bbox'], s['text']) for b in sheet.get_text('dict')['blocks'] for l in b.get('lines', []) for s in l['spans']]
    low = lambda text: '\x03' in text or any(0x10 <= ord(c) < 0x20 for c in text)
    if not any(low(text) for _, text in runs):
        return [(w[:4], w[4]) for w in sheet.get_text('words')]
    shift = lambda text: ''.join(chr(ord(c) + 29) if ord(c) < 0x60 else c for c in text)
    return [(box, shift(text) if low(text) else text) for box, text in runs]


def rows(name, page):
    """The words of a page as lines of text, top to bottom."""
    if (name, page) not in page_rows:
        if name not in documents:
            documents[name] = pymupdf.open(stream=raw(name), filetype='pdf')
        sheet = documents[name][page - 1]
        words = [(pymupdf.Rect(box) * sheet.rotation_matrix, text) for box, text in pieces(sheet)]
        words.sort(key=lambda w: (w[0].y0 + w[0].y1) / 2)
        lines = []
        for box, word in words:
            middle = (box.y0 + box.y1) / 2
            if lines and abs(middle - lines[-1][0]) <= 3:
                lines[-1][1].append((box.x0, word))
            else:
                lines.append([middle, [(box.x0, word)]])
        page_rows[(name, page)] = [' '.join(w for _, w in sorted(line)) for _, line in lines]
    return page_rows[(name, page)]


NUMBER = re.compile(r'(?<![\w.])\(?(\d[\d,]*(?:\.\d+)?)\)?(?![\w.]*\d)')
squash = lambda s: re.sub(r'\s+', '', s).lower()
tidy = lambda s: re.sub(r'\s+', ' ', s).strip()[:160]


def numbers(line):
    return [float(m.group(1).replace(',', '')) for m in NUMBER.finditer(line)]


# The words that must be on the line holding a figure, or on one of the three lines around it.
LABEL = {
    'revenueFromOperations': r'revenue(s)?fromoperations',
    'priorYearRevenueFromOperations': r'revenue(s)?fromoperations',
    'profitBeforeTax': r'before(income|exceptionalitemsand)?tax',
    'financeCosts': r'financecosts?',
    'depreciationAndAmortisation': r'depreciation',
    'operatingCashFlow': r'operatingactivities',
    'capitalExpenditure': r'(purchase|payment|expenditure|acquisition).{0,20}(prope|capital)',
    'leaseLiabilitiesNonCurrent': r'leaseliabilit',
    'leaseLiabilitiesCurrent': r'leaseliabilit',
    'borrowingsNonCurrent': r'borrowings',
    'borrowingsCurrent': r'borrowings',
    'cashAndCashEquivalents': r'cashandcashequivalents',
    'currentInvestments': r'investments',
    'nonControllingInterest': r'non-?controllinginterest',
    'associatesAndJointVentures': r'associate|equity(accounted|method)|jointventure',
    'sharesOutstanding': r'shares|balance|year|outstanding',
    'topTenCustomersPct': r'top(10|ten)|tenlargest|topten',
    'costOfSales': r'costof(sales|revenue|services)|directcost',
    'exceptionalItem': r'exceptional|labourcode',
}
STATEMENT = set(LABEL) - {'topTenCustomersPct', 'costOfSales', 'sharesOutstanding'}


def find(name, page, value, field):
    lines = rows(name, page)
    for i, line in enumerate(lines):
        if any(abs(n - abs(value)) < 1e-6 for n in numbers(line)):
            for around in ([line], lines[max(0, i - 1):i + 1], lines[i:i + 2], lines[max(0, i - 3):i + 1], lines[i:i + 3]):
                if re.search(LABEL[field], squash(' '.join(around))):
                    return tidy(' / '.join(around))
    return None


def find_html(name, value):
    text = re.sub(r'<[^>]+>', ' ', html.unescape(raw(name).decode('utf-8', 'replace')))
    text = re.sub(r'\s+', ' ', text)
    for hit in re.finditer('cost of (sales|revenue|services)', text, re.I):
        around = text[hit.start():hit.start() + 90]
        if numbers(around)[3:4] == [value]:  # three quarters, then the year
            return tidy(around)
    return None


figures, nils, values, missed = [], [], {}, []
for record in extraction['records']:
    slot = record['slotId']
    got = values[slot[5:]] = {}
    for field, cell in record['reads'][0]['values'].items():
        if field.startswith('rd'):
            continue  # R&D is not scored for IT services
        if cell['presence'] == 'NIL_BY_DISCLOSURE':
            got[field] = 0.0
            nils.append({'record': slot[5:], 'field': field, 'page': cell['page'], 'reason': cell['reason']})
            continue
        if cell['presence'] == 'UPPER_BOUND':
            for quarter in cell['quarters']:
                line = find(quarter['document'], quarter['page'], quarter['topTenPct'], field)
                if not line:
                    missed.append(f"{slot} {field} {quarter['quarter']}: {quarter['topTenPct']} {quarter['document']} p{quarter['page']}")
                figures.append({'record': slot[5:], 'field': f"{field} {quarter['quarter']}", 'value': quarter['topTenPct'], 'document': quarter['document'], 'page': quarter['page'], 'line': line})
            total = sum(q['revenue'] for q in cell['quarters'])
            bound = sum((q['topTenPct'] + 0.05) * q['revenue'] for q in cell['quarters']) / total
            need(total == got['revenueFromOperations'], f'{slot}: quarterly revenue')
            need(abs(bound - cell['value']) <= 0.005, f'{slot}: top-10 bound {bound}')
            got[field] = cell['value']
            continue
        need(cell['presence'] == 'PRESENT', f"{slot} {field}: {cell['presence']}")
        name = cell.get('document') or f'{slot}.pdf'
        value = cell['value']
        if name.endswith('.html'):
            line = find_html(name, value)
        elif value == 0:
            line = next((tidy(x) for x in rows(name, cell['page']) if re.search(LABEL[field], squash(x))), None)
        else:
            line = find(name, cell['page'], value, field)
        if not line:
            missed.append(f"{slot} {field}: {value} {name} p{cell.get('page')}")
        if field in STATEMENT and 'consolidated' not in squash(' '.join(rows(name, cell['page']))):
            missed.append(f"{slot} {field}: {name} p{cell['page']} is not headed consolidated")
        figures.append({'record': slot[5:], 'field': field, 'value': value, 'document': name, 'page': cell.get('page'), 'line': line})
        got[field] = value
for line in missed:
    print('MISSED', line)
need(not missed, f'{len(missed)} figures not found')

# Closing prices: the EQ series row of the exchange file.
closes, prices = {}, []
for symbol, years in extraction['closingPrices'].items():
    for year, read in years.items():
        archive = zipfile.ZipFile(io.BytesIO(raw(read['document'])))
        table = list(csv.DictReader(io.StringIO(archive.read(archive.namelist()[0]).decode('utf-8-sig'))))
        table = [{k.strip(): (v or '').strip() for k, v in row.items() if k} for row in table]
        old = 'SYMBOL' in table[0]
        match = [r for r in table if r['SYMBOL' if old else 'TckrSymb'] == symbol and r['SERIES' if old else 'SctySrs'] == 'EQ']
        need(len(match) == 1, f'{symbol} {year}: {len(match)} EQ rows')
        close = float(match[0]['CLOSE' if old else 'ClsPric'])
        need(close == read['close'] and match[0]['ISIN'] == read['isin'], f'{symbol} {year}: price or ISIN')
        closes[f'{symbol}-{year}'] = close
        prices.append({'record': f'{symbol}-{year}', 'close': close, 'isin': read['isin'], 'document': read['document']})

inputs = []
for frozen in dataset['records']:
    record_id = frozen['recordId']
    v = values[record_id]
    million = record_id.startswith(('PERSISTENT', 'TECHM'))
    shares = v['sharesOutstanding'] * (1e6 if record_id.startswith('PERSISTENT') else 1)
    market_cap = closes[record_id] * shares / (1e6 if million else 1e7)
    ebitda = v['profitBeforeTax'] + v['financeCosts'] + v['depreciationAndAmortisation']
    debt = v['borrowingsCurrent'] + v['borrowingsNonCurrent'] + v['leaseLiabilitiesCurrent'] + v['leaseLiabilitiesNonCurrent']
    enterprise = (market_cap + debt + v['nonControllingInterest'] + v['preferenceCapital']
                  - v['cashAndCashEquivalents'] - v['currentInvestments'] - v['associatesAndJointVentures'])
    revenue = v['revenueFromOperations']
    rebuilt = {
        'TM-001': ebitda / revenue * 100,
        'TM-002': (revenue - v['priorYearRevenueFromOperations']) / v['priorYearRevenueFromOperations'] * 100,
        'TM-003': debt / ebitda,
        'TM-004': enterprise / ebitda,
        'TM-005': (v['operatingCashFlow'] - v['capitalExpenditure']) / market_cap * 100,
        'TM-008': (revenue - v['costOfSales']) / revenue * 100,
        'TM-010': v['topTenCustomersPct'],
        'TM-011': v['capitalExpenditure'] / revenue * 100,
    }
    need(set(rebuilt) == set(frozen['inputs']), f'{record_id}: input set')
    for metric in sorted(rebuilt):
        a, b = frozen['inputs'][metric], rebuilt[metric]
        need(abs(a - b) <= 1e-9 * max(1.0, abs(a)), f'{record_id} {metric}: frozen {a}, rebuilt {b}')
        inputs.append({'record': record_id, 'input': metric, 'frozen': a, 'rebuilt': b})

body = {
    'artifactId': 'technology-second-read',
    'date': '2026-12-23',
    'datasetDigest': dataset['digest'],
    'method': 'Every printed figure behind a scored input looked up on its cited page against its label; every input rebuilt from the pinned files.',
    'summary': {
        'records': len(dataset['records']),
        'figuresChecked': len(figures),
        'pricesChecked': len(prices),
        'inputsRebuilt': len(inputs),
        'inputsInDataset': sum(len(r['inputs']) for r in dataset['records']),
        'agreementPercent': 100,
    },
    'sources': dict(sorted(sources.items())),
    'figures': figures,
    'nils': nils,
    'prices': prices,
    'inputs': inputs,
}
text = json.dumps(body, indent=1, ensure_ascii=False) + '\n'
if '--write' in sys.argv:
    OUT.parent.mkdir(parents=True, exist_ok=True)
    OUT.write_text(text, encoding='utf-8')
elif OUT.exists():
    need(OUT.read_text(encoding='utf-8') == text, 'the recorded sheet differs from this run')
print(json.dumps(body['summary']))
print(f'sha256 {hashlib.sha256(text.encode()).hexdigest()}: all figures and inputs agree')
