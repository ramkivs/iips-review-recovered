#!/usr/bin/env python3
"""Read-only comparison of hospitality intake claims and identity-record claims."""
import argparse
import hashlib
import json
from pathlib import Path

from hosp_doc_adapter import audit_manifest

VERSION = 'hosp-identity-join/0.1.0'
IDENTITY_FIELDS = ('legalName', 'cin', 'isin', 'lei')
GOVERNED_FIELDS = ('legalName', 'sector', 'subSegment', 'businessModel', 'reportingCurrency', 'lei',
                   'leiSourceUrl', 'leiVerifiedAt', 'leiVerifiedBy', 'cin', 'registeredOffice', 'identitySourceIntakeId')


def obj(value):
    return value if isinstance(value, dict) else {}


def present(value):
    return isinstance(value, str) and bool(value.strip())


def compare(left, right):
    if not present(left) or not present(right):
        return 'UNVERIFIED'
    return 'MATCH' if left == right else 'MISMATCH'


def run_join(manifest_path, identity_path, repo_root, document_id):
    root = Path(repo_root).resolve()
    identity_path = Path(identity_path).resolve()
    identity_path.relative_to(root)
    raw = identity_path.read_bytes()
    record = json.loads(raw.decode('utf-8-sig'))
    if not isinstance(record, dict):
        raise ValueError('identity record must be an object')
    adapter = audit_manifest(manifest_path, root, document_id)
    issuer = obj(adapter.get('issuer_claim'))
    claimed = obj(record.get('claimedIdentity'))
    governed = obj(obj(record.get('governedIdentity')).get('issuer'))
    internal = obj(record.get('internalVerification'))
    under_test = obj(record.get('documentUnderTest'))
    selected_docs = [d for d in adapter['documents'] if d.get('intake_id') == document_id]
    selected = selected_docs[0] if len(selected_docs) == 1 else {}
    doc_anchor = {}
    for key, local_key, source_key in (('path', 'archive_path', 'archivePath'), ('sha256', 'declared_sha256', 'declaredSha256')):
        left, right = selected.get(local_key), under_test.get(key)
        doc_anchor[key] = {'result': compare(left, right), 'intake_claim': left, 'identity_claim': right,
                           'intake_locator': f'documents[intakeId={document_id}].{source_key}',
                           'identity_locator': f'documentUnderTest.{key}'}
    left_size, right_size = selected.get('declared_bytes'), under_test.get('bytes')
    size_result = ('UNVERIFIED' if type(left_size) is not int or type(right_size) is not int else
                   'MATCH' if left_size == right_size else 'MISMATCH')
    doc_anchor['bytes'] = {'result': size_result, 'intake_claim': left_size, 'identity_claim': right_size,
                           'intake_locator': f'documents[intakeId={document_id}].declaredBytes',
                           'identity_locator': 'documentUnderTest.bytes'}
    doc_anchor['identity_source_intake_id'] = {
        'result': compare(document_id, issuer.get('identitySourceIntakeId')),
        'selected_document_id': document_id, 'intake_claim': issuer.get('identitySourceIntakeId'),
        'intake_locator': 'issuer.identitySourceIntakeId'}
    doc_anchor['actual_bytes_match_intake'] = selected.get('bytes_match', False)
    doc_anchor['computed_sha256'] = selected.get('computed_sha256')
    doc_anchor['computed_bytes'] = selected.get('computed_bytes')
    doc_anchor['identity_source_pages'] = under_test.get('pages')
    doc_anchor['intake_source_locator'] = selected.get('locator_claim')

    claims = {}
    for field in IDENTITY_FIELDS:
        # LEI structural checks and absence in the filing are distinct, never identity proof.
        keys = ('leiShape', 'leiInFiling') if field == 'lei' else (field,)
        checks = {key: internal.get(key) for key in keys if key in internal}
        left, right = issuer.get(field), claimed.get(field)
        checks_with_value = [v['value'] for v in checks.values() if isinstance(v, dict) and present(v.get('value'))]
        detail = obj(internal.get(field))
        # A record's verification claim is not a new verification; missing details stay unverified.
        record_complete = (field != 'lei' and present(detail.get('status')) and
                           detail.get('pages') not in (None, [], '') and
                           (field == 'legalName' or present(detail.get('value'))))
        claims[field] = {'result': compare(left, right), 'intake_claim': left, 'identity_claim': right,
                         'intake_locator': f'issuer.{field}', 'identity_locator': f'claimedIdentity.{field}',
                         'verification_record_claims': checks,
                         'verification_locators': [f'internalVerification.{key}' for key in checks],
                         'verification_value_results': [compare(right, value) for value in checks_with_value],
                         'verification_evidence': 'RECORD_CLAIM_ONLY' if record_complete else 'UNVERIFIED'}
    governed_claims = {}
    for field in GOVERNED_FIELDS:
        left, right = issuer.get(field), governed.get(field)
        governed_claims[field] = {'result': compare(left, right), 'intake_claim': left, 'identity_claim': right,
                                  'intake_locator': f'issuer.{field}',
                                  'identity_locator': f'governedIdentity.issuer.{field}'}
    # Keep record statements, locators and hashes as claims, never reinterpret their status as proof.
    source_refs = {'document_under_test': under_test,
                   'external_verification': record.get('externalVerification'),
                   'cross_reference': record.get('crossReference'),
                   'status_by_question': record.get('statusByQuestion'),
                   'record_digest_claim': record.get('digest')}
    errors = set(adapter['exceptions'])
    if any(v['result'] == 'MISMATCH' for v in claims.values()) or any(v['result'] == 'MISMATCH' for v in governed_claims.values()):
        errors.add('IDENTITY_CLAIM_MISMATCH')
    if (any(v['result'] == 'UNVERIFIED' or v['verification_evidence'] == 'UNVERIFIED' or
            'UNVERIFIED' in v['verification_value_results'] for v in claims.values()) or
            any(v['result'] == 'UNVERIFIED' for v in governed_claims.values())):
        errors.add('IDENTITY_CLAIM_UNVERIFIED')
    if any(v['result'] == 'MISMATCH' for v in doc_anchor.values() if isinstance(v, dict)):
        errors.add('IDENTITY_DOCUMENT_ANCHOR_MISMATCH')
    if any(v['result'] == 'UNVERIFIED' for v in doc_anchor.values() if isinstance(v, dict)) or not doc_anchor['actual_bytes_match_intake']:
        errors.add('IDENTITY_DOCUMENT_ANCHOR_UNVERIFIED')
    if any('MISMATCH' in v['verification_value_results'] for v in claims.values()):
        errors.add('IDENTITY_VERIFICATION_VALUE_MISMATCH')
    return {'join_version': VERSION, 'status': 'WITHHELD',
            'identity_record': {'path': str(identity_path.relative_to(root)), 'sha256': hashlib.sha256(raw).hexdigest(),
                                'work_item_claim': record.get('workItem')},
            'adapter_report': adapter, 'document_anchor': doc_anchor,
            'identity_claim_comparisons': claims, 'governed_issuer_comparisons': governed_claims,
            'identity_source_references': source_refs, 'exceptions': sorted(errors),
            'interpretation': 'Exact comparison of recorded claims only. Record verification labels, source hashes and locators are not independently authenticated. No identity, action, market or readiness state is promoted.'}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--repo-root', required=True)
    parser.add_argument('--manifest', required=True)
    parser.add_argument('--identity-record', required=True)
    parser.add_argument('--document-id', required=True)
    args = parser.parse_args()
    try:
        print(json.dumps(run_join(args.manifest, args.identity_record, args.repo_root, args.document_id),
                         indent=2, ensure_ascii=False, sort_keys=True))
        return 0
    except (OSError, UnicodeError, ValueError, TypeError) as exc:
        print(json.dumps({'status': 'INPUT_ERROR', 'error': str(exc)}))
        return 2


if __name__ == '__main__':
    raise SystemExit(main())
