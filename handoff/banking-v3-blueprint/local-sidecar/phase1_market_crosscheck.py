#!/usr/bin/env python3
"""Compare four third-party reference rows; never qualify or admit a price."""
import argparse
import csv
import hashlib
import json
from pathlib import Path

SECOND_SHA256 = '028d1159254836df18b005a52ba45d60afd05914e922ec82eb2c518d36492bcf'
FIELDS = ('TradDt', 'BizDt', 'Sgmt', 'Src', 'FinInstrmTp', 'FinInstrmId', 'ISIN',
          'TckrSymb', 'SctySrs', 'OpnPric', 'HghPric', 'LwPric', 'ClsPric', 'TtlTradgVol')
SYMBOLS = {'AUBANK', 'HDFCBANK', 'ICICIBANK', 'SBIN'}
DATE = '2025-12-31'


def compare(first_path, second_path):
    blob = Path(second_path).read_bytes()
    digest = hashlib.sha256(blob).hexdigest()
    if digest != SECOND_SHA256:
        raise ValueError('second source SHA-256 mismatch')
    first = json.loads(Path(first_path).read_text(encoding='utf-8'))
    a = {}
    for r in first['rows']:
        row = r['third_party_row']
        if row['TradDt'] == DATE and row['TckrSymb'] in SYMBOLS and row['SctySrs'] == 'EQ':
            if row['TckrSymb'] in a:
                raise ValueError('duplicate first source')
            a[row['TckrSymb']] = row
    b = {}
    with Path(second_path).open(encoding='utf-8-sig', newline='') as f:
        reader = csv.DictReader(f)
        if not set(FIELDS).issubset(reader.fieldnames or []):
            raise ValueError('missing columns')
        for row in reader:
            if row['TradDt'] == DATE and row['TckrSymb'] in SYMBOLS and row['SctySrs'] == 'EQ':
                if row['TckrSymb'] in b:
                    raise ValueError('duplicate second source')
                b[row['TckrSymb']] = row
    if set(a) != SYMBOLS or set(b) != SYMBOLS:
        raise ValueError('missing selected symbol')
    rows = []
    for symbol in sorted(SYMBOLS):
        mismatches = [field for field in FIELDS if a[symbol][field] != b[symbol][field]]
        rows.append({'symbol': symbol, 'compared_fields': list(FIELDS), 'mismatch_fields': mismatches,
                     'source_row': {k: b[symbol][k] for k in FIELDS}, 'candidate_eligible': False})
    return {'title': 'Third-party mirror cross-check only; not official exchange bytes',
            'first_source_review': str(first_path),
            'first_source_review_sha256': hashlib.sha256(Path(first_path).read_bytes()).hexdigest(),
            'second_source_url': 'https://github.com/chartiny/nse-cm-bhavcopy/blob/c15fc4c7b0f25904da650f0ea6df9091bc9c154e/2025/nse-cm-bhavcopy-2025-12-31.csv',
            'second_source_git_blob_sha1': '7896b4dd0e3204aa78697f6b654fcb27ec047b7f',
            'second_source_sha256': digest, 'capture_time': 'UNVERIFIED_CLOCK_DISCREPANCY',
            'limitations': 'Matching copies may have shared upstream. Not an NSE-byte, as-of, historical-possession or corporate-action verification.',
            'rows': rows}


def main():
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument('first_review')
    p.add_argument('second_csv')
    p.add_argument('output')
    a = p.parse_args()
    Path(a.output).write_text(json.dumps(compare(a.first_review, a.second_csv), indent=2) + '\n', encoding='utf-8')


if __name__ == '__main__':
    main()
