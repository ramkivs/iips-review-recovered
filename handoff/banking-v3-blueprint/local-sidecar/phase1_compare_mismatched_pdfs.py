#!/usr/bin/env python3
"""Compare the three Phase 1 NSE candidate PDFs with intake PDFs; no admission.

Python 3.10+ and pypdf required. No network requests or source PDF changes.
"""
import argparse
import csv
import hashlib
import json
import re
from pathlib import Path

CASES = {
    ('HDFC_Bank', 'Q4FY26', 'Presentation'): '002-HDFC_Bank-Q4FY26-Presentation.pdf',
    ('HDFC_Bank', 'Q2FY27', 'Results'): '003-HDFC_Bank-Q2FY27-Results.pdf',
    ('ICICI_Bank', 'Q1FY27', 'Presentation'): '004-ICICI_Bank-Q1FY27-Presentation.pdf',
}
RAW = Path('evidence/real-issuer/W11-EV-BANKING-INTAKE/raw')
TERMS = ('presentation', 'earnings call', 'financial results', 'net interest margin',
         'book value', 'bvps', 'gross npa', 'net npa', 'capital adequacy',
         'common equity tier', 'standalone', 'consolidated')
MAX_SIZE = 50 * 1024 * 1024


def digest(path):
    h=hashlib.sha256()
    with path.open('rb') as f:
        for block in iter(lambda:f.read(1024*1024), b''):
            h.update(block)
    return h.hexdigest()


def path_under(base, relative):
    p=Path(relative.replace('\\','/'))
    if p.is_absolute() or '..' in p.parts:
        raise ValueError('unsafe receipt path')
    out=(base/p).resolve()
    if not out.is_relative_to(base.resolve()):
        raise ValueError('receipt path escapes permitted directory')
    return out


def inspect_pdf(path, reader_type):
    if not path.is_file() or not 0 < path.stat().st_size <= MAX_SIZE:
        raise ValueError('missing, empty or oversized PDF')
    with path.open('rb') as f:
        if f.read(5)!=b'%PDF-':
            raise ValueError('not a PDF')
    reader=reader_type(str(path))
    if reader.is_encrypted:
        raise ValueError('encrypted PDF cannot be reviewed')
    pages=[]
    for index,page in enumerate(reader.pages,1):
        try:
            text=page.extract_text() or ''
            normalized=' '.join(text.split())
            folded=normalized.casefold()
            terms=[term for term in TERMS if term in folded]
            pages.append({'physical_page':index, 'text_characters':len(normalized),
                          'normalized_text_sha256':hashlib.sha256(normalized.encode('utf-8')).hexdigest() if normalized else None,
                          'terms_found':terms, 'status':'TEXT_EXTRACTED' if normalized else 'NO_TEXT_LAYER'})
        except Exception as exc:
            pages.append({'physical_page':index,'text_characters':0,'normalized_text_sha256':None,
                          'terms_found':[], 'status':'EXTRACTION_ERROR','error_type':type(exc).__name__})
    return {'sha256':digest(path),'size_bytes':path.stat().st_size,'page_count':len(pages),'pages':pages,
            'caveat':'Text-layer terms and matching page text are navigation aids, not a visual/OCR, issuer, period, value, or methodology verification.'}


def compare(repo, receipts_dir, output, reader_type):
    repo=repo.resolve(); receipts_dir=receipts_dir.resolve(); output=output.resolve()
    receipt_file=receipts_dir/'receipts.json'
    data=json.loads(receipt_file.read_text(encoding='utf-8-sig'))
    with (repo/RAW/'intake-manifest.csv').open(encoding='utf-8-sig',newline='') as f:
        manifest=list(csv.DictReader(f))
    matches={}
    for row in data['rows']:
        key=(row.get('issuer'),row.get('quarter'),row.get('document_type'))
        if key in CASES:
            if key in matches:
                raise ValueError('duplicate case in receipt')
            matches[key]=row
    if set(matches)!=set(CASES):
        raise ValueError('one or more required mismatch cases missing')
    if output.exists():
        raise FileExistsError('output directory already exists')
    results=[]
    for key, expected_file in CASES.items():
        row=matches[key]
        if row.get('status')!='FETCHED_PDF' or row.get('captured_matches_local') is not False or row.get('captured_file')!=expected_file:
            raise ValueError('unexpected receipt status or filename')
        if any(row.get(k) is not False for k in ('candidate_eligible','filing_attachment_link_verified','capture_time_trusted')):
            raise ValueError('receipt incorrectly promotes a claim')
        local=path_under(repo,row['local_path'])
        if not local.is_relative_to((repo/RAW).resolve()):
            raise ValueError('local file outside intake')
        issuer,quarter,kind=key
        expected_name=f'{issuer}_{quarter}_{kind}.pdf'
        if local.name != expected_name or local.parent.parent.name != issuer or not local.parent.name.startswith(quarter+'_'):
            raise ValueError('local file identity mismatch')
        manifest_rows=[m for m in manifest if (m['Issuer'],m['Period'],m['DocType'])==key]
        if len(manifest_rows)!=1:
            raise ValueError('missing or duplicate manifest entry')
        m=manifest_rows[0]
        if m['SHA256'].lower()!=row['manifest_sha256_claim'] or row['candidate_url'] not in [u.strip() for u in m['CandidateUrls'].split('|')]:
            raise ValueError('receipt does not match manifest claims')
        remote=path_under(receipts_dir,expected_file)
        local_data=inspect_pdf(local,reader_type); remote_data=inspect_pdf(remote,reader_type)
        if remote_data['size_bytes']!=row['captured_size']:
            raise ValueError('downloaded PDF size differs from receipt')
        if not re.fullmatch('[0-9a-f]{64}',row['captured_sha256']) or remote_data['sha256']!=row['captured_sha256']:
            raise ValueError('downloaded PDF differs from receipt digest')
        if local_data['sha256']!=row['local_sha256_actual'] or local_data['sha256']!=row['manifest_sha256_claim']:
            raise ValueError('intake PDF differs from receipt or manifest digest claim')
        if local_data['sha256']==remote_data['sha256']:
            raise ValueError('mismatch case unexpectedly has equal bytes')
        local_hashes={p['normalized_text_sha256'] for p in local_data['pages'] if p['normalized_text_sha256']}
        equal_pages=[p['physical_page'] for p in remote_data['pages'] if p['normalized_text_sha256'] in local_hashes and p['normalized_text_sha256']]
        results.append({'issuer':issuer,'quarter':quarter,'document_type':kind,'candidate_url_claim':row['candidate_url'],
                        'local_relative_path':row['local_path'],'downloaded_filename':expected_file,
                        'local':local_data,'downloaded':remote_data,'downloaded_pages_with_equal_local_text':equal_pages,
                        'byte_comparison':'DIFFERENT','candidate_eligible':False,
                        'limitations':'Receipt and candidate URL are claims; exact announcement-to-attachment link, publication time, scope and historical possession are not established.'})
    report={'title':'Phase 1 mismatch navigation — no input admission', 'cases':results,
            'limitations':'No financial fields or PDFs are modified. Text-layer extraction can miss scanned or graphical content. Page equality does not establish filing provenance.'}
    output.mkdir(parents=True,exist_ok=False)
    (output/'comparison.json').write_text(json.dumps(report,indent=2)+'\n',encoding='utf-8')
    lines=['# Phase 1 mismatch comparison','',report['limitations'],'']
    for x in results:
        lines += [f"## {x['issuer']} {x['quarter']} {x['document_type']}",
                  f"- Intake: {x['local']['page_count']} pages; SHA-256 `{x['local']['sha256']}`",
                  f"- Downloaded candidate: {x['downloaded']['page_count']} pages; SHA-256 `{x['downloaded']['sha256']}`",
                  f"- Downloaded pages matching normalized text of any intake page: {x['downloaded_pages_with_equal_local_text'] or 'none'}",
                  '- Pages with terms or unavailable text:']
        for name in ('local','downloaded'):
            for page in x[name]['pages']:
                if page['terms_found'] or page['status']!='TEXT_EXTRACTED':
                    lines.append(f"  - {name} p{page['physical_page']}: {', '.join(page['terms_found']) or page['status']}")
        lines += ['',x['limitations'],'']
    (output/'comparison.md').write_text('\n'.join(lines),encoding='utf-8')
    return report


def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--repo',type=Path,required=True)
    parser.add_argument('--receipts',type=Path,required=True)
    parser.add_argument('--output',type=Path,required=True)
    args=parser.parse_args()
    try:
        from pypdf import PdfReader
    except ImportError:
        parser.error('pypdf is required: python -m pip install pypdf')
    report=compare(args.repo,args.receipts,args.output,PdfReader)
    print(f"Compared {len(report['cases'])} cases. Review comparison.md and comparison.json; no input was admitted.")

if __name__=='__main__':
    main()
