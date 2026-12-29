#!/usr/bin/env python3
"""Archive an operator manifest-check receipt without asserting source-byte verification."""
import argparse, collections, csv, hashlib, io, json
from pathlib import Path

def sha(b): return hashlib.sha256(b).hexdigest()
def rows(data):
    reader=csv.DictReader(io.StringIO(data.decode('utf-8-sig'),newline=''))
    if not reader.fieldnames or len(set(reader.fieldnames))!=len(reader.fieldnames): raise ValueError('Invalid header')
    result=list(reader)
    if any(None in x or any(v is None for v in x.values()) for x in result): raise ValueError('Malformed rows')
    return result

def verify(manifest_rows,receipt_rows):
    key=lambda x:(x['type'],x['filename'])
    manifest_keys=[key(x) for x in manifest_rows]; receipt_keys=[key(x) for x in receipt_rows]
    if len(manifest_keys)!=14 or len(receipt_keys)!=14 or len(set(manifest_keys))!=14 or len(set(receipt_keys))!=14 or set(manifest_keys)!=set(receipt_keys): raise ValueError('Receipt items do not uniquely match manifest')
    if collections.Counter(x[0] for x in receipt_keys)!={'MISMATCH_PDF':11,'BSE_EOD_CSV':3}: raise ValueError('Unexpected item types')
    if any(not x['expected_size_bytes'].isdigit() or int(x['expected_size_bytes'])<=0 for x in manifest_rows): raise ValueError('Expected size missing')
    if any(any(x[k]!='True' for k in ('exists','size_match','hash_match')) for x in receipt_rows): raise ValueError('Receipt contains non-passing results')

def archive(run,receipt):
    run=run.resolve();receipt=receipt.resolve();dest=run/'phase1_manifest_check_14_of_14.csv';audit=run/'manifest_check_reconciliation.json';manifest=run/'manifest.json'
    if dest.exists() or audit.exists(): raise FileExistsError('Receipt already archived')
    m=json.loads(manifest.read_bytes())
    for a in m['artifacts']:
        b=(run/a['path']).read_bytes()
        if len(b)!=a['size_bytes'] or sha(b)!=a['sha256']: raise ValueError('Artifact failed manifest check: '+a['path'])
    raw=receipt.read_bytes();file_manifest=run/'local_fetch_manifest.csv';verify(rows(file_manifest.read_bytes()),rows(raw))
    summary_path=run/'phase1_closeout_summary.json';summary=json.loads(summary_path.read_bytes())
    if summary['phase1_admission_ready'] is not False: raise ValueError('Admission must stay false')
    previous={p.name:sha(p.read_bytes()) for p in (manifest,summary_path,run/'README.md')}
    summary['operator_manifest_recheck']={'receipt_file':dest.name,'receipt_sha256':sha(raw),'reported_pass_count':14,'reported_pdf_count':11,'reported_bse_csv_count':3,'source_files_independently_read':False}
    note='''\n## Follow-up 14-of-14 operator check\n\n`phase1_manifest_check_14_of_14.csv` reports `exists=True`, `size_match=True`, and `hash_match=True` for all 14 entries. The receipt's 14 unique type/filename pairs match this run's fetch manifest. This receipt contains pass/fail flags, not actual byte counts or hashes. It is an operator report; the 14 source files were not read in this environment. The prior receipt, including its three `size_match=False` entries, remains preserved unchanged.\n\nCalendar, corporate-action/security-continuity, authenticated timing and mismatch edition/document-type checks remain open. Phase 1 admission remains false.\n'''
    report={'receipt_file':dest.name,'receipt_size_bytes':len(raw),'receipt_sha256':sha(raw),'manifest_file':file_manifest.name,'manifest_sha256':sha(file_manifest.read_bytes()),'unique_names_joined':14,'operator_reported_passes':14,'source_files_independently_read':False,'receipt_does_not_contain_actual_hash_or_size':True,'prior_output_sha256':previous,'phase1_admission_ready':False}
    dest.write_bytes(raw);audit.write_text(json.dumps(report,indent=2)+'\n',encoding='utf-8');summary_path.write_text(json.dumps(summary,indent=2,ensure_ascii=False)+'\n',encoding='utf-8')
    with (run/'README.md').open('a',encoding='utf-8') as f:f.write(note)
    m['artifacts']=[{'path':p.name,'size_bytes':p.stat().st_size,'sha256':sha(p.read_bytes())} for p in sorted(run.iterdir()) if p.is_file() and p.name!='manifest.json']
    m['receipt_note']='Both operator receipts preserved; source files not independently read. Manifest does not hash itself.'
    manifest.write_text(json.dumps(m,indent=2,ensure_ascii=False)+'\n',encoding='utf-8')

def main():
    p=argparse.ArgumentParser(description=__doc__);p.add_argument('--run',type=Path,required=True);p.add_argument('--receipt',type=Path,required=True);a=p.parse_args();archive(a.run,a.receipt);print('Operator receipt archived; source files were not read.')
if __name__=='__main__':main()
