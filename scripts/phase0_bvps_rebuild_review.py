#!/usr/bin/env python3
"""Read-only collection of BVPS draft and rebuild source for Phase 0 review.

Does not execute rebuild scripts or write to the store or backup. The report
may contain operator claims, local paths and script source; review it before
sharing. A safe restored-copy rebuild cannot be assumed from static references.
"""
import argparse
import hashlib
import json
from pathlib import Path
import sys
from datetime import datetime, timezone

MAX_BYTES = 2 * 1024 * 1024
DRAFT = 'claims-drafts/bvps-q2fy27-drafts.json'
CARDS = (
    'claims-drafts/au-q2fy27-card-bvps290.md',
    'claims-drafts/hdfcbank-card-bvps395.md',
    'claims-drafts/icicibank-card-bvps502.3.md',
    'claims-drafts/apollohosp-card-bvps692.92.md',
    'claims-drafts/jswenergy-card-bvps138.02.md',
)
SCRIPTS = (
    'scripts/00-rebuild-all.ps1',
    'scripts/01-capture.ps1',
    'scripts/02-index.ps1',
    'scripts/03-evaluate.ps1',
    'scripts/04-evaluate-ihcl.ps1',
    'scripts/05-index-calendar.ps1',
    'scripts/build_index.py',
    'scripts/capture.py',
    'scripts/parse_bhavcopy.py',
    'scripts/parse_calendar.py',
    'scripts/parse_filings.py',
    'scripts/evaluate_au.py',
    'scripts/evaluate_ihcl.py',
    'scripts/append_jswenergy_sidecar.py',
    'scripts/status.py',
)


def inside(path, root):
    try:
        path.resolve().relative_to(root.resolve())
        return True
    except ValueError:
        return False


def read_source(root, relative, include_text=False, parse_json=False):
    path = root.joinpath(*relative.split('/'))
    result = {'relative_path': relative, 'status': 'NOT_FOUND'}
    try:
        if path.is_symlink() or not inside(path, root):
            result['status'] = 'UNSAFE_PATH'
            return result
        if not path.is_file():
            return result
        size_before = path.stat().st_size
        if size_before > MAX_BYTES:
            result['status'] = 'SKIPPED_SIZE_LIMIT'
            return result
        raw = path.read_bytes()
        result['bytes'] = len(raw)
        result['sha256'] = hashlib.sha256(raw).hexdigest()
        result['status'] = 'READ'
        if include_text or parse_json:
            text = raw.decode('utf-8-sig')
            if parse_json:
                try:
                    result['json'] = json.loads(text)
                except json.JSONDecodeError as exc:
                    result['status'] = 'JSON_PARSE_ERROR'
                    result['error'] = str(exc)
            if include_text:
                result['text'] = text
    except (OSError, UnicodeError) as exc:
        result['status'] = 'READ_ERROR'
        result['error'] = str(exc)
    return result


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--store', type=Path, default=Path(r'G:\iips-research'))
    parser.add_argument('--backup', type=Path, default=Path(r'G:\iips-research-backup-20261228-115442'))
    parser.add_argument('--output', type=Path, required=True, help='new JSON report outside store and backup')
    parser.add_argument('--include-source', action='store_true', help='include full rebuild/helper source text; review for secrets before sharing')
    parser.add_argument('--include-cards', action='store_true', help='include the five named operator BVPS card texts')
    args = parser.parse_args()
    store, backup, output = args.store.resolve(), args.backup.resolve(), args.output.resolve()
    if inside(output, store) or inside(output, backup):
        parser.error('output must be outside both store and backup')
    if not output.parent.is_dir() or output.exists():
        parser.error('output parent must exist and output must be a new filename')
    report = {
        'generated_utc': datetime.now(timezone.utc).isoformat(),
        'store': str(store),
        'store_found': store.is_dir(),
        'scope': 'Reads named files only. Does not execute code or write inside store/backup.',
        'limitations': [
            'Values and status labels are operator-recorded claims, not independent denominator proof.',
            'Unlisted or missing files are not proof that evidence does not exist.',
            'Source inspection cannot prove flag preservation or that rebuild is safe to run on a copy.',
            'No database restore, rebuild or live-store mutation was performed.',
            'Report can include local paths, filing values and full script source; inspect before sharing.',
        ],
        'bvps_draft': read_source(store, DRAFT, parse_json=True),
        'operator_cards': [read_source(store, x, include_text=args.include_cards) for x in CARDS],
        'rebuild_and_helpers': [read_source(store, x, include_text=args.include_source) for x in SCRIPTS],
    }
    with output.open('x', encoding='utf-8', newline='\n') as stream:
        json.dump(report, stream, ensure_ascii=False, indent=2)
        stream.write('\n')
    print('Report:', output)
    print('Draft:', report['bvps_draft']['status'])
    print('Sources read:', sum(x['status'] == 'READ' for x in report['rebuild_and_helpers']))
    print('Review the report for sensitive paths, values and source text before sharing.')
    return 0 if report['store_found'] and report['bvps_draft']['status'] == 'READ' else 2


if __name__ == '__main__':
    sys.exit(main())
