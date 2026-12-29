#!/usr/bin/env python3
"""Create a review-only claim representation, outside the research store.

Reads five operator cards and the existing draft JSON. Does not access the DB,
execute evaluators, change the live store/backup, or install a registry. The
output is an unapproved proposal, not evidence authentication or a rebuild.
"""
import argparse
import hashlib
import json
from decimal import Decimal, InvalidOperation
from pathlib import Path
import re
import sys

CARDS = {
    'AU_SFB': ('claims-drafts/au-q2fy27-card-bvps290.md', '290'),
    'HDFC_Bank': ('claims-drafts/hdfcbank-card-bvps395.md', '395'),
    'ICICI_Bank': ('claims-drafts/icicibank-card-bvps502.3.md', '502.3'),
    'APOLLOHOSP': ('claims-drafts/apollohosp-card-bvps692.92.md', '692.92'),
    'JSWENERGY': ('claims-drafts/jswenergy-card-bvps138.02.md', '138.02'),
}
DRAFT = 'claims-drafts/bvps-q2fy27-drafts.json'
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


def sha(raw):
    return hashlib.sha256(raw).hexdigest()


def number(value):
    try:
        result = Decimal(str(value))
        if not result.is_finite() or result <= 0:
            raise ValueError('invalid number')
        return result
    except (InvalidOperation, ValueError):
        raise ValueError('Invalid recorded claim value')


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--store', type=Path, default=Path(r'G:\iips-research'))
    parser.add_argument('--backup', type=Path, default=Path(r'G:\iips-research-backup-20261228-115442'))
    parser.add_argument('--output', type=Path, required=True,
                        help='new review JSON file outside both store and backup')
    args = parser.parse_args()
    store, backup, output = args.store.resolve(), args.backup.resolve(), args.output.resolve()
    if any(inside(output, root) for root in (store, backup)):
        parser.error('output must be outside store and backup')
    if not output.parent.is_dir() or output.exists():
        parser.error('output parent must exist and output must be a new filename')
    try:
        inputs = {path: read_input(store, path) for path, _ in CARDS.values()}
        inputs[DRAFT] = read_input(store, DRAFT)
        claims = []
        for subject, (path, expected) in CARDS.items():
            text = inputs[path].decode('utf-8-sig')
            header = '# ' + subject + ' research card - non-production'
            if not text.startswith(header):
                raise ValueError('Unexpected card header: ' + subject)
            lines = re.findall(r'^\s*-\s*bvps_reported_value:\s*([^\s]+)\s+locator=(.*?)\s+tier=operator_supplied_claim(?:\s|$)', text, re.I | re.M)
            all_lines = re.findall(r'^\s*-\s*bvps_reported_value:', text, re.I | re.M)
            gap = re.search(r'^\s*-\s*bvps_equity_denominator_proof:\s*not evidenced', text, re.I | re.M)
            if len(lines) != 1 or len(all_lines) != 1 or not gap:
                raise ValueError('Claim or denominator gap missing/ambiguous: ' + subject)
            value, locator = lines[0]
            if number(value) != number(expected) or not locator.strip():
                raise ValueError('Claim changed or locator absent: ' + subject)
            claims.append({'subject': subject, 'kind': 'bvps_reported_value',
                           'value_as_recorded': value, 'locator_as_recorded': locator,
                           'tier': 'operator_supplied_claim',
                           'source_card': path, 'source_card_sha256': sha(inputs[path]),
                           'denominator_proof': 'not_evidenced'})
        draft = json.loads(inputs[DRAFT].decode('utf-8-sig'))
        if not isinstance(draft, list) or any(not isinstance(x, dict) for x in draft):
            raise ValueError('Unexpected structured draft format')
        subjects = []
        expected_by_subject = {s: v for s, (_, v) in CARDS.items()}
        for item in draft:
            subject = item.get('subject')
            if (subject not in expected_by_subject or item.get('area') != 'bvps_reported_value'
                    or item.get('tier') != 'operator_supplied_claim'
                    or 'keep_open' not in str(item.get('denominator_gap_action', ''))
                    or number(item.get('value')) != number(expected_by_subject[subject])):
                raise ValueError('Unexpected or conflicting structured draft record')
            subjects.append(subject)
        if len(subjects) != len(set(subjects)) or set(subjects) != {'AU_SFB', 'HDFC_Bank', 'JSWENERGY'}:
            raise ValueError('Structured draft subjects missing, duplicated, or changed')
        for path, original in inputs.items():
            if read_input(store, path) != original:
                raise ValueError('Input changed during review: ' + path)
        proposal = {
            'status': 'REVIEW_ONLY_NOT_INSTALLED',
            'purpose': 'Proposed representation to review before any durable integration or rebuild test.',
            'limitations': [
                'Operator claims are not authenticated source evidence; no denominator proof is established.',
                'No database, evaluator, full rebuild, restore or live rehydration was tested.',
                'This file is not a registry, is not approved, and must not be used as live input.',
                'SBI and IHCL states below are operator-directed context, not new source evidence.',
                'The original structured draft is reproduced for review, including unresolved caveats.',
                'Output contains local provenance and potentially sensitive information; review before sharing.'
            ],
            'five_card_claims': claims,
            'original_structured_draft': {'source_path': DRAFT, 'source_sha256': sha(inputs[DRAFT]), 'records': draft},
            'other_subject_context': {
                'SBI': {'state': 'UNRESOLVED_GAP', 'origin': 'operator-directed context; baseline marker not verified'},
                'IHCL': {'bvps_scope': 'OUT_OF_SCOPE', 'origin': 'operator-directed context'}
            },
            'open_design_questions': [
                'Where should approved durable claims live and how will they be backed up and restored?',
                'How will exact locator, tier, structured caveats and explicit SBI unresolved state survive rebuilds?',
                'How will duplicate, changed, missing or conflicting inputs stop the process safely?',
                'How will retrieval lineage, identity claims and all existing gaps be preserved without promoting evidence?',
                'How will indexing, calendar and corporate-action scope be checked independently before a full copy test?'
            ]
        }
        # 'x' prevents accidental overwrite; the file is outside protected roots.
        with output.open('x', encoding='utf-8', newline='\n') as f:
            json.dump(proposal, f, ensure_ascii=False, indent=2)
            f.write('\n')
    except (OSError, ValueError, UnicodeError) as exc:
        print('STOP: no review proposal completed:', exc, file=sys.stderr)
        return 2
    print('Review-only proposal:', output)
    print('Five operator claims checked; SBI unresolved, IHCL outside BVPS scope.')
    print('No database, evaluator, live integration, rebuild or restore was run.')
    print('Review the file for sensitive information before sharing.')
    return 0


if __name__ == '__main__':
    raise SystemExit(main())
