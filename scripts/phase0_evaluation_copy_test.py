#!/usr/bin/env python3
"""Replay the inspected evaluation stage on a disposable backup database copy.

Does NOT run the full rebuild, recapture, indexing, calendar parsing or any
sidecar append helper. Original evaluator bytes are pinned to the versions
reviewed in the supplied Phase 0 report. Inputs are opened read-only; all
subprocess writes target a fresh temporary directory outside both source roots.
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
from datetime import datetime, timezone

# Exact source bytes reviewed from the operator's Phase 0 report. Changed files
# fail closed and require a fresh review; this is not a signature of origin.
EVALUATORS = {
    'banking': ('scripts/evaluate_au.py', 'd0afdd88ed00c107606f0d1e9cff247337100fe46ba4d8df79eefe5257fbac19'),
    'hospitality': ('scripts/evaluate_ihcl.py', '4704b5832b0382aee2a24bc8bf51b73511a5c7271bc8e4fba1a724e195e179ed'),
}
SUBJECTS = {
    'AU_SFB': ('banking', 'out/au-q2fy27', 'claims-drafts/au-q2fy27-card-bvps290.md'),
    'HDFC_Bank': ('banking', 'out/hdfcbank', 'claims-drafts/hdfcbank-card-bvps395.md'),
    'ICICI_Bank': ('banking', 'out/icicibank', 'claims-drafts/icicibank-card-bvps502.3.md'),
    'APOLLOHOSP': ('banking', 'out/apollohosp', 'claims-drafts/apollohosp-card-bvps692.92.md'),
    'JSWENERGY': ('banking', 'out/jswenergy', 'claims-drafts/jswenergy-card-bvps138.02.md'),
    'SBI': ('banking', 'out/sbi', None),
    'IHCL': ('hospitality', 'out/ihcl', None),
}
EXPECTED_DB_SHA256 = '4e8e2ecbf3d7fc5efd5f50f22fdbd4179bfe6bcfad86a5bad7c5d62aeab57be4'
MAX_FILE = 512 * 1024 * 1024


def inside(path, root):
    try:
        path.resolve().relative_to(root.resolve())
        return True
    except ValueError:
        return False


def digest(path):
    h = hashlib.sha256()
    with path.open('rb') as f:
        for chunk in iter(lambda: f.read(1024 * 1024), b''):
            h.update(chunk)
    return h.hexdigest()


def file_snapshot(path):
    s = path.stat()
    return s.st_size, s.st_mtime_ns


def checked_file(root, relative):
    path = root.joinpath(*relative.split('/'))
    if path.is_symlink() or not inside(path, root) or not path.is_file():
        raise ValueError('missing or unsafe file: ' + str(path))
    if path.stat().st_size > MAX_FILE:
        raise ValueError('file exceeds size limit: ' + str(path))
    return path


def load_optional(root, relative):
    try:
        return json.loads(checked_file(root, relative).read_text(encoding='utf-8-sig')), None
    except (OSError, ValueError, UnicodeError) as exc:
        return None, str(exc)


def reference_claim(store, relative):
    if not relative:
        return {'state': 'NOT_APPLICABLE'}
    try:
        content = checked_file(store, relative).read_text(encoding='utf-8-sig')
    except (OSError, ValueError, UnicodeError) as exc:
        return {'state': 'UNAVAILABLE', 'reason': str(exc)}
    pattern = r'^\s*-\s*bvps_reported_value:\s*([^\s]+)'
    values = re.findall(pattern, content, flags=re.IGNORECASE | re.MULTILINE)
    return {'state': 'RECORDED_CLAIM' if len(values) == 1 else 'ABSENT_OR_AMBIGUOUS',
            'value': values[0] if len(values) == 1 else None,
            'source_card': relative,
            'denominator_gap_text_present': 'bvps_equity_denominator_proof' in content}


def card_summary(card):
    if not isinstance(card, dict):
        return None
    claims = card.get('operator_claims') if isinstance(card.get('operator_claims'), list) else []
    gaps = card.get('gaps') if isinstance(card.get('gaps'), list) else []
    market = card.get('market_close_rows') if isinstance(card.get('market_close_rows'), list) else []
    identity = card.get('identity_claims') if isinstance(card.get('identity_claims'), list) else None
    identity_encoded = sorted(json.dumps(x, sort_keys=True, ensure_ascii=False, default=str) for x in identity) if identity is not None else None
    identity_hash = hashlib.sha256(('\n'.join(identity_encoded)).encode('utf-8')).hexdigest() if identity_encoded is not None else None
    rows = [r for r in market if isinstance(r, dict)]
    # Retain only date/tier/lineage for comparison; never export identity claims.
    close_lineage = sorted([{'event_date': r.get('event_date'), 'retrieved_date': r.get('retrieved_date'),
                             'tier': r.get('tier'), 'capture_sha256': r.get('capture_sha256'),
                             'locator': r.get('locator')} for r in rows],
                           key=lambda r: json.dumps(r, sort_keys=True, default=str))
    return {'subject': card.get('subject'), 'evaluator': card.get('evaluator'),
            'operator_claims': [{'kind': x.get('kind'), 'value': x.get('value'), 'tier': x.get('tier')}
                                for x in claims if isinstance(x, dict)],
            'gaps': [{'area': x.get('area'), 'status': x.get('status')} for x in gaps if isinstance(x, dict)],
            'identity_claim_count': len(identity) if identity is not None else None, 'identity_claim_hash': identity_hash,
            'market_close_count': len(rows), 'tier_counts': dict(Counter(str(r.get('tier')) for r in rows)),
            'close_lineage': close_lineage}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--store', type=Path, default=Path(r'G:\iips-research'))
    parser.add_argument('--backup', type=Path, default=Path(r'G:\iips-research-backup-20261228-115442'))
    parser.add_argument('--output', required=True, type=Path, help='new JSON report outside both source directories')
    parser.add_argument('--expected-backup-sha256', default=EXPECTED_DB_SHA256,
                        help='known database hash from a reviewed inspection; mismatch aborts')
    args = parser.parse_args()
    store, backup, output = args.store.resolve(), args.backup.resolve(), args.output.resolve()
    temp_root = Path(tempfile.gettempdir()).resolve()
    if any(inside(path, root) for path in (output, temp_root) for root in (store, backup)):
        parser.error('output and TEMP must be outside both store and backup')
    if not output.parent.is_dir() or output.exists():
        parser.error('output parent must exist and output must be a new filename')
    result = {'generated_utc': datetime.now(timezone.utc).isoformat(),
              'scope': 'Evaluation-stage replay ONLY on disposable backup DB copy; no full rebuild or rehydration.',
              'store': str(store), 'backup': str(backup),
              'limitations': ['No source capture, index, calendar rebuild, sidecar hydration or full restore was tested.',
                              'Pinning reviewed source bytes is not source authentication.',
                              'A missing reference card or baseline yields UNKNOWN, not a pass.',
                              'SBI UNRESOLVED_GAP remains operator context unless separately evidenced.',
                              'Counts and matching labels do not establish denominator, identity, calendar or action coverage.'],
              'subjects': {}, 'status': 'NOT_RUN'}
    exit_code = 2
    try:
        db = checked_file(backup, 'db/research.db')
        for ext in ('-wal', '-shm'):
            if Path(str(db) + ext).exists():
                raise ValueError('backup SQLite sidecar exists; stop and inspect WAL/SHM before copying')
        scripts = {}
        for kind, (rel, expected) in EVALUATORS.items():
            src = checked_file(backup, rel)
            actual = digest(src)
            if actual != expected:
                raise ValueError('reviewed evaluator hash mismatch: ' + rel)
            scripts[kind] = src
        db_before = file_snapshot(db)
        # Every disposable path is freshly created; no links or user-selected destinations.
        with tempfile.TemporaryDirectory(prefix='iips-eval-copy-') as tmp:
            root = Path(tmp).resolve()
            if any(inside(root, r) for r in (store, backup)):
                raise ValueError('temporary directory is inside protected root')
            (root / 'db').mkdir(); (root / 'scripts').mkdir()
            copied_db = root / 'db' / 'research.db'
            shutil.copyfile(db, copied_db)
            if file_snapshot(db) != db_before:
                raise ValueError('backup DB changed during copy')
            db_hash = digest(copied_db)
            result['backup_copy_sha256'] = db_hash
            if db_hash.lower() != args.expected_backup_sha256.lower():
                raise ValueError('backup DB hash differs from reviewed snapshot; rerun inspection')
            con = sqlite3.connect(copied_db.as_uri() + '?mode=ro', uri=True)
            try:
                check = [r[0] for r in con.execute('PRAGMA quick_check').fetchmany(10)]
            finally:
                con.close()
            result['backup_copy_quick_check'] = check
            if check != ['ok']:
                raise ValueError('backup DB quick_check did not pass')
            copied_scripts = {}
            for kind, src in scripts.items():
                dst = root / 'scripts' / src.name
                shutil.copyfile(src, dst)
                if digest(dst) != EVALUATORS[kind][1]:
                    raise ValueError('evaluator copy hash mismatch: ' + kind)
                copied_scripts[kind] = dst
            for subject, (kind, rel_out, ref_path) in SUBJECTS.items():
                prior, prior_error = load_optional(backup, rel_out + '/card.json')
                reference = reference_claim(store, ref_path)
                target_out = root / 'out' / subject
                run = subprocess.run([sys.executable, '-I', str(copied_scripts[kind]), '--root', str(root),
                                      '--subject', subject, '--output-dir', str(target_out)],
                                     cwd=str(root), capture_output=True, text=True, timeout=90)
                entry = {'evaluator_exit_code': run.returncode, 'reference_claim': reference,
                         'baseline_card': card_summary(prior), 'baseline_card_error': prior_error}
                if run.returncode != 0:
                    entry['test_status'] = 'EVALUATION_ERROR'
                    entry['stderr_excerpt'] = run.stderr[-2000:]
                    result['subjects'][subject] = entry
                    continue
                after, error = load_optional(root, 'out/' + subject + '/card.json')
                summary = card_summary(after)
                entry['new_card'] = summary
                if error or summary is None:
                    entry['test_status'] = 'OUTPUT_UNAVAILABLE'
                    entry['error'] = error
                    result['subjects'][subject] = entry
                    continue
                previous = entry['baseline_card']
                entry['close_lineage_unchanged'] = (previous['close_lineage'] == summary['close_lineage']) if previous else None
                entry['identity_claims_unchanged'] = (previous['identity_claim_hash'] == summary['identity_claim_hash']) if previous and previous['identity_claim_hash'] is not None and summary['identity_claim_hash'] is not None else None
                new_bvps = [x for x in summary['operator_claims'] if x['kind'] == 'bvps_reported_value']
                if reference['state'] == 'RECORDED_CLAIM':
                    entry['reference_claim_present_in_new_card'] = any(str(x['value']) == reference['value'] and x['tier'] == 'operator_supplied_claim' for x in new_bvps)
                else:
                    entry['reference_claim_present_in_new_card'] = None
                entry['denominator_gap_present'] = any(g['area'] == 'bvps_equity_denominator_proof' and g['status'] == 'not_evidenced' for g in summary['gaps']) if kind == 'banking' else None
                old_gaps = {(str(g['area']), str(g['status'])) for g in previous['gaps']} if previous else None
                new_gaps = {(str(g['area']), str(g['status'])) for g in summary['gaps']}
                entry['previously_reported_gaps_missing_or_changed'] = [list(x) for x in sorted(old_gaps - new_gaps)] if old_gaps is not None else None
                old_claims = {(str(c['kind']), str(c['value']), str(c['tier'])) for c in previous['operator_claims']} if previous else None
                new_claims = {(str(c['kind']), str(c['value']), str(c['tier'])) for c in summary['operator_claims']}
                entry['previous_operator_claims_missing_or_changed'] = [list(x) for x in sorted(old_claims - new_claims)] if old_claims is not None else None
                # Do not equate a generic not_evidenced label with SBI's explicit operator state.
                if subject == 'SBI':
                    marker_before = 'UNRESOLVED_GAP' in json.dumps(prior, default=str) if prior else False
                    marker_after = 'UNRESOLVED_GAP' in json.dumps(after, default=str)
                    entry['sbi_unresolved_gap_marker_preserved'] = marker_after if marker_before else None
                failed = (summary['subject'] != subject or entry['reference_claim_present_in_new_card'] is False or
                          entry['close_lineage_unchanged'] is False or entry['identity_claims_unchanged'] is False or entry['denominator_gap_present'] is False or
                          bool(entry['previously_reported_gaps_missing_or_changed']) or
                          bool(entry['previous_operator_claims_missing_or_changed']) or
                          (subject == 'SBI' and entry['sbi_unresolved_gap_marker_preserved'] is False))
                unknown = (previous is None or entry['identity_claims_unchanged'] is None or (ref_path and reference['state'] != 'RECORDED_CLAIM') or
                           (subject == 'SBI' and entry['sbi_unresolved_gap_marker_preserved'] is None))
                entry['test_status'] = 'FAIL' if failed else 'UNKNOWN' if unknown else 'PASS_FOR_CHECKED_FIELDS'
                result['subjects'][subject] = entry
            result['status'] = 'COMPLETED_SCOPED_REPLAY'
            statuses = [x['test_status'] for x in result['subjects'].values()]
            result['overall'] = ('FAIL' if any(x != 'PASS_FOR_CHECKED_FIELDS' and x != 'UNKNOWN' for x in statuses) else
                                 'UNKNOWN' if 'UNKNOWN' in statuses else 'PASS_FOR_CHECKED_FIELDS')
            exit_code = {'FAIL': 3, 'UNKNOWN': 4, 'PASS_FOR_CHECKED_FIELDS': 0}[result['overall']]
    except (OSError, ValueError, sqlite3.Error, subprocess.SubprocessError) as exc:
        result['status'] = 'NOT_COMPLETED'
        result['error'] = str(exc)
    with output.open('x', encoding='utf-8', newline='\n') as stream:
        json.dump(result, stream, indent=2, ensure_ascii=False, default=str); stream.write('\n')
    print('Report:', output)
    print('Replay:', result['status'], '| checks:', result.get('overall', 'NOT_COMPLETED'))
    for subject, entry in result['subjects'].items():
        print(subject + ':', entry['test_status'])
    print('A completed replay does not mean preservation checks passed. Review before sharing.')
    return exit_code


if __name__ == '__main__':
    raise SystemExit(main())
