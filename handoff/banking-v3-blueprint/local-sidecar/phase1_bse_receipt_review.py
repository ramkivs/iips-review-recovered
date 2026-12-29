#!/usr/bin/env python3
"""Join supplied BSE receipt claims to the existing snapshot, without admission."""
import argparse, collections, csv, hashlib, json
from datetime import datetime, timezone
from decimal import Decimal, InvalidOperation
from pathlib import Path

IDS={'AU_SFB':('INE949L01017','AUBANK','540611'),'HDFC_Bank':('INE040A01034','HDFCBANK','500180'),'ICICI_Bank':('INE090A01021','ICICIBANK','532174'),'SBI':('INE062A01020','SBIN','500112')}
SOURCES={'Q3FY26':('2025-12-31','BhavCopy_BSE_CM_0_0_0_20251231_F_0000.CSV',818361,'3fabdbfba33b47b40efe99d993f8bf4a8579e17aa26a21c0baeb1481f9a70ed6',4788),'Q4FY26_session':('2026-03-30','BhavCopy_BSE_CM_0_0_0_20260330_F_0000.CSV',871851,'5197f95457d4171433eb10af00b3c4c2dd424354aaa5971f309e5fea8e97b6a0',5102),'Q1FY27':('2026-06-30','BhavCopy_BSE_CM_0_0_0_20260630_F_0000.CSV',840821,'9c9675ce6bfe86e0e3dba457a8e70a82aa5809139831a60a7f49125773f452d8',4914),'Q2FY27':('2026-09-30','BhavCopy_BSE_CM_0_0_0_20260930_F_0000.CSV',868796,'e2b7cea2672aed05df3ce55f3c531a153cb2b5215e2b493b2735cd9be116acce',5077)}
def digest(b):return hashlib.sha256(b).hexdigest()
def read(p):
    with p.open(encoding='utf-8-sig',newline='') as f:
        r=csv.DictReader(f)
        if not r.fieldnames or len(set(r.fieldnames))!=len(r.fieldnames):raise ValueError('Invalid CSV headers')
        result=list(r)
        if any(None in x or any(v is None for v in x.values()) for x in result):raise ValueError('Malformed CSV row')
        return result

def money(value):
    try:d=Decimal(value)
    except InvalidOperation as exc:raise ValueError('Invalid price') from exc
    if not d.is_finite() or d<=0:raise ValueError('Invalid price')
    return d

def check(calendar,closes,claims,march):
    if (len(calendar),len(closes),len(claims))!=(4,16,16):raise ValueError('Unexpected row counts')
    cby={r['quarter_tag']:r for r in calendar};
    if set(cby)!=set(SOURCES) or len(cby)!=4:raise ValueError('Calendar receipt duplicates or missing')
    for k,(date,name,size,h,count) in SOURCES.items():
        r=cby[k]
        if (r['filename'],r['bytes'],r['sha256'].lower(),r['rows'],r['trade_dates'],r['banks_found'])!=(name,str(size),h,str(count),date,'4'):raise ValueError('Calendar receipt inconsistency')
    cindex={(r['issuer'],r['quarter']):r for r in claims}
    if len(cindex)!=16:raise ValueError('Duplicate sidecar claim')
    seen=set();out=[]
    for x in closes:
        tag=x['quarter_tag'];bank=x['bank'];key=(tag,bank)
        if tag not in SOURCES or bank not in IDS or key in seen:raise ValueError('Duplicate or unknown close')
        seen.add(key);date,name,_,_,_=SOURCES[tag];isin,symbol,code=IDS[bank];quarter='Q4FY26' if tag=='Q4FY26_session' else tag;c=cindex[(bank,quarter)]
        if (x['filename'],x['TradDt'],x['ISIN'],x['TckrSymb'])!=(name,date,isin,symbol) or (c['trade_date'],c['bse_code'],c['symbol'])!=(date,code,symbol) or money(x['ClsPric'])!=money(c['value']):raise ValueError('Close receipt/sidecar identity or price mismatch')
        money(x['LastPric'])
        result={'issuer':bank,'quarter':quarter,'trade_date':date,'isin':isin,'symbol':symbol,'receipt_close':x['ClsPric'],'receipt_last':x['LastPric'],'receipt_previous_close':x['PrevClsPric'],'receipt_source_file':name,'sidecar_close_join':'MATCHED_NUMERICALLY','raw_source_independently_checked':False,'decision':'WITHHELD'}
        if tag=='Q4FY26_session':
            matches=[z for z in march if (z['ISIN'],z['TckrSymb'],z['FinInstrmId'],z['TradDt'])==(isin,symbol,code,date)]
            if len(matches)!=1 or money(matches[0]['ClsPric'])!=money(x['ClsPric']) or money(matches[0]['LastPric'])!=money(x['LastPric']):raise ValueError('March local row mismatch')
            result['raw_source_independently_checked']=True
        out.append(result)
    if len(seen)!=16:raise ValueError('Missing bank/quarter pair')
    return out

def main():
    p=argparse.ArgumentParser(description=__doc__)
    for n in ('calendar','closes','claims','march','output'):p.add_argument('--'+n,type=Path,required=True)
    a=p.parse_args();calendar=read(a.calendar);closes=read(a.closes);claims=read(a.claims);march=read(a.march)
    marchbytes=a.march.read_bytes(); ms=SOURCES['Q4FY26_session']
    if len(marchbytes)!=ms[2] or digest(marchbytes)!=ms[3] or len(march)!=ms[4]:raise ValueError('March local file differs from receipt')
    outrows=check(calendar,closes,claims,march);out=a.output.resolve();out.mkdir(parents=True,exist_ok=False)
    (out/'bse_bhavcopy_calendar_check.csv').write_bytes(a.calendar.read_bytes());(out/'bse_bhavcopy_bank_closes.csv').write_bytes(a.closes.read_bytes())
    def dump(name,content):(out/name).write_text(json.dumps(content,indent=2,ensure_ascii=False)+'\n',encoding='utf-8')
    dump('bse_receipt_reconciliation.json',{'rows':outrows,'calendar_receipt_rows':4,'close_receipt_rows':16,'matches_to_existing_close_claims':16,'branch_march_bytes_and_close_last_rows_checked':4,'other_raw_bhavcopy_files_available_for_this_review':False,'all_previous_close_receipt_fields_blank':all(not x['PrevClsPric'] for x in closes),'calendar_holiday_attestation':'OPERATOR_CLAIM_PLUS_SEARCH_INDEX_LEAD_NOT_DIRECT_SOURCE_CAPTURE','decision':'WITHHELD','phase1_admission_ready':False})
    (out/'README.md').write_text('''# BSE receipt review — additive, no admission\n\n## Done\n\n- Archived the two operator receipts byte-for-byte. Four dated file records join to 16 unique issuer/quarter close rows; every close matches the previous sidecar numerically, and each receipt ISIN and ticker matches the expected identity. These are receipt comparisons, not independent origin or historical-capture proof.\n- The March 30 CSV is already on the branch: its 871,851 bytes, SHA-256 and 5,102 data rows match the file receipt. All four identity, closing-price and last-price entries match that local file. Other three raw CSVs were not read in this environment.\n- All 16 `PrevClsPric` fields in the supplied close receipt are blank; they are not independently checked and must not be inferred or filled. `ClsPric` and `LastPric` are distinct fields.\n\n## Calendar status\n\nThe operator states that March 31 was a BSE/NSE Shri Mahavir Jayanti holiday and March 30 the applicable quarter-end session. A web-search rendering of [BSE's trading-holiday page](https://beta.bseindia.com/static/markets/marketinfo/listholi.aspx) lists “Shri Mahavir Jayanti 31-Mar-26 Tuesday” under the 2026 equity segment. Direct page retrieval returned HTTP 500; the search rendering is a **lead**, not a locally captured authenticated calendar record or proof no later change occurred. The previously preserved NSE circular NSE/CMTR/71775 separately lists March 31; it is not BSE proof. The operator's session selection is therefore recorded, but the formal BSE calendar gate is not silently promoted.\n\n## Still open\n\nCorporate-actions/security continuity, authenticated capture timing, BSE calendar qualification and manual mismatch/edition decisions remain open. Receipt checks do not establish price basis, historical possession, origin or eligibility. All 16 market rows remain WITHHELD and `phase1_admission_ready` stays false. Original snapshot, frozen worklist and V1 remain unchanged.\n''',encoding='utf-8')
    inputs=[]
    for label,f in [('prior_market_sidecar',a.claims),('branch_march_bhavcopy',a.march)]:
        b=f.read_bytes();inputs.append({'label':label,'path':str(f),'size_bytes':len(b),'sha256':digest(b)})
    files=[{'path':x.name,'size_bytes':x.stat().st_size,'sha256':digest(x.read_bytes())} for x in sorted(out.iterdir())]
    dump('manifest.json',{'run_clock_utc_claim':datetime.now(timezone.utc).isoformat(),'inputs':inputs,'artifacts':files,'phase1_admission_ready':False,'note':'Receipt and clock are operator/environment claims; manifest does not hash itself.'})
    print('Archived 2 receipts; matched 16 claims and 4 March local rows; admission remains false.')
if __name__=='__main__':main()
