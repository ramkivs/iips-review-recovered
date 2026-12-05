"""Synthetic date-pruning experiment only. Not an M2 or Windows E2E test.

Usage: python benchmark-date-pruning.py --equicore-root <checkout>
Creates and deletes 200k synthetic rows in the system temp directory.
"""
import argparse
import datetime
import hashlib
import json
import os
import sys
import tempfile
import time
from pathlib import Path

p = argparse.ArgumentParser()
p.add_argument('--equicore-root', required=True)
a = p.parse_args()
root = Path(a.equicore_root).resolve()
src = root / 'src' / 'serving' / 'iips_serve.py'
if hashlib.sha256(src.read_bytes()).hexdigest() != '1e2919778cd71ab84d22894dbbf78368129e4455d81d4537336a0992092853e8':
    sys.exit('Unexpected EquiCore serving source hash; stop.')
sys.path.insert(0, str(root / 'src'))
from serving import iips_serve as s

class Baseline:
    def __init__(self, root, files): self.root, self.files = root, files
    def row_files(self): return self.files
    def path(self, relative): return os.path.join(self.root, relative)

base = datetime.date(2024, 1, 1)
with tempfile.TemporaryDirectory(prefix='irr-synthetic-') as d:
    files, bounds = [], {}
    for n in range(100):
        date = str(base + datetime.timedelta(days=n))
        filename = 'rows%03d.jsonl' % n
        files.append(filename)
        bounds[filename] = date
        with open(os.path.join(d, filename), 'w', encoding='utf-8', newline='\n') as f:
            for i in range(2000):
                match = i in (1, 2)
                row = {'business_date': date, 'format_family': 'legacy13', 'isin_normalized': 'INE002A01018' if match else 'INZ000000000', 'isin_validity': 'INVALID_CHECKDIGIT' if i == 2 else 'VALID', 'source_values': {'series': 'EQ', 'listing_symbol': 'RELIANCE' if match else 'OTHER', 'price_close': '3177.25', 'security_isin': 'INE002A01018'}, 'flags': [], 'provenance': {'run_id': 'synthetic-not-m2'}}
                f.write(json.dumps(row, separators=(',', ':')) + '\n')
    baseline = Baseline(d, tuple(files))
    target = str(base + datetime.timedelta(days=80))
    original_completeness, original_iter = s._completeness, s._iter_rows
    # Deliberately synthetic: this experiment measures row scanning, not calendar semantics.
    s._completeness = lambda *args, **kwargs: {'status': 'synthetic'}
    def collect():
        return s.collect_bars(baseline, {}, isin='INE002A01018', symbol=None, series='EQ', date_from=target, date_to=target, limit=100, offset=0)
    t = time.perf_counter(); full = collect(); full_seconds = time.perf_counter() - t
    def narrowed(b):
        for name in b.row_files():
            if bounds[name] != target:
                continue
            with open(b.path(name), encoding='utf-8') as f:
                for line_no, line in enumerate(f, 1):
                    if line.strip(): yield name, line_no, json.loads(line)
    try:
        s._iter_rows = narrowed
        t = time.perf_counter(); narrowed_result = collect(); narrow_seconds = time.perf_counter() - t
    finally:
        s._iter_rows, s._completeness = original_iter, original_completeness
    rows, metadata = full
    assert full == narrowed_result and len(rows) == 2
    assert any(row['isin_validity'] == 'INVALID_CHECKDIGIT' for row in rows)
    t = time.perf_counter(); body, _ = s.make_response({'rows': rows, 'meta': metadata}); serialize_seconds = time.perf_counter() - t
    print(json.dumps({'scope': 'synthetic only; not real M2 or production correction', 'rowsScannedFull': 200000, 'files': 100, 'bytes': sum(os.path.getsize(baseline.path(f)) for f in files), 'fullSeconds': full_seconds, 'narrowedSeconds': narrow_seconds, 'sameRowsAndMetadata': True, 'invalidRowRetained': True, 'responseBytes': len(body), 'serializationSeconds': serialize_seconds}, indent=2))
