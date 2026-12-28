#!/usr/bin/env python3
"""Test a proposed extension of the existing draft on temporary files only.

No store or backup file is changed. No DB, evaluator, sidecar helper, full
rebuild or live migration is run. The proposed format is NOT evaluator-ready.
"""
import argparse
import copy
from decimal import Decimal, InvalidOperation
import hashlib
import json
from pathlib import Path
import re
import sys
import tempfile

CARDS = {
    'AU_SFB': ('claims-drafts/au-q2fy27-card-bvps290.md', '290'),
    'HDFC_Bank': ('claims-drafts/hdfcbank-card-bvps395.md', '395'),
    'ICICI_Bank': ('claims-drafts/icicibank-card-bvps502.3.md', '502.3'),
    'APOLLOHOSP': ('claims-drafts/apollohosp-card-bvps692.92.md', '692.92'),
    'JSWENERGY': ('claims-drafts/jswenergy-card-bvps138.02.md', '138.02'),
}
DRAFT = 'claims-drafts/bvps-q2fy27-drafts.json'
ORIGINAL = {'AU_SFB', 'HDFC_Bank', 'JSWENERGY'}
MAX_BYTES = 2 * 1024 * 1024


def inside(path, root):
    try:
        path.resolve().relative_to(root.resolve())
        return True
    except ValueError:
        return False


def read_input(root, relative):
    path = root.joinpath(*relative.split('/'))
    if path.is_symlink() or not inside(path, root) or not path.is_file():
        raise ValueError('Missing or unsafe input: ' + relative)
    if path.stat().st_size > MAX_BYTES:
        raise ValueError('Input too large: ' + relative)
    raw = path.read_bytes()
    if len(raw) > MAX_BYTES:
        raise ValueError('Input too large: ' + relative)
    return raw


def digest(raw):
    return hashlib.sha256(raw).hexdigest()


def numeric(value):
    try:
        n = Decimal(str(value))
        if not n.is_finite() or n <= 0:
            raise ValueError('invalid value')
        return n
    except (InvalidOperation, ValueError):
        raise ValueError('Invalid numeric claim')


def parse_claims(raw_by_path):
    claims = {}
    for subject, (path, expected) in CARDS.items():
        text = raw_by_path[path].decode('utf-8-sig')
        if not text.startswith('# ' + subject + ' research card - non-production'):
            raise ValueError('Unexpected card identity: ' + subject)
        lines = re.findall(r'^\s*-\s*bvps_reported_value:\s*([^\s]+)\s+locator=(.*?)\s+tier=operator_supplied_claim(?:\s|$)', text, re.I | re.M)
        all_lines = re.findall(r'^\s*-\s*bvps_reported_value:', text, re.I | re.M)
        if len(lines) != 1 or len(all_lines) != 1 or not re.search(r'^\s*-\s*bvps_equity_denominator_proof:\s*not evidenced', text, re.I | re.M):
            raise ValueError('Ambiguous claim or denominator gap: ' + subject)
        value, locator = lines[0]
        if numeric(value) != numeric(expected) or not locator.strip():
            raise ValueError('Changed value or missing locator: ' + subject)
        claims[subject] = {'value': value, 'locator': locator, 'source_card': path,
                           'source_card_sha256': digest(raw_by_path[path])}
    return claims


def proposed_additions(claims):
    additions = []
    for subject in ('ICICI_Bank', 'APOLLOHOSP'):
        c = claims[subject]
        additions.append({'subject': subject, 'area': 'bvps_reported_value',
                          'value': c['value'], 'tier': 'operator_supplied_claim',
                          'cli_locator_projection': c['locator'],
                          'source_card': c['source_card'], 'source_card_sha256': c['source_card_sha256'],
                          'status': 'operator_recorded_not_independently_verified',
                          'denominator_gap_action': 'keep_open (bvps_equity_denominator_proof)',
                          'proposal_note': 'Review-only extension; source-card locator is not proof.'})
    additions.append({'subject': 'SBI', 'area': 'bvps_reported_value',
                      'status': 'UNRESOLVED_GAP',
                      'origin': 'operator-directed context; baseline marker not verified',
                      'proposal_note': 'No value, tier, locator, or evidence is asserted.'})
    return additions


def extend(records, originals, additions):
    if not isinstance(records, list) or any(not isinstance(x, dict) for x in records):
        raise ValueError('Invalid draft list')
    by_subject = {}
    for record in records:
        subject = record.get('subject')
        if subject in by_subject:
            raise ValueError('Duplicate subject in candidate: ' + str(subject))
        by_subject[subject] = record
    expected_original = {x['subject']: x for x in originals}
    expected_new = {x['subject']: x for x in additions}
    for subject, record in by_subject.items():
        expected = expected_original.get(subject, expected_new.get(subject))
        if expected is None or record != expected:
            raise ValueError('Changed, conflicting or unexpected candidate record: ' + str(subject))
    if not set(expected_original).issubset(by_subject):
        raise ValueError('Original record missing')
    return copy.deepcopy(records) + [copy.deepcopy(x) for x in additions if x['subject'] not in by_subject]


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
    try:
        paths = [path for path, _ in CARDS.values()] + [DRAFT]
        inputs = {path: read_input(store, path) for path in paths}
        claims = parse_claims(inputs)
        originals = json.loads(inputs[DRAFT].decode('utf-8-sig'))
        if not isinstance(originals, list) or any(not isinstance(x, dict) for x in originals):
            raise ValueError('Unexpected original draft structure')
        subjects = [x.get('subject') for x in originals]
        if len(subjects) != len(set(subjects)) or set(subjects) != ORIGINAL:
            raise ValueError('Original draft subjects missing, duplicated or changed')
        for record in originals:
            subject = record['subject']
            if (record.get('area') != 'bvps_reported_value' or record.get('tier') != 'operator_supplied_claim'
                    or numeric(record.get('value')) != numeric(claims[subject]['value'])
                    or 'keep_open' not in str(record.get('denominator_gap_action', ''))):
                raise ValueError('Original draft conflicts with card: ' + subject)
        additions = proposed_additions(claims)
        with tempfile.TemporaryDirectory(prefix='iips-draft-extension-') as tmp:
            root = Path(tmp).resolve()
            if any(inside(root, r) for r in (store, backup)):
                raise ValueError('TEMP is inside a protected root')
            # Simulated backup and restore are only of this one draft file.
            saved = root / 'draft-original-backup.json'
            saved.write_bytes(inputs[DRAFT])
            if saved.read_bytes() != inputs[DRAFT]:
                raise ValueError('Temporary draft backup mismatch')
            first = extend(originals, originals, additions)
            candidate = root / 'draft-candidate.json'
            candidate.write_text(json.dumps(first, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')
            loaded = json.loads(candidate.read_text(encoding='utf-8'))
            second = extend(loaded, originals, additions)
            if loaded != first or second != first or first[:len(originals)] != originals:
                raise ValueError('Candidate repeatability or original preservation failed')
            restored = root / 'draft-restored.json'
            restored.write_bytes(saved.read_bytes())
            if restored.read_bytes() != inputs[DRAFT]:
                raise ValueError('Temporary single-file restore mismatch')
            # Check negative cases: duplicate, conflicting and missing originals.
            for invalid in (first + [first[-1]], first[:-1] + [dict(first[-1], status='CHANGED')], first[1:]):
                try:
                    extend(invalid, originals, additions)
                except ValueError:
                    continue
                raise ValueError('Conflict/duplicate/missing-original check did not fail closed')
            if any(read_input(store, path) != inputs[path] for path in paths):
                raise ValueError('Source input changed during test')
            report = {'status': 'PASS_COPY_ONLY_REVIEW',
                      'scope': 'Proposed heterogeneous draft extension, temporary single-file backup/restore and repeat transformation only.',
                      'limitations': ['Not installed or approved; do not use this candidate as a live registry or evaluator input.',
                        'No DB, indexing, evaluator, capture, calendar, full rebuild or full-store backup/restore tested.',
                        'SBI unresolved is operator context, not an independently verified baseline marker.',
                        'Claims and exact locators are not authenticated evidence; denominator proof remains open.',
                        'Review this report for sensitive local paths and source details before sharing.'],
                      'checks': {'original_records_unchanged': True, 'temporary_original_bytes_restored': True,
                                 'second_transform_semantically_identical': True,
                                 'duplicate_conflict_and_missing_original_rejected': True,
                                 'source_input_bytes_unchanged': True},
                      'original_draft_sha256': digest(inputs[DRAFT]),
                      'source_card_sha256': {s: claims[s]['source_card_sha256'] for s in CARDS},
                      'proposed_extended_draft': first,
                      'ihcl_context': {'bvps_scope': 'OUT_OF_SCOPE', 'origin': 'operator-directed context'},
                      'design_warning': 'New records are deliberately minimal and differ from the three original record shapes. Consumer compatibility has not been tested.'}
        with output.open('x', encoding='utf-8', newline='\n') as f:
            json.dump(report, f, ensure_ascii=False, indent=2)
            f.write('\n')
    except (OSError, ValueError, UnicodeError) as exc:
        print('STOP: test not completed:', exc, file=sys.stderr)
        return 2
    print('Report:', output)
    print('PASS_COPY_ONLY_REVIEW: single-file temporary backup/restore and repeat transformation.')
    print('Not a full rebuild, live migration, source authentication or evaluator compatibility test.')
    return 0


if __name__ == '__main__':
    raise SystemExit(main())
