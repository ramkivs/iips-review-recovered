#!/usr/bin/env python3
"""Check or copy the specifically listed Phase 1 evidence and push it in an isolated clone.

Default mode only checks the Windows source files. --push uses Git/GitHub's existing
credentials, creates an evidence-only commit on the fixed session branch, and pushes it.
Neither mode changes the source directory or an existing working checkout.
"""
import argparse
import csv
import hashlib
import json
import shutil
import subprocess
import sys
import tempfile
from datetime import datetime, timezone
from pathlib import Path

BRANCH = 'arena/d1a83251-iips-review-recovered'
REMOTE = 'https://github.com/ramkivs/iips-review-recovered.git'
DEFAULT_SOURCE = r'G:\W05_Filings\Banking\Phase1'
DEST = Path('evidence/real-issuer/W11-EV-BANKING-PHASE1-20261228')
RUN = 'run_20261228_185958'
MAX_FILE = 95 * 1024 * 1024
MAX_TOTAL = 120 * 1024 * 1024


def expected_paths():
    annual = [f'annual_reports/{b}_AnnualReport_FY2025-26_{n}.pdf'
              for b, count in [('AUBANK', 3), ('HDFCBANK', 1), ('ICICIBANK', 1), ('SBIN', 1)]
              for n in range(1, count + 1)]
    evidence = [f'evidence/{RUN}/{x}.csv' for x in
                ('coverage', 'downloaded_files', 'publication_evidence', 'query_log', 'raw_hashes')]
    raw = [f'evidence/{RUN}/raw/NSE_{bank}_{period}.json'
           for bank in ('AUBANK', 'HDFCBANK', 'ICICIBANK', 'SBIN')
           for period in ('annual_reports', 'FY26_AR', 'FY26_Q3', 'FY26_Q4', 'FY27_Q1', 'FY27_Q2')]
    pdfs = [f'exchange_copies/{bank}_{quarter}_{kind}_NSE.pdf'
            for bank in ('AU_SFB', 'HDFC_Bank', 'ICICI_Bank', 'SBI')
            for quarter in ('Q1FY27', 'Q2FY27', 'Q3FY26', 'Q4FY26')
            for kind in ('Presentation', 'Results')]
    return annual + evidence + raw + pdfs


def digest(path):
    h = hashlib.sha256()
    with path.open('rb') as f:
        for block in iter(lambda: f.read(1024 * 1024), b''):
            h.update(block)
    return h.hexdigest()


def inspect(source):
    rows, errors = [], []
    for rel in expected_paths():
        p = source / rel
        try:
            if p.is_symlink() or not p.is_file():
                raise ValueError('missing, not a regular file, or a symbolic link')
            size = p.stat().st_size
            if not size:
                raise ValueError('empty')
            if size >= MAX_FILE:
                raise ValueError(f'{size} bytes exceeds the conservative per-file limit ({MAX_FILE - 1} bytes)')
            if p.suffix.lower() == '.pdf':
                with p.open('rb') as f:
                    if b'%PDF-' not in f.read(1024):
                        raise ValueError('PDF header not found in first 1024 bytes')
            elif p.suffix.lower() == '.json':
                with p.open('r', encoding='utf-8-sig') as f:
                    json.load(f)
            elif p.suffix.lower() == '.csv':
                with p.open('r', encoding='utf-8-sig', newline='') as f:
                    if not next(csv.reader(f), None):
                        raise ValueError('CSV has no header')
            rows.append({'path': rel, 'bytes': size, 'sha256': digest(p)})
        except (OSError, ValueError, UnicodeError, json.JSONDecodeError, csv.Error) as exc:
            errors.append(f'{rel}: {exc}')
    total = sum(row['bytes'] for row in rows)
    if total > MAX_TOTAL:
        errors.append(f'total {total} bytes exceeds the conservative bundle limit of {MAX_TOTAL} bytes')
    return rows, errors


def git(repo, *args):
    result = subprocess.run(['git', '-C', str(repo), *args], check=True,
                            stdout=subprocess.PIPE, stderr=subprocess.PIPE)
    return result.stdout.decode('utf-8', errors='replace').strip()


def push_artifacts(source, rows, remote=REMOTE):
    temp = Path(tempfile.mkdtemp(prefix='iips-banking-phase1-'))
    repo = temp / 'repo'
    success = False
    try:
        print('Creating isolated clone; this may take time...', flush=True)
        subprocess.run(['git', 'clone', '--depth', '1', '--single-branch', '--branch',
                        BRANCH, remote, str(repo)], check=True)
        if git(repo, 'branch', '--show-current') != BRANCH:
            raise RuntimeError('unexpected cloned branch')
        # Refuse any existing destination instead of replacing or merging evidence.
        dest = repo / DEST
        if dest.exists():
            raise RuntimeError(f'destination already exists on branch: {DEST}; no files changed')
        if not git(repo, 'config', '--get', 'user.name') or not git(repo, 'config', '--get', 'user.email'):
            raise RuntimeError('Git commit identity is not configured')
        dest.mkdir(parents=True)
        # Preserve captured CSV/JSON bytes even if the Windows host uses core.autocrlf.
        (dest / '.gitattributes').write_text('* -text -filter -working-tree-encoding\n**/* -text -filter -working-tree-encoding\n', encoding='utf-8', newline='\n')
        for row in rows:
            src, target = source / row['path'], dest / row['path']
            target.parent.mkdir(parents=True, exist_ok=True)
            shutil.copyfile(src, target)
            if target.stat().st_size != row['bytes'] or digest(target) != row['sha256'] or digest(src) != row['sha256']:
                raise RuntimeError(f"source changed or copy mismatch: {row['path']}")
        manifest = {'purpose': 'byte inventory only; not publication, issuer authentication or eligibility',
                    'created_utc_from_host_clock': datetime.now(timezone.utc).isoformat(),
                    'source_run_name_claim': RUN, 'files': rows}
        (dest / 'local-copy-manifest.json').write_text(json.dumps(manifest, indent=2) + '\n', encoding='utf-8', newline='\n')
        git(repo, 'add', '--', DEST.as_posix())
        # Compare Git-index blobs with the exact source bytes. Never push normalized evidence.
        for row in rows:
            relative = (DEST / row['path']).as_posix()
            index = git(repo, 'ls-files', '--stage', '--', relative).split()
            if len(index) < 4 or index[1] != git(repo, 'hash-object', '--no-filters', str(source / row['path'])):
                raise RuntimeError(f'index is not byte-identical to source: {row["path"]}')
            if digest(source / row['path']) != row['sha256']:
                raise RuntimeError(f'source changed during staging: {row["path"]}')
        git(repo, 'commit', '-m', 'Add Banking Phase 1 source evidence')
        commit = git(repo, 'rev-parse', 'HEAD')
        print(f'Pushing evidence-only commit {commit} to {BRANCH}...', flush=True)
        subprocess.run(['git', '-C', str(repo), 'push', 'origin', f'HEAD:refs/heads/{BRANCH}'], check=True)
        success = True
        print(f'PUSHED: {commit}\nRepository path: {DEST.as_posix()}')
    finally:
        if success:
            shutil.rmtree(temp, ignore_errors=True)
        else:
            print(f'Push did not complete. Isolated clone retained for inspection: {temp}', file=sys.stderr)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--source', type=Path, default=Path(DEFAULT_SOURCE), help='Phase1 source root')
    parser.add_argument('--push', action='store_true', help='after checks, clone and push the evidence commit')
    args = parser.parse_args()
    print(f'Source: {args.source}\nExpected: {len(expected_paths())} files; source files will not be modified.')
    rows, errors = inspect(args.source)
    print(f'Valid files: {len(rows)}/{len(expected_paths())}; total valid bytes: {sum(r["bytes"] for r in rows)}')
    for row in sorted(rows, key=lambda r: r['bytes'], reverse=True)[:6]:
        print(f"  {row['bytes']} bytes  {row['path']}")
    for error in errors:
        print('ERROR:', error, file=sys.stderr)
    if errors:
        print('No clone or push was attempted.', file=sys.stderr)
        return 2
    print('Checks passed. These checks do not verify issuer identity, publication date, or historical availability.')
    if not args.push:
        print('CHECK ONLY: no files pushed. Add --push to copy and push this exact set.')
        return 0
    try:
        push_artifacts(args.source, rows)
    except (OSError, RuntimeError, subprocess.CalledProcessError) as exc:
        if isinstance(exc, subprocess.CalledProcessError) and exc.stderr:
            print(exc.stderr.decode('utf-8', errors='replace'), file=sys.stderr)
        print(f'ERROR: {exc}', file=sys.stderr)
        return 1
    return 0


if __name__ == '__main__':
    sys.exit(main())
