#!/usr/bin/env python3
"""Read-only comparison of hospitality intake claims and identity-record claims."""
import argparse
import hashlib
import json
from pathlib import Path

from hosp_doc_adapter import audit_manifest

VERSION = 'hosp-identity-join/0.2.0'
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


def filing_isin_comparison(root, path, adapter, record):
    """Compare explicit filing claims; byte matching does not verify page text."""
    path = Path(path).resolve(); path.relative_to(root)
    raw = path.read_bytes(); data = json.loads(raw.decode('utf-8-sig'))
    if not isinstance(data, dict) or data.get('schema') != 'HOSP-FILING-ISIN-CLAIMS-V1':
        raise ValueError('expected HOSP-FILING-ISIN-CLAIMS-V1')
    if not isinstance(data.get('sources'), list):
        raise ValueError('filing ISIN sources must be an array')
    issuer = obj(adapter.get('issuer_claim')); identity = obj(record.get('claimedIdentity'))
    verification = obj(obj(record.get('internalVerification')).get('isin'))
    isin = data.get('isin'); cin = data.get('issuer_cin')
    comparisons = {'issuer_cin': compare(cin, issuer.get('cin')),
                   'identity_cin': compare(cin, identity.get('cin')),
                   'identity_isin': compare(isin, identity.get('isin')),
                   'verification_isin': compare(isin, verification.get('value'))}
    issuer_isin = issuer.get('isin')
    if present(issuer_isin):
        comparisons['intake_isin'] = compare(isin, issuer_isin)
    source_results = []; seen = set()
    for source in data['sources']:
        if not isinstance(source, dict):
            source_results.append({'source_claim': source, 'result': 'UNVERIFIED'}); continue
        docid = source.get('document_id'); docs = [x for x in adapter['documents'] if x.get('intake_id') == docid]
        result = {'source_claim': source, 'claim_isin': compare(isin, source.get('isin')),
                  'intake_path': 'UNVERIFIED', 'intake_sha256': 'UNVERIFIED',
                  'rehash_sha256': 'UNVERIFIED', 'byte_check': 'UNVERIFIED',
                  'locator': 'UNVERIFIED'}
        if present(docid) and docid not in seen and len(docs) == 1:
            entry = docs[0]
            result['intake_path'] = compare(source.get('archive_path'), entry.get('archive_path'))
            result['intake_sha256'] = compare(source.get('sha256'), entry.get('declared_sha256'))
            result['rehash_sha256'] = compare(source.get('sha256'), entry.get('computed_sha256'))
            result['byte_check'] = 'MATCH' if entry.get('bytes_match') else 'UNVERIFIED'
        elif present(docid) and docid in seen:
            result['duplicate_document_id'] = True
        if present(docid): seen.add(docid)
        if type(source.get('pdf_page')) is int and source['pdf_page'] > 0 and present(source.get('locator')):
            result['locator'] = 'PRESENT_NOT_INDEPENDENTLY_CHECKED'
        checks = [result[k] for k in ('claim_isin', 'intake_path', 'intake_sha256', 'rehash_sha256', 'byte_check')]
        result['result'] = ('MISMATCH' if 'MISMATCH' in checks else
                            'UNVERIFIED' if 'UNVERIFIED' in checks or result['locator'] == 'UNVERIFIED' else
                            'MATCH')
        source_results.append(result)
    all_results = list(comparisons.values()) + [s['result'] for s in source_results]
    if not source_results or not present(data.get('scope_claim')):
        all_results.append('UNVERIFIED')
    overall = 'MISMATCH' if 'MISMATCH' in all_results else 'UNVERIFIED' if 'UNVERIFIED' in all_results else 'MATCH'
    return {'claim_file': {'path': str(path.relative_to(root)), 'sha256': hashlib.sha256(raw).hexdigest()},
            'claim': data, 'comparison': comparisons, 'source_comparisons': source_results,
            'result': overall, 'evidence_status': 'UNVERIFIED',
            'interpretation': 'MATCH compares supplied claims and hashes only; page text, authenticity, listing identity and LEI-to-ISIN binding are not verified.'}


def run_join(manifest_path, identity_path, repo_root, document_id, filing_isin_path=None):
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
    filing_isin = filing_isin_comparison(root, filing_isin_path, adapter, record) if filing_isin_path else None
    if filing_isin and filing_isin['result'] != 'MATCH':
        errors.add('FILING_ISIN_' + filing_isin['result'])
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
            'filing_isin_comparison': filing_isin,
            'identity_source_references': source_refs, 'exceptions': sorted(errors),
            'interpretation': 'Exact comparison of recorded claims only. Record verification labels, source hashes and locators are not independently authenticated. No identity, action, market or readiness state is promoted.'}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--repo-root', required=True)
    parser.add_argument('--manifest', required=True)
    parser.add_argument('--identity-record', required=True)
    parser.add_argument('--document-id', required=True)
    parser.add_argument('--filing-isin-claims', help='optional repo-local filing-anchored ISIN claim JSON')
    args = parser.parse_args()
    try:
        print(json.dumps(run_join(args.manifest, args.identity_record, args.repo_root, args.document_id, args.filing_isin_claims),
                         indent=2, ensure_ascii=False, sort_keys=True))
        return 0
    except (OSError, UnicodeError, ValueError, TypeError) as exc:
        print(json.dumps({'status': 'INPUT_ERROR', 'error': str(exc)}))
        return 2


if __name__ == '__main__':
    raise SystemExit(main())
