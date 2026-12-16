"""Local Consumer P&L extraction, Python 3.10+ and PyMuPDF 1.24.3+.

From the checkout root, with IIPS_EVIDENCE_ARCHIVE_DIR configured:
  py scripts/consumer_v3_extract.py HINDUSTAN_UNILEVER
  py scripts/consumer_v3_extract.py HINDUSTAN_UNILEVER --probe
  py scripts/consumer_v3_extract.py --all

Reads the issuer registers and optional pilot/<issuer>_FY2024-25/
consumer_v3_raw_extraction.json. Writes *separate* review files only.
A candidate is not a verified observation. Check the cited PDF page, period,
units, amount and consolidated scope before promoting any value. Neither
source text nor absolute archive paths belong in the generated JSON.
"""
import argparse
import hashlib
import json
import os
import re
import sys
from datetime import datetime, timezone
from decimal import Decimal
from pathlib import Path

import pymupdf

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


def read_pdf(root, issuer, doc):
    fy = doc['fiscalYear']
    end = int(doc['periodEnd'][:4])
    if (fy != f'FY{end-1}-{end%100:02}' or doc['periodStart'] != f'{end-1}-04-01' or
            doc['periodEnd'] != f'{end}-03-31'):
        raise ValueError('unsupported register period')
    prefix = f'external:{issuer}/{fy}/ANNUAL_REPORT/'
    ref = doc['externalRef']
    name = ref.removeprefix(prefix)
    if not ref.startswith(prefix) or not name or re.search(r'[/\\:]', name) or name in ('.', '..'):
        raise ValueError('invalid external annual report reference')
    path = (root / issuer / fy / 'ANNUAL_REPORT' / name).resolve(strict=True)
    if not path.is_relative_to(root):
        raise ValueError('document resolves outside archive')
    data = path.read_bytes()
    if (not doc['isPdf'] or not data.startswith(b'%PDF-') or len(data) != doc['bytes']
            or sha(data) != doc['sha256']):
        raise ValueError(f'{fy}: PDF signature, size or digest mismatch')
    return name, data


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


def probe(data, doc, output):
    """Print layout clues only; never assign a column or accept an amount."""
    fy = doc['fiscalYear']
    hints = next((a['candidatePdfPages'] for a in output.get('archiveDocuments', [])
                  if a.get('sha256') == doc['sha256'] and a.get('candidatePdfPages')), {})
    pages = set.intersection(*(set(hints.get(k, [])) for k in LABELS))
    with pymupdf.open(stream=data, filetype='pdf') as pdf:
        for n in sorted(pages or range(1, len(pdf)+1)):
            if not 1 <= n <= len(pdf):
                raise ValueError('invalid page hint')
            lines = rows(pdf[n-1].get_text('words'))
            text = ' '.join(w[4] for row in lines for w in row)
            norm = words_only(text)
            if not pages and not ('revenue from operations' in norm and 'finance cost' in norm):
                continue
            flags = [token for token in ('standalone', 'consolidated', 'crore', 'million', 'year ended') if token in norm]
            print(f'{fy} PDF {n} title={bool(TITLE.search(norm))} markers={flags}')
            for row in lines:
                label = words_only(' '.join(w[4] for w in row))
                tags = [k for k, pattern in zip(LABELS, ('revenue from operations', 'profit before', 'finance cost', 'depreciation')) if pattern in label]
                nums = [f'{w[4]}@{round(w[2])}' for w in row if amount(w[4].strip(',.')) is not None]
                if tags or any(re.fullmatch(r'20[0-9]{2}[,.]?@[0-9]+', v) for v in nums):
                    print(' ', '+'.join(tags) or 'YEAR', *nums)


def extract(issuer, args):
    digest, docs = load_register(args.register_dir / (issuer.lower()+'.json'), issuer)
    folder = args.pilot_dir / f'{issuer}_FY2024-25'
    template = folder / RAW
    if template.exists():
        output = json.loads(template.read_text(encoding='utf-8-sig'))
        if output['issuer'] != issuer or output['scope'] != 'CONSOLIDATED' or output['engineVersion'] != '3.0.0':
            raise ValueError('wrong template issuer, scope or version')
    else:
        output = dict(schemaVersion='consumer-v3-raw-extraction-3.0.0', issuer=issuer,
                      scope='CONSOLIDATED', engineVersion='3.0.0', rawFinancialInputsByFiscalYear={},
                      consumerV3MetricOutputTemplate=dict.fromkeys(('segment','businessModel','revenueGrowth',
                          'priceContribution','marginResilience','ebitdaMargin','debtEbitda','peRatio','roic')))
    fields = output['rawFinancialInputsByFiscalYear']
    if set(fields) - {d['fiscalYear'] for d in docs}:
        raise ValueError('template contains years not covered by the register')
    output['registerDigest'] = digest
    output['reviewRequired'] = True
    output['generatedAtUtc'] = datetime.now(timezone.utc).isoformat()
    output['annualReportReview'] = {}
    for doc in docs:
        fy = doc['fiscalYear']
        name, data = read_pdf(args.archive, issuer, doc)
        if getattr(args, 'probe', False):
            probe(data, doc, output)
            continue
        count, matches = scan(data, int(doc['periodEnd'][:4]))
        page, candidates = matches[0] if len(matches) == 1 else (None, {})
        record = fields.setdefault(fy, {})
        conflicts = {}
        added = 0
        for key in FIELDS:
            item = record.setdefault(key, dict(value=None, unit=UNITS.get(key,'INR_CRORES'),
                fiscalYear=fy, pdfPage=None, sourcePdf=name, sourceSha256=doc['sha256'], status='PENDING_EXTRACTION'))
            if key not in LABELS:
                continue
            if (item['sourceSha256'] != doc['sha256'] or item['sourcePdf'] != name or
                    item['unit'] != 'INR_CRORES' or item['fiscalYear'] != fy):
                raise ValueError(f'{fy} {key}: template source, unit or year mismatch')
            if key not in candidates:
                continue
            if item['value'] is not None:
                if item['value'] != candidates[key] or item['pdfPage'] != page:
                    conflicts[key] = dict(candidate=candidates[key], pdfPage=page)
            elif item['status'] == 'PENDING_EXTRACTION':
                item.update(value=candidates[key], pdfPage=page, status='CANDIDATE_REVIEW_REQUIRED')
                added += 1
        unresolved = [key for key in LABELS if record[key]['value'] is None]
        output['annualReportReview'][fy] = dict(externalRef=doc['externalRef'], pageCount=count,
            matchingPages=[p for p,_ in matches], conflicts=conflicts, pending=unresolved)
        print(f'{issuer} {fy}: page {page or "ambiguous/not found"}, {added} new, {len(unresolved)} pending, {len(conflicts)} conflicts')
    if getattr(args, 'probe', False):
        return
    target = folder / ('consumer_v3_raw_extraction.review2.json' if getattr(args, 'review2', False)
                       else 'consumer_v3_raw_extraction.review.json')
    folder.mkdir(parents=True, exist_ok=True)
    with target.open('x', encoding='utf-8') as f:
        json.dump(output, f, indent=2, ensure_ascii=False, allow_nan=False)
        f.write('\n')
    print('Review only:', target)


def main():
    parser = argparse.ArgumentParser(description='Extract four consolidated annual P&L fields for review only.')
    parser.add_argument('issuers', nargs='*')
    parser.add_argument('--probe', action='store_true', help='Print candidate row numbers and x coordinates only; no files written')
    parser.add_argument('--review2', action='store_true', help='Write a separate .review2.json, preserving the first review')
    parser.add_argument('--all', action='store_true')
    parser.add_argument('--register-dir', type=Path, default=REGISTER_DIR)
    parser.add_argument('--pilot-dir', type=Path, default=Path('pilot'))
    args = parser.parse_args()
    if args.all == bool(args.issuers) or set(args.issuers) - set(ISSUERS):
        parser.error('choose --all or one or more of: '+', '.join(ISSUERS))
    root = os.getenv('IIPS_EVIDENCE_ARCHIVE_DIR')
    if not root or not Path(root).is_dir():
        parser.error('Set IIPS_EVIDENCE_ARCHIVE_DIR to the archive root containing issuer folders')
    args.archive = Path(root).resolve()
    failed = False
    for issuer in ISSUERS if args.all else args.issuers:
        try:
            extract(issuer, args)
        except (OSError, ValueError, KeyError, TypeError, RuntimeError) as exc:
            msg = exc.strerror if isinstance(exc, OSError) else str(exc)
            print(f'{issuer}: {type(exc).__name__}: {msg}', file=sys.stderr)
            failed = True
    return int(failed)


if __name__ == '__main__':
    sys.exit(main())
