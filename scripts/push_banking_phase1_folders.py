#!/usr/bin/env python3
"""Publish two named Windows evidence folders to this session's GitHub branch.

Copies every regular file recursively, verifies byte preservation, writes an
inventory, and pushes only a new evidence directory using a temporary clone.
Does not modify the source folders or any existing repository checkout.
"""
import argparse
import hashlib
import ntpath
import json
import os
import shutil
import stat
import subprocess
import sys
import tempfile
import uuid
from datetime import datetime, timezone
from pathlib import Path

REPO_URL = 'https://github.com/ramkivs/iips-review-recovered.git'
BRANCH = 'arena/d1a83251-iips-review-recovered'
SOURCES = {
    'missing/run_20261229_140654': Path(r'G:\W05_Filings\Banking\Phase1\missing\run_20261229_140654'),
    'reconcile_out/20261229T065517Z': Path(r'G:\W05_Filings\Banking\Phase1\reconcile_out\20261229T065517Z'),
}
# User-supplied snapshot sizes, not hashes or verification of content.
EXPECTED_SIZES = {
    ('reconcile_out/20261229T065517Z', 'hdfc_press_evidence_verified.csv'): 3068,
    ('reconcile_out/20261229T065517Z', 'phase1_hdfc_missing_deferral_log.csv'): 7550,
}
MAX_FILE_SIZE = 95 * 1024 * 1024  # conservative limit below GitHub's 100 MiB hard limit
SENSITIVE_NAMES = {'.git', '.git-credentials', '.netrc', 'credentials', 'credentials.json',
                   'id_rsa', 'id_ed25519', 'id_ecdsa', 'id_dsa'}
SENSITIVE_SUFFIXES = {'.pem', '.p12', '.pfx', '.key'}
BYTE_ATTRIBUTES = '* -text -filter -working-tree-encoding\n'


def windows_extended_string(path):
    """Return an absolute Windows extended-length path, including UNC shares."""
    value = ntpath.abspath(str(path))
    if value.startswith('\\\\?\\'):
        return value
    if value.startswith('\\\\'):
        return '\\\\?\\UNC\\' + value[2:]
    return '\\\\?\\' + value


def long_path(path):
    return Path(windows_extended_string(path)) if os.name == 'nt' else Path(path)


def is_reparse(path):
    st = os.lstat(path)
    return stat.S_ISLNK(st.st_mode) or bool(getattr(st, 'st_file_attributes', 0) & 0x400)


def sensitive(name):
    n = name.lower()
    return n in SENSITIVE_NAMES or n == '.env' or n.startswith('.env.') or Path(n).suffix in SENSITIVE_SUFFIXES


def scan(root):
    """List all regular files without following links; abort instead of omitting anything."""
    root = long_path(root)
    if not root.is_dir() or is_reparse(root):
        raise ValueError('Missing, non-directory or link/reparse source: ' + str(root))
    files = {}
    def visit(directory):
        with os.scandir(directory) as entries:
            items = sorted(entries, key=lambda e: e.name.casefold())
        for entry in items:
            p = Path(entry.path)
            rel = p.relative_to(root).as_posix()
            if sensitive(entry.name):
                raise ValueError('Potential credential/Git path; no files were pushed: ' + rel)
            if is_reparse(p):
                raise ValueError('Link/reparse point is not copied; no files were pushed: ' + rel)
            if entry.is_dir(follow_symlinks=False):
                visit(p)
            elif entry.is_file(follow_symlinks=False):
                st = entry.stat(follow_symlinks=False)
                if st.st_size > MAX_FILE_SIZE:
                    raise ValueError('File exceeds 95 MiB; cannot safely push as a normal Git blob: ' + rel)
                files[rel] = {'size': st.st_size, 'mtime_ns': st.st_mtime_ns}
            else:
                raise ValueError('Non-regular file; no files were pushed: ' + rel)
    visit(root)
    if not files:
        raise ValueError('Source directory has no regular files: ' + str(root))
    return files


def sha_file(path):
    h = hashlib.sha256()
    with Path(path).open('rb') as stream:
        for block in iter(lambda: stream.read(1024 * 1024), b''):
            h.update(block)
    return h.hexdigest()


def snapshot(sources, destination, expected_sizes):
    """Copy and verify exact bytes; detect changes across scan/copy/re-read."""
    destination = long_path(destination)
    sources = {label: long_path(path) for label, path in sources.items()}
    before = {label: scan(path) for label, path in sources.items()}
    for (label, relative), size in expected_sizes.items():
        item = before.get(label, {}).get(relative)
        if item is None or item['size'] != size:
            raise ValueError('Required file missing or size differs from supplied snapshot: ' + label + '/' + relative)
    inventory = []
    for label, root in sources.items():
        for relative, meta in before[label].items():
            src = root.joinpath(*relative.split('/'))
            out = destination.joinpath(*label.split('/'), *relative.split('/'))
            out.parent.mkdir(parents=True, exist_ok=True)
            prior = sha_file(src)
            with src.open('rb') as source, out.open('xb') as target:
                shutil.copyfileobj(source, target, length=1024 * 1024)
            copied = sha_file(out)
            after = sha_file(src)
            if prior != copied or prior != after or out.stat().st_size != meta['size']:
                raise ValueError('File changed during copying or copied bytes differ: ' + label + '/' + relative)
            inventory.append({'path': label + '/' + relative, 'size_bytes': meta['size'], 'sha256': copied})
    after = {label: scan(path) for label, path in sources.items()}
    if before != after:
        raise ValueError('Source folder entries or file metadata changed during copying; no files were pushed')
    return inventory


def run(command, cwd=None):
    env = os.environ.copy()
    env['GIT_TERMINAL_PROMPT'] = '0'
    subprocess.run(command, cwd=cwd, env=env, check=True)


def verify_git_blob(repo, git_path, expected_hash, revision=':'):
    """Ensure Git filters/attributes did not change the copied bytes."""
    proc = subprocess.Popen(['git', '-C', str(repo), 'cat-file', 'blob', revision + git_path], stdout=subprocess.PIPE)
    h = hashlib.sha256()
    try:
        for block in iter(lambda: proc.stdout.read(1024 * 1024), b''):
            h.update(block)
    finally:
        proc.stdout.close()
    if proc.wait() != 0 or h.hexdigest() != expected_hash:
        raise ValueError('Staged Git blob differs from source bytes: ' + git_path)


def cleanup_after_push(scratch):
    try:
        shutil.rmtree(scratch)
    except OSError as exc:
        print('WARNING: push succeeded, but temporary cleanup failed:', exc, file=sys.stderr)
        print('Temporary files retained for inspection:', scratch, file=sys.stderr)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--reuse-clone', type=Path, help='reuse the previously retained temporary repo to avoid downloading it again')
    args = parser.parse_args()
    if os.name != 'nt':
        print('Run this script on the Windows computer that has the G: drive.', file=sys.stderr)
        return 2
    print('PUBLIC REPOSITORY: all regular files in BOTH specified folders will be published on', BRANCH, flush=True)
    print('Close applications writing these folders first. Links and potential credential files cause a safe stop.', flush=True)
    try:
        if not shutil.which('git'):
            raise ValueError('Git is not installed or not on PATH')
        initial = {label: scan(root) for label, root in SOURCES.items()}
        for (label, rel), size in EXPECTED_SIZES.items():
            if initial[label].get(rel, {}).get('size') != size:
                raise ValueError('Required file missing or size differs from supplied snapshot: ' + label + '/' + rel)
        print('Preflight:', sum(map(len, initial.values())), 'files,', sum(x['size'] for group in initial.values() for x in group.values()), 'bytes.', flush=True)
        reuse = args.reuse_clone is not None
        if reuse:
            clone = args.reuse_clone.resolve(strict=True)
            scratch = clone.parent
            temp_root = Path(tempfile.gettempdir()).resolve()
            if clone.name.lower() != 'repo' or not scratch.name.lower().startswith('iips-phase1-push-') or not scratch.is_relative_to(temp_root):
                raise ValueError('Only a previously retained iips-phase1-push temporary repo may be reused')
            if not (clone / '.git').is_dir():
                raise ValueError('The selected temporary clone is not a Git repository')
            branch = subprocess.check_output(['git', '-C', str(clone), 'branch', '--show-current'], text=True).strip()
            origin = subprocess.check_output(['git', '-C', str(clone), 'remote', 'get-url', 'origin'], text=True).strip()
            if branch != BRANCH or origin.rstrip('/').removesuffix('.git').lower() != REPO_URL.removesuffix('.git').lower():
                raise ValueError('Temporary clone branch or origin is not the expected one')
            # Existing untracked partial copies are left untouched and will not be staged.
            run(['git', '-C', str(clone), 'diff', '--quiet'])
            run(['git', '-C', str(clone), 'diff', '--cached', '--quiet'])
            run(['git', '-C', str(clone), 'config', '--local', 'core.longpaths', 'true'])
            print('Reusing the existing temporary clone; updating its current branch only...', flush=True)
            run(['git', '-C', str(clone), 'fetch', '--no-tags', 'origin', BRANCH])
            run(['git', '-C', str(clone), 'merge', '--ff-only', 'FETCH_HEAD'])
            head = subprocess.check_output(['git', '-C', str(clone), 'rev-parse', 'HEAD'], text=True).strip()
            fetched = subprocess.check_output(['git', '-C', str(clone), 'rev-parse', 'FETCH_HEAD'], text=True).strip()
            if head != fetched:
                raise ValueError('Temporary clone has unpushed commits; refusing to include them')
        else:
            scratch = Path(tempfile.mkdtemp(prefix='iips-phase1-push-')).resolve()
            for source in SOURCES.values():
                if scratch.is_relative_to(source.resolve()):
                    raise ValueError('Temporary clone must be outside source directories')
            clone = scratch / 'repo'
            print('Cloning the current session branch into a temporary folder...', flush=True)
            run(['git', '-c', 'core.longpaths=true', 'clone', '--single-branch', '--branch', BRANCH, REPO_URL, str(clone)])
            branch = subprocess.check_output(['git', '-C', str(clone), 'branch', '--show-current'], text=True).strip()
            if branch != BRANCH:
                raise ValueError('Unexpected branch in temporary clone; refusing to push')
            run(['git', '-C', str(clone), 'config', '--local', 'core.longpaths', 'true'])
        snapshot_id = datetime.now(timezone.utc).strftime('%Y%m%dT%H%M%SZ') + '-' + uuid.uuid4().hex[:8]
        rel_root = Path('evidence/real-issuer/W11-EV-BANKING-PHASE1-SIDECAR-SNAPSHOTS') / snapshot_id
        output = long_path(clone / rel_root)
        output.mkdir(parents=True, exist_ok=False)
        # Prevent Git for Windows from converting the source files' CRLF bytes.
        (output / '.gitattributes').write_text(BYTE_ATTRIBUTES, encoding='utf-8', newline='\n')
        entries = snapshot(SOURCES, output, EXPECTED_SIZES)
        manifest = {'purpose': 'Unmodified operator-provided Phase 1 sidecar files, not evidence admission',
                    'branch': BRANCH, 'snapshot_id': snapshot_id, 'local_clock_utc_claim': datetime.now(timezone.utc).isoformat(),
                    'source_labels': list(SOURCES), 'file_count': len(entries), 'files': entries,
                    'limitations': ['Files were scanned, copied, hashed and re-read; this is not an atomic snapshot guarantee.',
                                    'Local clock and file contents are operator-environment claims, not independent provenance.',
                                    'Existing closeout summaries and verdict templates may be stale or inconsistent; no reconciliation is implied.',
                                    'No Phase 1 admission, scoring, routing, calibration, or frozen V1 changes were made.']}
        (output / 'snapshot-inventory.json').write_text(json.dumps(manifest, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')
        run(['git', '-C', str(clone), '-c', 'core.longpaths=true', 'add', '-f', '--', rel_root.as_posix()])
        for entry in entries:
            verify_git_blob(clone, rel_root.as_posix() + '/' + entry['path'], entry['sha256'])
        verify_git_blob(clone, rel_root.as_posix() + '/snapshot-inventory.json', sha_file(output / 'snapshot-inventory.json'))
        verify_git_blob(clone, rel_root.as_posix() + '/.gitattributes', sha_file(output / '.gitattributes'))
        print('All', len(entries), 'staged file blobs match the copied bytes.', flush=True)
        run(['git', '-C', str(clone), 'commit', '-m', 'Add Banking Phase 1 evidence sidecar snapshot', '--', rel_root.as_posix()])
        # Recheck committed bytes, not only the pre-commit index, before publishing.
        for entry in entries:
            verify_git_blob(clone, rel_root.as_posix() + '/' + entry['path'], entry['sha256'], 'HEAD:')
        verify_git_blob(clone, rel_root.as_posix() + '/snapshot-inventory.json', sha_file(output / 'snapshot-inventory.json'), 'HEAD:')
        verify_git_blob(clone, rel_root.as_posix() + '/.gitattributes', sha_file(output / '.gitattributes'), 'HEAD:')
        # Exact named current branch; never force push or create a different branch.
        run(['git', '-C', str(clone), 'push', 'origin', BRANCH])
        print('SUCCESS. Pushed branch:', BRANCH)
        print('Evidence path:', rel_root.as_posix())
        print('The source folders were not modified. Share the evidence path and commit shown above.')
        if reuse:
            print('Reused temporary clone retained, including any prior partial copy:', scratch)
        else:
            cleanup_after_push(scratch)
        return 0
    except (OSError, ValueError, subprocess.CalledProcessError) as exc:
        print('STOP: no successful push was confirmed:', exc, file=sys.stderr)
        print('Source folders were not modified. If Git authentication failed, reconnect GitHub in Arena.', file=sys.stderr)
        if 'scratch' in locals():
            print('Temporary files retained for inspection:', scratch, file=sys.stderr)
        return 2

if __name__ == '__main__':
    raise SystemExit(main())
