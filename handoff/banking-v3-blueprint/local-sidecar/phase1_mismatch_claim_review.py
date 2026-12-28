"""Validate operator PDF comparison claims and recheck local text; no admission."""
import hashlib
import json
import re
from pathlib import Path
from pypdf import PdfReader
from phase1_receipt_claim_review import build as receipt_claims

COMPARISON=Path('handoff/banking-v3-blueprint/PHASE-1-MISMATCH-COMPARISON-CLAIMS.json')
EXPECTED={('HDFC_Bank','Q4FY26','Presentation'),('HDFC_Bank','Q2FY27','Results'),('ICICI_Bank','Q1FY27','Presentation')}


def build(root):
    root=root.resolve()
    receipts=receipt_claims(root)
    payload=json.loads((root/COMPARISON).read_text(encoding='utf-8-sig'))
    if not isinstance(payload.get('cases'),list) or len(payload['cases'])!=3:
        raise ValueError('comparison cases incomplete')
    result={}; seen=set()
    for case in payload['cases']:
        key=(case['issuer'],case['quarter'],case['document_type'])
        path=case['local_relative_path'].replace('\\','/')
        if key not in EXPECTED or key in seen or path in result or path not in receipts:
            raise ValueError('unexpected or duplicate comparison case')
        seen.add(key); receipt=receipts[path]
        if case['byte_comparison']!='DIFFERENT' or case.get('candidate_eligible') is not False or receipt['remote_hash_claim_matches_verified_local']:
            raise ValueError('invalid comparison state')
        if case['candidate_url_claim']!=receipt['candidate_url'] or case['downloaded']['sha256']!=receipt['operator_claimed_remote_sha256']:
            raise ValueError('comparison and receipt differ')
        local=root/path
        if not receipt['remote_bytes_provided']:
            raise ValueError('expected comparison PDF was not provided')
        downloaded=root/receipt['provided_pdf_path']
        actual_remote=PdfReader(str(downloaded))
        local_bytes=hashlib.sha256(local.read_bytes()).hexdigest()
        if case['local']['sha256']!=local_bytes or case['downloaded']['size_bytes']!=receipt['operator_claimed_remote_size']:
            raise ValueError('source digest or size mismatch')
        pdf=PdfReader(str(local)); local_pages=case['local']['pages']; remote_pages=case['downloaded']['pages']
        if case['local']['page_count']!=len(pdf.pages) or len(local_pages)!=len(pdf.pages) or case['downloaded']['page_count']!=len(remote_pages) or len(actual_remote.pages)!=len(remote_pages):
            raise ValueError('invalid page count')
        for pages in (local_pages,remote_pages):
            if [p['physical_page'] for p in pages]!=list(range(1,len(pages)+1)):
                raise ValueError('invalid page numbering')
            for p in pages:
                h=p['normalized_text_sha256']
                if h is not None and not re.fullmatch('[0-9a-f]{64}',h):
                    raise ValueError('invalid text digest claim')
        independent=[]; offsets=[]; actual_offsets=[]
        for i,page in enumerate(pdf.pages):
            text=' '.join((page.extract_text() or '').split())
            h=hashlib.sha256(text.encode('utf-8')).hexdigest() if text else None
            if h and h==local_pages[i]['normalized_text_sha256']:
                independent.append(i+1)
            if i+1<len(remote_pages) and local_pages[i]['normalized_text_sha256'] and local_pages[i]['normalized_text_sha256']==remote_pages[i+1]['normalized_text_sha256']:
                offsets.append(i+1)
            if i+1<len(actual_remote.pages):
                remote_text=' '.join((actual_remote.pages[i+1].extract_text() or '').split())
                if text and text==remote_text: actual_offsets.append(i+1)
        result[path]={'candidate_url':receipt['candidate_url'],
                      'local_pages':len(local_pages),'downloaded_pages_claim':len(remote_pages),
                      'operator_claimed_offset_one_local_pages':offsets,
                      'direct_same_extractor_offset_one_local_pages':actual_offsets,
                      'independently_reproduced_local_text_hash_pages':independent,
                      'local_text_hash_not_reproduced_pages':[i for i in range(1,len(local_pages)+1) if i not in independent],
                      'downloaded_bytes_provided':True, 'downloaded_pdf_path':receipt['provided_pdf_path'], 'candidate_eligible':False,
                      'limitations':'Both PDF bytes are available and checked; same-extractor text equality is not PDF byte identity, filing authentication, visual equivalence, or historical possession.'}
    if seen!=EXPECTED: raise ValueError('comparison identities incomplete')
    return result
