"""HUL Review 11: local BSE price pin and NSE equity ex-date screening.
Python 3.10+; no packages. Reads the original CSV from Downloads by default.
Use --actions PATH for a downloaded NSE equities corporate-actions CSV/JSON
(all symbols, all purposes, 01-Mar-2025 to 30-Jun-2025). No repository writes.
"""
import argparse
import csv
import hashlib
import io
import json
import re
from datetime import date, datetime, timezone
from decimal import Decimal, InvalidOperation
from pathlib import Path
from urllib.request import urlopen
from urllib.parse import urlparse

START, END = date(2025,3,31), date(2025,5,30)
SYMBOL, ISIN = 'HINDUNILVR','INE030A01027'
URL = ('https://www.nseindia.com/api/corporates-corporateActions?index=equities'
       '&from_date=01-03-2025&to_date=30-06-2025')
PRICE_FILE='BhavCopy_BSE_CM_0_0_0_20250530_F_0000.CSV'
PIN='137805182c93cab13501b12fe27156daa733744c794c2179eb1cefa4684b9f99'
MAX_BYTES=25000000


def sha(data):
    return hashlib.sha256(data).hexdigest()


def read(stream):
    data=stream.read(MAX_BYTES+1)
    if not data or len(data)>MAX_BYTES:
        raise ValueError('Empty or oversized source file')
    return data


def price_check(data):
    if sha(data)!=PIN or len(data)!=768024:
        raise ValueError('Original BSE CSV differs from Review 9; use the unedited file.')
    reader=csv.DictReader(io.StringIO(data.decode('utf-8-sig'),newline=''))
    matches=[(reader.line_num,row) for row in reader if row['ISIN']==ISIN and row['FinInstrmId']=='500696']
    if len(matches)!=1:
        raise ValueError('Expected a unique BSE HUL row')
    line,row=matches[0]
    if (line!=249 or row['TradDt']!=END.isoformat() or row['BizDt']!=row['TradDt'] or
            (row['Sgmt'],row['Src'],row['FinInstrmTp'])!=('CM','BSE','STK') or Decimal(row['ClsPric'])!=Decimal('2349.35')):
        raise ValueError('BSE row differs from Review 9')
    return dict(csvSha256=PIN,line=line,asOf=row['TradDt'],closeINR=2349.35,review9PinReproduced=True)


def ex_date(s):
    for fmt in ('%Y-%m-%d','%d-%b-%Y','%d-%m-%Y','%d/%m/%Y','%d-%B-%Y'):
        try:
            return datetime.strptime(s,fmt).date()
        except ValueError:
            pass
    return None


def screen(data):
    text=data.decode('utf-8-sig').strip()
    if text.startswith(('[','{')):
        records=json.loads(text)
        if isinstance(records,dict):
            records=records.get('data')
    else:
        records=list(csv.DictReader(io.StringIO(text,newline='')))
    if not isinstance(records,list) or not records:
        raise ValueError('No NSE records. Use the full exchange CSV, not a filtered empty result.')
    dates=[]
    hits=[]
    unknown=0
    outside=0
    for row in records:
        if not isinstance(row,dict) or None in row:
            raise ValueError('Malformed NSE record')
        r={re.sub('[^a-z0-9]','',k.lower()):str(v or '').strip() for k,v in row.items()}
        sym=r.get('symbol','').upper()
        isin=r.get('isin',r.get('isincode','')).upper()
        if not sym or 'exdate' not in r or not ('subject' in r or 'purpose' in r):
            raise ValueError('Expected NSE SYMBOL, EX-DATE and PURPOSE columns')
        day=ex_date(r['exdate'])
        if day is None:
            unknown+=1
        else:
            dates.append(day)
        if sym!=SYMBOL and isin!=ISIN:
            continue
        if sym!=SYMBOL or isin not in ('','-',ISIN):
            raise ValueError('HUL symbol/ISIN conflict: review the listing manually')
        if day and not START<day<=END:
            outside+=1
            continue
        purpose=(r.get('subject') or r.get('purpose','')).lower()
        # Never assume that an unknown or compound purpose is a cash-only event.
        tags=[label for label,rx in [('SPLIT_OR_CONSOLIDATION',r'split|sub.?divi|consolidat|face value'),
              ('BONUS',r'bonus'),('RIGHTS',r'rights'),('BUYBACK',r'buy.?back'),
              ('REORGANISATION',r'merger|amalgamat|arrangement|reduction|spin.?off'),
              ('ISSUANCE',r'allot|issue|conversion'),('DIVIDEND',r'dividend')] if re.search(rx,purpose)]
        hits.append(dict(exDate=day.isoformat() if day else None,indicators=tags or ['UNCLASSIFIED'],
                         purposeSha256=sha(purpose.encode())))
    if not dates:
        raise ValueError('No readable ex-dates')
    bracket=min(dates)<=START and max(dates)>END
    status=('MANUAL_ACTION_REVIEW' if hits else 'INCONCLUSIVE' if unknown or not bracket
            else 'NO_HUL_EX_DATE_MATCH_IN_SUPPLIED_ROWS')
    return dict(status=status,rows=len(records),firstExDate=min(dates).isoformat(),lastExDate=max(dates).isoformat(),
                undatedRows=unknown,rangeBracketed=bracket,hulOutsideWindow=outside,hulRowsForReview=hits,
                sourceSha256=sha(data),sourceBytes=len(data))


def main():
    downloads=Path.home()/'Downloads'
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--csv',type=Path,default=downloads/PRICE_FILE,help='original BSE BhavCopy')
    parser.add_argument('--actions',type=Path,help='local official NSE equity actions CSV or JSON')
    args=parser.parse_args()
    target=downloads/'HINDUSTAN_UNILEVER_FY2024-25_actions.review11.json'
    if target.exists():
        parser.error('Review 11 already exists; rename it before rerunning.')
    try:
        with args.csv.open('rb') as f:
            price=price_check(read(f))
        print('BSE Review 9 digest, identity and close match.')
        if args.actions:
            with args.actions.open('rb') as f:
                data=read(f)
        else:
            with urlopen(URL,timeout=30) as f:
                url=urlparse(f.geturl())
                if url.scheme!='https' or url.hostname!='www.nseindia.com':
                    raise ValueError('Unexpected NSE redirect')
                data=read(f)
        actions=screen(data)
        now=datetime.now(timezone.utc)
        downloads.mkdir(exist_ok=True)
        if not args.actions:
            archive=downloads/('NSE_actions_'+now.strftime('%Y%m%dT%H%M%S%fZ')+'.json')
            with archive.open('xb') as f:
                f.write(data)
        result=dict(issuer='HINDUSTAN_UNILEVER',isin=ISIN,periodEndExclusive=START.isoformat(),
                    throughInclusive=END.isoformat(),checkedAtUtc=now.isoformat(),price=price,actions=actions,
                    acquisition='LOCAL_FILE' if args.actions else URL,peRatio=None,
                    limitation='Ex-date screen only. Effective-date coverage, filing cutoff and platform R-6 still require confirmation.')
        with target.open('x',encoding='utf-8') as f:
            json.dump(result,f,indent=2,allow_nan=False)
        print(actions['status'],'| Share only Downloads/'+target.name)
    except (OSError,ValueError,InvalidOperation,csv.Error) as exc:
        parser.exit(1,f'Stopped: {exc}\nFor NSE access errors, download the Equity corporate-actions CSV for all symbols, all purposes, 01-Mar-2025 to 30-Jun-2025 and rerun with --actions PATH.\n')


if __name__=='__main__':
    main()
