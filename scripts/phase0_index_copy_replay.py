#!/usr/bin/env python3
"""Run the reviewed Phase 2 indexer only on a temporary backup DB and blobs.

No full rebuild, live store write, sidecar helper, evaluator or scoring is run.
The reviewed subprocess is not an OS security sandbox. Input hashes are pinned
and all its paths are directed to a fresh temporary directory.
"""
import argparse
from collections import Counter
import hashlib
import json
from pathlib import Path
import re
import shutil
import sqlite3
import subprocess
import sys
import tempfile

DB_HASH = '4e8e2ecbf3d7fc5efd5f50f22fdbd4179bfe6bcfad86a5bad7c5d62aeab57be4'
SCRIPTS = {
    'scripts/build_index.py': '079c0ff9fd1db224f9b7c40921f5e7d4455c3bdc58d24695d00f1bb9cfd1c2cf',
    'scripts/parse_bhavcopy.py': '4bf60dd76fe32852ad364bab367a68df136222d4fa7b403fd881683ec7303fbe',
    'scripts/parse_filings.py': 'ce6e263b763ce75ba335d30734c74c157b64ba8872de82474653366c74545465',
    'scripts/00-rebuild-all.ps1': '138dad4aad2d58e0d51bf95936eacd4166a6a79c4722586ad9609ca7866f6ce6',
}
# Values are copied from the hash-pinned rebuild wrapper and indexer defaults.
# They are matching inputs, not independently verified identity evidence.
SUBJECTS = {
    'AU_SFB': ('INE949L01017', 'AUBANK', '540611'),
    'IHCL': ('INE053A01029', 'INDHOTEL', '500850'),
    'HDFC_Bank': ('INE040A01034', 'HDFCBANK', '500180'),
    'SBI': ('INE062A01020', 'SBIN', '500112'),
    'ICICI_Bank': ('INE090A01021', 'ICICIBANK', '532174'),
    'APOLLOHOSP': ('INE437A01024', 'APOLLOHOSP', '508869'),
    'JSWENERGY': ('INE121E01018', 'JSWENERGY', '533148'),
}
MAX_FILE = 512 * 1024 * 1024


def inside(path, root):
    try:
        path.resolve().relative_to(root.resolve())
        return True
    except ValueError:
        return False


def safe_file(root, relative):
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


def enc(value):
    return json.dumps(value, ensure_ascii=False, sort_keys=True, separators=(',', ':'), default=str)


def multiset_fingerprint(values):
    h = hashlib.sha256()
    for value, count in sorted(values.items()):
        h.update(enc([value, count]).encode('utf-8')); h.update(b'\n')
    return h.hexdigest()


def snapshot(db):
    con = sqlite3.connect(db.as_uri() + '?mode=ro', uri=True)
    try:
        check = [r[0] for r in con.execute('PRAGMA quick_check').fetchmany(10)]
        if check != ['ok']:
            raise ValueError('temporary DB quick_check failed')
        # Omit generated observation/claim IDs, but bind each identity claim to
        # the full semantic observation it references. Multiplicity matters.
        obs_cols = 'capture_sha256,parser_name,parser_version,kind,subject_key,event_date,retrieved_date,tier,locator,payload_json'
        observations = Counter(enc(list(row)) for row in con.execute('SELECT ' + obs_cols + ' FROM observations'))
        qualified = ','.join('o.' + x for x in obs_cols.split(','))
        identities = Counter(enc(list(row)) for row in con.execute(
            'SELECT i.claim_kind,i.claim_value,i.source_capture_sha256,' + qualified +
            ' FROM identity_claims i LEFT JOIN observations o ON o.id=i.observation_id'))
        captures = Counter(enc(list(row)) for row in con.execute('SELECT * FROM captures'))
        evaluations = Counter(enc(list(row)) for row in con.execute('SELECT * FROM evaluations'))
        return {'observations': observations, 'identity_claims': identities,
                'captures': captures, 'evaluations': evaluations}
    finally:
        con.close()


def compare(before, after):
    result = {}
    for name in before:
        missing, added = before[name] - after[name], after[name] - before[name]
        result[name] = {'before_count': sum(before[name].values()), 'after_count': sum(after[name].values()),
                        'missing_count': sum(missing.values()), 'added_count': sum(added.values()),
                        'before_fingerprint': multiset_fingerprint(before[name]),
                        'after_fingerprint': multiset_fingerprint(after[name])}
    return result


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--store', type=Path, default=Path(r'G:\iips-research'))
    parser.add_argument('--backup', type=Path, default=Path(r'G:\iips-research-backup-20261228-115442'))
    parser.add_argument('--output', type=Path, required=True, help='new JSON report outside store and backup')
    args = parser.parse_args()
    store, backup, output = args.store.resolve(), args.backup.resolve(), args.output.resolve()
    if any(inside(p, root) for p in (output, Path(tempfile.gettempdir())) for root in (store, backup)):
        parser.error('output and TEMP must be outside both store and backup')
    if not output.parent.is_dir() or output.exists():
        parser.error('output parent must exist and output must be a new filename')
    report = {'status': 'NOT_COMPLETED', 'steps': [],
              'scope': 'Phase 2 indexer only, run twice per subject in a fresh temporary copy.',
              'limitations': ['Not a full rebuild, restore, evaluator, calendar parser or sidecar test.',
                  'Exact pinned source is run with temporary paths, but this is not an OS-level security sandbox.',
                  'Matching ISIN/ticker/instrument values come from the reviewed wrapper; they are not identity authentication.',
                  'Comparison excludes generated IDs and DB schema, but includes observation content, identity associations and multiplicity.',
                  'Matching results do not establish source authenticity, close eligibility, corporate-action coverage or denominator proof.',
                  'SBI remains UNRESOLVED_GAP by operator context; IHCL remains outside BVPS scope.',
                  'Report may contain local paths and subprocess diagnostics; review before sharing.']}
    exit_code = 2
    try:
        db = safe_file(backup, 'db/research.db')
        if any(Path(str(db) + ext).exists() for ext in ('-wal', '-shm')):
            raise ValueError('backup DB WAL/SHM exists; stop before copying')
        sources = {}
        for rel, expected in SCRIPTS.items():
            src = safe_file(backup, rel)
            if digest(src) != expected:
                raise ValueError('reviewed source hash mismatch: ' + rel)
            sources[rel] = src
        if digest(db) != DB_HASH:
            raise ValueError('backup DB hash differs from reviewed snapshot')
        with tempfile.TemporaryDirectory(prefix='iips-index-copy-') as tmp:
            root = Path(tmp).resolve()
            if any(inside(root, x) for x in (store, backup)):
                raise ValueError('TEMP is inside a protected root')
            (root / 'db').mkdir(); (root / 'scripts').mkdir()
            target_db = root / 'db' / 'research.db'
            shutil.copyfile(db, target_db)
            if digest(target_db) != DB_HASH:
                raise ValueError('database copy hash mismatch')
            for rel, src in sources.items():
                target = root.joinpath(*rel.split('/'))
                shutil.copyfile(src, target)
                if digest(target) != SCRIPTS[rel]:
                    raise ValueError('script copy hash mismatch: ' + rel)
            con = sqlite3.connect(target_db.as_uri() + '?mode=ro', uri=True)
            try:
                captures = con.execute('SELECT sha256,size_bytes,content_relpath FROM captures ORDER BY sha256').fetchall()
            finally:
                con.close()
            if not captures:
                raise ValueError('no captures in copied DB')
            copied_blobs = []
            seen = set()
            for expected, size, relative in captures:
                if not isinstance(expected, str) or not re.fullmatch(r'[0-9a-fA-F]{64}', expected):
                    raise ValueError('invalid capture hash')
                src = safe_file(backup, relative)
                rel = Path(relative)
                dest = root / rel
                if not inside(dest, root) or dest in seen or rel.parts[0].lower() in ('db', 'scripts', 'logs'):
                    raise ValueError('duplicate or reserved capture path: ' + relative)
                seen.add(dest)
                if src.stat().st_size != size or digest(src).lower() != expected.lower():
                    raise ValueError('capture source differs from DB: ' + relative)
                dest.parent.mkdir(parents=True, exist_ok=True)
                shutil.copyfile(src, dest)
                if digest(dest).lower() != expected.lower():
                    raise ValueError('capture copy hash mismatch: ' + relative)
                copied_blobs.append((src, dest, expected.lower()))
            report['copied_capture_count'] = len(copied_blobs)
            before = snapshot(target_db)
            report['baseline_counts'] = {k: sum(v.values()) for k, v in before.items()}
            failed = False
            for pass_number in (1, 2):
                for subject, (isin, ticker, instrument) in SUBJECTS.items():
                    command = [sys.executable, '-I', str(root / 'scripts' / 'build_index.py'), '--root', str(root),
                               '--subject', subject, '--isin', isin, '--ticker', ticker, '--instrument-id', instrument]
                    run = subprocess.run(command, cwd=str(root), capture_output=True, text=True, timeout=180)
                    step = {'pass': pass_number, 'subject': subject, 'exit_code': run.returncode}
                    if run.returncode != 0:
                        step['status'] = 'INDEXER_ERROR'; step['stderr_excerpt'] = run.stderr[-2000:]
                        report['steps'].append(step); failed = True; break
                    current = snapshot(target_db)
                    differences = compare(before, current)
                    step['comparison'] = differences
                    step['status'] = ('PASS_SEMANTIC_MULTISET' if all(x['missing_count'] == 0 and x['added_count'] == 0 for x in differences.values()) else 'FAIL_CHANGED_RECORDS')
                    report['steps'].append(step)
                    if step['status'] != 'PASS_SEMANTIC_MULTISET':
                        failed = True; break
                if failed:
                    break
            # Recheck sources and temporary input blobs after subprocesses run.
            source_unchanged = (digest(db) == DB_HASH and not any(Path(str(db) + ext).exists() for ext in ('-wal', '-shm')) and
                                all(digest(path) == SCRIPTS[rel] for rel, path in sources.items()) and
                                all(digest(path).lower() == expected for path, _, expected in copied_blobs))
            copied_inputs_unchanged = (all(digest(dest).lower() == expected for _, dest, expected in copied_blobs) and
                                       all(digest(root.joinpath(*rel.split('/'))) == expected for rel, expected in SCRIPTS.items()))
            report['source_inputs_unchanged'] = source_unchanged
            report['copied_blob_and_script_bytes_unchanged'] = copied_inputs_unchanged
            report['status'] = 'FAIL_CHECKED_FIELDS' if failed or not source_unchanged or not copied_inputs_unchanged else 'PASS_INDEX_COPY_CHECKED_FIELDS'
            exit_code = 3 if report['status'] == 'FAIL_CHECKED_FIELDS' else 0
    except (OSError, ValueError, sqlite3.Error, subprocess.SubprocessError) as exc:
        report['error'] = str(exc)
    with output.open('x', encoding='utf-8', newline='\n') as f:
        json.dump(report, f, ensure_ascii=False, indent=2); f.write('\n')
    print('Report:', output)
    print('Index copy replay:', report['status'], '| completed steps:', len(report['steps']))
    print('No full rebuild or live-store index was run. Review before sharing.')
    return exit_code


if __name__ == '__main__':
    raise SystemExit(main())
