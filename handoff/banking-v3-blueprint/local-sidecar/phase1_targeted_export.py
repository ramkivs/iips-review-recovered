#!/usr/bin/env python3
"""Create a targeted Phase 1 ZIP locally; no uploads, no scoring, no input changes.

Exports three receipt-verified PDFs and allowlisted close/identity/capture fields for
four banks from a temporary SQLite copy. Review ZIP contents before sharing.
"""
import argparse
import hashlib
import json
import re
import shutil
import sqlite3
import tempfile
import zipfile
from datetime import datetime, timezone
from pathlib import Path, PureWindowsPath
from urllib.parse import urlsplit, urlunsplit

BANKS=('AU_SFB','HDFC_Bank','SBI','ICICI_Bank')
PDFS=('002-HDFC_Bank-Q4FY26-Presentation.pdf','003-HDFC_Bank-Q2FY27-Results.pdf','004-ICICI_Bank-Q1FY27-Presentation.pdf')
MAX_DB=512*1024*1024
MAX_PDF=50*1024*1024
MAX_ROWS=10000
ALLOWED_KEYS={'trad_dt','traddt','business_date','bizdt','date','trade_date','event_date','as_of','as_of_date',
 'isin','instrument_id','fininstrmid','scrip_code','ticker','tckrsymb','symbol','issuer','subject_key',
 'exchange','source_exchange','src','segment','sgmt','series','fininstrmtp','security_type','share_class',
 'close','close_price','closing_price','clspric','last_price','lastpric','settlement_price','sttlmpric',
 'currency','unit','basis','adjustment_basis','record_kind','provider','feed_id','source','source_url',
 'publication_date','retrieved_date','capture_date','observation_date','locator','tier','volume','ttltradgvol',
 'number_of_trades','ttlnboftrades','open','high','low','opnpric','hghpric','lwpric'}
NESTED_KEYS={'row','source_row','market_close','close_row','security','identity','source_metadata','provenance'}
SAFE_ID_KINDS={'isin','symbol','ticker','exchange','scrip_code','bse_code','nse_symbol','security_id',
               'instrument_id','security_class','share_class','listing_id','issuer_name','issuer','company_name'}


def inside(p,root):
    try: return p.resolve().is_relative_to(root.resolve())
    except OSError: return False


def digest(p):
    h=hashlib.sha256()
    with p.open('rb') as f:
        for b in iter(lambda:f.read(1048576),b''): h.update(b)
    return h.hexdigest()


def fingerprint(p):
    if not p.exists(): return None
    if p.is_symlink() or not p.is_file(): raise ValueError('unsafe database file or sidecar')
    s=p.stat(); return (s.st_size,s.st_mtime_ns)


def clean_scalar(v):
    if v is None or isinstance(v,(bool,int,float)): return v
    if not isinstance(v,str) or len(v)>1000: return None
    if '://' in v:
        p=urlsplit(v)
        if p.scheme not in ('https','http') or not p.hostname: return None
        return urlunsplit((p.scheme,p.hostname+((':'+str(p.port)) if p.port else ''),p.path,'',''))
    # Do not export absolute user filesystem paths or email addresses.
    if re.match(r'^[A-Za-z]:[\\/]',v) or v.startswith(('/', '\\\\')) or '@' in v: return None
    return v


def selected_payload(obj, depth=0):
    if not isinstance(obj,dict) or depth>2: return {}
    out={}
    for k,v in obj.items():
        name=str(k).lower()
        if name in ALLOWED_KEYS and not isinstance(v,(dict,list)):
            clean=clean_scalar(v)
            if clean is not None: out[str(k)]=clean
        elif name in NESTED_KEYS and isinstance(v,dict):
            nested=selected_payload(v,depth+1)
            if nested: out[str(k)]=nested
    return out


def columns(con, table):
    return {r[1] for r in con.execute('PRAGMA table_info("'+table+'")')}


def extract_database(store, tmp):
    db=store/'db'/'research.db'
    if not db.is_file() or db.is_symlink() or not inside(db,store): raise ValueError('research.db missing or unsafe')
    files=[db,Path(str(db)+'-wal'),Path(str(db)+'-shm')]
    before=[fingerprint(p) for p in files]
    if sum(x[0] for x in before if x)>MAX_DB: raise ValueError('database snapshot too large')
    dst=tmp/'research.db'
    for src,stat,suffix in zip(files,before,('','-wal','-shm')):
        if stat is not None:
            if not inside(src,store): raise ValueError('database sidecar escapes store')
            shutil.copyfile(src,Path(str(dst)+suffix))
    if [fingerprint(p) for p in files]!=before: raise ValueError('database changed during copy; stop writer and retry')
    db_hash=digest(dst)
    con=sqlite3.connect(dst.as_uri()+'?mode=ro',uri=True,timeout=5)
    try:
        con.row_factory=sqlite3.Row;con.execute('PRAGMA query_only=ON')
        if [r[0] for r in con.execute('PRAGMA quick_check')]!=['ok']: raise ValueError('database copy failed quick_check')
        required={'id','subject_key','kind','event_date','retrieved_date','payload_json','parser_name','capture_sha256','tier','locator'}
        if not required.issubset(columns(con,'observations')): raise ValueError('unrecognized observations schema')
        marks=','.join('?' for _ in BANKS)
        query=('SELECT id,subject_key,kind,event_date,retrieved_date,payload_json,parser_name,capture_sha256,tier,locator '
               'FROM observations WHERE subject_key IN ('+marks+') AND '
               "(lower(parser_name) LIKE '%bhav%' OR lower(kind) LIKE '%close%' OR lower(kind) LIKE '%bhav%' OR lower(kind) LIKE '%market%') LIMIT ?")
        raw=con.execute(query,(*BANKS,MAX_ROWS+1)).fetchall()
        if len(raw)>MAX_ROWS: raise ValueError('close row limit exceeded; no truncated export')
        rows=[]; captures=set()
        for row in raw:
            try: payload=json.loads(row['payload_json']) if row['payload_json'] else {}
            except (TypeError,ValueError): payload={}
            capture=clean_scalar(row['capture_sha256'])
            if capture and re.fullmatch(r'[0-9a-fA-F]{64}',capture): captures.add(capture)
            rows.append({'subject_key':row['subject_key'],'observation_id':row['id'],
                         'kind':clean_scalar(row['kind']),'event_date':clean_scalar(row['event_date']),
                         'retrieved_date':clean_scalar(row['retrieved_date']),'parser_name':clean_scalar(row['parser_name']),
                         'capture_sha256':capture,'tier':clean_scalar(row['tier']),'locator':clean_scalar(row['locator']),
                         'payload_allowlisted':selected_payload(payload)})
        identities=[];warnings=[]
        for bank in BANKS:
            if not any(r['subject_key']==bank for r in rows):
                warnings.append('No recognized close observations for '+bank+'; this is not proof of absence.')
        if any(not r['payload_allowlisted'] for r in rows):
            warnings.append('Some recognized close observations have no recognized scalar payload fields.')
        if {'observation_id','claim_kind','claim_value','source_capture_sha256'}.issubset(columns(con,'identity_claims')):
            query=('SELECT o.subject_key,i.claim_kind,i.claim_value,i.source_capture_sha256 FROM identity_claims i '
                   'JOIN observations o ON o.id=i.observation_id WHERE o.subject_key IN ('+marks+') LIMIT ?')
            data=con.execute(query,(*BANKS,MAX_ROWS+1)).fetchall()
            if len(data)>MAX_ROWS: raise ValueError('identity row limit exceeded')
            for x in data:
                kind=str(x['claim_kind']).lower().replace('-','_').replace(' ','_')
                if kind not in SAFE_ID_KINDS: continue
                value=clean_scalar(x['claim_value']); cap=clean_scalar(x['source_capture_sha256'])
                if value is None: continue
                if cap and re.fullmatch(r'[0-9a-fA-F]{64}',cap): captures.add(cap)
                identities.append({'subject_key':x['subject_key'],'claim_kind':kind,'claim_value':value,'source_capture_sha256':cap})
        else: warnings.append('identity_claims schema unrecognized; identity claims omitted')
        sources=[]
        if {'sha256','size_bytes','original_name','captured_at'}.issubset(columns(con,'captures')):
            for cap in sorted(captures):
                for x in con.execute('SELECT sha256,size_bytes,original_name,captured_at FROM captures WHERE sha256=?',(cap,)):
                    name=PureWindowsPath(str(x['original_name'] or '')).name
                    sources.append({'sha256':x['sha256'],'size_bytes':x['size_bytes'],
                                    'original_name':clean_scalar(name),'captured_at_claim':clean_scalar(x['captured_at'])})
        else: warnings.append('captures schema unrecognized; source metadata omitted')
        return {'status':'EXTRACTED_ALLOWLISTED_FIELDS','database_snapshot_sha256':db_hash,
                'sidecars_present':[files[i].name for i in (1,2) if before[i] is not None],
                'close_observations':rows,'identity_claims':identities,'referenced_capture_metadata':sources,
                'warnings':warnings,
                'limitations':['Copied database/WAL/SHM may not be an atomic snapshot even if files were unchanged during copy.',
                               'Only recognized close rows, selected scalar fields and identity claim types exported; omissions are not proof of absence.',
                               'No capture blobs or whole database are exported. Values, identity, dates and provenance are unverified claims.']}
    finally: con.close()


def run(store,receipts,output):
    store=store.resolve();receipts=receipts.resolve();output=output.resolve()
    if not store.is_dir() or not receipts.is_dir(): raise ValueError('store or receipts folder not found')
    if not output.parent.is_dir() or output.exists() or inside(output,store) or inside(output,receipts):
        raise ValueError('ZIP must be a new file outside store and receipts folders')
    if output.suffix.lower()!='.zip': raise ValueError('output must end in .zip')
    if inside(Path(tempfile.gettempdir()),store) or inside(Path(tempfile.gettempdir()),receipts): raise ValueError('TEMP must be outside input folders')
    rpath=receipts/'receipts.json'
    if not rpath.is_file() or rpath.is_symlink() or not inside(rpath,receipts): raise ValueError('receipts.json missing or unsafe')
    claims=json.loads(rpath.read_text(encoding='utf-8-sig'))['rows']
    lookup={}
    for row in claims:
        name=row.get('captured_file')
        if name in PDFS:
            if name in lookup: raise ValueError('duplicate PDF receipt')
            lookup[name]=row
    if set(lookup)!=set(PDFS): raise ValueError('three PDF receipts not found')
    pdfs=[]
    for name in PDFS:
        p=receipts/name; row=lookup[name]
        if p.is_symlink() or not p.is_file() or not inside(p,receipts) or not 0<p.stat().st_size<=MAX_PDF: raise ValueError('missing or unsafe PDF '+name)
        with p.open('rb') as f:
            if f.read(5)!=b'%PDF-': raise ValueError('not a PDF: '+name)
        h=digest(p)
        if row.get('status')!='FETCHED_PDF' or h!=row.get('captured_sha256') or p.stat().st_size!=row.get('captured_size'):
            raise ValueError('PDF does not match receipt: '+name)
        pdfs.append((p,name,h))
    with tempfile.TemporaryDirectory(prefix='iips-phase1-export-') as tmp:
        if inside(Path(tmp),store) or inside(Path(tmp),receipts): raise ValueError('temporary directory inside input root')
        db=extract_database(store,Path(tmp))
        report={'generated_utc_clock_claim':datetime.now(timezone.utc).isoformat(),
                'scope':'Three receipt-verified PDFs plus allowlisted close and identity records for four banks only.',
                'bank_subjects':list(BANKS),'database':db,
                'pdf_receipt_claims':[{'filename':n,'sha256':h,'candidate_url_claim':clean_scalar(lookup[n].get('candidate_url')),
                                        'clock_utc_claim':clean_scalar(lookup[n].get('clock_utc_claim'))} for _,n,h in pdfs],
                'limitations':['No upload or network request. No scoring or qualification. Review ZIP before sharing.',
                               'A receipt hash match is not proof of filing origin or historical capture.']}
        with zipfile.ZipFile(output,'x',compression=zipfile.ZIP_DEFLATED,allowZip64=True) as z:
            z.writestr('targeted-evidence.json',json.dumps(report,indent=2,ensure_ascii=False)+'\n')
            for p,n,h in pdfs:
                # Recheck after reading to avoid exporting a file changed during collection.
                data=p.read_bytes()
                if hashlib.sha256(data).hexdigest()!=h: raise ValueError('PDF changed during collection: '+n)
                z.writestr('pdfs/'+n,data)
        print('Created:',output)
        print('Four-bank close rows:',len(db['close_observations']),'| identity claims:',len(db['identity_claims']))
        for bank in BANKS:
            print(' ',bank,':',sum(r['subject_key']==bank for r in db['close_observations']),'recognized close rows')
        for warning in db['warnings']: print('WARNING:',warning)
        print('Review ZIP contents before sharing. No data was uploaded.')


def main():
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('--store',type=Path,default=Path(r'G:\iips-research'))
    p.add_argument('--receipts',type=Path,default=Path(r'G:\iips-research\phase1-nse-receipts-NEW'))
    p.add_argument('--output',type=Path,required=True)
    args=p.parse_args()
    try: run(args.store,args.receipts,args.output)
    except (ValueError,OSError,sqlite3.Error,KeyError,json.JSONDecodeError) as exc:
        p.exit(2,'Export failed: '+str(exc)+'\nNo input files were changed. If the ZIP exists, do not share it; choose a new output after correcting the issue.\n')

if __name__=='__main__': main()
