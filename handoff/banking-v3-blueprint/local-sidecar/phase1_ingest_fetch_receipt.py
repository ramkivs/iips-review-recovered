#!/usr/bin/env python3
"""Reconcile an operator receipt with an existing closeout, without reading claimed source files."""
import argparse, csv, hashlib, io, json, re
from collections import Counter
from pathlib import Path

BSE_SIZES={'BhavCopy_BSE_CM_0_0_0_20251231_F_0000.CSV':818361,'BhavCopy_BSE_CM_0_0_0_20260630_F_0000.CSV':840821,'BhavCopy_BSE_CM_0_0_0_20260930_F_0000.CSV':868796}
def digest(b): return hashlib.sha256(b).hexdigest()
def read_csv(data):
    r=csv.DictReader(io.StringIO(data.decode('utf-8-sig'),newline=''))
    if not r.fieldnames or len(r.fieldnames)!=len(set(r.fieldnames)): raise ValueError('Invalid CSV header')
    rows=list(r)
    if any(None in x or any(v is None for v in x.values()) for x in rows): raise ValueError('Malformed CSV')
    return rows

def reconcile(manifest_rows,receipt_rows):
    if len(manifest_rows)!=14 or len(receipt_rows)!=14: raise ValueError('Expected 14 items')
    key=lambda x:(x['type'],x['filename'])
    expected={key(x):x for x in manifest_rows}; observed={key(x):x for x in receipt_rows}
    if len(expected)!=14 or len(observed)!=14 or set(expected)!=set(observed): raise ValueError('Missing, duplicate or unexpected items')
    if Counter(x['type'] for x in manifest_rows)!={'MISMATCH_PDF':11,'BSE_EOD_CSV':3}: raise ValueError('Unexpected item types')
    results=[]
    for item in manifest_rows:
        r=observed[key(item)];h=r['actual_sha256'].lower()
        if not re.fullmatch('[0-9a-f]{64}',h) or h!=item['expected_sha256'].lower(): raise ValueError('Digest mismatch: '+item['filename'])
        if r['exists']!='True' or r['hash_match']!='True': raise ValueError('Receipt does not claim match: '+item['filename'])
        if r['quarter']!=item['target_quarters'] or r['affected_rows']!=item['affected_rows'] or set(r['issuers'].replace(' ','').split('|'))!=set(item['target_issuers'].replace(' ','').split('|')): raise ValueError('Receipt identity differs: '+item['filename'])
        if not r['actual_size_bytes'].isdigit() or int(r['actual_size_bytes'])<=0: raise ValueError('Invalid claimed size')
        if item['type']=='MISMATCH_PDF':
            if item['expected_size_bytes']!=r['actual_size_bytes'] or r['size_match']!='True': raise ValueError('PDF size differs')
        else:
            if item['filename'] not in BSE_SIZES or int(r['actual_size_bytes'])!=BSE_SIZES[item['filename']] or item['expected_size_bytes']!='' or r['size_match']!='False': raise ValueError('Unexpected BSE size or baseline status')
            item['expected_size_bytes']=r['actual_size_bytes']
        results.append({'type':item['type'],'filename':item['filename'],'receipt_claimed_sha256':h,'receipt_claimed_size_bytes':int(r['actual_size_bytes']),'receipt_size_match_field':r['size_match'],'manifest_consistency':'MATCHES_RECORDED_HASH_AND_SIZE_CLAIM' if item['type']=='MISMATCH_PDF' else 'HASH_MATCH_CLAIM_SIZE_PREVIOUSLY_UNSPECIFIED','source_bytes_independently_checked':False})
    if sum(int(x['affected_rows']) for x in manifest_rows if x['type']=='MISMATCH_PDF')!=57: raise ValueError('Unexpected PDF row count')
    return results

def csv_bytes(rows):
    f=io.StringIO(newline='');w=csv.DictWriter(f,fieldnames=list(rows[0]),lineterminator='\r\n');w.writeheader();w.writerows(rows);return f.getvalue().encode('utf-8')

def ingest(run,receipt):
    run=run.resolve(); receipt=receipt.resolve(); existing=run/'manifest.json'; dest=run/'phase1_local_fetch_verification_receipt.csv';report=run/'fetch_receipt_reconciliation.json'
    if dest.exists() or report.exists(): raise FileExistsError('Receipt already ingested; refusing to overwrite')
    man=json.loads(existing.read_bytes()); artifacts=man['artifacts']
    for x in artifacts:
        p=run/x['path'];b=p.read_bytes()
        if len(b)!=x['size_bytes'] or digest(b)!=x['sha256']: raise ValueError('Existing output does not match manifest: '+x['path'])
    fetch=run/'local_fetch_manifest.csv'; oldfetch=fetch.read_bytes(); oldsummary=(run/'phase1_closeout_summary.json').read_bytes(); oldreadme=(run/'README.md').read_bytes()
    raw=receipt.read_bytes(); entries=read_csv(oldfetch); records=read_csv(raw); results=reconcile(entries,records)
    old_hashes={p.name:digest(p.read_bytes()) for p in (existing,fetch,run/'phase1_closeout_summary.json',run/'README.md')}
    summary=json.loads(oldsummary); summary['operator_fetch_receipt']={'receipt_file':dest.name,'receipt_sha256':digest(raw),'claimed_items_present_and_hash_match':14,'claimed_pdf_items':11,'claimed_pdf_affected_rows':57,'claimed_bse_files':3,'claimed_bse_market_rows':12,'independent_source_byte_verification':False};
    if summary['phase1_admission_ready'] is not False: raise ValueError('Admission must stay false')
    readme=oldreadme.decode('utf-8')+'''\n## Operator receipt added\n\nThe attached `phase1_local_fetch_verification_receipt.csv` reports all 14 requested files exist on the operator's machine and match their expected hashes. It covers 11 PDFs (57 mismatch rows) and three BSE CSVs (12 market rows). The source files themselves were not supplied to this environment; these are receipt claims, not independently checked source bytes. The local-fetch manifest's three BSE sizes have been backfilled from the reported sizes, not independently verified.\n\nThe receipt records `size_match=False` for the three BSE files; their previous expected-size fields were blank, so these are not successful size comparisons. That field remains unchanged in the archived receipt; the false values are not represented as successful size comparisons. The 11 PDF entries report `size_match=True`. Edition/doc-type, BSE calendar, corporate-action/security-continuity and authenticated timestamp gates remain open; all affected rows remain WITHHELD and admission remains false.\n'''
    reconciliation={'receipt_sha256':digest(raw),'receipt_size_bytes':len(raw),'prior_output_sha256':old_hashes,'interpretation':'Operator receipt claims; source files were not independently read. BSE size_match=False is retained because the earlier manifest did not specify expected sizes; cause not independently proven.','items':results,'phase1_admission_ready':False}
    # All validation is complete before writing. Keep the receipt byte-for-byte.
    dest.write_bytes(raw);fetch.write_bytes(csv_bytes(entries));(run/'README.md').write_text(readme,encoding='utf-8');(run/'phase1_closeout_summary.json').write_text(json.dumps(summary,indent=2,ensure_ascii=False)+'\n',encoding='utf-8');report.write_text(json.dumps(reconciliation,indent=2,ensure_ascii=False)+'\n',encoding='utf-8')
    man['artifacts']=[{'path':p.name,'size_bytes':p.stat().st_size,'sha256':digest(p.read_bytes())} for p in sorted(run.iterdir()) if p.is_file() and p.name!='manifest.json']
    man['receipt_note']='Operator receipt and claimed BSE sizes added; source bytes independently unavailable. Manifest does not hash itself.'
    existing.write_text(json.dumps(man,indent=2,ensure_ascii=False)+'\n',encoding='utf-8')

def main():
    p=argparse.ArgumentParser(description=__doc__);p.add_argument('--run',type=Path,required=True);p.add_argument('--receipt',type=Path,required=True);a=p.parse_args();ingest(a.run,a.receipt);print('Receipt reconciled; source-file claims are not independently verified.')
if __name__=='__main__':main()
