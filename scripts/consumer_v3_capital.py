"""Consumer capital review. Save beside consumer_v3_extract.py (requires PyMuPDF).

From repo root: py scripts/consumer_v3_capital.py HINDUSTAN_UNILEVER
Reads Review 3; --input can select a different raw/review JSON. Never overwrites.
Only current-column BS or explicitly labelled share counts become candidates.
Notes and unresolved rows are leads, not facts. No gross debt is inferred from
aggregate current borrowings: maturities may already be included there.
"""
import argparse
import json
import os
import re
import sys
from datetime import datetime, timezone
from pathlib import Path

import pymupdf
from consumer_v3_extract import (ISSUERS, REGISTER_DIR, amount, load_register,
                                 read_pdf, rows, sha, words_only)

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


def run(issuer, args):
    folder = args.pilot_dir / f'{issuer}_FY2024-25'
    source = args.input or folder / 'consumer_v3_raw_extraction.review3.json'
    target = source.with_name('consumer_v3_raw_extraction.review4.json')
    if target.exists():
        raise ValueError('Review 4 already exists; rename it before rerunning')
    original = source.read_bytes()
    out = json.loads(original.decode('utf-8-sig'))
    digest, reports = load_register(args.register_dir / (issuer.lower()+'.json'), issuer)
    if (out['issuer'] != issuer or out['scope'] != 'CONSOLIDATED' or out['engineVersion'] != '3.0.0'
            or out.get('registerDigest',digest) != digest or 'capitalReview' in out):
        raise ValueError('input identity, version, register or review stage mismatch')
    fields = out['rawFinancialInputsByFiscalYear']
    if set(fields) != {doc['fiscalYear'] for doc in reports}:
        raise ValueError('year mismatch between input and register')
    out.update(registerDigest=digest, reviewRequired=True, capitalReview={},
               capitalReviewInputSha256=sha(original), capitalReviewUtc=datetime.now(timezone.utc).isoformat())
    for doc in reports:
        fy = doc['fiscalYear']
        name, data = read_pdf(args.archive, issuer, doc)
        for key in ('GROSS_DEBT', INV, SHARES):
            item = fields[fy][key]
            if (item['sourceSha256'] != doc['sha256'] or item['sourcePdf'] != name or item['fiscalYear'] != fy
                    or item['unit'] != ('COUNT' if key == SHARES else 'INR_CRORES')):
                raise ValueError(f'{fy} {key}: template mismatch')
        result = scan_capital(data, int(doc['periodEnd'][:4]))
        prior = out.get('annualReportReview',{}).get(fy)
        if prior and (prior['pageCount'] != result['pageCount'] or prior['externalRef'] != doc['externalRef']):
            raise ValueError(f'{fy}: page count or reference mismatch')
        result.update(periodEnd=doc['periodEnd'], externalRef=doc['externalRef'], sourceSha256=doc['sha256'],
                      requiredDebtComponents=list(W07), status='REVIEW_REQUIRED')
        out['capitalReview'][fy] = result
        print(f"{fy} BS pages: {result['balanceSheetPages']} | {len(result['candidates'])} candidates")
        for row in result['candidates']:
            print(f"  p{row['pdfPage']} {row['field']}: {row['value']}")
        for key in (SHARES, MATURITY, 'BORROWINGS_BREAKDOWN', LEASE):
            pages = sorted({r['pdfPage'] for r in result['noteLeads'] if r['field']==key})
            print(f'  {key} review pages: {pages}')
    with target.open('x', encoding='utf-8') as stream:
        json.dump(out, stream, indent=2, ensure_ascii=False, allow_nan=False)
        stream.write('\n')
    print('Review only:', target.name, '- no values promoted or debt calculated.')


def main():
    parser = argparse.ArgumentParser(description='Consumer consolidated capital candidates and note locators')
    parser.add_argument('issuer', choices=ISSUERS)
    parser.add_argument('--input', type=Path, help='raw or previous review JSON; output beside input')
    parser.add_argument('--register-dir', type=Path, default=REGISTER_DIR)
    parser.add_argument('--pilot-dir', type=Path, default=Path('pilot'))
    args = parser.parse_args()
    root = os.getenv('IIPS_EVIDENCE_ARCHIVE_DIR')
    if not root or not Path(root).is_dir():
        parser.error('Set IIPS_EVIDENCE_ARCHIVE_DIR to the external issuer archive root')
    args.archive = Path(root).resolve()
    try:
        run(args.issuer,args)
    except (OSError, ValueError, KeyError, TypeError, RuntimeError) as exc:
        print('Stopped:', exc.strerror if isinstance(exc,OSError) else str(exc), file=sys.stderr)
        return 1
    return 0


if __name__ == '__main__':
    sys.exit(main())
