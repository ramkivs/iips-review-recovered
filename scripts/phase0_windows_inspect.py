#!/usr/bin/env python3
"""Read-only Phase 0 inventory for a local Windows research store.

Writes a JSON report and temporary SQLite inspection copies outside the input
roots. Never writes to either root. Does not print raw identity claims or full
financial records. SQLite copies are NOT atomic snapshots of a running store.
"""
import argparse
import hashlib
import json
import os
from pathlib import Path
import shutil
import sqlite3
import sys
import tempfile
from datetime import datetime, timezone

SUBJECTS = ('AU_SFB', 'IHCL', 'HDFC_Bank', 'SBI', 'ICICI_Bank', 'APOLLOHOSP', 'JSWENERGY')
SUBJECT_COLS = ('subject', 'subject_id', 'issuer', 'issuer_id', 'issuer_key', 'symbol', 'ticker', 'company')
METRIC_COLS = ('metric', 'metric_id', 'metric_name', 'field', 'field_name', 'claim_type', 'claim_key')
VALUE_COLS = ('value', 'value_decimal', 'value_text', 'reported_value', 'claim_value')
DETAIL_COLS = ('period', 'period_end', 'quarter', 'as_of', 'as_of_date', 'publication_date',
               'capture_date', 'observation_date', 'status', 'basis', 'source_path', 'source_ref',
               'locator', 'page', 'denominator_status')
SQLITE_HEADER = b'SQLite format 3\x00'


def inside(path, root):
    try:
        path.resolve().relative_to(root.resolve())
        return True
    except ValueError:
        return False


def quoted(name):
    return '"' + name.replace('"', '""') + '"'


def first_col(columns, names):
    by_lower = {c.lower(): c for c in columns}
    return next((by_lower[n] for n in names if n in by_lower), None)


def fingerprint(path):
    try:
        stat = path.stat()
        return {'bytes': stat.st_size, 'mtime_ns': stat.st_mtime_ns}
    except FileNotFoundError:
        return None


def copy_and_inspect(db, temp, max_bytes):
    result = {'path': str(db), 'copy_sha256': {}, 'warning': 'Copied files may not form an atomic snapshot of a running store. Stop the writer and rerun if files change.',
              'sidecars_present': [], 'files_changed_during_copy': False}
    files = [db, Path(str(db) + '-wal'), Path(str(db) + '-shm')]
    before = [fingerprint(x) for x in files]
    if not before[0] or sum(x['bytes'] for x in before if x) > max_bytes:
        result['status'] = 'SKIPPED_SIZE_OR_MISSING'
        return result
    dest = temp / 'inspection.sqlite'
    try:
        for index, source in enumerate(files):
            if before[index] is not None:
                target = dest if index == 0 else Path(str(dest) + ('-wal' if index == 1 else '-shm'))
                shutil.copyfile(source, target)
                digest = hashlib.sha256()
                with target.open('rb') as copied:
                    for chunk in iter(lambda: copied.read(1024 * 1024), b''):
                        digest.update(chunk)
                result['copy_sha256'][source.name] = digest.hexdigest()
                if index:
                    result['sidecars_present'].append(source.name)
        after = [fingerprint(x) for x in files]
        result['files_changed_during_copy'] = before != after
        # SQLite opens only the temporary copy. mode=ro is defense in depth.
        conn = sqlite3.connect(dest.as_uri() + '?mode=ro', uri=True, timeout=2)
        try:
            conn.execute('PRAGMA query_only=ON')
            result['quick_check'] = [str(r[0]) for r in conn.execute('PRAGMA quick_check').fetchmany(10)]
            tables = conn.execute("SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%' ORDER BY name").fetchall()
            result['tables'] = []
            for (name,) in tables:
                entry = {'name': name}
                try:
                    cols = [r[1] for r in conn.execute('PRAGMA table_info(' + quoted(name) + ')')]
                    entry['columns'] = cols
                    entry['row_count'] = conn.execute('SELECT COUNT(*) FROM ' + quoted(name)).fetchone()[0]
                    subject = first_col(cols, SUBJECT_COLS)
                    if subject:
                        placeholders = ','.join('?' for _ in SUBJECTS)
                        query = ('SELECT ' + quoted(subject) + ', COUNT(*) FROM ' + quoted(name) +
                                 ' WHERE ' + quoted(subject) + ' IN (' + placeholders + ') GROUP BY ' + quoted(subject))
                        entry['recognized_subject_counts'] = {str(k): v for k, v in conn.execute(query, SUBJECTS)}
                        entry['subject_column'] = subject
                    metric, value = first_col(cols, METRIC_COLS), first_col(cols, VALUE_COLS)
                    if subject and metric and value:
                        selected = []
                        for c in (subject, metric, value, *[first_col(cols, (n,)) for n in DETAIL_COLS]):
                            if c and c not in selected:
                                selected.append(c)
                        query = ('SELECT ' + ','.join(quoted(c) for c in selected) + ' FROM ' + quoted(name) +
                                 ' WHERE ' + quoted(subject) + ' IN (' + ','.join('?' for _ in SUBJECTS) + ')' +
                                 ' AND lower(CAST(' + quoted(metric) + " AS TEXT)) LIKE '%bvps%' LIMIT 101")
                        matches = conn.execute(query, SUBJECTS).fetchall()
                        entry['bvps_claims_truncated'] = len(matches) > 100
                        entry['bvps_claims'] = [dict(zip(selected, row)) for row in matches[:100]]
                except sqlite3.Error as exc:
                    entry['error'] = str(exc)
                result['tables'].append(entry)
            result['status'] = 'INSPECTED_TEMPORARY_COPY'
        finally:
            conn.close()
    except (OSError, sqlite3.Error) as exc:
        result['status'] = 'COPY_OR_SQLITE_ERROR'
        result['error'] = str(exc)
    return result


def inspect_root(root, limit, max_bytes):
    out = {'root': str(root), 'exists': root.is_dir(), 'files': [], 'sqlite': [], 'errors': [], 'truncated': False}
    if not root.is_dir():
        return out
    def error(exc):
        out['errors'].append(str(exc))
    for directory, dirs, names in os.walk(root, topdown=True, followlinks=False, onerror=error):
        dirs[:] = [d for d in dirs if not (Path(directory) / d).is_symlink() and inside(Path(directory) / d, root)]
        for name in names:
            if len(out['files']) >= limit:
                out['truncated'] = True
                return out
            path = Path(directory) / name
            try:
                if path.is_symlink() or not path.is_file() or not inside(path, root):
                    continue
                stat = path.stat()
                entry = {'relative_path': str(path.relative_to(root)), 'bytes': stat.st_size,
                         'modified_utc': datetime.fromtimestamp(stat.st_mtime, timezone.utc).isoformat()}
                out['files'].append(entry)
                with path.open('rb') as stream:
                    is_sqlite = stream.read(16) == SQLITE_HEADER
                if is_sqlite:
                    with tempfile.TemporaryDirectory(prefix='iips-phase0-') as tmp:
                        out['sqlite'].append(copy_and_inspect(path, Path(tmp), max_bytes))
            except (OSError, ValueError) as exc:
                out['errors'].append(str(path) + ': ' + str(exc))
    return out


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--store', type=Path, default=Path(r'G:\iips-research'))
    parser.add_argument('--backup', type=Path, default=Path(r'G:\iips-research-backup-20261228-115442'))
    parser.add_argument('--output', type=Path, required=True, help='JSON report path OUTSIDE both roots')
    parser.add_argument('--max-files', type=int, default=20000)
    parser.add_argument('--max-sqlite-mb', type=int, default=512, help='max total DB + WAL + SHM copy size')
    args = parser.parse_args()
    store, backup, output = args.store.resolve(), args.backup.resolve(), args.output.resolve()
    if args.max_files < 1 or args.max_sqlite_mb < 1:
        parser.error('limits must be positive')
    if inside(output, store) or inside(output, backup):
        parser.error('output must be outside the store and backup')
    if not output.parent.is_dir():
        parser.error('output parent directory must already exist')
    if output.exists():
        parser.error('output already exists; choose a new filename')
    # Temporary files must not be placed beneath either inspected root.
    temp_root = Path(tempfile.gettempdir()).resolve()
    if inside(temp_root, store) or inside(temp_root, backup):
        parser.error('TEMP must be outside the store and backup')
    report = {'generated_utc': datetime.now(timezone.utc).isoformat(),
              'scope': 'Read-only source inspection; database queries run only on temporary copies.',
              'limitations': ['SQLite copying is not an atomic snapshot of a running writer.',
                              'quick_check of a temporary copy is not a full restore test.',
                              'Counts and BVPS recognition are schema-dependent; absent results are not proof of absence.',
                              'Dates, source paths, values and byte checks are claims, not source authentication.',
                              'Non-SQLite content is inventoried by filename and metadata only.'],
              'store': inspect_root(store, args.max_files, args.max_sqlite_mb * 1024 * 1024),
              'backup': inspect_root(backup, args.max_files, args.max_sqlite_mb * 1024 * 1024)}
    with output.open('x', encoding='utf-8', newline='\n') as stream:
        json.dump(report, stream, indent=2, ensure_ascii=False, default=str)
        stream.write('\n')
    print('Report:', output)
    print('Store found:', report['store']['exists'], '| Backup found:', report['backup']['exists'])
    print('SQLite candidates inspected:', len(report['store']['sqlite']), '| backup:', len(report['backup']['sqlite']))
    print('Review the report for sensitive paths or claim details before sharing.')
    return 0 if report['store']['exists'] and report['backup']['exists'] else 2


if __name__ == '__main__':
    sys.exit(main())
