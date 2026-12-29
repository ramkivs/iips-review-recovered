#!/usr/bin/env python3
"""Check or publish the listed Phase 1 files as public GitHub prerelease assets.

Default mode checks the Windows source files only. --push publishes assets and pushes
an evidence manifest on the fixed branch. Existing working checkouts are not modified.
Requires Python 3.10+, Git, GitHub CLI, and GitHub CLI authentication.
"""
import argparse
import csv
import hashlib
import json
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

BRANCH = 'arena/d1a83251-iips-review-recovered'
REMOTE = 'https://github.com/ramkivs/iips-review-recovered.git'
DEFAULT_SOURCE = r'G:\W05_Filings\Banking\Phase1'
DEST = Path('evidence/real-issuer/W11-EV-BANKING-PHASE1-20261228')
RUN = 'run_20261228_185958'
MAX_FILE = 1900 * 1024 * 1024
REPO = 'ramkivs/iips-review-recovered'
TAG = 'banking-phase1-20261228-185958'
TITLE = 'Banking Phase 1 evidence run 20261228 185958'
MANIFEST = DEST / 'release-manifest.json'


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
    small_total = sum(row['bytes'] for row in rows if not row['path'].lower().endswith('.pdf'))
    if small_total > 20 * 1024 * 1024:
        errors.append(f'CSV/JSON files total {small_total} bytes; exceeds 20 MiB branch-copy limit')
    names = [Path(row['path']).name for row in rows]
    if len(names) != len(set(names)):
        errors.append('asset filenames are not unique')
    return rows, errors


def git(repo, *args):
    result = subprocess.run(['git', '-C', str(repo), *args], check=True,
                            stdout=subprocess.PIPE, stderr=subprocess.PIPE)
    return result.stdout.decode('utf-8', errors='replace').strip()


def gh(*args):
    result = subprocess.run(['gh', *args, '--repo', REPO], check=True,
                            stdout=subprocess.PIPE, stderr=subprocess.PIPE)
    return result.stdout.decode('utf-8', errors='replace').strip()


def read_release():
    result = subprocess.run(['gh', 'api', f'repos/{REPO}/releases/tags/{TAG}'],
                            stdout=subprocess.PIPE, stderr=subprocess.PIPE)
    if result.returncode:
        try:
            response = json.loads(result.stdout.decode('utf-8'))
        except (ValueError, UnicodeError):
            response = {}
        if response.get('status') == '404':
            return None
        raise RuntimeError('GitHub release lookup failed: ' + result.stderr.decode('utf-8', errors='replace'))
    data = json.loads(result.stdout.decode('utf-8'))
    return {'name': data['name'], 'isPrerelease': data['prerelease'],
            'isDraft': data['draft'], 'assets': data['assets'], 'url': data['html_url']}


def verify_release(release, rows):
    if release['name'] != TITLE or not release['isPrerelease'] or release['isDraft']:
        raise RuntimeError('existing release has unexpected title or status; will not modify it')
    expected = {Path(r['path']).name: r for r in rows}
    found = {}
    for asset in release['assets']:
        name = asset['name']
        if name in found or name not in expected:
            raise RuntimeError(f'unexpected or duplicate existing release asset: {name}')
        row = expected[name]
        if asset['size'] != row['bytes'] or asset.get('digest') != 'sha256:' + row['sha256']:
            raise RuntimeError(f'existing asset differs or digest unavailable: {name}; refusing overwrite')
        found[name] = True
    return found


def push_artifacts(source, rows, remote=REMOTE):
    temp = Path(tempfile.mkdtemp(prefix='iips-banking-release-'))
    repo = temp / 'repo'
    success = False
    try:
        subprocess.run(['gh', 'auth', 'status'], check=True)
        print('Creating isolated clone; this may take time...', flush=True)
        subprocess.run(['git', 'clone', '--depth', '1', '--single-branch', '--branch',
                        BRANCH, remote, str(repo)], check=True)
        git(repo, 'config', 'core.autocrlf', 'false')
        if git(repo, 'branch', '--show-current') != BRANCH:
            raise RuntimeError('unexpected cloned branch')
        if not git(repo, 'config', '--get', 'user.name') or not git(repo, 'config', '--get', 'user.email'):
            raise RuntimeError('Git commit identity is not configured')
        release = read_release()
        if release is None:
            target = git(repo, 'rev-parse', 'HEAD')
            print('Creating PUBLIC pre-release...', flush=True)
            gh('release', 'create', TAG, '--target', target, '--prerelease', '--title', TITLE,
               '--notes', 'Phase 1 source files, as supplied. Hashes identify bytes, not issuer authentication or historical availability.')
            release = read_release()
            if release is None:
                raise RuntimeError('release creation returned but release could not be found')
        found = verify_release(release, rows)
        for i, row in enumerate(rows, 1):
            src, name = source / row['path'], Path(row['path']).name
            if digest(src) != row['sha256'] or src.stat().st_size != row['bytes']:
                raise RuntimeError(f'source changed: {row["path"]}')
            if name in found:
                print(f'[{i}/{len(rows)}] already uploaded and digest verified: {name}', flush=True)
                continue
            print(f'[{i}/{len(rows)}] uploading: {name}', flush=True)
            gh('release', 'upload', TAG, str(src))
            if digest(src) != row['sha256']:
                raise RuntimeError(f'source changed during upload: {row["path"]}')
            # GitHub records its own SHA-256; only that verified digest permits resume.
            release = read_release()
            if release is None or name not in verify_release(release, rows):
                raise RuntimeError(f'uploaded asset not present with matching server digest: {name}')
        release = read_release()
        if release is None or len(verify_release(release, rows)) != len(rows):
            raise RuntimeError('release does not contain all expected verified assets')
        manifest = {'purpose': 'byte inventory only; not publication, issuer authentication or eligibility',
                    'release_tag': TAG, 'release_url': release['url'],
                    'release_assets_public': True, 'source_run_name_claim': RUN,
                    'branch_copies': 'Non-PDF files also stored under source-files/ preserving their paths and bytes.',
                    'files': [dict(row, asset=Path(row['path']).name) for row in rows]}
        text = json.dumps(manifest, indent=2) + '\n'
        dest = repo / MANIFEST
        evidence_dir = repo / DEST
        non_pdf = [row for row in rows if not row['path'].lower().endswith('.pdf')]
        if dest.exists():
            stored = subprocess.check_output(['git', '-C', str(repo), 'show', f'HEAD:{MANIFEST.as_posix()}'])
            if stored != text.encode('utf-8'):
                raise RuntimeError('existing branch manifest differs; refusing overwrite')
            for row in non_pdf:
                relative = (DEST / 'source-files' / row['path']).as_posix()
                blob = git(repo, 'rev-parse', f'HEAD:{relative}')
                if blob != git(repo, 'hash-object', '--no-filters', str(source / row['path'])):
                    raise RuntimeError(f'branch evidence copy differs: {row["path"]}')
            print('Branch manifest and evidence copies already match verified assets.')
        else:
            if evidence_dir.exists():
                raise RuntimeError('evidence destination exists without matching manifest; refusing overwrite')
            evidence_dir.mkdir(parents=True)
            (evidence_dir / '.gitattributes').write_bytes(b'* -text -filter -working-tree-encoding\n**/* -text -filter -working-tree-encoding\n')
            for row in non_pdf:
                src, copy = source / row['path'], evidence_dir / 'source-files' / row['path']
                copy.parent.mkdir(parents=True, exist_ok=True)
                shutil.copyfile(src, copy)
                if digest(copy) != row['sha256'] or digest(src) != row['sha256']:
                    raise RuntimeError(f'source changed or branch copy mismatch: {row["path"]}')
            dest.write_bytes(text.encode('utf-8'))
            git(repo, 'add', '--', DEST.as_posix())
            for row in non_pdf:
                relative = (DEST / 'source-files' / row['path']).as_posix()
                index = git(repo, 'ls-files', '--stage', '--', relative).split()
                if len(index) < 4 or index[1] != git(repo, 'hash-object', '--no-filters', str(source / row['path'])):
                    raise RuntimeError(f'Git index is not byte-identical to source: {row["path"]}')
            git(repo, 'commit', '-m', 'Record Banking Phase 1 evidence release')
            commit = git(repo, 'rev-parse', 'HEAD')
            print(f'Pushing manifest and CSV/JSON commit {commit} to {BRANCH}...', flush=True)
            subprocess.run(['git', '-C', str(repo), 'push', 'origin', f'HEAD:refs/heads/{BRANCH}'], check=True)
        success = True
        print(f"COMPLETE: {release['url']}\nBranch manifest and CSV/JSON copies: {DEST.as_posix()}")
    finally:
        if success:
            shutil.rmtree(temp, ignore_errors=True)
        else:
            print(f'Not complete. Existing verified assets are not overwritten; rerun to resume. Isolated clone: {temp}', file=sys.stderr)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--source', type=Path, default=Path(DEFAULT_SOURCE), help='Phase1 source root')
    parser.add_argument('--push', action='store_true', help='after checks, publish PUBLIC pre-release assets and push the manifest')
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
        print('CHECK ONLY: nothing published. Add --push to publish the exact set publicly.')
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
