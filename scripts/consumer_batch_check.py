"""Read-only Consumer archive screening. Put beside consumer_v3_standalone.py.
Writes one metadata-only review, never a formal register or seal.
"""
import argparse
from collections import defaultdict
import json
import os
from pathlib import Path
import re
import sys

if not Path(__file__).with_name("consumer_v3_standalone.py").is_file():
    sys.path.append(str(Path(__file__).resolve().parents[1]))

try:
    import pymupdf
    from consumer_v3_standalone import scan_page, sha, words_only, LABELS
except ImportError as exc:
    sys.exit(f'{exc}. Place this file beside consumer_v3_standalone.py and install PyMuPDF.')

BASELINE = {  # Dec 13 inventory: counts and bytes only, not source authentication
    'ASIAN_PAINTS': (11, 190933618), 'BRITANNIA': (12, 152892297),
    'DABUR': (12, 113094590), 'HINDUSTAN_UNILEVER': (12, 167125366),
    'MARICO': (11, 152801183), 'NESTLE_INDIA': (11, 121637825),
}
YEARS = {f'FY{y-1}-{y%100:02}': y for y in range(2023, 2027)}
KINDS = ['ANNUAL_REPORT', 'INVESTOR_PRESENTATION', 'RESULTS_RELEASE']


def inspect_pdf(path, root, slot):
    issuer, fy, kind = slot
    if not path.resolve(strict=True).is_relative_to(root):
        raise ValueError('outside archive')
    data = path.read_bytes()
    record = dict(externalRef='external:'+path.relative_to(root).as_posix(), bytes=len(data),
                  sha256=sha(data), flags=[], evidencePages={}, folderYear=fy)
    flags = record['flags']
    if not data.startswith(b'%PDF-'):
        flags.append('INVALID_PDF_HEADER')
        return record
    historical_exception = issuer == 'NESTLE_INDIA' and YEARS[fy] <= 2024
    if historical_exception:
        flags.append('CHECK_CALENDAR_OR_TRANSITION_PERIOD_NO_ANNUAL_COMPARISON')
    if slot == ('BRITANNIA','FY2024-25','RESULTS_RELEASE') and 'dividend' in path.name.lower():
        flags.append('CHECK_RESULTS_ATTACHED_NOT_ONLY_DIVIDEND')
    matches = []
    with pymupdf.open(stream=data, filetype='pdf') as pdf:
        if pdf.needs_pass or not len(pdf):
            flags.append('LOCKED_OR_EMPTY')
            return record
        record['pageCount'] = len(pdf)
        text_pages = 0
        for page in pdf:
            words = page.get_text('words')
            raw = ' '.join(w[4] for w in words).lower()
            text = words_only(raw)
            if len(text) < 20:
                continue
            text_pages += 1
            def mark(label):
                record['evidencePages'].setdefault(label, []).append(page.number+1)
            if re.search(r'\b(?:15|fifteen)\s*[- ]?months?\b', raw):
                mark('possible15Months')
            if 'consolidated' in text and ('financial results' in text or 'revenue from operations' in text):
                mark('consolidatedResultsLead')
            if kind != 'ANNUAL_REPORT':
                if re.search(r'\b(?:volume growth|underlying volume|pricing growth|price growth)\b',text):
                    mark('volumeOrPricingLead')
                continue
            if 'profit and loss' in text and 'statement' in text and 'revenue from operations' in text:
                mark('pnlLead')
                for signal in ('consolidated','standalone','million','lakh','crore','december','march','discontinued operations'):
                    if signal in text:
                        mark(signal)
            if historical_exception or 'consolidated' not in text:
                continue
            values = scan_page(words, YEARS[fy])
            if values:
                matches.append(dict(pdfPage=page.number+1,unit='INR_CRORES',values=values,
                                    pending=sorted(set(LABELS)-set(values))))
        if not text_pages:
            flags.append('NO_USABLE_TEXT')
        if kind == 'RESULTS_RELEASE' and 'consolidatedResultsLead' not in record['evidencePages']:
            flags.append('NO_CONSOLIDATED_RESULTS_TEXT_MATCH')
        if kind == 'ANNUAL_REPORT' and not historical_exception:
            if len(matches) == 1:
                record['pnlCandidate'] = matches[0]
                if matches[0]['pending']:
                    flags.append('PARTIAL_PNL')
            else:
                flags.append('NO_UNIQUE_PNL')
                record['possiblePages'] = [m['pdfPage'] for m in matches]
    return record


def run(root):
    files = defaultdict(list)
    unexpected = []
    def failed(error):
        raise error
    for folder, dirs, names in os.walk(root, onerror=failed):
        for name in sorted(names):
            path = Path(folder)/name
            if path.suffix.lower() != '.pdf':
                continue
            rel = path.relative_to(root)
            if len(rel.parts)!=4 or rel.parts[0] not in BASELINE or rel.parts[1] not in YEARS or rel.parts[2] not in KINDS:
                unexpected.append(rel.as_posix())
                continue
            files[rel.parts[:3]].append(path)
    if not files:
        raise ValueError('No matching issuer/FY/document-type PDFs. Check the archive root.')
    report = dict(schema='consumer-batch-screen/1', status='CANDIDATES_ONLY',
                  unexpectedPdfPaths=sorted(unexpected),issuers={},duplicateContent=[])
    hashes = defaultdict(list)
    for issuer, baseline in BASELINE.items():
        print('Scanning',issuer,flush=True)
        docs = []
        missing, multiple = [], []
        for fy in YEARS:
            for kind in KINDS:
                slot = issuer,fy,kind
                paths = files[slot]
                if not paths:
                    missing.append(f'{fy}/{kind}')
                if len(paths)>1:
                    multiple.append(f'{fy}/{kind}')
                for path in paths:
                    try:
                        doc = inspect_pdf(path,root,slot)
                    except (OSError, ValueError, RuntimeError, OverflowError) as exc:
                        doc = dict(externalRef='external:'+path.relative_to(root).as_posix(),
                                   flags=['READ_OR_PARSE_ERROR:'+type(exc).__name__])
                    if 'sha256' in doc:
                        hashes[doc['sha256']].append(doc['externalRef'])
                    docs.append(doc)
        size = sum(d.get('bytes',0) for d in docs)
        same = (len(docs),size)==baseline
        report['issuers'][issuer] = dict(pdfCount=len(docs),bytes=size,countAndSizeMatch=same,
                                         missingSlots=missing,multipleFiles=multiple,documents=docs)
        print(f'  {len(docs)} PDFs; count/size match: {same}; missing: {missing}; multiple: {multiple}',flush=True)
    report['duplicateContent'] = [refs for refs in hashes.values() if len(refs)>1]
    return report


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--out',type=Path,default=Path.home()/'Downloads'/'consumer_batch.review.json')
    args = parser.parse_args()
    base = os.getenv('IIPS_EVIDENCE_ARCHIVE_DIR')
    if not base or not Path(base).is_dir():
        parser.error('Set IIPS_EVIDENCE_ARCHIVE_DIR to the docs directory.')
    root = Path(base).resolve()
    out = args.out.resolve()
    if out.is_relative_to(root) or not out.parent.is_dir() or out.exists():
        parser.error('Choose --out with a new filename outside the archive in an existing folder.')
    result = run(root)
    body = json.dumps(result,indent=2,ensure_ascii=False,allow_nan=False)+'\n'
    with out.open('x',encoding='utf-8') as stream:
        stream.write(body)
    print('Review:',out)


if __name__=='__main__':
    main()
