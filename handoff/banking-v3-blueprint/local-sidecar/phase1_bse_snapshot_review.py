#!/usr/bin/env python3
"""Review manually transcribed BSE response rows for a common, non-backtest snapshot."""
import json
from pathlib import Path
from phase1_bse_close_review import TARGETS, read_rows, sha, unique_identity
from decimal import Decimal, InvalidOperation

EXCERPT = Path('handoff/banking-v3-blueprint/PHASE-1-BSE-20261211-EXCHANGE-TEXT.csv')
EXCERPT_SHA256 = 'b8122d458a6ea6c491c849e5d9728b6623d2b425389283f6008884996b0e0d49'
URL = 'https://www.bseindia.com/download/BhavCopy/Equity/BhavCopy_BSE_CM_0_0_0_20261211_F_0000.CSV'
AS_OF = '2026-12-11'
OBSERVED = '2026-12-13'
QUARTERS = ('Q3FY26', 'Q4FY26', 'Q1FY27', 'Q2FY27')


def validate(row):
    for key, expected in {'TradDt': AS_OF, 'BizDt': AS_OF, 'Sgmt': 'CM', 'Src': 'BSE',
                          'FinInstrmTp': 'STK', 'SctySrs': 'A', 'SsnId': 'F1'}.items():
        if row.get(key) != expected:
            raise ValueError('unexpected ' + key)
    try:
        low, close, high = (Decimal(row[k]) for k in ('LwPric', 'ClsPric', 'HghPric'))
        volume, trades = (int(row[k]) for k in ('TtlTradgVol', 'TtlNbOfTxsExctd'))
    except (KeyError, ValueError, InvalidOperation) as exc:
        raise ValueError('invalid price or trading activity') from exc
    if not all(v.is_finite() for v in (low, close, high)) or not 0 < low <= close <= high or volume <= 0 or trades <= 0:
        raise ValueError('invalid price range or trading activity')


def build(root):
    path = root.resolve() / EXCERPT
    digest = sha(path)
    if digest != EXCERPT_SHA256:
        raise ValueError('manual excerpt hash mismatch')
    _, rows = read_rows(path)
    if len(rows) != len(TARGETS):
        raise ValueError('expected exactly four manually transcribed rows')
    out = []
    for bank, identity in TARGETS.items():
        row = unique_identity(rows, identity)
        validate(row)
        out.append({
            'issuer': bank, 'snapshot_as_of_eod': AS_OF, 'exchange': 'BSE',
            'source_url': URL, 'source_observed_date': OBSERVED, 'retrieved_later': True,
            'source_kind': 'Manual transcription of four rows of BSE parsed text, not downloaded full-file bytes',
            'excerpt_path': str(EXCERPT), 'excerpt_sha256': digest,
            'source_row': row, 'cls_price_inr': row['ClsPric'],
            'reused_for_quarter_review_labels': list(QUARTERS),
            'not_a_quarter_end_or_point_in_time_price': True,
            'checks_passed': ['single_record_per_isin_in_excerpt', 'security_code_and_symbol_match_expected',
                              'bse_date_and_session_match_snapshot', 'positive_volume_and_trades', 'positive_close_within_day_range'],
            'open_requirements': ['FULL_EXCHANGE_FILE_BYTES_AND_HASH_NOT_CAPTURED',
                                  'AS_OF_POSSESSION_NOT_PROVEN', 'PUBLICATION_AND_FILING_DOCUMENT_JOIN_NOT_AUTHENTICATED',
                                  'SAME_SHARE_BVPS_AND_CORPORATE_ACTIONS_NOT_ESTABLISHED', 'RAW_UNADJUSTED_BASIS_NOT_ESTABLISHED'],
            'candidate_eligible': False,
        })
    return {'snapshot_as_of_eod': AS_OF, 'observation_date': OBSERVED,
            'policy': 'One common current-review snapshot across issuers and quarter labels; not a historical quarterly backtest.',
            'unique_price_observations': len(out), 'rows': out}


if __name__ == '__main__':
    import argparse
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument('--repo', type=Path, required=True)
    p.add_argument('--output', type=Path, required=True)
    a = p.parse_args()
    data = build(a.repo)
    if a.output.exists():
        raise FileExistsError(a.output)
    a.output.write_text(json.dumps(data, indent=2) + '\n', encoding='utf-8')
    print('Four distinct BSE snapshot references; no admissions')
