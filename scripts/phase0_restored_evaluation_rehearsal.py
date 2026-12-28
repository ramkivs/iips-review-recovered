#!/usr/bin/env python3
"""Rehearse evaluation from restored selected inputs in TEMP only.

This is NOT a full store backup, restore, rebuild or live installation. It
executes only the pinned adapter and evaluators on a nested disposable DB copy.
Source files are read-only inputs; restored files exist only in TEMP.
"""
import argparse
import hashlib
import json
from pathlib import Path
import shutil
import sqlite3
import subprocess
import sys
import tempfile

DB_HASH = '4e8e2ecbf3d7fc5efd5f50f22fdbd4179bfe6bcfad86a5bad7c5d62aeab57be4'
ADAPTER_HASH = '4f8b1dcf8a2c71dd700a95e69870ae18de304079b068ab0ffb6f0d19340dacd9'
EVALUATORS = {
    'scripts/evaluate_au.py': 'd0afdd88ed00c107606f0d1e9cff247337100fe46ba4d8df79eefe5257fbac19',
    'scripts/evaluate_ihcl.py': '4704b5832b0382aee2a24bc8bf51b73511a5c7271bc8e4fba1a724e195e179ed',
}
CARDS = {
    'AU_SFB': 'claims-drafts/au-q2fy27-card-bvps290.md',
    'HDFC_Bank': 'claims-drafts/hdfcbank-card-bvps395.md',
    'ICICI_Bank': 'claims-drafts/icicibank-card-bvps502.3.md',
    'APOLLOHOSP': 'claims-drafts/apollohosp-card-bvps692.92.md',
    'JSWENERGY': 'claims-drafts/jswenergy-card-bvps138.02.md',
}
BASELINES = ['out/au-q2fy27/card.json', 'out/hdfcbank/card.json',
             'out/icicibank/card.json', 'out/apollohosp/card.json',
             'out/jswenergy/card.json', 'out/sbi/card.json', 'out/ihcl/card.json']
DRAFT = 'claims-drafts/bvps-q2fy27-drafts.json'
MAX_FILE = 512 * 1024 * 1024
MAX_REPORT = 16 * 1024 * 1024


def inside(path, root):
    try:
        path.resolve().relative_to(root.resolve())
        return True
    except ValueError:
        return False


def file_in(root, relative):
    path = root.joinpath(*relative.split('/'))
    if path.is_symlink() or not inside(path, root) or not path.is_file():
        raise ValueError('missing or unsafe source: ' + str(path))
    if path.stat().st_size > MAX_FILE:
        raise ValueError('source exceeds size limit: ' + str(path))
    return path


def external_file(path, size_limit):
    if path.is_symlink() or not path.is_file() or path.stat().st_size > size_limit:
        raise ValueError('missing, unsafe or oversized input: ' + str(path))
    return path


def digest(path):
    h = hashlib.sha256()
    with path.open('rb') as f:
        for block in iter(lambda: f.read(1024 * 1024), b''):
            h.update(block)
    return h.hexdigest()


def read_report(path):
    external_file(path, MAX_REPORT)
    raw = path.read_bytes()
    if len(raw) > MAX_REPORT:
        raise ValueError('report exceeds size limit')
    result = json.loads(raw.decode('utf-8-sig'))
    if not isinstance(result, dict):
        raise ValueError('unexpected report format')
    return result, hashlib.sha256(raw).hexdigest()


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--store', type=Path, default=Path(r'G:\iips-research'))
    parser.add_argument('--backup', type=Path, default=Path(r'G:\iips-research-backup-20261228-115442'))
    parser.add_argument('--candidate-report', type=Path, default=Path(r'G:\iips-draft-extension-test.json'))
    parser.add_argument('--consumer-report', type=Path, default=Path(r'G:\iips-draft-consumer-test.json'))
    parser.add_argument('--adapter', type=Path, default=Path(__file__).with_name('phase0_draft_consumer_copy_test.py'),
                        help='previously downloaded adapter test script (default: alongside this script)')
    parser.add_argument('--output', type=Path, required=True, help='new JSON report outside store and backup')
    args = parser.parse_args()
    store, backup, output = args.store.resolve(), args.backup.resolve(), args.output.resolve()
    temp = Path(tempfile.gettempdir()).resolve()
    if any(inside(p, r) for p in (output, temp) for r in (store, backup)):
        parser.error('output and TEMP must be outside store and backup')
    if not output.parent.is_dir() or output.exists():
        parser.error('output parent must exist and output must be a new filename')
    candidate, consumer, adapter = args.candidate_report, args.consumer_report, args.adapter
    if any(output == p.resolve() for p in (candidate, consumer, adapter)):
        parser.error('output must differ from all input paths')
    report = {'status': 'NOT_COMPLETED',
              'scope': 'Selected files restored in TEMP; reviewed adapter and evaluators run only on a nested disposable DB copy.',
              'limitations': ['Not a full research-store backup or restore; capture archives, indexers, calendar data, rebuild scripts and other files are excluded.',
                  'Pinned adapter and evaluators run from restored temporary inputs only; no indexing, full rebuild, live installation or full recovery is run.',
                  'The adapter uses operator-card locators for the three original draft records; native draft support is not tested.',
                  'File hashes check byte equality, not source authenticity or correctness.',
                  'Previous SBI status remains UNKNOWN; UNRESOLVED_GAP is operator context, not verified baseline evidence.',
                  'Operator BVPS claims are not denominator proof; no scoring or qualification is enabled.',
                  'No persistent backup package is produced. Review report before sharing local paths and hashes.']}
    exit_code = 2
    try:
        prior, prior_hash = read_report(consumer)
        candidate_data, candidate_hash = read_report(candidate)
        if prior.get('status') != 'COMPLETED_SCOPED_REPLAY' or prior.get('candidate_report_sha256') != candidate_hash:
            raise ValueError('candidate report does not match the completed consumer report')
        if prior.get('source_inputs_unchanged') is not True or prior.get('temporary_sidecar_unchanged') is not True:
            raise ValueError('previous consumer replay did not confirm unchanged inputs')
        if candidate_data.get('status') != 'PASS_COPY_ONLY_REVIEW':
            raise ValueError('candidate copy-test report is not completed')
        sidecar = prior.get('temporary_sidecar')
        if not isinstance(sidecar, dict) or not isinstance(sidecar.get('operator_card_claims'), dict):
            raise ValueError('previous consumer source references missing')
        if candidate_data.get('proposed_extended_draft') != sidecar.get('candidate_draft'):
            raise ValueError('candidate content does not match previous consumer replay')
        db = file_in(backup, 'db/research.db')
        if any(Path(str(db) + ext).exists() for ext in ('-wal', '-shm')):
            raise ValueError('backup DB sidecar exists; stop before copying')
        items = [('backup/db/research.db', db, DB_HASH)]
        items.extend(('backup/' + rel, file_in(backup, rel), expected) for rel, expected in EVALUATORS.items())
        items.extend(('backup/' + rel, file_in(backup, rel), None) for rel in BASELINES)
        items.append(('store/' + DRAFT, file_in(store, DRAFT), sidecar.get('source_draft_sha256')))
        for subject, rel in CARDS.items():
            reference = sidecar['operator_card_claims'].get(subject)
            if not isinstance(reference, dict) or reference.get('source_card') != rel or reference.get('state') != 'RECORDED_CLAIM':
                raise ValueError('missing prior source-card reference: ' + subject)
            items.append(('store/' + rel, file_in(store, rel), reference.get('source_sha256')))
        items.extend([('reports/draft-extension.json', candidate, candidate_hash),
                      ('reports/draft-consumer.json', consumer, prior_hash),
                      ('scripts/phase0_draft_consumer_copy_test.py', external_file(adapter, MAX_FILE), ADAPTER_HASH)])
        if any(not isinstance(expected, str) or len(expected) != 64 for _, _, expected in items if expected is not None):
            raise ValueError('invalid expected source hash')
        for logical, _, expected in items:
            if logical.startswith('store/') and expected is None:
                raise ValueError('prior source hash missing: ' + logical)
        inventory = []
        with tempfile.TemporaryDirectory(prefix='iips-selected-restore-') as tmp:
            root = Path(tmp).resolve()
            if any(inside(root, r) for r in (store, backup)):
                raise ValueError('temporary directory is inside protected roots')
            packed, restored = root / 'selected-package', root / 'restored'
            for logical, source, expected in items:
                before = digest(source)
                if expected is not None and before != expected:
                    raise ValueError('source differs from reviewed input: ' + logical)
                dest = packed.joinpath(*logical.split('/'))
                dest.parent.mkdir(parents=True, exist_ok=True)
                shutil.copyfile(source, dest)
                if digest(dest) != before or digest(source) != before:
                    raise ValueError('source changed during package copy: ' + logical)
                inventory.append({'logical_path': logical, 'source_path': str(source),
                                  'bytes': dest.stat().st_size, 'sha256': before})
            shutil.copytree(packed, restored)
            for item in inventory:
                path = restored.joinpath(*item['logical_path'].split('/'))
                if not path.is_file() or digest(path) != item['sha256']:
                    raise ValueError('restored bytes differ: ' + item['logical_path'])
            restored_db = restored / 'backup' / 'db' / 'research.db'
            con = sqlite3.connect(restored_db.as_uri() + '?mode=ro', uri=True)
            try:
                check = [r[0] for r in con.execute('PRAGMA quick_check').fetchmany(10)]
            finally:
                con.close()
            if check != ['ok'] or digest(restored_db) != DB_HASH:
                raise ValueError('restored database quick_check or hash failed')
            # The pinned adapter itself creates another disposable DB copy; it
            # never runs the evaluator against the selected restored database.
            adapter_copy = restored / 'scripts' / 'phase0_draft_consumer_copy_test.py'
            replay_path = root / 'restored-evaluation-report.json'
            command = [sys.executable, '-I', str(adapter_copy),
                       '--store', str(restored / 'store'), '--backup', str(restored / 'backup'),
                       '--candidate-report', str(restored / 'reports' / 'draft-extension.json'),
                       '--output', str(replay_path)]
            run = subprocess.run(command, cwd=str(root), capture_output=True, text=True, timeout=300)
            if not replay_path.is_file():
                raise ValueError('restored adapter produced no report; exit ' + str(run.returncode))
            replay, _ = read_report(replay_path)
            if replay.get('status') != 'COMPLETED_SCOPED_REPLAY' or replay.get('overall') not in ('UNKNOWN', 'PASS_FOR_CHECKED_FIELDS'):
                raise ValueError('restored adapter did not complete without failed checks')
            expected_exit = 4 if replay['overall'] == 'UNKNOWN' else 0
            if run.returncode != expected_exit:
                raise ValueError('restored adapter exit/status disagreement')
            if replay.get('source_inputs_unchanged') is not True or replay.get('temporary_sidecar_unchanged') is not True:
                raise ValueError('restored adapter inputs or sidecar changed')
            if replay.get('overall') != prior.get('overall') or replay.get('second_pass') != prior.get('second_pass'):
                raise ValueError('restored overall or repeat-run results differ from prior replay')
            subjects = set(CARDS) | {'SBI', 'IHCL'}
            old_subjects, new_subjects = prior.get('subjects'), replay.get('subjects')
            if not isinstance(old_subjects, dict) or not isinstance(new_subjects, dict) or set(old_subjects) != subjects or set(new_subjects) != subjects:
                raise ValueError('subject set differs or is missing')
            fields = ('test_status', 'reference_claim_present_in_new_card', 'denominator_gap_present',
                      'close_lineage_unchanged', 'identity_claims_unchanged',
                      'previously_reported_gaps_missing_or_changed', 'previous_operator_claims_missing_or_changed',
                      'sbi_unresolved_gap_marker_preserved', 'baseline_card', 'new_card')
            differences = {}
            for subject in sorted(subjects):
                old, new = old_subjects[subject], new_subjects[subject]
                if not isinstance(old, dict) or not isinstance(new, dict):
                    raise ValueError('invalid subject report: ' + subject)
                differences[subject] = [field for field in fields if old.get(field) != new.get(field)]
            if any(differences.values()):
                raise ValueError('restored evaluation differs in checked fields: ' + json.dumps(differences))
            # Restored DB and all restored inputs must remain byte-identical;
            # evaluator writes were confined to the adapter's nested temp copy.
            for item in inventory:
                path = restored.joinpath(*item['logical_path'].split('/'))
                if not path.is_file() or digest(path) != item['sha256']:
                    raise ValueError('restored input changed during replay: ' + item['logical_path'])
            for item, (_, source, _) in zip(inventory, items):
                if digest(source) != item['sha256']:
                    raise ValueError('source changed during rehearsal: ' + item['logical_path'])
            if any(Path(str(db) + ext).exists() for ext in ('-wal', '-shm')):
                raise ValueError('backup DB sidecar appeared during rehearsal')
            report.update({'status': 'PASS_RESTORED_EVALUATION_CHECKED_FIELDS_ONLY', 'file_count': len(inventory),
                           'selected_files': inventory, 'restored_database_quick_check': check,
                           'checks': {'package_and_restored_bytes_match': True, 'source_bytes_unchanged': True,
                                      'prior_candidate_report_matches': True, 'db_wal_shm_absent': True,
                                      'restored_evaluation_matches_prior_checked_fields': True,
                                      'restored_input_bytes_unchanged_after_replay': True},
                           'prior_consumer_overall': prior.get('overall'),
                           'restored_consumer_overall': replay['overall'],
                           'restored_consumer_exit_code': run.returncode,
                           'subject_statuses': {s: new_subjects[s].get('test_status') for s in sorted(subjects)},
                           'repeat_pass': replay.get('second_pass')})
            exit_code = 0
    except (OSError, ValueError, UnicodeError, sqlite3.Error, subprocess.SubprocessError) as exc:
        report['error'] = str(exc)
    with output.open('x', encoding='utf-8', newline='\n') as f:
        json.dump(report, f, indent=2, ensure_ascii=False)
        f.write('\n')
    print('Report:', output)
    print('Rehearsal:', report['status'])
    print('Selected files and checked fields only; no full rebuild or persistent backup was created.')
    return exit_code


if __name__ == '__main__':
    raise SystemExit(main())
