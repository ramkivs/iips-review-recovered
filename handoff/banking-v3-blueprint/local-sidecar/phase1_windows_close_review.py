"""Review operator-exported four-bank close claims; no source or candidate admission."""
import csv
import hashlib
import json
import re
from datetime import date
from decimal import Decimal, InvalidOperation
from pathlib import Path

CLAIMS=Path('handoff/banking-v3-blueprint/PHASE-1-WINDOWS-CLOSE-CLAIMS.json')
REVIEW_DATE=date(2026,12,13)
SECURITIES={'AU_SFB':('INE949L01017','540611','AUBANK'), 'HDFC_Bank':('INE040A01034','500180','HDFCBANK'),
            'ICICI_Bank':('INE090A01021','532174','ICICIBANK'), 'SBI':('INE062A01020','500112','SBIN')}
LOCAL={'2026-03-30':Path('handoff/consumer-e06-2026-12-13/reviews/_sources/BhavCopy_BSE_CM_0_0_0_20260330_F_0000.CSV'),
       '2026-12-24':Path('handoff/consumer-e06-2026-12-13/reviews/BhavCopy_BSE_CM_0_0_0_20261224_F_0000.CSV')}
FIELDS=('TradDt','ISIN','FinInstrmId','TckrSymb','ClsPric','TtlTradgVol','Src','Sgmt')


def file_hash(path):
    h=hashlib.sha256()
    with path.open('rb') as f:
        for block in iter(lambda:f.read(1048576),b''):h.update(block)
    return h.hexdigest()


def build(root):
    root=root.resolve(); data=json.loads((root/CLAIMS).read_text(encoding='utf-8'))
    sources={}
    for src in data['referenced_capture_metadata']:
        h=src['sha256']
        if not re.fullmatch('[0-9a-f]{64}',h) or h in sources: raise ValueError('invalid capture claim')
        sources[h]=src
    local={}
    for day,path in LOCAL.items():
        full=root/path; digest=file_hash(full)
        with full.open(encoding='utf-8-sig',newline='') as f:
            reader=csv.DictReader(f)
            rows={}
            for row in reader:
                if row.get('ISIN') in {s[0] for s in SECURITIES.values()}:
                    key=row['ISIN']
                    if key in rows:raise ValueError('duplicate local ISIN')
                    rows[key]=row
        local[day]=(str(path),digest,rows)
    summaries={}
    for item in data['identity_claim_summaries']:
        bank=item['subject_key']; kind=item['claim_kind']
        if bank not in SECURITIES or kind not in ('exchange','instrument_id','isin','issuer_name','ticker') or (bank,kind) in summaries or item['count']!=13:
            raise ValueError('invalid identity claim summary')
        summaries[(bank,kind)]=item
    if len(summaries)!=20: raise ValueError('identity summaries incomplete')
    for bank,(isin,code,ticker) in SECURITIES.items():
        if any(summaries[(bank,k)]['claim_value']!=v for k,v in (('isin',isin),('instrument_id',code),('ticker',ticker),('exchange','BSE'))):
            raise ValueError('identity summaries inconsistent')
    result={}; seen=set()
    for raw in data['close_observations']:
        issuer=raw['subject_key']; payload=raw['payload_allowlisted']; day=raw['event_date']; key=(issuer,day)
        if issuer not in SECURITIES or key in seen:raise ValueError('unknown or duplicate close claim')
        seen.add(key); event=date.fromisoformat(day); retrieved=date.fromisoformat(raw['retrieved_date'])
        if payload.get('TradDt')!=day:raise ValueError('trade date claim differs from event')
        isin,code,ticker=SECURITIES[issuer]
        if (payload.get('ISIN'),payload.get('FinInstrmId'),payload.get('TckrSymb'))!=(isin,code,ticker) or payload.get('Src')!='BSE' or payload.get('Sgmt')!='CM':
            raise ValueError('issuer or venue claim mismatch')
        try: price=Decimal(payload['ClsPric']); vol=Decimal(payload['TtlTradgVol'])
        except (InvalidOperation,KeyError):raise ValueError('invalid price or volume')
        if not price.is_finite() or not vol.is_finite() or price<=0 or vol<=0:raise ValueError('nonpositive or invalid price/volume')
        cap=raw['capture_sha256']
        if cap not in sources:raise ValueError('capture metadata missing')
        local_check=None
        if day in local:
            path,digest,rows=local[day]
            row=rows.get(isin)
            if not row:raise ValueError('local row missing')
            local_check={'path':path,'sha256':digest,'capture_digest_matches_local':digest==cap,
                         'selected_fields_match':all(row.get(f)==payload.get(f) for f in FIELDS),
                         'fields_compared':list(FIELDS),'scope':'Selected fields only; local byte hash equality does not authenticate exchange origin.'}
        result[key]={'issuer':issuer,'event_date':day,'retrieval_date_claim':raw['retrieved_date'],
                     'tier_claim':raw['tier'],'locator_claim':raw['locator'],'capture_sha256_claim':cap,
                     'capture_metadata_claim':sources[cap], 'source_row_claim':payload,
                     'same_export_identity_claim_summaries':[summaries[(issuer,k)] for k in ('exchange','instrument_id','isin','issuer_name','ticker')],
                     'event_after_review_date':event>REVIEW_DATE,'retrieval_claim_after_review_date':retrieved>REVIEW_DATE,
                     'retrieved_later_claim':retrieved>event,'local_capture_check':local_check,
                     'candidate_eligible':False,
                     'limitations':'Exported DB row and capture metadata are claims; unexported source blobs, filing identity, full uniqueness, price basis and action continuity remain unverified. Local match is not source authentication.'}
    days={day for _,day in result}
    if len(result)!=52 or len(sources)!=13 or len(days)!=13 or set(result)!={(bank,day) for bank in SECURITIES for day in days}:
        raise ValueError('close/capture inventory incomplete')
    return result
