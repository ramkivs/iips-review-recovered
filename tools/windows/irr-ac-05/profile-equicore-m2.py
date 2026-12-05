"""Owner-only, offline, read-only M2 profiler. NOT IRR-AC-05 live E2E evidence.

Runs the installed serving code against the physical M2; never starts a listener,
changes the EquiCore checkout, logs a bearer token, or writes the M2 package/state.
Instrumenting every row adds overhead; timings are a breakdown, not production SLA.
"""
import argparse
import hashlib
import json
import os
import platform
import sys
import time
from pathlib import Path
from datetime import datetime, timezone
from uuid import uuid4

EXPECTED = '1e2919778cd71ab84d22894dbbf78368129e4455d81d4537336a0992092853e8'
PIN = 'e7c7e4c8271f3a1c8ef42d76b926fe048a8997a342c92d89819eecd79e73b9dc'


def sha(path):
    h = hashlib.sha256()
    with open(path, 'rb') as f:
        for chunk in iter(lambda: f.read(1024 * 1024), b''):
            h.update(chunk)
    return h.hexdigest()


def utc():
    return datetime.now(timezone.utc).isoformat()


def main():
    p = argparse.ArgumentParser()
    p.add_argument('--equicore-root', required=True)
    p.add_argument('--package', required=True)
    p.add_argument('--state', required=True)
    args = p.parse_args()
    if os.name != 'nt' or not os.environ.get('LOCALAPPDATA'):
        sys.exit('This profiler requires the owner Windows host and LOCALAPPDATA.')
    root = Path(args.equicore_root).resolve()
    source = root / 'src' / 'serving' / 'iips_serve.py'
    if sha(source) != EXPECTED:
        sys.exit('Serving source hash differs from the captured version; stop.')
    sys.path.insert(0, str(root / 'src'))
    import serving.iips_serve as serve
    paths = ['iips_serve.py', 'baseline.py', 'index.py', 'isin_index.py', 'query.py', 'symbols.py']
    source_hashes = {name: sha(root / 'src' / 'serving' / name) for name in paths}
    dest = Path(os.environ['LOCALAPPDATA']) / 'IIPS' / 'IRR-AC-05' / 'LOCAL-ONLY-DO-NOT-PUBLISH' / ('profile-' + datetime.now(timezone.utc).strftime('%Y%m%dT%H%M%S%fZ') + '-' + uuid4().hex[:8])
    dest.mkdir(parents=True, exist_ok=False)
    report = {'startedUtc': utc(), 'status': 'BLOCKED', 'scope': 'offline physical M2 profiling, not live E2E', 'python': sys.version, 'platform': platform.platform(), 'sourceSha256': source_hashes}
    try:
        t = time.perf_counter()
        # The token here is only an in-memory constructor argument; no HTTP listener is opened.
        state = serve.load_state(args.package, args.state, 'offline-profiler-not-a-credential')
        report['stateLoadSeconds'] = time.perf_counter() - t
        if state.baseline.manifest_digest != PIN:
            raise RuntimeError('M2 identity mismatch')
        report['manifestSha256'] = state.baseline.manifest_digest
        report['servingIndexSha256'] = state.index_digest
        report['isinIndexSha256'] = state.isin_digest
        report['query'] = {'exchange': 'NSE_EQ', 'frequency': '1D', 'adjustmentMode': 'RAW_UNADJUSTED', 'isin': 'INE002A01018', 'series': 'EQ', 'from': '2024-07-05', 'to': '2024-07-05', 'limit': 100, 'offset': 0}
        counts = {'files': 0, 'rows': 0, 'fileBytes': 0, 'readSeconds': 0.0, 'jsonDecodeSeconds': 0.0}
        original_iter, original_completeness = serve._iter_rows, serve._completeness
        completeness = {'seconds': 0.0}

        def instrumented_iter(baseline):
            for relative in baseline.row_files():
                path = baseline.path(relative)
                counts['files'] += 1
                counts['fileBytes'] += os.path.getsize(path)
                with open(path, 'r', encoding='utf-8') as handle:
                    line_number = 0
                    while True:
                        start = time.perf_counter()
                        line = handle.readline()
                        counts['readSeconds'] += time.perf_counter() - start
                        if not line:
                            break
                        line_number += 1
                        if not line.strip():
                            continue
                        start = time.perf_counter()
                        obj = json.loads(line)
                        counts['jsonDecodeSeconds'] += time.perf_counter() - start
                        counts['rows'] += 1
                        yield relative, line_number, obj

        def instrumented_completeness(*a, **kw):
            t = time.perf_counter()
            try:
                return original_completeness(*a, **kw)
            finally:
                completeness['seconds'] += time.perf_counter() - t

        serve._iter_rows = instrumented_iter
        serve._completeness = instrumented_completeness
        try:
            t = time.perf_counter()
            page, meta = serve.collect_bars(state.baseline, state.index_document, isin='INE002A01018', symbol=None, series='EQ', date_from='2024-07-05', date_to='2024-07-05', limit=100, offset=0)
            collect_seconds = time.perf_counter() - t
        finally:
            serve._iter_rows, serve._completeness = original_iter, original_completeness
        payload = {'contract': serve.CONTRACT, 'query': {'exchange': serve.SCOPE['exchange'], 'frequency': serve.SCOPE['frequency'], 'adjustmentMode': serve.SCOPE['adjustmentMode'], 'isin': 'INE002A01018', 'symbol': None, 'series': 'EQ', 'from': '2024-07-05', 'to': '2024-07-05', 'limit': 100, 'offset': 0}, 'scope': serve.SCOPE, 'total': meta['total'], 'returnedBarCount': len(page), 'complete': len(page) >= meta['total'], 'completeness': meta['completeness'], 'rows': page}
        t = time.perf_counter()
        body, digest = serve.make_response(payload)
        report['serializationAndDigestSeconds'] = time.perf_counter() - t
        files = state.index_document.get('files', {})
        candidates = 0; uncertain = 0
        for rel in state.baseline.row_files():
            v = files.get(rel, {})
            lo, hi = v.get('business_date_min'), v.get('business_date_max')
            if not isinstance(lo, str) or not isinstance(hi, str) or lo > hi:
                uncertain += 1
            elif lo <= '2024-07-05' <= hi:
                candidates += 1
        report.update({'collectBarsSecondsInstrumented': collect_seconds, 'completenessSeconds': completeness['seconds'], 'rowScan': counts, 'indexFilesDateOverlap': candidates, 'indexFilesUncertain': uncertain, 'returnedBarCount': len(page), 'total': meta['total'], 'serializedResponseBytes': len(body), 'responseDigest': digest, 'bodySha256': hashlib.sha256(body).hexdigest(), 'knownClosePresent': any((r.get('source_values') or {}).get('price_close') == '3177.25' for r in page), 'status': 'MEASURED_REVIEW_REQUIRED', 'instrumentationNote': 'Per-row timers add overhead; readSeconds and jsonDecodeSeconds are nested within collectBarsSecondsInstrumented. No HTTP/IRR request was performed.'})
    except Exception:
        report['failure'] = 'Profiling failed; inspect locally without sharing credentials or sensitive paths.'
    report['finishedUtc'] = utc()
    data = (json.dumps(report, sort_keys=True, indent=2, ensure_ascii=False) + '\n').encode('utf-8')
    (dest / 'profile.json').write_bytes(data)
    (dest / 'SHA256SUMS.txt').write_text(hashlib.sha256(data).hexdigest() + '  profile.json\n', encoding='utf-8')
    print('Private profiling directory:', dest)
    print('Status:', report['status'])
    return 0 if report['status'] == 'MEASURED_REVIEW_REQUIRED' else 1


if __name__ == '__main__':
    sys.exit(main())
