#!/usr/bin/env python3
"""
W11-EV — second read of the materials E-06 set, for exit criterion V-09.

Every printed figure is looked up again on its cited page of the pinned file, and every input of the frozen
dataset is rebuilt from the pinned files with formulas written here. It shares no code with the engine, the
corpus script or the MM-001 derivation. It is the same agent reading at the pages the first read cited, so it is
not an independent audit and it could miss a wrong choice of page.

Needs pypdf, xlrd and openpyxl, and the raw files:  git fetch origin evidence/materials-intake-raw
Run from the repository root:  python3 iips-platform/scripts/w11-ev-materials-second-read.py [--write]
Any disagreement stops the run.
"""
import csv
import hashlib
import io
import json
import re
import subprocess
import sys
import zipfile
from pathlib import Path

import openpyxl
import pypdf
import xlrd
from openpyxl.utils import column_index_from_string

REPO = Path(__file__).resolve().parents[2]
INTAKE = REPO / 'evidence/real-issuer/W11-EV-MATERIALS-INTAKE'
DATASET = REPO / 'docs/integration/artifacts/w11-de-2026-12-04/materials-e06-frozen-dataset.json'
OUT = REPO / 'docs/integration/artifacts/w11-ev-materials-e06-2026-12-23/materials-second-read-2026-12-23.json'


def load(path):
    return json.loads(path.read_text(encoding='utf-8'))


def need(ok, message):
    if not ok:
        raise SystemExit(f'DISAGREEMENT: {message}')


extraction = load(INTAKE / 'materials-extraction.json')
spec = load(INTAKE / 'materials-intake-spec.json')
series_reads = load(INTAKE / 'materials-series-reads.json')
price_reads = load(INTAKE / 'materials-price-reads.json')
dataset = load(DATASET)
slots = {s['slotId']: s for s in load(INTAKE / 'materials-intake-worksheet.json')['slots']}
sources = {}


def raw(slot_id):
    """The pinned file's bytes, with its hash checked."""
    slot = slots[slot_id]
    data = subprocess.check_output(['git', 'cat-file', 'blob', slot['custody']['gitBlob']], cwd=REPO)
    need(hashlib.sha256(data).hexdigest() == slot['sha256'], f'{slot_id}: file hash')
    sources[slot_id] = slot['sha256']
    return data


readers, pages = {}, {}


def page_lines(slot_id, page):
    if slot_id not in readers:
        readers[slot_id] = pypdf.PdfReader(io.BytesIO(raw(slot_id)))
    if (slot_id, page) not in pages:
        pages[(slot_id, page)] = (readers[slot_id].pages[page - 1].extract_text() or '').split('\n')
    return pages[(slot_id, page)]


NUMBER = re.compile(r'\d[\d,]*(?:\.\d+)?')
squash = lambda s: re.sub(r'\s+', '', s).lower()
tidy = lambda s: re.sub(r'\s+', ' ', s).strip()[:150]


def numbers(line):
    return [float(m.group(0).replace(',', '')) for m in NUMBER.finditer(line)]


# The words that must be on the line holding a figure, or on the line or two above it.
LABEL = {
    'revenueFromOperations': r'revenuefromoperations',
    'profitBeforeTax': r'profit.{0,12}beforetax',
    'financeCosts': r'financecosts?',
    'depreciationAndAmortisation': r'depreciation',
    'totalEquity': r'totalequity|non-?controllinginterest',
    'borrowingsCurrent': r'borrowings',
    'borrowingsNonCurrent': r'borrowings',
    'leaseLiabilitiesCurrent': r'leaseliabilities',
    'leaseLiabilitiesNonCurrent': r'leaseliabilities',
    'cashAndCashEquivalents': r'cashandcashequivalents',
    'otherBankBalances': r'bankbalances|balanceswithbanks',
    'currentInvestments': r'investments',
    'nonControllingInterest': r'non-?controllinginterest',
    'preferenceCapital': r'preference',
    'investmentsInAssociatesAndJointVentures': r'jointventure|equity(accounted|method)|associate',
    'sharesOutstanding': r'shares|sharecapital|balanceasat',
    'productionKt': r'production|tonnes|mmt|mt|cement|alumini',
}


def find_line(slot_id, page, values, label, after=0):
    lines = page_lines(slot_id, page)
    for i, line in enumerate(lines):
        if any(abs(n - v) < 1e-6 for n in numbers(line) for v in values):
            around = lines[max(0, i - 2):i + 1 + after]
            if re.search(label, squash(''.join(around))):
                return tidy(line if re.search(label, squash(line)) else ' / '.join(around))
    return None


def summed(slot_id, page, field, parts):
    """A figure the report prints in pieces: `parts` is (amount, sign, label)."""
    found = []
    for amount, sign, label in parts:
        line = find_line(slot_id, page, [amount], label)
        need(line, f'{slot_id} {field}: part {amount} not on p{page}')
        found.append({'amount': sign * amount, 'line': line})
    return round(sum(p['amount'] for p in found), 2), found


PARTS = {
    ('MAT-NATIONALUM-FY24', 'depreciationAndAmortisation'): [(728.69, 1, 'depreciation'), (32.58, 1, 'amortisation')],
    ('MAT-NATIONALUM-FY25', 'depreciationAndAmortisation'): [(650.00, 1, 'depreciation'), (49.06, 1, 'amortisation')],
    ('MAT-NATIONALUM-FY26', 'depreciationAndAmortisation'): [(697.47, 1, 'depreciation'), (53.59, 1, 'amortisation')],
    ('MAT-VEDL-FY24', 'revenueFromOperations'): [(141793, 1, 'revenuefromoperations'), (1934, 1, 'otheroperatingincome')],
}


def holdings(slot_id, page):
    """Vedanta: associates and joint ventures are listed one by one, less an impairment line."""
    text = '\n'.join(page_lines(slot_id, page))
    block = text[text.index('Associate Companies and Joint ventures'):]
    block = block[:block.index('(IV) Others')]
    rows = re.findall(r'^\s*(\d+)\s+(?:\d+|-)\s*$', block, re.M)
    impairment = re.search(r'Less: Impairment[^\n]*?\((\d+)\)', block)
    need(rows and impairment, f'{slot_id}: associate holdings not readable on p{page}')
    amounts = [float(x) for x in rows] + [-float(impairment.group(1))]
    return sum(amounts), [{'amount': a, 'line': 'listed holding' if a >= 0 else 'less impairment'} for a in amounts]


def normalise(s):
    return re.sub(r'[^a-z0-9]', '', s.lower())


figures, nils, values = [], [], {}
for record in extraction['records']:
    slot_id = record['slotId']
    record_id = slot_id[4:]
    got = values[record_id] = {}
    for field, entry in record['reads'][0]['values'].items():
        presence, page = entry['presence'], entry.get('page')
        if presence in ('MISSING', 'NOT_APPLICABLE'):
            continue
        if presence == 'NIL_BY_DISCLOSURE':
            note = entry.get('note') or entry.get('reason') or ''
            checked = []
            for match in re.finditer(r'"([^"]+)"', note):
                quote = match.group(1)
                attributed = re.search(r'\(p(\d+)\)', note[match.end():])
                wanted = [normalise(quote), normalise(quote.replace('₹', 'C')), normalise(quote.replace('₹', '`'))]
                tried = [p for p in (int(attributed.group(1)) if attributed else None, page) if p]
                hit = next((p for p in tried if any(w in normalise(''.join(page_lines(slot_id, p))) for w in wanted)), None)
                need(hit, f'{slot_id} {field}: quoted words not found: {quote}')
                checked.append({'quote': quote, 'page': hit})
            need(checked, f'{slot_id} {field}: a nil with nothing quoted')
            nils.append({'record': record_id, 'field': field, 'quotes': checked})
            got[field] = 0.0
            continue
        need(presence == 'PRESENT', f'{slot_id} {field}: presence {presence}')
        value = entry['value']
        if field == 'revenueByCommodity':
            lines = page_lines(slot_id, page)
            for name, amount in value.items():
                line = next((x for x in lines if squash(name) in squash(x) and numbers(x) and numbers(x)[0] == amount), None)
                need(line, f'{slot_id}: revenue line {name} {amount} not the current-year column on p{page}')
                figures.append({'record': record_id, 'field': f'revenueByCommodity.{name}', 'value': amount, 'page': page, 'lines': [tidy(line)]})
            got[field] = value
            continue
        if field == 'investmentsInAssociatesAndJointVentures' and slot_id.startswith('MAT-VEDL'):
            total, parts = holdings(slot_id, page)
            need(total == value, f'{slot_id} {field}: holdings add to {total}, not {value}')
            lines = [f"{p['amount']:g} ({p['line']})" for p in parts]
        elif (slot_id, field) in PARTS:
            total, parts = summed(slot_id, page, field, PARTS[(slot_id, field)])
            need(abs(total - value) < 1e-6, f'{slot_id} {field}: parts add to {total}, not {value}')
            lines = [p['line'] for p in parts]
        else:
            printed = [abs(value)]
            if field == 'productionKt':
                printed += [abs(value) / 1000, abs(value) * 1000, abs(value) / 100]
            if field == 'sharesOutstanding' and 'crore' in str(entry.get('printed', '')):
                printed = [value / 1e7]
            # A share count can be printed just above the words "equity shares".
            line = find_line(slot_id, page, printed, LABEL[field], after=1 if field == 'sharesOutstanding' else 0)
            need(line, f'{slot_id} {field}: {value} not found against its label on p{page}')
            lines = [line]
        figures.append({'record': record_id, 'field': field, 'value': value, 'page': page, 'lines': lines})
        got[field] = value

# Prices: the closing price of the EQ series in the exchange file.
closes, prices = {}, []
for read in price_reads['prices']:
    archive = zipfile.ZipFile(io.BytesIO(raw(read['slotId'])))
    rows = list(csv.DictReader(io.StringIO(archive.read(archive.namelist()[0]).decode('utf-8-sig'))))
    rows = [{k.strip(): (v or '').strip() for k, v in r.items() if k} for r in rows]
    old = 'SYMBOL' in rows[0]
    match = [r for r in rows if r['SYMBOL' if old else 'TckrSymb'] == read['nseSymbol'] and r['SERIES' if old else 'SctySrs'] == 'EQ']
    need(len(match) == 1, f"{read['nseSymbol']} {read['fiscalYear']}: {len(match)} EQ rows")
    close = float(match[0]['CLOSE' if old else 'ClsPric'])
    need(close == read['close'] and match[0]['ISIN'] == read['isin'], f"{read['nseSymbol']} {read['fiscalYear']}: price or ISIN")
    closes[f"{read['nseSymbol']}-{read['fiscalYear']}"] = close
    prices.append({'record': f"{read['nseSymbol']}-{read['fiscalYear']}", 'close': close, 'isin': read['isin'], 'slotId': read['slotId']})

# Price series: the recorded cells of the two source workbooks, with their month headers.
MONTHS = [f'{y}-{m:02d}' for y in range(2019, 2027) for m in range(1, 13)][3:87]
wpi = xlrd.open_workbook(file_contents=raw('MAT-SERIES-WPI')).sheet_by_name('MONTHLY_INDEX')
pink = openpyxl.load_workbook(io.BytesIO(raw('MAT-SERIES-PINKSHEET')), read_only=True, data_only=True)['Monthly Prices']
pink_rows = [list(r) for r in pink.iter_rows(values_only=True)]
series, checked_series = {}, []
for read in series_reads['series']:
    first, last = read['cells'].split(':')
    (c0, r0), (c1, r1) = (re.match(r'([A-Z]+)(\d+)', x).groups() for x in (first, last))
    col0, col1 = column_index_from_string(c0) - 1, column_index_from_string(c1) - 1
    if read['slotId'] == 'MAT-SERIES-WPI':
        row = int(r0) - 1
        need([wpi.cell_value(0, c) for c in range(col0, col1 + 1)] == [f'INDX{m[5:]}{m[:4]}' for m in MONTHS], f"{read['id']}: months")
        need(str(wpi.cell_value(row, 1)).split('.')[0] == read['id'].split('_')[1], f"{read['id']}: commodity code")
        need(wpi.cell_value(row, 2) == read['weight'], f"{read['id']}: weight")
        cells = [float(wpi.cell_value(row, c)) for c in range(col0, col1 + 1)]
    else:
        rows = pink_rows[int(r0) - 1:int(r1)]
        need([str(r[0]) for r in rows] == [f'{m[:4]}M{m[5:]}' for m in MONTHS], f"{read['id']}: months")
        heading = [str(r[col0]).strip() for r in pink_rows[:8] if r[col0] is not None]
        need(any(h.startswith(read['label']) for h in heading), f"{read['id']}: heading {heading}")
        cells = [float(r[col0]) for r in rows]
    need(len(cells) == 84 and all(abs(a - b) < 1e-9 for a, b in zip(cells, read['values'])), f"{read['id']}: values")
    series[read['id']] = cells
    checked_series.append({'id': read['id'], 'cells': read['cells'], 'months': len(cells)})

commodity = spec['commodityIndex']
for name, composite in commodity['composites'].items():
    parts = [next(r for r in series_reads['series'] if r['id'] == p) for p in composite['parts']]
    total = sum(p['weight'] for p in parts)
    series[name] = [sum(p['weight'] * series[p['id']][i] for p in parts) / total for i in range(84)]


def price_position(series_id, fiscal_year):
    """OD-1: the share of the 60 months to March at or below that fiscal year's average."""
    end = MONTHS.index(f'20{fiscal_year[2:]}-03') + 1
    window = series[series_id][end - 60:end]
    need(len(window) == 60, f'{series_id} {fiscal_year}: window')
    mean = sum(window[-12:]) / 12
    return 100 * sum(1 for v in window if v - mean <= 1e-9 * abs(mean)) / 60


issuers = {i['nseSymbol']: i for i in spec['issuers']}
inputs = []
for frozen in dataset['records']:
    record_id = frozen['recordId']
    symbol, fiscal_year = record_id.rsplit('-', 1)
    v = values[record_id]
    segment = issuers[symbol]['subSegment']
    ebit = v['profitBeforeTax'] + v['financeCosts']
    ebitda = ebit + v['depreciationAndAmortisation']
    debt = sum(v[k] for k in ('borrowingsCurrent', 'borrowingsNonCurrent', 'leaseLiabilitiesCurrent', 'leaseLiabilitiesNonCurrent'))
    value = (closes[record_id] * v['sharesOutstanding'] / 1e7 + debt - v['cashAndCashEquivalents'] - v['currentInvestments']
             + v['nonControllingInterest'] + v['preferenceCapital'] - v['investmentsInAssociatesAndJointVentures'])
    if segment == 'diversified':
        lines = commodity['diversified']['lines']
        priced = {k: a for k, a in v['revenueByCommodity'].items() if k in lines}
        need(set(v['revenueByCommodity']) - set(priced) == set(commodity['diversified']['excluded']), f'{record_id}: revenue lines')
        mm001 = sum(a * price_position(lines[k], fiscal_year) for k, a in priced.items()) / sum(priced.values())
    else:
        mm001 = price_position(commodity['bySubSegment'][segment], fiscal_year)
    rebuilt = {
        'MM-001': round(mm001, 2),
        'MM-003': 100 * ebitda / v['revenueFromOperations'],
        'MM-004': 100 * ebit / (v['totalEquity'] + debt),
        'MM-005': debt / ebitda,
        'MM-008': value / ebitda,
    }
    if segment != 'diversified':
        rebuilt['MM-002'] = v['productionKt']
    need(set(rebuilt) == set(frozen['inputs']), f'{record_id}: input set {sorted(frozen["inputs"])}')
    for metric in sorted(rebuilt):
        a, b = frozen['inputs'][metric], rebuilt[metric]
        need(abs(a - b) <= 1e-9 * max(1.0, abs(a)), f'{record_id} {metric}: frozen {a}, rebuilt {b}')
        inputs.append({'record': record_id, 'input': metric, 'frozen': a, 'rebuilt': b})

body = {
    'artifactId': 'materials-second-read',
    'date': '2026-12-23',
    'datasetDigest': dataset['digest'],
    'reader': 'agent',
    'independent': False,
    'method': 'Every printed figure looked up on its cited page against its label; every input rebuilt from the pinned files.',
    'summary': {
        'records': len(dataset['records']),
        'figuresChecked': len(figures),
        'disclosedNilsChecked': len(nils),
        'pricesChecked': len(prices),
        'seriesChecked': len(checked_series),
        'inputsRebuilt': len(inputs),
        'inputsInDataset': sum(len(r['inputs']) for r in dataset['records']),
        'agreementPercent': 100,
    },
    'sources': dict(sorted(sources.items())),
    'figures': figures,
    'nils': nils,
    'prices': prices,
    'series': checked_series,
    'inputs': inputs,
}
text = json.dumps(body, indent=1, ensure_ascii=False) + '\n'
if '--write' in sys.argv:
    OUT.parent.mkdir(parents=True, exist_ok=True)
    OUT.write_text(text, encoding='utf-8')
elif OUT.exists():
    need(OUT.read_text(encoding='utf-8') == text, 'the recorded audit sheet differs from this run')
print(json.dumps(body['summary']))
print(f'sha256 {hashlib.sha256(text.encode()).hexdigest()}: all figures and inputs agree')
