#!/usr/bin/env python3
"""Inspect Phase 0 observation counts, BVPS metadata and rebuild references.

The source database and scripts are opened read-only. SQLite queries run only
on a temporary copy outside the store; copying an active database is not atomic.
The JSON report may contain local paths and operator-entered claims: review it
before sharing. No full identity-claim records or full JSON payloads are exported.
"""
import argparse
import hashlib
import json
import os
from pathlib import Path
import shutil
import sqlite3
import tempfile
from datetime import datetime, timezone

SUBJECTS = ('AU_SFB', 'IHCL', 'HDFC_Bank', 'SBI', 'ICICI_Bank', 'APOLLOHOSP', 'JSWENERGY')
MAX_DB_BYTES = 512 * 1024 * 1024
MAX_ROWS = 20000
MAX_JSON_BYTES = 2 * 1024 * 1024
MAX_MATCHES = 200
REBUILD_FILES = ('scripts/00-rebuild-all.ps1', 'scripts/build_index.py', 'scripts/status.py')
TOKENS = ('flag', 'gap', 'denominator', 'unresolved', 'withheld', 'retrieved', 'stale',
          'corporate', 'action', 'identity', 'bvps', 'sidecar', 'hydrate', 'claim')
FIELDS = ('subject', 'subject_key', 'issuer', 'issuer_id', 'company', 'metric', 'metric_id',
          'metric_name', 'field', 'field_name', 'claim_kind', 'claim_type', 'name', 'key',
          'value', 'value_decimal', 'value_text', 'reported_value', 'claim_value', 'unit',
          'period', 'period_end', 'quarter', 'as_of', 'as_of_date', 'publication_date',
          'capture_date', 'retrieved_date', 'observation_date', 'scope', 'basis', 'status',
          'evidence_status', 'denominator', 'denominator_status', 'denominator_proof',
          'reason', 'source', 'source_path', 'source_ref', 'locator', 'page', 'pdf_page')


def inside(path, root):
    try:
        path.resolve().relative_to(root.resolve())
        return True
    except ValueError:
        return False


def metadata(path):
    try:
        s = path.stat()
        return {'bytes': s.st_size, 'mtime_ns': s.st_mtime_ns}
    except FileNotFoundError:
        return None


def hash_file(path):
    h = hashlib.sha256()
    with path.open('rb') as f:
        for chunk in iter(lambda: f.read(1024 * 1024), b''):
            h.update(chunk)
    return h.hexdigest()


def bvps_marker(value):
    if not isinstance(value, str):
        return False
    s = value.lower().replace('_', ' ').replace('-', ' ')
    return 'bvps' in s or 'book value per share' in s


def scalar(v):
    if v is None or isinstance(v, (bool, int, float)):
        return v
    if isinstance(v, str):
        return v[:1000]
    return None


def scan_bvps(obj, source, context, results):
    """Find explicit BVPS keys/metric labels, exporting only selected scalar siblings."""
    stack = [('$', obj)]
    visited = 0
    while stack and len(results) < MAX_MATCHES and visited < 100000:
        path, item = stack.pop()
        visited += 1
        if isinstance(item, dict):
            own_match = any(bvps_marker(str(k)) for k in item)
            labelled = any(bvps_marker(v) for k, v in item.items()
                           if str(k).lower() in ('metric', 'metric_id', 'metric_name', 'field', 'field_name', 'claim_kind', 'claim_type', 'name', 'key'))
            if own_match or labelled:
                selected = {}
                for key, value in item.items():
                    if (str(key).lower() in FIELDS or bvps_marker(str(key))) and (value is None or isinstance(value, (str, bool, int, float))):
                        selected[str(key)] = scalar(value)
                results.append({'source': source, 'json_path': path, 'row_context': context,
                                'direct_scalar_claims': selected,
                                'note': 'Direct sibling fields only; no independent proof or inferred relationships.'})
            for key, value in reversed(list(item.items())):
                if isinstance(value, (dict, list)):
                    stack.append((path + '.' + str(key), value))
        elif isinstance(item, list):
            for i in range(len(item) - 1, -1, -1):
                if isinstance(item[i], (dict, list)):
                    stack.append((path + '[' + str(i) + ']', item[i]))
    return visited >= 100000 or bool(stack) and len(results) >= MAX_MATCHES


def inspect_db(store, report):
    db = store / 'db' / 'research.db'
    out = report['database'] = {'source': str(db), 'status': 'NOT_INSPECTED', 'warnings': []}
    if not db.is_file() or db.is_symlink() or not inside(db, store):
        out['status'] = 'DATABASE_MISSING_OR_UNSAFE'
        return
    source_files = [db, Path(str(db) + '-wal'), Path(str(db) + '-shm')]
    before = [metadata(p) for p in source_files]
    if sum(x['bytes'] for x in before if x) > MAX_DB_BYTES:
        out['status'] = 'SKIPPED_SIZE_LIMIT'
        return
    with tempfile.TemporaryDirectory(prefix='iips-observations-') as tmp:
        target = Path(tmp) / 'research.db'
        try:
            for i, source in enumerate(source_files):
                if before[i] is None:
                    continue
                if source.is_symlink() or not inside(source, store):
                    raise ValueError('unsafe database sidecar path: ' + str(source))
                destination = target if i == 0 else Path(str(target) + ('-wal' if i == 1 else '-shm'))
                shutil.copyfile(source, destination)
            after = [metadata(p) for p in source_files]
            out['source_changed_during_copy'] = before != after
            out['present_sidecars'] = [p.name for p, meta in zip(source_files[1:], before[1:]) if meta]
            out['main_copy_sha256'] = hash_file(target)
            out['warnings'].append('Copies of a running database and WAL/SHM may not be an atomic snapshot.')
            con = sqlite3.connect(target.as_uri() + '?mode=ro', uri=True, timeout=2)
            try:
                con.execute('PRAGMA query_only=ON')
                out['quick_check'] = [str(x[0]) for x in con.execute('PRAGMA quick_check').fetchmany(10)]
                cols = {r[1] for r in con.execute('PRAGMA table_info(observations)')}
                required = {'id', 'subject_key', 'kind', 'event_date', 'retrieved_date', 'payload_json'}
                if not required.issubset(cols):
                    out['status'] = 'OBSERVATION_SCHEMA_MISMATCH'
                    out['observed_columns'] = sorted(cols)
                    return
                marks = ','.join('?' for _ in SUBJECTS)
                query = ('SELECT subject_key, kind, COUNT(*), MIN(event_date), MAX(event_date), '
                         'MIN(retrieved_date), MAX(retrieved_date) FROM observations WHERE subject_key IN (' + marks + ') '
                         'GROUP BY subject_key, kind ORDER BY subject_key, kind')
                out['observation_counts'] = [dict(zip(('subject_key', 'kind', 'count', 'earliest_event', 'latest_event',
                                                       'earliest_retrieval', 'latest_retrieval'), r))
                                             for r in con.execute(query, SUBJECTS)]
                out['identity_claim_counts'] = []
                identity_cols = {r[1] for r in con.execute('PRAGMA table_info(identity_claims)')}
                if {'observation_id', 'claim_kind'}.issubset(identity_cols):
                    query = ('SELECT o.subject_key, i.claim_kind, COUNT(*) FROM identity_claims i '
                             'JOIN observations o ON o.id = i.observation_id WHERE o.subject_key IN (' + marks + ') '
                             'GROUP BY o.subject_key, i.claim_kind ORDER BY o.subject_key, i.claim_kind')
                    out['identity_claim_counts'] = [dict(zip(('subject_key', 'claim_kind', 'count'), r))
                                                    for r in con.execute(query, SUBJECTS)]
                else:
                    out['warnings'].append('Identity claim table schema was not recognized.')
                out['bvps_candidates'] = []
                rows = con.execute('SELECT id,subject_key,kind,event_date,retrieved_date,payload_json FROM observations '
                                   'WHERE subject_key IN (' + marks + ') LIMIT ?', (*SUBJECTS, MAX_ROWS + 1)).fetchall()
                out['observation_rows_scanned'] = min(len(rows), MAX_ROWS)
                out['observation_scan_truncated'] = len(rows) > MAX_ROWS
                out['invalid_or_oversize_payloads'] = 0
                for row in rows[:MAX_ROWS]:
                    ident, subject, kind, event, retrieved, payload = row
                    if not isinstance(payload, str) or len(payload.encode('utf-8')) > MAX_JSON_BYTES:
                        out['invalid_or_oversize_payloads'] += 1
                        continue
                    try:
                        obj = json.loads(payload)
                    except (ValueError, TypeError):
                        out['invalid_or_oversize_payloads'] += 1
                        continue
                    scan_bvps(obj, 'observations.payload_json', {'observation_id': ident, 'subject_key': subject,
                              'kind': kind, 'event_date': event, 'retrieved_date': retrieved}, out['bvps_candidates'])
                eval_cols = {r[1] for r in con.execute('PRAGMA table_info(evaluations)')}
                if {'id', 'evaluator', 'produced_at', 'result_json'}.issubset(eval_cols):
                    eval_rows = con.execute('SELECT id,evaluator,produced_at,result_json FROM evaluations LIMIT ?', (MAX_ROWS + 1,)).fetchall()
                    out['evaluation_rows_scanned'] = min(len(eval_rows), MAX_ROWS)
                    out['evaluation_scan_truncated'] = len(eval_rows) > MAX_ROWS
                    out['invalid_or_oversize_evaluations'] = 0
                    for ident, evaluator, produced, payload in eval_rows[:MAX_ROWS]:
                        if not isinstance(payload, str) or len(payload.encode('utf-8')) > MAX_JSON_BYTES:
                            out['invalid_or_oversize_evaluations'] += 1
                            continue
                        try:
                            obj = json.loads(payload)
                        except (ValueError, TypeError):
                            out['invalid_or_oversize_evaluations'] += 1
                            continue
                        scan_bvps(obj, 'evaluations.result_json', {'evaluation_id': ident, 'evaluator': evaluator,
                                  'produced_at': produced}, out['bvps_candidates'])
                else:
                    out['warnings'].append('Evaluation table schema was not recognized.')
                out['bvps_candidates_limit_reached'] = len(out['bvps_candidates']) >= MAX_MATCHES
                out['status'] = 'INSPECTED_TEMPORARY_COPY'
            finally:
                con.close()
        except (OSError, ValueError, sqlite3.Error) as exc:
            out['status'] = 'COPY_OR_SQLITE_ERROR'
            out['error'] = str(exc)


def inspect_drafts(store, report):
    p = store / 'claims-drafts' / 'bvps-q2fy27-drafts.json'
    out = report['bvps_draft_file'] = {'path': str(p), 'status': 'MISSING', 'candidates': []}
    if not p.is_file() or p.is_symlink() or not inside(p, store):
        return
    try:
        if p.stat().st_size > MAX_JSON_BYTES:
            out['status'] = 'SKIPPED_SIZE_LIMIT'; return
        data = p.read_bytes(); out['sha256'] = hashlib.sha256(data).hexdigest()
        obj = json.loads(data.decode('utf-8-sig'))
        out['scan_truncated'] = scan_bvps(obj, str(p), {}, out['candidates'])
        out['status'] = 'INSPECTED'
    except (OSError, UnicodeError, ValueError) as exc:
        out['status'] = 'READ_OR_PARSE_ERROR'; out['error'] = str(exc)


def inspect_rebuild(store, include_source):
    reports = []
    for rel in REBUILD_FILES:
        path = store / rel
        result = {'path': str(path), 'status': 'MISSING', 'matching_lines': []}
        reports.append(result)
        if not path.is_file() or path.is_symlink() or not inside(path, store):
            continue
        try:
            if path.stat().st_size > MAX_JSON_BYTES:
                result['status'] = 'SKIPPED_SIZE_LIMIT'; continue
            raw = path.read_bytes(); result['sha256'] = hashlib.sha256(raw).hexdigest()
            text = raw.decode('utf-8-sig')
            for number, line in enumerate(text.splitlines(), 1):
                hits = [token for token in TOKENS if token in line.lower()]
                if hits:
                    item = {'line': number, 'matched_terms': hits}
                    if include_source:
                        item['source_line'] = line[:1000]
                    result['matching_lines'].append(item)
            result['status'] = 'INSPECTED_NOT_EXECUTED'
        except (OSError, UnicodeError) as exc:
            result['status'] = 'READ_ERROR'; result['error'] = str(exc)
    return reports


def main():
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument('--store', type=Path, default=Path(r'G:\iips-research'))
    p.add_argument('--backup', type=Path, default=Path(r'G:\iips-research-backup-20261228-115442'), help='protected backup directory')
    p.add_argument('--output', required=True, type=Path, help='new JSON file outside store and backup')
    p.add_argument('--include-rebuild-source', action='store_true', help='include matching source lines; review for sensitive information before sharing')
    args = p.parse_args()
    store, backup, output, temp = args.store.resolve(), args.backup.resolve(), args.output.resolve(), Path(tempfile.gettempdir()).resolve()
    if any(inside(candidate, root) for candidate in (output, temp) for root in (store, backup)):
        p.error('output and TEMP must be outside the store and backup')
    if not output.parent.is_dir() or output.exists():
        p.error('output parent must exist and output must be a new filename')
    report = {'generated_utc': datetime.now(timezone.utc).isoformat(), 'store': str(store),
              'limitations': ['Exact subject keys only; unmatched spellings are not proof of absence.',
                              'Observation counts are not proof of eligible, distinct market closes.',
                              'BVPS extraction is heuristic and selected scalar fields are unverified claims.',
                              'Rebuild references do not prove flags survive rehydration; scripts are not executed.',
                              'SQLite copies are not an atomic snapshot of a running writer.'],
              'database': {}, 'bvps_draft_file': {}, 'rebuild_files': []}
    inspect_db(store, report)
    inspect_drafts(store, report)
    report['rebuild_files'] = inspect_rebuild(store, args.include_rebuild_source)
    with output.open('x', encoding='utf-8', newline='\n') as stream:
        json.dump(report, stream, indent=2, ensure_ascii=False, default=str); stream.write('\n')
    print('Report:', output)
    print('Database:', report['database'].get('status'))
    print('Review file paths, BVPS claims and any source lines before sharing.')
    return 0 if report['database'].get('status') == 'INSPECTED_TEMPORARY_COPY' else 2


if __name__ == '__main__':
    raise SystemExit(main())
