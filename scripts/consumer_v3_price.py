"""HUL FY2024-25: screen an official BSE EOD close. Python 3.10+, stdlib only.
Run from any directory. No repo writes, no credentials, no market-data vendor.
Default historical assessment: 2025-05-30, after reported publication 2025-05-29.
Optional --csv PATH uses a manually downloaded original BSE UDiFF CSV.
"""
import argparse
import csv
import hashlib
import io
import json
from datetime import datetime, timezone
from decimal import Decimal, InvalidOperation
from pathlib import Path
from urllib.request import Request, urlopen
from urllib.parse import urlparse

ISIN = 'INE030A01027'
CODE = '500696'
SHARES = 2349591262
EARNINGS_CR = 10649
REPORT_HASH = '2f8288b1afc9dcd8771e7d0b7f3a4418992ccf2ac2a38898f3a3d44ce56b82a8'
DAY = '2025-05-30'
NAME = 'BhavCopy_BSE_CM_0_0_0_20250530_F_0000.CSV'
URL = 'https://www.bseindia.com/download/BhavCopy/Equity/' + NAME
LIMIT = 32 * 1024 * 1024


def screen(data):
    reader = csv.DictReader(io.StringIO(data.decode('utf-8-sig'), newline=''))
    keys = {'TradDt','BizDt','Sgmt','Src','FinInstrmTp','FinInstrmId','ISIN',
            'ClsPric','HghPric','LwPric','TtlTradgVol'}
    if not reader.fieldnames or not keys.issubset(reader.fieldnames) or len(set(reader.fieldnames)) != len(reader.fieldnames):
        raise ValueError('Not an original BSE UDiFF CSV. Check for an HTML response.')
    rows = [(reader.line_num, r) for r in reader if r['ISIN']==ISIN and r['FinInstrmId']==CODE]
    if len(rows) != 1:
        raise ValueError(f'Expected one HUL row; found {len(rows)}')
    line, row = rows[0]
    if (row['TradDt'], row['BizDt'], row['Sgmt'], row['Src'], row['FinInstrmTp']) != (DAY,DAY,'CM','BSE','STK'):
        raise ValueError('Wrong exchange, date or instrument')
    low,close,high,volume = [Decimal(row[k]) for k in ('LwPric','ClsPric','HghPric','TtlTradgVol')]
    if not all(n.is_finite() and n > 0 for n in (low,close,high,volume)) or not low <= close <= high:
        raise ValueError('Invalid close, trading range or volume')
    pe = close * SHARES / (EARNINGS_CR * 10000000)
    return dict(issuer='HINDUSTAN_UNILEVER', fiscalYear='FY2024-25', periodEnd='2025-03-31',
                reportSha256=REPORT_HASH, reportedPublicationDate='2025-05-29', historicalAssessmentAsOf=DAY,
                status='REVIEW_ONLY_PENDING_SOURCE_FILING_AND_CORPORATE_ACTION_CHECKS',
                csvSha256=hashlib.sha256(data).hexdigest(), csvBytes=len(data), csvLine=line,
                prices=[dict(securityId='IN:ISIN:'+ISIN, value=float(close), currency='INR', asOf=DAY,
                             kind='CLOSE',source='DATASET_EOD',sourceRef=f'BSE:{NAME}:{DAY}:{CODE}:{ISIN}:ClsPric',adjustment=None)],
                closingShares=SHARES, ownerProfitINRCrores=EARNINGS_CR,
                indicativePE=float(round(pe,6)), peRatio=None)


def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--csv',type=Path,help='Official BSE CSV downloaded manually')
    args=parser.parse_args()
    folder=Path.home()/'Downloads'
    folder.mkdir(exist_ok=True)
    output=folder/'HINDUSTAN_UNILEVER_FY2024-25_price.review9.json'
    if output.exists():
        parser.error('Review 9 already exists in Downloads; rename it before rerunning.')
    original=args.csv or folder/NAME
    try:
        local=original.exists() or args.csv is not None
        if local:
            with original.open('rb') as f:
                data=f.read(LIMIT+1)
        else:
            print('Requesting',URL)
            with urlopen(Request(URL,headers={'Accept':'text/csv,*/*'}),timeout=35) as f:
                final=urlparse(f.geturl())
                if final.scheme!='https' or final.hostname not in ('www.bseindia.com','bseindia.com'):
                    raise ValueError('Unexpected redirect')
                data=f.read(LIMIT+1)
        if len(data)>LIMIT:
            raise ValueError('File exceeds 32 MiB')
        result=screen(data)
        result['checkedAtUtc']=datetime.now(timezone.utc).isoformat()
        result['acquisition']='LOCAL_CSV' if local else 'BSE_HTTPS'
        if not local:
            result['retrievalUrl']=URL
            with original.open('xb') as f:
                f.write(data)
        with output.open('x',encoding='utf-8') as f:
            json.dump(result,f,indent=2,allow_nan=False)
            f.write('\n')
        print('Close (INR):',result['prices'][0]['value'],'Indicative P/E:',result['indicativePE'])
        print('Share only Downloads/'+output.name)
    except (OSError,ValueError,TypeError,InvalidOperation,csv.Error) as error:
        parser.exit(1,f'Stopped: {error}\nManual option: download {NAME} from BSE Equity Bhavcopy for {DAY}, then use --csv PATH.\n')


if __name__=='__main__':
    main()
