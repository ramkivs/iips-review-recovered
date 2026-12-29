#!/usr/bin/env python3
"""Reconcile four local BSE rows with independently observed exchange text.

The text extract is a manual transcription of selected parsed web response rows,
NOT a raw exchange-file download. No candidate is admitted by this comparator.
"""
import argparse
import csv
import hashlib
import json
from decimal import Decimal, InvalidOperation
from pathlib import Path

LOCAL = Path('handoff/consumer-e06-2026-12-13/reviews/_sources/BhavCopy_BSE_CM_0_0_0_20260330_F_0000.CSV')
EXCERPT = Path('handoff/banking-v3-blueprint/PHASE-1-BSE-20260330-EXCHANGE-TEXT.csv')
NSE = Path('handoff/banking-v3-blueprint/PHASE-1-THIRD-PARTY-MARKET-LEADS.json')
LOCAL_SHA256 = '5197f95457d4171433eb10af00b3c4c2dd424354aaa5971f309e5fea8e97b6a0'
URL = 'https://www.bseindia.com/download/BhavCopy/Equity/BhavCopy_BSE_CM_0_0_0_20260330_F_0000.CSV'
TARGETS = {
    'AU_SFB': ('INE949L01017', 'AUBANK', '540611'),
    'HDFC_Bank': ('INE040A01034', 'HDFCBANK', '500180'),
    'ICICI_Bank': ('INE090A01021', 'ICICIBANK', '532174'),
    'SBI': ('INE062A01020', 'SBIN', '500112'),
}


def sha(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()


def read_rows(path):
    with path.open(encoding='utf-8-sig', newline='') as f:
        reader = csv.DictReader(f)
        if not reader.fieldnames or len(reader.fieldnames) != len(set(reader.fieldnames)):
            raise ValueError('invalid or duplicate CSV header')
        rows = list(reader)
    if any(None in row or any(value is None for value in row.values()) for row in rows):
        raise ValueError('malformed CSV row')
    return reader.fieldnames, rows


def unique_identity(rows, identity):
    isin, symbol, code = identity
    hits = [row for row in rows if row.get('ISIN') == isin]
    if len(hits) != 1:
        raise ValueError('ISIN must have exactly one row')
    row = hits[0]
    if (row.get('TckrSymb'), row.get('FinInstrmId')) != (symbol, code):
        raise ValueError('security code or ticker mismatch')
    return row


def validate(row):
    for key, expected in {'TradDt':'2026-03-30', 'BizDt':'2026-03-30', 'Sgmt':'CM',
                          'Src':'BSE', 'FinInstrmTp':'STK', 'SctySrs':'A', 'SsnId':'F1'}.items():
        if row.get(key) != expected:
            raise ValueError(f'unexpected {key}')
    try:
        close, low, high = (Decimal(row[k]) for k in ('ClsPric', 'LwPric', 'HghPric'))
        volume, trades = (int(row[k]) for k in ('TtlTradgVol', 'TtlNbOfTxsExctd'))
    except (ValueError, KeyError, InvalidOperation) as exc:
        raise ValueError('invalid price or activity') from exc
    if not all(x.is_finite() for x in (close, low, high)) or not (0 < low <= close <= high) or volume <= 0 or trades <= 0:
        raise ValueError('invalid range or activity')


def build(root):
    root = root.resolve()
    local, excerpt, nse = root / LOCAL, root / EXCERPT, root / NSE
    local_hash = sha(local)
    if local_hash != LOCAL_SHA256:
        raise ValueError('local source hash differs from pinned claim')
    lh, lr = read_rows(local)
    eh, er = read_rows(excerpt)
    if lh != eh or len(er) != len(TARGETS):
        raise ValueError('excerpt header or row count mismatch')
    mirror = json.loads(nse.read_text(encoding='utf-8'))['rows']
    result = []
    for bank, identity in TARGETS.items():
        local_row = unique_identity(lr, identity)
        exchange_row = unique_identity(er, identity)
        validate(local_row)
        validate(exchange_row)
        if local_row != exchange_row:
            raise ValueError(f'{bank} differs from recorded BSE text')
        matched = [r['third_party_row'] for r in mirror if r['issuer_hint'] == bank and r['quarter_end_reference'] == '2026-03-31']
        if len(matched) != 1:
            raise ValueError('missing or duplicate NSE mirror reference')
        nse_row = matched[0]
        if nse_row.get('ISIN') != identity[0] or nse_row.get('TradDt') != '2026-03-30' or nse_row.get('Src') != 'NSE':
            raise ValueError('NSE reference identity or date mismatch')
        result.append({
            'issuer': bank, 'quarter_reference': 'Q4FY26', 'quarter_end_claim': '2026-03-31',
            'local_file_path': str(LOCAL), 'local_file_sha256': local_hash,
            'local_locator': f'ISIN={identity[0]};FinInstrmId={identity[2]};TradDt=2026-03-30',
            'exchange_url': URL, 'exchange_observation_date': '2026-12-13',
            'exchange_observation': 'Selected parsed response text; manual row transcription, not a raw file or byte-hash match.',
            'bse_source_row': local_row, 'bse_cls_price_inr': local_row['ClsPric'],
            'bse_settlement_price_inr': local_row['SttlmPric'], 'nse_mirror_cls_price_inr': nse_row['ClsPric'],
            'bse_settlement_equals_nse_mirror_close': local_row['SttlmPric'] == nse_row['ClsPric'],
            'exchange_row_text_matches_local': True,
            'checks_passed': ['local_sha256_matches_existing_pin', 'unique_isin_ticker_code', 'date_segment_and_session',
                              'positive_volume_and_trades', 'positive_close_between_low_high', 'all_columns_match_recorded_exchange_text'],
            'open_requirements': ['STUDY_AS_OF_NOT_PINNED', 'BSE_VERSUS_NSE_MARKET_SELECTION_NOT_PINNED',
                                  'CORPORATE_ACTION_AND_SECURITY_CONTINUITY_NOT_PROVEN', 'SOURCE_FILE_BYTE_IDENTITY_TO_BSE_NOT_PROVEN',
                                  'HISTORICAL_CAPTURE_TIME_NOT_PROVEN'],
            'candidate_eligible': False,
        })
    return {'schema':'banking-bse-close-review/1', 'source_url':URL,
            'local_sha256':local_hash, 'excerpt_sha256':sha(excerpt), 'nse_review_sha256':sha(nse),
            'provenance':'Local CSV was already on branch. Four lines were independently compared to parsed BSE response observed 2026-12-13; excerpt hash is not BSE full-file hash.',
            'caveat':'Reference data only. March 30 is not automatically the requested as-of, and its close precedes the quarter end and later earnings publication. Do not substitute settlement for close or select a venue silently.',
            'rows':result}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--repo', type=Path, required=True)
    parser.add_argument('--output', type=Path, required=True)
    args = parser.parse_args()
    data = build(args.repo)
    if args.output.exists():
        raise FileExistsError(args.output)
    args.output.write_text(json.dumps(data, indent=2, ensure_ascii=False) + '\n', encoding='utf-8')
    print(f"{len(data['rows'])} reference rows reconciled; none admitted")


if __name__ == '__main__':
    main()
