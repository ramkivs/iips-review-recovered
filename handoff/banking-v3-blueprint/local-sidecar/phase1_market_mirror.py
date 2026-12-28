#!/usr/bin/env python3
"""Review-only extraction from a third-party compressed CSV; never admits prices."""
import argparse
import csv
import gzip
import hashlib
import json
from decimal import Decimal, InvalidOperation
from pathlib import Path

# Reference dates only; these do not set the study's as-of or valuation date.
DATES = {'2025-12-31': '2025-12-31', '2026-03-30': '2026-03-31',
         '2026-06-30': '2026-06-30', '2026-09-30': '2026-09-30'}
SYMBOLS = {'AUBANK': 'AU_SFB', 'HDFCBANK': 'HDFC_Bank',
           'ICICIBANK': 'ICICI_Bank', 'SBIN': 'SBI'}
COMMIT = 'd70cac45cdb93625a918b629ee7dad5a03dcd8a3'
EXPECTED_SHA256 = '72ad16a36689401d285418152a3869ee6252a95b989968c6f2680aa989f123c4'
FIELDS = ('TradDt', 'BizDt', 'Sgmt', 'Src', 'FinInstrmTp', 'FinInstrmId', 'ISIN',
          'TckrSymb', 'SctySrs', 'OpnPric', 'HghPric', 'LwPric', 'ClsPric', 'TtlTradgVol')


def extract(path):
    digest = hashlib.sha256(Path(path).read_bytes()).hexdigest()
    if digest != EXPECTED_SHA256:
        raise ValueError('third-party source SHA-256 mismatch')
    result = []
    seen = set()
    with gzip.open(path, 'rt', encoding='utf-8', newline='') as f:
        reader = csv.DictReader(f)
        if not set(FIELDS).issubset(reader.fieldnames or []):
            raise ValueError('required fields missing')
        for r in reader:
            if r['TradDt'] not in DATES or r['TckrSymb'] not in SYMBOLS or r['SctySrs'] != 'EQ':
                continue
            key = (r['TradDt'], r['TckrSymb'])
            if key in seen:
                raise ValueError('duplicate selected date/symbol')
            seen.add(key)
            try:
                o, h, l, c, vol = (Decimal(r[x]) for x in ('OpnPric','HghPric','LwPric','ClsPric','TtlTradgVol'))
                if not all(x.is_finite() for x in (o, h, l, c, vol)) or not (0 < l <= o <= h and l <= c <= h and vol > 0):
                    raise ValueError('invalid price range or volume')
            except InvalidOperation as exc:
                raise ValueError('invalid numeric value') from exc
            if r['BizDt'] != r['TradDt'] or r['Sgmt'] != 'CM' or r['Src'] != 'NSE' or r['FinInstrmTp'] != 'STK':
                raise ValueError('unexpected source row markers')
            result.append({'issuer_hint': SYMBOLS[r['TckrSymb']], 'quarter_end_reference': DATES[r['TradDt']],
                           'third_party_row': {k: r[k] for k in FIELDS}, 'candidate_eligible': False})
    if seen != {(d, s) for d in DATES for s in SYMBOLS}:
        raise ValueError('missing selected date/symbol')
    return {'title': 'Third-party quarter-end cash-market reference leads, NOT admissible closes',
            'source_url': 'https://github.com/sayaliwangane/-nifty-agents-cost-study/blob/' + COMMIT + '/data/cm_bhavcopy_12m.csv.gz',
            'source_git_commit': COMMIT, 'source_git_blob_sha1': 'ed5ef86e08d922cd383c1a3693d54a313d130413',
            'source_gzip_sha256': digest, 'retrieval_time': 'UNVERIFIED_CLOCK_DISCREPANCY',
            'source_notes': 'Third-party concatenation described by its publisher as NSE cash bhavcopy; no independent exchange byte comparison or unadjusted-price proof. Identifiers are unverified row claims. Dates are reference dates, not study as-of. Historical possession not established.',
            'march_date_exception': 'NSE circular NSE/CMTR/71775 lists 2026-03-31 as a capital-market trading holiday. 2026-03-30 is a reference only, not an automatic as-of substitution.',
            'exchange_calendar_url': 'https://nsearchives.nseindia.com/content/circulars/CMTR71775.pdf',
            'rows': sorted(result, key=lambda r: (r['issuer_hint'], r['quarter_end_reference']))}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('source_gzip')
    parser.add_argument('output')
    args = parser.parse_args()
    Path(args.output).write_text(json.dumps(extract(args.source_gzip), indent=2, ensure_ascii=False) + '\n', encoding='utf-8')


if __name__ == '__main__':
    main()
