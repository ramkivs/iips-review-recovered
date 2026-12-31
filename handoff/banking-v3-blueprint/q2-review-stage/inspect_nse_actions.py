#!/usr/bin/env python3
"""Read-only observations of an NSE corporate-actions CSV; never asserts coverage or admission."""
import argparse
import csv
import datetime as dt
import hashlib
import io
import json
from pathlib import Path

BANKS = ('HDFCBANK', 'ICICIBANK', 'SBIN', 'AUBANK')
REQUIRED = {'SYMBOL', 'SERIES', 'PURPOSE', 'EX-DATE'}


def inspect(path, start, end):
    start, end = dt.date.fromisoformat(start), dt.date.fromisoformat(end)
    if start > end:
        raise ValueError('start must not be after end')
    raw = Path(path).read_bytes()
    if len(raw) > 25 * 1024 * 1024:
        raise ValueError('CSV exceeds 25 MiB')
    reader = csv.DictReader(io.StringIO(raw.decode('utf-8-sig'), newline=''))
    if not reader.fieldnames or len(set(reader.fieldnames)) != len(reader.fieldnames) or not REQUIRED.issubset(reader.fieldnames):
        raise ValueError('Unrecognized or duplicate NSE CSV columns')
    rows, invalid, outside = [], 0, 0
    counts = {bank: 0 for bank in BANKS}
    examples = {bank: [] for bank in BANKS}
    observed = {bank: {'allRows': 0, 'invalidExDateRows': 0, 'outsideWindowRows': 0, 'insideWindowNonEquityRows': 0} for bank in BANKS}
    for row in reader:
        if None in row or any(value is None for value in row.values()):
            raise ValueError('Malformed CSV row')
        symbol = row['SYMBOL'].strip().upper()
        if symbol in observed:
            observed[symbol]['allRows'] += 1
        try:
            day = dt.datetime.strptime(row['EX-DATE'].strip(), '%d-%b-%Y').date()
        except ValueError:
            invalid += 1
            if symbol in observed:
                observed[symbol]['invalidExDateRows'] += 1
            continue
        rows.append(day)
        if not start <= day <= end:
            outside += 1
            if symbol in observed:
                observed[symbol]['outsideWindowRows'] += 1
            continue
        if symbol in observed and row['SERIES'].strip().upper() != 'EQ':
            observed[symbol]['insideWindowNonEquityRows'] += 1
        if symbol in counts and row['SERIES'].strip().upper() == 'EQ':
            counts[symbol] += 1
            examples[symbol].append({'exDate': day.isoformat(), 'purpose': row['PURPOSE'].strip()})
    return {'state': 'CSV_OBSERVATIONS_NOT_COVERAGE_OR_ADMISSION',
            'fileSha256': hashlib.sha256(raw).hexdigest(), 'requestedWindow': [start.isoformat(), end.isoformat()],
            'rowsWithValidExDate': len(rows), 'rowsWithInvalidExDate': invalid, 'rowsOutsideRequestedWindow': outside,
            'observedMinimumExDate': min(rows).isoformat() if rows else None,
            'observedMaximumExDate': max(rows).isoformat() if rows else None,
            'matchingEquityRowCounts': counts, 'matchingEquityRows': examples, 'targetSymbolDiagnostics': observed,
            'writes': False,
            'caveat': 'CSV bytes do not establish query filters, capture time, source authenticity, full action coverage, or absence of an action. Empty results are not coverage.'}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('csv_file')
    parser.add_argument('--from-date', required=True)
    parser.add_argument('--through-date', required=True)
    args = parser.parse_args()
    print(json.dumps(inspect(args.csv_file, args.from_date, args.through_date), indent=2))


if __name__ == '__main__':
    main()
