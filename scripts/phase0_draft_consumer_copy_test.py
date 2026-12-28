#!/usr/bin/env python3
"""Test a proposed draft adapter on a disposable backup database copy.

Does NOT run the full rebuild, recapture, indexing, calendar parsing or any
sidecar append helper. No changes are made to live store or backup. Original evaluator bytes are pinned to the versions
reviewed in the supplied Phase 0 report. Inputs are opened read-only; all
subprocess writes target a fresh temporary directory outside both source roots.
"""
import argparse
from decimal import Decimal, InvalidOperation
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
EXPECTED_CLAIMS = {'AU_SFB': '290', 'HDFC_Bank': '395', 'ICICI_Bank': '502.3',
                   'APOLLOHOSP': '692.92', 'JSWENERGY': '138.02'}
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


def reference_claim(store, relative, subject):
    if not relative:
        return {'state': 'NOT_APPLICABLE'}
    try:
        path = checked_file(store, relative)
        raw = path.read_bytes()
        content = raw.decode('utf-8-sig')
    except (OSError, ValueError, UnicodeError) as exc:
        return {'state': 'UNAVAILABLE', 'reason': str(exc)}
    pattern = r'^\s*-\s*bvps_reported_value:\s*([^\s]+)\s+locator=(.*?)\s+tier=operator_supplied_claim(?:\s|$)'
    values = re.findall(pattern, content, flags=re.IGNORECASE | re.MULTILINE)
    expected_header = '# ' + subject + ' research card - non-production'
    gap = bool(re.search(r'^\s*-\s*bvps_equity_denominator_proof:\s*not evidenced', content, re.IGNORECASE | re.MULTILINE))
    all_claims = re.findall(r'^\s*-\s*bvps_reported_value:', content, flags=re.IGNORECASE | re.MULTILINE)
    if len(values) != 1 or len(all_claims) != 1 or not content.startswith(expected_header) or not gap:
        return {'state': 'ABSENT_AMBIGUOUS_OR_GAP_UNCLEAR', 'source_card': relative}
    value, locator = values[0]
    try:
        number = Decimal(value)
        if not number.is_finite() or number <= 0 or not locator.strip():
            raise ValueError('invalid value or locator')
    except (InvalidOperation, ValueError):
        return {'state': 'INVALID_CLAIM', 'source_card': relative}
    return {'state': 'RECORDED_CLAIM', 'value': value, 'locator': locator,
            'tier': 'operator_supplied_claim', 'source_card': relative,
            'source_sha256': hashlib.sha256(raw).hexdigest(),
            'denominator_gap_text_present': gap}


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
            'operator_claims': [{'kind': x.get('kind'), 'value': x.get('value'), 'tier': x.get('tier'), 'locator': x.get('locator')}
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
    parser.add_argument('--candidate-report', type=Path, default=Path(r'G:\iips-draft-extension-test.json'), help='prior copy-test report, read-only')
    parser.add_argument('--expected-backup-sha256', default=EXPECTED_DB_SHA256,
                        help='known database hash from a reviewed inspection; mismatch aborts')
    args = parser.parse_args()
    store, backup, output = args.store.resolve(), args.backup.resolve(), args.output.resolve()
    candidate_path = args.candidate_report.resolve()
    temp_root = Path(tempfile.gettempdir()).resolve()
    if candidate_path == output:
        parser.error('candidate report and output must differ')
    if any(inside(path, root) for path in (output, temp_root) for root in (store, backup)):
        parser.error('output and TEMP must be outside both store and backup')
    if not output.parent.is_dir() or output.exists():
        parser.error('output parent must exist and output must be a new filename')
    result = {'generated_utc': datetime.now(timezone.utc).isoformat(),
              'scope': 'Proposed draft adapter evaluation ONLY on disposable backup DB copy; no live integration or full rebuild.',
              'store': str(store), 'backup': str(backup),
              'limitations': ['No source capture, index, calendar rebuild, live rehydration or full restore was tested.',
                              'Semantic repeatability is tested only in a temporary session; evaluations append database rows.',
                              'Existing draft records lack exact card locators for some subjects; adapter supplements all three from the original operator cards.',
                              'This test uses a new temporary adapter, not direct native evaluator support for the proposed draft.',
                              'The proposed heterogeneous draft is not installed or approved for live use.',
                              'Original structured draft records are carried separately from the evaluator card, not promoted.',
                              'Pinning reviewed source bytes is not source authentication.',
                              'A missing reference card or baseline yields UNKNOWN, not a pass.',
                              'SBI UNRESOLVED_GAP remains operator context unless separately evidenced.',
                              'Corporate-action cross-subject gap logic remains unsafe; no certification or routing is enabled.',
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
            # Carry the original structured draft separately; never rewrite it or
            # promote its statuses. Missing or conflicting claimed values stop the test.
            draft_path = checked_file(store, 'claims-drafts/bvps-q2fy27-drafts.json')
            draft_raw = draft_path.read_bytes()
            draft = json.loads(draft_raw.decode('utf-8-sig'))
            if not isinstance(draft, list) or any(not isinstance(x, dict) for x in draft):
                raise ValueError('unexpected draft structure; stop without guessing')
            references = {subject: reference_claim(store, path, subject)
                          for subject, (_, _, path) in SUBJECTS.items()}
            for subject, (_, _, path) in SUBJECTS.items():
                if path and (references[subject].get('state') != 'RECORDED_CLAIM' or
                             Decimal(references[subject]['value']) != Decimal(EXPECTED_CLAIMS[subject])):
                    raise ValueError('missing, ambiguous or changed source claim: ' + subject)
            for record in draft:
                subject = record.get('subject')
                if subject not in references or not SUBJECTS[subject][2]:
                    raise ValueError('unknown draft subject; stop without guessing')
                try:
                    if Decimal(str(record['value'])) != Decimal(references[subject]['value']):
                        raise ValueError('draft and card value differ: ' + subject)
                except (KeyError, InvalidOperation):
                    raise ValueError('invalid draft value: ' + subject)
                if record.get('area') != 'bvps_reported_value' or record.get('tier') != 'operator_supplied_claim' or 'keep_open' not in str(record.get('denominator_gap_action', '')):
                    raise ValueError('draft tier or denominator gap unclear: ' + subject)
            subjects_in_draft = [x.get('subject') for x in draft]
            if len(subjects_in_draft) != len(set(subjects_in_draft)):
                raise ValueError('duplicate draft subject')
            if not {'AU_SFB', 'HDFC_Bank', 'JSWENERGY'}.issubset(subjects_in_draft):
                raise ValueError('previously observed structured draft entries missing; stop')
            # Treat the previous report as untrusted input. Match original records
            # exactly and reconstruct the three proposed additions independently.
            if not candidate_path.is_file() or candidate_path.stat().st_size > MAX_FILE:
                raise ValueError('candidate report missing or too large')
            candidate_raw = candidate_path.read_bytes()
            candidate_report = json.loads(candidate_raw.decode('utf-8-sig'))
            if not isinstance(candidate_report, dict):
                raise ValueError('invalid candidate report')
            candidate = candidate_report.get('proposed_extended_draft')
            if not isinstance(candidate, list) or any(not isinstance(x, dict) for x in candidate):
                raise ValueError('invalid proposed draft')
            by_subject = {}
            for record in candidate:
                subject = record.get('subject')
                if not isinstance(subject, str) or subject in by_subject:
                    raise ValueError('duplicate or invalid candidate subject')
                by_subject[subject] = record
            if set(by_subject) != set(EXPECTED_CLAIMS) | {'SBI'}:
                raise ValueError('missing or unexpected candidate subject')
            if {x['subject'] for x in draft} != {'AU_SFB', 'HDFC_Bank', 'JSWENERGY'}:
                raise ValueError('original draft subjects changed')
            for record in draft:
                if by_subject[record['subject']] != record:
                    raise ValueError('candidate altered original record: ' + record['subject'])
            for subject in ('ICICI_Bank', 'APOLLOHOSP'):
                ref = references[subject]
                expected = {'subject': subject, 'area': 'bvps_reported_value',
                            'value': ref['value'], 'tier': 'operator_supplied_claim',
                            'cli_locator_projection': ref['locator'], 'source_card': ref['source_card'],
                            'source_card_sha256': ref['source_sha256'],
                            'status': 'operator_recorded_not_independently_verified',
                            'denominator_gap_action': 'keep_open (bvps_equity_denominator_proof)',
                            'proposal_note': 'Review-only extension; source-card locator is not proof.'}
                if by_subject[subject] != expected:
                    raise ValueError('candidate and source card disagree: ' + subject)
            if by_subject['SBI'] != {'subject': 'SBI', 'area': 'bvps_reported_value',
                    'status': 'UNRESOLVED_GAP',
                    'origin': 'operator-directed context; baseline marker not verified',
                    'proposal_note': 'No value, tier, locator, or evidence is asserted.'}:
                raise ValueError('SBI context changed')
            # Values come from candidate; the exact original card locator is
            # required for legacy records. New entries carry it directly.
            adapted = {}
            for subject in EXPECTED_CLAIMS:
                record = by_subject[subject]
                locator_source = 'candidate_draft' if subject in ('ICICI_Bank', 'APOLLOHOSP') else 'original_operator_card_supplement'
                locator = record['cli_locator_projection'] if locator_source == 'candidate_draft' else references[subject]['locator']
                adapted[subject] = {'value': str(record['value']), 'locator': locator,
                                    'locator_source': locator_source}
            result['adapter_inputs'] = adapted
            result['candidate_report_sha256'] = hashlib.sha256(candidate_raw).hexdigest()
            sidecar = {'source_draft_sha256': hashlib.sha256(draft_raw).hexdigest(),
                       'original_draft_records': draft, 'candidate_draft': candidate, 'operator_card_claims': references,
                       'sbi': {'state': 'UNRESOLVED_GAP', 'basis': 'operator-directed test policy; not new source evidence'},
                       'ihcl': {'bvps_scope': 'OUT_OF_SCOPE', 'basis': 'operator-directed test policy'}}
            (root / 'sidecar').mkdir()
            sidecar_path = root / 'sidecar' / 'claim-provenance.json'
            sidecar_path.write_text(json.dumps(sidecar, ensure_ascii=False, sort_keys=True, indent=2) + '\n', encoding='utf-8')
            result['temporary_sidecar'] = sidecar
            result['temporary_sidecar_sha256'] = digest(sidecar_path)
            cache = {}
            for subject, (kind, rel_out, ref_path) in SUBJECTS.items():
                prior, prior_error = load_optional(backup, rel_out + '/card.json')
                reference = references[subject]
                target_out = root / 'out' / subject
                command = [sys.executable, '-I', str(copied_scripts[kind]), '--root', str(root),
                           '--subject', subject, '--output-dir', str(target_out)]
                if ref_path:
                    command.extend(['--bvps-value', adapted[subject]['value'], '--bvps-locator', adapted[subject]['locator']])
                run = subprocess.run(command, cwd=str(root), capture_output=True, text=True, timeout=90)
                if run.returncode == 0 and (target_out / 'card.json').is_file():
                    cache[subject] = card_summary(json.loads((target_out / 'card.json').read_text(encoding='utf-8-sig')))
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
                    entry['reference_claim_present_in_new_card'] = len(new_bvps) == 1 and str(new_bvps[0]['value']) == reference['value'] and new_bvps[0]['tier'] == 'operator_supplied_claim' and new_bvps[0]['locator'] == reference['locator']
                else:
                    entry['reference_claim_present_in_new_card'] = None
                entry['denominator_gap_present'] = any(g['area'] == 'bvps_equity_denominator_proof' and g['status'] == 'not_evidenced' for g in summary['gaps']) if kind == 'banking' else None
                old_gaps = {(str(g['area']), str(g['status'])) for g in previous['gaps']} if previous else None
                new_gaps = {(str(g['area']), str(g['status'])) for g in summary['gaps']}
                entry['previously_reported_gaps_missing_or_changed'] = [list(x) for x in sorted(old_gaps - new_gaps) if not (ref_path and x == ('bvps_reported_value', 'not_evidenced') and entry['reference_claim_present_in_new_card'])] if old_gaps is not None else None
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
            # Re-run the evaluators against the same temporary database. Evaluation
            # rows append by design; compare semantic card fields, not DB bytes.
            result['second_pass'] = {}
            for subject, (kind, _, ref_path) in SUBJECTS.items():
                reference = references[subject]
                target_out = root / 'out' / subject
                command = [sys.executable, '-I', str(copied_scripts[kind]), '--root', str(root),
                           '--subject', subject, '--output-dir', str(target_out)]
                if ref_path:
                    command.extend(['--bvps-value', adapted[subject]['value'], '--bvps-locator', adapted[subject]['locator']])
                run = subprocess.run(command, cwd=str(root), capture_output=True, text=True, timeout=90)
                after, error = load_optional(root, 'out/' + subject + '/card.json')
                result['second_pass'][subject] = ('SEMANTIC_FIELDS_UNCHANGED' if run.returncode == 0 and
                    subject in cache and not error and card_summary(after) == cache[subject] else 'FAIL_OR_UNAVAILABLE')
            result['source_inputs_unchanged'] = (digest(candidate_path) == result['candidate_report_sha256'] and digest(draft_path) == sidecar['source_draft_sha256'] and
                file_snapshot(db) == db_before and not any(Path(str(db) + ext).exists() for ext in ('-wal', '-shm')) and
                all(digest(checked_file(store, path)) == references[subject]['source_sha256']
                    for subject, (_, _, path) in SUBJECTS.items() if path) and
                all(digest(scripts[kind]) == EVALUATORS[kind][1] for kind in scripts))
            result['temporary_sidecar_unchanged'] = digest(sidecar_path) == result['temporary_sidecar_sha256']
            result['status'] = 'COMPLETED_SCOPED_REPLAY'
            statuses = [x['test_status'] for x in result['subjects'].values()]
            result['overall'] = ('FAIL' if any(x != 'SEMANTIC_FIELDS_UNCHANGED' for x in result['second_pass'].values()) or not result['temporary_sidecar_unchanged'] or not result['source_inputs_unchanged'] or any(x != 'PASS_FOR_CHECKED_FIELDS' and x != 'UNKNOWN' for x in statuses) else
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
    print('A completed adapter replay is NOT native draft support, a full rebuild or certification. Review before sharing.')
    return exit_code


if __name__ == '__main__':
    raise SystemExit(main())
