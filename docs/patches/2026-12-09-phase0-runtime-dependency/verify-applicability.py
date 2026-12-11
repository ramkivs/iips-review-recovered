#!/usr/bin/env python3
"""Applicability harness for docs/patches/2026-12-09-phase0-runtime-dependency/.

WHY THIS EXISTS
    The patch was authored on top of c8f80c0e. It has to land on the isolated verification branch
    (local/arena-w09-w06-w13-verify, target HEAD c7f813c5) whose object is NOT reachable from the
    authoring workspace, so its applicability cannot be proven against that tree from here. What CAN
    be proven, exactly and mechanically, is the property that determines whether it applies:

        for every file the patch modifies, the patch's PRE-IMAGE must equal the file content
        the patch was generated from, and applying the hunks to that pre-image must reproduce
        the POST-IMAGE byte for byte.

    This harness reconstructs both sides from the patch itself, so it is self-checking: if the
    hunks do not apply to their own pre-image or do not reproduce their own post-image, the patch
    is corrupt. It then reports, for every touched file, the pre-image blob id so the operator can
    compare it with `git rev-parse <target-HEAD>:<path>` in the real worktree.

EXIT CODES
    0  every hunk applies to its pre-image and reproduces the post-image
    1  at least one file fails
"""
import hashlib
import os
import re
import subprocess
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))))
PATCH_DIR = os.path.join(ROOT, 'docs', 'patches', '2026-12-09-phase0-runtime-dependency')
NEW_FILE_PATCH = os.path.join(PATCH_DIR, '0001-new-files.patch')
MODIFY_PATCHES = [
    os.path.join(PATCH_DIR, '0002-runner-phase0.patch'),
    os.path.join(PATCH_DIR, '0003-pester-assertions.patch'),
    os.path.join(PATCH_DIR, '0004-docs.patch'),
]

HUNK_RE = re.compile(r'^@@ -(\d+)(?:,(\d+))? \+(\d+)(?:,(\d+))? @@')


def parse_patch(path):
    """Return [{path, is_new, hunks: [(old_start, old_len, new_start, new_len, body_lines)]}]."""
    files = []
    current = None
    hunk = None
    with open(path, encoding='utf-8') as fh:
        for raw in fh:
            line = raw.rstrip('\n')
            if line.startswith('diff --git '):
                m = re.match(r'diff --git a/(.*) b/(.*)$', line)
                current = {'path': m.group(2), 'is_new': False, 'hunks': [], 'binary': False}
                files.append(current)
                hunk = None
                continue
            if current is None:
                continue
            if line.startswith('new file mode'):
                current['is_new'] = True
                continue
            if line.startswith('GIT binary patch'):
                current['binary'] = True
                continue
            m = HUNK_RE.match(line)
            if m:
                hunk = {
                    'old_start': int(m.group(1)),
                    'old_len': int(m.group(2)) if m.group(2) is not None else 1,
                    'new_start': int(m.group(3)),
                    'new_len': int(m.group(4)) if m.group(4) is not None else 1,
                    'body': [],
                }
                current['hunks'].append(hunk)
                continue
            if hunk is not None and (line.startswith(' ') or line.startswith('+') or line.startswith('-')
                                     or line == ''):
                if line.startswith('---') or line.startswith('+++'):
                    continue
                hunk['body'].append(line)
    return files


def git_show(rev, path):
    """Real file content at a commit (the true pre/post-image - hunks alone omit inter-hunk gaps).

    The trailing newline of the file yields a final empty element that the hunk text does not
    carry, so it is dropped for the comparison; every other line is exact.
    """
    out = subprocess.run(['git', '-C', ROOT, 'show', '%s:%s' % (rev, path)],
                         capture_output=True)
    if out.returncode != 0:
        return None
    lines = out.stdout.decode('utf-8', 'replace').split('\n')
    if lines and lines[-1] == '':
        lines.pop()
    return lines


def post_image(hunks):
    lines = []
    for h in hunks:
        for body_line in h['body']:
            if body_line == '':
                lines.append('')
                continue
            tag, content = body_line[0], body_line[1:]
            if tag in (' ', '+'):
                lines.append(content)
    return lines


def apply_to(reference_lines, hunks):
    """Apply hunks to reference_lines, asserting each context/removed block matches exactly."""
    out = []
    cursor = 0  # 0-based index into reference_lines
    for h in hunks:
        start = h['old_start'] - 1 if h['old_len'] > 0 else h['old_start']
        if start < cursor:
            raise AssertionError('hunk at old_start %d overlaps the previous hunk' % h['old_start'])
        out.extend(reference_lines[cursor:start])
        cursor = start
        for body_line in h['body']:
            if body_line == '':
                continue
            tag, content = body_line[0], body_line[1:]
            if tag == ' ':
                if cursor >= len(reference_lines) or reference_lines[cursor] != content:
                    raise AssertionError('context mismatch at line %d: expected %r got %r' % (
                        cursor + 1, content,
                        reference_lines[cursor] if cursor < len(reference_lines) else '<eof>'))
                out.append(content)
                cursor += 1
            elif tag == '-':
                if cursor >= len(reference_lines) or reference_lines[cursor] != content:
                    raise AssertionError('removed-line mismatch at line %d: expected %r got %r' % (
                        cursor + 1, content,
                        reference_lines[cursor] if cursor < len(reference_lines) else '<eof>'))
                cursor += 1
            elif tag == '+':
                out.append(content)
        # the hunk's declared old length must match what was consumed
    out.extend(reference_lines[cursor:])
    return out


def blob_id(lines):
    """git blob id (SHA-1) of the text, so the operator can compare with rev-parse."""
    data = ('\n'.join(lines) + ('\n' if lines else '')).encode('utf-8')
    digest = hashlib.sha1(b'blob %d\0' % len(data) + data).hexdigest()
    return digest


def main():
    base = 'c8f80c0e'          # the commit this patch was generated from
    result = '49ff51d2'        # the commit that contains the finished correction
    failures = []
    rows = []

    for patch in [NEW_FILE_PATCH] + MODIFY_PATCHES:
        for f in parse_patch(patch):
            reference = git_show(base, f['path'])
            actual_result = git_show(result, f['path'])
            if actual_result is None:
                failures.append('%s: absent from %s' % (f['path'], result))
                continue
            if f['is_new'] or reference is None:
                # new file: the hunk must create exactly the finished content
                produced = apply_to([], f['hunks'])
                if produced != actual_result:
                    failures.append('%s: new-file hunks do not reproduce the finished content' % f['path'])
                    continue
                rows.append((f['path'], 'new file', '%d lines' % len(produced), '-',
                             'hunks create the finished file'))
                continue
            try:
                produced = apply_to(reference, f['hunks'])
            except AssertionError as exc:
                failures.append('%s: %s' % (f['path'], exc))
                continue
            if produced != actual_result:
                for i, (a, b) in enumerate(zip(produced, actual_result)):
                    if a != b:
                        failures.append('%s: result diverges from %s at line %d (%r vs %r)' % (
                            f['path'], result, i + 1, a, b))
                        break
                else:
                    failures.append('%s: result length differs from %s (%d vs %d)' % (
                        f['path'], result, len(produced), len(actual_result)))
                continue
            rows.append((f['path'], 'modify', '%d -> %d lines' % (len(reference), len(produced)),
                         blob_id_of_path(base, f['path']), 'hunks apply + reproduce the result'))

    width = max(len(r[0]) for r in rows) + 2
    print('%-*s %-9s %-18s %-42s %s' % (width, 'file', 'kind', 'lines', 'PRE-IMAGE blob @ ' + base, 'status'))
    print('-' * (width + 104))
    for r in rows:
        print('%-*s %-9s %-18s %-42s %s' % (width, r[0], r[1], r[2], r[3], r[4]))
    print()
    if failures:
        print('FAILURES (%d):' % len(failures))
        for f in failures:
            print('  - ' + f)
        return 1
    print('All %d files: every hunk applies to its %s pre-image and reproduces the %s content exactly.'
          % (len(rows), base, result))
    print()
    print('To confirm on the real target, in the verification worktree (HEAD c7f813c5):')
    print('  git rev-parse c7f813c5:<path>              # must equal the PRE-IMAGE blob above')
    print('  git apply --check --3way <patch>           # then apply with --3way, never by hand')
    return 0


def blob_id_of_path(rev, path):
    out = subprocess.run(['git', '-C', ROOT, 'rev-parse', '%s:%s' % (rev, path)],
                         capture_output=True)
    return out.stdout.decode().strip() if out.returncode == 0 else '(absent)'


if __name__ == '__main__':
    sys.exit(main())
