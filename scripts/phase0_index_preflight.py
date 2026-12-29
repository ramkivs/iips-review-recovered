#!/usr/bin/env python3
"""Read-only preflight for the reviewed indexer's inputs and deletion footprint.

Copies the backup DB into TEMP and reads it read-only. Hashes backup capture
blobs and reviewed source files. Does not run the indexer or modify store,
backup, observations or claims. This is not a rebuild or a restore test.
"""
import argparse
import hashlib
import json
from pathlib import Path
import re
import shutil
import sqlite3
import sys
import tempfile

DB_HASH = '4e8e2ecbf3d7fc5efd5f50f22fdbd4179bfe6bcfad86a5bad7c5d62aeab57be4'
SCRIPTS = {
    'scripts/build_index.py': '079c0ff9fd1db224f9b7c40921f5e7d4455c3bdc58d24695d00f1bb9cfd1c2cf',
    'scripts/parse_bhavcopy.py': '4bf60dd76fe32852ad364bab367a68df136222d4fa7b403fd881683ec7303fbe',
    'scripts/parse_filings.py': 'ce6e263b763ce75ba335d30734c74c157b64ba8872de82474653366c74545465',
}
PARSERS = ('parse_bhavcopy', 'parse_filings')
SUBJECTS = ('AU_SFB', 'HDFC_Bank', 'ICICI_Bank', 'APOLLOHOSP', 'JSWENERGY', 'SBI', 'IHCL')
MAX_FILE = 512 * 1024 * 1024


def inside(path, root):
    try:
        path.resolve().relative_to(root.resolve())
        return True
    except ValueError:
        return False


def checked(root, relative):
    if not isinstance(relative, str) or not relative:
        raise ValueError('missing relative path')
    rel = Path(relative)
    if rel.is_absolute() or rel.drive or '..' in rel.parts:
        raise ValueError('unsafe relative path: ' + relative)
    path = root / rel
    if path.is_symlink() or not inside(path, root) or not path.is_file():
        raise ValueError('missing or unsafe file: ' + relative)
    if path.stat().st_size > MAX_FILE:
        raise ValueError('file exceeds size limit: ' + relative)
    return path


def digest(path):
    h = hashlib.sha256()
    with path.open('rb') as f:
        for block in iter(lambda: f.read(1024 * 1024), b''):
            h.update(block)
    return h.hexdigest()


def snapshot(path):
    s = path.stat()
    return s.st_size, s.st_mtime_ns


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--store', type=Path, default=Path(r'G:\iips-research'))
    parser.add_argument('--backup', type=Path, default=Path(r'G:\iips-research-backup-20261228-115442'))
    parser.add_argument('--output', type=Path, required=True, help='new report outside store and backup')
    args = parser.parse_args()
    store, backup, output = args.store.resolve(), args.backup.resolve(), args.output.resolve()
    if any(inside(p, root) for p in (output, Path(tempfile.gettempdir())) for root in (store, backup)):
        parser.error('output and TEMP must be outside store and backup')
    if not output.parent.is_dir() or output.exists():
        parser.error('output parent must exist and output must be a new filename')
    report = {'status': 'NOT_COMPLETED',
              'scope': 'Read-only inspection of backup DB, capture blobs and pinned Phase 2 index sources.',
              'limitations': ['No indexer, parser, evaluator, full rebuild or full restore was run.',
                  'Deletion footprint is a static count of current rows, not a prediction of regenerated rows.',
                  'Blob hash equality is byte integrity, not proof of source authenticity or metric eligibility.',
                  'Other parsers, calendar indexing, identity qualification, action coverage and claim rehydration are not tested.',
                  'Indexer matching parameters and parser behavior require separate review; no live execution is authorized.',
                  'Report includes filenames and local paths; review before sharing.']}
    exit_code = 2
    try:
        db = checked(backup, 'db/research.db')
        if any(Path(str(db) + ext).exists() for ext in ('-wal', '-shm')):
            raise ValueError('backup DB WAL/SHM exists; stop before copying')
        scripts = {}
        for rel, expected in SCRIPTS.items():
            path = checked(backup, rel)
            if digest(path) != expected:
                raise ValueError('reviewed index source hash mismatch: ' + rel)
            scripts[rel] = path
        before = snapshot(db)
        with tempfile.TemporaryDirectory(prefix='iips-index-preflight-') as tmp:
            root = Path(tmp).resolve()
            if any(inside(root, x) for x in (store, backup)):
                raise ValueError('TEMP is inside a protected root')
            copied = root / 'research.db'
            shutil.copyfile(db, copied)
            if snapshot(db) != before or digest(copied) != DB_HASH:
                raise ValueError('backup DB changed or does not match reviewed snapshot')
            con = sqlite3.connect(copied.as_uri() + '?mode=ro', uri=True)
            try:
                con.row_factory = sqlite3.Row
                check = [row[0] for row in con.execute('PRAGMA quick_check').fetchmany(10)]
                if check != ['ok']:
                    raise ValueError('backup copy quick_check failed')
                capture_rows = [dict(r) for r in con.execute('SELECT sha256,size_bytes,original_name,captured_at,content_relpath FROM captures ORDER BY sha256')]
                footprint = {}
                for subject in SUBJECTS:
                    groups = [dict(r) for r in con.execute('SELECT parser_name,kind,tier,COUNT(*) AS observations FROM observations WHERE subject_key=? AND parser_name IN (?,?) GROUP BY parser_name,kind,tier ORDER BY parser_name,kind,tier', (subject, *PARSERS))]
                    obs_count = con.execute('SELECT COUNT(*) FROM observations WHERE subject_key=? AND parser_name IN (?,?)', (subject, *PARSERS)).fetchone()[0]
                    identity_count = con.execute('SELECT COUNT(*) FROM identity_claims WHERE observation_id IN (SELECT id FROM observations WHERE subject_key=? AND parser_name IN (?,?))', (subject, *PARSERS)).fetchone()[0]
                    footprint[subject] = {'observations_in_delete_scope': obs_count,
                                          'identity_claims_in_delete_scope': identity_count,
                                          'observation_groups': groups}
                orphan_identity = con.execute('SELECT COUNT(*) FROM identity_claims i LEFT JOIN observations o ON o.id=i.observation_id WHERE o.id IS NULL').fetchone()[0]
                missing_capture_refs = con.execute('SELECT COUNT(*) FROM observations o LEFT JOIN captures c ON c.sha256=o.capture_sha256 WHERE c.sha256 IS NULL').fetchone()[0]
            finally:
                con.close()
            if not capture_rows:
                raise ValueError('no captures in backup DB')
            blobs = []
            for record in capture_rows:
                entry = {'sha256_claim': record['sha256'], 'name': record['original_name'],
                         'relative_path': record['content_relpath'], 'recorded_size': record['size_bytes']}
                try:
                    expected = record['sha256']
                    if not isinstance(expected, str) or not re.fullmatch(r'[0-9a-fA-F]{64}', expected):
                        raise ValueError('invalid capture hash')
                    blob = checked(backup, record['content_relpath'])
                    blob_before = snapshot(blob)
                    actual = digest(blob)
                    if snapshot(blob) != blob_before:
                        raise ValueError('blob changed while hashing')
                    entry['actual_size'] = blob_before[0]
                    entry['size_matches'] = blob_before[0] == record['size_bytes']
                    entry['hash_matches'] = actual.lower() == expected.lower()
                    entry['status'] = 'MATCH' if entry['size_matches'] and entry['hash_matches'] else 'MISMATCH'
                except (OSError, ValueError) as exc:
                    entry['status'] = 'UNAVAILABLE_OR_UNSAFE'
                    entry['error'] = str(exc)
                blobs.append(entry)
            source_unchanged = (snapshot(db) == before and digest(db) == DB_HASH and
                                not any(Path(str(db) + ext).exists() for ext in ('-wal', '-shm')) and
                                all(digest(path) == SCRIPTS[rel] for rel, path in scripts.items()))
            mismatch = sum(x['status'] != 'MATCH' for x in blobs)
            report.update({'status': 'PASS_CHECKED_FIELDS_ONLY' if mismatch == 0 and source_unchanged and orphan_identity == 0 and missing_capture_refs == 0 else 'FAIL_CHECKED_FIELDS',
                           'db_copy_quick_check': check, 'db_copy_sha256': DB_HASH,
                           'capture_count': len(blobs), 'capture_mismatch_or_unavailable_count': mismatch,
                           'captures': blobs, 'indexer_owned_parser_names': list(PARSERS),
                           'per_subject_delete_footprint': footprint,
                           'orphan_identity_claims': orphan_identity,
                           'observations_with_missing_capture_record': missing_capture_refs,
                           'db_and_reviewed_scripts_unchanged': source_unchanged})
            exit_code = 0 if report['status'] == 'PASS_CHECKED_FIELDS_ONLY' else 3
    except (OSError, ValueError, sqlite3.Error) as exc:
        report['error'] = str(exc)
    with output.open('x', encoding='utf-8', newline='\n') as f:
        json.dump(report, f, ensure_ascii=False, indent=2)
        f.write('\n')
    print('Report:', output)
    print('Index preflight:', report['status'])
    print('No indexer or rebuild was run. Review sensitive details before sharing.')
    return exit_code


if __name__ == '__main__':
    raise SystemExit(main())
